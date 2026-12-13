import { Group } from 'three';
import { sfx } from '../audio/sfx';
import { Drawing, disposeGroup } from '../render/drawing';
import { shade } from '../render/color';
import { slab, glyph, circlePts, knot } from '../render/shapes';
import { ghostify, setOpacity } from '../render/ghost';
import { overlaps, type AABB, type Solid } from './collision';
import type { BlockDef, BridgeDef, ChapterDef, Cond, Condition, GateDef, PlateDef, SwitchDef } from '../content/types';
import type { Palette } from '../content/palettes';
import { add, has, type Progress } from '../core/save';

const INK = 0.06;
export const SPIRIT_COLOR = '#9FE3EA';
export const SPIRIT_INK = '#4FA9C4';
export const SOUL_GOLD = '#F1C76A';

/** Evaluate a content condition against persistent progress and live plate state. */
export function holds(c: Condition, progress: Progress, plateDown: (id: string) => boolean): boolean {
  const one = (x: Cond) =>
    (x.flags ?? []).every((f) => has(progress.flags, f)) &&
    (x.resolved ?? []).every((r) => has(progress.resolved, r)) &&
    (x.plate === undefined || plateDown(x.plate));
  return Array.isArray(c) ? c.some(one) : one(c);
}

interface BlockRt { def: BlockDef; solid: Solid; view: Group }
interface GateRt { def: GateDef; solid: Solid; open: number; view: Group }
interface BridgeRt { def: BridgeDef; solid: Solid; view: Group; ghost: Group }
interface SwitchRt { def: SwitchDef; view: Group }

/**
 * Runtime chapter built from data-driven puzzle components (GD-10): blocks,
 * pressure plates, gates (including spirit-permeable shrine walls), ribbon
 * bridges, spirit switches, memory glyphs and sanctuaries. Every object has an
 * explicit id; persistent results live in Progress.flags.
 */
export class Level {
  readonly root = new Group();
  /** Shown only while projected (revealed routes, anchors, glyphs). */
  readonly spiritRoot = new Group();

  private terrain: Solid[];
  private blocks = new Map<string, BlockRt>();
  private plateViews = new Map<string, Group>();
  private gates: GateRt[] = [];
  private bridges: BridgeRt[] = [];
  private switches: SwitchRt[] = [];
  private memoryViews = new Map<string, Group>();
  private sanctuaryViews = new Map<string, Group>();
  private time = 0;

  constructor(readonly def: ChapterDef, private pal: Palette, private progress: Progress) {
    this.terrain = def.terrain.map((t) => ({ ...t }));
    this.root.add(this.buildTerrain());
    for (const b of def.blocks) {
      const solid: Solid = { id: `block:${b.id}`, minX: b.x - b.size / 2, maxX: b.x + b.size / 2, minY: 0, maxY: b.size };
      const view = this.buildBlock(b);
      this.root.add(view);
      this.blocks.set(b.id, { def: b, solid, view });
    }
    for (const p of def.plates) {
      const v = this.buildPlate(p);
      this.plateViews.set(p.id, v);
      this.root.add(v);
    }
    for (const g of def.gates) {
      const solid: Solid = { id: `gate:${g.id}`, minX: g.x - g.width / 2, maxX: g.x + g.width / 2, minY: 0, maxY: g.height, spiritPass: g.spiritPass };
      const view = this.buildGate(g);
      this.root.add(view);
      this.gates.push({ def: g, solid, open: has(progress.flags, g.flag) ? 1 : 0, view });
    }
    for (const br of def.bridges) {
      const by = br.y ?? 0;
      const solid: Solid = { id: `bridge:${br.id}`, minX: br.minX, maxX: br.maxX, minY: by - 0.35, maxY: by };
      const view = this.buildBridge(br, false);
      const ghost = this.buildBridge(br, true);
      this.root.add(view);
      this.spiritRoot.add(ghost);
      this.bridges.push({ def: br, solid, view, ghost });
    }
    for (const sw of def.switches) {
      const view = this.buildSwitch(sw);
      this.spiritRoot.add(view);
      this.switches.push({ def: sw, view });
    }
    for (const m of def.memories) {
      const v = this.buildMemory(m.x, m.y);
      this.memoryViews.set(m.id, v);
      this.spiritRoot.add(v);
    }
    for (const s of def.sanctuaries) {
      const v = this.buildSanctuary(s.x);
      this.sanctuaryViews.set(s.id, v);
      this.root.add(v);
    }
    this.root.add(this.buildExit());
    this.spiritRoot.visible = false;
    this.syncViews();
  }

  // ------------------------------------------------------------- queries

  flag(f: string): boolean { return has(this.progress.flags, f); }

  holds(c: Condition): boolean { return holds(c, this.progress, (id) => this.plateDown(id)); }

  plateDown(id: string): boolean {
    const p = this.def.plates.find((x) => x.id === id);
    const b = p && this.blocks.get(p.block);
    if (!p || !b) return false;
    return Math.abs(blockX(b) - p.x) <= p.width / 2;
  }

  blockX(id: string): number {
    const b = this.blocks.get(id);
    return b ? blockX(b) : 0;
  }

  /** Gates whose opening depends on this plate. */
  gatesForPlate(plateId: string): GateDef[] {
    return this.def.gates.filter((g) => condMentions(g.opens, (c) => c.plate === plateId));
  }

  /** Gates and bridges that respond to this flag. */
  targetsForFlag(flag: string): { x: number; y: number }[] {
    const out: { x: number; y: number }[] = [];
    for (const g of this.def.gates) if (condMentions(g.opens, (c) => !!c.flags?.includes(flag))) out.push({ x: g.x, y: g.height / 2 });
    for (const b of this.def.bridges) if (b.flag === flag) out.push({ x: (b.minX + b.maxX) / 2, y: b.y ?? 0 });
    return out;
  }

  isBridgeActive(b: BridgeDef): boolean { return this.flag(b.flag); }

  /** Solids for the physical body. */
  solids(): Solid[] {
    const list: Solid[] = [...this.terrain];
    for (const b of this.blocks.values()) list.push(b.solid);
    for (const g of this.gates) list.push(g.solid);
    for (const br of this.bridges) if (this.isBridgeActive(br.def)) list.push(br.solid);
    return list;
  }

  /** The spirit ignores spirit-passable walls, but not terrain. */
  spiritSolids(): Solid[] {
    return this.solids().filter((s) => !s.spiritPass);
  }

  /** The block directly beside a body standing at (x, y), if any. */
  blockBeside(x: number, y: number, halfW: number): string | null {
    for (const [id, b] of this.blocks) {
      if (Math.abs(y - b.solid.minY) > 0.05) continue;
      const gapRight = b.solid.minX - (x + halfW);
      const gapLeft = (x - halfW) - b.solid.maxX;
      if ((gapRight >= -0.02 && gapRight < 0.12) || (gapLeft >= -0.02 && gapLeft < 0.12)) return id;
    }
    return null;
  }

  /** Try to move a block horizontally along its track; returns the distance actually moved. */
  moveBlock(id: string, dx: number): number {
    const b = this.blocks.get(id);
    if (!b) return 0;
    const [lo, hi] = b.def.track;
    const half = b.def.size / 2;
    const cx = blockX(b);
    const nx = Math.max(lo, Math.min(hi, cx + dx));
    const moved: AABB = { minX: nx - half, maxX: nx + half, minY: b.solid.minY + 0.01, maxY: b.solid.maxY };
    for (const s of this.solids()) {
      if (s === b.solid) continue;
      if (overlaps(moved, s)) return 0;
    }
    b.solid.minX = nx - half;
    b.solid.maxX = nx + half;
    return nx - cx;
  }

  /** Return every block to its start (restart checkpoint keeps puzzles solvable). */
  resetBlocks(): void {
    for (const b of this.blocks.values()) {
      b.solid.minX = b.def.x - b.def.size / 2;
      b.solid.maxX = b.def.x + b.def.size / 2;
    }
  }

  activateFlag(flag: string): void {
    add(this.progress.flags, flag);
  }

  setSpiritView(on: boolean): void {
    this.spiritRoot.visible = on;
    for (const g of this.gates) if (g.def.spiritPass) setOpacity(g.view, on ? 0.45 : 1);
    this.syncViews();
  }

  /** Per-step logic: gates follow their conditions and never close onto the body. */
  update(dt: number, body: AABB): void {
    this.time += dt;
    for (const g of this.gates) {
      const d = g.def;
      if (!this.flag(d.flag) && g.open > 0.95 && body.minX > g.solid.maxX + 0.6) {
        add(this.progress.flags, d.flag); // passed through: stays open, no backtrack trap
      }
      const wantOpen = this.flag(d.flag) || this.holds(d.opens);
      const was = g.open;
      if (wantOpen) {
        g.open = Math.min(1, g.open + dt * 1.4);
      } else {
        const next = Math.max(0, g.open - dt * 1.8);
        const trial: AABB = { ...g.solid, minY: next * d.height, maxY: next * d.height + d.height };
        if (!overlaps(trial, body)) g.open = next;
      }
      // sound on the first frame of travel, either way
      if (was === 0 && g.open > 0) sfx.play('gate');
      else if (was === 1 && g.open < 1) sfx.play('gate', { rate: 0.85, vol: 0.7 });
      g.solid.minY = g.open * d.height;
      g.solid.maxY = g.solid.minY + d.height;
    }
    this.syncViews();
  }

  private syncViews(): void {
    for (const b of this.blocks.values()) b.view.position.x = blockX(b) - b.def.x;
    for (const g of this.gates) g.view.position.y = g.solid.minY;
    for (const [id, v] of this.plateViews) v.position.y = this.plateDown(id) ? -0.06 : 0;
    for (const br of this.bridges) {
      const on = this.isBridgeActive(br.def);
      br.view.visible = on;
      br.ghost.visible = !on;
    }
    for (const sw of this.switches) {
      const on = this.flag(sw.def.flag);
      sw.view.scale.setScalar(on ? 0.8 : 1 + Math.sin(this.time * 3) * 0.06);
      sw.view.rotation.z = on ? 0 : Math.sin(this.time * 0.8) * 0.1;
    }
    for (const m of this.def.memories) {
      const v = this.memoryViews.get(m.id)!;
      v.rotation.z = this.time * 0.4;
      v.scale.setScalar(has(this.progress.memories, m.id) ? 0.7 : 1);
    }
  }

  markSanctuaryUsed(id: string): void {
    const v = this.sanctuaryViews.get(id);
    if (v) v.userData.used = true;
  }

  dispose(): void {
    disposeGroup(this.root);
    disposeGroup(this.spiritRoot);
  }

  // ---------------------------------------------------------------- views

  private buildTerrain(): Group {
    const d = new Drawing();
    for (const t of this.def.terrain) {
      // chapter-end walls collide to their full height but are drawn as a low end wall,
      // above the jump apex, so they never fill the frame (title, ending, chapter starts)
      const boundary = t.maxY >= 12;
      const top = boundary ? 2.8 : t.maxY;
      const tall = !boundary && t.maxY > 4;
      slab(d, t.minX, t.maxX, t.minY, top, tall ? shade(this.pal.stone, 0.9) : this.pal.stone, INK);
      this.stoneSeams(d, t.minX, t.maxX, t.minY, top);
      if (!tall) this.mossCap(d, t.minX, t.maxX, top);
    }
    // ledge markers: a red ribbon tied at each grabbable corner
    for (const l of this.def.ledges) {
      const x = l.x, y = l.y, z = 0.65;
      const s = l.facing;
      d.face([[x, y - 0.05, z], [x - s * 0.35, y - 0.5, z], [x - s * 0.22, y - 0.6, z], [x, y - 0.25, z]], '#C9503C');
      d.line([[x, y - 0.05, z], [x - s * 0.35, y - 0.5, z]], INK * 0.5);
    }
    return d.toMeshes({ ink: this.pal.ink });
  }

  /** Staggered block courses on a stone front face (concept board). */
  private stoneSeams(d: Drawing, minX: number, maxX: number, minY: number, maxY: number): void {
    const z = 0.605, course = 0.62;
    const lo = Math.max(minY, maxY - course * 7);
    let row = 0;
    for (let y = maxY - course; y > lo; y -= course, row++) {
      d.line([[minX, y, z], [maxX, y, z]], INK * 0.35);
      let x = minX + (row % 2 ? 0.7 : 0) + 0.4;
      let k = 0;
      while (x < maxX - 0.3) {
        d.line([[x, y, z], [x, Math.min(maxY, y + course), z]], INK * 0.35);
        x += 1.3 + ((Math.sin((minX + row * 7.1 + k++) * 12.99) + 1) * 0.45);
      }
    }
  }

  /** Moss along the top edge of walkable stone, drooping over the front in tufts. */
  private mossCap(d: Drawing, minX: number, maxX: number, y: number): void {
    const moss = this.def.theme === 'crossing' ? shade(this.pal.foliage, 1.15) : this.pal.foliage;
    const dark = shade(moss, 0.82);
    const z = 0.62;
    d.face([[minX, y, z], [maxX, y, z], [maxX, y - 0.1, z], [minX, y - 0.1, z]], moss);
    let x = minX;
    let k = 0;
    while (x < maxX - 0.2) {
      const w = 0.35 + (Math.sin((minX + k) * 7.77) + 1) * 0.4;
      const h = 0.12 + (Math.sin((minX + k) * 3.13) + 1) * 0.09;
      const x1 = Math.min(maxX, x + w);
      if (k % 3 !== 2) d.face([[x, y - 0.09, z + 0.005], [x1, y - 0.09, z + 0.005], [(x + x1) / 2 + 0.05, y - 0.09 - h, z + 0.005]], k % 2 ? moss : dark);
      x = x1 + 0.1;
      k++;
    }
  }

  private buildBlock(b: BlockDef): Group {
    const d = new Drawing();
    slab(d, b.x - b.size / 2, b.x + b.size / 2, 0, b.size, '#8E7A5E', INK, 0.5, -0.5);
    // carved handle lines read as "movable"
    for (let y = 0.3; y < b.size; y += 0.4) d.line([[b.x - 0.3, y, 0.52], [b.x + 0.3, y, 0.52]], INK * 0.7);
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildPlate(p: PlateDef): Group {
    const d = new Drawing();
    slab(d, p.x - p.width / 2, p.x + p.width / 2, -0.02, 0.08, '#B89A5C', INK * 0.8, 0.55, -0.9);
    glyph(d, p.x, 0.04, 0.35, 0.57, INK * 0.4);
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildGate(g: GateDef): Group {
    const d = new Drawing();
    // gate drawn from y=0 and moved up by its open amount
    const fill = g.spiritPass ? '#7E8C8C' : '#6E5A4A';
    slab(d, g.x - g.width / 2, g.x + g.width / 2, 0, g.height, fill, INK, 0.5, -0.8);
    if (g.spiritPass) {
      // sealed shrine wall: spirit glyphs mark it permeable to the projected soul
      for (let y = 0.8; y < g.height; y += 1.2) glyph(d, g.x, y, 0.22, 0.53, INK * 0.4);
    } else {
      for (let y = 0.6; y < g.height; y += 0.8) d.line([[g.x - g.width / 2, y, 0.52], [g.x + g.width / 2, y, 0.52]], INK * 0.5);
    }
    const grp = d.toMeshes({ ink: this.pal.ink });
    const p = new Drawing();
    slab(p, g.x - g.width / 2 - 0.35, g.x - g.width / 2, 0, g.height + 0.6, this.pal.stone, INK, 0.7, -1);
    slab(p, g.x + g.width / 2, g.x + g.width / 2 + 0.35, 0, g.height + 0.6, this.pal.stone, INK, 0.7, -1);
    slab(p, g.x - g.width / 2 - 0.6, g.x + g.width / 2 + 0.6, g.height + 0.6, g.height + 0.95, shade(this.pal.stone, 0.7), INK, 0.75, -1.1);
    this.root.add(p.toMeshes({ ink: this.pal.ink }));
    return grp;
  }

  private buildBridge(br: BridgeDef, ghost: boolean): Group {
    const d = new Drawing();
    const color = ghost ? SPIRIT_COLOR : '#C9B48A';
    const y = br.y ?? 0;
    slab(d, br.minX, br.maxX, y - 0.35, y, color, INK * 0.8, 0.5, -1.2);
    for (let x = br.minX + 0.5; x < br.maxX; x += 0.8) d.line([[x, y - 0.35, 0.52], [x, y, 0.52]], INK * 0.4);
    d.line([[br.minX, y + 1.1, 0.5], [(br.minX + br.maxX) / 2, y + 0.8, 0.5], [br.maxX, y + 1.1, 0.5]], INK * 0.5);
    const g = d.toMeshes({ ink: ghost ? SPIRIT_INK : this.pal.ink });
    if (ghost) ghostify(g, 0.45);
    return g;
  }

  private buildSwitch(sw: SwitchDef): Group {
    const d = new Drawing();
    if (sw.kind === 'latch') {
      // shrine latch: a bar across a ring
      glyph(d, 0, 0, 0.45, 0.8, 0.05);
      d.face([[-0.35, -0.06, 0.81], [0.35, -0.06, 0.81], [0.35, 0.06, 0.81], [-0.35, 0.06, 0.81]], SOUL_GOLD);
    } else if (sw.kind === 'seal') {
      // crossing seal: a square knot
      d.line([[-0.4, -0.4, 0.8], [0.4, -0.4, 0.8], [0.4, 0.4, 0.8], [-0.4, 0.4, 0.8]], 0.06, true);
      d.face([[0, 0.25, 0.81], [0.25, 0, 0.81], [0, -0.25, 0.81], [-0.25, 0, 0.81]], SOUL_GOLD);
    } else {
      glyph(d, 0, 0, 0.55, 0.8, 0.06);
      d.face(circlePts(0, 0, 0.18, 0.8, 10), SOUL_GOLD);
    }
    const g = d.toMeshes({ ink: SPIRIT_INK });
    ghostify(g, 0.95, 22);
    g.position.set(sw.x, sw.y, 0);
    return g;
  }

  private buildMemory(x: number, y: number): Group {
    const d = new Drawing();
    glyph(d, 0, 0, 0.45, 0.8, 0.05);
    d.face([[0, 0.22, 0.81], [0.16, 0, 0.81], [0, -0.22, 0.81], [-0.16, 0, 0.81]], SOUL_GOLD);
    const g = d.toMeshes({ ink: SOUL_GOLD });
    ghostify(g, 0.9, 22);
    g.position.set(x, y, 0);
    return g;
  }

  private buildSanctuary(x: number): Group {
    const d = new Drawing();
    // river cairn with a ribbon pole
    let y = 0;
    const widths = [1.3, 1.0, 0.75, 0.5];
    for (let i = 0; i < widths.length; i++) {
      const w = widths[i], h = 0.32;
      d.shape([[x - w / 2, y, 0.3], [x + w / 2, y, 0.3], [x + w * 0.42, y + h, 0.3], [x - w * 0.42, y + h, 0.3]],
        shade(this.pal.stone, i % 2 ? 1.1 : 0.9), INK);
      y += h;
    }
    d.line([[x + 0.1, y, 0.28], [x + 0.15, y + 1.6, 0.28]], 0.05);
    d.face([[x + 0.15, y + 1.55, 0.3], [x + 0.65, y + 1.35, 0.3], [x + 0.55, y + 1.2, 0.3], [x + 0.15, y + 1.35, 0.3]], SOUL_GOLD);
    const g = d.toMeshes({ ink: this.pal.ink });
    // a steady gold double-loop light over the cairn: the rest point reads from afar
    const k = new Drawing();
    knot(k, 0, 0, 0, 0.32, SOUL_GOLD, 0);
    const light = k.toMeshes({ ink: SOUL_GOLD });
    ghostify(light, 0.85, 22);
    light.position.set(x - 0.05, y + 0.75, 0.35);
    light.userData.sanctuaryLight = true;
    g.add(light);
    return g;
  }

  private buildExit(): Group {
    const d = new Drawing();
    const x = this.def.exitX;
    d.line([[x, 0, 0.2], [x, 2.6, 0.2]], 0.06);
    d.face([[x, 2.5, 0.22], [x + 0.7, 2.3, 0.22], [x + 0.6, 2.1, 0.22], [x, 2.25, 0.22]], '#C9503C');
    return d.toMeshes({ ink: this.pal.ink });
  }
}

function blockX(b: BlockRt): number { return (b.solid.minX + b.solid.maxX) / 2; }

function condMentions(c: Condition, test: (c: Cond) => boolean): boolean {
  return Array.isArray(c) ? c.some(test) : test(c);
}

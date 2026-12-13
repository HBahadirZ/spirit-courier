import { Group } from 'three';
import { Drawing, disposeGroup } from '../render/drawing';
import { shade } from '../render/color';
import { slab, glyph, circlePts } from '../render/shapes';
import { ghostify } from '../render/ghost';
import { overlaps, type AABB, type Solid } from './collision';
import type { ChapterDef } from '../content/types';
import type { Palette } from '../content/palettes';
import { add, has, type Progress } from '../core/save';

const INK = 0.06;
export const SPIRIT_COLOR = '#9FE3EA';
export const SPIRIT_INK = '#4FA9C4';
export const SOUL_GOLD = '#F1C76A';

/**
 * Runtime chapter: static terrain, the puzzle objects (block, plate, gate,
 * bridge, anchor), memory glyphs and sanctuaries. Puzzle objects have explicit
 * ids and state; persistent results live in Progress.flags.
 */
export class Level {
  readonly root = new Group();
  /** Shown only while projected (revealed routes, anchors, glyphs). */
  readonly spiritRoot = new Group();

  private terrain: Solid[];
  readonly block: Solid & { id: string };
  private gateSolid: Solid;
  private gateOpen = 0;
  private bridgeSolid: Solid;

  private blockView: Group;
  private gateView: Group;
  private plateView: Group;
  private bridgeView: Group;
  private bridgeGhost: Group;
  private anchorView: Group;
  private memoryViews = new Map<string, Group>();
  private sanctuaryViews = new Map<string, Group>();
  private time = 0;

  constructor(readonly def: ChapterDef, private pal: Palette, private progress: Progress) {
    this.terrain = def.terrain.map((t) => ({ ...t }));
    const b = def.block;
    this.block = { id: 'block', minX: b.x - b.size / 2, maxX: b.x + b.size / 2, minY: 0, maxY: b.size };
    const g = def.gate;
    this.gateSolid = { id: 'gate', minX: g.x - g.width / 2, maxX: g.x + g.width / 2, minY: 0, maxY: g.height };
    this.bridgeSolid = { id: 'bridge', minX: def.bridge.minX, maxX: def.bridge.maxX, minY: -0.35, maxY: 0 };

    this.root.add(this.buildTerrain());
    this.blockView = this.buildBlock();
    this.plateView = this.buildPlate();
    this.gateView = this.buildGate();
    this.bridgeView = this.buildBridge(false);
    this.bridgeGhost = this.buildBridge(true);
    this.anchorView = this.buildAnchor();
    this.root.add(this.blockView, this.plateView, this.gateView, this.bridgeView);
    this.spiritRoot.add(this.bridgeGhost, this.anchorView);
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
    if (this.gateSolved) this.gateOpen = 1;
    this.syncViews();
  }

  /** Centre x of the pushable block. */
  get blockX(): number { return (this.block.minX + this.block.maxX) / 2; }

  get gateSolved(): boolean { return has(this.progress.flags, `${this.def.id}.gate`); }
  get bridgeActive(): boolean { return has(this.progress.flags, this.def.bridge.flag); }

  /** Solids for the physical body (ignoring the block when the block itself is moving). */
  solids(): Solid[] {
    const list: Solid[] = [...this.terrain, this.block, this.gateSolid];
    if (this.bridgeActive) list.push(this.bridgeSolid);
    return list;
  }

  /** The spirit ignores spirit-passable barriers and the block, but not terrain. */
  spiritSolids(): Solid[] {
    return this.solids().filter((s) => !s.spiritPass);
  }

  blockOnPlate(): boolean {
    const cx = (this.block.minX + this.block.maxX) / 2;
    return Math.abs(cx - this.def.plate.x) <= this.def.plate.width / 2;
  }

  /** Try to move the block horizontally; returns the distance actually moved. */
  moveBlock(dx: number): number {
    const [lo, hi] = this.def.block.track;
    const half = this.def.block.size / 2;
    const cx = (this.block.minX + this.block.maxX) / 2;
    let nx = Math.max(lo, Math.min(hi, cx + dx));
    // never push into another solid
    const moved: AABB = { minX: nx - half, maxX: nx + half, minY: this.block.minY + 0.01, maxY: this.block.maxY };
    for (const s of this.solids()) {
      if (s === this.block) continue;
      if (overlaps(moved, s)) return 0;
    }
    this.block.minX = nx - half;
    this.block.maxX = nx + half;
    return nx - cx;
  }

  resetBlock(): void {
    const b = this.def.block;
    this.block.minX = b.x - b.size / 2;
    this.block.maxX = b.x + b.size / 2;
  }

  activateFlag(flag: string): void {
    add(this.progress.flags, flag);
  }

  setSpiritView(on: boolean): void {
    this.spiritRoot.visible = on;
    this.bridgeGhost.visible = !this.bridgeActive;
  }

  /** Per-step logic: gate follows the plate; it never closes onto the body. */
  update(dt: number, body: AABB): void {
    this.time += dt;
    if (!this.gateSolved && body.minX > this.gateSolid.maxX + 0.6) {
      add(this.progress.flags, `${this.def.id}.gate`); // passed through: keep open so no backtrack trap
    }
    const wantOpen = this.gateSolved || this.blockOnPlate();
    const h = this.def.gate.height;
    if (wantOpen) {
      this.gateOpen = Math.min(1, this.gateOpen + dt * 1.4);
    } else {
      const next = Math.max(0, this.gateOpen - dt * 1.8);
      const trial: AABB = { ...this.gateSolid, minY: next * h, maxY: next * h + h };
      if (!overlaps(trial, body)) this.gateOpen = next;
    }
    this.gateSolid.minY = this.gateOpen * h;
    this.gateSolid.maxY = this.gateSolid.minY + h;
    this.syncViews();
  }

  private syncViews(): void {
    const cx = (this.block.minX + this.block.maxX) / 2;
    this.blockView.position.x = cx - this.def.block.x;
    this.gateView.position.y = this.gateSolid.minY;
    this.plateView.position.y = this.blockOnPlate() ? -0.06 : 0;
    this.bridgeView.visible = this.bridgeActive;
    this.bridgeGhost.visible = !this.bridgeActive;
    this.anchorView.scale.setScalar(this.bridgeActive ? 0.8 : 1 + Math.sin(this.time * 3) * 0.06);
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
      const tall = t.maxY > 4;
      slab(d, t.minX, t.maxX, t.minY, t.maxY, tall ? shade(this.pal.stone, 0.9) : this.pal.stone, INK);
      if (!tall && t.maxY <= 0.01) {
        // grassy lip along walkable ground
        d.face([[t.minX, t.maxY, 0.62], [t.maxX, t.maxY, 0.62], [t.maxX, t.maxY - 0.18, 0.62], [t.minX, t.maxY - 0.18, 0.62]], this.pal.foliage);
      }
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

  private buildBlock(): Group {
    const d = new Drawing();
    const b = this.def.block;
    slab(d, b.x - b.size / 2, b.x + b.size / 2, 0, b.size, '#8E7A5E', INK, 0.5, -0.5);
    // carved handle lines read as "movable"
    d.line([[b.x - 0.3, 0.3, 0.52], [b.x + 0.3, 0.3, 0.52]], INK * 0.7);
    d.line([[b.x - 0.3, 0.7, 0.52], [b.x + 0.3, 0.7, 0.52]], INK * 0.7);
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildPlate(): Group {
    const d = new Drawing();
    const p = this.def.plate;
    slab(d, p.x - p.width / 2, p.x + p.width / 2, -0.02, 0.08, '#B89A5C', INK * 0.8, 0.55, -0.9);
    glyph(d, p.x, 0.04, 0.35, 0.57, INK * 0.4);
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildGate(): Group {
    const d = new Drawing();
    const g = this.def.gate;
    // gate drawn from y=0 and moved up by its open amount
    slab(d, g.x - g.width / 2, g.x + g.width / 2, 0, g.height, '#6E5A4A', INK, 0.5, -0.8);
    for (let y = 0.6; y < g.height; y += 0.8) {
      d.line([[g.x - g.width / 2, y, 0.52], [g.x + g.width / 2, y, 0.52]], INK * 0.5);
    }
    const grp = d.toMeshes({ ink: this.pal.ink });
    // fixed posts either side
    const p = new Drawing();
    slab(p, g.x - g.width / 2 - 0.35, g.x - g.width / 2, 0, g.height + 0.6, this.pal.stone, INK, 0.7, -1);
    slab(p, g.x + g.width / 2, g.x + g.width / 2 + 0.35, 0, g.height + 0.6, this.pal.stone, INK, 0.7, -1);
    slab(p, g.x - g.width / 2 - 0.6, g.x + g.width / 2 + 0.6, g.height + 0.6, g.height + 0.95, shade(this.pal.stone, 0.7), INK, 0.75, -1.1);
    const posts = p.toMeshes({ ink: this.pal.ink });
    this.root.add(posts);
    return grp;
  }

  private buildBridge(ghost: boolean): Group {
    const d = new Drawing();
    const br = this.def.bridge;
    const color = ghost ? SPIRIT_COLOR : '#C9B48A';
    slab(d, br.minX, br.maxX, -0.35, 0, color, INK * 0.8, 0.5, -1.2);
    for (let x = br.minX + 0.5; x < br.maxX; x += 0.8) {
      d.line([[x, -0.35, 0.52], [x, 0, 0.52]], INK * 0.4);
    }
    // ribbon rails
    d.line([[br.minX, 1.1, 0.5], [(br.minX + br.maxX) / 2, 0.8, 0.5], [br.maxX, 1.1, 0.5]], INK * 0.5);
    const g = d.toMeshes({ ink: ghost ? SPIRIT_INK : this.pal.ink });
    if (ghost) ghostify(g, 0.45);
    return g;
  }

  private buildAnchor(): Group {
    const d = new Drawing();
    const a = this.def.anchor;
    glyph(d, 0, 0, 0.55, 0.8, 0.06);
    d.face(circlePts(0, 0, 0.18, 0.8, 10), SOUL_GOLD);
    const g = d.toMeshes({ ink: SPIRIT_INK });
    ghostify(g, 0.95, 22);
    g.position.set(a.x, a.y, 0);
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
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildExit(): Group {
    const d = new Drawing();
    const x = this.def.exitX;
    d.line([[x, 0, 0.2], [x, 2.6, 0.2]], 0.06);
    d.face([[x, 2.5, 0.22], [x + 0.7, 2.3, 0.22], [x + 0.6, 2.1, 0.22], [x, 2.25, 0.22]], '#C9503C');
    return d.toMeshes({ ink: this.pal.ink });
  }
}

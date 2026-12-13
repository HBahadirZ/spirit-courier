import { Group } from 'three';
import { Drawing } from '../render/drawing';
import { shade } from '../render/color';
import { circlePts, glyph } from '../render/shapes';
import { ghostify, setOpacity } from '../render/ghost';
import { SPIRIT_COLOR, SPIRIT_INK, SOUL_GOLD } from '../world/level';
import { newEnemyCombat, type EnemyCombat } from './rules';
import type { EncounterEnemyPlacement, EnemyDef } from '../content/types';

type ActorState = 'patrol' | 'combat' | 'purifying' | 'gone';

/** World presence of one enemy: patrol, telegraph poses, ring, purification. */
export class EnemyActor {
  readonly view = new Group();
  private figure: Group;
  /** Warden's scythe arm, or the Wisp's ribbon tails; driven by pose.arm. */
  private limb: Group;
  private ring: Group;
  private weakGlyph: Group;
  private motes: Group;
  combat: EnemyCombat;
  state: ActorState = 'patrol';
  x: number;
  y = 0;
  prevX: number;
  facing: 1 | -1 = -1;
  inspected = false;
  private dir = 1;
  private idleT = 0;
  private purifyT = 0;
  /** Combat pose offsets driven by the encounter. */
  readonly pose = { x: 0, lean: 0, flinch: 0, arm: 0 };
  private flash = 0;

  constructor(readonly def: EnemyDef, readonly place: EncounterEnemyPlacement, ink: string) {
    this.combat = newEnemyCombat(def);
    this.x = this.prevX = place.x;
    const built = def.id === 'ribbon_wisp' ? buildWisp() : buildWarden(ink);
    this.figure = built.group;
    this.limb = built.limb;
    if (def.floating) this.y = 0.6;
    this.ring = buildRing();
    this.ring.visible = false;
    this.weakGlyph = buildWeakness(def);
    this.weakGlyph.visible = false;
    this.motes = buildMotes();
    this.motes.visible = false;
    this.view.add(this.figure, this.ring, this.weakGlyph, this.motes);
  }

  get alive(): boolean { return this.combat.hp > 0; }
  get height(): number { return this.def.id === 'ribbon_wisp' ? 1.6 : 2.4; }
  get centreY(): number { return this.y + this.height * 0.55; }

  updatePatrol(dt: number): void {
    this.prevX = this.x;
    if (this.state !== 'patrol') return;
    const [lo, hi] = this.place.patrol;
    if (this.idleT > 0) {
      this.idleT -= dt;
      return;
    }
    this.x += this.dir * 1.1 * dt;
    this.facing = this.dir > 0 ? 1 : -1;
    if (this.x > hi) { this.x = hi; this.dir = -1; this.idleT = 1.2; }
    if (this.x < lo) { this.x = lo; this.dir = 1; this.idleT = 1.2; }
  }

  setWeaknessVisible(on: boolean): void {
    this.weakGlyph.visible = on && this.inspected && this.state !== 'gone';
  }

  /** Telegraph ring: progress 0 → 1 reaches impact. Hidden when null. */
  setRing(progress: number | null): void {
    if (progress === null) { this.ring.visible = false; return; }
    this.ring.visible = true;
    const p = Math.min(1, Math.max(0, progress));
    const s = 2.4 - 1.9 * p;
    this.ring.scale.setScalar(s);
    setOpacity(this.ring, 0.35 + 0.65 * p);
  }

  hitFlash(): void { this.flash = 1; }

  startPurify(): void {
    this.state = 'purifying';
    this.purifyT = 0;
    this.ring.visible = false;
    this.weakGlyph.visible = false;
    this.motes.visible = true;
    ghostify(this.figure, 1, 5);
  }

  /** Returns true while the purification animation is still playing. */
  updatePurify(dt: number): boolean {
    if (this.state !== 'purifying') return false;
    this.purifyT += dt;
    const t = Math.min(1, this.purifyT / 1.6);
    setOpacity(this.figure, 1 - t);
    this.figure.scale.set(1 - t * 0.3, 1 + t * 0.4, 1);
    this.motes.position.y = t * 2.2;
    setOpacity(this.motes, t < 0.7 ? 1 : (1 - t) / 0.3);
    if (t >= 1) {
      this.state = 'gone';
      this.view.visible = false;
      return false;
    }
    return true;
  }

  /** Restore for an encounter retry. */
  reset(): void {
    this.combat = newEnemyCombat(this.def);
    this.state = 'combat';
    this.view.visible = true;
    this.figure.scale.set(1, 1, 1);
    this.pose.arm = 0;
    this.motes.visible = false;
    this.figure.traverse((o) => {
      const m = (o as { material?: { opacity: number; transparent: boolean; depthTest: boolean; depthWrite: boolean } }).material;
      if (m) { m.opacity = 1; m.depthTest = true; if (this.def.id !== 'ribbon_wisp') { m.transparent = false; m.depthWrite = true; } }
    });
    if (this.def.id === 'ribbon_wisp') ghostify(this.figure, 0.85, 5);
  }

  syncView(alpha: number, time: number): void {
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const hover = this.def.floating ? Math.sin(time * 2.2 + this.place.x) * 0.15 : 0;
    this.view.position.set(x + this.pose.x, this.y + hover, -0.1);
    this.figure.scale.x = Math.abs(this.figure.scale.x) * this.facing * -1;
    const breathe = this.state === 'patrol' ? Math.sin(time * 1.8) * 0.03 : 0;
    this.figure.rotation.z = this.pose.lean * this.facing + breathe - this.pose.flinch * 0.25 * this.facing;
    this.flash = Math.max(0, this.flash - 0.08);
    this.figure.position.x = -this.flash * 0.15 * this.facing;
    if (this.def.id === 'ribbon_wisp') {
      const k = 1 + Math.max(0, -this.pose.arm) * 0.35;
      this.limb.scale.set(k, k + Math.sin(time * 6) * 0.05, 1);
      this.limb.rotation.z = Math.sin(time * 3) * 0.08 + Math.max(0, this.pose.arm) * 0.5;
    } else {
      const idle = this.state === 'patrol' ? Math.sin(time * 1.5) * 0.06 : 0;
      this.limb.rotation.z = this.pose.arm + idle;
    }
    this.ring.position.set(0, this.height * 0.55, 0.5);
    this.weakGlyph.position.set(0, this.height + 0.7, 0.5);
    this.weakGlyph.rotation.z = time * 0.6;
  }
}

function buildWarden(ink: string): { group: Group; limb: Group } {
  const d = new Drawing();
  const reed = '#8C8A5A';
  const W = 0.05;
  // legs: bundled reeds
  d.shape([[-0.45, 0, 0.1], [-0.15, 0, 0.1], [-0.1, 0.9, 0.1], [-0.35, 0.9, 0.1]], shade(reed, 0.8), W);
  d.shape([[0.15, 0, 0.1], [0.45, 0, 0.1], [0.35, 0.9, 0.1], [0.1, 0.9, 0.1]], shade(reed, 0.8), W);
  // torso
  d.shape([[-0.6, 0.85, 0.12], [0.6, 0.85, 0.12], [0.45, 2.0, 0.12], [-0.45, 2.0, 0.12]], reed, W);
  for (let i = -2; i <= 2; i++) d.line([[i * 0.18, 0.95, 0.13], [i * 0.15, 1.9, 0.13]], 0.025);
  // bound ribbon (corruption: dark violet)
  d.face([[-0.6, 1.3, 0.14], [0.6, 1.45, 0.14], [0.6, 1.6, 0.14], [-0.6, 1.45, 0.14]], '#4B3A5A');
  // wooden mask
  d.shape([[-0.3, 2.0, 0.15], [0.3, 2.0, 0.15], [0.25, 2.55, 0.15], [0, 2.7, 0.15], [-0.25, 2.55, 0.15]], '#C8B08A', W);
  d.face([[-0.17, 2.3, 0.16], [-0.05, 2.3, 0.16], [-0.08, 2.38, 0.16], [-0.17, 2.38, 0.16]], '#302E34');
  d.face([[0.05, 2.3, 0.16], [0.17, 2.3, 0.16], [0.17, 2.38, 0.16], [0.08, 2.38, 0.16]], '#302E34');
  // reed crown
  for (let i = 0; i < 5; i++) {
    const x = -0.24 + i * 0.12;
    d.line([[x, 2.55, 0.14], [x * 1.6, 3.0 + (i % 2) * 0.15, 0.14]], 0.03);
  }
  const g = new Group();
  g.add(d.toMeshes({ ink }));
  // reed scythe arm, pivoting at the shoulder (local x points toward the courier = -x)
  const a = new Drawing();
  a.line([[0, 0, 0.2], [-0.6, -0.7, 0.2]], 0.07);
  a.face([[-0.6, -0.7, 0.21], [-1.0, -0.1, 0.21], [-0.65, -0.55, 0.21]], shade(reed, 1.2));
  a.line([[-0.6, -0.7, 0.22], [-1.0, -0.1, 0.22]], 0.035);
  const limb = new Group();
  limb.add(a.toMeshes({ ink }));
  limb.position.set(-0.55, 1.6, 0);
  g.add(limb);
  return { group: g, limb };
}

function buildWisp(): { group: Group; limb: Group } {
  const d = new Drawing();
  const body = circlePts(0, 0.9, 0.45, 0.1, 14, 0.55);
  d.shape(body, SPIRIT_COLOR, 0.05);
  d.face(circlePts(-0.12, 1.0, 0.07, 0.12, 8), '#253238');
  d.face(circlePts(0.12, 1.0, 0.07, 0.12, 8), '#253238');
  d.face([[-0.5, 1.3, 0.11], [0.5, 1.2, 0.11], [0.45, 1.32, 0.11], [-0.5, 1.42, 0.11]], '#6B4E8A');
  // trailing ribbons, pivoting under the body
  const r = new Drawing();
  const ribbons: [number, number][] = [[-0.3, 0], [0, -0.1], [0.3, 0]];
  for (const [rx, ry] of ribbons) {
    r.line([[rx, ry, 0.08], [rx * 1.6, ry - 0.4, 0.08], [rx * 1.2, ry - 0.8, 0.08]], 0.09);
  }
  const limb = new Group();
  limb.add(r.toMeshes({ ink: '#6B4E8A' }));
  limb.position.set(0, 0.45, 0);
  const g = new Group();
  g.add(d.toMeshes({ ink: SPIRIT_INK }), limb);
  ghostify(g, 0.85, 5);
  return { group: g, limb };
}

function buildRing(): Group {
  const d = new Drawing();
  d.line(circlePts(0, 0, 0.5, 0, 28), 0.05, true);
  const g = d.toMeshes({ ink: SOUL_GOLD });
  ghostify(g, 1, 30);
  return g;
}

function buildWeakness(def: EnemyDef): Group {
  const d = new Drawing();
  glyph(d, 0, 0, 0.35, 0, 0.04);
  if (def.weakness === 'spiritual') {
    d.face(circlePts(0, 0, 0.14, 0.01, 10), SPIRIT_COLOR);
  } else {
    d.face([[-0.05, -0.2, 0.01], [0.05, -0.2, 0.01], [0.05, 0.2, 0.01], [-0.05, 0.2, 0.01]], '#C9503C');
  }
  const g = d.toMeshes({ ink: SOUL_GOLD });
  ghostify(g, 0.95, 26);
  return g;
}

function buildMotes(): Group {
  const d = new Drawing();
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.22, y = 0.6 + (i % 3) * 0.6;
    d.line([[x, y, 0.3], [x + 0.1, y + 0.5, 0.3], [x - 0.05, y + 0.9, 0.3]], 0.05);
  }
  const g = d.toMeshes({ ink: SOUL_GOLD });
  ghostify(g, 1, 28);
  return g;
}

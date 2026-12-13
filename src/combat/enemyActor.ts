import { Group } from 'three';
import { Drawing, disposeGroup } from '../render/drawing';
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
  /** Holds the figure at the enemy's visual scale; purification animates `figure` inside it. */
  private body = new Group();
  /** The telegraphing limb (scythe arm, ribbons, head, clapper, lantern arm); driven by pose.arm. */
  private limb: Group;
  private kind: Built['kind'];
  private ghostly: boolean;
  private armScale: number;
  private baseHeight: number;
  private ring: Group;
  /** fixed ring at the impact size: where the closing ring lands */
  private ringTarget: Group;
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
    const built = buildFigure(def.id, ink);
    this.figure = built.group;
    this.limb = built.limb;
    this.kind = built.kind;
    this.ghostly = built.ghostly;
    this.armScale = built.armScale;
    this.baseHeight = built.height;
    this.body.add(this.figure);
    this.body.scale.setScalar(def.scale ?? 1);
    if (def.floating) this.y = 0.6;
    this.ring = buildRing();
    this.ring.visible = false;
    this.ringTarget = buildRing();
    this.ringTarget.visible = false;
    this.weakGlyph = buildWeakness(def);
    this.weakGlyph.visible = false;
    this.motes = buildMotes();
    this.motes.visible = false;
    this.view.add(this.body, this.ring, this.ringTarget, this.weakGlyph, this.motes);
  }

  get alive(): boolean { return this.combat.hp > 0; }
  get height(): number { return this.baseHeight * (this.def.scale ?? 1); }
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

  /**
   * Telegraph ring: progress 0 → 1 reaches impact. Hidden when null.
   * `hot` marks the defend window: the target ring flares so the moment reads
   * even for a player who is not tracking the shrinking ring's size.
   */
  setRing(progress: number | null, hot = false): void {
    if (progress === null) { this.ring.visible = false; this.ringTarget.visible = false; return; }
    this.ring.visible = true;
    this.ringTarget.visible = true;
    const p = Math.min(1, Math.max(0, progress));
    const s = 3.2 - 2.1 * p; // lands at 1.1: the target ring's size
    this.ring.scale.setScalar(s);
    setOpacity(this.ring, 0.35 + 0.65 * p);
    this.ringTarget.scale.setScalar(hot ? 1.22 : 1.1);
    setOpacity(this.ringTarget, hot ? 1 : 0.3);
  }

  /** Free GPU geometry and materials; call after removing the view from the scene. */
  dispose(): void { disposeGroup(this.view); }

  hitFlash(): void { this.flash = 1; }

  startPurify(): void {
    this.state = 'purifying';
    this.purifyT = 0;
    this.ring.visible = false;
    this.ringTarget.visible = false;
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
      if (m) { m.opacity = 1; m.depthTest = true; if (!this.ghostly) { m.transparent = false; m.depthWrite = true; } }
    });
    if (this.ghostly) ghostify(this.figure, 0.85, 5);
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
    if (this.kind === 'ribbons') {
      const k = 1 + Math.max(0, -this.pose.arm) * 0.35;
      this.limb.scale.set(k, k + Math.sin(time * 6) * 0.05, 1);
      this.limb.rotation.z = Math.sin(time * 3) * 0.08 + Math.max(0, this.pose.arm) * 0.5;
    } else {
      const idle = this.state === 'patrol' ? Math.sin(time * 1.5) * 0.06 : 0;
      this.limb.rotation.z = this.pose.arm * this.armScale + idle;
    }
    this.ring.position.set(0, this.height * 0.55, 0.5);
    this.ringTarget.position.copy(this.ring.position);
    this.weakGlyph.position.set(0, this.height + 0.7, 0.5);
    this.weakGlyph.rotation.z = time * 0.6;
  }
}

interface Built { group: Group; limb: Group; kind: 'arm' | 'ribbons'; ghostly: boolean; armScale: number; height: number }

function buildFigure(id: string, ink: string): Built {
  switch (id) {
    case 'ribbon_wisp': return { ...buildWisp(), kind: 'ribbons', ghostly: true, armScale: 1, height: 1.6 };
    case 'hollow_ox': return { ...buildOx(ink), kind: 'arm', ghostly: false, armScale: 0.28, height: 2.1 };
    case 'bell_sentinel': return { ...buildSentinel(), kind: 'arm', ghostly: true, armScale: 0.55, height: 2.3 };
    case 'keeper': return { ...buildKeeper(), kind: 'arm', ghostly: true, armScale: 0.9, height: 3.5 };
    default: return { ...buildWarden(ink), kind: 'arm', ghostly: false, armScale: 1, height: 2.4 };
  }
}

/** Heavy temple ox, hollowed out. Faces -x; the head is the telegraphing limb. */
function buildOx(ink: string): { group: Group; limb: Group } {
  const hide = '#7A6A58', bone = '#D8C9A8', hollow = '#2B2730';
  const W = 0.05;
  const d = new Drawing();
  for (const lx of [-0.85, -0.45, 0.45, 0.85]) {
    d.shape([[lx - 0.16, 0, 0.08], [lx + 0.16, 0, 0.08], [lx + 0.14, 0.75, 0.08], [lx - 0.14, 0.75, 0.08]], shade(hide, 0.75), W);
  }
  d.shape([[-1.15, 0.6, 0.12], [1.1, 0.6, 0.12], [1.25, 1.2, 0.12], [1.0, 1.75, 0.12], [-0.6, 1.95, 0.12], [-1.1, 1.55, 0.12]], hide, W);
  // the hollow: an empty flank showing the dark inside
  d.shape(circlePts(0.15, 1.2, 0.42, 0.13, 12, 0.3), hollow, W * 0.8);
  // corrupted temple harness
  d.face([[-0.75, 0.62, 0.14], [-0.55, 0.62, 0.14], [-0.35, 1.9, 0.14], [-0.55, 1.92, 0.14]], '#4B3A5A');
  d.face([[0.5, 1.85, 0.14], [0.9, 1.72, 0.14], [0.95, 1.85, 0.14], [0.55, 1.98, 0.14]], '#C9503C');
  d.line([[1.15, 1.4, 0.12], [1.5, 0.9, 0.12], [1.45, 0.6, 0.12]], 0.05);
  const g = new Group();
  g.add(d.toMeshes({ ink }));
  // head on the neck pivot
  const h = new Drawing();
  h.shape([[0.1, 0.3, 0.2], [-0.55, 0.28, 0.2], [-0.9, -0.2, 0.2], [-0.62, -0.55, 0.2], [0.05, -0.25, 0.2]], shade(hide, 1.1), W);
  h.shape([[-0.7, -0.25, 0.21], [-0.9, -0.2, 0.21], [-0.62, -0.55, 0.21], [-0.5, -0.4, 0.21]], bone, W * 0.7);
  h.face(circlePts(-0.42, 0.02, 0.07, 0.22, 8), '#E9D27A');
  h.line([[-0.25, 0.28, 0.22], [-0.1, 0.65, 0.22], [-0.35, 0.95, 0.22]], 0.08);
  h.line([[-0.45, 0.28, 0.22], [-0.65, 0.6, 0.22], [-0.95, 0.75, 0.22]], 0.08);
  const limb = new Group();
  limb.add(h.toMeshes({ ink }));
  limb.position.set(-1.0, 1.45, 0);
  g.add(limb);
  return { group: g, limb };
}

/** Floating shrine bell; the clapper swings out on the windup. */
function buildSentinel(): { group: Group; limb: Group } {
  const bronze = '#8FA39E';
  const d = new Drawing();
  // hanging yoke and ropes
  d.shape([[-0.7, 2.25, 0.08], [0.7, 2.25, 0.08], [0.6, 2.4, 0.08], [-0.6, 2.4, 0.08]], '#5E4E44', 0.05);
  d.line([[0, 2.25, 0.09], [0, 2.0, 0.09]], 0.06);
  // bell body: dome to flared lip
  const pts: [number, number, number][] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = 2.0 - t * 1.55;
    const w = 0.32 + Math.pow(t, 1.8) * 0.6;
    pts.push([-w, y, 0.1]);
  }
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    const y = 2.0 - t * 1.55;
    const w = 0.32 + Math.pow(t, 1.8) * 0.6;
    pts.push([w, y, 0.1]);
  }
  d.shape(pts, bronze, 0.05);
  // bands and a single lantern eye
  d.line([[-0.55, 1.05, 0.11], [0.55, 1.05, 0.11]], 0.04);
  d.line([[-0.8, 0.6, 0.11], [0.8, 0.6, 0.11]], 0.04);
  d.shape(circlePts(-0.05, 1.45, 0.17, 0.12, 10), '#F1C76A', 0.04);
  d.face(circlePts(-0.07, 1.45, 0.06, 0.13, 8), '#253238');
  // trailing prayer ribbons
  d.line([[-0.85, 0.5, 0.09], [-1.2, 0.1, 0.09], [-1.0, -0.3, 0.09]], 0.07);
  d.line([[0.85, 0.5, 0.09], [1.15, 0.0, 0.09], [1.3, -0.25, 0.09]], 0.07);
  const g = new Group();
  g.add(d.toMeshes({ ink: SPIRIT_INK }));
  // clapper
  const c = new Drawing();
  c.line([[0, 0, 0.12], [0, -0.75, 0.12]], 0.06);
  c.shape(circlePts(0, -0.85, 0.16, 0.13, 10), '#5E4E44', 0.04);
  const limb = new Group();
  limb.add(c.toMeshes({ ink: SPIRIT_INK }));
  limb.position.set(0, 0.75, 0);
  g.add(limb);
  ghostify(g, 0.92, 5);
  return { group: g, limb };
}

/** The Keeper of the Crossing: a tall robed guardian with a lantern pole. */
function buildKeeper(): { group: Group; limb: Group } {
  const robe = '#6B6684', pale = '#E6DCCB';
  const d = new Drawing();
  d.shape([[-0.95, 0, 0.1], [0.95, 0, 0.1], [0.5, 2.6, 0.1], [-0.5, 2.6, 0.1]], robe, 0.06);
  for (const y of [0.5, 1.25]) d.face([[-0.85 + y * 0.17, y, 0.11], [0.85 - y * 0.17, y, 0.11], [0.82 - y * 0.17, y + 0.14, 0.11], [-0.82 + y * 0.17, y + 0.14, 0.11]], '#4B3A5A');
  // hood and mask with an empty face
  d.shape([[-0.62, 2.45, 0.12], [0.62, 2.45, 0.12], [0.35, 3.25, 0.12], [0, 3.55, 0.12], [-0.35, 3.25, 0.12]], shade(robe, 0.75), 0.06);
  d.shape(circlePts(-0.05, 2.85, 0.27, 0.13, 12, 0.34), pale, 0.05);
  d.face(circlePts(-0.05, 2.82, 0.12, 0.14, 10, 0.18), '#1F1B26');
  // crossing-gate crown
  d.shape([[-0.85, 3.55, 0.14], [0.85, 3.55, 0.14], [0.95, 3.72, 0.14], [-0.95, 3.72, 0.14]], '#8E5A48', 0.05);
  d.line([[-0.5, 3.2, 0.13], [-0.5, 3.55, 0.13]], 0.06);
  d.line([[0.5, 3.2, 0.13], [0.5, 3.55, 0.13]], 0.06);
  // trailing soul ribbons
  d.line([[0.7, 1.6, 0.09], [1.2, 1.1, 0.09], [1.05, 0.5, 0.09]], 0.07);
  d.line([[0.85, 0.6, 0.09], [1.35, 0.25, 0.09], [1.4, -0.15, 0.09]], 0.07);
  const g = new Group();
  g.add(d.toMeshes({ ink: '#383046' }));
  // lantern pole arm (points toward -x, the courier)
  const a = new Drawing();
  a.line([[0, 0, 0.2], [-0.35, -0.45, 0.2]], 0.12);
  a.line([[-0.35, -0.45, 0.21], [-1.4, 0.4, 0.21]], 0.06);
  a.line([[-1.4, 0.4, 0.21], [-1.4, 0.1, 0.21]], 0.03);
  a.shape([[-1.55, 0.1, 0.22], [-1.25, 0.1, 0.22], [-1.28, -0.3, 0.22], [-1.52, -0.3, 0.22]], '#F1C76A', 0.04);
  const limb = new Group();
  limb.add(a.toMeshes({ ink: '#383046' }));
  limb.position.set(-0.45, 2.15, 0);
  g.add(limb);
  ghostify(g, 0.94, 5);
  return { group: g, limb };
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

/** Gold ring on a dark ink backing so it reads over pale skies and olive bodies alike. */
function buildRing(): Group {
  const back = new Drawing();
  back.line(circlePts(0, 0, 0.5, 0, 32), 0.075, true);
  const under = back.toMeshes({ ink: '#1E1A22' });
  ghostify(under, 0.85, 29);
  const front = new Drawing();
  front.line(circlePts(0, 0, 0.5, 0.005, 32), 0.04, true);
  const over = front.toMeshes({ ink: SOUL_GOLD });
  ghostify(over, 1, 30);
  const g = new Group();
  g.add(under, over);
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

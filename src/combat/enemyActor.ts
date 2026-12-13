import { Group } from 'three';
import { Drawing, disposeGroup } from '../render/drawing';
import { buildKeeper, buildOx, buildSentinel, buildWarden, buildWisp } from './enemyFigures';
import { circlePts, glyph } from '../render/shapes';
import { ghostify, setOpacity } from '../render/ghost';
import { SPIRIT_COLOR, SOUL_GOLD } from '../world/level';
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
    const t = Math.min(1, this.purifyT / (this.def.phases?.length ? 2.5 : 1.2));
    setOpacity(this.figure, 1 - t);
    this.figure.scale.set(1 - t * 0.3, 1 + t * 0.4, 1);
    // pale gold ribbons unwind upward, each on its own speed and sway
    this.motes.children.forEach((r, i) => {
      const k = 0.7 + (i % 4) * 0.18;
      r.position.y = this.height * (0.15 + (i % 3) * 0.2) + t * 2.6 * k * (this.def.scale ?? 1);
      r.position.x = r.userData.x0 + Math.sin(this.purifyT * 3 + i) * 0.25;
      r.rotation.z = Math.sin(this.purifyT * 4 + i * 1.7) * 0.35;
      r.scale.y = 0.6 + t * 0.8;
    });
    setOpacity(this.motes, t < 0.6 ? Math.min(1, t * 5) : (1 - t) / 0.4);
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
    // per-creature windup weight (spec §9): the bell tilts hard, the ox barely leans
    const leanK = this.def.id === 'bell_sentinel' ? 1.5 : this.def.id === 'hollow_ox' ? 0.6 : 1;
    this.figure.rotation.z = this.pose.lean * leanK * this.facing + breathe - this.pose.flinch * 0.25 * this.facing;
    // the warden draws its reed scythe across its body: the torso twists away on the windup
    const inner = this.figure.children[0];
    if (inner && this.def.id === 'reed_warden') inner.rotation.y = 0.55 + Math.max(0, -this.pose.arm) * 0.25;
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

/** Purification: pale gold ribbons that rise and sway as the ink lets go (art bible §9). */
function buildMotes(): Group {
  const g = new Group();
  for (let i = 0; i < 9; i++) {
    const d = new Drawing();
    const pts: [number, number][] = [];
    for (let k = 0; k <= 6; k++) pts.push([Math.sin(k * 0.9 + i) * 0.2, k * 0.3]);
    const w = 0.09 + (i % 3) * 0.025;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
      const w0 = w * (1 - k / 7), w1 = w * (1 - (k + 1) / 7);
      d.face([[x0 - w0, y0, 0.3], [x0 + w0, y0, 0.3], [x1 + w1, y1, 0.3], [x1 - w1, y1, 0.3]], i % 3 === 0 ? '#FFF1C9' : SOUL_GOLD);
    }
    const r = d.toMeshes({ ink: SOUL_GOLD });
    r.userData.x0 = (i - 4) * 0.2;
    g.add(r);
  }
  ghostify(g, 1, 28);
  return g;
}

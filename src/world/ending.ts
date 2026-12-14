import { Group } from 'three';
import { Drawing, disposeGroup } from '../render/drawing';
import { arcBand, circlePts, knot } from '../render/shapes';
import { ghostify, setOpacity } from '../render/ghost';
import { CourierRig, NEUTRAL } from '../player/rig';
import type { Courier } from '../player/courier';
import type { CameraRig } from '../render/cameraRig';
import type { Effects } from '../render/effects';
import type { Stage } from '../render/stage';
import type { Hud } from '../ui/hud';
import type { ChapterDef } from '../content/types';

const GOLD = '#F1C76A';
const SPIRIT = '#9FE3EA';

interface Beat { at: number; who?: 'Mara' | 'You'; text: string; hold: number }

/** GD-11 reunion and farewell (beat sheet 3.06–3.07). Short, readable, skippable lines. */
const LINES: Beat[] = [
  { at: 2.2, who: 'Mara', text: 'You came all this way.', hold: 3.2 },
  { at: 5.8, who: 'You', text: 'I followed your ribbons. Every knot was yours.', hold: 3.6 },
  { at: 9.8, who: 'Mara', text: 'Then you know I can\'t come back with you. The crossing closed, and I waited here.', hold: 4.6 },
  { at: 14.8, who: 'You', text: 'Then I\'ll guide you the rest of the way. That\'s what couriers do.', hold: 4.2 },
  { at: 25.2, who: 'Mara', text: 'Keep the ribbons tied. Someone else will need them.', hold: 4 },
  { at: 30, who: 'You', text: 'Go on. The river remembers the way.', hold: 3.6 },
];
const WALK_AT = 19.4;
const RISE_AT = 26.5;
const END_AT = 35.8;

export interface EndingHost { courier: Courier; rig: CameraRig; effects: Effects; stage: Stage; hud: Hud }

/**
 * The crossing gate (always present in the final chapter, lit once the
 * Keeper is purified) and the scripted farewell with Mara.
 */
export class Ending {
  readonly root = new Group();
  private gateGlow: Group;
  private mara: CourierRig;
  private maraX: number;
  private maraY = 0;
  private maraAlpha = 0;
  private t = -1;
  private lineIdx = 0;
  private lit = 0;
  active = false;

  constructor(private def: NonNullable<ChapterDef['ending']>, ink: string) {
    const gx = def.gateX;
    const d = new Drawing();
    // the crossing (art bible D2): a great ring split at the crown and the foot, the knot
    // holding the top gap, ribbons hanging from both halves, and stone feet on the deck
    const cy = 5.4, r = 4.8, w = 0.78, g = 0.11, z = -0.6;
    const ring = '#9A4A3C', inner = '#C46A52';
    for (const side of [-1, 1]) {
      const fx = gx + side * r * 0.74;
      d.shape([[fx - 0.75, -1.4, z - 0.02], [fx + 0.75, -1.4, z - 0.02], [fx + 0.5, cy - r * 0.62, z - 0.02], [fx - 0.5, cy - r * 0.62, z - 0.02]], '#7E6F78', 0.07);
    }
    arcBand(d, gx, cy, z, r, w, Math.PI / 2 + g, Math.PI * 1.5 - g, ring, 0.07, 22);
    arcBand(d, gx, cy, z, r, w, -Math.PI / 2 + g, Math.PI / 2 - g, ring, 0.07, 22);
    arcBand(d, gx, cy, z + 0.01, r - w * 0.38, w * 0.22, Math.PI / 2 + g * 1.8, Math.PI * 1.5 - g * 1.8, inner, 0, 20);
    arcBand(d, gx, cy, z + 0.01, r - w * 0.38, w * 0.22, -Math.PI / 2 + g * 1.8, Math.PI / 2 - g * 1.8, inner, 0, 20);
    knot(d, gx, cy + r - w * 0.45, z + 0.02, 0.7, GOLD, 0.05);
    for (let i = 0; i < 8; i++) {
      // ribbons hang from the upper shoulders of each half
      const side = i % 2 ? 1 : -1;
      const a = Math.PI / 2 - side * (0.35 + (i >> 1) * 0.16);
      const x = gx + Math.cos(a) * (r - w), y = cy + Math.sin(a) * (r - w);
      const len = 1.1 + ((i * 5) % 3) * 0.45;
      d.face([[x - 0.09, y, z + 0.03], [x + 0.09, y, z + 0.03], [x + 0.14, y - len, z + 0.03], [x - 0.02, y - len - 0.15, z + 0.03]], i % 3 === 0 ? GOLD : '#C9503C');
    }
    this.root.add(d.toMeshes({ ink }));
    const glow = new Drawing();
    // soft layered light: wide faint veil, then a brighter core, all above the deck
    const arch = (w: number, top: number, z: number): [number, number, number][] => {
      const pts: [number, number, number][] = [[gx - w, 0.05, z], [gx + w, 0.05, z]];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI;
        pts.push([gx + Math.cos(a) * w, top - w + Math.sin(a) * w, z]);
      }
      return pts;
    };
    glow.face(arch(2.6, 7.4, -0.66), '#FBE3B0');
    glow.face(arch(1.7, 6.2, -0.65), '#FFF0CF');
    glow.face(circlePts(gx, 3.4, 1.1, -0.64, 24), '#FFFDF4');
    this.gateGlow = glow.toMeshes({ ink: GOLD });
    ghostify(this.gateGlow, 0.85, 3);
    setOpacity(this.gateGlow, 0);
    this.root.add(this.gateGlow);

    this.mara = new CourierRig(
      { cloak: '#E9DDB8', skin: '#F6EBDA', ribbon: '#B65D4C', ink: '#4FA9C4', staff: '#4FA9C4', glow: GOLD, trousers: '#C99A7A', hair: '#3A3440', boots: '#B98E6E', trim: '#C99A7A', belt: '#B65D4C', wrap: '#E9DDB8' },
      { hat: false, staff: false, hair: 'tied', longCoat: true, double: true },
    );
    this.mara.root.scale.setScalar(0.94);
    ghostify(this.mara.root, 0.9, 21);
    this.mara.root.visible = false;
    this.root.add(this.mara.root);
    this.maraX = def.maraX;
  }

  /** Light the crossing once the Keeper is purified. */
  setOpen(open: boolean): void { this.lit = open ? 1 : 0; }

  start(): void {
    this.active = true;
    this.t = 0;
    this.lineIdx = 0;
    this.maraX = this.def.maraX;
    this.maraY = 0;
    this.maraAlpha = 0;
    this.mara.root.visible = true;
  }

  /** Advance the scripted scene. Returns true when it has finished. */
  update(dt: number, host: EndingHost): boolean {
    const t = (this.t += dt);
    const { courier, rig, effects, stage, hud } = host;
    // courier approaches, then walks Mara to the gate
    if (t < WALK_AT) courier.walkTo(this.def.maraX - 2.6, 2.2, dt);
    else if (t < RISE_AT) courier.walkTo(this.def.gateX - 4.2, 1.3, dt);
    else { courier.walkTo(courier.x, 1, dt); courier.facing = 1; }

    // Mara appears, turns, walks ahead to the light, rises and is gone
    if (t < 1.6) {
      this.maraAlpha = t / 1.6;
      if (t - dt <= 0) { effects.pulse(this.maraX, 1.2, SPIRIT, 2.4, 1.2); effects.burst(this.maraX, 1.2, GOLD, 14, 2.5, 0, 0.14); }
    }
    if (t >= WALK_AT && t < RISE_AT) this.maraX = Math.min(this.def.gateX - 0.6, this.maraX + 1.3 * dt);
    if (t >= RISE_AT) {
      const k = Math.min(1, (t - RISE_AT) / 3.5);
      this.maraY = k * k * 2.5;
      this.maraAlpha = 1 - k;
      if (Math.random() < dt * 14) effects.burst(this.maraX + (Math.random() - 0.5), this.maraY + 1.2, GOLD, 1, 1.2, 0, 0.12);
    }
    rig.wide = t >= WALK_AT - 1 ? 1 : 0.35;
    stage.setDawn(Math.min(1, Math.max(0, (t - WALK_AT) / 7)));

    while (this.lineIdx < LINES.length && t >= LINES[this.lineIdx].at) {
      const l = LINES[this.lineIdx++];
      hud.say(l.who ? `${l.who}: ${l.text}` : l.text, l.hold);
    }
    return t >= END_AT;
  }

  /** Per-frame visuals (not simulation). */
  sync(time: number): void {
    const glow = this.lit * (0.32 + Math.sin(time * 1.3) * 0.05) + (this.active ? Math.min(0.3, this.t / 50) : 0);
    setOpacity(this.gateGlow, glow);
    if (!this.mara.root.visible) return;
    this.mara.root.position.set(this.maraX, this.maraY + Math.sin(time * 2) * 0.05, 0.05);
    this.mara.root.scale.x = -0.94;
    const walking = this.t >= WALK_AT && this.t < RISE_AT;
    if (walking) this.mara.root.scale.x = 0.94;
    const ph = time * 7;
    this.mara.apply({
      ...NEUTRAL,
      arm: walking ? 0.2 + Math.sin(ph) * 0.25 : this.t < RISE_AT ? 1.0 : 0.08,
      offArm: walking ? 0.1 - Math.sin(ph) * 0.3 : 0.1,
      head: walking ? 0 : 0.12,
      hem: walking ? 0.25 : 0.05,
      legFront: walking ? Math.sin(ph) * 0.4 : 0,
      legBack: walking ? -Math.sin(ph) * 0.4 : 0,
      lean: this.t >= RISE_AT ? -0.15 : 0.04,
      glow: 0.3,
    }, 0.2);
    setOpacity(this.mara.root, 0.9 * this.maraAlpha);
  }

  dispose(): void { disposeGroup(this.root); }
}

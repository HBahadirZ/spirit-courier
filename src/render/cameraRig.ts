import { Vector3, type PerspectiveCamera } from 'three';

const LOOK_AHEAD = 1.5;
const DAMP_X = 4;
const DAMP_Y = 3;

const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * Exploration follow camera (GD-14) blended into a three-quarter combat orbit.
 * The blend is driven by the encounter so the turn into combat happens in the
 * same world without cuts.
 */
export class CameraRig {
  private fx = 0;
  private fy = 0;
  combatBlend = 0;
  focus = { x: 0, y: 0 };
  /** Width of the staged fight (player to farthest enemy) the combat view must keep in frame. */
  combatSpan = 6;
  /** Tallest combatant, so a boss's head stays in frame. */
  combatHeight = 2.4;
  side: -1 | 1 = -1;
  reducedMotion = false;
  /** 0..1: widen the exploration shot for scenic beats and the ending. */
  wide = 0;
  private wideNow = 0;
  private shake = 0;
  /** A one-shot pan to show the result of a puzzle action (GD-14 reveal). */
  private reveal: { x: number; y: number; t: number; dur: number } | null = null;
  private time = 0;
  private pos = new Vector3();
  private look = new Vector3();

  snap(x: number, y: number): void { this.fx = x; this.fy = y; this.reveal = null; }

  /** Pan to (x, y), hold, then return to the player over `seconds`. */
  showReveal(x: number, y: number, seconds = 1.8): void {
    this.reveal = { x, y, t: 0, dur: this.reducedMotion ? seconds * 0.6 : seconds };
  }

  get revealing(): boolean { return this.reveal !== null; }

  addShake(amount: number): void { if (!this.reducedMotion) this.shake = Math.max(this.shake, amount); }

  update(frameDt: number, target: { x: number; y: number; facing: number }): void {
    this.time += frameDt;
    let tx = target.x + target.facing * LOOK_AHEAD;
    let ty = Math.max(0, target.y * 0.6);
    let damp = 1;
    if (this.reveal) {
      const r = this.reveal;
      r.t += frameDt;
      if (r.t < r.dur * 0.75) {
        tx = r.x;
        ty = Math.max(0, r.y * 0.6);
        damp = 0.7;
      } else if (r.t >= r.dur) {
        this.reveal = null;
      }
    }
    this.fx += (tx - this.fx) * (1 - Math.exp(-DAMP_X * damp * frameDt));
    this.fy += (ty - this.fy) * (1 - Math.exp(-DAMP_Y * damp * frameDt));
    this.shake = Math.max(0, this.shake - frameDt * 3);
    this.wideNow += (this.wide - this.wideNow) * (1 - Math.exp(-1.2 * frameDt));
  }

  apply(camera: PerspectiveCamera): void {
    const w = this.wideNow;
    // scenic shots look ahead along the route rather than back at the wall behind
    const ahead = w * 5;
    const ex = new Vector3(this.fx + ahead, this.fy + 2.6 + w * 3.5, 12 + w * 14);
    const el = new Vector3(this.fx + ahead, this.fy + 1.8 + w * 2.5, 0);
    const b = smooth(Math.min(1, Math.max(0, this.combatBlend)));
    if (b > 0) {
      const th = this.side * 0.6;
      // keep every combatant in frame on narrow windows
      const tanH = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
      const tanV = Math.tan((camera.fov * Math.PI) / 360);
      const lift = Math.max(0, this.combatHeight - 2.6) * 0.45;
      const dist = Math.max(9.5, (this.combatSpan / 2 + 2.2) / tanH, (this.combatHeight * 0.75 + 1) / tanV);
      const cx = new Vector3(this.focus.x + Math.sin(th) * dist, this.focus.y + 2.4 + lift, Math.cos(th) * dist);
      const cl = new Vector3(this.focus.x, this.focus.y + 1.0 + lift, 0);
      this.pos.lerpVectors(ex, cx, b);
      this.look.lerpVectors(el, cl, b);
    } else {
      this.pos.copy(ex);
      this.look.copy(el);
    }
    if (this.shake > 0) {
      this.pos.x += Math.sin(this.time * 61) * this.shake * 0.08;
      this.pos.y += Math.cos(this.time * 53) * this.shake * 0.06;
    }
    camera.position.copy(this.pos);
    camera.lookAt(this.look);
  }

  get x(): number { return this.fx; }
}

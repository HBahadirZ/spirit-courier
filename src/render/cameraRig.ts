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
  side: -1 | 1 = -1;
  reducedMotion = false;
  private shake = 0;
  private time = 0;
  private pos = new Vector3();
  private look = new Vector3();

  snap(x: number, y: number): void { this.fx = x; this.fy = y; }

  addShake(amount: number): void { if (!this.reducedMotion) this.shake = Math.max(this.shake, amount); }

  update(frameDt: number, target: { x: number; y: number; facing: number }): void {
    this.time += frameDt;
    const tx = target.x + target.facing * LOOK_AHEAD;
    const ty = Math.max(0, target.y * 0.6);
    this.fx += (tx - this.fx) * (1 - Math.exp(-DAMP_X * frameDt));
    this.fy += (ty - this.fy) * (1 - Math.exp(-DAMP_Y * frameDt));
    this.shake = Math.max(0, this.shake - frameDt * 3);
  }

  apply(camera: PerspectiveCamera): void {
    const ex = new Vector3(this.fx, this.fy + 2.6, 12);
    const el = new Vector3(this.fx, this.fy + 1.8, 0);
    const b = smooth(Math.min(1, Math.max(0, this.combatBlend)));
    if (b > 0) {
      const th = this.side * 0.6;
      // keep every combatant in frame on narrow windows
      const tanH = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
      const dist = Math.max(9.5, (this.combatSpan / 2 + 2.2) / tanH);
      const cx = new Vector3(this.focus.x + Math.sin(th) * dist, this.focus.y + 2.4, Math.cos(th) * dist);
      const cl = new Vector3(this.focus.x, this.focus.y + 1.0, 0);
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

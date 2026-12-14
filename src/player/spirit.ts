import { BufferGeometry, Float32BufferAttribute, Group, Line, LineBasicMaterial } from 'three';
import { CourierRig, NEUTRAL } from './rig';
import { ghostify } from '../render/ghost';
import { moveBody } from '../world/collision';
import { SPIRIT_COLOR, SPIRIT_INK, SOUL_GOLD, type Level } from '../world/level';
import type { Input } from '../core/input';

export const TETHER_RADIUS = 8; // EXP-11
const SPEED = 5.5;
const ACCEL = 30;
const SPIRIT_W = 0.5;
const SPIRIT_H = 1.2;
/** Spirit's collision box sits around its centre; tether is measured from the body's feet. */
const CENTER_Y = SPIRIT_H / 2;

/**
 * Projected spirit (GD-03). Free X/Y flight with no gravity, clamped to the
 * tether radius around the body, blocked by ordinary terrain but not by
 * spirit-passable barriers. Returns instantly; the body never moves.
 */
export class Spirit {
  readonly view = new Group();
  private figure: Group;
  private tether: Line;
  private tetherPos: Float32BufferAttribute;
  active = false;
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  private vx = 0;
  private vy = 0;
  private anchorX = 0;
  private anchorY = 0;
  facing: 1 | -1 = 1;

  constructor() {
    const rig = new CourierRig({ cloak: SPIRIT_COLOR, skin: '#E8FBFF', ribbon: SOUL_GOLD, ink: SPIRIT_INK, staff: SPIRIT_INK, glow: SOUL_GOLD, trousers: SPIRIT_COLOR, hair: SPIRIT_INK, boots: SPIRIT_COLOR, trim: '#F4FDFF', cape: SPIRIT_COLOR, wrap: '#F4FDFF', belt: SPIRIT_INK, stone: '#F4FDFF' }, { double: true });
    rig.apply({ ...NEUTRAL, arm: 0.6, offArm: 0.6, legFront: 0.45, legBack: -0.1, lean: 0.12, glow: 0.4, hem: 0.45 }, 1);
    this.figure = rig.root;
    this.figure.scale.setScalar(0.75);
    ghostify(this.figure, 0.75, 25);
    const geo = new BufferGeometry();
    this.tetherPos = new Float32BufferAttribute(new Float32Array(3 * 16), 3);
    geo.setAttribute('position', this.tetherPos);
    this.tether = new Line(geo, new LineBasicMaterial({ color: SOUL_GOLD, transparent: true, opacity: 0.8, depthTest: false }));
    this.tether.renderOrder = 24;
    this.tether.frustumCulled = false;
    this.view.add(this.figure);
    this.view.visible = false;
  }

  /** Anchor = the body's feet; spirit starts just above it. */
  project(bodyX: number, bodyY: number, facing: 1 | -1, level?: Level): void {
    this.active = true;
    this.anchorX = bodyX;
    this.anchorY = bodyY;
    // sweep the small forward offset so a body pressed against a wall never
    // spawns its spirit inside (and then out the far side of) that wall
    let sx = bodyX + facing * 0.2;
    if (level) sx = moveBody(bodyX, bodyY + 0.6, SPIRIT_W, SPIRIT_H, facing * 0.2, 0, level.spiritSolids()).x;
    this.x = this.prevX = sx;
    this.y = this.prevY = bodyY + 0.6;
    this.vx = this.vy = 0;
    this.facing = facing;
    this.view.visible = true;
    this.tether.visible = true;
  }

  release(): void {
    this.active = false;
    this.view.visible = false;
    this.tether.visible = false;
  }

  get tetherLine(): Line { return this.tether; }

  /** Distance used for tether rules and puzzle reach (EXP-11). */
  distanceFromBody(): number {
    return Math.hypot(this.x - this.anchorX, this.y + CENTER_Y - this.anchorY);
  }

  centre(): { x: number; y: number } { return { x: this.x, y: this.y + CENTER_Y }; }

  update(dt: number, input: Input, level: Level): void {
    this.prevX = this.x;
    this.prevY = this.y;
    const ax = input.axisX();
    const ay = (input.isHeld('up') || input.isHeld('jump') ? 1 : 0) - (input.isHeld('down') ? 1 : 0);
    const len = Math.hypot(ax, ay) || 1;
    const tx = (ax / len) * SPEED, ty = (ay / len) * SPEED;
    this.vx += Math.sign(tx - this.vx) * Math.min(Math.abs(tx - this.vx), ACCEL * dt);
    this.vy += Math.sign(ty - this.vy) * Math.min(Math.abs(ty - this.vy), ACCEL * dt);
    if (ax !== 0) this.facing = ax > 0 ? 1 : -1;

    const r = moveBody(this.x, this.y, SPIRIT_W, SPIRIT_H, this.vx * dt, this.vy * dt, level.spiritSolids());
    let nx = r.x, ny = r.y;
    // clamp to tether radius around the body (no time limit, no drain)
    const dx = nx - this.anchorX, dy = ny + CENTER_Y - this.anchorY;
    const dist = Math.hypot(dx, dy);
    if (dist > TETHER_RADIUS) {
      const k = TETHER_RADIUS / dist;
      nx = this.anchorX + dx * k;
      ny = this.anchorY + dy * k - CENTER_Y;
    }
    const [lo, hi] = level.def.bounds;
    nx = Math.max(lo, Math.min(hi, nx));
    ny = Math.max(-0.5, Math.min(9, ny));
    if (r.hitX) this.vx = 0;
    if (r.hitY) this.vy = 0;
    this.x = nx;
    this.y = ny;
  }

  syncView(alpha: number, time: number): void {
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha + Math.sin(time * 2.5) * 0.06;
    this.view.position.set(x, y, 0.2);
    this.view.scale.x = this.facing;
    // tether thread: sagging curve from the body's chest to the spirit
    const sx = this.anchorX, sy = this.anchorY + 1.2;
    const ex = x, ey = y + 0.7;
    const n = 16;
    const near = this.distanceFromBody() / TETHER_RADIUS;
    const sag = Math.max(0, 1 - near) * 0.8;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      this.tetherPos.setXYZ(i, sx + (ex - sx) * t, sy + (ey - sy) * t - Math.sin(t * Math.PI) * sag, 0.3);
    }
    this.tetherPos.needsUpdate = true;
    const mat = this.tether.material as LineBasicMaterial;
    mat.opacity = near > 0.85 ? 0.6 + Math.sin(time * 14) * 0.35 : 0.75;
    mat.color.set(near > 0.85 ? '#E8735A' : SOUL_GOLD);
  }
}

import { Group } from 'three';
import { Drawing } from '../render/drawing';
import { shade } from '../render/color';
import { moveBody, bodyBox, type AABB } from '../world/collision';
import type { Input } from '../core/input';
import type { Level } from '../world/level';

// Movement tuning (GDD EXP-01/02 starting values; tune in the vertical slice)
const RUN_SPEED = 6;
const PUSH_SPEED = 2.4;
const ACCEL = 45;
const DECEL = 55;
const GRAVITY = -30;
const JUMP_VELOCITY = 11;     // apex ≈ 2.0 units
const JUMP_CUT = 0.45;
const COYOTE_S = 0.1;
const JUMP_BUFFER_S = 0.12;
const FALL_LIMIT = -6;

export const BODY_W = 0.6;
export const BODY_H = 1.8;

type State = 'normal' | 'hang' | 'climb' | 'push';

export class Courier {
  readonly view = new Group();
  private figure: Group;
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  grounded = true;
  state: State = 'normal';

  private coyote = 0;
  private buffer = 0;
  private hangLedge = { x: 0, y: 0, facing: 1 as 1 | -1 };
  private climbT = 0;
  private climbFrom = { x: 0, y: 0 };
  private safe = { x: 0, y: 0 };
  private safeTimer = 0;
  private walkPhase = 0;
  /** Set while combat or cinematics drive the courier directly. */
  scripted = false;
  /** Extra visual offset used by combat lunges/dodges. */
  readonly poseOffset = { x: 0, y: 0, lean: 0 };

  constructor(ink: string) {
    this.figure = buildCourierFigure(ink);
    this.view.add(this.figure);
  }

  get box(): AABB { return bodyBox(this.x, this.y, BODY_W, BODY_H); }
  get canProject(): boolean { return this.grounded && this.state === 'normal' && Math.abs(this.vx) < 3; }
  get isPushing(): boolean { return this.state === 'push'; }

  place(x: number, y: number): void {
    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = this.vy = 0;
    this.state = 'normal';
    this.safe = { x, y };
  }

  /** Stop all motion (e.g. projecting: the body stays exactly where it is). */
  freeze(): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    if (this.state === 'push') this.state = 'normal';
  }

  update(dt: number, input: Input, level: Level): void {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.scripted) return;

    if (this.state === 'hang') return this.updateHang(input);
    if (this.state === 'climb') return this.updateClimb(dt);

    const ax = input.axisX();
    const solids = level.solids();

    // push / pull: hold interact beside the block while grounded (EXP-04)
    if (this.state === 'normal' && this.grounded && input.isHeld('interact') && this.besideBlock(level)) {
      this.state = 'push';
    }
    if (this.state === 'push') {
      if (!input.isHeld('interact') || !this.grounded || !this.besideBlock(level)) {
        this.state = 'normal';
      } else {
        const want = ax * PUSH_SPEED * dt;
        if (want !== 0) {
          const towardBlock = Math.sign(want) === Math.sign(this.blockCenter(level) - this.x);
          if (towardBlock) {
            const moved = level.moveBlock(want);
            const r = moveBody(this.x, this.y, BODY_W, BODY_H, moved, 0, level.solids());
            this.x = r.x;
          } else {
            const r = moveBody(this.x, this.y, BODY_W, BODY_H, want, 0, solids);
            const actual = r.x - this.x;
            this.x = r.x;
            if (actual !== 0) level.moveBlock(actual);
          }
        }
        this.vx = 0;
        this.walkPhase += Math.abs(want) * 3;
        return;
      }
    }

    if (ax !== 0) {
      this.vx += ax * ACCEL * dt;
      this.vx = Math.max(-RUN_SPEED, Math.min(RUN_SPEED, this.vx));
      this.facing = ax > 0 ? 1 : -1;
    } else {
      const s = Math.sign(this.vx);
      this.vx -= s * DECEL * dt;
      if (Math.sign(this.vx) !== s) this.vx = 0;
    }

    this.coyote = this.grounded ? COYOTE_S : Math.max(0, this.coyote - dt);
    this.buffer = input.wasPressed('jump') ? JUMP_BUFFER_S : Math.max(0, this.buffer - dt);
    if (this.buffer > 0 && this.coyote > 0) {
      this.vy = JUMP_VELOCITY;
      this.buffer = 0;
      this.coyote = 0;
      this.grounded = false;
    }
    if (!input.isHeld('jump') && this.vy > 0) this.vy *= Math.pow(JUMP_CUT, dt * 10);

    this.vy += GRAVITY * dt;
    const r = moveBody(this.x, this.y, BODY_W, BODY_H, this.vx * dt, this.vy * dt, solids);
    if (r.hitX) this.vx = 0;
    this.x = r.x;
    this.y = r.y;
    if (r.hitY) this.vy = 0;
    this.grounded = r.ground !== null;
    this.walkPhase += Math.abs(this.vx) * dt * 2.2;

    // remember a safe grounded spot for void recovery
    if (this.grounded && r.ground && r.ground.id !== 'block') {
      this.safeTimer += dt;
      if (this.safeTimer > 0.25) this.safe = { x: this.x, y: this.y };
    } else {
      this.safeTimer = 0;
    }

    if (!this.grounded && this.vy <= 0) this.tryGrab(level, ax);

    if (this.y < FALL_LIMIT) this.place(this.safe.x, this.safe.y);
  }

  private besideBlock(level: Level): boolean {
    const b = level.block;
    if (Math.abs(this.y - b.minY) > 0.05) return false;
    const gapRight = b.minX - (this.x + BODY_W / 2);
    const gapLeft = (this.x - BODY_W / 2) - b.maxX;
    return (gapRight >= -0.02 && gapRight < 0.12) || (gapLeft >= -0.02 && gapLeft < 0.12);
  }

  private blockCenter(level: Level): number {
    return (level.block.minX + level.block.maxX) / 2;
  }

  private tryGrab(level: Level, ax: number): void {
    for (const l of level.def.ledges) {
      if (ax !== l.facing) continue;
      const handY = this.y + BODY_H;
      if (handY < l.y - 0.45 || handY > l.y + 0.35) continue;
      const edge = l.facing === 1 ? this.x + BODY_W / 2 : this.x - BODY_W / 2;
      if (Math.abs(edge - l.x) > 0.25) continue;
      this.state = 'hang';
      this.hangLedge = l;
      this.facing = l.facing;
      this.x = l.x - l.facing * (BODY_W / 2 + 0.01);
      this.y = l.y - BODY_H + 0.05;
      this.vx = this.vy = 0;
      return;
    }
  }

  private updateHang(input: Input): void {
    if (input.wasPressed('jump') || input.wasPressed('up')) {
      this.state = 'climb';
      this.climbT = 0;
      this.climbFrom = { x: this.x, y: this.y };
    } else if (input.wasPressed('down')) {
      this.state = 'normal';
      this.x -= this.hangLedge.facing * 0.1;
    }
  }

  private updateClimb(dt: number): void {
    this.climbT += dt / 0.35;
    const t = Math.min(1, this.climbT);
    const l = this.hangLedge;
    const tx = l.x + l.facing * (BODY_W / 2 + 0.1);
    const ty = l.y;
    // up first, then over
    const ty1 = Math.min(1, t * 1.6);
    const tx1 = Math.max(0, (t - 0.4) / 0.6);
    this.y = this.climbFrom.y + (ty - this.climbFrom.y) * ty1;
    this.x = this.climbFrom.x + (tx - this.climbFrom.x) * tx1;
    if (t >= 1) {
      this.state = 'normal';
      this.grounded = true;
      this.vy = 0;
    }
  }

  syncView(alpha: number, time: number): void {
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;
    this.view.position.set(x + this.poseOffset.x, y + this.poseOffset.y, 0);
    this.view.scale.x = this.facing;
    // light procedural animation: bob while walking, lean while pushing
    const moving = this.grounded && (Math.abs(this.vx) > 0.2 || this.state === 'push');
    const bob = moving ? Math.abs(Math.sin(this.walkPhase * Math.PI)) * 0.06 : Math.sin(time * 2) * 0.015;
    this.figure.position.y = bob;
    let lean = this.poseOffset.lean;
    if (this.state === 'push') lean -= 0.18;
    else if (!this.grounded && this.state === 'normal') lean -= this.vy * 0.008;
    else lean -= this.vx * 0.012 * this.facing;
    this.figure.rotation.z = lean;
    this.figure.scale.y = this.state === 'hang' ? 1.04 : 1;
  }
}

export function buildCourierFigure(ink: string, colors = { cloak: '#5B4E6B', skin: '#E2C3A0', ribbon: '#C9503C', staff: null as string | null }): Group {
  const d = new Drawing();
  const { cloak, skin, ribbon } = colors;
  const W = 0.04;
  d.shape([[-0.35, 0, 0.1], [0.35, 0, 0.1], [0.22, 1.25, 0.1], [-0.22, 1.25, 0.1]], cloak, W);
  d.shape([[-0.22, 1.25, 0.1], [0.22, 1.25, 0.1], [0.1, 1.45, 0.1], [-0.1, 1.45, 0.1]], shade(cloak, 1.25), W);
  const head: [number, number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    head.push([Math.cos(a) * 0.2, 1.65 + Math.sin(a) * 0.22, 0.12]);
  }
  d.shape(head, skin, W);
  d.shape([[-0.45, 1.8, 0.14], [0.45, 1.8, 0.14], [0, 2.15, 0.14]], shade(cloak, 0.7), W);
  d.line([[0.45, -0.05, 0.2], [0.55, 2.3, 0.2]], 0.07);
  d.face([[0.55, 2.2, 0.21], [0.95, 2.05, 0.21], [0.85, 1.9, 0.21], [0.55, 2.05, 0.21]], ribbon);
  const g = new Group();
  g.add(d.toMeshes({ ink }));
  return g;
}

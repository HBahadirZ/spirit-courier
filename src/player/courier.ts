import { Group } from 'three';
import { Drawing } from '../render/drawing';
import { shade } from '../render/color';
import type { Input } from '../core/input';

// Movement tuning (GDD EXP-01/02 starting values; tune in vertical slice)
const RUN_SPEED = 6;
const ACCEL = 40;
const DECEL = 50;
const GRAVITY = -30;
const JUMP_VELOCITY = 11;
const JUMP_CUT = 0.45;      // velocity multiplier when jump released early
const COYOTE_S = 0.1;
const JUMP_BUFFER_S = 0.12;

/** Placeholder courier: flat-shaded ink figure with staff, on the play plane (z=0). */
export class Courier {
  readonly view = new Group();
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  vx = 0;
  vy = 0;
  facing = 1;
  private grounded = true;
  private coyote = 0;
  private buffer = 0;

  constructor(ink: string) {
    const d = new Drawing();
    const cloak = '#5B4E6B';
    const skin = '#E2C3A0';
    const W = 0.04;
    // body / cloak
    d.shape([[-0.35, 0, 0.1], [0.35, 0, 0.1], [0.22, 1.25, 0.1], [-0.22, 1.25, 0.1]], cloak, W);
    d.shape([[-0.22, 1.25, 0.1], [0.22, 1.25, 0.1], [0.1, 1.45, 0.1], [-0.1, 1.45, 0.1]], shade(cloak, 1.25), W);
    // head
    const head: [number, number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      head.push([Math.cos(a) * 0.2, 1.65 + Math.sin(a) * 0.22, 0.12]);
    }
    d.shape(head, skin, W);
    // wide hat
    d.shape([[-0.45, 1.8, 0.14], [0.45, 1.8, 0.14], [0, 2.15, 0.14]], shade(cloak, 0.7), W);
    // staff with ribbon
    d.line([[0.45, -0.05, 0.2], [0.55, 2.3, 0.2]], 0.07);
    d.face([[0.55, 2.2, 0.21], [0.95, 2.05, 0.21], [0.85, 1.9, 0.21], [0.55, 2.05, 0.21]], '#C9503C');
    this.view.add(d.toMeshes({ ink }));
  }

  update(dt: number, input: Input): void {
    this.prevX = this.x;
    this.prevY = this.y;

    const ax = input.axisX();
    if (ax !== 0) {
      this.vx += ax * ACCEL * dt;
      this.vx = Math.max(-RUN_SPEED, Math.min(RUN_SPEED, this.vx));
      this.facing = ax;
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
    if (!input.isHeld('jump') && this.vy > 0) this.vy *= Math.pow(JUMP_CUT, dt * 60 / 6);

    this.vy += GRAVITY * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // flat ground at y=0 for the hello-world scene; real collision comes with world/
    if (this.y <= 0) {
      this.y = 0;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
  }

  syncView(alpha: number): void {
    this.view.position.set(
      this.prevX + (this.x - this.prevX) * alpha,
      this.prevY + (this.y - this.prevY) * alpha,
      0,
    );
    this.view.scale.x = this.facing;
  }
}

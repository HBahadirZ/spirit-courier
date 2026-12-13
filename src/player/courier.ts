import { Group } from 'three';
import { sfx } from '../audio/sfx';
import { CourierRig, NEUTRAL, type Pose } from './rig';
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

/** Timed combat/cinematic animations layered over the state pose. */
export type AnimKind = 'light' | 'heavy' | 'cast' | 'guard' | 'dodge' | 'parry' | 'hit' | 'stagger' | 'counter' | 'bow';

interface Anim { kind: AnimKind; t: number; dur: number; impact: number }

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => { const c = clamp01(t); return c * c * (3 - 2 * c); };

export class Courier {
  readonly view = new Group();
  readonly rig = new CourierRig();
  private anim: Anim | null = null;
  /** The body settles into a kneel while the spirit is projected. */
  kneeling = false;
  /** Seconds left of the landing squash. */
  private landT = 0;
  /** Set for one step after a hard landing (0..1 strength); the game turns it into dust. */
  landedHard = 0;
  /** Combat stance: staff held ready instead of planted. */
  combatStance = false;
  private pushing: string | null = null;
  /** 0 freezes animation (hitstop). */
  animSpeed = 1;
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
  private pushSoundT = 0;
  /** Set while combat or cinematics drive the courier directly. */
  scripted = false;
  /** Extra visual offset used by combat lunges/dodges. */
  readonly poseOffset = { x: 0, y: 0, lean: 0 };

  constructor() {
    this.view.add(this.rig.root);
  }

  /** Cutscene walking: move toward `tx` at `speed`, animating the gait. Returns true on arrival. */
  walkTo(tx: number, speed: number, dt: number): boolean {
    this.prevX = this.x;
    this.prevY = this.y;
    const d = tx - this.x;
    if (Math.abs(d) < 0.02) { this.vx = 0; return true; }
    const step = Math.sign(d) * Math.min(Math.abs(d), speed * dt);
    this.x += step;
    this.vx = Math.sign(d) * speed;
    this.facing = d > 0 ? 1 : -1;
    this.walkPhase += Math.abs(step) * 2.2;
    return false;
  }

  /** Play a timed animation; `impactMs` is when the strike or cast lands. */
  play(kind: AnimKind, durMs: number, impactMs = durMs * 0.5): void {
    this.anim = { kind, t: 0, dur: durMs / 1000, impact: impactMs / 1000 };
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
    this.pushing = null;
  }

  update(dt: number, input: Input, level: Level): void {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.anim) {
      this.anim.t += dt * this.animSpeed;
      if (this.anim.t >= this.anim.dur && this.anim.kind !== 'guard' && this.anim.kind !== 'stagger') this.anim = null;
    }
    if (this.scripted) return;

    if (this.state === 'hang') return this.updateHang(input);
    if (this.state === 'climb') return this.updateClimb(dt);

    const ax = input.axisX();
    const solids = level.solids();

    // push / pull: hold interact beside the block while grounded (EXP-04)
    const beside = this.grounded ? level.blockBeside(this.x, this.y, BODY_W / 2) : null;
    if (this.state === 'normal' && beside && input.isHeld('interact')) {
      this.state = 'push';
      this.pushing = beside;
    }
    if (this.state === 'push') {
      if (!input.isHeld('interact') || !this.grounded || beside !== this.pushing || !this.pushing) {
        this.state = 'normal';
        this.pushing = null;
      } else {
        const id = this.pushing;
        const want = ax * PUSH_SPEED * dt;
        this.pushSoundT = want !== 0 ? this.pushSoundT - dt : 0;
        if (want !== 0 && this.pushSoundT <= 0) { sfx.play('push', { vary: 1.5 }); this.pushSoundT = 0.9; }
        if (want !== 0) {
          const towardBlock = Math.sign(want) === Math.sign(level.blockX(id) - this.x);
          if (towardBlock) {
            const moved = level.moveBlock(id, want);
            const r = moveBody(this.x, this.y, BODY_W, BODY_H, moved, 0, level.solids());
            this.x = r.x;
          } else {
            const r = moveBody(this.x, this.y, BODY_W, BODY_H, want, 0, solids);
            const actual = r.x - this.x;
            this.x = r.x;
            if (actual !== 0) level.moveBlock(id, actual);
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
    const wasGrounded = this.grounded;
    const fallSpeed = -this.vy;
    const r = moveBody(this.x, this.y, BODY_W, BODY_H, this.vx * dt, this.vy * dt, solids);
    if (r.hitX) this.vx = 0;
    this.x = r.x;
    this.y = r.y;
    if (r.hitY) this.vy = 0;
    this.grounded = r.ground !== null;
    if (!wasGrounded && this.grounded && fallSpeed > 6) {
      sfx.play('land', { vol: Math.min(1, 0.4 + (fallSpeed - 6) / 10), vary: 1.5 });
      this.landedHard = Math.min(1, (fallSpeed - 6) / 8);
    }
    if (!wasGrounded && this.grounded && fallSpeed > 3) this.landT = Math.min(0.2, 0.08 + fallSpeed * 0.01);
    this.landT = Math.max(0, this.landT - dt);
    const stepBefore = Math.floor(this.walkPhase);
    this.walkPhase += Math.abs(this.vx) * dt * 2.2;
    // one leg cycle spans two phase units: tap once per cycle so the rhythm stays a walk, not a drumroll
    const stepNow = Math.floor(this.walkPhase);
    if (this.grounded && Math.abs(this.vx) > 1 && stepNow !== stepBefore && stepNow % 2 === 0) sfx.footstep(Math.min(1, Math.abs(this.vx) / 6));

    // remember a safe grounded spot for void recovery
    if (this.grounded && r.ground && !r.ground.id?.startsWith('block')) {
      this.safeTimer += dt;
      if (this.safeTimer > 0.25) this.safe = { x: this.x, y: this.y };
    } else {
      this.safeTimer = 0;
    }

    if (!this.grounded && this.vy <= 0) this.tryGrab(level, ax);

    if (this.y < FALL_LIMIT) this.place(this.safe.x, this.safe.y);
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

  /** Clear held animations (guard, stagger) at the start of a new turn. */
  clearAnim(): void { this.anim = null; }

  syncView(alpha: number, time: number, frameDt = 1 / 60): void {
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;
    this.view.position.set(x + this.poseOffset.x, y + this.poseOffset.y, 0);
    this.view.scale.x = this.facing;
    const target = this.anim ? this.animPose(this.anim, time) : this.statePose(time);
    target.lean += this.poseOffset.lean;
    const k = this.anim ? 1 - Math.exp(-28 * frameDt) : this.kneeling ? 1 - Math.exp(-9 * frameDt) : 1 - Math.exp(-14 * frameDt);
    this.rig.apply(target, this.animSpeed === 0 ? 0 : k, this.animSpeed === 0 ? 0 : frameDt);
  }

  private statePose(time: number): Pose {
    const p: Pose = { ...NEUTRAL };
    const run = Math.min(1, Math.abs(this.vx) / RUN_SPEED);
    const phase = this.walkPhase * Math.PI;
    if (this.kneeling) {
      return { ...p, kneel: 1, head: 0.15 + Math.sin(time * 1.3) * 0.03, glow: 0.25 };
    }
    if (this.state === 'hang') {
      return { ...p, arm: 2.9, twoHand: 1, stow: 1, legFront: 0.15, legBack: -0.1, lean: -0.05, hem: 0.1 };
    }
    if (this.state === 'climb') {
      return { ...p, arm: 2.2, twoHand: 1, stow: 1, crouch: 0.88, legFront: -0.9, legBack: 0.3, lean: 0.3 };
    }
    if (this.state === 'push') {
      return {
        ...p, lean: 0.38, arm: 2.05, twoHand: 1, stow: 1, crouch: 0.95,
        legFront: Math.sin(phase) * 0.45 + 0.25, legBack: -Math.sin(phase) * 0.45 + 0.35,
      };
    }
    if (!this.grounded) {
      const rising = this.vy > 0;
      return {
        ...p, arm: rising ? 0.7 : 0.35, offArm: rising ? -0.3 : 0.9, legFront: rising ? -0.7 : -0.2, legBack: rising ? 0.3 : 0.15,
        lean: rising ? 0.05 : -0.05, hem: rising ? -0.15 : 0.35,
      };
    }
    if (this.combatStance) {
      return { ...p, arm: 0.95, offArm: 0.75, crouch: 0.97 + Math.sin(time * 2.4) * 0.01, lean: 0.06, legFront: 0.25, legBack: -0.2 };
    }
    const breathe = Math.sin(time * 2) * 0.012;
    const land = this.landT > 0 ? Math.sin((this.landT / 0.2) * Math.PI) : 0;
    return {
      ...p,
      lean: 0.14 * run + land * 0.12,
      arm: 0.08 + run * (0.2 + Math.sin(phase) * 0.15),
      offArm: 0.1 - Math.sin(phase) * 0.55 * run,
      legFront: Math.sin(phase) * 0.65 * run,
      legBack: -Math.sin(phase) * 0.65 * run,
      bob: run * Math.abs(Math.sin(phase)) * 0.05 + breathe * 0.5,
      crouch: 1 + breathe - land * 0.12,
      head: -breathe * 1.5,
      hem: 0.3 * run + land * 0.1,
    };
  }

  private animPose(a: Anim, time: number): Pose {
    const ready: Pose = { ...NEUTRAL, arm: 0.95, offArm: 0.75, crouch: 0.97, lean: 0.06, legFront: 0.25, legBack: -0.2 };
    const t = a.t, i = a.impact, d = a.dur;
    switch (a.kind) {
      case 'light':
      case 'counter': {
        const wind = ease(t / (i * 0.6));
        const swing = ease((t - i * 0.6) / (i * 0.4));
        const back = ease((t - i - 0.08) / Math.max(0.05, d - i - 0.08));
        const arm = 0.95 + (-0.8 - 0.95) * wind + (2.05 + 0.8) * swing + (0.95 - 2.05) * back;
        return { ...ready, arm, lean: 0.06 - 0.12 * wind + 0.32 * swing - 0.26 * back, legFront: 0.25 + 0.4 * swing * (1 - back) };
      }
      case 'heavy': {
        const wind = ease(t / (i * 0.75));
        const swing = ease((t - i * 0.75) / (i * 0.25));
        const back = ease((t - i - 0.12) / Math.max(0.05, d - i - 0.12));
        const arm = 0.95 + (-1.5 - 0.95) * wind + (2.35 + 1.5) * swing + (0.95 - 2.35) * back;
        return {
          ...ready, arm, twoHand: 1 - back, crouch: 0.97 - 0.07 * wind * (1 - swing) + 0.03 * swing,
          lean: 0.06 - 0.2 * wind + 0.5 * swing - 0.36 * back, legFront: 0.25 + 0.55 * swing * (1 - back),
        };
      }
      case 'cast': {
        const raise = ease(t / (i * 0.7));
        const fall = ease((t - i) / Math.max(0.05, d - i));
        const flare = t < i ? ease(t / i) : 1 - ease((t - i) / 0.25);
        return { ...ready, arm: 0.95 + 0.75 * raise - 0.75 * fall, lean: -0.12 * raise * (1 - fall), glow: flare, bob: 0.08 * raise * (1 - fall) };
      }
      case 'guard':
        return { ...ready, arm: 1.6, twoHand: 1, crouch: 0.9, lean: -0.05, legFront: 0.45, legBack: -0.35 };
      case 'dodge': {
        const k = Math.sin(clamp01(t / d) * Math.PI);
        return { ...ready, crouch: 0.97 - 0.12 * k, lean: -0.35 * k, legFront: 0.25 + 0.5 * k, legBack: -0.2 - 0.3 * k };
      }
      case 'parry': {
        const k = Math.sin(clamp01(t / d) * Math.PI);
        return { ...ready, arm: 0.95 + 1.45 * k, lean: 0.12 * k, glow: k };
      }
      case 'hit': {
        const k = 1 - ease(t / d);
        return { ...ready, arm: 0.95 - 0.6 * k, lean: -0.4 * k, crouch: 0.97 - 0.05 * k };
      }
      case 'bow': {
        const k = Math.sin(clamp01(t / d) * Math.PI);
        return { ...NEUTRAL, arm: 0.05, crouch: 1 - 0.04 * k, head: 0.55 * k, lean: 0.12 * k, glow: 0.6 * k };
      }
      case 'stagger':
        return { ...ready, arm: 0.25, offArm: -0.1, head: 0.3, lean: -0.32 + Math.sin(time * 5) * 0.04, crouch: 0.86, legFront: 0.5, legBack: -0.4 };
    }
  }
}

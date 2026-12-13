import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { circlePts } from './shapes';

interface Particle { mesh: Mesh; mat: MeshBasicMaterial; vx: number; vy: number; life: number; max: number; spin: number; grow: number; bolt?: boolean; still?: boolean }

interface Ghost { obj: Object3D; mat: MeshBasicMaterial; life: number; max: number; vx: number }

const ORDER = 27;

function diamond(): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute([0, 0.5, 0, -0.22, 0, 0, 0.22, 0, 0, -0.22, 0, 0, 0, -0.5, 0, 0.22, 0, 0], 3));
  return g;
}

/** Crescent ribbon for staff slashes, in a right-facing frame. */
function crescent(): BufferGeometry {
  const v: number[] = [];
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = -1.1 + (i / n) * 2.2, a1 = -1.1 + ((i + 1) / n) * 2.2;
    const w0 = Math.sin((i / n) * Math.PI) * 0.22, w1 = Math.sin(((i + 1) / n) * Math.PI) * 0.22;
    const o0 = [Math.cos(a0), Math.sin(a0)], o1 = [Math.cos(a1), Math.sin(a1)];
    const i0 = [Math.cos(a0) * (1 - w0), Math.sin(a0) * (1 - w0)], i1 = [Math.cos(a1) * (1 - w1), Math.sin(a1) * (1 - w1)];
    v.push(o0[0], o0[1], 0, i0[0], i0[1], 0, o1[0], o1[1], 0, o1[0], o1[1], 0, i0[0], i0[1], 0, i1[0], i1[1], 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  return g;
}

/** Ring broken into three arcs (the stagger mark, art bible §9). */
function brokenRing(): BufferGeometry {
  const v: number[] = [];
  const w = 0.14, n = 30;
  for (let i = 0; i < n; i++) {
    if (i % 10 >= 8) continue;
    const a0 = (i / n) * Math.PI * 2 + 0.3, a1 = ((i + 1) / n) * Math.PI * 2 + 0.3;
    const p = (a: number, r: number) => [Math.cos(a) * r, Math.sin(a) * r, 0];
    v.push(...p(a0, 1 - w), ...p(a0, 1), ...p(a1, 1), ...p(a1, 1), ...p(a1, 1 - w), ...p(a0, 1 - w));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  return g;
}

function ring(): BufferGeometry {
  const pts = circlePts(0, 0, 1, 0, 32);
  const v: number[] = [];
  const w = 0.06;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    v.push(a[0] * (1 - w), a[1] * (1 - w), 0, a[0], a[1], 0, b[0], b[1], 0, b[0], b[1], 0, b[0] * (1 - w), b[1] * (1 - w), 0, a[0] * (1 - w), a[1] * (1 - w), 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  return g;
}

/** Pooled, allocation-free ink effects drawn above the world. */
export class Effects {
  readonly root = new Group();
  private pool: Particle[] = [];
  private active: Particle[] = [];
  private geo = { diamond: diamond(), crescent: crescent(), ring: ring(), broken: brokenRing() };
  private ghosts: Ghost[] = [];

  constructor(size = 90) {
    for (let i = 0; i < size; i++) {
      const mat = new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false });
      const mesh = new Mesh(this.geo.diamond, mat);
      mesh.renderOrder = ORDER;
      mesh.visible = false;
      this.root.add(mesh);
      this.pool.push({ mesh, mat, vx: 0, vy: 0, life: 0, max: 1, spin: 0, grow: 0 });
    }
  }

  private take(kind: keyof Effects['geo']): Particle | null {
    const p = this.pool.pop() ?? null;
    if (!p) return null;
    p.mesh.geometry = this.geo[kind];
    p.mesh.visible = true;
    p.bolt = false;
    p.still = false;
    p.mesh.rotation.set(0, 0, 0);
    p.mesh.scale.set(1, 1, 1);
    this.active.push(p);
    return p;
  }

  /** Ink splash: droplets thrown outward, `dir` biases them sideways. */
  burst(x: number, y: number, color: string, count = 10, speed = 5, dir = 0, size = 0.22): void {
    for (let i = 0; i < count; i++) {
      const p = this.take('diamond');
      if (!p) return;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      p.vx = Math.cos(a) * s + dir * speed * 0.6;
      p.vy = Math.sin(a) * s + 1.5;
      p.life = p.max = 0.35 + Math.random() * 0.3;
      p.spin = (Math.random() - 0.5) * 12;
      p.grow = -0.8;
      p.mat.color.set(color);
      p.mesh.position.set(x, y, 0.9);
      p.mesh.scale.setScalar(size * (0.6 + Math.random() * 0.8));
      p.mesh.rotation.z = a;
    }
  }

  /** Ground dust: a low fan sliding out both ways from a point, barely rising. */
  dust(x: number, y: number, color: string, strength = 1): void {
    const n = Math.round(4 + strength * 6);
    for (let i = 0; i < n; i++) {
      const p = this.take('diamond');
      if (!p) return;
      const side = i % 2 ? 1 : -1;
      p.vx = side * (1.2 + Math.random() * 2.2) * (0.7 + strength * 0.6);
      p.vy = 0.4 + Math.random() * 1.1;
      p.life = p.max = 0.3 + Math.random() * 0.25;
      p.spin = side * (2 + Math.random() * 4);
      p.grow = -0.6;
      p.mat.color.set(color);
      p.mesh.position.set(x + side * 0.15, y + 0.05, 0.9);
      p.mesh.scale.setScalar((0.16 + strength * 0.12) * (0.6 + Math.random() * 0.8));
      p.mesh.rotation.z = Math.random() * Math.PI;
    }
  }

  slash(x: number, y: number, facing: number, color: string, scale = 1.3, tilt = -0.3): void {
    const p = this.take('crescent');
    if (!p) return;
    p.vx = facing * 1.5; p.vy = 0;
    p.life = p.max = 0.22;
    p.spin = 0; p.grow = 0.6;
    p.mat.color.set(color);
    p.mesh.position.set(x, y, 0.95);
    p.mesh.scale.set(scale * facing, scale, 1);
    p.mesh.rotation.z = tilt * facing;
  }

  /** A streak flying from (x0,y0) to (x1,y1), arriving after `seconds`. */
  bolt(x0: number, y0: number, x1: number, y1: number, color: string, seconds = 0.2, size = 1): void {
    const p = this.take('diamond');
    if (!p) return;
    const t = Math.max(0.05, seconds);
    p.vx = (x1 - x0) / t;
    p.vy = (y1 - y0) / t;
    p.life = p.max = t;
    p.spin = 0;
    p.grow = 0;
    p.bolt = true;
    p.mat.color.set(color);
    p.mesh.position.set(x0, y0, 0.95);
    p.mesh.scale.set(0.35 * size, 1.1 * size, 1);
    p.mesh.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
  }

  pulse(x: number, y: number, color: string, radius = 1.6, life = 0.6): void {
    const p = this.take('ring');
    if (!p) return;
    p.vx = 0; p.vy = 0;
    p.life = p.max = life;
    p.spin = 0; p.grow = radius / life;
    p.mat.color.set(color);
    p.mesh.position.set(x, y, 0.95);
    p.mesh.scale.setScalar(0.2);
  }

  /** Parry: sharp streaks fanning out from the contact, plus two crossed lines. */
  spark(x: number, y: number, color: string, facing = 1): void {
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const p = this.take('diamond');
      if (!p) return;
      p.vx = 0; p.vy = 0; p.still = true;
      p.life = p.max = 0.28;
      p.spin = 0; p.grow = 1.2;
      p.mat.color.set(color);
      p.mesh.position.set(x, y, 0.97);
      p.mesh.scale.set(0.09, 1.1, 1);
      p.mesh.rotation.z = a;
    }
    for (let i = 0; i < 7; i++) {
      const p = this.take('diamond');
      if (!p) return;
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const s = 7 + Math.random() * 4;
      p.vx = Math.cos(a) * s - facing * 1.5; p.vy = Math.sin(a) * s; p.still = true;
      p.life = p.max = 0.16 + Math.random() * 0.08;
      p.spin = 0; p.grow = -2;
      p.mat.color.set(color);
      p.mesh.position.set(x, y, 0.96);
      p.mesh.scale.set(0.05, 0.45, 1);
      p.mesh.rotation.z = a - Math.PI / 2;
    }
  }

  /** Guard: a closed arc in front of the defender that flares on a guarded hit. */
  guardArc(x: number, y: number, facing: number, color: string): void {
    const p = this.take('crescent');
    if (!p) return;
    p.vx = 0; p.vy = 0; p.still = true;
    p.life = p.max = 0.4;
    p.spin = 0; p.grow = 0.35;
    p.mat.color.set(color);
    p.mesh.position.set(x, y, 0.95);
    p.mesh.scale.set(0.75 * facing, 1.15, 1);
    p.mesh.rotation.z = 0;
  }

  /** Sanctuary rest: a gold ring that lifts off the cairn and opens as it fades. */
  risingRing(x: number, y: number, color: string): void {
    for (let i = 0; i < 3; i++) {
      const p = this.take('ring');
      if (!p) return;
      p.vx = 0; p.vy = 1.1 + i * 0.35; p.still = true;
      p.life = p.max = 1.3 + i * 0.25;
      p.spin = 0; p.grow = 0.35 + i * 0.15;
      p.mat.color.set(color);
      p.mesh.position.set(x, y - i * 0.3, 0.95);
      p.mesh.scale.setScalar(0.5 + i * 0.12);
    }
  }

  /** Stagger: a slowly turning broken ring over the actor's head. */
  stagger(x: number, y: number, color: string, life = 1.3): void {
    const p = this.take('broken');
    if (!p) return;
    p.vx = 0; p.vy = 0.25; p.still = true;
    p.life = p.max = life;
    p.spin = 2.2; p.grow = 0;
    p.mat.color.set(color);
    p.mesh.position.set(x, y, 0.95);
    p.mesh.scale.set(0.42, 0.42, 1);
  }

  /**
   * Dodge: a flat translucent snapshot of `src` (its current pose) left
   * behind, drifting back and fading. Shares the source's geometry.
   */
  afterimage(src: Object3D, color: string, drift = 0, life = 0.32): void {
    const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthTest: false, depthWrite: false });
    const obj = src.clone(true);
    obj.traverse((o) => {
      if (o instanceof Mesh) {
        if (o.userData.hull) o.visible = false;
        o.material = mat;
        o.renderOrder = ORDER - 2;
      }
    });
    src.updateWorldMatrix(true, false);
    src.matrixWorld.decompose(obj.position, obj.quaternion, obj.scale);
    this.root.add(obj);
    this.ghosts.push({ obj, mat, life, max: life, vx: drift });
  }

  update(dt: number): void {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.root.remove(g.obj);
        g.mat.dispose();
        this.ghosts.splice(i, 1);
        continue;
      }
      g.obj.position.x += g.vx * dt;
      g.mat.opacity = 0.45 * (g.life / g.max);
    }
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.active.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      if (!p.bolt && !p.still) p.vy -= 9 * dt * (p.mesh.geometry === this.geo.diamond ? 1 : 0);
      p.mesh.rotation.z += p.spin * dt;
      const s = p.mesh.scale;
      const g = 1 + p.grow * dt;
      if (p.mesh.geometry === this.geo.ring) s.setScalar(s.x + p.grow * dt);
      else s.set(s.x * g, s.y * g, 1);
      p.mat.opacity = p.bolt ? 1 : Math.min(1, (p.life / p.max) * 1.6);
    }
  }
}

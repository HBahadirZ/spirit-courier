import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { circlePts } from './shapes';

interface Particle { mesh: Mesh; mat: MeshBasicMaterial; vx: number; vy: number; life: number; max: number; spin: number; grow: number; bolt?: boolean }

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
  private geo = { diamond: diamond(), crescent: crescent(), ring: ring() };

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

  update(dt: number): void {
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
      if (!p.bolt) p.vy -= 9 * dt * (p.mesh.geometry === this.geo.diamond ? 1 : 0);
      p.mesh.rotation.z += p.spin * dt;
      const s = p.mesh.scale;
      const g = 1 + p.grow * dt;
      if (p.mesh.geometry === this.geo.ring) s.setScalar(s.x + p.grow * dt);
      else s.set(s.x * g, s.y * g, 1);
      p.mat.opacity = p.bolt ? 1 : Math.min(1, (p.life / p.max) * 1.6);
    }
  }
}

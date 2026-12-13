import {
  BackSide,
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { shade } from './color';

/**
 * Low-poly ink-and-gouache solids for characters (art bible §3, §7).
 *
 * A `Sculpt` records primitives for one rigid joint and bakes them into two
 * meshes: a flat-shaded fill (three hand-picked shades chosen by face normal,
 * so tops read light, fronts mid and undersides dark, with no lighting) and an
 * inverted-hull ink outline grown a fixed distance around each primitive. A
 * `SolidKit` holds the materials one figure shares, so ghost fades and
 * opacity changes apply to the whole figure at once.
 */

export type V3 = [number, number, number];

export class SolidKit {
  readonly fill = new MeshBasicMaterial({ vertexColors: true });
  readonly ink: MeshBasicMaterial;
  /** Second, fainter contour for spirit figures (the doubled spirit edge). */
  readonly ink2: MeshBasicMaterial | null;

  constructor(ink: string, readonly outline = 0.022, double = false) {
    this.ink = new MeshBasicMaterial({ color: ink, side: BackSide });
    this.ink2 = double ? new MeshBasicMaterial({ color: ink, side: BackSide }) : null;
  }
}

/** Local transform: position, Euler rotation (radians), scale. */
export function xf(at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]): Matrix4 {
  return new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(rot[0], rot[1], rot[2])),
    new Vector3(...scale),
  );
}

interface Prim {
  pos: number[];
  center: V3;
  dims: V3;
  color: Color;
  m: Matrix4;
  /** Outline distance; undefined = the kit's default, 0 = none. */
  t?: number;
  /** One shade only (eyes, small dark marks). */
  flat: boolean;
}

interface Built { pos: number[]; center: V3; dims: V3 }

const LIGHT = new Vector3(0.35, 0.8, 0.55).normalize();
const UP = new Vector3(0, 1, 0);

export interface PrimOpts { m?: Matrix4; t?: number; flat?: boolean }

export class Sculpt {
  private prims: Prim[] = [];

  get empty(): boolean { return this.prims.length === 0; }

  private push(b: Built, color: string | Color, o: PrimOpts = {}): this {
    this.prims.push({ ...b, color: new Color(color), m: o.m ?? new Matrix4(), t: o.t, flat: !!o.flat });
    return this;
  }

  /** Tapered cylinder from y=0 to y=dir*len (limbs hang down with dir -1). */
  tube(r0: number, r1: number, len: number, color: string | Color, o?: PrimOpts & { dir?: 1 | -1; seg?: number }): this {
    const dir = o?.dir ?? -1;
    const seg = o?.seg ?? 8;
    return this.push(lathePrim([[r0, 0], [r1, dir * len]], seg), color, o);
  }

  ell(rx: number, ry: number, rz: number, color: string | Color, o?: PrimOpts & { seg?: number }): this {
    return this.push(ellPrim(rx, ry, rz, o?.seg ?? 8), color, o);
  }

  box(w: number, h: number, d: number, color: string | Color, o?: PrimOpts): this {
    return this.push(boxPrim(w, h, d), color, o);
  }

  /** Surface of revolution around Y from [radius, y] pairs. */
  lathe(profile: [number, number][], color: string | Color, o?: PrimOpts & { seg?: number; open?: boolean }): this {
    return this.push(lathePrim(profile, o?.seg ?? 10, o?.open), color, o);
  }

  /** Convex polygon in XY extruded `depth` along Z (panels, masks, blades, ribbons). */
  slab(pts: [number, number][], depth: number, color: string | Color, o?: PrimOpts): this {
    return this.push(slabPrim(pts, depth), color, o);
  }

  /** Ring in the XY plane (the staff's pierced stone, knots, loops). */
  torus(rx: number, ry: number, r: number, color: string | Color, o?: PrimOpts & { seg?: number }): this {
    return this.push(torusPrim(rx, ry, r, o?.seg ?? 12), color, o);
  }

  /** Chain of thin tubes through points (threads, reeds, horns, branches). */
  strand(points: V3[], r: number, color: string | Color, o?: { m?: Matrix4; t?: number; taper?: number }): this {
    const taper = o?.taper ?? 1;
    for (let i = 0; i < points.length - 1; i++) {
      const a = new Vector3(...points[i]);
      const b = new Vector3(...points[i + 1]);
      const d = b.clone().sub(a);
      const len = d.length();
      if (len < 1e-4) continue;
      const q = new Quaternion().setFromUnitVectors(UP, d.normalize());
      const local = new Matrix4().compose(a, q, new Vector3(1, 1, 1));
      const m = o?.m ? o.m.clone().multiply(local) : local;
      const k0 = 1 - (1 - taper) * (i / (points.length - 1));
      const k1 = 1 - (1 - taper) * ((i + 1) / (points.length - 1));
      this.push(lathePrim([[r * k0, 0], [r * k1, len]], 5), color, { m, t: o?.t });
    }
    return this;
  }

  /** Bake into a fill mesh plus ink hull(s) sharing the kit's materials. */
  build(kit: SolidKit): Group {
    const g = new Group();
    if (!this.prims.length) return g;
    const fill: number[] = [], col: number[] = [], hull: number[] = [], hull2: number[] = [];
    const p = new Vector3(), a = new Vector3(), b = new Vector3(), c = new Vector3(), n = new Vector3();
    const pos = new Vector3(), quat = new Quaternion(), scl = new Vector3();

    for (const pr of this.prims) {
      const light = shade(pr.color, 1.13), dark = shade(pr.color, 0.74);
      const t = pr.t ?? kit.outline;
      pr.m.decompose(pos, quat, scl);
      const s = [0, 1, 2].map((i) => {
        const d = Math.max(1e-3, pr.dims[i] * Math.abs(scl.getComponent(i)));
        return (d + 2 * t) / d;
      });
      const s2 = [0, 1, 2].map((i) => {
        const d = Math.max(1e-3, pr.dims[i] * Math.abs(scl.getComponent(i)));
        return (d + 2 * (t * 2.3 + 0.012)) / d;
      });
      const [cx, cy, cz] = pr.center;
      for (let i = 0; i < pr.pos.length; i += 9) {
        a.set(pr.pos[i], pr.pos[i + 1], pr.pos[i + 2]).applyMatrix4(pr.m);
        b.set(pr.pos[i + 3], pr.pos[i + 4], pr.pos[i + 5]).applyMatrix4(pr.m);
        c.set(pr.pos[i + 6], pr.pos[i + 7], pr.pos[i + 8]).applyMatrix4(pr.m);
        fill.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        n.subVectors(b, a).cross(p.subVectors(c, a)).normalize();
        const k = n.dot(LIGHT);
        const cc = pr.flat ? pr.color : k > 0.6 ? light : k > -0.05 ? pr.color : dark;
        for (let v = 0; v < 3; v++) col.push(cc.r, cc.g, cc.b);
        if (t > 0) {
          for (let v = 0; v < 3; v++) {
            const j = i + v * 3;
            const lx = pr.pos[j] - cx, ly = pr.pos[j + 1] - cy, lz = pr.pos[j + 2] - cz;
            p.set(cx + lx * s[0], cy + ly * s[1], cz + lz * s[2]).applyMatrix4(pr.m);
            hull.push(p.x, p.y, p.z);
            if (kit.ink2) {
              p.set(cx + lx * s2[0], cy + ly * s2[1], cz + lz * s2[2]).applyMatrix4(pr.m);
              hull2.push(p.x, p.y, p.z);
            }
          }
        }
      }
    }

    const fg = new BufferGeometry();
    fg.setAttribute('position', new Float32BufferAttribute(fill, 3));
    fg.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.add(new Mesh(fg, kit.fill));
    if (hull.length) {
      const hg = new BufferGeometry();
      hg.setAttribute('position', new Float32BufferAttribute(hull, 3));
      const h = new Mesh(hg, kit.ink);
      h.userData.hull = true;
      g.add(h);
    }
    if (hull2.length && kit.ink2) {
      const hg = new BufferGeometry();
      hg.setAttribute('position', new Float32BufferAttribute(hull2, 3));
      const h = new Mesh(hg, kit.ink2);
      h.userData.hull = true;
      h.userData.alphaK = 0.4;
      g.add(h);
    }
    return g;
  }
}

/* ---------- primitive generators (triangles wound outward) ---------- */

const tmpA = new Vector3(), tmpB = new Vector3(), tmpC = new Vector3(), tmpN = new Vector3(), tmpR = new Vector3();

/** Push a triangle, flipping it if its normal points against `ref`. */
function tri(out: number[], a: V3, b: V3, c: V3, ref: Vector3): void {
  tmpA.set(...a); tmpB.set(...b); tmpC.set(...c);
  tmpN.subVectors(tmpB, tmpA).cross(tmpR.subVectors(tmpC, tmpA));
  if (tmpN.lengthSq() < 1e-12) return;
  if (tmpN.dot(ref) < 0) out.push(...a, ...c, ...b);
  else out.push(...a, ...b, ...c);
}

function centroid(a: V3, b: V3, c: V3): Vector3 {
  return new Vector3((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3);
}

function lathePrim(profile: [number, number][], seg: number, open = false): Built {
  const out: number[] = [];
  const ring = (r: number, y: number): V3[] => {
    const pts: V3[] = [];
    for (let i = 0; i < seg; i++) {
      const ang = (i / seg) * Math.PI * 2;
      pts.push([Math.cos(ang) * r, y, Math.sin(ang) * r]);
    }
    return pts;
  };
  const rings = profile.map(([r, y]) => ring(r, y));
  for (let k = 0; k < rings.length - 1; k++) {
    const r0 = rings[k], r1 = rings[k + 1];
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      for (const [a, b, c] of [[r0[i], r0[j], r1[j]], [r0[i], r1[j], r1[i]]] as [V3, V3, V3][]) {
        const m = centroid(a, b, c);
        tri(out, a, b, c, new Vector3(m.x, 0, m.z));
      }
    }
  }
  const ys = profile.map((q) => q[1]);
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const mid = (lo + hi) / 2;
  for (const k of open ? [] : [0, profile.length - 1]) {
    const [r, y] = profile[k];
    if (r <= 1e-4) continue;
    const rr = rings[k];
    const ref = new Vector3(0, y >= mid ? 1 : -1, 0);
    for (let i = 0; i < seg; i++) tri(out, [0, y, 0], rr[i], rr[(i + 1) % seg], ref);
  }
  const rmax = Math.max(...profile.map((q) => q[0]));
  return { pos: out, center: [0, mid, 0], dims: [2 * rmax, Math.max(1e-3, hi - lo), 2 * rmax] };
}

function ellPrim(rx: number, ry: number, rz: number, seg: number): Built {
  const rings = Math.max(4, Math.round(seg * 0.6));
  const pt = (i: number, k: number): V3 => {
    const v = (k / rings) * Math.PI;
    const u = (i / seg) * Math.PI * 2;
    return [Math.sin(v) * Math.cos(u) * rx, Math.cos(v) * ry, Math.sin(v) * Math.sin(u) * rz];
  };
  const out: number[] = [];
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < seg; i++) {
      const a = pt(i, k), b = pt(i + 1, k), c = pt(i + 1, k + 1), d = pt(i, k + 1);
      for (const [p, q, r] of [[a, b, c], [a, c, d]] as [V3, V3, V3][]) tri(out, p, q, r, centroid(p, q, r));
    }
  }
  return { pos: out, center: [0, 0, 0], dims: [2 * rx, 2 * ry, 2 * rz] };
}

function boxPrim(w: number, h: number, d: number): Built {
  const x = w / 2, y = h / 2, z = d / 2;
  const v: V3[] = [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]];
  const faces = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]];
  const out: number[] = [];
  for (const [a, b, c, e] of faces) {
    // the box is centred on the origin, so a face's centre points outward
    const ref = new Vector3(...v[a]).add(new Vector3(...v[b])).add(new Vector3(...v[c])).add(new Vector3(...v[e]));
    tri(out, v[a], v[b], v[c], ref);
    tri(out, v[a], v[c], v[e], ref);
  }
  return { pos: out, center: [0, 0, 0], dims: [w, h, d] };
}

function slabPrim(pts: [number, number][], depth: number): Built {
  const z = depth / 2;
  let cx = 0, cy = 0;
  for (const [x, y] of pts) { cx += x; cy += y; }
  cx /= pts.length; cy /= pts.length;
  const out: number[] = [];
  const n = pts.length;
  for (let i = 1; i < n - 1; i++) {
    tri(out, [pts[0][0], pts[0][1], z], [pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], new Vector3(0, 0, 1));
    tri(out, [pts[0][0], pts[0][1], -z], [pts[i][0], pts[i][1], -z], [pts[i + 1][0], pts[i + 1][1], -z], new Vector3(0, 0, -1));
  }
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % n];
    const ref = new Vector3((x0 + x1) / 2 - cx, (y0 + y1) / 2 - cy, 0);
    tri(out, [x0, y0, z], [x1, y1, z], [x1, y1, -z], ref);
    tri(out, [x0, y0, z], [x1, y1, -z], [x0, y0, -z], ref);
  }
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  return { pos: out, center: [(minX + maxX) / 2, (minY + maxY) / 2, 0], dims: [maxX - minX, maxY - minY, depth] };
}

function torusPrim(rx: number, ry: number, r: number, seg: number): Built {
  const tubeSeg = 5;
  const pt = (i: number, k: number): { p: V3; c: V3 } => {
    const u = (i / seg) * Math.PI * 2, v = (k / tubeSeg) * Math.PI * 2;
    const cx = Math.cos(u) * rx, cy = Math.sin(u) * ry;
    const nx = Math.cos(u), ny = Math.sin(u);
    return { p: [cx + nx * Math.cos(v) * r, cy + ny * Math.cos(v) * r, Math.sin(v) * r], c: [cx, cy, 0] };
  };
  const out: number[] = [];
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k < tubeSeg; k++) {
      const a = pt(i, k), b = pt(i + 1, k), c = pt(i + 1, k + 1), d = pt(i, k + 1);
      for (const [p, q, s] of [[a, b, c], [a, c, d]]) {
        const m = centroid(p.p, q.p, s.p);
        const cc = centroid(p.c, q.c, s.c);
        tri(out, p.p, q.p, s.p, m.sub(cc));
      }
    }
  }
  return { pos: out, center: [0, 0, 0], dims: [2 * (rx + r), 2 * (ry + r), 2 * r] };
}

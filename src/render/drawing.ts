import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three';

export type Vec3 = [number, number, number];

interface FaceRec { points: Vec3[]; color: Color }
interface LineRec { points: Vec3[]; width: number }

export interface ToMeshOptions {
  ink: string | Color;
  lineWidthScale?: number;
  lineOpacity?: number;
}

/**
 * Records flat-colour faces and ink lines, then merges them into a few meshes:
 * one per fill colour, plus one for all ink. Fills use polygonOffset so the ink
 * always draws on top. Lines are ribbons in the XY plane (the camera looks
 * down -Z), so they keep their width without needing GL line widths.
 */
export class Drawing {
  private faces: FaceRec[] = [];
  private lines: LineRec[] = [];

  face(points: Vec3[], color: string | Color): this {
    if (points.length >= 3) this.faces.push({ points, color: new Color(color) });
    return this;
  }

  line(points: Vec3[], width: number, closed = false): this {
    if (points.length < 2) return this;
    this.lines.push({ points: closed ? [...points, points[0]] : points, width });
    return this;
  }

  /** Filled polygon outlined in ink. */
  shape(points: Vec3[], color: string | Color, inkWidth: number): this {
    this.face(points, color);
    if (inkWidth > 0) this.line(points, inkWidth, true);
    return this;
  }

  toMeshes(opts: ToMeshOptions): Group {
    const group = new Group();

    const byColor = new Map<number, number[]>();
    for (const f of this.faces) {
      const key = f.color.getHex();
      let arr = byColor.get(key);
      if (!arr) byColor.set(key, (arr = []));
      // fan triangulation (shapes are authored convex or near-convex)
      for (let i = 1; i < f.points.length - 1; i++) {
        arr.push(...f.points[0], ...f.points[i], ...f.points[i + 1]);
      }
    }
    for (const [hex, verts] of byColor) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(verts, 3));
      const mat = new MeshBasicMaterial({
        color: hex,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      });
      group.add(new Mesh(geo, mat));
    }

    const scale = opts.lineWidthScale ?? 1;
    const inkVerts: number[] = [];
    for (const l of this.lines) {
      const w = (l.width * scale) / 2;
      if (w <= 0) continue;
      for (let i = 0; i < l.points.length - 1; i++) {
        const [x0, y0, z0] = l.points[i];
        const [x1, y1, z1] = l.points[i + 1];
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * w, ny = (dx / len) * w;
        // extend slightly along the segment so joints overlap cleanly
        const ex = (dx / len) * w, ey = (dy / len) * w;
        const a: Vec3 = [x0 + nx - ex, y0 + ny - ey, z0];
        const b: Vec3 = [x0 - nx - ex, y0 - ny - ey, z0];
        const c: Vec3 = [x1 - nx + ex, y1 - ny + ey, z1];
        const d: Vec3 = [x1 + nx + ex, y1 + ny + ey, z1];
        inkVerts.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    }
    if (inkVerts.length) {
      const geo = new BufferGeometry();
      geo.setAttribute('position', new Float32BufferAttribute(inkVerts, 3));
      const opacity = opts.lineOpacity ?? 1;
      const mat = new MeshBasicMaterial({
        color: new Color(opts.ink),
        side: DoubleSide,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity >= 1,
      });
      const ink = new Mesh(geo, mat);
      ink.renderOrder = 1;
      group.add(ink);
    }
    return group;
  }
}

export function disposeGroup(g: Group): void {
  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as MeshBasicMaterial).dispose();
    }
  });
}

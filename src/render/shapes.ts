import type { Color } from 'three';
import { Drawing, type Vec3 } from './drawing';
import { shade } from './color';

/** Greybox block: front face at zFront, top face receding to zBack, inked edges. */
export function slab(
  d: Drawing,
  minX: number, maxX: number, minY: number, maxY: number,
  base: string | Color, ink: number,
  zFront = 0.6, zBack = -1.6,
): void {
  d.face([[minX, minY, zFront], [maxX, minY, zFront], [maxX, maxY, zFront], [minX, maxY, zFront]], shade(base, 0.82));
  d.face([[minX, maxY, zFront], [maxX, maxY, zFront], [maxX, maxY, zBack], [minX, maxY, zBack]], shade(base, 1.12));
  d.line([[minX, minY, zFront], [minX, maxY, zFront], [maxX, maxY, zFront], [maxX, minY, zFront]], ink);
  d.line([[minX, maxY, zFront], [minX, maxY, zBack]], ink * 0.6);
  d.line([[maxX, maxY, zFront], [maxX, maxY, zBack]], ink * 0.6);
}

export function circlePts(cx: number, cy: number, r: number, z: number, seg = 20, ry = r): Vec3[] {
  const pts: Vec3[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry, z]);
  }
  return pts;
}

/** Spirit glyph: two concentric rings and a cross-thread. */
export function glyph(d: Drawing, cx: number, cy: number, r: number, z: number, width: number): void {
  d.line(circlePts(cx, cy, r, z), width, true);
  d.line(circlePts(cx, cy, r * 0.55, z, 14), width * 0.8, true);
  d.line([[cx - r * 0.8, cy, z], [cx + r * 0.8, cy, z]], width * 0.7);
  d.line([[cx, cy - r * 0.8, z], [cx, cy + r * 0.8, z]], width * 0.7);
}

/** Thick arc band from angle a0 to a1, built from quads so it can be concave. */
export function arcBand(d: Drawing, cx: number, cy: number, z: number, r: number, w: number, a0: number, a1: number, color: Color | string, ink: number, seg = 10): void {
  const outer: Vec3[] = [], inner: Vec3[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * (i / seg);
    outer.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]);
    inner.push([cx + Math.cos(a) * (r - w), cy + Math.sin(a) * (r - w), z]);
  }
  for (let i = 0; i < seg; i++) d.face([inner[i], outer[i], outer[i + 1], inner[i + 1]], color);
  if (ink > 0) {
    d.line(outer, ink);
    d.line(inner, ink);
    d.line([outer[0], inner[0]], ink);
    d.line([outer[seg], inner[seg]], ink);
  }
}

/** The region's double-loop knot: two interlaced loops and two short tails. */
export function knot(d: Drawing, x: number, y: number, z: number, r: number, color: Color | string, ink: number): void {
  const w = r * 0.28;
  arcBand(d, x - r * 0.5, y, z, r * 0.62, w, 0, Math.PI * 2, color, ink, 14);
  arcBand(d, x + r * 0.5, y, z + 0.005, r * 0.62, w, 0, Math.PI * 2, color, ink, 14);
  d.shape([[x - w * 0.5, y - r * 0.3, z + 0.01], [x + w * 0.5, y - r * 0.3, z + 0.01], [x + r * 0.35, y - r * 1.5, z + 0.01], [x + r * 0.1, y - r * 1.5, z + 0.01]], color, ink);
  d.shape([[x - w * 0.5, y - r * 0.3, z + 0.01], [x + w * 0.5, y - r * 0.3, z + 0.01], [x - r * 0.15, y - r * 1.35, z + 0.01], [x - r * 0.4, y - r * 1.3, z + 0.01]], color, ink);
}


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

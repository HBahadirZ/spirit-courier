import { Color } from 'three';

export function mix(a: string | Color, b: string | Color, t: number): Color {
  const ca = new Color(a);
  return ca.lerp(new Color(b), t);
}

/** Hand-picked shade from a base colour: >1 lighter, <1 darker. */
export function shade(base: string | Color, k: number): Color {
  const c = new Color(base);
  if (k >= 1) return c.lerp(new Color('#ffffff'), Math.min(k - 1, 1));
  return c.multiplyScalar(k);
}

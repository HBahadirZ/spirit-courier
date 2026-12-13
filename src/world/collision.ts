/** Axis-aligned boxes on the X/Y gameplay plane. Bodies use centre-x, feet-y. */
export interface AABB { minX: number; maxX: number; minY: number; maxY: number }

export interface Solid extends AABB {
  /** Spirit can pass through (EXP-08). Ordinary solids block the spirit too. */
  spiritPass?: boolean;
  /** Dynamic solids (block) carry an id so movers can ignore themselves. */
  id?: string;
}

export function overlaps(a: AABB, b: AABB): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

export function bodyBox(x: number, y: number, w: number, h: number): AABB {
  return { minX: x - w / 2, maxX: x + w / 2, minY: y, maxY: y + h };
}

export interface MoveResult {
  x: number;
  y: number;
  hitX: boolean;
  hitY: boolean;
  ground: Solid | null;
}

const EPS = 1e-4;

/** Move a body by (dx, dy), resolving X then Y. Speeds stay well below body size, so no tunnelling. */
export function moveBody(
  x: number, y: number, w: number, h: number,
  dx: number, dy: number,
  solids: readonly Solid[],
  ignoreId?: string,
): MoveResult {
  let hitX = false, hitY = false;
  let ground: Solid | null = null;

  let nx = x + dx;
  if (dx !== 0) {
    const box = bodyBox(nx, y, w, h);
    for (const s of solids) {
      if (s.id && s.id === ignoreId) continue;
      if (!overlaps(box, s)) continue;
      hitX = true;
      if (dx > 0) nx = Math.min(nx, s.minX - w / 2 - EPS);
      else nx = Math.max(nx, s.maxX + w / 2 + EPS);
      box.minX = nx - w / 2; box.maxX = nx + w / 2;
    }
  }

  let ny = y + dy;
  if (dy !== 0) {
    const box = bodyBox(nx, ny, w, h);
    for (const s of solids) {
      if (s.id && s.id === ignoreId) continue;
      if (!overlaps(box, s)) continue;
      hitY = true;
      if (dy < 0) {
        ny = Math.max(ny, s.maxY);
        ground = s;
      } else {
        ny = Math.min(ny, s.minY - h - EPS);
      }
      box.minY = ny; box.maxY = ny + h;
    }
  }
  return { x: nx, y: ny, hitX, hitY, ground };
}

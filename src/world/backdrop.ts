import { Group } from 'three';
import { Drawing, disposeGroup, type Vec3 } from '../render/drawing';
import { mix, shade } from '../render/color';
import { hash2, seeded } from '../core/rng';
import type { Palette } from '../content/palettes';
import type { Stage } from '../render/stage';

/** One parallax band. Parallax comes from the perspective camera, not scroll speeds. */
interface Layer {
  index: number;
  z: number;
  fade: number;   // 0 = full colour, 1 = sky colour
  detail: number; // 0..1
  chunk: number;  // chunk width in world units
}

const LAYERS: Layer[] = [
  { index: 0, z: -10, fade: 0.0, detail: 1.0, chunk: 20 },
  { index: 1, z: -40, fade: 0.4, detail: 0.5, chunk: 60 },
  { index: 2, z: -150, fade: 0.75, detail: 0.2, chunk: 200 },
];

const BASE_INK = 0.06;

/**
 * Seeded, chunked scenery generated along X. Chunks are built as the camera
 * approaches and disposed when far behind; revisiting a chunk rebuilds it
 * identically because its RNG is seeded by (layer, chunk index).
 */
export class Backdrop {
  readonly root = new Group();
  private live = new Map<string, Group>();

  constructor(private stage: Stage, private pal: Palette) {
    this.root.add(this.buildGround());
  }

  update(cameraX: number): void {
    const wanted = new Set<string>();
    for (const layer of LAYERS) {
      const span = this.stage.halfWidthAt(layer.z) + layer.chunk;
      const first = Math.floor((cameraX - span) / layer.chunk);
      const last = Math.floor((cameraX + span) / layer.chunk);
      for (let i = first; i <= last; i++) {
        const key = `${layer.index}:${i}`;
        wanted.add(key);
        if (!this.live.has(key)) {
          const g = this.buildChunk(layer, i);
          this.live.set(key, g);
          this.root.add(g);
        }
      }
    }
    for (const [key, g] of this.live) {
      if (!wanted.has(key)) {
        this.root.remove(g);
        disposeGroup(g);
        this.live.delete(key);
      }
    }
  }

  private buildGround(): Group {
    const d = new Drawing();
    const { stone, foliage, water } = this.pal;
    // play-plane ground: a long bank with a lip at y=0, receding back to z=-6
    d.face([[-2000, 0, 0.5], [2000, 0, 0.5], [2000, -6, 0.5], [-2000, -6, 0.5]], shade(stone, 0.8));
    d.face([[-2000, 0, 0.5], [2000, 0, 0.5], [2000, 0, -6], [-2000, 0, -6]], foliage);
    d.line([[-2000, 0, 0.5], [2000, 0, 0.5]], BASE_INK * 1.2);
    // river strip between the bank and the near layer
    if (water) {
      d.face([[-2000, -0.3, -6], [2000, -0.3, -6], [2000, -0.3, -9], [-2000, -0.3, -9]], water);
    }
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildChunk(layer: Layer, index: number): Group {
    const rng = seeded(hash2(layer.index + 1, index));
    const d = new Drawing();
    const tint = (c: string, k = 1) => mix(shade(c, k), this.pal.sky, layer.fade);
    const x0 = index * layer.chunk;
    const z = layer.z;

    if (layer.index === 2) {
      // far ridge silhouette
      const pts: Vec3[] = [];
      const steps = 6;
      for (let s = 0; s <= steps; s++) {
        const x = x0 + (s / steps) * layer.chunk;
        const h = 25 + 30 * rng();
        pts.push([x, h, z]);
      }
      for (let s = 0; s < steps; s++) {
        const a = pts[s], b = pts[s + 1];
        d.face([[a[0], -5, z], [b[0], -5, z], b, a], tint(this.pal.stone, 0.85));
      }
      d.line(pts, BASE_INK * 6);
    } else if (layer.index === 1) {
      // rolling hills with a few tree clumps
      const count = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < count; i++) {
        const cx = x0 + rng() * layer.chunk;
        const w = 15 + rng() * 20;
        const h = 4 + rng() * 6;
        hill(d, cx, w, h, z, tint(this.pal.foliage, 0.9), BASE_INK * 3);
      }
      for (let i = 0; i < 3; i++) {
        tree(d, x0 + rng() * layer.chunk, z + 1, 2.5 + rng() * 2, tint(this.pal.foliage, 0.75), tint(this.pal.stone, 0.6), BASE_INK * 2.5, rng);
      }
    } else {
      // near layer: trees, reeds and the occasional cairn
      const count = 3 + Math.floor(rng() * 4 * layer.detail);
      for (let i = 0; i < count; i++) {
        const x = x0 + rng() * layer.chunk;
        const r = rng();
        if (r < 0.45) tree(d, x, z, 4 + rng() * 3, tint(this.pal.foliage), tint(this.pal.stone, 0.55), BASE_INK * 1.6, rng);
        else if (r < 0.8) reeds(d, x, z + 2, tint(this.pal.foliage, 1.15), BASE_INK, rng);
        else cairn(d, x, z + 1, tint(this.pal.stone), tint(this.pal.stone, 1.2), BASE_INK * 1.4, rng);
      }
    }

    const inkScale = 1 - layer.fade * 0.5;
    return d.toMeshes({ ink: this.pal.ink, lineWidthScale: inkScale, lineOpacity: 1 - layer.fade * 0.6 });
  }

  dispose(): void {
    for (const g of this.live.values()) disposeGroup(g);
    this.live.clear();
  }
}

type Rng = () => number;
type C = ReturnType<typeof mix>;

function hill(d: Drawing, cx: number, w: number, h: number, z: number, fill: C, ink: number): void {
  const pts: Vec3[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([cx - w / 2 + t * w, Math.sin(t * Math.PI) * h, z]);
  }
  for (let i = 0; i < n; i++) {
    d.face([[pts[i][0], -2, z], [pts[i + 1][0], -2, z], pts[i + 1], pts[i]], fill);
  }
  d.line(pts, ink);
}

function tree(d: Drawing, x: number, z: number, h: number, leaf: C, trunk: C, ink: number, rng: Rng): void {
  const tw = h * 0.07;
  d.shape([[x - tw, 0, z], [x + tw, 0, z], [x + tw * 0.6, h * 0.55, z], [x - tw * 0.6, h * 0.55, z]], trunk, ink);
  // layered canopy blobs, light on top
  const blobs = 3;
  for (let i = 0; i < blobs; i++) {
    const r = h * (0.32 - i * 0.06);
    const cy = h * (0.55 + i * 0.17);
    const cx = x + (rng() - 0.5) * h * 0.15;
    const pts: Vec3[] = [];
    const seg = 9;
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      const wob = 0.85 + rng() * 0.3;
      pts.push([cx + Math.cos(a) * r * wob, cy + Math.sin(a) * r * 0.8 * wob, z + 0.01 * i]);
    }
    d.shape(pts, shade(leaf, 1 + i * 0.12), ink);
  }
}

function reeds(d: Drawing, x: number, z: number, color: C, ink: number, rng: Rng): void {
  const n = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const bx = x + (rng() - 0.5) * 1.2;
    const h = 1 + rng() * 1.4;
    const lean = (rng() - 0.5) * 0.5;
    d.face([[bx - 0.05, 0, z], [bx + 0.05, 0, z], [bx + lean, h, z]], color);
    d.line([[bx, 0, z], [bx + lean, h, z]], ink * 0.8);
  }
}

function cairn(d: Drawing, x: number, z: number, side: C, top: C, ink: number, rng: Rng): void {
  let y = 0;
  const stones = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < stones; i++) {
    const w = 0.9 - i * 0.18;
    const h = 0.35 - i * 0.04;
    const ox = (rng() - 0.5) * 0.15;
    d.shape([[x + ox - w / 2, y, z], [x + ox + w / 2, y, z], [x + ox + w * 0.4, y + h, z], [x + ox - w * 0.4, y + h, z]], i % 2 ? top : side, ink);
    y += h;
  }
}

import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { Drawing, disposeGroup, type Vec3 } from '../render/drawing';
import { mix, shade } from '../render/color';
import { circlePts } from '../render/shapes';
import { hash2, seeded } from '../core/rng';
import type { Palette } from '../content/palettes';
import type { Stage } from '../render/stage';

/** One parallax band. Parallax comes from the perspective camera, not scroll speeds. */
interface Layer {
  index: number;
  kind: 'near' | 'mid' | 'far' | 'river' | 'clouds' | 'fore';
  z: number;
  fade: number;   // 0 = full colour, 1 = sky colour
  detail: number; // 0..1
  chunk: number;  // chunk width in world units
}

const LAYERS: Layer[] = [
  { index: 0, kind: 'near', z: -10, fade: 0.0, detail: 1.0, chunk: 20 },
  { index: 1, kind: 'mid', z: -40, fade: 0.4, detail: 0.5, chunk: 60 },
  { index: 2, kind: 'far', z: -150, fade: 0.72, detail: 0.2, chunk: 200 },
  { index: 3, kind: 'river', z: -5, fade: 0.05, detail: 1, chunk: 40 },
  { index: 4, kind: 'clouds', z: -120, fade: 0.45, detail: 0.3, chunk: 160 },
  { index: 5, kind: 'fore', z: 3, fade: 0, detail: 1, chunk: 14 },
];

const BASE_INK = 0.06;
const RIBBON = '#C9503C';
const RIBBON_GOLD = '#D9A94E';

/**
 * Seeded, chunked scenery generated along X. Chunks are built as the camera
 * approaches and disposed when far behind; revisiting a chunk rebuilds it
 * identically because its RNG is seeded by (layer, chunk index).
 */
export class Backdrop {
  readonly root = new Group();
  /** Foreground band (z=+3): hidden during combat so it never covers a fight. */
  private fore = new Group();
  private sky: Group;
  private shimmer: Group;
  private live = new Map<string, Group>();
  private foreOpacity = 1;

  constructor(private stage: Stage, private pal: Palette) {
    this.sky = this.buildSky();
    this.shimmer = this.buildShimmer();
    this.root.add(this.sky, this.buildGround(), this.shimmer, this.fore);
  }

  update(cameraX: number, time = 0, combat = 0): void {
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
          (layer.kind === 'fore' ? this.fore : this.root).add(g);
        }
      }
    }
    for (const [key, g] of this.live) {
      if (!wanted.has(key)) {
        g.parent?.remove(g);
        disposeGroup(g);
        this.live.delete(key);
      }
    }
    // sky is infinitely far: it travels with the camera
    this.sky.position.x = cameraX;
    // water shimmer drifts slowly downstream
    const spacing = 6;
    this.shimmer.position.x = cameraX - (cameraX % spacing) + ((time * 0.35) % spacing);
    // foreground fades out of the way of combat
    const target = combat > 0.05 ? 0 : 1;
    this.foreOpacity += (target - this.foreOpacity) * 0.15;
    this.fore.visible = this.foreOpacity > 0.02;
    this.fore.traverse((o) => {
      if (o instanceof Mesh) {
        const m = o.material as MeshBasicMaterial;
        m.transparent = this.foreOpacity < 0.99;
        m.opacity = this.foreOpacity;
      }
    });
  }

  private buildSky(): Group {
    const g = new Group();
    const top = shade(this.pal.sky, 0.78);
    const mid = new Color(this.pal.sky);
    const low = shade(this.pal.sky, 1.1);
    const z = -320, w = 1600;
    const ys = [-40, 12, 45, 140];
    const cs = [low, low, mid, top];
    const pos: number[] = [], col: number[] = [];
    for (let i = 0; i < ys.length - 1; i++) {
      const y0 = ys[i], y1 = ys[i + 1], c0 = cs[i], c1 = cs[i + 1];
      pos.push(-w, y0, z, w, y0, z, w, y1, z, -w, y0, z, w, y1, z, -w, y1, z);
      for (const c of [c0, c0, c1, c0, c1, c1]) col.push(c.r, c.g, c.b);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new Float32BufferAttribute(col, 3));
    const sky = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, depthWrite: false }));
    sky.renderOrder = -10;
    g.add(sky);
    // pale sun with an ink ring
    const d = new Drawing();
    d.face(circlePts(70, 95, 16, z + 1, 28), shade(this.pal.sky, 1.25));
    d.line(circlePts(70, 95, 16, z + 1, 28), 0.6, true);
    const sun = d.toMeshes({ ink: shade(this.pal.sky, 0.8), lineOpacity: 0.5 });
    sun.renderOrder = -9;
    g.add(sun);
    return g;
  }

  private buildGround(): Group {
    // The play path is built by the Level. Behind it: a river, then the far bank.
    const d = new Drawing();
    const { stone, foliage, water } = this.pal;
    const wy = -0.6;
    const wc = water ?? shade(stone, 0.7);
    d.face([[-2000, wy, 0.6], [2000, wy, 0.6], [2000, wy, -4], [-2000, wy, -4]], shade(wc, 0.92));
    d.face([[-2000, wy, -4], [2000, wy, -4], [2000, wy, -8.5], [-2000, wy, -8.5]], wc);
    d.face([[-2000, wy, -8.5], [2000, wy, -8.5], [2000, 0.2, -8.5], [-2000, 0.2, -8.5]], shade(stone, 0.75));
    d.face([[-2000, 0.2, -8.5], [2000, 0.2, -8.5], [2000, 0.2, -11], [-2000, 0.2, -11]], foliage);
    d.line([[-2000, 0.2, -8.5], [2000, 0.2, -8.5]], BASE_INK);
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildShimmer(): Group {
    const d = new Drawing();
    const rng = seeded(77);
    const c = shade(this.pal.water ?? this.pal.sky, 1.35);
    for (let x = -60; x < 60; x += 6) {
      for (let k = 0; k < 3; k++) {
        const z = -1.8 - rng() * 6.2;
        const sx = x + rng() * 5;
        const len = 0.6 + rng() * 1.4;
        d.face([[sx, -0.58, z], [sx + len, -0.58, z], [sx + len, -0.58, z - 0.07], [sx, -0.58, z - 0.07]], c);
      }
    }
    return d.toMeshes({ ink: this.pal.ink });
  }

  private buildChunk(layer: Layer, index: number): Group {
    const rng = seeded(hash2(layer.index + 1, index));
    const d = new Drawing();
    const tint = (c: string | Color, k = 1) => mix(shade(c, k), this.pal.sky, layer.fade);
    const x0 = index * layer.chunk;
    const z = layer.z;
    const ink = this.pal.ink;

    switch (layer.kind) {
      case 'far': {
        // two overlapping ridge lines: the farther one paler
        for (const [dz, base, hk, fadeK] of [[-30, 32, 0.9, 0.12], [0, 20, 0.85, 0]] as const) {
          const pts: Vec3[] = [];
          const steps = 7;
          for (let s = 0; s <= steps; s++) {
            const x = x0 + (s / steps) * layer.chunk;
            pts.push([x, base + 26 * rng(), z + dz]);
          }
          const fill = mix(tint(this.pal.stone, hk), this.pal.sky, fadeK);
          for (let s = 0; s < steps; s++) {
            const a = pts[s], b = pts[s + 1];
            d.face([[a[0], -5, z + dz], [b[0], -5, z + dz], b, a], fill);
          }
          d.line(pts, BASE_INK * 6);
        }
        break;
      }
      case 'mid': {
        const count = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < count; i++) {
          hill(d, x0 + rng() * layer.chunk, 15 + rng() * 20, 4 + rng() * 6, z, tint(this.pal.foliage, 0.9), BASE_INK * 3);
        }
        for (let i = 0; i < 3; i++) {
          tree(d, x0 + rng() * layer.chunk, z + 1, 2.5 + rng() * 2, tint(this.pal.foliage, 0.75), tint(this.pal.stone, 0.6), BASE_INK * 2.5, rng);
        }
        if (rng() < 0.4) shrineGate(d, x0 + rng() * layer.chunk, z + 2, 3.2, tint('#8E5A48'), BASE_INK * 2.5);
        break;
      }
      case 'near': {
        const count = 3 + Math.floor(rng() * 4 * layer.detail);
        for (let i = 0; i < count; i++) {
          const x = x0 + rng() * layer.chunk;
          const r = rng();
          if (r < 0.42) tree(d, x, z, 4 + rng() * 3, tint(this.pal.foliage), tint(this.pal.stone, 0.55), BASE_INK * 1.6, rng);
          else if (r < 0.72) reeds(d, x, z + 2, tint(this.pal.foliage, 1.15), BASE_INK, rng);
          else if (r < 0.88) cairn(d, x, z + 1, tint(this.pal.stone), tint(this.pal.stone, 1.2), BASE_INK * 1.4, rng);
          else ribbonPost(d, x, z + 1.5, 2.2, BASE_INK * 1.2, rng);
        }
        break;
      }
      case 'river': {
        if (rng() < 0.4) ferry(d, x0 + rng() * layer.chunk, -7 - rng() * 1.2, ink, rng);
        const stones = Math.floor(rng() * 3);
        for (let i = 0; i < stones; i++) {
          const sx = x0 + rng() * layer.chunk, sz = -2 - rng() * 5;
          d.shape(circlePts(sx, -0.6, 0.5 + rng() * 0.5, sz, 8, 0.22), tint(this.pal.stone, 0.95), BASE_INK);
        }
        if (rng() < 0.6) reeds(d, x0 + rng() * layer.chunk, -3 - rng() * 4, tint(this.pal.foliage, 1.05), BASE_INK, rng, -0.6);
        break;
      }
      case 'clouds': {
        const n = 1 + Math.floor(rng() * 2);
        for (let i = 0; i < n; i++) cloud(d, x0 + rng() * layer.chunk, 28 + rng() * 22, z, 10 + rng() * 14, tint(this.pal.sky, 1.15), BASE_INK * 4, rng);
        break;
      }
      case 'fore': {
        if (rng() < 0.55) {
          const x = x0 + rng() * layer.chunk;
          if (rng() < 0.75) reeds(d, x, z, shade(this.pal.foliage, 0.7), BASE_INK * 1.2, rng, -2.2, 1.6);
          else ribbonPost(d, x, z, 1.3, BASE_INK * 1.2, rng, -2.2);
        }
        break;
      }
    }

    const inkScale = 1 - layer.fade * 0.5;
    return d.toMeshes({ ink, lineWidthScale: inkScale, lineOpacity: 1 - layer.fade * 0.6 });
  }

  dispose(): void {
    for (const g of this.live.values()) disposeGroup(g);
    this.live.clear();
  }
}

type Rng = () => number;
type C = Color;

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

function reeds(d: Drawing, x: number, z: number, color: C, ink: number, rng: Rng, baseY = 0, scale = 1): void {
  const n = 4 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const bx = x + (rng() - 0.5) * 1.2 * scale;
    const h = (1 + rng() * 1.4) * scale;
    const lean = (rng() - 0.5) * 0.5 * scale;
    d.face([[bx - 0.05 * scale, baseY, z], [bx + 0.05 * scale, baseY, z], [bx + lean, baseY + h, z]], color);
    d.line([[bx, baseY, z], [bx + lean, baseY + h, z]], ink * 0.8);
    if (rng() < 0.35) {
      // seed head
      d.face(circlePts(bx + lean, baseY + h - 0.12 * scale, 0.06 * scale, z + 0.01, 6, 0.16 * scale), shade(color, 0.55));
    }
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

/** Memorial post with knotted ribbons — the region's signature motif. */
function ribbonPost(d: Drawing, x: number, z: number, h: number, ink: number, rng: Rng, baseY = 0): void {
  d.line([[x, baseY, z], [x + (rng() - 0.5) * 0.1, baseY + h, z]], 0.08 * (h / 2));
  const n = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const y = baseY + h * (0.55 + i * 0.14);
    const len = 0.4 + rng() * 0.5;
    const dir = rng() < 0.5 ? 1 : -1;
    const col = rng() < 0.7 ? RIBBON : RIBBON_GOLD;
    d.face([[x, y, z + 0.01], [x + dir * len, y - 0.12 - rng() * 0.25, z + 0.01], [x + dir * len * 0.85, y - 0.3 - rng() * 0.2, z + 0.01], [x, y - 0.1, z + 0.01]], col);
  }
  d.line([[x - 0.1, baseY + h * 0.55, z + 0.02], [x + 0.1, baseY + h * 0.55, z + 0.02]], ink);
}

/** Low river ferry with a lantern pole, drawn as a flat-shaded hull. */
function ferry(d: Drawing, x: number, z: number, _ink: string, rng: Rng): void {
  const y = -0.6;
  const L = 3 + rng() * 1.5;
  d.shape([[x - L / 2, y + 0.35, z], [x + L / 2, y + 0.35, z], [x + L / 2 - 0.4, y - 0.05, z], [x - L / 2 + 0.3, y - 0.05, z]], '#6E5A4A', BASE_INK * 1.3);
  d.face([[x - L / 2 + 0.2, y + 0.35, z - 0.01], [x + L / 2 - 0.2, y + 0.35, z - 0.01], [x + L / 2 - 0.25, y + 0.45, z - 0.01], [x - L / 2 + 0.25, y + 0.45, z - 0.01]], '#8E7A5E');
  const px = x + L * 0.3;
  d.line([[px, y + 0.4, z + 0.01], [px - 0.2, y + 2.2, z + 0.01]], BASE_INK * 1.2);
  d.shape(circlePts(px - 0.2, y + 2.05, 0.14, z + 0.02, 8), '#F1C76A', BASE_INK * 0.8);
  // ferryman silhouette leaning on a pole
  const fx = x - L * 0.15;
  d.shape([[fx - 0.2, y + 0.4, z + 0.01], [fx + 0.2, y + 0.4, z + 0.01], [fx + 0.12, y + 1.3, z + 0.01], [fx - 0.12, y + 1.3, z + 0.01]], '#4B4452', BASE_INK);
  d.shape([[fx - 0.38, y + 1.35, z + 0.02], [fx + 0.38, y + 1.35, z + 0.02], [fx, y + 1.65, z + 0.02]], '#3C3644', BASE_INK);
  d.line([[fx + 0.15, y + 1.1, z + 0.03], [fx + 0.9, y - 0.4, z + 0.03]], BASE_INK * 1.1);
}

function shrineGate(d: Drawing, x: number, z: number, h: number, color: C, ink: number): void {
  const w = h * 0.9;
  d.shape([[x - w / 2, 0, z], [x - w / 2 + 0.25, 0, z], [x - w / 2 + 0.25, h, z], [x - w / 2, h, z]], color, ink);
  d.shape([[x + w / 2 - 0.25, 0, z], [x + w / 2, 0, z], [x + w / 2, h, z], [x + w / 2 - 0.25, h, z]], color, ink);
  d.shape([[x - w / 2 - 0.5, h, z + 0.01], [x + w / 2 + 0.5, h, z + 0.01], [x + w / 2 + 0.7, h + 0.35, z + 0.01], [x - w / 2 - 0.7, h + 0.35, z + 0.01]], shade(color, 0.8), ink);
  d.shape([[x - w / 2, h * 0.78, z + 0.01], [x + w / 2, h * 0.78, z + 0.01], [x + w / 2, h * 0.86, z + 0.01], [x - w / 2, h * 0.86, z + 0.01]], shade(color, 0.9), ink);
}

function cloud(d: Drawing, x: number, y: number, z: number, w: number, fill: C, ink: number, rng: Rng): void {
  const pts: Vec3[] = [];
  const bumps = 4 + Math.floor(rng() * 3);
  pts.push([x - w / 2, y, z]);
  for (let i = 0; i <= bumps; i++) {
    const t = i / bumps;
    const bx = x - w / 2 + t * w;
    const bh = Math.sin(t * Math.PI) * (w * 0.22) * (0.7 + rng() * 0.5);
    pts.push([bx, y + bh, z]);
  }
  pts.push([x + w / 2, y, z]);
  d.face(pts, fill);
  d.line([...pts], ink);
  d.line([[x - w / 2, y, z], [x + w / 2, y, z]], ink * 0.5);
}

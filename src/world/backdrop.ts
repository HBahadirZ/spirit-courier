import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial } from 'three';
import { Drawing, disposeGroup, type Vec3 } from '../render/drawing';
import { mix, shade } from '../render/color';
import { arcBand, circlePts, knot } from '../render/shapes';
import { hash2, seeded } from '../core/rng';
import type { Palette } from '../content/palettes';
import type { ThemeId } from '../content/types';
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

  constructor(private stage: Stage, private pal: Palette, private theme: ThemeId = 'ribbonbank') {
    this.sky = this.buildSky();
    this.shimmer = theme === 'crossing' ? new Group() : this.buildShimmer();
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
    // The play path is built by the Level. Behind it: water or mist, then the far bank.
    const d = new Drawing();
    const { stone, foliage, water } = this.pal;
    if (this.theme === 'crossing') {
      // a sea of cloud far below the suspended walkways
      const c = shade(this.pal.sky, 1.08);
      d.face([[-2000, -4, 0.6], [2000, -4, 0.6], [2000, -4, -60], [-2000, -4, -60]], c);
      d.face([[-2000, -4, -60], [2000, -4, -60], [2000, -2.5, -60], [-2000, -2.5, -60]], shade(this.pal.sky, 1.02));
      return d.toMeshes({ ink: this.pal.ink, lineOpacity: 0.4 });
    }
    if (this.theme === 'grove') {
      // still, dark pond under the roots, then a mossy bank
      const pond = shade(foliage, 0.6);
      d.face([[-2000, -0.6, 0.6], [2000, -0.6, 0.6], [2000, -0.6, -8.5], [-2000, -0.6, -8.5]], pond);
      d.face([[-2000, -0.6, -8.5], [2000, -0.6, -8.5], [2000, 0.3, -8.5], [-2000, 0.3, -8.5]], shade(stone, 0.7));
      d.face([[-2000, 0.3, -8.5], [2000, 0.3, -8.5], [2000, 0.3, -11], [-2000, 0.3, -11]], shade(foliage, 0.85));
      d.line([[-2000, 0.3, -8.5], [2000, 0.3, -8.5]], BASE_INK);
      return d.toMeshes({ ink: this.pal.ink });
    }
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
    const c = this.theme === 'grove' ? shade(this.pal.foliage, 0.95) : shade(this.pal.water ?? this.pal.sky, 1.35);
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

    if (this.theme === 'grove') this.groveChunk(d, layer, x0, z, rng, tint);
    else if (this.theme === 'crossing') this.crossingChunk(d, layer, x0, z, rng, tint);
    else switch (layer.kind) {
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
          if (r < 0.32) tree(d, x, z, 4 + rng() * 3, tint(this.pal.foliage), tint(this.pal.stone, 0.55), BASE_INK * 1.6, rng);
          else if (r < 0.4) {
            // red-leaf tree with tied ribbons (concept board, D3)
            tree(d, x, z, 4.5 + rng() * 2.5, tint('#B5583F'), tint(this.pal.stone, 0.5), BASE_INK * 1.6, rng);
            ribbonPost(d, x + 0.9, z + 0.3, 1.8, BASE_INK * 1.2, rng);
          } else if (r < 0.56) pampas(d, x, z + 2, tint(this.pal.foliage, 1.05), tint('#E6E0D2'), BASE_INK, rng);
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
          const r = rng();
          // reeds and pampas only: a ribbon post this low read as a flag stuck to the wall face
          if (r < 0.5) reeds(d, x, z, shade(this.pal.foliage, 0.7), BASE_INK * 1.2, rng, -2.2, 1.6);
          else pampas(d, x, z, shade(this.pal.foliage, 0.7), shade('#E6E0D2', 0.95), BASE_INK * 1.2, rng, -2.2, 1.5);
        }
        break;
      }
    }

    const inkScale = 1 - layer.fade * 0.5;
    return d.toMeshes({ ink, lineWidthScale: inkScale, lineOpacity: 1 - layer.fade * 0.6 });
  }

  /** Veiled Grove: tall dark trunks, root arches, shrine gates with bells, mist. */
  private groveChunk(d: Drawing, layer: Layer, x0: number, z: number, rng: Rng, tint: (c: string | Color, k?: number) => Color): void {
    const { foliage, stone } = this.pal;
    switch (layer.kind) {
      case 'far': {
        // misty serrated tree line
        const pts: Vec3[] = [];
        const steps = 24;
        for (let s = 0; s <= steps; s++) {
          const x = x0 + (s / steps) * layer.chunk;
          pts.push([x, 14 + rng() * 6 + (s % 2) * 7, z]);
        }
        for (let s = 0; s < steps; s++) d.face([[pts[s][0], -5, z], [pts[s + 1][0], -5, z], pts[s + 1], pts[s]], tint(foliage, 0.8));
        d.line(pts, BASE_INK * 5);
        break;
      }
      case 'mid': {
        for (let i = 0; i < 7; i++) {
          const x = x0 + rng() * layer.chunk;
          pine(d, x, z + rng() * 2, 8 + rng() * 6, tint(foliage, 0.75 + rng() * 0.15), tint(stone, 0.5), BASE_INK * 2.5);
        }
        if (rng() < 0.5) shrineGate(d, x0 + rng() * layer.chunk, z + 3, 4, tint('#7C4E44'), BASE_INK * 2.5);
        // souls held in the canopy (concept board)
        if (rng() < 0.45) trappedSoul(d, x0 + rng() * layer.chunk, 7 + rng() * 5, z + 4, 1.4 + rng() * 0.6, BASE_INK * 2);
        break;
      }
      case 'near': {
        const n = 3 + Math.floor(rng() * 3);
        for (let i = 0; i < n; i++) {
          const x = x0 + rng() * layer.chunk;
          const r = rng();
          if (r < 0.4) trunk(d, x, z, 1.2 + rng() * 0.8, tint(stone, 0.6), tint(foliage, 0.7), BASE_INK * 1.6, rng);
          else if (r < 0.62) rootArch(d, x, z + 1, 3 + rng() * 2, tint(stone, 0.55), BASE_INK * 1.4);
          else if (r < 0.8) bellGate(d, x, z + 1.5, 3.2, tint('#7C4E44'), BASE_INK * 1.3);
          else ribbonPost(d, x, z + 1.5, 2.4, BASE_INK * 1.2, rng);
        }
        for (let i = 0; i < 2; i++) if (rng() < 0.6) flowers(d, x0 + rng() * layer.chunk, z + 2.5, tint(foliage, 0.8), '#F2EEE4', rng);
        break;
      }
      case 'river': {
        // low mist banks and a few fallen roots in the pond
        if (rng() < 0.7) mistBand(d, x0 + rng() * layer.chunk, 0.2 + rng() * 0.6, -3 - rng() * 4, 6 + rng() * 6, mix(this.pal.sky, foliage, 0.35));
        if (rng() < 0.5) reeds(d, x0 + rng() * layer.chunk, -3 - rng() * 4, tint(foliage, 1.1), BASE_INK, rng, -0.6);
        break;
      }
      case 'clouds': {
        mistBand(d, x0 + rng() * layer.chunk, 8 + rng() * 10, z, 40 + rng() * 30, tint(this.pal.sky, 1.08));
        break;
      }
      case 'fore': {
        if (rng() < 0.5) {
          const x = x0 + rng() * layer.chunk;
          const r = rng();
          if (r < 0.45) fern(d, x, z, shade(foliage, 0.55), BASE_INK * 1.2, rng, -2.2);
          else if (r < 0.75) flowers(d, x, z, shade(foliage, 0.55), '#EDE8DC', rng, -2.2, 1.6);
          else rootArch(d, x, z, 2.2, shade(stone, 0.45), BASE_INK * 1.2, -2.2);
        }
        break;
      }
    }
  }

  /** Crossing Above: enormous pillars, suspended walkways, lanterns, drifting souls. */
  private crossingChunk(d: Drawing, layer: Layer, x0: number, z: number, rng: Rng, tint: (c: string | Color, k?: number) => Color): void {
    const { stone } = this.pal;
    const light = this.pal.light ?? '#F5DDA2';
    switch (layer.kind) {
      case 'far': {
        // the monumental crossing gate and far pillars on the horizon
        if (index(x0, layer.chunk) % 2 === 0) crossingGate(d, x0 + layer.chunk * 0.5, z, 60, tint(stone, 0.9), BASE_INK * 6);
        for (let i = 0; i < 3; i++) spire(d, x0 + rng() * layer.chunk, z + 8, 25 + rng() * 35, 10 + rng() * 8, tint(stone, 0.8), BASE_INK * 5, rng);
        for (let i = 0; i < 2; i++) pillar(d, x0 + rng() * layer.chunk, -40, 40 + rng() * 30, z + 5, 5 + rng() * 3, tint(stone, 0.85), BASE_INK * 5);
        break;
      }
      case 'mid': {
        // distant walkways between pillars
        const y = 2 + rng() * 10;
        const wx = x0 + rng() * layer.chunk * 0.5;
        const w = 20 + rng() * 25;
        pillar(d, wx, -30, y + 18, z, 2.4, tint(stone, 0.8), BASE_INK * 2.5);
        pillar(d, wx + w, -30, y + 14, z, 2.4, tint(stone, 0.8), BASE_INK * 2.5);
        walkway(d, wx, wx + w, y, z + 0.5, tint(stone, 0.95), BASE_INK * 2.5);
        // arched spans carrying the walkway (concept board)
        const n = 2 + Math.floor(rng() * 2);
        const span = w / n, sag = w * 0.04;
        for (let k = 0; k < n; k++) {
          const cx = wx + span * (k + 0.5);
          const t = (cx - wx) / w;
          const deck = y - 0.5 - Math.sin(t * Math.PI) * sag;
          const rr = span / 2;
          arcBand(d, cx, deck - rr * 0.55, z + 0.4, rr, rr * 0.28, 0, Math.PI, tint(stone, 0.88), BASE_INK * 2, 10);
          if (k > 0) d.shape([[wx + span * k - rr * 0.14, -30, z + 0.35], [wx + span * k + rr * 0.14, -30, z + 0.35], [wx + span * k + rr * 0.14, deck - rr * 0.55, z + 0.35], [wx + span * k - rr * 0.14, deck - rr * 0.55, z + 0.35]], tint(stone, 0.84), BASE_INK * 2);
        }
        break;
      }
      case 'near': {
        const n = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < n; i++) {
          const x = x0 + rng() * layer.chunk;
          if (rng() < 0.55) {
            pillar(d, x, -20, 22 + rng() * 6, z, 1.6 + rng() * 0.8, tint(stone, 0.95), BASE_INK * 1.6);
            lantern(d, x + 1.8, 4 + rng() * 3, z + 0.5, light, BASE_INK);
          } else {
            ribbonPost(d, x, z + 1.5, 2.6, BASE_INK * 1.2, rng);
          }
        }
        break;
      }
      case 'river': {
        // drifting souls: small motes of light in the air around the path
        const n = 4 + Math.floor(rng() * 4);
        for (let i = 0; i < n; i++) {
          const x = x0 + rng() * layer.chunk, y = 1 + rng() * 7, sz = -1.5 - rng() * 6;
          const s = 0.08 + rng() * 0.1;
          d.face([[x, y + s * 1.6, sz], [x + s, y, sz], [x, y - s * 1.6, sz], [x - s, y, sz]], rng() < 0.6 ? light : '#CFE9F0');
        }
        break;
      }
      case 'clouds': {
        const n = 1 + Math.floor(rng() * 3);
        for (let i = 0; i < n; i++) cloud(d, x0 + rng() * layer.chunk, -12 + rng() * 50, z, 12 + rng() * 16, tint(this.pal.sky, 1.12), BASE_INK * 4, rng);
        break;
      }
      case 'fore': {
        if (rng() < 0.3) blossomBranch(d, x0 + rng() * layer.chunk, 7.2 + rng() * 1.2, z, rng() < 0.5 ? 1 : -1, '#4A3B42', '#F0C9CF', BASE_INK * 1.2, rng);
        else if (rng() < 0.35) {
          // soul ribbons hanging into frame from above
          const x = x0 + rng() * layer.chunk;
          d.line([[x, 12, z], [x + 0.3, 8.5, z], [x - 0.2, 6.5 + rng(), z]], 0.07);
          d.face([[x - 0.2, 6.6, z + 0.01], [x + 0.3, 6.2, z + 0.01], [x + 0.15, 5.6, z + 0.01], [x - 0.3, 6.0, z + 0.01]], RIBBON_GOLD);
        }
        break;
      }
    }
  }

  dispose(): void {
    // live chunks are children of the root too; one traverse frees sky, ground, shimmer, foreground and chunks
    disposeGroup(this.root);
    this.live.clear();
  }
}

type Rng = () => number;

function index(x0: number, chunk: number): number { return Math.abs(Math.round(x0 / chunk)); }

function pine(d: Drawing, x: number, z: number, h: number, leaf: Color, trunkC: Color, ink: number): void {
  d.shape([[x - 0.25, 0, z], [x + 0.25, 0, z], [x + 0.18, h * 0.35, z], [x - 0.18, h * 0.35, z]], trunkC, ink);
  for (let i = 0; i < 3; i++) {
    const y0 = h * (0.25 + i * 0.22), w = h * (0.32 - i * 0.08);
    d.shape([[x - w, y0, z + 0.01 * i], [x + w, y0, z + 0.01 * i], [x, y0 + h * 0.38, z + 0.01 * i]], shade(leaf, 1 + i * 0.08), ink);
  }
}

/** Massive grove trunk rising out of frame, with a buttress root. */
function trunk(d: Drawing, x: number, z: number, w: number, bark: Color, moss: Color, ink: number, rng: Rng): void {
  d.shape([[x - w, 0, z], [x + w, 0, z], [x + w * 0.7, 30, z], [x - w * 0.7, 30, z]], bark, ink);
  d.shape([[x - w, 0, z + 0.01], [x - w * 2.2, 0, z + 0.01], [x - w * 0.9, 1.5, z + 0.01]], shade(bark, 0.9), ink);
  d.shape([[x + w, 0, z + 0.01], [x + w * 2, 0, z + 0.01], [x + w * 0.85, 1.2, z + 0.01]], shade(bark, 0.9), ink);
  for (let i = 0; i < 3; i++) {
    const y = 2 + rng() * 6;
    d.face([[x - w * 0.8, y, z + 0.02], [x + w * 0.6, y + 0.3, z + 0.02], [x + w * 0.5, y + 0.7, z + 0.02], [x - w * 0.7, y + 0.5, z + 0.02]], moss);
  }
}

function rootArch(d: Drawing, x: number, z: number, w: number, color: Color, ink: number, baseY = 0): void {
  const pts: Vec3[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x - w / 2 + t * w, baseY + Math.sin(t * Math.PI) * w * 0.45, z]);
  }
  const inner = pts.map((p) => [p[0], baseY + (p[1] - baseY) * 0.75, z] as Vec3).reverse();
  d.shape([...pts, ...inner], color, ink);
}

function bellGate(d: Drawing, x: number, z: number, h: number, color: Color, ink: number): void {
  splitArch(d, x, z, h, color, ink, true);
}

function fern(d: Drawing, x: number, z: number, color: C, ink: number, rng: Rng, baseY = 0): void {
  for (let i = 0; i < 5; i++) {
    const a = -1.1 + i * 0.55 + (rng() - 0.5) * 0.2;
    const len = 1.2 + rng() * 0.8;
    const tx = x + Math.sin(a) * len, ty = baseY + Math.cos(a) * len;
    d.face([[x - 0.05, baseY, z], [x + 0.05, baseY, z], [tx, ty, z]], color);
    d.line([[x, baseY, z], [tx, ty, z]], ink * 0.6);
  }
}

function mistBand(d: Drawing, x: number, y: number, z: number, w: number, color: C): void {
  const pts: Vec3[] = [];
  const n = 12;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push([x - w / 2 + t * w, y + Math.sin(t * Math.PI) * w * 0.05, z]);
  }
  for (let i = n; i >= 0; i--) {
    const t = i / n;
    pts.push([x - w / 2 + t * w, y - Math.sin(t * Math.PI) * w * 0.02, z]);
  }
  d.face(pts, color);
}

function pillar(d: Drawing, x: number, y0: number, y1: number, z: number, w: number, color: C, ink: number): void {
  d.shape([[x - w / 2, y0, z], [x + w / 2, y0, z], [x + w / 2, y1, z], [x - w / 2, y1, z]], color, ink);
  d.shape([[x - w * 0.7, y1, z + 0.01], [x + w * 0.7, y1, z + 0.01], [x + w * 0.6, y1 + w * 0.3, z + 0.01], [x - w * 0.6, y1 + w * 0.3, z + 0.01]], shade(color, 0.85), ink);
  d.line([[x - w * 0.15, y0, z + 0.01], [x - w * 0.15, y1, z + 0.01]], ink * 0.5);
}

function walkway(d: Drawing, x0: number, x1: number, y: number, z: number, color: C, ink: number): void {
  const sag = (x1 - x0) * 0.04;
  d.shape([[x0, y, z], [(x0 + x1) / 2, y - sag, z], [x1, y, z], [x1, y - 0.5, z], [(x0 + x1) / 2, y - sag - 0.5, z], [x0, y - 0.5, z]], color, ink);
  d.line([[x0, y + 1.2, z], [(x0 + x1) / 2, y + 1.2 - sag * 1.5, z], [x1, y + 1.2, z]], ink * 0.7);
}

function lantern(d: Drawing, x: number, y: number, z: number, color: string, ink: number): void {
  d.line([[x - 1.6, y + 0.9, z], [x, y + 0.9, z], [x, y + 0.5, z]], ink);
  d.shape([[x - 0.22, y + 0.5, z + 0.01], [x + 0.22, y + 0.5, z + 0.01], [x + 0.18, y - 0.1, z + 0.01], [x - 0.18, y - 0.1, z + 0.01]], color, ink);
}

/** The final gate: a monumental ring split in two, a knot held at its centre, steps up to it. */
function crossingGate(d: Drawing, x: number, z: number, h: number, color: C, ink: number): void {
  const r = h * 0.45, cy = h * 0.62, w = h * 0.075;
  const g = 0.1;
  // plinths and steps
  for (let i = 0; i < 4; i++) {
    const sw = r * (1.3 - i * 0.12), sy = cy - r - i * h * 0.04;
    d.shape([[x - sw, sy - h * 0.04, z + 0.01], [x + sw, sy - h * 0.04, z + 0.01], [x + sw, sy, z + 0.01], [x - sw, sy, z + 0.01]], shade(color, 0.85 - i * 0.03), ink);
  }
  d.shape([[x - r * 1.35, -40, z], [x + r * 1.35, -40, z], [x + r * 1.35, cy - r - h * 0.16, z], [x - r * 1.35, cy - r - h * 0.16, z]], shade(color, 0.8), ink);
  arcBand(d, x, cy, z + 0.02, r, w, Math.PI / 2 + g, Math.PI * 1.5 - g * 0.6, color, ink, 16);
  arcBand(d, x, cy, z + 0.02, r, w, -Math.PI / 2 + g * 0.6, Math.PI / 2 - g, color, ink, 16);
  arcBand(d, x, cy, z + 0.03, r * 0.82, w * 0.25, Math.PI / 2 + g * 2, Math.PI * 1.5 - g * 1.6, shade(color, 1.15), 0, 14);
  arcBand(d, x, cy, z + 0.03, r * 0.82, w * 0.25, -Math.PI / 2 + g * 1.6, Math.PI / 2 - g * 2, shade(color, 1.15), 0, 14);
  knot(d, x, cy, z + 0.04, r * 0.18, '#F5DDA2', ink * 0.6);
}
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
  splitArch(d, x, z, h, color, ink);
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

/**
 * Invented shrine gate (art bible §1): two posts whose arches curve toward
 * each other and stop short, a double-loop knot hanging in the gap, and
 * cloth strips. Replaces the earlier lintel gate.
 */
function splitArch(d: Drawing, x: number, z: number, h: number, color: C, ink: number, bell = false): void {
  const w = h * 0.8;
  const pw = Math.max(0.22, h * 0.075);
  const spring = h * 0.6;
  const r = w / 2;
  d.shape([[x - r - pw / 2, 0, z], [x - r + pw / 2, 0, z], [x - r + pw / 2, spring, z], [x - r - pw / 2, spring, z]], color, ink);
  d.shape([[x + r - pw / 2, 0, z], [x + r + pw / 2, 0, z], [x + r + pw / 2, spring, z], [x + r - pw / 2, spring, z]], color, ink);
  // bases
  d.shape([[x - r - pw, 0, z + 0.01], [x - r + pw, 0, z + 0.01], [x - r + pw * 0.7, pw * 1.2, z + 0.01], [x - r - pw * 0.7, pw * 1.2, z + 0.01]], shade(color, 0.75), ink);
  d.shape([[x + r - pw, 0, z + 0.01], [x + r + pw, 0, z + 0.01], [x + r + pw * 0.7, pw * 1.2, z + 0.01], [x + r - pw * 0.7, pw * 1.2, z + 0.01]], shade(color, 0.75), ink);
  // the two arches, stopping short of each other
  const gap = 0.2;
  arcBand(d, x, spring, z + 0.005, r + pw / 2, pw, Math.PI, Math.PI / 2 + gap, shade(color, 0.92), ink, 9);
  arcBand(d, x, spring, z + 0.005, r + pw / 2, pw, 0, Math.PI / 2 - gap, shade(color, 0.92), ink, 9);
  // the knot hangs in the gap
  const ky = spring + r * 0.62;
  d.line([[x, spring + r + pw * 0.2, z + 0.02], [x, ky + r * 0.12, z + 0.02]], ink * 0.7);
  knot(d, x, ky, z + 0.02, r * 0.16, RIBBON_GOLD, ink * 0.7);
  // cloth strips hanging from the arches
  for (const sx of [-1, 1]) {
    const cx = x + sx * r * 0.62, cy = spring + r * 0.72;
    d.shape([[cx - pw * 0.35, cy, z + 0.015], [cx + pw * 0.35, cy, z + 0.015], [cx + pw * 0.5 + sx * 0.05, cy - h * 0.28, z + 0.015], [cx - pw * 0.2 + sx * 0.05, cy - h * 0.3, z + 0.015]], RIBBON, ink * 0.6);
  }
  if (bell) {
    const by = spring - 0.1;
    d.line([[x, ky - r * 0.25, z + 0.02], [x, by, z + 0.02]], ink * 0.6);
    d.shape([[x - 0.16, by, z + 0.03], [x + 0.16, by, z + 0.03], [x + 0.28, by - 0.45, z + 0.03], [x - 0.28, by - 0.45, z + 0.03]], '#8FA39E', ink);
  }
}

/** Silver pampas grass: tall stems with feathery plumes. */
function pampas(d: Drawing, x: number, z: number, stem: C, plume: C, ink: number, rng: Rng, baseY = 0, scale = 1): void {
  const n = 5 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const bx = x + (rng() - 0.5) * 1.4 * scale;
    const h = (1.6 + rng() * 1.2) * scale;
    const lean = (rng() - 0.35) * 0.7 * scale;
    const tx = bx + lean, ty = baseY + h;
    d.line([[bx, baseY, z], [tx, ty - 0.5 * scale, z]], ink * 0.5);
    // plume: a slim leaf shape bent with the stem
    const px = tx - lean * 0.2, pl = (0.55 + rng() * 0.25) * scale, pw = 0.11 * scale;
    d.face([[tx - lean * 0.25, ty - pl, z + 0.01], [px + pw, ty - pl * 0.45, z + 0.01], [tx + lean * 0.15, ty + 0.05, z + 0.01], [px - pw, ty - pl * 0.5, z + 0.01]], rng() < 0.5 ? plume : shade(plume, 0.92));
  }
  for (let i = 0; i < 4; i++) {
    const a = -0.9 + i * 0.6;
    d.face([[x - 0.05, baseY, z], [x + 0.05, baseY, z], [x + Math.sin(a) * 1.1 * scale, baseY + Math.cos(a) * 0.9 * scale, z]], stem);
  }
}

/** Small white ground flowers on short stems. */
function flowers(d: Drawing, x: number, z: number, stem: C, petal: string, rng: Rng, baseY = 0, scale = 1): void {
  const n = 4 + Math.floor(rng() * 5);
  for (let i = 0; i < n; i++) {
    const fx = x + (rng() - 0.5) * 1.6 * scale, fy = baseY + (0.2 + rng() * 0.35) * scale;
    d.face([[fx - 0.015, baseY, z], [fx + 0.015, baseY, z], [fx, fy, z]], stem);
    const r = (0.07 + rng() * 0.04) * scale;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rng();
      d.face(circlePts(fx + Math.cos(a) * r * 0.8, fy + Math.sin(a) * r * 0.8, r * 0.55, z + 0.01, 6), petal);
    }
    d.face(circlePts(fx, fy, r * 0.35, z + 0.02, 6), '#E9C46A');
  }
}

/** Blossom branch reaching into frame from above (C3 foreground). */
function blossomBranch(d: Drawing, x: number, y: number, z: number, dir: number, bark: string, petal: string, ink: number, rng: Rng): void {
  const pts: Vec3[] = [[x, y + 3, z]];
  let px = x, py = y + 3;
  for (let i = 0; i < 4; i++) {
    px += dir * (0.9 + rng() * 0.6);
    py -= 0.5 + rng() * 0.6;
    pts.push([px, py, z]);
  }
  d.line(pts, ink * 1.6);
  for (let i = 1; i < pts.length; i++) {
    const [bx, by] = pts[i];
    d.line([[bx, by, z], [bx + dir * 0.6, by - 0.7, z]], ink * 0.8);
    for (let k = 0; k < 4; k++) {
      const cx = bx + (rng() - 0.3) * 0.9 * dir, cy = by - rng() * 0.9;
      d.face(circlePts(cx, cy, 0.12 + rng() * 0.08, z + 0.01, 7), k % 3 ? petal : shade(petal, 0.88));
    }
  }
  void bark;
}

/** Tall rock spire rising out of the cloud sea (C3 far layer). */
function spire(d: Drawing, x: number, z: number, h: number, w: number, color: C, ink: number, rng: Rng): void {
  const pts: Vec3[] = [[x - w / 2, -40, z]];
  const steps = 5;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    pts.push([x - w / 2 * (1 - t * 0.75) + (rng() - 0.5) * w * 0.15, -40 + (h + 40) * t, z]);
  }
  pts.push([x + (rng() - 0.5) * w * 0.2, h, z]);
  for (let i = steps - 1; i >= 1; i--) {
    const t = i / steps;
    pts.push([x + w / 2 * (1 - t * 0.75) + (rng() - 0.5) * w * 0.15, -40 + (h + 40) * t, z]);
  }
  pts.push([x + w / 2, -40, z]);
  // fill as quads between left and right edges
  const half = steps;
  for (let i = 0; i < half; i++) {
    const l0 = pts[i], l1 = pts[i + 1], r0 = pts[pts.length - 1 - i], r1 = pts[pts.length - 2 - i];
    d.face([l0, r0, r1, l1], i % 2 ? color : shade(color, 0.95));
  }
  d.line(pts, ink);
  // a pine or two clinging near the top
  d.face([[x - w * 0.12, h - h * 0.08, z + 0.01], [x + w * 0.08, h - h * 0.08, z + 0.01], [x - w * 0.02, h + h * 0.02, z + 0.01]], shade(color, 0.7));
}

/** Pale gold figure inside a ring of light: a soul held in the canopy (C2). */
function trappedSoul(d: Drawing, x: number, y: number, z: number, s: number, ink: number): void {
  arcBand(d, x, y, z, s * 1.1, s * 0.08, 0, Math.PI * 2, '#E9C46A', ink * 0.5, 20);
  d.face(circlePts(x, y, s * 0.95, z - 0.01, 18), '#F3E3B5');
  d.face(circlePts(x, y + s * 0.42, s * 0.16, z, 10), '#FFF6DC');
  d.face([[x - s * 0.12, y + s * 0.24, z], [x + s * 0.12, y + s * 0.24, z], [x + s * 0.3, y - s * 0.55, z], [x - s * 0.3, y - s * 0.55, z]], '#FFF6DC');
  d.line([[x + s * 0.25, y - s * 0.4, z + 0.01], [x + s * 0.7, y - s * 0.9, z + 0.01], [x + s * 0.5, y - s * 1.3, z + 0.01]], ink * 0.6);
}

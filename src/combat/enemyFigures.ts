import { Group, type Color } from 'three';
import { shade } from '../render/color';
import { ghostify } from '../render/ghost';
import { Sculpt, SolidKit, xf, type V3 } from '../render/solid';
import { SPIRIT_COLOR, SPIRIT_INK } from '../world/level';

/**
 * Enemy figures as low-poly ink-and-gouache solids (same kit as the courier).
 * Every figure faces -x in its local frame; the body sits inside a yawed
 * group so the face turns a little toward the camera. The telegraphing limb
 * is returned separately so the actor can swing it on its pivot.
 */

export interface Figure { group: Group; limb: Group }

/** Turn the front (-x) partly toward the camera (+z). */
function yawed(yaw: number, ...parts: Group[]): Group {
  const inner = new Group();
  inner.rotation.y = yaw;
  inner.add(...parts);
  const g = new Group();
  g.add(inner);
  return g;
}

/** A band around a body: a short open shell, so translucent figures show only its near half. */
function band(s: Sculpt, radius: number, y: number, h: number, color: string | Color, m?: { tilt?: number; tiltZ?: number; sz?: number }): void {
  s.lathe([[radius, y - h / 2], [radius * 1.02, y + h / 2]], color, {
    m: xf([0, y, 0], [m?.tilt ?? 0, 0, m?.tiltZ ?? 0], [1, 1, m?.sz ?? 1]).multiply(xf([0, -y, 0])),
    seg: 16, t: 0.012, open: true,
  });
}

const r = (a: number, b: number, i: number): number => {
  // cheap deterministic jitter for hand-made irregularity
  const s = Math.sin(i * 12.9898 + a * 78.233) * 43758.5453;
  return a + (s - Math.floor(s)) * (b - a);
};

/** Reed Warden: a woven reed construct with a wooden mask and a reed scythe. */
export function buildWarden(ink: string): Figure {
  const kit = new SolidKit(ink, 0.03);
  const reed = '#8C8A5A', dark = shade(reed, 0.78), mask = '#C8B08A', bind = '#4B3A5A';
  const s = new Sculpt();
  // legs: reed bundles, the far one first
  for (const [x, z, c] of [[0.22, -0.12, shade(dark, 0.9)], [-0.22, 0.12, dark]] as [number, number, Color][]) {
    s.tube(0.15, 0.11, 0.95, c, { dir: 1, m: xf([x, 0, z], [0, 0, x * 0.15]) });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      s.strand([[x + Math.cos(a) * 0.15, 0.02, z + Math.sin(a) * 0.15], [x + Math.cos(a) * 0.115, 0.95, z + Math.sin(a) * 0.115]], 0.024, shade(reed, 1.08), { t: 0.01 });
    }
    s.ell(0.2, 0.06, 0.16, shade(dark, 0.8), { m: xf([x - 0.04, 0.04, z]) });
  }
  // woven torso, broad at the shoulders
  s.lathe([[0.42, 0.85], [0.55, 1.15], [0.62, 1.6], [0.5, 1.95], [0.3, 2.05]], reed, { m: xf([0, 0, 0], [0, 0, 0], [1, 1, 0.72]), seg: 10 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const ca = Math.cos(a), sa = Math.sin(a) * 0.72;
    s.strand([[ca * 0.46, 0.9, sa * 0.46], [ca * 0.62, 1.45, sa * 0.62], [ca * 0.44, 2.0, sa * 0.44]], 0.02, shade(reed, 1.12), { t: 0.01 });
  }
  // the binding ribbon (corruption)
  s.torus(0.6, 0.6, 0.06, bind, { m: xf([0, 1.42, 0], [Math.PI / 2, 0, 0.12], [1, 0.74, 1]), seg: 14, t: 0.018 });
  s.slab([[0, 0], [0.08, 0], [0.18, -0.5], [0.08, -0.55]], 0.03, bind, { m: xf([0.45, 1.45, 0.25]), t: 0.014 });
  // head and wooden mask
  s.ell(0.27, 0.32, 0.24, shade(reed, 0.85), { m: xf([0, 2.3, 0]) });
  s.slab([[-0.3, 0], [0.3, 0], [0.26, 0.5], [0, 0.66], [-0.26, 0.5]], 0.08, mask, { m: xf([-0.22, 2.02, 0], [0, -Math.PI / 2 + 0.25, 0]) });
  s.box(0.03, 0.07, 0.13, '#302E34', { m: xf([-0.27, 2.34, -0.1], [0, 0.25, 0]), t: 0, flat: true });
  s.box(0.03, 0.07, 0.13, '#302E34', { m: xf([-0.29, 2.34, 0.1], [0, 0.25, 0]), t: 0, flat: true });
  s.box(0.03, 0.025, 0.16, '#7E5E44', { m: xf([-0.29, 2.2, 0], [0, 0.25, 0]), t: 0, flat: true });
  // reed crown
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.15;
    s.strand([[x, 2.48, z], [x * 1.9, r(2.8, 3.0, i), z * 1.9], [x * 2.9, r(2.95, 3.25, i + 9), z * 2.9]], 0.022, shade(reed, i % 2 ? 1.15 : 0.95), { taper: 0.2, t: 0.011 });
  }
  // far arm hanging
  s.strand([[0.4, 1.85, -0.3], [0.55, 1.35, -0.38], [0.5, 0.95, -0.35]], 0.08, dark, { taper: 0.7 });

  const body = s.build(kit);
  const a = new Sculpt()
    .ell(0.16, 0.14, 0.16, reed)
    .strand([[0, 0, 0], [-0.32, -0.38, 0.05], [-0.6, -0.7, 0.08]], 0.075, reed, { taper: 0.75 })
    // the scythe: shaft and a curved reed blade
    .strand([[-0.45, -0.45, 0.1], [-0.78, -0.95, 0.1]], 0.03, '#6E5236')
    .slab([[0, 0], [-0.08, 0.15], [-0.35, 0.6], [-0.42, 0.85], [-0.25, 0.55]], 0.05, shade(reed, 1.25), { m: xf([-0.6, -0.7, 0.1]) })
    .ell(0.07, 0.07, 0.07, bind, { m: xf([-0.6, -0.7, 0.1]), t: 0.012 });
  const limb = new Group();
  limb.add(a.build(kit));
  limb.position.set(-0.5, 1.75, 0.18);
  return { group: yawed(0.55, body, limb), limb };
}

/** Hollow Ox: a heavy temple ox with an empty flank; the head is the telegraph. */
export function buildOx(ink: string): Figure {
  const kit = new SolidKit(ink, 0.03);
  const hide = '#7A6A58', bone = '#D8C9A8', hollow = '#231F29', harness = '#4B3A5A', cloth = '#C9503C';
  const s = new Sculpt();
  const leg = (x: number, z: number, c: Color) => {
    s.tube(0.17, 0.13, 0.8, c, { dir: 1, m: xf([x, 0.02, z]) });
    s.ell(0.15, 0.07, 0.15, shade('#3A3238', 1), { m: xf([x - 0.02, 0.04, z]), t: 0.014 });
  };
  leg(0.85, -0.3, shade(hide, 0.68));
  leg(-0.5, -0.3, shade(hide, 0.68));
  s.ell(1.12, 0.6, 0.58, hide, { m: xf([0.05, 1.25, 0]), seg: 12 });
  s.ell(0.6, 0.42, 0.5, shade(hide, 1.05), { m: xf([-0.45, 1.6, 0]) });
  leg(0.8, 0.3, shade(hide, 0.82));
  leg(-0.55, 0.3, shade(hide, 0.82));
  // the hollow: an empty flank, rimmed in bone
  s.ell(0.42, 0.36, 0.08, hollow, { m: xf([0.25, 1.2, 0.52], [0, 0.2, 0]), t: 0, flat: true });
  s.torus(0.42, 0.36, 0.04, bone, { m: xf([0.25, 1.2, 0.54], [0, 0.2, 0]), seg: 14, t: 0.012 });
  for (let i = 0; i < 3; i++) s.box(0.05, 0.5, 0.04, shade(bone, 0.9), { m: xf([0.08 + i * 0.17, 1.2, 0.56], [0, 0.2, 0]), t: 0.01 });
  // temple harness and a torn red cloth over the back
  s.torus(0.5, 0.62, 0.06, harness, { m: xf([-0.55, 1.3, 0], [0, Math.PI / 2, 0]), seg: 14, t: 0.016 });
  s.slab([[-0.5, 0], [0.5, 0], [0.45, -0.38], [0.1, -0.5], [-0.2, -0.36], [-0.5, -0.42]], 0.04, cloth, { m: xf([0.35, 1.86, 0.3], [-0.5, 0, 0]), t: 0.014 });
  s.ell(0.12, 0.1, 0.12, '#B78A3E', { m: xf([-0.55, 0.78, 0.5]), t: 0.012 });
  // tail
  s.strand([[1.15, 1.45, 0], [1.4, 1.0, 0.05], [1.38, 0.62, 0.05]], 0.05, shade(hide, 0.8), { taper: 0.5 });
  s.ell(0.07, 0.12, 0.07, '#3A3238', { m: xf([1.38, 0.56, 0.05]), t: 0.012 });
  const body = s.build(kit);

  // head on the neck pivot (points toward -x)
  const h = new Sculpt()
    .ell(0.3, 0.26, 0.26, shade(hide, 1.05), { m: xf([-0.15, -0.05, 0]) })
    .ell(0.36, 0.24, 0.24, shade(hide, 1.12), { m: xf([-0.45, -0.18, 0], [0, 0, 0.45]) })
    .ell(0.18, 0.15, 0.2, bone, { m: xf([-0.75, -0.38, 0], [0, 0, 0.45]) })
    .ell(0.03, 0.025, 0.03, '#231F29', { m: xf([-0.86, -0.4, 0.09]), t: 0, flat: true })
    .ell(0.03, 0.025, 0.03, '#231F29', { m: xf([-0.86, -0.4, -0.09]), t: 0, flat: true })
    // glowing eyes
    .ell(0.06, 0.045, 0.03, '#E9D27A', { m: xf([-0.42, 0.02, 0.22], [0, 0.3, 0]), t: 0.01, flat: true })
    .ell(0.06, 0.045, 0.03, '#E9D27A', { m: xf([-0.42, 0.02, -0.22], [0, -0.3, 0]), t: 0.01, flat: true })
    // horns: out, up and forward
    .strand([[-0.2, 0.12, 0.18], [-0.15, 0.4, 0.42], [-0.35, 0.72, 0.5], [-0.6, 0.82, 0.45]], 0.075, bone, { taper: 0.25 })
    .strand([[-0.2, 0.12, -0.18], [-0.15, 0.4, -0.42], [-0.35, 0.72, -0.5], [-0.6, 0.82, -0.45]], 0.075, bone, { taper: 0.25 })
    // ears
    .slab([[0, 0], [0.18, 0.05], [0.16, -0.06]], 0.04, shade(hide, 0.9), { m: xf([-0.05, 0.08, 0.26], [0, 0, 0.3]) });
  const limb = new Group();
  limb.add(h.build(kit));
  limb.position.set(-1.0, 1.5, 0);
  return { group: yawed(0.35, body, limb), limb };
}

/** Bell Sentinel: a floating shrine bell with one lantern eye; the clapper swings. */
export function buildSentinel(): Figure {
  const kit = new SolidKit(SPIRIT_INK, 0.03, true);
  const bronze = '#8FA39E', wood = '#5E4E44', rope = '#B65D4C';
  const s = new Sculpt();
  // trailing prayer ribbons behind the bell
  s.slab([[0, 0], [0.09, 0], [0.02, -0.5], [0.12, -1.0], [0.03, -1.02], [-0.07, -0.5]], 0.02, '#E8DCC4', { m: xf([-0.72, 2.3, -0.2], [0, 0, -0.12]), t: 0.012 });
  s.slab([[0, 0], [0.09, 0], [0.16, -0.45], [0.06, -0.9], [-0.03, -0.88], [0.07, -0.45]], 0.02, rope, { m: xf([0.68, 2.3, -0.2], [0, 0, 0.1]), t: 0.012 });
  // yoke and rope
  s.box(1.5, 0.16, 0.26, wood, { m: xf([0, 2.36, 0]) });
  s.box(0.18, 0.22, 0.3, shade(wood, 0.8), { m: xf([-0.62, 2.46, 0]) });
  s.box(0.18, 0.22, 0.3, shade(wood, 0.8), { m: xf([0.62, 2.46, 0]) });
  s.strand([[0, 2.3, 0], [0, 2.02, 0]], 0.06, rope);
  // bell body: dome to flared lip
  const prof: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    prof.push([0.3 + Math.pow(t, 1.8) * 0.62, 2.05 - t * 1.6]);
  }
  prof.unshift([0.0, 2.12]);
  s.lathe(prof, bronze, { seg: 14 });
  // lip and bands
  band(s, 0.95, 0.5, 0.1, shade(bronze, 0.8));
  band(s, 0.56, 1.1, 0.06, shade(bronze, 0.72));
  band(s, 0.76, 0.75, 0.06, shade(bronze, 0.72));
  // studs
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    s.ell(0.045, 0.045, 0.045, shade(bronze, 1.2), { m: xf([Math.cos(Math.PI - a) * 0.47, 1.4, Math.sin(Math.PI - a) * 0.47]), t: 0.01 });
  }
  // one lantern eye on the front
  s.ell(0.2, 0.17, 0.08, '#F1C76A', { m: xf([-0.42, 1.45, 0.28], [0, -0.6, 0]), t: 0.016 });
  s.ell(0.07, 0.11, 0.05, '#253238', { m: xf([-0.47, 1.45, 0.31], [0, -0.6, 0]), t: 0, flat: true });
  const body = s.build(kit);

  const c = new Sculpt()
    .strand([[0, 0, 0], [0, -0.7, 0]], 0.05, wood)
    .ell(0.17, 0.2, 0.17, shade(bronze, 0.6), { m: xf([0, -0.85, 0]) });
  const limb = new Group();
  limb.add(c.build(kit));
  limb.position.set(0, 0.9, 0);
  const g = yawed(0.4, limb, body);
  ghostify(g, 0.92, 5);
  return { group: g, limb };
}

/** Keeper of the Crossing: a tall robed guardian with a lantern pole. */
export function buildKeeper(): Figure {
  const kit = new SolidKit('#383046', 0.035, true);
  const robe = '#6B6684', pale = '#E6DCCB', bandC = '#4B3A5A', gate = '#8E5A48';
  const s = new Sculpt();
  // soul ribbons trailing behind
  s.slab([[0, 0], [0.12, 0], [0.55, -0.6], [0.45, -1.1], [0.32, -1.05], [0.38, -0.62]], 0.025, '#C7EEF5', { m: xf([0.55, 1.7, -0.35]), t: 0.012 });
  s.slab([[0, 0], [0.12, 0], [0.6, -0.4], [0.7, -0.85], [0.56, -0.86], [0.48, -0.45]], 0.025, '#C7EEF5', { m: xf([0.7, 0.8, -0.35]), t: 0.012 });
  // robe
  s.lathe([[0.98, 0.0], [0.86, 0.6], [0.68, 1.5], [0.52, 2.3], [0.45, 2.6]], robe, { m: xf([0, 0, 0], [0, 0, 0], [1, 1, 0.75]), seg: 12 });
  for (const [y, rr] of [[0.45, 0.9], [1.2, 0.73]] as [number, number][]) {
    band(s, rr, y, 0.1, bandC, { sz: 0.75 });
  }
  // stole hanging down the front
  s.slab([[-0.08, 0], [0.08, 0], [0.12, -1.6], [-0.12, -1.6]], 0.04, bandC, { m: xf([-0.4, 2.42, 0.3], [0, -0.7, 0.2]), t: 0.014 });
  // far sleeve
  s.strand([[0.35, 2.3, -0.4], [0.5, 1.7, -0.5], [0.45, 1.2, -0.45]], 0.14, shade(robe, 0.8), { taper: 0.8 });
  // hood and mask with an empty face
  s.lathe([[0.58, 2.45], [0.55, 2.85], [0.4, 3.3], [0.0, 3.55]], shade(robe, 0.78), { seg: 12 });
  s.ell(0.3, 0.38, 0.1, '#1F1B26', { m: xf([-0.36, 2.9, 0.14], [0, -1.0, 0]), t: 0, flat: true });
  s.ell(0.2, 0.28, 0.09, pale, { m: xf([-0.41, 2.86, 0.17], [0, -1.0, 0]), t: 0.01 });
  s.box(0.02, 0.035, 0.1, '#1F1B26', { m: xf([-0.47, 2.93, 0.1], [0, -1.0, -0.15]), t: 0, flat: true });
  s.box(0.02, 0.035, 0.1, '#1F1B26', { m: xf([-0.45, 2.93, 0.27], [0, -1.0, 0.15]), t: 0, flat: true });
  s.box(0.02, 0.02, 0.07, '#1F1B26', { m: xf([-0.48, 2.74, 0.19], [0, -1.0, 0]), t: 0, flat: true });
  // crossing-gate crown
  s.box(0.1, 0.42, 0.1, gate, { m: xf([0, 3.38, 0.45]) });
  s.box(0.1, 0.42, 0.1, gate, { m: xf([0, 3.38, -0.45]) });
  s.box(0.24, 0.12, 1.5, gate, { m: xf([0, 3.62, 0], [0.04, 0, 0]) });
  s.box(0.18, 0.08, 1.2, shade(gate, 0.75), { m: xf([0, 3.45, 0]) });
  const body = s.build(kit);

  // lantern pole arm (points toward -x, the courier)
  const a = new Sculpt()
    .ell(0.2, 0.2, 0.2, robe)
    .strand([[0, 0, 0], [-0.35, -0.45, 0.05]], 0.14, robe, { taper: 0.85 })
    .ell(0.09, 0.08, 0.08, pale, { m: xf([-0.42, -0.5, 0.05]) })
    .strand([[-0.1, -0.8, 0.05], [-1.45, 0.45, 0.05]], 0.04, '#6E5236')
    .strand([[-1.4, 0.4, 0.05], [-1.4, 0.12, 0.05]], 0.015, '#383046', { t: 0.008 })
    .box(0.26, 0.36, 0.26, '#F1C76A', { m: xf([-1.4, -0.08, 0.05]) })
    .box(0.32, 0.06, 0.32, '#5E4E44', { m: xf([-1.4, 0.12, 0.05]), t: 0.012 })
    .box(0.32, 0.06, 0.32, '#5E4E44', { m: xf([-1.4, -0.28, 0.05]), t: 0.012 });
  const limb = new Group();
  limb.add(a.build(kit));
  limb.position.set(-0.42, 2.2, 0.2);
  const g = yawed(0.4, body, limb);
  ghostify(g, 0.94, 5);
  return { group: g, limb };
}

/** Ribbon Wisp: a lost soul tangled in violet ribbon. */
export function buildWisp(): Figure {
  const kit = new SolidKit(SPIRIT_INK, 0.03, true);
  const violet = '#6B4E8A';
  const s = new Sculpt()
    .ell(0.45, 0.52, 0.4, SPIRIT_COLOR, { m: xf([0, 0.95, 0]), seg: 12 })
    .ell(0.24, 0.22, 0.2, shade(SPIRIT_COLOR, 1.1), { m: xf([0, 1.5, 0]) })

    .ell(0.06, 0.1, 0.04, '#253238', { m: xf([-0.3, 1.05, 0.22], [0, -0.7, 0]), t: 0, flat: true })
    .ell(0.06, 0.1, 0.04, '#253238', { m: xf([-0.38, 1.05, -0.02], [0, -1.2, 0]), t: 0, flat: true });
  band(s, 0.44, 1.2, 0.08, violet, { tilt: 0.25, tiltZ: -0.15, sz: 0.9 });
  band(s, 0.43, 0.8, 0.07, violet, { tilt: -0.3, tiltZ: 0.2, sz: 0.9 });
  const body = s.build(kit);
  const rb = new Sculpt();
  const ribbons: V3[] = [[-0.25, 0, 0.1], [0.05, -0.1, -0.05], [0.3, 0, 0.12]];
  for (const [x, y, z] of ribbons) {
    rb.strand([[x, y, z], [x * 1.6, y - 0.4, z], [x * 1.2, y - 0.8, z * 1.4], [x * 1.5, y - 1.05, z]], 0.07, violet, { taper: 0.35 });
  }
  const limb = new Group();
  limb.add(rb.build(kit));
  limb.position.set(0, 0.55, 0);
  const g = yawed(0.3, limb, body);
  ghostify(g, 0.85, 5);
  return { group: g, limb };
}

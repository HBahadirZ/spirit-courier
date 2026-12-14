import { Group } from 'three';
import { Drawing } from '../render/drawing';
import { shade } from '../render/color';
import { circlePts } from '../render/shapes';
import { setOpacity } from '../render/ghost';
import { Sculpt, SolidKit, xf } from '../render/solid';

/**
 * Pose parameters in a right-facing local frame (the view is mirrored for
 * left). All angles in radians.
 * - `arm`: staff angle from upright, positive tips the head forward.
 * - `legFront`/`legBack`: near/far thigh swing, positive swings the foot back.
 * - `crouch`: 1 stands; lower values bend the knees.
 * - `offArm`: far arm shoulder swing (positive forward); `twoHand` 0..1
 *   brings that hand onto the staff.
 * - `kneel` 0..1: the projected body's settled kneel.
 * - `head`: nod (positive bows); `hem`: coat trailing angle.
 */
export interface Pose {
  lean: number;
  crouch: number;
  arm: number;
  legFront: number;
  legBack: number;
  bob: number;
  glow: number;
  offArm: number;
  twoHand: number;
  kneel: number;
  head: number;
  hem: number;
  /** 0..1: staff slung across the back for two-handed moves (climb, push). */
  stow: number;
}

export const NEUTRAL: Pose = {
  lean: 0, crouch: 1, arm: 0.05, legFront: 0, legBack: 0, bob: 0, glow: 0,
  offArm: 0.1, twoHand: 0, kneel: 0, head: 0, hem: 0, stow: 0,
};

/** `cloak` is the tunic; `cape` the shoulder cloak; `wrap` the cloth on forearms and ankles. */
export interface RigColors { cloak: string; skin: string; ribbon: string; ink: string; staff: string; glow: string; trousers?: string; hair?: string; boots?: string; trim?: string; cape?: string; wrap?: string; belt?: string; stone?: string }

export interface RigOptions {
  hat?: boolean;
  staff?: boolean;
  /** 'short' under the hat, or 'tied' with a double-loop ribbon (Mara). */
  hair?: 'short' | 'tied';
  /** Doubled contour for spirit figures. */
  double?: boolean;
  /** Longer coat for Mara's dress. */
  longCoat?: boolean;
  /** Short asymmetrical cloak with the shoulder ribbon (the courier; on by default). */
  cape?: boolean;
}

export const COURIER_COLORS: RigColors = {
  cloak: '#5A6D88', skin: '#E2C3A0', ribbon: '#C0614A', ink: '#302E34', staff: '#7A5A3A', glow: '#F1C76A',
  trousers: '#46454E', hair: '#2A2630', boots: '#7A5A42', trim: '#7E90A8', cape: '#3B3F6E', wrap: '#D8CDB6',
  belt: '#2C2A33', stone: '#B4C3B8',
};

// Proportions (≈6.5 heads; crown at about 1.68 after the 1.1 figure scale, collider 1.8)
const HIP_Y = 0.58;
const THIGH = 0.27;
const SHIN = 0.25;
const FOOT_H = 0.06;
const UPPER = 0.25;
const FORE = 0.22;
const SHOULDER_Y = 0.6;
/** Staff: length below and above the grip when hanging at the side. */
const STAFF_DOWN = 0.6;
const STAFF_UP = 0.95;
/** Turned toward the camera so the face and staff read in side view. */
const YAW = -0.34;

/** Shoulder swing and elbow bend that place the staff hand for a given staff angle. */
const ARM_KEYS: [number, number, number][] = [
  // staff angle, shoulder, elbow
  [-1.5, 2.85, 0.85], // overhead heavy windup
  [-0.8, 2.45, 1.3], // light windup over the shoulder
  [0.05, 0.35, 0.75], // planted ahead of the body
  [0.95, 0.6, 1.05], // combat ready
  [1.6, 0.95, 1.55], // guard across the body
  [2.05, 1.35, 0.25], // strike, arm extended
  [2.9, 2.95, 0.1], // reaching up
];

function armFor(arm: number): [number, number] {
  const k = ARM_KEYS;
  if (arm <= k[0][0]) return [k[0][1], k[0][2]];
  for (let i = 0; i < k.length - 1; i++) {
    const [a0, s0, e0] = k[i], [a1, s1, e1] = k[i + 1];
    if (arm <= a1) {
      const t = (arm - a0) / (a1 - a0);
      return [s0 + (s1 - s0) * t, e0 + (e1 - e0) * t];
    }
  }
  const l = k[k.length - 1];
  return [l[1], l[2]];
}

interface Arm { shoulder: Group; elbow: Group; hand: Group }

/** Articulated 3D courier: two-joint legs, coat skirt, two-joint arms, staff in the near hand. */
export class CourierRig {
  readonly root = new Group();
  private readonly kit: SolidKit;
  private yawed = new Group();
  private body = new Group();
  private torso = new Group();
  private head = new Group();
  private hemPivot = new Group();
  private sashTail = new Group();
  private ribbonTip = new Group();
  private capePivot = new Group();
  private hasCape: boolean;
  private thighF = new Group();
  private shinF = new Group();
  private thighB = new Group();
  private shinB = new Group();
  private armF: Arm;
  private armB: Arm;
  private staff = new Group();
  private staffRibbon = new Group();
  private backStaff = new Group();
  private glowDisc: Group;
  readonly pose: Pose = { ...NEUTRAL };
  private hasStaff: boolean;
  private t = 0;

  constructor(c: RigColors = COURIER_COLORS, opts: RigOptions = {}) {
    const C = { ...COURIER_COLORS, ...c };
    this.kit = new SolidKit(C.ink, 0.024, !!opts.double);
    this.hasStaff = opts.staff ?? true;
    this.hasCape = opts.cape ?? !opts.longCoat;
    const wrap = C.wrap!, wrapLine = shade(C.wrap!, 0.78);

    // legs
    for (const [thigh, shin, z, near] of [[this.thighF, this.shinF, 0.08, true], [this.thighB, this.shinB, -0.08, false]] as const) {
      const tr = near ? C.trousers! : shade(C.trousers!, 0.82);
      // loose trousers
      const th = new Sculpt().lathe([[0.082, 0.02], [0.088, -THIGH * 0.45], [0.072, -THIGH - 0.01]], tr);
      thigh.add(th.build(this.kit));
      thigh.position.set(0, 0, z);
      const boot = near ? C.boots! : shade(C.boots!, 0.85);
      const sh = new Sculpt()
        // trousers gathered into ankle wraps, then short worn boots
        .lathe([[0.07, 0.01], [0.074, -SHIN * 0.3], [0.056, -SHIN * 0.56]], tr)
        .tube(0.054, 0.05, SHIN * 0.3, wrap, { m: xf([0, -SHIN * 0.5, 0]) })
        .tube(0.057, 0.057, 0.012, wrapLine, { m: xf([0, -SHIN * 0.6, 0], [0, 0, 0.18]), t: 0.006 })
        .tube(0.055, 0.055, 0.012, wrapLine, { m: xf([0, -SHIN * 0.7, 0], [0, 0, -0.15]), t: 0.006 })
        .tube(0.06, 0.062, SHIN * 0.24, boot, { m: xf([0, -SHIN * 0.78, 0]) })
        .tube(0.064, 0.064, 0.018, shade(C.boots!, 0.7), { m: xf([0, -SHIN * 0.78, 0]), t: 0.008 })
        .box(0.19, FOOT_H, 0.1, shade(boot, 0.88), { m: xf([0.045, -SHIN - FOOT_H / 2 + 0.01, 0]) });
      shin.add(sh.build(this.kit));
      shin.position.set(0, -THIGH, 0);
      thigh.add(shin);
    }

    // torso (pivot at the hip)
    const coat = C.cloak;
    const ts = new Sculpt()
      .lathe([[0.17, -0.06], [0.16, 0.2], [0.185, 0.44], [0.175, 0.58], [0.1, 0.66]], coat, { m: xf([0, 0, 0], [0, 0, 0], [0.76, 1, 1]) })
      // dark cloth belt
      .lathe([[0.17, 0.09], [0.165, 0.19]], C.belt!, { m: xf([0, 0, 0], [0, 0, 0], [0.79, 1, 1.03]), t: 0.014 })
      // collar
      .lathe([[0.14, 0.58], [0.1, 0.69]], shade(coat, 0.86), { m: xf([0, 0, 0], [0, 0, 0], [0.85, 1, 1]), t: 0.016 })
      // layered front: the outer tunic wraps across the chest to the belt
      .slab([[0, 0], [0.035, 0], [0.035, -0.46], [0, -0.46]], 0.03, C.trim!, { m: xf([0.128, 0.64, 0.02], [0, 0, -0.32]), t: 0 })
      // belt knot and its short ends
      .ell(0.03, 0.026, 0.02, C.belt!, { m: xf([0.125, 0.14, 0.07]), t: 0.01 })
      .slab([[0, 0], [0.025, 0], [0.03, -0.13], [0.0, -0.12]], 0.012, C.belt!, { m: xf([0.12, 0.13, 0.085], [0, 0, 0.12]), t: 0.008 });
    this.torso.add(ts.build(this.kit));
    this.torso.position.set(0, 0, 0);

    // coat skirt on its own pivot so it trails with motion
    const len = opts.longCoat ? 0.5 : 0.34;
    const skirt = new Sculpt()
      // under layer, a shade darker and a little longer
      .lathe([[0.16, 0], [0.21, -len * 0.55], [0.25, -len]], shade(coat, 0.8), { m: xf([0, 0, 0], [0, 0, 0], [0.88, 1, 1]) })
      // outer layer, cut higher at the front
      .lathe([[0.172, 0.01], [0.22, -len * 0.45], [0.265, -len * 0.78]], coat, { m: xf([0, 0, 0], [0, 0, -0.16], [0.9, 1, 1]) })
      .lathe([[0.266, -len * 0.78 + 0.035], [0.272, -len * 0.78]], C.trim!, { m: xf([0, 0, 0], [0, 0, -0.16], [0.9, 1, 1]), t: 0.01 });
    this.hemPivot.add(skirt.build(this.kit));
    this.hemPivot.position.set(0, 0.04, 0);
    this.torso.add(this.hemPivot);

    if (this.hasCape) {
      // short asymmetrical cloak: a mantle hanging lower over the far shoulder,
      // and a back panel on its own pivot that trails with motion
      const cape = C.cape!;
      const mantle = new Sculpt()
        .lathe([[0.1, 0.7], [0.2, 0.6], [0.25, 0.46]], cape, { m: xf([-0.02, 0, 0], [-0.34, 0, 0.05], [0.82, 1, 1]), seg: 12 })
        .lathe([[0.252, 0.475], [0.255, 0.455]], shade(cape, 0.72), { m: xf([-0.02, 0, 0], [-0.34, 0, 0.05], [0.82, 1, 1]), seg: 12, t: 0.006 });
      this.torso.add(mantle.build(this.kit));
      // drapes seen in profile, pivoting at the back of the neck: long on the far
      // side (to the hip), short over the near shoulder; that is the asymmetry
      const panel = new Sculpt()
        .slab([[0.2, 0.0], [0.04, 0.04], [-0.08, -0.2], [-0.12, -0.52], [0.06, -0.58], [0.16, -0.24]], 0.02, cape, { m: xf([0, 0, -0.2]) })
        .slab([[0.2, 0.0], [0.04, 0.04], [-0.07, -0.16], [-0.04, -0.3], [0.14, -0.26]], 0.02, shade(cape, 1.12), { m: xf([0, 0, 0.215]) })
        .slab([[0.04, 0.04], [-0.01, 0.04], [-0.1, -0.5], [-0.06, -0.52]], 0.4, shade(cape, 0.85), { m: xf([0, 0, 0]) });
      this.capePivot.add(panel.build(this.kit));
      this.capePivot.position.set(-0.1, 0.66, 0);
      this.torso.add(this.capePivot);
    }
    // faded vermilion ribbon: from the cloak clasp on the courier, from the belt on Mara
    const tail = new Sculpt().slab([[-0.022, 0], [0.022, 0], [0.018, -0.24], [-0.026, -0.23]], 0.014, C.ribbon, { t: 0.01 });
    this.sashTail.add(tail.build(this.kit));
    const tip = new Sculpt().slab([[-0.024, 0], [0.018, 0], [0.0, -0.22], [-0.05, -0.19]], 0.014, C.ribbon, { t: 0.01 });
    this.ribbonTip.add(tip.build(this.kit));
    this.ribbonTip.position.set(0, -0.23, 0);
    this.sashTail.add(this.ribbonTip);
    if (this.hasCape) {
      const clasp = new Sculpt().torus(0.022, 0.022, 0.009, C.ribbon, { m: xf([0.02, 0.6, 0.16]), t: 0.006 });
      this.torso.add(clasp.build(this.kit));
      this.sashTail.position.set(-0.06, 0.6, 0.15);
    } else this.sashTail.position.set(-0.15, 0.14, -0.02);
    this.torso.add(this.sashTail);

    // head
    const hs = new Sculpt()
      .tube(0.05, 0.05, 0.1, C.skin, { dir: 1 })
      .ell(0.1, 0.118, 0.098, C.skin, { m: xf([0.015, 0.15, 0]) })
      // ear, eye, brow, nose
      .ell(0.022, 0.032, 0.014, shade(C.skin, 0.9), { m: xf([-0.005, 0.145, 0.095]), t: 0.01 })
      .ell(0.016, 0.02, 0.01, '#1E1A22', { m: xf([0.085, 0.16, 0.055]), t: 0, flat: true })
      .box(0.05, 0.012, 0.02, C.hair!, { m: xf([0.085, 0.19, 0.05], [0, 0, -0.15]), t: 0, flat: true })
      .ell(0.022, 0.03, 0.018, shade(C.skin, 0.95), { m: xf([0.115, 0.135, 0], [0, 0, 0.35]), t: 0.01 });
    if (opts.hair === 'tied') {
      hs.ell(0.112, 0.11, 0.108, C.hair!, { m: xf([-0.012, 0.185, 0]) })
        .ell(0.05, 0.05, 0.05, C.hair!, { m: xf([-0.11, 0.2, 0]) })
        // double-loop ribbon tied at the back of the hair
        .torus(0.045, 0.03, 0.012, C.ribbon, { m: xf([-0.14, 0.24, 0.02], [0, 0, 0.5]), t: 0.01 })
        .torus(0.045, 0.03, 0.012, C.ribbon, { m: xf([-0.15, 0.16, 0.02], [0, 0, -0.5]), t: 0.01 })
        .slab([[0, 0], [0.025, 0], [0.0, -0.22], [-0.04, -0.2]], 0.012, C.ribbon, { m: xf([-0.15, 0.18, 0.03]), t: 0.01 });
    } else {
      // short tousled hair: a cap, a fringe swept forward and a few loose tufts
      hs.ell(0.108, 0.092, 0.106, C.hair!, { m: xf([-0.022, 0.2, 0]) })
        .ell(0.05, 0.065, 0.075, C.hair!, { m: xf([-0.085, 0.14, 0]) })
        .ell(0.05, 0.03, 0.07, C.hair!, { m: xf([0.07, 0.235, 0.0], [0, 0, -0.5]) });
      const tufts: [number, number, number, number][] = [
        [0.04, 0.29, 0.03, -0.5], [-0.03, 0.3, -0.02, 0.2], [-0.09, 0.27, 0.04, 0.8], [0.0, 0.29, 0.07, -0.1], [-0.12, 0.2, -0.03, 1.3],
      ];
      for (const [x, y, z, r] of tufts) hs.ell(0.022, 0.045, 0.022, C.hair!, { m: xf([x, y, z], [0, 0, r]), t: 0.01 });
      // mouth, so the face can read an expression
      hs.box(0.03, 0.008, 0.012, shade(C.skin, 0.62), { m: xf([0.096, 0.095, 0.05], [0, 0, 0.12]), t: 0, flat: true });
    }
    if (opts.hat ?? false) {
      const hat = shade(coat, 0.78);
      hs.lathe([[0.34, 0.24], [0.34, 0.255], [0.1, 0.27]], hat, { m: xf([0.01, 0, 0], [0, 0, -0.07]), seg: 14 })
        .lathe([[0.25, 0.255], [0.0, 0.5]], hat, { m: xf([0.01, 0, 0], [0, 0, -0.07]), seg: 12 })
        .lathe([[0.215, 0.27], [0.18, 0.31]], shade(hat, 0.6), { m: xf([0.01, 0, 0], [0, 0, -0.07]), seg: 12, t: 0.012 });
    }
    this.head.add(hs.build(this.kit));
    this.head.position.set(0.01, 0.62, 0);
    this.torso.add(this.head);

    // arms
    this.armF = this.makeArm(C, 0.19, true);
    this.armB = this.makeArm(C, -0.19, false);

    // staff in the near hand
    const glowDisc = glow(C.glow);
    this.glowDisc = glowDisc;
    if (this.hasStaff) {
      const st = new Sculpt()
        .tube(0.024, 0.02, STAFF_DOWN + STAFF_UP, C.staff, { dir: 1, m: xf([0, -STAFF_DOWN, 0]), seg: 6 })
        // split fork
        .strand([[0, STAFF_UP - 0.02, 0], [0.06, STAFF_UP + 0.08, 0], [0.05, STAFF_UP + 0.2, 0]], 0.018, C.staff)
        .strand([[0, STAFF_UP - 0.02, 0], [-0.06, STAFF_UP + 0.08, 0], [-0.05, STAFF_UP + 0.2, 0]], 0.018, C.staff)
        // pierced oval stone held in the fork
        .torus(0.04, 0.058, 0.03, C.stone!, { m: xf([0, STAFF_UP + 0.11, 0]), seg: 12, t: 0.014 })
        // cloth bindings: under the fork, and tying the stone to each prong
        .tube(0.034, 0.034, 0.06, C.wrap!, { dir: 1, m: xf([0, STAFF_UP - 0.12, 0]), t: 0.01 })
        .tube(0.036, 0.036, 0.01, shade(C.wrap!, 0.72), { dir: 1, m: xf([0, STAFF_UP - 0.09, 0]), t: 0.005 })
        .ell(0.02, 0.026, 0.02, C.wrap!, { m: xf([0.062, STAFF_UP + 0.11, 0]), t: 0.008 })
        .ell(0.02, 0.026, 0.02, C.wrap!, { m: xf([-0.062, STAFF_UP + 0.11, 0]), t: 0.008 })
        // grip wrap
        .tube(0.028, 0.028, 0.12, shade(C.wrap!, 0.9), { dir: 1, m: xf([0, -0.06, 0]), t: 0.008 });
      this.staff.add(st.build(this.kit));
      const rb = new Sculpt().slab([[0, 0], [0.03, 0], [-0.1, -0.15], [-0.14, -0.11]], 0.012, C.ribbon, { t: 0.01 });
      this.staffRibbon.add(rb.build(this.kit));
      this.staffRibbon.position.set(0, STAFF_UP - 0.08, 0.03);
      this.staff.add(this.staffRibbon);
      glowDisc.position.set(0, STAFF_UP + 0.11, 0.06);
      this.staff.add(glowDisc);
      this.armF.hand.add(this.staff);
      const bs = new Sculpt()
        .tube(0.022, 0.02, STAFF_DOWN + STAFF_UP, C.staff, { dir: 1, m: xf([0, -STAFF_DOWN, 0]), seg: 6 })
        .strand([[0, STAFF_UP - 0.02, 0], [0.06, STAFF_UP + 0.08, 0], [0.05, STAFF_UP + 0.2, 0]], 0.016, C.staff)
        .strand([[0, STAFF_UP - 0.02, 0], [-0.06, STAFF_UP + 0.08, 0], [-0.05, STAFF_UP + 0.2, 0]], 0.016, C.staff)
        .torus(0.04, 0.058, 0.03, C.stone!, { m: xf([0, STAFF_UP + 0.11, 0]), seg: 10, t: 0.014 });
      this.backStaff.add(bs.build(this.kit));
      this.backStaff.position.set(-0.2, 0.32, -0.06);
      this.backStaff.rotation.z = -0.75;
      this.backStaff.visible = false;
      this.torso.add(this.backStaff);
    }

    this.torso.add(this.armB.shoulder, this.armF.shoulder);
    this.body.add(this.thighB, this.thighF, this.torso);
    this.body.position.y = HIP_Y;
    this.yawed.add(this.body);
    this.yawed.rotation.y = YAW;
    this.yawed.scale.setScalar(1.1);
    this.root.add(this.yawed);
    setOpacity(this.glowDisc, 0);
    this.glowDisc.visible = false;
  }

  private makeArm(C: RigColors, z: number, near: boolean): Arm {
    const coat = near ? shade(C.cloak, 1.04) : shade(C.cloak, 0.84);
    const shoulder = new Group();
    const elbow = new Group();
    const hand = new Group();
    shoulder.add(new Sculpt()
      .ell(0.075, 0.07, 0.075, coat, { m: xf([0, -0.02, 0]) })
      .tube(0.064, 0.056, UPPER, coat)
      .build(this.kit));
    // tunic sleeve ends below the elbow; cloth wraps to the wrist
    const wrap = near ? C.wrap! : shade(C.wrap!, 0.86), line = shade(C.wrap!, 0.72);
    elbow.add(new Sculpt()
      .tube(0.06, 0.066, FORE * 0.32, coat)
      .tube(0.05, 0.042, FORE * 0.7, wrap, { m: xf([0, -FORE * 0.3, 0]) })
      .tube(0.05, 0.05, 0.01, line, { m: xf([0, -FORE * 0.5, 0], [0, 0, 0.2]), t: 0.005 })
      .tube(0.047, 0.047, 0.01, line, { m: xf([0, -FORE * 0.72, 0], [0, 0, -0.2]), t: 0.005 })
      .build(this.kit));
    hand.add(new Sculpt().ell(0.045, 0.05, 0.042, C.skin, { m: xf([0, -0.03, 0]) }).build(this.kit));
    hand.position.set(0, -FORE - 0.02, 0);
    elbow.position.set(0, -UPPER, 0);
    elbow.add(hand);
    shoulder.add(elbow);
    shoulder.position.set(0, SHOULDER_Y - 0.06, z);
    return { shoulder, elbow, hand };
  }

  /** Ease the current pose toward `target`; `k` is the per-frame blend (1 = snap). */
  apply(target: Pose, k: number, dt = 1 / 60): void {
    const p = this.pose;
    for (const key of Object.keys(p) as (keyof Pose)[]) p[key] += ((target[key] ?? NEUTRAL[key]) - p[key]) * k;
    this.t += dt;

    // knees: bent by crouch, by the swing, and fully by the kneel
    const squat = Math.max(0, 1 - p.crouch - 0.015) * 5;
    const kn = p.kneel;
    const legF = (p.legFront - squat * 0.55) * (1 - kn) + -1.45 * kn;
    const legB = (p.legBack - squat * 0.55) * (1 - kn) + 0.12 * kn;
    const kneeAuto = (l: number) => 0.12 + Math.max(0, -l) * 0.55 + Math.max(0, l) * 0.35;
    const kneeF = (kneeAuto(p.legFront) + squat * 1.1) * (1 - kn) + 1.5 * kn;
    const kneeB = (kneeAuto(p.legBack) + squat * 1.1) * (1 - kn) + 2.05 * kn;
    this.thighF.rotation.z = -legF;
    this.shinF.rotation.z = -kneeF;
    this.thighB.rotation.z = -legB;
    this.shinB.rotation.z = -kneeB;

    // keep the lower foot on the ground
    const reach = (l: number, kk: number) => THIGH * Math.cos(-l) + SHIN * Math.cos(-l - kk);
    const drop = Math.min(0.4, Math.max(0, THIGH + SHIN - Math.max(reach(legF, kneeF), reach(legB, kneeB))));
    this.body.position.y = HIP_Y - drop + p.bob;

    const lean = p.lean + squat * 0.18 + kn * 0.12;
    this.torso.rotation.z = -lean;
    this.head.rotation.z = -(p.head + kn * 0.35) + lean * 0.35;
    this.hemPivot.rotation.z = -p.hem - Math.max(0, -legF) * 0.25 + lean * 0.3;
    const wind = Math.sin(this.t * 3.1);
    this.sashTail.rotation.z = (this.hasCape ? 0.35 : -0.15) - p.hem * 1.4 + wind * 0.07;
    this.ribbonTip.rotation.z = -0.1 - p.hem * 0.6 + Math.sin(this.t * 3.1 - 0.9) * 0.16;
    this.capePivot.rotation.z = 0.06 - p.hem * 0.9 + lean * 0.5 + Math.sin(this.t * 2.3) * 0.03;

    // arms: the staff angle sets the near arm; the far arm swings or joins it
    const armAngle = p.arm * (1 - kn) + 0.15 * kn;
    const [s, e] = armFor(armAngle);
    this.armF.shoulder.rotation.z = s;
    this.armF.elbow.rotation.z = e;
    const offS = p.offArm + (s - p.offArm) * p.twoHand;
    const offE = (0.25 + Math.max(0, p.offArm) * 0.5) * (1 - p.twoHand) + (e + 0.15) * p.twoHand;
    this.armB.shoulder.rotation.z = offS * (1 - kn) + 0.2 * kn;
    this.armB.elbow.rotation.z = offE * (1 - kn) + 0.6 * kn;

    if (this.hasStaff) {
      this.staff.rotation.z = -armAngle - s - e;
      this.staff.position.y = kn * 0.22;
      this.staff.visible = p.stow < 0.5;
      this.backStaff.visible = p.stow >= 0.5;
      this.staffRibbon.rotation.z = Math.sin(this.t * 4.2) * 0.12 - p.hem * 0.8;
    }

    this.glowDisc.visible = p.glow > 0.02;
    if (this.glowDisc.visible) {
      setOpacity(this.glowDisc, Math.min(1, p.glow));
      this.glowDisc.scale.setScalar(0.6 + p.glow * 0.8);
    }
  }
}

function glow(color: string): Group {
  const d = new Drawing();
  d.face(circlePts(0, 0, 0.22, 0, 14), color);
  const g = d.toMeshes({ ink: color });
  g.traverse((o) => { (o as { renderOrder: number }).renderOrder = 26; });
  return g;
}

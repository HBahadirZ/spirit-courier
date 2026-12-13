import { Group } from 'three';
import { Drawing, type Vec3 } from '../render/drawing';
import { shade } from '../render/color';
import { circlePts } from '../render/shapes';
import { setOpacity } from '../render/ghost';

/**
 * Pose parameters in a right-facing local frame (the view is mirrored for
 * left). Positive `arm` swings the staff arm forward; positive `lean` tips the
 * torso forward. All angles in radians.
 */
export interface Pose {
  lean: number;
  crouch: number;
  arm: number;
  legFront: number;
  legBack: number;
  bob: number;
  glow: number;
}

export const NEUTRAL: Pose = { lean: 0, crouch: 1, arm: 0.05, legFront: 0, legBack: 0, bob: 0, glow: 0 };

export interface RigColors { cloak: string; skin: string; ribbon: string; ink: string; staff: string; glow: string }

export const COURIER_COLORS: RigColors = {
  cloak: '#5B4E6B', skin: '#E2C3A0', ribbon: '#C9503C', ink: '#302E34', staff: '#302E34', glow: '#F1C76A',
};

const HIP_Y = 0.55;
const W = 0.04;

/** Articulated ink figure: two legs, a torso pivoting at the hip, a staff arm at the shoulder. */
export class CourierRig {
  readonly root = new Group();
  private body = new Group();
  private torso = new Group();
  private arm = new Group();
  private legFront = new Group();
  private legBack = new Group();
  private glowDisc: Group;
  readonly pose: Pose = { ...NEUTRAL };

  constructor(c: RigColors = COURIER_COLORS) {
    this.legBack.add(leg(shade(c.cloak, 0.55), c.ink));
    this.legFront.add(leg(shade(c.cloak, 0.7), c.ink));
    this.legBack.position.set(-0.07, HIP_Y + 0.05, -0.02);
    this.legFront.position.set(0.07, HIP_Y + 0.05, 0.02);

    this.torso.position.set(0, HIP_Y, 0);
    this.torso.add(torso(c));

    this.arm.position.set(0.12, 0.72, 0.08);
    this.arm.add(staffArm(c));
    this.glowDisc = glow(c.glow);
    this.glowDisc.position.set(0, 0.95, 0.12);
    this.arm.add(this.glowDisc);
    this.torso.add(this.arm);

    this.body.add(this.legBack, this.legFront, this.torso);
    this.root.add(this.body);
    setOpacity(this.glowDisc, 0);
  }

  /** Ease the current pose toward `target`; `k` is the per-frame blend (1 = snap). */
  apply(target: Pose, k: number): void {
    const p = this.pose;
    for (const key of Object.keys(p) as (keyof Pose)[]) p[key] += (target[key] - p[key]) * k;
    this.body.scale.y = p.crouch;
    this.body.position.y = p.bob;
    this.torso.rotation.z = -p.lean;
    this.arm.rotation.z = -p.arm;
    this.legFront.rotation.z = -p.legFront;
    this.legBack.rotation.z = -p.legBack;
    this.glowDisc.visible = p.glow > 0.02;
    if (this.glowDisc.visible) {
      setOpacity(this.glowDisc, Math.min(1, p.glow));
      this.glowDisc.scale.setScalar(0.6 + p.glow * 0.8);
    }
  }
}

function leg(color: ReturnType<typeof shade>, ink: string): Group {
  const d = new Drawing();
  d.shape([[-0.07, 0, 0], [0.07, 0, 0], [0.08, -0.58, 0], [-0.06, -0.58, 0]], color, W);
  d.shape([[-0.07, -0.53, 0.01], [0.2, -0.53, 0.01], [0.2, -0.6, 0.01], [-0.07, -0.6, 0.01]], shade(color, 0.7), W * 0.8);
  return d.toMeshes({ ink });
}

function torso(c: RigColors): Group {
  const d = new Drawing();
  // cloak skirt and body (local: hip at y=0)
  d.shape([[-0.34, -0.15, 0.1], [0.34, -0.15, 0.1], [0.22, 0.7, 0.1], [-0.22, 0.7, 0.1]], c.cloak, W);
  d.line([[-0.05, -0.1, 0.11], [-0.02, 0.6, 0.11]], W * 0.5);
  // sash with ribbon tail
  d.face([[-0.27, 0.28, 0.12], [0.27, 0.28, 0.12], [0.26, 0.38, 0.12], [-0.26, 0.38, 0.12]], c.ribbon);
  d.face([[-0.26, 0.32, 0.12], [-0.45, 0.05, 0.12], [-0.38, 0.02, 0.12], [-0.22, 0.28, 0.12]], c.ribbon);
  // collar
  d.shape([[-0.22, 0.7, 0.1], [0.22, 0.7, 0.1], [0.1, 0.9, 0.1], [-0.1, 0.9, 0.1]], shade(c.cloak, 1.25), W);
  // head
  d.shape(circlePts(0.02, 1.1, 0.2, 0.12, 10, 0.22), c.skin, W);
  d.face(circlePts(0.12, 1.12, 0.025, 0.13, 6), c.ink);
  // wide courier hat
  d.shape([[-0.48, 1.25, 0.14], [0.5, 1.25, 0.14], [0.02, 1.6, 0.14]], shade(c.cloak, 0.7), W);
  d.line([[-0.48, 1.25, 0.15], [0.5, 1.25, 0.15]], W * 1.4);
  return d.toMeshes({ ink: c.ink });
}

function staffArm(c: RigColors): Group {
  const d = new Drawing();
  // sleeve and hand hang from the shoulder
  d.shape([[-0.08, 0.02, 0.05], [0.08, 0.02, 0.05], [0.07, -0.38, 0.05], [-0.06, -0.38, 0.05]], shade(c.cloak, 0.85), W);
  d.shape(circlePts(0, -0.42, 0.07, 0.07, 8), c.skin, W * 0.7);
  // staff passes through the hand: 1.0 below, 1.35 above
  const staff: Vec3[] = [[0, -1.42, 0.09], [0, 0.93, 0.09]];
  d.line(staff, 0.07);
  // memorial ribbon tied under the staff head
  d.face([[0, 0.8, 0.1], [0.38, 0.66, 0.1], [0.3, 0.52, 0.1], [0, 0.66, 0.1]], c.ribbon);
  d.shape(circlePts(0, 0.95, 0.07, 0.1, 8), c.glow, W * 0.6);
  return d.toMeshes({ ink: c.ink });
}

function glow(color: string): Group {
  const d = new Drawing();
  d.face(circlePts(0, 0, 0.22, 0, 14), color);
  const g = d.toMeshes({ ink: color });
  g.traverse((o) => { (o as { renderOrder: number }).renderOrder = 26; });
  return g;
}

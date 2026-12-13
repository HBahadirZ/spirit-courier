import type { Level } from './level';
import type { Effects } from '../render/effects';
import type { CameraRig } from '../render/cameraRig';
import type { Hud } from '../ui/hud';
import type { ChapterDef } from '../content/types';

const GOLD = '#F1C76A';
const SPIRIT = '#9FE3EA';
const NUDGE_S = 25;
const DIRECT_S = 50;

interface Zone {
  id: string;
  minX: number;
  maxX: number;
  solved: () => boolean;
  nudge: string;
  direct: string;
  /** Where the answer is: pulsed with every hint. */
  focus: () => { x: number; y: number; color: string };
  idle: number;
  level: 0 | 1 | 2;
  pulseT: number;
}

/**
 * Makes puzzle state legible (GD-10): reveals what an action changed, pulses
 * the objects that matter, and offers a nudge then a direct hint when a player
 * lingers in a puzzle zone without progress.
 */
export class PuzzleFeedback {
  private zones: Zone[];
  private wasOnPlate = false;
  private wasBridge: boolean;
  private gateRevealed = false;

  constructor(private ch: ChapterDef, private level: Level, private fx: Effects, private rig: CameraRig, private hud: Hud) {
    this.wasBridge = level.bridgeActive;
    this.gateRevealed = level.gateSolved;
    this.zones = [
      {
        id: 'PUZ-01', minX: ch.block.track[0] - 1, maxX: ch.gate.x,
        solved: () => level.gateSolved || level.blockOnPlate(),
        nudge: 'The gate listens to the plate. Something here is heavy enough.',
        direct: 'Stand beside the stone block, hold E and walk to push it onto the plate.',
        focus: () => (this.idleZone('PUZ-01')?.level === 2 ? { x: level.blockX, y: 0.5, color: GOLD } : { x: ch.plate.x, y: 0.1, color: GOLD }),
        idle: 0, level: 0, pulseT: 0,
      },
      {
        id: 'PUZ-02', minX: ch.bridge.minX - 6, maxX: ch.bridge.maxX,
        solved: () => level.bridgeActive,
        nudge: 'The bridge is only a memory now. A spirit might wake what holds it.',
        direct: 'Stand still and press Q to project, fly to the glowing anchor over the water, then press E.',
        focus: () => ({ x: ch.anchor.x, y: ch.anchor.y, color: SPIRIT }),
        idle: 0, level: 0, pulseT: 0,
      },
    ];
  }

  private idleZone(id: string): Zone | undefined { return this.zones.find((z) => z.id === id); }

  /** `x` is the courier's body position; `active` is true when the player has control. */
  update(dt: number, x: number, active: boolean): void {
    const { level, ch, fx } = this;

    // block lands on the plate: pulse it, and the first time reveal the gate
    const onPlate = level.blockOnPlate();
    if (onPlate && !this.wasOnPlate) {
      fx.pulse(ch.plate.x, 0.05, GOLD, 1.8, 0.7);
      fx.burst(ch.plate.x, 0.1, '#A89878', 8, 2.5, 0, 0.14);
      if (!this.gateRevealed) {
        this.gateRevealed = true;
        fx.pulse(ch.gate.x, ch.gate.height * 0.5, GOLD, 2.6, 0.9);
        this.rig.showReveal(ch.gate.x + 1, 1.5, 1.8);
      }
    }
    this.wasOnPlate = onPlate;

    // anchor wakes: walk the camera across the new bridge
    const bridge = level.bridgeActive;
    if (bridge && !this.wasBridge) {
      fx.pulse(ch.anchor.x, ch.anchor.y, SPIRIT, 3.2, 1.1);
      fx.burst(ch.anchor.x, ch.anchor.y, SPIRIT, 18, 4, 0, 0.16);
      const mid = (ch.bridge.minX + ch.bridge.maxX) / 2;
      for (let i = 0; i < 5; i++) fx.burst(ch.bridge.minX + (i + 0.5) * ((ch.bridge.maxX - ch.bridge.minX) / 5), 0, GOLD, 3, 1.5, 0, 0.12);
      this.rig.showReveal(mid, 0.5, 2.2);
    }
    this.wasBridge = bridge;

    // inactivity hints
    for (const z of this.zones) {
      if (z.level > 0 && z.solved()) {
        // solved after a hint: clear it so it never lingers
        this.hud.hideTip();
        z.level = 0;
        z.idle = -1e9;
        continue;
      }
      const inZone = x >= z.minX && x <= z.maxX && !z.solved();
      if (!inZone || !active) {
        if (!inZone) z.idle = 0;
        continue;
      }
      // time in the zone without progress; moving around still counts
      z.idle += dt;
      if (z.level < 1 && z.idle >= NUDGE_S) {
        z.level = 1;
        this.hud.showTip(z.nudge, 7);
        const f = z.focus();
        fx.pulse(f.x, f.y, f.color, 1.8, 0.8);
      } else if (z.level < 2 && z.idle >= DIRECT_S) {
        z.level = 2;
        this.hud.showTip(z.direct, 9);
      }
      if (z.level > 0) {
        z.pulseT -= dt;
        if (z.pulseT <= 0) {
          z.pulseT = 2.4;
          const f = z.focus();
          fx.pulse(f.x, f.y, f.color, 1.5, 0.8);
        }
      }
    }
  }
}

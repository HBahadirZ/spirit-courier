import type { Level } from './level';
import type { Effects } from '../render/effects';
import type { CameraRig } from '../render/cameraRig';
import type { Hud } from '../ui/hud';
import type { HintZoneDef, SwitchDef } from '../content/types';

const GOLD = '#F1C76A';
const SPIRIT = '#9FE3EA';
const NUDGE_S = 25;
const DIRECT_S = 50;
const PULSE_EVERY_S = 2.4;

interface ZoneRt { def: HintZoneDef; idle: number; level: 0 | 1 | 2; pulseT: number; cleared: boolean }

/**
 * Makes puzzle state legible (GD-10), driven entirely by chapter data:
 * pressure plates pulse and reveal the gates they open, switches reveal the
 * geometry that answers them, and hint zones offer a nudge then a direct hint
 * when a player lingers without progress.
 */
export class PuzzleFeedback {
  private zones: ZoneRt[];
  private plateDown = new Map<string, boolean>();
  /** Gates already shown once this session. */
  private revealed = new Set<string>();

  constructor(private level: Level, private fx: Effects, private rig: CameraRig, private hud: Hud) {
    const def = level.def;
    this.zones = def.hints.map((h) => ({ def: h, idle: 0, level: 0, pulseT: 0, cleared: level.holds(h.solved) }));
    for (const p of def.plates) this.plateDown.set(p.id, level.plateDown(p.id));
    for (const g of def.gates) if (level.flag(g.flag)) this.revealed.add(g.id);
  }

  /** A spirit switch was activated: pulse it and show what answered. */
  onSwitch(sw: SwitchDef): void {
    const fx = this.fx;
    fx.pulse(sw.x, sw.y, SPIRIT, 3.2, 1.1);
    fx.burst(sw.x, sw.y, SPIRIT, 18, 4, 0, 0.16);
    const targets = this.level.targetsForFlag(sw.flag);
    for (const t of targets) fx.pulse(t.x, t.y, GOLD, 2.4, 0.9);
    for (const br of this.level.def.bridges) {
      if (br.flag !== sw.flag) continue;
      const n = 5, w = (br.maxX - br.minX) / n;
      for (let i = 0; i < n; i++) fx.burst(br.minX + (i + 0.5) * w, br.y ?? 0, GOLD, 3, 1.5, 0, 0.12);
    }
    const r = sw.reveal ?? targets[0];
    if (r) this.rig.showReveal(r.x, r.y, 2.2);
  }

  /** `x` is the courier's body position; `active` is true when the player has control. */
  update(dt: number, x: number, active: boolean): void {
    const { level, fx } = this;

    // plates: pulse on press; the first time a gate opens, show it
    for (const p of level.def.plates) {
      const down = level.plateDown(p.id);
      if (down && !this.plateDown.get(p.id)) {
        fx.pulse(p.x, 0.05, GOLD, 1.8, 0.7);
        fx.burst(p.x, 0.1, '#A89878', 8, 2.5, 0, 0.14);
        for (const g of level.gatesForPlate(p.id)) {
          if (this.revealed.has(g.id) || !level.holds(g.opens)) continue;
          this.revealed.add(g.id);
          fx.pulse(g.x, g.height * 0.5, GOLD, 2.6, 0.9);
          this.rig.showReveal(g.x + 1, 1.5, 1.8);
        }
      }
      this.plateDown.set(p.id, down);
    }

    // inactivity hints
    for (const z of this.zones) {
      if (z.cleared) continue;
      if (level.holds(z.def.solved)) {
        // solved: clear any hint so it never lingers
        if (z.level > 0) this.hud.hideTip();
        z.cleared = true;
        continue;
      }
      const inZone = x >= z.def.minX && x <= z.def.maxX;
      if (!inZone) { z.idle = 0; continue; }
      if (!active) continue;
      z.idle += dt;
      const f = z.def.focus;
      const color = f.spirit ? SPIRIT : GOLD;
      if (z.level < 1 && z.idle >= NUDGE_S) {
        z.level = 1;
        this.hud.showTip(z.def.nudge, 7);
        fx.pulse(f.x, f.y, color, 1.8, 0.8);
      } else if (z.level < 2 && z.idle >= DIRECT_S) {
        z.level = 2;
        this.hud.showTip(z.def.direct, 9);
      }
      if (z.level > 0) {
        z.pulseT -= dt;
        if (z.pulseT <= 0) {
          z.pulseT = PULSE_EVERY_S;
          fx.pulse(f.x, f.y, color, 1.5, 0.8);
        }
      }
    }
  }

  /**
   * Player-requested hint (pause menu). Escalates the zone the courier is in:
   * first the nudge, then the direct hint. Returns false when no puzzle is here.
   */
  requestHint(x: number): boolean {
    const z = this.zones.find((zz) => !zz.cleared && x >= zz.def.minX && x <= zz.def.maxX && !this.level.holds(zz.def.solved));
    if (!z) return false;
    z.level = z.level === 0 ? 1 : 2;
    z.idle = Math.max(z.idle, z.level === 1 ? NUDGE_S : DIRECT_S);
    z.pulseT = 0;
    this.hud.showTip(z.level === 1 ? z.def.nudge : z.def.direct, 9);
    const f = z.def.focus;
    this.fx.pulse(f.x, f.y, f.spirit ? SPIRIT : GOLD, 1.8, 0.8);
    return true;
  }
}

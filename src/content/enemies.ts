import type { EnemyDef } from './types';

// Starting balance from GDD GD-09 (HP/posture) and GD-07 (damage ranges). Not playtested.
export const ENEMIES: Record<string, EnemyDef> = {
  reed_warden: {
    id: 'reed_warden',
    name: 'Reed Warden',
    nature: 'Physical folklore construct',
    maxHp: 42,
    maxPosture: 35,
    multipliers: { physical: 1.25, spiritual: 0.65 },
    postureMultiplier: 1,
    weakness: 'physical',
    weaknessHint: 'Woven reeds bound by grief. Its body breaks under the staff; spirit energy slides off.',
    attacks: {
      sweep: {
        id: 'sweep', name: 'Reed Sweep',
        strikes: [{ atMs: 1100, hp: 12, posture: 10 }],
        recoverMs: 500,
      },
      twin_swing: {
        id: 'twin_swing', name: 'Twin Swing',
        strikes: [{ atMs: 1000, hp: 9, posture: 8 }, { atMs: 1550, hp: 9, posture: 8 }],
        recoverMs: 500,
      },
    },
    pattern: ['sweep', 'sweep', 'twin_swing', 'sweep', 'twin_swing'],
  },
  ribbon_wisp: {
    id: 'ribbon_wisp',
    name: 'Ribbon Wisp',
    nature: 'Corrupted spirit',
    maxHp: 36,
    maxPosture: 30,
    multipliers: { physical: 0.65, spiritual: 1.25 },
    postureMultiplier: 1,
    weakness: 'spiritual',
    weaknessHint: 'A lost soul tangled in ribbon. The staff passes through it; only spirit energy reaches it.',
    floating: true,
    attacks: {
      flicker: {
        id: 'flicker', name: 'Flicker',
        strikes: [{ atMs: 800, hp: 7, posture: 6 }, { atMs: 1200, hp: 7, posture: 6 }],
        recoverMs: 450,
      },
      lash: {
        id: 'lash', name: 'Ribbon Lash',
        strikes: [{ atMs: 800, hp: 6, posture: 5 }, { atMs: 1180, hp: 6, posture: 5 }, { atMs: 1560, hp: 8, posture: 6 }],
        recoverMs: 450,
      },
    },
    pattern: ['flicker', 'lash', 'flicker', 'lash'],
  },
};

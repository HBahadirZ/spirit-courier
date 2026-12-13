import type { EncounterEnemyPlacement, EnemyDef } from './types';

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
  hollow_ox: {
    id: 'hollow_ox',
    name: 'Hollow Ox',
    nature: 'Physical folklore creature',
    maxHp: 115,
    maxPosture: 45,
    multipliers: { physical: 1.25, spiritual: 1.0 },
    postureMultiplier: 1.3,
    weakness: 'physical',
    weaknessHint: 'A temple ox, hollowed and heavy. It is slow to recover — break its stance with the staff and it will stagger.',
    scale: 1.15,
    attacks: {
      stomp: {
        id: 'stomp', name: 'Delayed Stomp',
        strikes: [{ atMs: 1750, hp: 22, posture: 18 }],
        recoverMs: 600,
      },
      horn_swing: {
        id: 'horn_swing', name: 'Heavy Double Swing',
        strikes: [{ atMs: 1100, hp: 15, posture: 12 }, { atMs: 1900, hp: 16, posture: 13 }],
        recoverMs: 600,
      },
    },
    pattern: ['stomp', 'horn_swing', 'stomp', 'stomp', 'horn_swing'],
  },
  bell_sentinel: {
    id: 'bell_sentinel',
    name: 'Bell Sentinel',
    nature: 'Elite corrupted spirit',
    maxHp: 160,
    maxPosture: 55,
    multipliers: { physical: 1.0, spiritual: 1.25 },
    postureMultiplier: 1.25,
    weakness: 'spiritual',
    weaknessHint: 'A shrine bell that will not stop ringing for the dead. Spirit energy quiets it, and a cracked rhythm leaves it reeling.',
    floating: true,
    scale: 1.2,
    attacks: {
      toll: {
        id: 'toll', name: 'Delayed Toll',
        strikes: [{ atMs: 1900, hp: 22, posture: 18 }],
        recoverMs: 550,
      },
      peal: {
        id: 'peal', name: 'Threefold Peal',
        strikes: [{ atMs: 900, hp: 12, posture: 8 }, { atMs: 1300, hp: 12, posture: 8 }, { atMs: 1700, hp: 14, posture: 10 }],
        recoverMs: 550,
      },
      chime: {
        id: 'chime', name: 'Chime',
        strikes: [{ atMs: 950, hp: 16, posture: 11 }],
        recoverMs: 450,
      },
    },
    pattern: ['chime', 'peal', 'toll', 'peal', 'chime', 'toll'],
  },
  keeper: {
    id: 'keeper',
    name: 'Keeper of the Crossing',
    nature: 'Corrupted guardian spirit',
    maxHp: 210,
    maxPosture: 70,
    multipliers: { physical: 0.8, spiritual: 1.25 },
    postureMultiplier: 1.2,
    weakness: 'spiritual',
    weaknessHint: 'The guardian of the crossing, sick with every soul it turned away. Spirit energy reaches it; its stance breaks under pressure.',
    floating: true,
    scale: 1.45,
    attacks: {
      lantern: {
        id: 'lantern', name: 'Lantern Strike',
        strikes: [{ atMs: 1000, hp: 15, posture: 12 }],
        recoverMs: 500,
      },
      gate_fall: {
        id: 'gate_fall', name: 'Falling Gate',
        strikes: [{ atMs: 1850, hp: 20, posture: 18 }],
        recoverMs: 600,
      },
      ferry_pole: {
        id: 'ferry_pole', name: 'Ferry Pole',
        strikes: [{ atMs: 900, hp: 12, posture: 10 }, { atMs: 1350, hp: 12, posture: 10 }],
        recoverMs: 550,
      },
      // phase 2
      crossing_rite: {
        id: 'crossing_rite', name: 'Rite of Crossing',
        strikes: [{ atMs: 850, hp: 12, posture: 10 }, { atMs: 1200, hp: 12, posture: 10 }, { atMs: 1550, hp: 12, posture: 10 }, { atMs: 2250, hp: 18, posture: 15 }],
        recoverMs: 650,
      },
      drowned_bell: {
        id: 'drowned_bell', name: 'Drowned Bell',
        strikes: [{ atMs: 1000, hp: 13, posture: 11 }, { atMs: 1300, hp: 13, posture: 11 }, { atMs: 2000, hp: 19, posture: 16 }],
        recoverMs: 600,
      },
      twin_gates: {
        id: 'twin_gates', name: 'Twin Gates',
        strikes: [{ atMs: 1700, hp: 17, posture: 14 }, { atMs: 2350, hp: 17, posture: 14 }],
        recoverMs: 600,
      },
    },
    pattern: ['lantern', 'gate_fall', 'lantern', 'ferry_pole', 'gate_fall', 'ferry_pole'],
    phases: [
      {
        belowHp: 0.5,
        pattern: ['crossing_rite', 'lantern', 'drowned_bell', 'twin_gates', 'gate_fall', 'crossing_rite', 'drowned_bell'],
        line: 'The Keeper\'s lantern gutters, then burns cold. The crossing groans open behind it.',
      },
    ],
  },
};

/** The enemy as placed in one encounter, with any encounter-specific scaling applied. */
export function enemyFor(place: EncounterEnemyPlacement): EnemyDef {
  const def = ENEMIES[place.enemy];
  if (!place.hpScale || place.hpScale === 1) return def;
  return { ...def, maxHp: Math.round(def.maxHp * place.hpScale) };
}

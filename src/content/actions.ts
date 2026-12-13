import type { PlayerActionDef, PlayerActionId } from './types';

// GDD GD-07 / GD-08 starting values.
export const ACTIONS: Record<PlayerActionId, PlayerActionDef> = {
  light: {
    id: 'light', name: 'Light Strike', damageType: 'physical',
    strikes: [{ atMs: 380, hp: 12, posture: 8 }], durationMs: 800,
    energyCost: 0, cooldownTurns: 0, spirit: false, lunge: true,
    description: 'Reliable staff strike. No cost.',
  },
  heavy: {
    id: 'heavy', name: 'Heavy Strike', damageType: 'physical',
    strikes: [{ atMs: 560, hp: 20, posture: 18 }], durationMs: 1000,
    energyCost: 0, cooldownTurns: 1, spirit: false, lunge: true,
    description: 'Strong posture pressure. Rests one turn after use.',
  },
  guard: {
    id: 'guard', name: 'Guard', damageType: null,
    strikes: [], durationMs: 400,
    energyCost: 0, cooldownTurns: 0, spirit: false, lunge: false,
    description: 'Halve damage from strikes you fail to dodge or parry this enemy phase.',
  },
  spirit_strike: {
    id: 'spirit_strike', name: 'Spirit Strike', damageType: 'spiritual',
    strikes: [{ atMs: 520, hp: 22, posture: 8 }], durationMs: 950,
    energyCost: 2, cooldownTurns: 0, spirit: true, lunge: false,
    description: 'Channel the soul thread through the staff.',
  },
  spirit_barrage: {
    id: 'spirit_barrage', name: 'Spirit Barrage', damageType: 'spiritual',
    strikes: [{ atMs: 400, hp: 11, posture: 3 }, { atMs: 560, hp: 11, posture: 3 }, { atMs: 720, hp: 11, posture: 3 }],
    durationMs: 1100, energyCost: 3, cooldownTurns: 0, spirit: true, lunge: false,
    description: 'Three quick spirit bolts at one target.',
  },
  soul_fracture: {
    id: 'soul_fracture', name: 'Soul Fracture', damageType: 'spiritual',
    strikes: [{ atMs: 600, hp: 12, posture: 35 }], durationMs: 1050,
    energyCost: 3, cooldownTurns: 0, spirit: true, lunge: false,
    description: 'Cracks the target\'s posture.',
  },
  passage_of_souls: {
    id: 'passage_of_souls', name: 'Passage of Souls', damageType: 'spiritual',
    strikes: [{ atMs: 1100, hp: 65, posture: 25 }], durationMs: 1700,
    energyCost: 'all', cooldownTurns: 0, spirit: true, lunge: false,
    description: 'Needs full spirit energy and spends it all.',
  },
};

export const SPIRIT_TECHNIQUES: PlayerActionId[] = ['spirit_strike', 'spirit_barrage', 'soul_fracture', 'passage_of_souls'];

/** Free counter after fully parrying one enemy's attack sequence. */
export const COUNTER = { hp: 18, posture: 12 };

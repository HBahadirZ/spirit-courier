/** Immutable content definitions (GDD GD-17 data contracts). Runtime state lives elsewhere. */

export type DamageType = 'physical' | 'spiritual';

export interface StrikeDef {
  /** Impact time from the start of the attack, in ms. Hit marker for dodge/parry. */
  atMs: number;
  hp: number;
  posture: number;
}

export interface EnemyAttackDef {
  id: string;
  name: string;
  strikes: StrikeDef[];
  /** Time after the last strike before the enemy's turn ends. */
  recoverMs: number;
}

export interface EnemyDef {
  id: string;
  name: string;
  nature: string;
  maxHp: number;
  maxPosture: number;
  /** Damage multipliers by type: 1.25 weakness, 1.0 neutral, 0.65 resistance. */
  multipliers: Record<DamageType, number>;
  postureMultiplier: number;
  attacks: Record<string, EnemyAttackDef>;
  /** Deterministic attack order, cycled. */
  pattern: string[];
  weakness: DamageType;
  weaknessHint: string;
  floating?: boolean;
}

export type PlayerActionId =
  | 'light' | 'heavy' | 'guard'
  | 'spirit_strike' | 'spirit_barrage' | 'soul_fracture' | 'passage_of_souls';

export interface PlayerActionDef {
  id: PlayerActionId;
  name: string;
  damageType: DamageType | null;
  strikes: { atMs: number; hp: number; posture: number }[];
  durationMs: number;
  energyCost: number | 'all';
  /** Player turns the action is unavailable after use (heavy = 1). */
  cooldownTurns: number;
  spirit: boolean;
  lunge: boolean;
  description: string;
}

export interface EncounterEnemyPlacement {
  enemy: string;
  /** Exploration position and patrol bounds. */
  x: number;
  patrol: [number, number];
  /** Combat staging position. */
  stageX: number;
}

export interface EncounterDef {
  id: string;
  inspectX: number;
  triggerX: number;
  playerStageX: number;
  enemies: EncounterEnemyPlacement[];
  arena: [number, number];
  /** Which side the combat camera orbits towards: -1 left, 1 right. */
  cameraSide: -1 | 1;
  /** One-time unlocks granted when the fight begins (tutorial). */
  grantsOnStart?: string[];
  tutorial?: boolean;
}

export interface BoxDef { minX: number; maxX: number; minY: number; maxY: number }

export interface LedgeDef { x: number; y: number; /** Direction the player faces to grab it. */ facing: 1 | -1 }

export interface StoryLine { atX: number; id: string; text: string; seconds?: number }
export interface PromptMarker { atX: number; untilX: number; id: string; text: string }

export interface ChapterDef {
  id: string;
  name: string;
  spawnX: number;
  bounds: [number, number];
  terrain: BoxDef[];
  ledges: LedgeDef[];
  block: { x: number; size: number; track: [number, number] };
  plate: { x: number; width: number };
  gate: { x: number; width: number; height: number };
  bridge: { minX: number; maxX: number; flag: string };
  anchor: { x: number; y: number; flag: string };
  memories: { id: string; x: number; y: number; stageX: number; title: string; text: string }[];
  sanctuaries: { id: string; x: number }[];
  encounters: EncounterDef[];
  exitX: number;
  story: StoryLine[];
  prompts: PromptMarker[];
}

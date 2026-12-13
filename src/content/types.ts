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
  /** Visual scale of the figure (boss/elite read larger). */
  scale?: number;
  /** Boss phases: once HP falls to `belowHp` of max, switch to `pattern` (GD-09). */
  phases?: EnemyPhaseDef[];
}

export interface EnemyPhaseDef {
  belowHp: number;
  pattern: string[];
  /** Short line shown during the transition, outside any defense window. */
  line: string;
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
  /** Encounter-specific toughness (e.g. a later rematch of an early enemy). */
  hpScale?: number;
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
  /** Cinematic introduction held before the fight opens (boss, elite). */
  intro?: { line: string; holdMs: number };
  /** Optional tip shown on the first player turn (posture, targeting...). */
  tip?: string;
  victoryLine?: string;
}

export interface BoxDef { minX: number; maxX: number; minY: number; maxY: number }

export interface LedgeDef { x: number; y: number; /** Direction the player faces to grab it. */ facing: 1 | -1 }

export interface StoryLine { atX: number; id: string; text: string; seconds?: number }

/**
 * World-state test. Every listed part must hold; an array of conditions means
 * any one of them is enough.
 */
export interface Cond { flags?: string[]; plate?: string; resolved?: string[] }
export type Condition = Cond | Cond[];

export interface PromptMarker { atX: number; untilX: number; id: string; text: string; doneWhen?: Condition }

export interface BlockDef { id: string; x: number; size: number; track: [number, number] }
export interface PlateDef { id: string; x: number; width: number; /** The block whose weight it reads. */ block: string }
export interface GateDef {
  id: string;
  x: number;
  width: number;
  height: number;
  /** Persistent flag set once the courier has passed (the gate then stays open). */
  flag: string;
  opens: Condition;
  /** Shrine wall the spirit can pass through (PUZ-03). */
  spiritPass?: boolean;
}
export interface BridgeDef { id: string; minX: number; maxX: number; flag: string; /** Deck height (default 0). */ y?: number }
export interface SwitchDef {
  id: string;
  kind: 'anchor' | 'latch' | 'seal';
  x: number;
  y: number;
  flag: string;
  prompt: string;
  line: string;
  /** Where the camera looks to show what changed. */
  reveal?: { x: number; y: number };
}
export interface MilestoneDef {
  id: string;
  atX: number;
  unlocks: PlayerActionId[];
  maxHp?: number;
  maxEnergy?: number;
  title: string;
  text: string;
}
export interface HintZoneDef {
  id: string;
  minX: number;
  maxX: number;
  solved: Condition;
  nudge: string;
  direct: string;
  focus: { x: number; y: number; spirit?: boolean };
}
export interface MemoryDef { id: string; x: number; y: number; stageX: number; title: string; text: string }

export type ThemeId = 'ribbonbank' | 'grove' | 'crossing';

export interface ChapterDef {
  id: string;
  number: number;
  name: string;
  theme: ThemeId;
  spawnX: number;
  bounds: [number, number];
  terrain: BoxDef[];
  ledges: LedgeDef[];
  blocks: BlockDef[];
  plates: PlateDef[];
  gates: GateDef[];
  bridges: BridgeDef[];
  switches: SwitchDef[];
  memories: MemoryDef[];
  sanctuaries: { id: string; x: number }[];
  milestones: MilestoneDef[];
  hints: HintZoneDef[];
  encounters: EncounterDef[];
  exitX: number;
  /** Line shown on the chapter-end card. */
  exitText: string;
  next?: string;
  /** Authored scenic camera volumes: the exploration shot widens while the courier is inside. */
  scenic?: { fromX: number; toX: number; wide: number }[];
  /** Final chapter only: the reunion and farewell sequence replaces the exit. */
  ending?: { triggerX: number; maraX: number; gateX: number; after: string };
  story: StoryLine[];
  prompts: PromptMarker[];
}

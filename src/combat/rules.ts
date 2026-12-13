/**
 * Pure combat rules (GDD GD-07). No rendering, no timers: everything here is
 * deterministic so it can be unit tested independently of the renderer.
 */
import type { DamageType, EnemyDef, StrikeDef, EnemyPhaseDef } from '../content/types';

export const PLAYER_MAX_POSTURE = 60;

export interface Windows { dodgeMs: number; parryMs: number }
export const DEFAULT_WINDOWS: Windows = { dodgeMs: 180, parryMs: 90 };
export const WIDE_WINDOWS: Windows = { dodgeMs: 250, parryMs: 140 };

export const PARRY_POSTURE_TO_ATTACKER = 10;
export const GUARD_HP_FACTOR = 0.5;

export interface PlayerCombat {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  posture: number;
  staggered: boolean;
  guarding: boolean;
  heavyCooldown: number;
}

export interface EnemyCombat {
  def: EnemyDef;
  hp: number;
  posture: number;
  staggered: boolean;
  patternIndex: number;
  /** 0 = base pattern; n = def.phases[n - 1]. */
  phase: number;
}

export function newEnemyCombat(def: EnemyDef): EnemyCombat {
  return { def, hp: def.maxHp, posture: 0, staggered: false, patternIndex: 0, phase: 0 };
}

export function currentPattern(e: EnemyCombat): string[] {
  return e.phase > 0 && e.def.phases ? e.def.phases[e.phase - 1].pattern : e.def.pattern;
}

/**
 * Advance a living enemy to its next phase when HP has fallen past the
 * threshold. Call between turns only, never inside a defense window.
 */
export function advancePhase(e: EnemyCombat): EnemyPhaseDef | null {
  const phases = e.def.phases;
  if (!phases || e.hp <= 0 || e.phase >= phases.length) return null;
  const next = phases[e.phase];
  if (e.hp > e.def.maxHp * next.belowHp) return null;
  e.phase++;
  e.patternIndex = 0;
  return next;
}

export function isAlive(e: { hp: number }): boolean { return e.hp > 0; }

/** HP and posture actually applied to an enemy for one strike. */
export function hitEnemy(e: EnemyCombat, type: DamageType, hp: number, posture: number): { hp: number; posture: number } {
  const dealt = Math.max(1, Math.round(hp * e.def.multipliers[type]));
  const postureDealt = Math.round(posture * e.def.postureMultiplier);
  e.hp = Math.max(0, e.hp - dealt);
  e.posture = Math.min(e.def.maxPosture, e.posture + postureDealt);
  return { hp: dealt, posture: postureDealt };
}

export type DefenseKind = 'dodge' | 'parry';
export type DefenseOutcome = 'dodge' | 'parry' | 'fail';

/**
 * Resolve one defensive press against a strike's hit marker.
 * `offsetMs` = pressTime − markerTime. First press counts; a press outside
 * its window fails the strike (anti-spam), it does not wait for a second try.
 */
export function judgePress(kind: DefenseKind, offsetMs: number, w: Windows = DEFAULT_WINDOWS): DefenseOutcome {
  const a = Math.abs(offsetMs);
  if (kind === 'parry') return a <= w.parryMs ? 'parry' : 'fail';
  return a <= w.dodgeMs ? 'dodge' : 'fail';
}

export interface StrikeResult { hpLoss: number; postureLoss: number; energyGain: number; attackerPosture: number }

/** Apply an enemy strike to the player given the defense outcome. */
export function strikePlayer(p: PlayerCombat, strike: StrikeDef, outcome: DefenseOutcome): StrikeResult {
  if (outcome === 'dodge') return { hpLoss: 0, postureLoss: 0, energyGain: 0, attackerPosture: 0 };
  if (outcome === 'parry') {
    const gain = p.energy < p.maxEnergy ? 1 : 0;
    p.energy += gain;
    return { hpLoss: 0, postureLoss: 0, energyGain: gain, attackerPosture: PARRY_POSTURE_TO_ATTACKER };
  }
  const hpLoss = p.guarding ? Math.round(strike.hp * GUARD_HP_FACTOR) : strike.hp;
  p.hp = Math.max(0, p.hp - hpLoss);
  p.posture = Math.min(PLAYER_MAX_POSTURE, p.posture + strike.posture);
  return { hpLoss, postureLoss: strike.posture, energyGain: 0, attackerPosture: 0 };
}

/** Evaluated after an attack sequence, never mid-animation. Returns true if newly staggered. */
export function settleStagger(actor: { posture: number; staggered: boolean }, maxPosture: number): boolean {
  if (actor.posture >= maxPosture) {
    actor.posture = 0;
    actor.staggered = true;
    return true;
  }
  return false;
}

/** Every strike of one enemy sequence parried (a single-strike sequence counts). */
export function earnsCounter(outcomes: DefenseOutcome[]): boolean {
  return outcomes.length > 0 && outcomes.every((o) => o === 'parry');
}

export function canAfford(p: PlayerCombat, cost: number | 'all'): boolean {
  if (cost === 'all') return p.energy >= p.maxEnergy;
  return p.energy >= cost;
}

export function spend(p: PlayerCombat, cost: number | 'all'): void {
  p.energy = cost === 'all' ? 0 : p.energy - cost;
}

/** Next attack from the enemy's deterministic pattern. */
export function nextAttack(e: EnemyCombat): string {
  const pattern = currentPattern(e);
  const id = pattern[e.patternIndex % pattern.length];
  e.patternIndex++;
  return id;
}

/** Minimum life and energy a retried encounter starts with. */
export function retryFloor(maxHp: number, maxEnergy: number): { hp: number; energy: number } {
  return { hp: Math.round(maxHp * 0.6), energy: Math.ceil(maxEnergy / 2) };
}

/**
 * Headless combat simulation over the real rules (balance tool, test-only).
 * A seeded "player" picks sensible actions and defends each strike with a
 * skill-dependent chance to parry or dodge. Used to check the resource economy
 * of the whole route before playtesting.
 */
import { ACTIONS, COUNTER, SPIRIT_TECHNIQUES } from '../content/actions';
import type { EnemyDef, PlayerActionDef, PlayerActionId } from '../content/types';
import {
  advancePhase, canAfford, retryFloor, earnsCounter, hitEnemy, newEnemyCombat, nextAttack, settleStagger, spend, strikePlayer,
  PLAYER_MAX_POSTURE, type DefenseOutcome, type EnemyCombat, type PlayerCombat,
} from './rules';
import { seeded } from '../core/rng';

export interface Skill { name: string; parry: number; dodge: number }

export const SKILLS: Skill[] = [
  { name: 'novice', parry: 0.1, dodge: 0.4 },
  { name: 'average', parry: 0.35, dodge: 0.45 },
  { name: 'skilled', parry: 0.7, dodge: 0.25 },
];

export interface FightResult { won: boolean; turns: number; hp: number; energy: number; seconds: number }

/** Rough wall-clock: menu thinking + action + each enemy's attack. */
const THINK_S = 2.5;

function pickAction(p: PlayerCombat, enemies: EnemyCombat[], unlocks: Set<string>): { action: PlayerActionDef; target: EnemyCombat } {
  const alive = enemies.filter((e) => e.hp > 0);
  // focus the enemy that will die soonest
  const target = alive.reduce((a, b) => (b.hp < a.hp ? b : a));
  const weakSpirit = target.def.multipliers.spiritual > target.def.multipliers.physical;
  const known = SPIRIT_TECHNIQUES.filter((id) => unlocks.has(id));
  const affordable = (id: PlayerActionId) => known.includes(id) && canAfford(p, ACTIONS[id].energyCost);
  if (affordable('passage_of_souls') && target.hp > 45) return { action: ACTIONS.passage_of_souls, target };
  if (weakSpirit) {
    if (affordable('soul_fracture') && target.posture + 44 >= target.def.maxPosture && target.hp > 20) return { action: ACTIONS.soul_fracture, target };
    if (affordable('spirit_barrage')) return { action: ACTIONS.spirit_barrage, target };
    if (affordable('spirit_strike')) return { action: ACTIONS.spirit_strike, target };
  }
  if (p.heavyCooldown === 0) return { action: ACTIONS.heavy, target };
  return { action: ACTIONS.light, target };
}

export function simulateFight(defs: EnemyDef[], start: { hp: number; maxHp: number; energy: number; maxEnergy: number },
  unlocks: Set<string>, skill: Skill, seed: number): FightResult {
  const rng = seeded(seed);
  const p: PlayerCombat = { ...start, posture: 0, staggered: false, guarding: false, heavyCooldown: 0 };
  const enemies = defs.map(newEnemyCombat);
  let turns = 0;
  let seconds = 1.1;
  const alive = () => enemies.some((e) => e.hp > 0);
  while (alive() && p.hp > 0 && turns < 60) {
    turns++;
    // player turn
    if (p.heavyCooldown > 0) p.heavyCooldown--;
    if (p.staggered) {
      p.staggered = false;
      seconds += 1;
    } else {
      const { action, target } = pickAction(p, enemies, unlocks);
      spend(p, action.energyCost);
      if (action.cooldownTurns) p.heavyCooldown = action.cooldownTurns + 1;
      for (const s of action.strikes) if (target.hp > 0 && action.damageType) hitEnemy(target, action.damageType, s.hp, s.posture);
      seconds += THINK_S + action.durationMs / 1000;
      for (const e of enemies) if (e.hp > 0) settleStagger(e, e.def.maxPosture);
    }
    if (!alive()) break;
    // phase changes between turns
    for (const e of enemies) if (advancePhase(e)) seconds += 2;
    // enemy phase, sequential
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      if (e.staggered) { e.staggered = false; seconds += 0.9; continue; }
      const atk = e.def.attacks[nextAttack(e)];
      const outcomes: DefenseOutcome[] = [];
      for (const s of atk.strikes) {
        const r = rng();
        const o: DefenseOutcome = r < skill.parry ? 'parry' : r < skill.parry + skill.dodge ? 'dodge' : 'fail';
        outcomes.push(o);
        const res = strikePlayer(p, s, o);
        if (o === 'parry') e.posture = Math.min(e.def.maxPosture, e.posture + res.attackerPosture);
        if (p.hp <= 0) break;
      }
      seconds += atk.strikes[atk.strikes.length - 1].atMs / 1000 + atk.recoverMs / 1000;
      if (p.hp <= 0) break;
      if (earnsCounter(outcomes)) { hitEnemy(e, 'physical', COUNTER.hp, COUNTER.posture); seconds += 0.7; }
      settleStagger(e, e.def.maxPosture);
      if (!alive()) break;
    }
    settleStagger(p, PLAYER_MAX_POSTURE);
  }
  return { won: !alive() && p.hp > 0, turns, hp: p.hp, energy: p.energy, seconds };
}

/** One step of the route: a fight, a rest, or a milestone. */
export type RouteStep =
  | { kind: 'fight'; id: string; enemies: EnemyDef[] }
  | { kind: 'rest' }
  | { kind: 'milestone'; unlocks: string[]; maxHp?: number; maxEnergy?: number };

export interface RouteReport { id: string; firstTryWin: number; tries: number; hpLeft: number; seconds: number }

/** Play the route `runs` times; a lost fight is retried from its snapshot (as in game). */
export function simulateRoute(steps: RouteStep[], skill: Skill, runs = 200): RouteReport[] {
  const acc = new Map<string, { first: number; tries: number; hp: number; sec: number }>();
  for (let run = 0; run < runs; run++) {
    const st = { hp: 100, maxHp: 100, energy: 6, maxEnergy: 6 };
    const unlocks = new Set<string>();
    let seed = 1000 + run * 7919;
    for (const step of steps) {
      if (step.kind === 'rest') { st.hp = st.maxHp; st.energy = st.maxEnergy; continue; }
      if (step.kind === 'milestone') {
        step.unlocks.forEach((u) => unlocks.add(u));
        if (step.maxHp) { st.maxHp += step.maxHp; st.hp += step.maxHp; }
        if (step.maxEnergy) { st.maxEnergy += step.maxEnergy; st.energy += step.maxEnergy; }
        continue;
      }
      const a = acc.get(step.id) ?? { first: 0, tries: 0, hp: 0, sec: 0 };
      let tries = 0;
      let r: FightResult;
      do {
        tries++;
        const floor = retryFloor(st.maxHp, st.maxEnergy);
        const from = tries === 1 ? st : { ...st, hp: Math.max(st.hp, floor.hp), energy: Math.max(st.energy, floor.energy) };
        r = simulateFight(step.enemies, from, unlocks, skill, seed++);
        a.sec += r.seconds;
      } while (!r.won && tries < 20);
      if (tries === 1) a.first++;
      a.tries += tries;
      a.hp += r.hp;
      st.hp = r.hp;
      st.energy = r.energy;
      acc.set(step.id, a);
    }
  }
  return [...acc.entries()].map(([id, a]) => ({
    id, firstTryWin: a.first / runs, tries: a.tries / runs, hpLeft: a.hp / runs, seconds: a.sec / runs,
  }));
}

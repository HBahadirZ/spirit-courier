import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../content/enemies';
import {
  earnsCounter, hitEnemy, judgePress, newEnemyCombat, settleStagger, strikePlayer,
  canAfford, spend, nextAttack, advancePhase, PLAYER_MAX_POSTURE, type PlayerCombat,
} from './rules';

const player = (o: Partial<PlayerCombat> = {}): PlayerCombat => ({
  hp: 100, maxHp: 100, energy: 3, maxEnergy: 6, posture: 0,
  staggered: false, guarding: false, heavyCooldown: 0, ...o,
});
const strike = { atMs: 1000, hp: 12, posture: 10 };

describe('defense timing', () => {
  it('parry needs ±90 ms, dodge ±180 ms', () => {
    expect(judgePress('parry', 90)).toBe('parry');
    expect(judgePress('parry', -91)).toBe('fail');
    expect(judgePress('dodge', -180)).toBe('dodge');
    expect(judgePress('dodge', 181)).toBe('fail');
  });
  it('wide windows widen both', () => {
    expect(judgePress('parry', 130, { dodgeMs: 250, parryMs: 140 })).toBe('parry');
  });
});

describe('enemy strike on player', () => {
  it('dodge and parry negate damage; parry gives energy up to the cap', () => {
    const p = player({ energy: 5 });
    expect(strikePlayer(p, strike, 'dodge').hpLoss).toBe(0);
    const r = strikePlayer(p, strike, 'parry');
    expect(r.hpLoss).toBe(0);
    expect(p.energy).toBe(6);
    strikePlayer(p, strike, 'parry');
    expect(p.energy).toBe(6);
    expect(p.hp).toBe(100);
    expect(p.posture).toBe(0);
  });
  it('failure takes HP and posture; guard halves HP only', () => {
    const p = player();
    strikePlayer(p, strike, 'fail');
    expect(p.hp).toBe(88);
    expect(p.posture).toBe(10);
    const g = player({ guarding: true });
    strikePlayer(g, strike, 'fail');
    expect(g.hp).toBe(94);
    expect(g.posture).toBe(10);
  });
});

describe('damage, posture and stagger', () => {
  it('applies weakness and resistance multipliers', () => {
    const warden = newEnemyCombat(ENEMIES.reed_warden);
    expect(hitEnemy(warden, 'physical', 12, 8).hp).toBe(15);
    expect(hitEnemy(warden, 'spiritual', 22, 8).hp).toBe(14);
    expect(warden.hp).toBe(42 - 15 - 14);
  });
  it('stagger is settled after the sequence and resets posture', () => {
    const e = newEnemyCombat(ENEMIES.reed_warden);
    hitEnemy(e, 'physical', 20, 18);
    hitEnemy(e, 'physical', 20, 18);
    expect(e.posture).toBe(35);
    expect(e.staggered).toBe(false);
    expect(settleStagger(e, e.def.maxPosture)).toBe(true);
    expect(e.posture).toBe(0);
    const p = player({ posture: PLAYER_MAX_POSTURE });
    expect(settleStagger(p, PLAYER_MAX_POSTURE)).toBe(true);
  });
});

describe('counter, energy and patterns', () => {
  it('counter only when every strike in the sequence was parried', () => {
    expect(earnsCounter(['parry'])).toBe(true);
    expect(earnsCounter(['parry', 'parry'])).toBe(true);
    expect(earnsCounter(['parry', 'dodge'])).toBe(false);
    expect(earnsCounter([])).toBe(false);
  });
  it('ultimate needs and spends full energy', () => {
    const p = player({ energy: 5 });
    expect(canAfford(p, 'all')).toBe(false);
    p.energy = 6;
    expect(canAfford(p, 'all')).toBe(true);
    spend(p, 'all');
    expect(p.energy).toBe(0);
  });
  it('enemy pattern is deterministic and cycles', () => {
    const e = newEnemyCombat(ENEMIES.reed_warden);
    const seq = Array.from({ length: 6 }, () => nextAttack(e));
    expect(seq).toEqual(['sweep', 'sweep', 'twin_swing', 'sweep', 'twin_swing', 'sweep']);
  });
});

describe('boss phases', () => {
  it('switches the Keeper to its phase-2 pattern at 50% HP, once, between turns', () => {
    const e = newEnemyCombat(ENEMIES.keeper);
    expect(nextAttack(e)).toBe('lantern');
    expect(advancePhase(e)).toBeNull();
    e.hp = Math.floor(ENEMIES.keeper.maxHp * 0.5);
    const ph = advancePhase(e);
    expect(ph?.belowHp).toBe(0.5);
    expect(e.phase).toBe(1);
    expect(nextAttack(e)).toBe('crossing_rite');
    expect(advancePhase(e)).toBeNull();
  });

  it('never advances a purified enemy or one without phases', () => {
    const k = newEnemyCombat(ENEMIES.keeper);
    k.hp = 0;
    expect(advancePhase(k)).toBeNull();
    const w = newEnemyCombat(ENEMIES.reed_warden);
    w.hp = 1;
    expect(advancePhase(w)).toBeNull();
  });

  it('every pattern entry names a defined attack', () => {
    for (const def of Object.values(ENEMIES)) {
      const all = [def.pattern, ...(def.phases ?? []).map((p) => p.pattern)].flat();
      for (const id of all) expect(def.attacks[id], `${def.id}.${id}`).toBeDefined();
    }
  });
});

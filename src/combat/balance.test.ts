import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../content/chapters';
import { enemyFor } from '../content/enemies';
import { SKILLS, simulateRoute, type RouteStep } from './sim';

/** Route order from the beat sheet: fights, rests and milestones by X within each chapter. */
function routeSteps(): RouteStep[] {
  const steps: RouteStep[] = [];
  for (const id of ['c1', 'c2', 'c3']) {
    const ch = CHAPTERS[id];
    const events: { x: number; step: RouteStep }[] = [
      ...ch.encounters.map((e) => ({ x: e.triggerX, step: { kind: 'fight', id: e.id, enemies: e.enemies.map((p) => enemyFor(p)) } as RouteStep })),
      ...ch.sanctuaries.map((s) => ({ x: s.x, step: { kind: 'rest' } as RouteStep })),
      ...ch.milestones.map((m) => ({ x: m.atX, step: { kind: 'milestone', unlocks: m.unlocks, maxHp: m.maxHp, maxEnergy: m.maxEnergy } as RouteStep })),
    ];
    if (id === 'c1') events.push({ x: 36, step: { kind: 'milestone', unlocks: ['spirit_strike'] } });
    events.sort((a, b) => a.x - b.x);
    steps.push(...events.map((e) => e.step));
  }
  return steps;
}

describe('route combat economy', () => {
  const reports = Object.fromEntries(SKILLS.map((s) => [s.name, simulateRoute(routeSteps(), s, 300)]));

  it('prints the balance table', () => {
    const rows: string[] = [];
    for (const [skill, rep] of Object.entries(reports)) {
      for (const r of rep) rows.push(`${skill.padEnd(8)} ${r.id}  first-try ${(r.firstTryWin * 100).toFixed(0).padStart(3)}%  tries ${r.tries.toFixed(2)}  hp-left ${r.hpLeft.toFixed(0).padStart(3)}  ~${r.seconds.toFixed(0)}s`);
    }
    console.log('\\n' + rows.join('\\n'));
    expect(rows.length).toBe(18);
  });

  it('lets an average defender clear each fight first try most of the time', () => {
    for (const r of reports.average) expect(r.firstTryWin, r.id).toBeGreaterThanOrEqual(0.6);
  });

  it('keeps every fight winnable for a novice within a few retries', () => {
    for (const r of reports.novice) expect(r.tries, r.id).toBeLessThan(3);
  });

  it('makes the boss a real test for an average defender, not a wall', () => {
    const boss = reports.average.find((r) => r.id === 'enc06')!;
    expect(boss.firstTryWin).toBeGreaterThan(0.6);
    // it should still cost them a real share of their life
    expect(boss.hpLeft).toBeLessThan(105);
  });
});

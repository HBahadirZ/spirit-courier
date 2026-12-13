import { describe, expect, it } from 'vitest';
import { CHAPTERS } from './chapters';
import { ENEMIES } from './enemies';
import { ACTIONS } from './actions';
import { TETHER_RADIUS } from '../player/spirit';
import type { ChapterDef, Condition } from './types';

const INTERACT = 1.4;
const REACH = TETHER_RADIUS + INTERACT;
const MARGIN = 0.3;
const HALF_W = 0.29;

/** Every spot a body can stand on (feet x, y): terrain tops and block tops anywhere on their tracks. */
function standingSpots(ch: ChapterDef): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  const blocked = (x: number, y: number) =>
    ch.terrain.some((t) => x + HALF_W > t.minX && x - HALF_W < t.maxX && y + 0.05 < t.maxY && y + 1.8 > t.minY && !(Math.abs(t.maxY - y) < 1e-6));
  const tops = [
    ...ch.terrain.map((t) => ({ minX: t.minX, maxX: t.maxX, y: t.maxY })),
    ...ch.blocks.map((b) => ({ minX: b.track[0] - b.size / 2, maxX: b.track[1] + b.size / 2, y: b.size })),
  ];
  for (const t of tops) {
    if (t.y > 12) continue; // boundary walls
    for (let x = t.minX - HALF_W; x <= t.maxX + HALF_W; x += 0.05) {
      if (!blocked(x, t.y)) out.push({ x, y: t.y });
    }
  }
  return out;
}

const reach = (s: { x: number; y: number }, p: { x: number; y: number }) => Math.hypot(p.x - s.x, p.y - s.y);

function flagsIn(c: Condition | undefined): string[] {
  if (!c) return [];
  return (Array.isArray(c) ? c : [c]).flatMap((x) => x.flags ?? []);
}

describe('chapter content', () => {
  it('chains c1 → c2 → c3 and references only known enemies and actions', () => {
    expect(CHAPTERS.c1.next).toBe('c2');
    expect(CHAPTERS.c2.next).toBe('c3');
    expect(CHAPTERS.c3.next).toBeUndefined();
    for (const ch of Object.values(CHAPTERS)) {
      for (const e of ch.encounters) for (const p of e.enemies) expect(ENEMIES[p.enemy], p.enemy).toBeDefined();
      for (const m of ch.milestones) for (const u of m.unlocks) expect(ACTIONS[u], u).toBeDefined();
    }
  });

  it('uses the exact GDD roster across six encounters', () => {
    const roster = Object.values(CHAPTERS).flatMap((c) => c.encounters.map((e) => e.enemies.map((p) => p.enemy).join('+')));
    expect(roster).toEqual(['reed_warden', 'ribbon_wisp', 'hollow_ox', 'reed_warden+ribbon_wisp', 'bell_sentinel', 'keeper']);
  });

  it('gives every gate and hint condition a flag something can set', () => {
    for (const ch of Object.values(CHAPTERS)) {
      const settable = new Set([...ch.switches.map((s) => s.flag), ...ch.gates.map((g) => g.flag), ...ch.bridges.map((b) => b.flag)]);
      for (const g of ch.gates) for (const f of flagsIn(g.opens)) expect(settable.has(f), `${ch.id} gate ${g.id}: ${f}`).toBe(true);
      for (const h of ch.hints) for (const f of flagsIn(h.solved)) expect(settable.has(f), `${ch.id} hint ${h.id}: ${f}`).toBe(true);
      for (const b of ch.bridges) expect(ch.switches.some((s) => s.flag === b.flag), `${ch.id} bridge ${b.id}`).toBe(true);
    }
  });

  it('PUZ-04: the root anchor is out of reach except from the climbed ledge', () => {
    const ch = CHAPTERS.c2;
    const sw = ch.switches.find((s) => s.id === 'root_anchor')!;
    const spots = standingSpots(ch).filter((s) => s.x < 57.3);
    const ledge = spots.filter((s) => s.y === 4.5);
    const below = spots.filter((s) => s.y < 4.5);
    expect(ledge.length).toBeGreaterThan(0);
    expect(Math.min(...below.map((s) => reach(s, sw)))).toBeGreaterThan(REACH + MARGIN);
    expect(Math.min(...ledge.map((s) => reach(s, sw)))).toBeLessThan(TETHER_RADIUS - 1);
  });

  it('PUZ-05: no standing spot reaches both seals, and each island reaches its own', () => {
    const ch = CHAPTERS.c3;
    const a = ch.switches.find((s) => s.id === 'sealA')!;
    const b = ch.switches.find((s) => s.id === 'sealB')!;
    const gate = ch.gates[0];
    const spots = standingSpots(ch).filter((s) => s.x < gate.x - 0.4);
    for (const s of spots) {
      const both = reach(s, a) <= REACH + MARGIN && reach(s, b) <= REACH + MARGIN;
      expect(both, `spot ${s.x.toFixed(2)},${s.y}`).toBe(false);
    }
    expect(spots.some((s) => reach(s, a) < TETHER_RADIUS - 1)).toBe(true);
    expect(spots.some((s) => reach(s, b) < TETHER_RADIUS - 1)).toBe(true);
  });

  it('PUZ-02/03: anchors and latches are reachable from their staging ground', () => {
    for (const [cid, id] of [['c1', 'anchor1'], ['c2', 'latch']] as const) {
      const ch = CHAPTERS[cid];
      const sw = ch.switches.find((s) => s.id === id)!;
      expect(Math.min(...standingSpots(ch).map((s) => reach(s, sw)))).toBeLessThan(TETHER_RADIUS - 1);
    }
  });

  it('lets every enemy be inspected from before its trigger', () => {
    for (const ch of Object.values(CHAPTERS)) {
      for (const e of ch.encounters) {
        for (const p of e.enemies) {
          // closest patrol point, spirit centre within inspect range (3) of the enemy body
          const gap = p.patrol[0] - (e.triggerX - 0.1);
          expect(gap, `${e.id} ${p.enemy}`).toBeLessThan(TETHER_RADIUS + 3 - 1);
        }
      }
    }
  });
});

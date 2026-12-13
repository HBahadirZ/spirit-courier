import { describe, expect, it } from 'vitest';
import { Spirit } from './spirit';
import type { Level } from '../world/level';

describe('spirit projection', () => {
  it('never spawns through a wall the body is pressed against', () => {
    // a closed gate at 41.7..42.3, body (half-width 0.3) touching it from the left
    const wall = { id: 'gate:g', minX: 41.7, maxX: 42.3, minY: 0, maxY: 5 };
    const level = { spiritSolids: () => [wall], def: { bounds: [-1, 110] } } as unknown as Level;
    const s = new Spirit();
    s.project(41.4, 0, 1, level);
    expect(s.x + 0.25).toBeLessThanOrEqual(41.7 + 1e-6);
  });
});

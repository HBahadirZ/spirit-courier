import type { ChapterDef } from './types';

/**
 * Chapter 1 — Ribbonbank greybox (Spirit_Courier_Level_Beat_Sheet.md).
 * X is chapter-local, Y=0 ground datum, play plane Z=0. Coordinates are
 * proposals to be tuned against real movement (jump apex ~2.0 units).
 */
export const CHAPTER_1: ChapterDef = {
  id: 'c1',
  number: 1,
  name: 'Ribbonbank',
  theme: 'ribbonbank',
  spawnX: 3,
  bounds: [-1, 101],
  terrain: [
    // 1.01–1.02: opening bank, shallow gap at 11–13
    { minX: -8, maxX: 11, minY: -8, maxY: 0 },
    { minX: 13, maxX: 60, minY: -8, maxY: 0 },
    // marked ledge (needs a grab: top 2.6 is above jump apex)
    { minX: 15.5, maxX: 19, minY: 0, maxY: 2.6 },
    // 1.06: chasm 60–68 (bridge appears when anchor is activated)
    { minX: 68, maxX: 110, minY: -8, maxY: 0 },
    // walls at the chapter ends
    { minX: -10, maxX: -1, minY: -8, maxY: 14 },
    { minX: 101, maxX: 110, minY: -8, maxY: 14 },
  ],
  ledges: [
    { x: 15.5, y: 2.6, facing: 1 },
    { x: 19, y: 2.6, facing: -1 },
  ],
  // PUZ-01 weighted gate
  blocks: [{ id: 'block1', x: 23, size: 1, track: [21, 30] }],
  plates: [{ id: 'plate1', x: 28, width: 1.3, block: 'block1' }],
  gates: [{ id: 'gate1', x: 32, width: 0.6, height: 4.2, flag: 'c1.gate', opens: { plate: 'plate1' } }],
  // PUZ-02 veiled crossing
  bridges: [{ id: 'bridge1', minX: 60, maxX: 68, flag: 'c1.bridge' }],
  switches: [{
    id: 'anchor1', kind: 'anchor', x: 63, y: 2, flag: 'c1.bridge',
    prompt: 'E — Wake the anchor', line: 'The anchor wakes. A bridge of old ribbon settles over the water.',
    reveal: { x: 64, y: 0.5 },
  }],
  memories: [
    {
      id: 'mem01', x: 77, y: 3, stageX: 74, title: 'A ribbon knot',
      text: '"Over, under, through — and pull it tight so it remembers." Mara\'s hands guide yours. The knot she taught you holds every ribbon on this road.',
    },
  ],
  sanctuaries: [{ id: 'san01', x: 51 }],
  milestones: [],
  hints: [
    {
      id: 'PUZ-01', minX: 20, maxX: 32, solved: [{ flags: ['c1.gate'] }, { plate: 'plate1' }],
      nudge: 'The gate listens to the plate. Something here is heavy enough.',
      direct: 'Stand beside the stone block, hold E and walk to push it onto the plate.',
      focus: { x: 28, y: 0.1 },
    },
    {
      id: 'PUZ-02', minX: 54, maxX: 68, solved: { flags: ['c1.bridge'] },
      nudge: 'The bridge is only a memory now. A spirit might wake what holds it.',
      direct: 'Stand still and press Q to project, fly to the glowing anchor over the water, then press E.',
      focus: { x: 63, y: 2, spirit: true },
    },
  ],
  encounters: [
    {
      id: 'enc01', inspectX: 35, triggerX: 37, playerStageX: 38,
      enemies: [{ enemy: 'reed_warden', x: 44, patrol: [41.5, 47], stageX: 43.5 }],
      arena: [36, 48], cameraSide: -1, grantsOnStart: ['spirit_strike'], tutorial: true,
    },
    {
      id: 'enc02', inspectX: 80, triggerX: 82, playerStageX: 83,
      enemies: [{ enemy: 'ribbon_wisp', x: 89, patrol: [86.5, 92], stageX: 88.5 }],
      arena: [81, 93], cameraSide: 1,
    },
  ],
  exitX: 97,
  scenic: [{ fromX: -2, toX: 8, wide: 0.7 }, { fromX: 93, toX: 110, wide: 0.6 }],
  exitText: 'The ribbons climb toward the Veiled Grove.',
  next: 'c2',
  story: [
    { atX: 0, id: 'c1.open1', text: 'A knotted ribbon catches on the staff. Mara\'s knot.', seconds: 4 },
    { atX: 6, id: 'c1.open2', text: 'She came this way. A courier guides lost souls home — first, I find her.', seconds: 5 },
    { atX: 93, id: 'c1.exit', text: 'The ribbons climb toward the grove. She kept going.', seconds: 5 },
  ],
  prompts: [
    { atX: 3, untilX: 11, id: 'move', text: 'A / D to walk · Space to jump' },
    { atX: 13.5, untilX: 16, id: 'ledge', text: 'Jump at the marked ledge to grab it · W or Space to climb · S to let go' },
    { atX: 20, untilX: 27, id: 'push', text: 'Hold E beside the block to push or pull it onto the plate', doneWhen: [{ flags: ['c1.gate'] }, { plate: 'plate1' }] },
    { atX: 33, untilX: 37, id: 'inspect', text: 'Q to project your spirit · fly close to the Warden to read its weakness', doneWhen: [{ flags: ['inspect.enc01'] }, { resolved: ['enc01'] }] },
    { atX: 54, untilX: 59.5, id: 'project', text: 'Q to project · your spirit flies freely but stays tethered to your body', doneWhen: { flags: ['c1.bridge'] } },
    { atX: 78.5, untilX: 82, id: 'inspect2', text: 'Something drifts ahead. Project (Q) and look before you step closer', doneWhen: [{ flags: ['inspect.enc02'] }, { resolved: ['enc02'] }] },
  ],
};

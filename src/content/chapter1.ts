import type { ChapterDef } from './types';

/**
 * Chapter 1 — Ribbonbank greybox (Spirit_Courier_Level_Beat_Sheet.md).
 * X is chapter-local, Y=0 ground datum, play plane Z=0. Coordinates are
 * proposals to be tuned against real movement (jump apex ~2.0 units).
 */
export const CHAPTER_1: ChapterDef = {
  id: 'c1',
  name: 'Ribbonbank',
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
  block: { x: 23, size: 1, track: [21, 30] },
  plate: { x: 28, width: 1.3 },
  gate: { x: 32, width: 0.6, height: 4.2 },
  bridge: { minX: 60, maxX: 68, flag: 'c1.bridge' },
  anchor: { x: 63, y: 2, flag: 'c1.bridge' },
  memories: [
    {
      id: 'mem01', x: 77, y: 3, stageX: 74, title: 'A ribbon knot',
      text: '"Over, under, through — and pull it tight so it remembers." Mara\'s hands guide yours. The knot she taught you holds every ribbon on this road.',
    },
  ],
  sanctuaries: [{ id: 'san01', x: 51 }],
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
  story: [
    { atX: 0, id: 'c1.open1', text: 'A knotted ribbon catches on the staff. Mara\'s knot.', seconds: 4 },
    { atX: 6, id: 'c1.open2', text: 'She came this way. A courier guides lost souls home — first, I find her.', seconds: 5 },
    { atX: 93, id: 'c1.exit', text: 'The ribbons climb toward the grove. She kept going.', seconds: 5 },
  ],
  prompts: [
    { atX: 3, untilX: 11, id: 'move', text: 'A / D to walk · Space to jump' },
    { atX: 13.5, untilX: 16, id: 'ledge', text: 'Jump at the marked ledge to grab it · W or Space to climb · S to let go' },
    { atX: 20, untilX: 27, id: 'push', text: 'Hold E beside the block to push or pull it onto the plate' },
    { atX: 33, untilX: 37, id: 'inspect', text: 'Q to project your spirit · fly close to the Warden to read its weakness' },
    { atX: 54, untilX: 59.5, id: 'project', text: 'Q to project · your spirit flies freely but stays tethered to your body' },
    { atX: 78.5, untilX: 82, id: 'inspect2', text: 'Something drifts ahead. Project (Q) and look before you step closer' },
  ],
};

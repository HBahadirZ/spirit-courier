import type { ChapterDef } from './types';

/**
 * Chapter 2 — Veiled Grove greybox (beat sheet). Combines taught rules:
 * spirit passing a shrine wall (PUZ-03), a block used as a step to reach a
 * projection point within tether range (PUZ-04), multi-enemy and elite fights.
 *
 * PUZ-04 geometry: the staging ledge top (4.5) is above the ground grab reach
 * (hands reach ~4.2 from the ground) but inside reach from the block top
 * (~5.2). The anchor floats over the chasm: out of reach (tether 8 + interact
 * 1.4) from the ground and the block top, within reach from the ledge top.
 * content.test.ts checks this for every standing spot.
 */
export const CHAPTER_2: ChapterDef = {
  id: 'c2',
  number: 2,
  name: 'Veiled Grove',
  theme: 'grove',
  spawnX: 1,
  bounds: [-1, 151],
  terrain: [
    { minX: -8, maxX: 57, minY: -8, maxY: 0 },
    // PUZ-04 raised staging ledge
    { minX: 54.5, maxX: 57, minY: -8, maxY: 4.5 },
    // chasm 57–68, then the high root shelf
    { minX: 68, maxX: 78, minY: -8, maxY: 4.5 },
    { minX: 78, maxX: 160, minY: -8, maxY: 0 },
    { minX: -10, maxX: -1, minY: -8, maxY: 16 },
    { minX: 151, maxX: 160, minY: -8, maxY: 16 },
  ],
  ledges: [{ x: 54.5, y: 4.5, facing: 1 }],
  blocks: [{ id: 'block2', x: 48, size: 1.2, track: [46, 53] }],
  plates: [],
  gates: [
    // PUZ-03 sealed shrine: the spirit passes the wall, the body waits
    { id: 'shrine', x: 18, width: 0.7, height: 5, flag: 'c2.shrine', opens: { flags: ['c2.latch'] }, spiritPass: true },
  ],
  bridges: [{ id: 'span', minX: 57, maxX: 68, y: 4.5, flag: 'c2.span' }],
  switches: [
    {
      id: 'latch', kind: 'latch', x: 20, y: 2, flag: 'c2.latch',
      prompt: 'E — Lift the shrine latch', line: 'The latch lifts. Beyond the wall, the shrine door grinds open.',
      reveal: { x: 18, y: 2 },
    },
    {
      id: 'root_anchor', kind: 'anchor', x: 63, y: 7, flag: 'c2.span',
      prompt: 'E — Wake the root anchor', line: 'Roots loosen their hold. Old ribbon knits a path across the chasm.',
      reveal: { x: 62.5, y: 4.5 },
    },
  ],
  memories: [
    {
      id: 'mem02', x: 75, y: 7.5, stageX: 72, title: 'A ribbon left on a branch',
      text: 'Mara\'s knot, tied high where only a careful hand could reach. Beneath it, scratched into the bark: "Reached the crossing. Gate shut. Waiting."',
    },
  ],
  sanctuaries: [{ id: 'san02', x: 4 }, { id: 'san03', x: 89 }],
  milestones: [
    {
      id: 'c2.barrage', atX: 2, unlocks: ['spirit_barrage'], maxHp: 20,
      title: 'The grove entrance',
      text: 'Mara\'s ribbons are thicker here, knotted on every root. Something of her steadies your hands.',
    },
    {
      id: 'c2.fracture', atX: 112, unlocks: ['soul_fracture'],
      title: 'The guardian glyph',
      text: 'A carving of the crossing\'s guardian, its stance split by a single line. You understand how to break a spirit\'s footing.',
    },
  ],
  hints: [
    {
      id: 'PUZ-03', minX: 10, maxX: 18, solved: { flags: ['c2.latch'] },
      nudge: 'The wall is marked with spirit glyphs. Something in you could pass it.',
      direct: 'Stand still and press Q to project, fly through the marked wall to the latch, then press E.',
      focus: { x: 20, y: 2, spirit: true },
    },
    {
      id: 'PUZ-04', minX: 44, maxX: 57, solved: { flags: ['c2.span'] },
      nudge: 'From down here the anchor is out of reach. Higher ground would bring it closer.',
      direct: 'Push the block to the end of its track, climb it, grab the ledge, then project from the top.',
      focus: { x: 53, y: 0.6 },
    },
  ],
  encounters: [
    {
      id: 'enc03', inspectX: 29, triggerX: 31, playerStageX: 32,
      enemies: [{ enemy: 'hollow_ox', x: 39, patrol: [36, 41.5], stageX: 39 }],
      arena: [30, 44], cameraSide: -1,
      tip: 'The Ox winds up slowly — wait for the ring. Heavy Strikes break its stance; a staggered foe loses its next turn.',
    },
    {
      id: 'enc04', inspectX: 93, triggerX: 95, playerStageX: 96,
      enemies: [
        { enemy: 'reed_warden', x: 101, patrol: [99, 103.5], stageX: 101.5, hpScale: 1.6 },
        { enemy: 'ribbon_wisp', x: 106, patrol: [104, 108], stageX: 105.5, hpScale: 1.6 },
      ],
      arena: [94, 110], cameraSide: 1,
      tip: 'Two foes. After choosing an action, pick a target with A/D. They strike one after the other.',
    },
    {
      id: 'enc05', inspectX: 120, triggerX: 122, playerStageX: 123,
      enemies: [{ enemy: 'bell_sentinel', x: 129, patrol: [127, 133], stageX: 130 }],
      arena: [121, 139], cameraSide: -1,
      intro: { line: 'A bell rings for no one. The Sentinel turns toward the sound of your step.', holdMs: 1400 },
      victoryLine: 'The bell falls silent. Past the clearing, the crossing shows through the trees.',
    },
  ],
  exitX: 146,
  scenic: [{ fromX: 77, toX: 86, wide: 0.5 }, { fromX: 139, toX: 155, wide: 0.8 }],
  exitText: 'From the ridge, the crossing rises out of the cloud.',
  next: 'c3',
  story: [
    { atX: 0, id: 'c2.open', text: 'The grove is quiet the way a held breath is quiet.', seconds: 4 },
    { atX: 79, id: 'c2.souls', text: 'Soul ribbons hang from every branch — souls that reached the crossing and found it shut.', seconds: 6 },
    { atX: 140, id: 'c2.ridge', text: 'There. The crossing. Closed.', seconds: 4 },
  ],
  prompts: [
    { atX: 12, untilX: 17.6, id: 'c2.wall', text: 'Spirit marks on the wall · project (Q) — your spirit can pass through it', doneWhen: { flags: ['c2.latch'] } },
    { atX: 27.5, untilX: 31, id: 'c2.inspect3', text: 'Project (Q) to read the Ox before you step closer', doneWhen: [{ flags: ['inspect.enc03'] }, { resolved: ['enc03'] }] },
    { atX: 45, untilX: 54.4, id: 'c2.tether', text: 'The anchor is beyond your tether from here · find higher ground', doneWhen: { flags: ['c2.span'] } },
    { atX: 118, untilX: 122, id: 'c2.inspect5', text: 'Something heavy hangs ahead · project (Q) and look first', doneWhen: [{ flags: ['inspect.enc05'] }, { resolved: ['enc05'] }] },
  ],
};

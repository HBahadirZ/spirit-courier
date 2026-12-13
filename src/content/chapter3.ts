import type { ChapterDef } from './types';

/**
 * Chapter 3 — Crossing Above greybox (beat sheet). Suspended walkways over a
 * sea of cloud. PUZ-05 twin seals: two staging islands split by a gap so no
 * single body position can reach both seals. Effective reach is the 8-unit
 * tether plus the 1.4 interaction radius (~9.4); content.test.ts checks every
 * standing spot keeps a margin.
 *   island A 14–26.5 → seal A (19,4) near; seal B (39,4) ≥ 12.8
 *   island B 29.5–   → seal B (39,4) near; seal A (19,4) ≥ 10.9
 */
export const CHAPTER_3: ChapterDef = {
  id: 'c3',
  number: 3,
  name: 'Crossing Above',
  theme: 'crossing',
  spawnX: 1,
  bounds: [-1, 101],
  terrain: [
    { minX: -8, maxX: 6, minY: -1.4, maxY: 0 },
    { minX: 8, maxX: 10.5, minY: -1.4, maxY: 0 },
    { minX: 10.5, maxX: 14, minY: -1.4, maxY: 2.6 },
    { minX: 14, maxX: 26.5, minY: -1.4, maxY: 0 },
    { minX: 29.5, maxX: 110, minY: -1.4, maxY: 0 },
    { minX: -10, maxX: -1, minY: -20, maxY: 16 },
    { minX: 101, maxX: 110, minY: -20, maxY: 16 },
  ],
  ledges: [{ x: 10.5, y: 2.6, facing: 1 }],
  blocks: [],
  plates: [],
  gates: [
    { id: 'seal_gate', x: 42, width: 0.7, height: 4.4, flag: 'c3.gate', opens: { flags: ['c3.sealA', 'c3.sealB'] } },
  ],
  bridges: [],
  switches: [
    {
      id: 'sealA', kind: 'seal', x: 19, y: 4, flag: 'c3.sealA',
      prompt: 'E — Loosen the first seal', line: 'The first seal loosens. One more holds the gate.',
      reveal: { x: 42, y: 2 },
    },
    {
      id: 'sealB', kind: 'seal', x: 39, y: 4, flag: 'c3.sealB',
      prompt: 'E — Loosen the second seal', line: 'The second seal loosens. The gate remembers how to open.',
      reveal: { x: 42, y: 2 },
    },
  ],
  memories: [],
  sanctuaries: [{ id: 'san04', x: 46 }],
  milestones: [
    {
      id: 'c3.passage', atX: 44.5, unlocks: ['passage_of_souls'], maxEnergy: 2,
      title: 'The last sanctuary',
      text: 'Every ribbon you tied on the road pulls in the same direction now. You can carry all of them at once — once, with everything you have.',
    },
  ],
  hints: [
    {
      id: 'PUZ-05', minX: 14, maxX: 42, solved: { flags: ['c3.sealA', 'c3.sealB'] },
      nudge: 'Two seals hold the gate, too far apart to reach from one place.',
      direct: 'Project from this walkway to loosen the near seal, return, jump the gap, and project again for the other.',
      focus: { x: 19, y: 4, spirit: true },
    },
  ],
  encounters: [
    {
      id: 'enc06', inspectX: 56, triggerX: 60, playerStageX: 62,
      enemies: [{ enemy: 'keeper', x: 69, patrol: [68, 70.5], stageX: 71 }],
      arena: [60, 80], cameraSide: 1,
      intro: { line: 'The Keeper of the Crossing lowers its lantern. Every soul it turned away hangs from its robes.', holdMs: 1800 },
      victoryLine: 'The Keeper\'s lantern goes out. Behind it, the crossing begins to open.',
    },
  ],
  exitX: 95,
  exitText: 'Mara steps onto the crossing. You stay, to keep it open for everyone who comes after.',
  story: [
    { atX: 0, id: 'c3.open', text: 'The crossing. Every ribbon on the road ends here.', seconds: 4 },
    { atX: 50, id: 'c3.approach', text: 'Something waits in front of the gate. It has been waiting a long time.', seconds: 4 },
    { atX: 82, id: 'c3.mara1', text: '"You came all this way." Mara\'s voice, light as ribbon. "I can\'t come back with you."', seconds: 5 },
    { atX: 87, id: 'c3.mara2', text: '"Then I\'ll guide you the rest of the way. That\'s what couriers do."', seconds: 5 },
  ],
  prompts: [
    { atX: 6.5, untilX: 10.4, id: 'c3.ledge', text: 'Jump the gap · grab the ledge ahead', doneWhen: { flags: ['c3.sealA'] } },
    { atX: 14.5, untilX: 26.2, id: 'c3.seals', text: 'Two seals hold the gate · loosen one from each walkway', doneWhen: { flags: ['c3.sealA', 'c3.sealB'] } },
    { atX: 54, untilX: 60, id: 'c3.inspect6', text: 'Project (Q) to read the guardian before you approach', doneWhen: [{ flags: ['inspect.enc06'] }, { resolved: ['enc06'] }] },
  ],
};

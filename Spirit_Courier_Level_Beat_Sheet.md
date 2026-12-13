# Spirit Courier — Level beat sheet

Companion to Spirit_Courier_GDD.md v1.0 (GD-06–14). Proposed authored greybox layout, not a tested level. All coordinates are chapter-local X world units, Y=0 ground datum, Z=0 gameplay plane. Travel left to right. Distances, timings, sanctuary count and exact staging below are new implementation proposals; the GDD's approved mechanics and encounter roster remain unchanged.

## Route overview

- Chapter 1 — Ribbonbank (X 0–100): opening → movement → weighted gate → Reed Warden → sanctuary → veiled crossing → optional memory → Ribbon Wisp → exit.
- Chapter 2 — Veiled Grove (X 0–150): sanctuary/unlocks → sealed shrine → Hollow Ox → tether geometry → optional memory → sanctuary → Warden + Wisp → Soul Fracture unlock → Bell Sentinel → exit.
- Chapter 3 — Crossing Above (X 0–95): twin seals → final sanctuary/unlocks → Keeper of the Crossing → farewell.

Target 15–20 minutes on a successful first run, approximately 4–5 / 6–8 / 5–7 minutes per chapter; optional memories and retries may extend this. Six mandatory encounters, five mandatory puzzles, two optional instances of PUZ-06, four sanctuaries. No random encounters or procedural playable geometry. Build the critical path before decorative chunks.

## Chapter 1 — Ribbonbank

Warm cream sky, reed beds, shallow river scenery, stone steps, ribbons and distant ferry silhouettes. Teach one concept at a time. Initial HP 100, energy 6, posture 0.

| Beat | X range | Content / player action | Exit condition / presentation | Target |
|---|---|---|---|---|
| 1.01 | 0–8 | Opening cinematic; ribbon catches on staff, courier establishes search for Mara | Release control facing right; wide river reveal | 20s |
| 1.02 | 8–20 | Walk/run, jump a shallow gap, climb a marked ledge | Safe landing; prompts disappear after success | 25s |
| 1.03 | 20–34 | PUZ-01 weighted gate: push/pull block onto plate | Gate opens; pass through; chime and short camera reveal | 30s |
| 1.04 | 34–48 | ENC-01 Reed Warden; visible patrol; tutorial for light attack, dodge, parry and counter; unlock Spirit Strike | Purify Warden; resume exploration | 55s |
| 1.05 | 48–54 | SAN-01 river cairn; interact to recover/save | Safe rest; teach sanctuary once | 10s |
| 1.06 | 54–72 | PUZ-02 veiled crossing; teach projection, tether, hidden anchor and return | Anchor activated; body crosses materialized bridge | 45s |
| 1.07 | 72–79 | MEM-01 optional PUZ-06; projected glyph shows Mara teaching a ribbon knot | Optional memory recorded; no stat reward | 15s optional |
| 1.08 | 79–93 | ENC-02 Ribbon Wisp; pre-combat inspection prompt; teach spiritual damage and fast combos | Purify Wisp | 55s |
| 1.09 | 93–100 | Quiet approach to grove; ribbon leads uphill | Chapter transition; no new mechanic | 15s |

Critical path target 255s (4:15); optional memory +15s.

## Chapter 2 — Veiled Grove

Cool teal forest, massive roots, shrine gates, bells and trapped soul ribbons. Increase complexity by combining previously taught rules.

| Beat | X range | Content / player action | Exit condition / presentation | Target |
|---|---|---|---|---|
| 2.01 | 0–8 | SAN-02 grove entrance; story unlock Spirit Barrage and +20 max HP before rest | Restore/save; show unlock once | 20s |
| 2.02 | 8–28 | PUZ-03 sealed shrine: project through marked wall, activate latch, return and walk through | Shrine gate remains open | 35s |
| 2.03 | 28–44 | ENC-03 Hollow Ox; delayed strikes and posture tutorial | Purification; demonstrate stagger | 65s |
| 2.04 | 44–68 | PUZ-04 tether geometry: move block, climb to closer grounded projection point, activate distant switch | Return to body; opened route | 50s |
| 2.05 | 68–77 | MEM-02 optional PUZ-06; glyph reveals Mara reached crossing before closure | Optional memory recorded; no stat reward | 15s optional |
| 2.06 | 77–86 | Scenic reveal of trapped souls; mandatory short environmental line conveys crossing closure even if memory skipped | Safe approach to sanctuary | 15s |
| 2.07 | 86–92 | SAN-03 bell clearing; recover/save | Safe rest before multi-enemy and elite fights | 10s |
| 2.08 | 92–110 | ENC-04 Reed Warden + Ribbon Wisp; target selection and sequential enemy turns | Both purified | 90s |
| 2.09 | 110–119 | Story milestone: courier studies guardian glyph; unlock Soul Fracture | Unlock available before elite; no extra resource refill | 15s |
| 2.10 | 119–139 | ENC-05 Bell Sentinel; delayed and three-hit attacks, spirit/posture weakness | Purification; distant crossing becomes visible | 100s |
| 2.11 | 139–150 | Walk to high ridge; camera widens toward monumental crossing | Chapter transition | 15s |

Critical path target 415s (6:55); optional memory +15s. Tune elite and multi-enemy HP if actual playtime or resource drain exceeds target. No added healing item or automatic refill between encounters.

## Chapter 3 — Crossing Above

Lavender sky, suspended walkways, enormous pillars and drifting souls. Fewer mechanics, larger compositions, emotional conclusion.

| Beat | X range | Content / player action | Exit condition / presentation | Target |
|---|---|---|---|---|
| 3.01 | 0–12 | Wide reveal of crossing; ordinary jumping/ledge climb | Reach first seal approach | 25s |
| 3.02 | 12–40 | PUZ-05 twin seals: activate first from staging point A; return, travel to B and activate second | Both seals persist; gate opens | 65s |
| 3.03 | 40–48 | SAN-04 final sanctuary; +2 max energy and Passage of Souls ultimate unlock before rest | Full resources/save; explain full-energy cost | 20s |
| 3.04 | 48–60 | Quiet boss approach; inspect weakness before entering trigger | Clear view of guardian and crossing | 20s |
| 3.05 | 60–80 | ENC-06 Keeper of the Crossing; cinematic intro; phase 1 single/delayed attacks, phase 2 at 50% HP longer combos | Purify guardian; final crossing opens | 150s |
| 3.06 | 80–88 | Reunion with Mara's spirit; brief dialogue reveals she cannot return to ordinary life | Courier accepts duty; player advances to crossing | 30s |
| 3.07 | 88–95 | Farewell; guide Mara onward in scripted scene; dawn-colored light; camera pulls back | Ending, credits and replay | 35s |

Critical path target 345s (5:45). Total nominal critical path 16:55; both optional memories approximately 17:25. Timings are estimates, not playtest measurements.

## Puzzle placement and greybox geometry

Coordinates below are proposed interaction centers, not finished collider dimensions. Default projection radius 8; test Euclidean X/Y distance from body. Every switch requires explicit interaction. No timed races, direct spirit manipulation of physical blocks, or body teleportation.

| Puzzle | Objects and positions (X,Y) | State / solution |
|---|---|---|
| PUZ-01 C1 | block (23,0), plate (28,0), gate (32,0) | Plate occupied opens gate; no crushing/closure while occupied. Block reset to start if invalid. |
| PUZ-02 C1 | body staging (57,0), anchor (63,2), bridge spans X60–68 | Anchor within 6.33 units; spirit reveals bridge; activate then return; bridge remains solid for physical player. |
| PUZ-03 C2 | body staging (14,0), marked wall/gate X18, latch (20,2) | Latch within 6.33 units; spirit crosses wall and unlocks doorway persistently. |
| PUZ-04 C2 | block (48,0), track to X53, raised ledge at (55,3), switch (62,4), gate X66 | From ground at block track end switch is beyond tether; climb block to ledge then project from stable ground at (55,3); switch distance 7.07. Design ledge height and block height to require block using tested jump reach. Gate persists. |
| PUZ-05 C3 | staging A (16,0), seal A (22,3); staging B (30,0), seal B (36,3); gate X39 | Both seal distances 6.71; first remains active after return. Physical walkway between staging points is accessible. Gate opens only with both flags. |
| PUZ-06 MEM-01 C1 | body staging (74,0), glyph (77,3) | Reveal and interact in spirit form; optional memory. |
| PUZ-06 MEM-02 C2 | body staging (70,0), glyph (75,3) | Same component, distinct narrative flag. |

PUZ-04 needs particular greybox validation: prevent jumping directly onto the raised staging ledge or walking the body close enough to bypass the block puzzle, without trapping the block. PUZ-05 geometry must prevent activating both seals from one body position; with seals 14 units apart their radius circles overlap, so use accessible grounded staging islands and an intervening physical gap/height restriction. Spirit flight remains unrestricted inside its tether except authored level bounds. Validate all routes with actual movement physics.

## Combat placement and staging

All encounters activate only in physical form, with a safe pre-trigger inspection position. Patrols stay within arena bounds and never touch inspection zones. Ground flat in each staging strip. Positions are chapter-local X; all actors Y=0, Z=0 initially. Camera fallback is side view if orbit is obstructed. No combat input enabled until transition finishes. Purification is permanent in saved progression.

| Encounter | Safe inspection X | Trigger X | Player staging X | Enemy staging X | Arena X | Enemy HP/posture (GDD) |
|---|---:|---:|---:|---|---|---|
| ENC-01 C1 | 35 | 37 | 38 | 44 | 36–48 | Reed Warden 42/35 |
| ENC-02 C1 | 80 | 82 | 83 | 89 | 81–93 | Ribbon Wisp 36/30 |
| ENC-03 C2 | 29 | 31 | 32 | 40 | 30–44 | Hollow Ox 65/45 |
| ENC-04 C2 | 93 | 95 | 96 | 102, 106 | 94–110 | Warden 42/35, Wisp 36/30 |
| ENC-05 C2 | 120 | 122 | 123 | 135 | 121–139 | Bell Sentinel 100/55 |
| ENC-06 C3 | 56 | 60 | 62 | 75 | 60–80 | Keeper 165/70 |

For the elite and boss, add a safe inspection recess closer to the enemy if the 8-unit tether cannot reach its weakness glyph; alternatively place the inspectable glyph on the near edge of the enemy's aura within range, visibly connected to its actor. Keep weakness data attached to the enemy ID, not the decorative glyph. Pre-combat spirit inspection is optional and never required for victory. Arena patrol distances and camera orbit must be validated with final models.

## Sanctuary and persistence plan

| ID | Chapter / X | Placement rationale | Unlocks |
|---|---|---|---|
| SAN-01 | C1 / 51 | After introductory combat, before projection puzzle and Wisp | None |
| SAN-02 | C2 / 4 | Before shrine and Hollow Ox | Barrage; +20 max HP |
| SAN-03 | C2 / 89 | Before multi-enemy and elite gauntlet | None |
| SAN-04 | C3 / 44 | Before boss | Ultimate; +2 max energy |

Sanctuaries restore health and spirit energy, reset posture and save chapter, location, unlock flags, puzzle state and purified encounters. Interaction is explicit; milestone unlocks trigger once on approach/story beat before saving, so skipping a rest cannot skip an ability. Initial game starts with a valid spawn snapshot. Defeat restores pre-encounter snapshot, not last sanctuary; retry does not consume resources or replay lengthy intros. Reload uses last sanctuary save (or initial spawn if none). No repeatable unlocks. Chapter transitions preserve state in memory; no additional automatic healing. If the Chapter 2 gauntlet proves too punishing, tune encounter costs/HP first; adding a sanctuary would be a design revision.

## Cinematic, tutorial and environment markers

- C1 X0 opening wide shot; X20 plate prompt; X37 combat tutorial (one prompt per relevant event; first enemy uses readable attacks); X51 rest prompt; X57 project/return/tether prompts; X63 anchor reveal; X80 inspection hint; X82 spirit attack hint; X95 wide grove transition.
- C2 X4 unlock card; X14 permeability hint; X31 posture/delay hint; X48 block/tether hint; X77 trapped-soul reveal; X95 target selection; X114 Soul Fracture unlock; X122 elite intro; X145 distant gate reveal.
- C3 X0 monumental wide shot; X16 and X30 seal feedback; X44 ultimate unlock; X60 boss intro; 50% boss HP phase transition outside defense window; X80 purification/reunion; X88 farewell; X95 ending.
- Mandatory story remains intelligible without optional memories. Keep foreground clear of player, enemies and camera orbit; fade obstructing scenery. Scenic transitions never hide active attack telegraphs.

## Implementation order

1. Greybox C1 X0–100 with colliders, all triggers, sanctuary, both encounters and exit. Build ENC-01 first as vertical slice, then PUZ-02 to prove projection/camera/return.
2. Implement shared data-driven puzzle components, memory glyphs, encounter definitions, save and checkpoint restoration. Add C2 and C3 as greyboxes.
3. Run complete route with all unlocks, no art dependency. Confirm six encounters and all mandatory puzzle gates resolve, including retry/reload and skipped optional content.
4. Add seeded decorative layers and authored scenic camera volumes; then animation, audio and narrative polish. Measure actual first-run duration, combat economy and browser performance.

## Route acceptance checklist

- [ ] Every beat can be reached in order without optional content or spirit teleportation.
- [ ] All five mandatory puzzles are solvable, reset-safe and cannot trap player or block.
- [ ] Both optional memories can be discovered and skipped; no stat reward.
- [ ] Six encounters use the exact GDD roster; multi-enemy turn order and boss phase change work.
- [ ] Every enemy can be inspected before its trigger within actual tether radius.
- [ ] Four sanctuaries restore/save; all story unlocks occur once and before required use.
- [ ] Defeat/retry and reload restore coherent resources and puzzle/encounter state.
- [ ] Camera rotations are unobstructed at each arena; no hidden defensive telegraphs.
- [ ] Ending and credits reachable from new game; no missing mandatory story if memories skipped.
- [ ] Actual durations and balance recorded; proposed coordinates adjusted to tested movement/camera scale.

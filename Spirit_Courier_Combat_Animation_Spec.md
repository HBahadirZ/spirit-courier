# SPIRIT COURIER — Combat & Animation Implementation Specification
Version 1.0 | Companion to Spirit_Courier_GDD.md, Spirit_Courier_Level_Beat_Sheet.md and Spirit_Courier_Art_Bible.md.

## 1. Authority and scope

The three companion documents govern gameplay, placement and appearance respectively. This specification preserves their approved mechanics and numerical starting values. New clip durations, attack timestamps, pose keys, damage splits, camera offsets and scheduling rules below are proposed implementation defaults, not playtested results. All times are seconds unless noted; positions are world units. The focus is a complete six-encounter game, not a general-purpose combat engine.

The player selects one automatic action per turn. Enemy attacks execute in real time, with dodge and parry reactions. No offensive quick-time events, directional defense, stamina, inventory, combat form switching, random encounters, or additional abilities. Every hostile creature is purified rather than killed. Spirit projection reveals weaknesses before combat only.

## 2. Encounter integration

| Encounter | Chapter / trigger X | Staging X (player; enemies) | Arena X | Teaching purpose |
|---|---|---|---|---|
| ENC-01 | Ribbonbank / 37 | 38; 44 | 36–48 | Light attack, dodge, parry, counter; Spirit Strike unlock |
| ENC-02 | Ribbonbank / 82 | 83; 89 | 81–93 | Spirit damage, fast combos, prior inspection |
| ENC-03 | Veiled Grove / 31 | 32; 40 | 30–44 | Delayed strikes, heavy attacks, posture |
| ENC-04 | Veiled Grove / 95 | 96; 102,106 | 94–110 | Target choice, sequential enemy actions |
| ENC-05 | Veiled Grove / 122 | 123;135 | 121–139 | Elite timing, Soul Fracture |
| ENC-06 | Crossing Above / 60 | 62;75 | 60–80 | Final two-phase mastery |

All X coordinates are chapter-local. Y follows authored ground; Z=0 in exploration. Inspection must be accessible within the 8-unit projection tether; use near-edge aura glyphs for distant enemies. Spirit form never triggers encounters. Preserve actual world scenery and collision state. Sanctuaries: C1 X51, C2 X4 and X89, C3 X44. The second unlocks Barrage and +20 HP; the final unlocks ultimate and +2 energy. Soul Fracture unlocks at C2 X110–119. Initial Spirit Strike unlock must be included in retry state so the first encounter is deterministic.

### Combat state machine

`EXPLORE → STAGE → PLAYER_MENU → TARGET_MENU (if necessary) → PLAYER_ACTION → RESOLVE → ENEMY_SELECT → ENEMY_ATTACK → RESOLVE → NEXT_ENEMY → PLAYER_MENU`.

Terminal branches: `VICTORY → PURIFY → RESTORE_CAMERA → EXPLORE`; `DEFEAT → RETRY_MENU`; boss phase transition is a separate noninteractive state. Pause overlays any state and freezes the battle clock. Menu cancellation returns to the previous menu without charging costs. Staging, cinematic and action states lock unrelated controls. Only one enemy attacks at once; stable order follows encounter roster. Recheck life and stagger before each action. Guard ends at the start of the next player turn, including a skipped turn. If the player is staggered, skip one action and reset posture; enemies similarly skip their next action. Evaluate stagger at sequence end, not between combo hits. Death takes precedence over stagger. Stop future enemy actions immediately upon victory or player defeat.

## 3. Combat balance baseline

Player: 100 HP, 6 spirit energy, 60 posture maximum. Chapter 2 increases HP to 120; chapter 3 increases energy capacity to 8. Posture starts at zero, accumulates damage and has no passive decay. Successful parries deal 10 posture to attacker and restore 1 energy (capped). Successful dodges negate HP and posture but grant no energy. Guard halves incoming HP damage on failed reactions, not posture. Damage multipliers: resistance .65, weakness 1.25, neutral 1.0. Proposed integer rule: round once per hit, minimum 1 for positive damage. Posture uses separate multipliers; proposed vulnerability 1.25. Counters use physical resistance/weakness. No free healing on victory.

| Action | HP / type | Posture | Energy | Availability |
|---|---|---|---|---|
| Light | 12 physical | 8 | 0 | Always |
| Heavy | 20 physical | 18 | 0 | One-turn cooldown (GDD default) |
| Spirit Strike | 22 spiritual | 8 | 2 | ENC-01 tutorial |
| Spirit Barrage | 11 x3 spiritual | 3 x3 | 3 | C2 opening |
| Soul Fracture | 12 spiritual | 35 | 3 | Before elite |
| Passage of Souls | 65 spiritual | 25 | Full meter | C3 sanctuary |
| Guard | None | None | 0 | Always |
| Full-combo counter | 18 physical | 12 | 0 | Every hit in one sequence parried |

Heavy cooldown blocks the next player action opportunity, including a stagger skip, then clears. Deduct energy on confirmed action exactly once. A dead target cancels remaining cosmetic hits without retargeting. Full-combo counter is free, automatic and targets the attacker; a single-hit attack qualifies. Mixed dodge/parry never qualifies. Counter executes before the next enemy turn; no additional counter can be triggered by it. Proposed posture vulnerability applies to Hollow Ox, Bell Sentinel and Keeper. Other enemies use neutral posture. Enemy damage against player is neutral unless guard applies. These defaults resolve details left unspecified by the GDD.

## 4. Timing engine and input contract

Use a monotonic simulation clock, not frame counts or wall-clock time. Advance via fixed 1/60-second simulation steps or equivalent timestamp-based event dispatch. Record key-down edge timestamps; ignore key repeats and held keys. Space = dodge, Q = parry during enemy sequence only; E confirms menus, arrows/WASD navigate; mouse selects action and target. Clear stale events on state transition. Esc pauses; tab blur auto-pauses and clears held keys.

Default parry window ±90 ms; dodge ±180 ms. Optional wider setting ±140/±250 ms. Per hit, first fresh defense press within that hit's attempt interval counts; proposed interval starts at its windup start (or after previous resolution if later). Early press outside the success window consumes the attempt and fails at resolution. Late press outside the interval is ignored. No input can be reused for another strike. Use at least 0.65 s between impacts to avoid overlap even in wide mode. No mandatory additional input during counter.

**Late-window handling:** contact visual occurs at authored impact time. If an early valid input is recorded, play defense at contact and resolve there. Otherwise hold the impact pose/brief anticipation of damage until the selected timing window closes, or resolve upon valid late input; if neither button pressed, finalize miss at impact + dodge window. Do not show damage before the late window expires. A late valid parry uses a short contact response without rewinding the whole scene. Each strike resolves exactly once. A first press inside dodge window but outside parry window fails if it is Q. Guard mitigation applies only to final misses. No new input after hit resolution. Use an event ID such as encounter/round/attacker/sequence/hit for idempotence.

60 ms hitstop is proposed for impactful strikes and parries; freeze animation and battle clock together, and ignore new defense inputs during hitstop. Do not shorten future defense windows. Reduced motion disables camera shake and heavy screen effects; it does not change timing. Audio cues are redundant with visible windup. Never cover the attacker with menu or effects during a reactive window.

### Data contract

```ts
interface Hit { windup: number; impact: number; hp: number; posture: number; pose: string; cue: string }
interface Attack { id: string; duration: number; hits: Hit[]; animation: string }
interface Fighter { id: string; hp: number; maxHp: number; posture: number; maxPosture: number; staggerPending: boolean; physicalMultiplier: number; spiritMultiplier: number; postureMultiplier: number }
```

Validate increasing impact timestamps, nonoverlapping attempt intervals, positive damage, sufficient recovery after last impact, and valid pose/FX IDs. Treat hit tables below as authoritative for proposed timing. Animation clips sample the same clock as combat events. Never use a second independent animation callback to apply damage.

## 5. Enemy attack library

Each row is a complete reusable sequence. Notation `windup→impact: HP/posture`; all times local to sequence start. Recovery occupies remaining duration. Damage per combo hit is intentionally lower. Patterns are deterministic, advance only after an actual attack (not a stagger skip), and restart on retry. Alternate patterns in listed order, except introductory Warden starts with single. Use natural telegraphs; no feints or randomized timing.

| ID | Sequence | Hits | Duration | Animation tell |
|---|---|---|---:|---|
| RW1 | Reed sweep | .00→.80: 12/10 | 1.30 | Shoulders rotate, reed staff draws back horizontally |
| RW2 | Reed double | .00→.70: 10/8; 1.00→1.45: 10/8 | 2.00 | Recoil, reverse shoulder windup |
| WI1 | Ribbon double lash | .00→.55: 10/7; .85→1.25: 10/7 | 1.80 | Tail compresses, dark core contracts, tail snaps |
| WI2 | Ribbon triple lash | .00→.55: 9/7; .85→1.25: 9/7; 1.55→1.95: 9/7 | 2.50 | Three separate compressions, alternating arcs |
| OX1 | Delayed stomp | .00→1.45: 22/18 | 2.05 | Hoof lift .35, hold .65–1.15, decisive drop |
| OX2 | Horn double swing | .00→.95: 16/12; 1.28→1.85: 16/12 | 2.45 | Head lowers, swings, clearly resets before second arc |
| BS1 | Bell toll | .00→1.50: 22/18 | 2.10 | Bell tilts, pauses, arms drive strike |
| BS2 | Three tolls | .00→.75: 12/9; 1.10→1.65: 12/9; 2.00→2.70: 15/12 | 3.30 | Separate bell tilt before every impact; final heavier |
| KP1 | Keeper's measured arc | .00→1.05: 18/14 | 1.65 | Mantle lifts, staff draws wide arc |
| KP2 | Keeper's delayed seal | .00→1.65: 20/16 | 2.25 | Staff rises, pause, clearly accelerated descent |
| KP3 | Keeper's paired arcs | .00→.80: 14/10; 1.15→1.95: 16/12 | 2.55 | Opposed arm arcs with reset |
| KP4 | Keeper's broken crossing | .00→.70: 12/9; 1.05→1.55: 12/9; 1.90→2.95: 18/14 | 3.55 | Two brisk swings, last held overhead |
| KP5 | Keeper's fourfold passage | .00→.75: 12/9; 1.10→1.50: 12/9; 1.85→2.35: 12/9; 2.70→3.65: 20/15 | 4.25 | Distinct alternating strikes, final long hold |

| Enemy | HP / posture | Physical / spirit multiplier | Posture multiplier | Pattern rotation |
|---|---|---|---:|---|
| Reed Warden | 42/35 | 1.25/.65 | 1 | RW1,RW2 |
| Ribbon Wisp | 36/30 | .65/1.25 | 1 | WI1,WI2 |
| Hollow Ox | 65/45 | 1.25/.65 | 1.25 | OX1,OX2 |
| Bell Sentinel | 100/55 | .65/1.25 | 1.25 | BS1,BS2 |
| Keeper | 165/70 | .65/1.25 | 1.25 | Phase 1 KP1,KP2,KP3; phase 2 KP4,KP5 |

Phase 2 begins at HP ≤82.5 after resolving the complete action or counter; if lethal, skip phase change. Transition lasts 1.2 s, without attack inputs, summons or healing. Retain resources/posture, reset pattern index to KP4. Show darker unraveling threads and expanded mantle, not a different combat ruleset. If stagger is pending, preserve it across phase change. Ensure each recovery includes wide-mode late input interval. Enemy damage values and multipliers require actual balance testing, especially the Chapter 2 gauntlet.

## 6. Procedural animation architecture

Use a parented transform rig, not external motion capture or complex IK. Courier hierarchy: root → pelvis → torso → neck/head; torso → shoulders → upper arms → forearms → hands; pelvis → thighs → shins → feet; coat panels and ribbon as secondary joints. Staff attaches to dominant hand via grip socket; optional second hand follows shaft using simple analytic IK or authored pose. Ground plane stays fixed; animation root motion never changes authoritative collider. Mirror facing around Y; do not mirror world-space effects accidentally. Use radians in code, degrees in pose authoring. Interpolate local rotations with quaternion slerp, position with eased lerp. Layer idle breathing and cloth only where they cannot alter contact pose. Rig skin can be rigid segmented meshes hidden by overlapping sleeves and coat.

Reed Warden shares humanoid rig with longer limbs; Bell Sentinel uses bell pivot plus branch arms; Keeper uses enlarged humanoid rig with mantle segments; Ox has four two-joint legs, neck/head and torso; Wisp has core and 3–5 segments per ribbon. Wisp tail waves are driven by deterministic time, replaced with explicit compressed/strike shapes in attack clips. Keep joints in physical space and ink outlines stable under animation. All rigs expose `play`, `sample`, `socket`, `setFacing`, `resetPose`, `dispose`. Clip interruptions blend from current pose, not bind pose. Hit reactions must not interrupt active attack telegraphs except terminal defeat; stagger plays only after current sequence.

## 7. Courier exploration clip sheet

| Clip | Duration / loop | Pose beats and motion | Gameplay binding |
|---|---|---|---|
| Idle | 2.4 loop | Soft breathing, slight shoulder shift, staff planted | Stable ground |
| Walk | .85 loop | Contact/down/pass/up at 0/.21/.42/.63; opposite limb swing | Speed-scaled foot cycle |
| Run | .56 loop | Forward torso 12°, knee lift, longer stride, coat trails | Default movement |
| Jump | .18 takeoff | .00 crouch, .09 extension, .18 tucked legs | Jump velocity from physics, no animation delay |
| Rise/fall | state loop | Rise knees tucked; fall arms open, staff angled | Vertical velocity sign |
| Land | .20 | Knees flex then recover | Ground contact, no forced long lock |
| Ledge grab | .15 | Hands reach lip, feet brace against wall | Marked ledge only |
| Climb | .55 | Pull torso up, knee over edge, stand | Authored collider path, validate clearance |
| Push/pull | .75 loop | Lean 15° toward/away block, hands contact, short steps | Hold E and move |
| Interact | .35 | Hand reaches switch or cairn, returns | Mechanism event .18 |
| Project | .35 | Body settles to kneel, cyan duplicate separates | Stable grounded only; body remains |
| Spirit float | 1.8 loop | Soft bob, trailing coat; lean toward velocity | Free X/Y without gravity |
| Return | .25 visual | Thread retracts, duplicate fades, body rises | Physical control immediately restored |
| Sanctuary | .75 | Staff grounded, bowed head, gold ring rises | Restore resources/save once |
| Void recovery | .25 | Brief fade, reset to safe ground | No resource penalty |
| Farewell | 2.5 | Staff lowered, hand extended, quiet head bow | Scripted final beat |

Proposed gait angles: walk thighs ±25°, knees 10–45°; run thighs ±42°, knees 15–75°, arms counter-swing ±25°. Adapt to leg length and locomotion speed; use ground contact tests to avoid visible foot penetration. Staff must not stab through body during climb or push; move it to a back/side socket during two-handed poses and restore afterward. Coyote time ~100 ms and jump buffer ~120 ms are gameplay rules independent of pose transitions. Spirit projection does not consume energy or impose time limit.

## 8. Courier combat clip sheet

Times include anticipation, contact and recovery; cosmetic approach/return may use authored root offsets along arena path. Logical staging positions remain stable. For attacks at long distances, advance to contact using a controlled eased lunge; return before enemy phase. Physical staff tip must meet enemy contact socket, or use a clearly visible spiritual arc for distant targets.

| Clip | Duration | Keys / event | Visual and sound |
|---|---:|---|---|
| Combat idle | 1.8 loop | Bent knees, diagonal staff, gaze target | Low cloth motion |
| Light | .90 | .00 stance; .18 draw back; .43 contact; .65 retract; .90 idle | Ivory arc, wood swish, ink flecks |
| Heavy | 1.25 | .25 overhead lift; .48 weight shift; .70 contact; 1.00 recover | Wider ivory stroke, low impact thud |
| Spirit Strike | 1.05 | .25 staff raised; .55 contact; .80 settle | One clean cyan arc |
| Barrage | 1.45 | .25 cast; .48/.75/1.02 hits; 1.45 idle | Three distinct cyan ribbons, three sound accents |
| Soul Fracture | 1.20 | .30 brace; .62 hit; .90 release | Broken-ring burst at target |
| Ultimate | 2.40 | .35 staff rises; .90 threads converge; 1.45 hit; 2.40 recovery | Gold threads, broad arc, restrained camera emphasis |
| Guard | .30 + hold | Staff across torso; knees flex; hold through phase | Closed semicircle, muted tone |
| Dodge | .32 | Contact-relative quick side/back lean and step, return | Displaced silhouette, cloth swish |
| Parry | .28 | Staff snaps across attack at contact, recoil then settle | Crossed ivory/cyan lines, sharp chime |
| Counter | .95 | .15 coil; .43 staff thrust contact; .95 settle | Gold/ivory streak, low thud |
| Hit | .30 | Torso recoils 15°, then recovers | Ink flecks, short grunt optional |
| Stagger | .60 + hold | Knees buckle, staff lowers; unstable loop until skip | Broken-ring icon |
| Defeat | .80 | Kneel and lower staff, fade to retry panel | No graphic injury |
| Victory | .65 | Lower guard, staff upright, exhale | Quiet music transition |

Dodge/parry poses are contact-relative and may overlap recovery between combo hits; reset or blend quickly into combat stance before next windup. No excessive slow motion that changes timing. Ultimate camera effects allowed only during player action. Player attacks always execute automatically after confirmation; no bonus timing prompt.

## 9. Enemy pose specification

| Rig | Idle / patrol | Windup → contact → recovery | Hit / stagger / purification |
|---|---|---|---|
| Warden | .9 walk cycle, mask steady, reed shoulders sway | Torso twist 30°, staff draws across body → reverse sweep with elbow extension → clear reset | Reeds bend, mask lowers; bindings loosen and pale gold strands ascend |
| Wisp | 1.6 float cycle, ribbon sinusoid | Core shrinks ~15%, tails coil → straight lash toward player → tails retract distinctly | Core compresses; stagger tails droop; ribbons unwind to gold knot |
| Ox | 1.1 quadruped walk, head slowly nods | Weight shifts onto three legs, hoof lifts → stomp; horn swings via neck and torso → settle | Head dips, legs buckle; dark chest threads dissolve, creature softens |
| Sentinel | 1.0 heavy stride, bell oscillates gently | Bell tilts 25°, branch arms rise → bell/staff strike → bell settles before next windup | Bell rattles, arms sag; bell becomes still, gold threads rise |
| Keeper | 2.8 solemn idle, slow mantle drift | Long staff arcs, high arm poses and visible held windups → broad sweep → deliberate reset | Mantle contracts; stagger bows head; phase change exposes tangled ink; final purification raises gold ribbons |

Every hit has explicit anticipation, contact and recovery, even in fast combos. For the delayed attacks use a static or subtly trembling held pose, then a rapid final acceleration; never signal contact with an earlier fake impact flash. Contact socket for Ox stomp is ground near player, with small radial dust; Wisp lash reaches player via animated ribbon/arc. Enemy root lunge is visual and returns to stage marker. All attack clips use timestamps in Section 5, not separate hardcoded durations. Patrol boundaries stay inside authored encounter area and away from inspection recesses.

## 10. Camera choreography

Exploration defaults to GDD relative camera Z12, Y2, look target Y1.5 with horizontal lead. Typical actor 15–22% frame height; scenic reveals 5–10% only in safe areas. Combat staging uses a local coordinate frame centered on actors: proposed camera offset (X +2, Y +4, Z +12–18), look at midpoint Y1.5–2; yaw approximately 20–30 degrees from side view, FOV 42–50°. Actual offsets scale to arena span and Keeper height. Maintain player screen-left and attacker screen-right; never cross action axis during a defense sequence. Multi-enemy view frames both enemies and active attacker; highlight active attacker with subtle outline or marker.

Transition sequence: 0–.2 lock exploration and save snapshot; .2–.85 stage actors by short walk/turn while camera eases; .85–1.1 settle, then enable action menu. Use authored nearby staging paths, no visible teleport. If path blocked, use side-view fallback and stage safely. Boss intro adds 1.5–2.0 seconds after staging, showing crest and staff; skip on retry. Player action emphasis: optional 5–8% dolly on anticipation, return before enemy attack. Enemy phase: fixed framing, no cuts or large zoom. Parry/counter: small impulse after resolution, optional 60 ms hitstop. Victory: purification 1.0–1.5 seconds regular, 2.5 boss; camera returns over ~1.0 second. Player exploration controls only restore after safe ground placement and camera handoff. Reduced motion uses short blend/no shake. Test orbit swept volume, occlusion and framing at 1024x640, 1366x768, 1920x1080, 2560x1440, 3440x1440.

## 11. Effects, audio and UI events

| Event | Effect | Sound | Proposed duration |
|---|---|---|---:|
| Physical strike | Ivory arc, small charcoal flecks | Staff swish/thud | .18–.30 |
| Spirit Strike/Barrage | Cyan lines, discrete impact sparks | Airy pluck per hit | .25 each |
| Soul Fracture | Angular broken ring | Low resonant crack | .35 |
| Ultimate | Converging gold threads | Layered bell crescendo | 2.4 clip |
| Windup | Pose only, optional restrained cue | Reed rustle/bell hum | Per attack |
| Parry | Crossed lines/contact spark | Crisp chime | .20 |
| Dodge | Brief offset silhouette | Cloth swish | .25 |
| Guarded hit | Closed semicircle pulses | Muted impact | .20 |
| Miss/hit | Small ink flecks, HP pulse | Thud | .25 |
| Stagger | Broken-ring icon | Low crack | Until skip |
| Purification | Ink unravels, gold ribbons ascend | Gentle release chord | 1.2 / boss 2.5 |

Use object pools, depth-tested particles, limited opacity and no fullscreen bloom/white flashes. Keep cyan spirit effects distinct from gold purification. UI: Light/Heavy/Spirit/Guard menu; Spirit submenu shows unlocked techniques and costs; target confirmation for attacks; health solid bar, energy pips, posture segmented bar; inspected weakness icons only when known. During enemy attack hide selection menu and show Space Dodge / Q Parry prompts plus active attacker. Feedback labels Missed, Dodged, Parried, Counter, Stagger appear briefly outside contact region. Audio locally bundled; crossfade exploration/combat tracks over ~.8 seconds. Browser audio starts after gesture. Master/music/SFX settings and mute; no audio-only mechanics.

## 12. Tutorial and recovery sequence

ENC-01: show Light selection first; allow choice, explain Space dodge at first windup, Q parry before next eligible sequence, explain full-combo counter upon success. Teach Spirit Strike unlock without requiring its use against resistant Warden. Tutorial explanatory pause occurs before sequence clock starts, never inside a live timing window. If player defeats Warden quickly, retain missing defense explanations in contextual prompts for Wisp. ENC-02 introduces optional inspected weakness and spirit attacks; ENC-03 explains posture and heavy attacks; ENC-04 target selection and sequential attackers; ENC-05 demonstrates newly unlocked Soul Fracture; ENC-06 ultimate and phase change. No forced failed defenses. Tutorial flags are saved independently of battle retries when appropriate.

Defeat snapshot captures resources, unlocks, position, puzzle state, encounter roster and pattern indexes before battle. Retry restores snapshot and restages quickly; no replay of long intro. Return to sanctuary restores checkpoint state, including puzzle flags and purified encounters as saved. Initial spawn is fallback if no sanctuary reached. On victory persist purified encounter, remove triggers/patrol actors, restore exploration physics, no automatic resource refill. Sanctuaries reset posture and restore health and energy; unlocks are one-shot. Guard against duplicate rewards, repeated defeat callbacks and reload exploits.

## 13. Implementation order and minimum deliverables

1. Build deterministic battle state machine and test with placeholder cubes. Implement action costs, target selection, turn order, resistance, posture, guard, retry.
2. Implement shared timeline, edge-trigger defense, all timing tests, full-combo counter and pause handling. Use Warden RW1/RW2 first.
3. Build courier and Warden procedural rigs; synchronize contact, dodge/parry, hit, stagger and purification. Complete ENC-01 camera transition and return to exploration.
4. Add Wisp and Ox rigs and patterns, multi-enemy staging; validate resource progression and spirit inspection.
5. Add Sentinel and Keeper, boss phases and ultimate. Integrate all six encounters with existing beat sheet and sanctuaries.
6. Add secondary cloth motion, effects, audio, cinematic polish and accessibility. Optimize after profiling.

For six-day scope, reuse humanoid rig, casting clip and attack interpolation utilities. Cut optional cloth physics, dynamic camera flourishes, voice and extra particles before cutting any approved mechanics. No separate cinematic animation pipeline required. This document does not authorize additional enemies or abilities.

## 14. QA acceptance checklist

- [ ] Physical encounter trigger fires once; projected spirit cannot start battle; inspected weaknesses survive transition.
- [ ] Each confirmed action consumes correct energy once; unavailable skills disabled; heavy cooldown clears correctly.
- [ ] Default parry boundaries ±90 ms, dodge ±180 ms inclusive; test ±1 ms around each boundary and wider settings.
- [ ] Early press, wrong key, late press, hold/repeat, simultaneous keys and input spam behave deterministically; one attempt per hit.
- [ ] No duplicate hit on frame drop, pause/resume, hitstop or late input; test 30/45/60/144 fps and tab blur.
- [ ] All-parry single/double/triple/four-hit sequences trigger exactly one counter; mixed reactions never trigger it.
- [ ] Guard halves failed HP damage only; successful defenses negate both HP and posture.
- [ ] Posture thresholds, stagger skips, counter kills and boss phase threshold work without dead actor actions.
- [ ] Sequential multi-enemy turns never overlap telegraphs; target selection excludes purified targets.
- [ ] All clip contacts match hit timestamps; staff does not visibly miss; ground feet and root motion do not break collision.
- [ ] Enemy telegraphs remain distinct with sound muted, reduced motion, smallest viewport and foreground decoration.
- [ ] Boss transition occurs once, retains resources, no extra attacks or resets; final purification opens route.
- [ ] Retry restores exact pre-fight state; sanctuary reload restores saved state; no duplicate unlocks or phantom enemies.
- [ ] Complete all six encounters with mixed defense, dodge-only, and proficient parry play; tune difficulty and resource attrition (especially C2 X89→139).
- [ ] Test mandatory fights with no optional memories or inspection; no hidden knowledge required for victory.
- [ ] Measure encounter duration against beat sheet 55/55/65/90/100/150 seconds (targets, not guarantees).
- [ ] Profile at 1080p; target ≥45 fps and stable clock, no resource leaks across repeated retries; verify all target aspect ratios.

## 15. Outstanding validation

No game code or playable build was inspected or tested for this specification. Numerical timings, rig angles, damage rounding, posture multiplier, input-attempt interval, phase transition details, and camera offsets are proposed defaults. Guard and parry balance, one-turn heavy cooldown, energy attrition, late-window presentation and camera clearance require vertical-slice validation. The existing GDD, beat sheet and art bible remain unchanged. If testing requires a change to an approved mechanic, record a design revision rather than silently altering it.

# SPIRIT COURIER — Game Design Document

**Version:** 1.0 | **Target:** OpenGame Game Jam #1 | **Deadline:** December 18, 2026, 11:59 pm PT (per supplied rules)

**Working title:** Spirit Courier (not final). **Genre:** Cinematic puzzle-platforming adventure with reactive turn-based combat. **Platform:** Desktop browser. **Team:** Solo. **Target length:** 15–20 minutes.

## Decision record and authority

GD-01–09 record the user's selections and the approved pre-combat inspection clarification. GD-10–18 are design decisions delegated to the assistant; GD-19 consolidates the specification. Numerical balancing, story details, technical defaults, and production limits below are proposed implementation defaults, not individually user-approved selections. The working title, character names, and story are original proposals. This document specifies a game to build, not a claim that features already exist or have been tested.

| ID | Decision | Status |
|---|---|---|
| GD-01 | Hybrid gameplay structure | Approved |
| GD-02 | Cinematic adventure, combat, puzzles, emotion | Approved |
| GD-03 | Spirit projection | Approved |
| GD-04 | Folklore-inspired spirit realm | Approved |
| GD-05 | Human male spirit courier seeking a loved one | Approved |
| GD-06 | Exploration mechanics | Approved |
| GD-07 | Reactive turn-based combat | Approved |
| GD-08 | Abilities and progression | Approved |
| GD-09 | Enemies and bosses | Approved |
| GD-10 | Environmental puzzles | Delegated design |
| GD-11 | Narrative and storytelling | Delegated design |
| GD-12 | Artistic direction | Delegated design |
| GD-13 | Level design | Delegated design |
| GD-14 | Camera and cinematics | Delegated design |
| GD-15 | Audio and music | Delegated design |
| GD-16 | UI/UX | Delegated design |
| GD-17 | Technical architecture | Delegated design |
| GD-18 | Scope and schedule | Delegated design |
| GD-19 | Final consolidation and acceptance | Consolidated |

## GD-01 — Fundamental gameplay structure

The player traverses a genuine 3D world along a two-dimensional gameplay plane. Side-scrolling exploration includes physical platforming, environmental puzzles, and spirit projection. Visible hostile creatures initiate turn-based encounters in the same world; the camera rotates to a cinematic three-quarter view without loading or teleporting to a separate arena. Attacks selected on the player's turn execute automatically; on enemy turns the player reacts in real time using dodge or parry. After victory the camera returns to exploration, with defeated enemies remaining resolved. Single and multiple enemy encounters are supported.

Core loop: explore → discover obstacle or enemy → project spirit to investigate → solve puzzle or fight → purify corrupted spirits → discover memories and progress → rest at sanctuary → continue journey.

## GD-02 — Core experience

Primary: cinematic adventure. Secondary: combat mastery, puzzles and experimentation, emotional storytelling. Every chapter should contain a strong visual composition, a meaningful obstacle, and a narrative or combat payoff. Do not prioritize grinding, replayability, survival simulation, or RPG complexity over this journey. Target roughly 30% exploration, 35% combat, 20% puzzles and 15% narrative, subject to playtesting.

## GD-03 — Signature mechanic: spirit projection

The courier separates his spirit from his living physical body. The physical and spirit layers occupy the same coordinates; the spirit reveals otherwise invisible paths, objects and mechanisms, and can traverse designated barriers. This is a bounded exploration ability, not a general teleport or combat stance. The spiritual layer also reveals enemy weaknesses before combat. Spirit attacks in combat channel energy through the staff without switching forms. The same visual language (threads, translucent ink, spiritual glyphs) connects puzzles, combat and narrative.

## GD-04 — World and atmosphere

An original folklore-inspired fantasy world in which spiritual and physical realms coexist. The atmosphere is beautiful, melancholic, mysterious and otherworldly, not relentlessly grim. Invent local folklore rather than claiming to represent a real tradition. Sacred gates, memorial ribbons, ferries, stone cairns, strange wildlife and lost spirits establish its identity. The world should feel inhabited by memories even in quiet areas. Three regions share a coherent art language but have distinct silhouettes and palettes.

## GD-05 — Protagonist and motivation

A human male spirit courier, tasked with guiding lost souls to their destinations, searches for a missing loved one. He carries one ceremonial staff. His occupation explains his knowledge of spirit projection and his ability to purify hostile spirits. Proposed story: his missing younger sister Mara left a trail of familiar knotted ribbons; he follows it to a blocked crossing between realms. The protagonist's name may remain unspecified. His objective is personal, not saving the entire universe. Narrative guiding of souls is presented through purification and scripted scenes; freeform escort mechanics were not selected.

## GD-06 — Exploration mechanics

| ID | Mechanic | Functional requirements |
|---|---|---|
| EXP-01 | Walk/run | Horizontal movement on X; acceleration/deceleration; facing follows movement; walk with partial speed modifier if desired, run by default. |
| EXP-02 | Jump | Variable-height jump, approximately 100 ms coyote time and 120 ms input buffer; reliable ground checks. |
| EXP-03 | Ledge climb | Grab marked reachable ledges when falling and moving toward them; climb with up/jump; release with down. No arbitrary wall climbing. |
| EXP-04 | Push/pull | Hold interact beside designated movable blocks; move horizontally with the block; release at will; constrained tracks prevent softlocks. |
| EXP-05 | Context interaction | Interact with mechanisms, memories, sanctuaries and prompts when within range. |
| EXP-06 | Project | Toggle from a stable grounded position outside combat; leave the body at that exact position; camera follows spirit. |
| EXP-07 | Spirit flight | Free X/Y movement, no gravity; remains on gameplay plane; cannot exceed tether radius. |
| EXP-08 | Spirit permeability | Pass through explicitly marked physical barriers; obey spiritual and level boundaries. |
| EXP-09 | Revelation | Show spiritual routes, objects, mechanisms and enemy weakness glyphs while projected. |
| EXP-10 | Spiritual mechanisms | Interact with marked switches that can change persistent physical geometry, such as opening a gate. This is an indirect effect, not direct physical manipulation. |
| EXP-11 | Tether | Proposed initial radius 8 world units; visible near limit; clamp movement to radius; no time limit or energy drain. |
| EXP-12 | Return | Instant return to body on demand; restore physical camera and controls; never materialize body at spirit location. |
| EXP-13 | Physical restrictions | Spirit cannot push/pull or directly manipulate ordinary physical objects. Body stays stationary. No separate body-vulnerability simulation. |
| EXP-14 | Rewards | Optional spiritual encounters, hidden memories, environmental secrets; no required collectible currency or inventory. |

Only physical form initiates combat. Spirit can inspect visible enemies from a safe distance; inspection records their weaknesses for the subsequent fight. No spirit-form combat switching. Falling into a void returns the player to the last safe grounded position without a punitive resource loss. Checkpoint restoration must also restore puzzle state coherently.

## GD-07 — Combat system

### Encounter and turns

Visible enemies patrol or idle. Entering a marked encounter trigger in physical form starts combat once; save a pre-encounter snapshot, suspend exploration physics, stage actors on authored ground markers, rotate camera, and open action selection. Player acts first, selecting one action and a target if required. All living enemies then act sequentially in stable order; each may perform a single strike or a scripted combo. Repeat until victory or defeat. No random encounters, speed initiative, action points, separate arena or party members.

### Actions and resources

| Action | Starting tuning | Behavior |
|---|---|---|
| Light attack | 12 physical HP, 8 posture | Reliable staff strike; no cost. |
| Heavy attack | 20 physical HP, 18 posture | Stronger posture pressure; proposed one-turn cooldown after use to preserve light attack utility. |
| Spirit attack | Ability dependent | Select unlocked spirit technique and target; consume energy once; automatic animation. |
| Guard | 50% HP damage reduction | Uses player turn; lasts through enemy phase; reduces damage if reaction fails; does not stack with successful dodge/parry which already negate damage. |

Proposed initial player statistics: 100 maximum health, 6 maximum spirit energy, 60 maximum posture. Posture is a buildup meter starting at zero; reaching maximum staggers the actor. Enemy stagger skips its next action and resets posture; player stagger skips next player action and resets posture. Posture damage is applied by attack data and failed defenses; guard reduces health loss but still takes posture pressure. Successful parries apply 10 posture damage to attacker; dodge applies none. To avoid unclear chain interactions, evaluate stagger after the current attack sequence, not mid-animation. Posture has no passive decay in the first implementation; tune if needed. Health and energy persist between encounters (delegated default). Sanctuaries restore all resources and establish checkpoints; no consumable healing or inventory.

### Reactive defense

| Mechanic | Proposed tuning / behavior |
|---|---|
| Dodge | Press dodge near hit marker; ±180 ms initial window; avoids HP and posture damage. |
| Parry | Press parry near hit marker; ±90 ms initial window; avoids HP and posture damage; +1 spirit energy, capped at max; damages enemy posture. |
| Full combo parry | Every hit of one enemy attack sequence parried triggers one free automatic staff counter (18 physical damage, 12 posture). A single-hit sequence qualifies. Mixed dodge/parry or missed hits do not qualify. |
| Failure | Receive the strike's HP/posture damage; guard mitigation if active. |
| Input handling | One resolved defensive attempt per strike, first input counts; hold/repeat events ignored. This is an anti-spam implementation default, not a stamina or extra cooldown system. |

Attacks are telegraphed through readable anticipation poses, weapon movements and audio; a subtle visual impact cue is optional. Timing uses simulation timestamps, not render-frame counts. No directional defense, perfect-dodge bonus, stamina, offensive timing minigames, or unparryable/undodgeable attacks. Guard is the accessible fallback, not an automatic victory button. Resolve victory immediately when no enemies remain, even during a counter; do not allow dead enemies to act.

### Weaknesses and resolution

Physical creatures favor physical damage, spiritual creatures favor spirit damage. Enemies can resist physical or spiritual damage and have different posture thresholds/multipliers. Default multiplier for resistance 0.65, weakness 1.25, neutral 1.0; tune per enemy. Spirit inspection before combat shows the actual weakness icon and descriptive hint; no numerical spoilers required. No inspection action or form switch in combat.

Defeat: restart current encounter from its saved pre-fight HP, energy, posture and world state; reset enemies and attack sequences. Avoid impossible retries: sanctuary precedes boss and major encounter clusters; provide return-to-sanctuary option on defeat as a delegated safeguard. Victory: purify enemies, persist encounter resolution, remove combat UI and restore exploration at safe position. No automatic full healing after battle.

## GD-08 — Abilities and progression

Story-based unlocks, no XP, skill tree, equipment, inventory or loot. One ceremonial staff throughout. Only maximum health and maximum spirit energy receive permanent increases, at authored story milestones. Posture and damage statistics are fixed except balancing changes.

| Technique | Unlock | Proposed cost/effect |
|---|---|---|
| Spirit Strike | First combat/tutorial | 2 energy; 22 spiritual HP, 8 posture; single target. |
| Spirit Barrage | Chapter 2 opening | 3 energy; 3 hits of 11 spiritual damage to one target, 9 total posture. |
| Soul Fracture | Chapter 2 midpoint | 3 energy; 12 spiritual HP, 35 posture; single target. |
| Ultimate (working name: Passage of Souls) | Chapter 3 sanctuary | Requires full energy and consumes it; 65 spiritual HP, 25 posture to one target; cinematic but short. |

Energy recovers exclusively through successful parries and sanctuaries. Proposed milestone upgrades: Chapter 2 +20 max HP, Chapter 3 +2 max energy; increase current value by the gained capacity, then sanctuary can fully restore. Tutorial unlocks are deterministic. All attack values are starting balance targets; do not add additional powers without revising scope.

## GD-09 — Enemies and bosses

Origins: corrupted spirits and folklore-inspired supernatural creatures. Three regular types, one elite type and one boss. All share a common combat interface, telegraph timeline and purification outcome. Patrol on bounded tracks with natural idles. Only authored encounters; average approximately one encounter per 2–3 minutes of intended play, not a spawn timer.

| Enemy | Nature / archetype | Proposed HP / posture | Attack patterns | Weakness |
|---|---|---|---|---|
| Reed Warden | Physical folklore construct; balanced | 42 / 35 | Single sweep, later two-hit swing | Physical; spiritual resistance |
| Ribbon Wisp | Corrupted spirit; swift | 36 / 30 | Fast two-hit and three-hit attacks | Spiritual; physical resistance |
| Hollow Ox | Physical folklore creature; heavy | 65 / 45 | Delayed stomp, heavy double swing | Physical and posture |
| Bell Sentinel | Elite corrupted spirit; heavy/balanced hybrid | 100 / 55 | Delayed bell strike, three-hit sequence | Spiritual and posture |
| Keeper of the Crossing | Corrupted guardian spirit; final boss | 165 / 70 | Handcrafted two-phase attacks | Spiritual; posture vulnerability |

Boss: cinematic introduction; phase 1 teaches alternating single/delayed strikes and short combinations; phase 2 starts at 50% HP, introduces longer combinations and altered but consistently readable timing. No summons or new combat rules. Phase change uses a short transition outside reactive input windows. Defeat uses a cinematic purification sequence. All defeated hostile creatures are purified/released, not conventionally killed; visual treatment is unraveling ink and rising ribbons of light. Folklore creatures may have physical forms but their hostility is spiritual corruption, making purification consistent.

Attack damage defaults: regular 10–16 per strike, heavy 18–22, boss 12–20; combos have lower per-hit damage. Start with deterministic patterns and tune through playtesting; no random timing or feints required. Multi-enemy fights use sequential enemy actions and clear active-attacker cues.

## GD-10 — Environmental puzzles (delegated)

Use a small vocabulary of reusable puzzle components. Handcraft solutions and placement; randomize only noninteractive decoration. Each mandatory puzzle should take 30–90 seconds after the relevant mechanic is taught. Avoid lengthy backtracking and precise timing while in spirit form.

| ID | Puzzle | Implementation and solution |
|---|---|---|
| PUZ-01 | Weighted gate | Push or pull a block onto a pressure plate; gate opens while plate occupied. Introduces physical manipulation. |
| PUZ-02 | Veiled crossing | Project to reveal a hidden route and activate its spiritual anchor; an ethereal bridge becomes physically traversable after return. |
| PUZ-03 | Sealed shrine | Spirit passes through a marked wall to activate a latch; body remains behind, then crosses opened doorway after return. |
| PUZ-04 | Tether geometry | Move a physical block to reach a safe projection position closer to a distant switch; project, activate it, return. The tether cannot be bypassed by repeated toggling. |
| PUZ-05 | Twin seals | Two spiritual mechanisms within overlapping reachable areas; activate one from each physical staging area, then pass through the gate. Both switches persist; no timed race. |
| PUZ-06 | Hidden memory | Optional alcove revealed in spirit form; activate the memory glyph to unlock a short environmental vignette or text fragment. No stat reward. |

All switches, gates, bridges and movable blocks use explicit IDs and state. Gate closure cannot crush or trap the courier; delay closure while occupied. Blocks have reset positions, and restart checkpoint restores a solvable state. Puzzle feedback: ink pulse, distinct chime and a camera reveal of changed geometry. Hints appear after inactivity or on explicit help request, first as a nudge then a direct hint. Spirit-only barriers, timed puzzles, freeform physics and procedural puzzle generation are out of scope.

## GD-11 — Narrative and storytelling (delegated)

### Story premise and arc

The courier follows his sister Mara's trail of knotted ribbons through a series of abandoned crossings. A guardian responsible for opening the final crossing has become corrupted by the grief of souls unable to continue. The courier's journey is simultaneously a search and a fulfillment of his duty. The story ends with the courier purifying the guardian and finding Mara's spirit at the crossing. He cannot bring her back to ordinary life; he guides her onward, accepting the loss rather than abandoning his duty. This is a proposed single ending and may be revised before content lock.

| Beat | Delivery |
|---|---|
| Opening | A quiet riverbank; a familiar ribbon catches on the staff. A brief line establishes the search and the courier's duty. |
| Chapter 1 | First memory shows Mara teaching him a ribbon knot; tutorial purification demonstrates what a courier does. |
| Chapter 2 | Memories reveal Mara reached the crossing before it closed; visual signs of trapped souls establish the guardian's corruption. |
| Chapter 3 | The courier reaches the guardian, purifies it, and opens the final passage. |
| Ending | Reunion with Mara, farewell and passage across the river; camera pulls back as dawn-colored light returns. Credits and replay option. |

Use environmental storytelling, short optional memories and compact in-engine scenes. No branching dialogue, dialogue trees, cutscene video files, extensive lore encyclopedia or narrative choices. Aim for 250–450 words of mandatory text, skippable dialogue with readable subtitles. No requirement for voice acting; a handful of voiced lines is optional if time permits. The player always understands their next physical objective even when the larger mystery remains unresolved.

## GD-12 — Artistic direction (delegated)

### Visual language

A living ink-and-gouache illustration rendered with simple 3D geometry. Strong silhouettes, uneven-looking ink edges where cheap to achieve, flat manually shaded colors, atmospheric depth, restrained surface detail. Beauty comes from deliberate composition, color relationships and motion rather than high polygon counts or realistic lighting. Folklore motifs are original and consistent across architecture, clothing and spirits.

| Region | Palette (starting hex values) | Motifs |
|---|---|---|
| Ribbonbank | sky #E8D9BA, foliage #7E9076, stone #A89878, ink #302E34 | reeds, stone steps, paper ribbons, water, ferries |
| Veiled Grove | sky #A9B8B8, foliage #4F7473, stone #7C8588, ink #253238 | tall trees, roots, shrine gates, hanging bells |
| Crossing Above | sky #D8C7C8, stone #89809C, light #F5DDA2, ink #383046 | tall pillars, suspended bridges, monumental gate, drifting souls |

Spirit layer: muted physical world, pale cyan/violet translucent geometry, warm gold soul markers. Do not encode critical information exclusively by color; distinguish physical/spiritual objects via outline patterns, symbols and transparency. Use visible body silhouette and tether thread. UI uses off-white text on dark translucent panels. Avoid excessive bloom, flashing or obscuring important silhouettes.

### Procedural drawing system (from supplied background concept)

Implement a Drawing helper recording `face(points,color)` and `line(points,width)`, with box, cylinder, ellipsoid, rock, tree and roof primitives. Use unlit flat color materials with selected light/mid/dark face shades. Apply polygon offset to fills where necessary to prevent z-fighting with ink. Rounded objects can use inverted-hull backface outlines; use selectively to control cost. For large batches use explicit ink geometry and merged fills. Prefer stable geometry over per-frame mesh reconstruction.

Coordinates: X scroll, Y vertical, Z depth. Perspective camera looking along depth axis creates natural parallax. Suggested initial depth bands: foreground +3, gameplay 0, near -10, middle -40, far -150. These are starting values from the source, not fixed constraints. Increase atmospheric fade toward sky, reduce detail, line thickness and opacity with depth. Use fog/color interpolation consistently. Near/middle/far chunks start at widths 20/60/200 units; seed by layer and chunk index so revisits are identical. Compute visible bounds from camera frustum at each depth, preload adjacent chunks, release distant geometry and materials safely. Batch by material/ink style; instancing is suitable for repetitive vegetation. Do not unload gameplay objects or active combat scenery.

Asset generators in priority order: terrain/stone ledges, reeds/grass, trees/roots, rocks/cairns, shrine/gate/pillar, ribbons/bells, mountains/ridges, water. Build only variants needed by the three chapters. Optional effects: clouds, drifting leaves, motes, swaying plants, subtle water animation. Avoid building generic house or city systems unless scene requires them. Foreground must never hide important player/enemy animations; fade or move obstructing foliage in combat.

### Characters and animations

Stylized articulated 3D models with clear staff silhouette; simple layered clothing and expressive posture. Share rig/animation utilities where anatomy permits. Required courier clips: idle, run, jump/fall/land, ledge grab/climb, push/pull, project/return, combat idle, light/heavy attack, spirit cast, guard, dodge, parry, hit, stagger, defeat. Enemy minimum: idle, patrol, telegraph, strike, hit, stagger, purification; use data-driven variations. Boss phase change and finale may reuse existing motions with effects. Prioritize readable poses and contact timing over animation complexity. Use hitstop (~60 ms), short trails, restrained camera shake and ink particles for impacts; freeze or compensate combat clock during hitstop so input timing remains fair.

## GD-13 — Level design and world structure (delegated)

Linear, authored route with optional short alcoves, three chapters and six encounters. No open world or random playable terrain. Use scenic landmarks to indicate progress. All critical puzzle geometry is hand placed. Target duration is an estimate requiring playtesting; if combat runs long, reduce HP or encounter repetition rather than remove readability.

| Chapter | Content | Encounter plan | Target |
|---|---|---|---|
| 1 — Ribbonbank | Opening, movement tutorial, weighted gate, projection tutorial, veiled crossing, optional memory, sanctuary | Reed Warden; Ribbon Wisp | 4–5 min |
| 2 — Veiled Grove | Sealed shrine, tether puzzle, optional memory, skill unlocks, scenic reveal, sanctuary | Hollow Ox; Warden + Wisp; Bell Sentinel | 6–8 min |
| 3 — Crossing Above | Twin seals, final sanctuary, boss reveal, farewell | Keeper of the Crossing | 5–7 min |

The approximately 2–3 minute encounter cadence is an average, not a rigid interval. First enemy teaches dodge then parry with one easy telegraph, second teaches spirit damage, heavy enemy teaches delays and posture, multi-enemy encounter teaches targeting and sequential actions, elite prepares boss combinations. Provide tutorial text in context, not a long manual. Sanctuaries before Chapter 2 major fights and final boss ensure viable health/energy. Each major puzzle and fight has a safe approach and an authored camera framing zone. Optional secrets must not gate completion.

## GD-14 — Camera and cinematic presentation (delegated)

Exploration perspective camera initial position relative to player `(x + lookAhead, 2, 12)` and target `(x + lookAhead, 1.5, 0)`; smooth damping, horizontal lead in movement direction, limited vertical tracking. Spirit camera follows projected position but keeps tether context where practical. Use scene-specific camera volumes for wide vistas and landmark reveals. Respect viewport aspect ratio.

Combat transition: stop exploration controls, record camera state, stage actors on authored nearby ground positions without visible teleport, orbit to a three-quarter view over approximately 0.8–1.2 seconds, then enable combat menu. Camera should show player, active attacker and relevant targets; avoid scenery collision. Author safe camera path and fallback side angle per encounter. Attack emphasis uses small controlled dolly/zoom; no cuts during reactive timing. Counter/ultimate effects may use brief cinematic emphasis after input resolution. Victory purification plays, then camera restores exploration smoothly. Defeat restart should not replay long intros; allow skipping narrative cinematics. Pause locks both camera and battle timeline. Offer reduced motion (no shake, shorter/simpler transitions).

## GD-15 — Audio and music (delegated)

Use locally bundled compressed audio; no runtime AI calls. Original or appropriately licensed music and effects, including generated assets only if terms permit. Maintain asset provenance log. Score: sparse melodic instrumental exploration, subtle combat percussion and strings, quiet emotional finale. Use crossfades rather than complex adaptive orchestration. Region ambience: water/reeds, wind/bells, distant ethereal tones. Key cues: footsteps, jump/land, block scrape, projection/return, tether limit, switch, gate, attack anticipation, strike, successful parry/dodge, counter, stagger, spirit cast, purification, sanctuary and UI. Parry cue should be particularly crisp and satisfying; audio complements visual tells but cannot be required to play. Browser audio starts only after user gesture. Separate master/music/SFX volume and mute; pause audio on game pause where appropriate. Optional licensed/generated voice only after core game is complete.

## GD-16 — UI and UX (delegated)

### Controls (proposed defaults)

| Input | Exploration | Combat |
|---|---|---|
| A/D or Left/Right | Move | Menu/target navigation |
| Space | Jump/climb | Dodge during enemy attack |
| W/S or Up/Down | Climb / spirit vertical motion | Menu navigation |
| E | Interact; hold for push/pull | Confirm selected action/target |
| Q | Project or return | Parry during enemy attack |
| Mouse | Menus | Select action and target |
| Esc | Pause | Pause |

Use contextual prompts and a mode indicator; do not allow exploration actions to leak into battle. Bindings may be remappable if time allows; keyboard and mouse must both support menus. Combat menu offers Light, Heavy, Spirit (submenu), Guard. Display costs and disabled reasons. Show health, spirit energy, posture, enemy HP/posture and active attacker; show inspected weakness icons only when discovered. Defensive prompts appear during enemy phase, not as mandatory distracting overlays. Clear feedback: missed, dodged, parried, counter, stagger. Optional wider timing setting (e.g. dodge ±250 ms/parry ±140 ms) and reduced motion; these are delegated accessibility additions. Settings include sound sliders, text readability and fullscreen where supported.

Main menu: Play/Continue if save exists, Settings, Credits. Pause: Resume, Settings, Restart checkpoint (confirm), Main menu. Defeat: Retry encounter, Return to sanctuary. Ending: credits and replay. Save checkpoint/progression locally using versioned localStorage, with graceful fallback to in-session play if unavailable. Do not store sensitive data or add login/analytics. Support resize without stretched UI, clipped menus or gameplay changes; pause safely on tab blur to prevent missed defense inputs. Test at all supplied target resolutions.

## GD-17 — Technical architecture (delegated)

Recommended fresh project: Three.js + TypeScript + Vite, custom constrained 2D collision and animation state machine, HTML/CSS UI, Web Audio or HTML audio. This matches the proposed procedural-art implementation and static browser deployment. No external services needed. Bundle all runtime assets and libraries locally. Do not reuse a pre-existing game or its game-specific systems; general-purpose libraries and licensed assets only as allowed by the supplied rules.

### Suggested module boundaries

```text
src/
  main.ts                 bootstrap and application loop
  core/                   clock, input, events, state machine, save
  render/                 scene, camera, drawing, materials, effects
  world/                  levels, chunks, generators, collision, puzzles
  player/                 movement, projection, character rig
  combat/                 encounter, turns, timing, damage, abilities, AI
  content/                chapter data, enemy definitions, story, tutorials
  audio/                  music and SFX
  ui/                     menus, HUD, settings, dialogue
assets/                   bundled audio/fonts/textures if needed
index.html
```

Use explicit application states `MENU`, `EXPLORE_PHYSICAL`, `EXPLORE_SPIRIT`, `COMBAT_ENTER`, `PLAYER_TURN`, `ENEMY_TURN`, `COMBAT_EXIT`, `DEFEAT`, `CINEMATIC`, `PAUSED`, `ENDING`. Only one gameplay controller owns input at a time. Fixed simulation timestep (e.g. 60 Hz) with bounded catch-up; separate render interpolation; monotonic clock for input timestamps. Suspend simulation on pause or visibility loss. Keep combat hit markers authored as data and synchronized with animation. Use entity IDs and stable target order; avoid relying on scene meshes for game logic. Collision uses simple swept AABBs/platform checks, not expensive full 3D physics. Checkpoints serialize progression, puzzle states, resolved encounter IDs and resources; combat retry uses an in-memory pre-encounter snapshot.

Suggested data contracts: `AttackDef {id, damageType, hpDamage, postureDamage, energyCost, hitMarkersMs, animationId}`, `EnemyDef {id, maxHP, maxPosture, multipliers, attacks, pattern}`, `EncounterDef {id, actors, trigger, staging, camera, intro, outro}`, `PuzzleDef {id, components, initialState, activationRules}`, `ChapterDef {id, geometry, checkpoints, encounters, puzzleIds, storyBeats}`. Runtime distinguishes actor state from immutable definitions. Test damage/guard/parry/dodge/counter, stagger, energy cap, turn advance, target death, phase changes, tether bounds, persistence and reset logic independently of renderer.

Performance: merge static geometry by chunk/material, instance repeated foliage, pool particles, cap device pixel ratio (e.g. 1.5), avoid unnecessary real-time shadows and postprocessing, dispose unloaded GPU buffers, throttle decorative animation as needed. Measure frame time and memory with browser tools; target at least 45 FPS at 1080p and under 1.2 GB peak memory, with under 50 MB first-frame downloads and playable within 10 seconds (jam targets, not guaranteed). Ensure first frame renders locally without server calls. Build with Vite, verify dist/index.html and relative asset paths on static server. Do not expose API keys.

## GD-18 — Development scope and schedule (delegated)

Time available: approximately six days from Dec 13 to Dec 18. Complete core experience before optional polish. The schedule is aggressive; combat animation/timing and camera staging are the highest risks. Each day ends with a runnable build and a short regression check.

| Date (PT) | Deliverable | Exit criterion |
|---|---|---|
| Dec 13 | Technical foundation and one encounter | Move/jump/project/return; one enemy; camera transition; selectable attacks, dodge/parry, retry and victory work end-to-end. |
| Dec 14 | Combat and visual vertical slice | All core resources, guard, posture, counter, energy, targeting, core staff animations; one polished environment and first puzzle. |
| Dec 15 | Reusable content systems | Enemy archetypes and boss pattern framework, all spirit attacks/unlocks, puzzle components, chunk generators, sanctuary and save. |
| Dec 16 | Complete route | Three chapters, six encounters, five mandatory puzzle types, story beats, ending and credits; playable beginning to end. |
| Dec 17 | Polish and submission preview | Audio, readable telegraphs, accessibility, camera and performance passes; test private preview and publish a valid version if ready. |
| Dec 18 | QA and final publish | Fix blockers only, verify latest published build before 11:59 pm PT; do not depend on final-hour uploads. |

### Priority and contingency

P0: one complete loop, projection constraints, physical puzzles, alternating combat, parry/dodge/counter, spirit attacks, posture, purification, sanctuary/retry, boss and ending, static web build. P1: approved full enemy/ability scope, three distinct regions, optional memories, polished art/camera/audio and accessibility. P2: extra decorative variants, voice lines, remapping, additional scenic effects. P1 includes approved features and must not be silently dropped. If behind schedule, first cut P2, simplify geometry and animation variants, shorten scenes, reduce optional content; if approved features must be removed, explicitly document deviations and obtain user approval when possible. Do not submit a prototype with no ending.

### Jam compliance (from user-supplied summary, not independently verified)

Solo entry, original game built during jam, all material owned/licensed, complete desktop browser experience, keyboard and mouse, static files with root index.html, responsive window, no login/payments/ads/tracking/API keys in client. Hard limits: 4 GB packed, 5 GB unpacked, 25,000 files, max compression ratio 200:1, no absolute archive paths/traversal/symlinks; something renders within 30 seconds. Test 1920×1080, 1366×768, 2560×1440, 3440×1440, 1024×640. Choose Action & Adventure as proposed primary genre (confirm at submission). Upload via official workflow, test private preview, publish before deadline; private preview alone does not count. Retain source history and licenses. Verify official rules at https://opengame.io/rules and jam page https://opengame.io/jam before submission. Optional Chroma submission by Jan 7, 2027 per supplied summary.

## GD-19 — Consolidated acceptance checklist

- [ ] Fresh project, original content, documented licenses and no reused game-specific systems.
- [ ] Cinematic side-scroller with coherent three-dimensional world, ink art and natural perspective parallax.
- [ ] Walk/run, jump, ledge climb, push/pull and contextual interaction function without softlocks.
- [ ] Spirit body remains stationary; free flight, tether, designated obstacle permeability, hidden paths, switches and instant return work; no time/energy drain.
- [ ] Optional encounters, secrets and memories are discoverable without blocking critical path.
- [ ] Physical and spiritual enemy weaknesses can be inspected before battle; no combat form switching.
- [ ] Visible enemies patrol/idle; single and multiple encounters transition within same world and return seamlessly.
- [ ] Alternating player/enemy turns, automatic offense, light/heavy/spirit/guard actions, targeting and sequential enemy attacks are correct.
- [ ] Dodge/parry timing works independently of FPS; success negates damage; full parried sequence triggers one counter; parries replenish spirit energy.
- [ ] Health, spirit energy and posture work, including stagger and resistance; no extra stamina or offensive input minigames.
- [ ] Story unlocks three spirit attacks and full-energy ultimate; health and energy upgrades; one staff; no inventory/gear/XP.
- [ ] Three regular enemy types, one elite, one two-phase boss with distinct patterns; all defeated enemies purified.
- [ ] Defeat retries encounter correctly; sanctuaries restore and save; checkpoints never softlock.
- [ ] Five mandatory puzzle types and optional memories, three chapters, approximately six encounters, complete personal narrative and ending.
- [ ] Combat camera keeps telegraphs visible; transitions, audio, HUD, subtitles, pause and settings function.
- [ ] Browser resize, focus loss, reload, save recovery, keyboard/mouse and static hosting tested.
- [ ] Performance measured against jam targets; no critical console errors or missing assets.
- [ ] Private preview tested and final entry published before deadline.

## Source basis and implementation notes

1. `Idea for the background(1).md`: source for procedural drawing primitives, polygon offset, inverted hull, flat shading, perspective parallax, depth bands, atmospheric fading, seeded chunks and batching. This specification adds project-specific art and implementation defaults.
2. `OpenGame Jam Rules(1).md`: supplied summary compiled December 12, 2026; source for deadline, eligibility, browser/build requirements, AI/existing material restrictions, judging and publishing workflow. Official rules take precedence; not independently verified here.
3. Design conversation: user's explicit GD-02–09 selections and approved pre-combat spirit inspection clarification; delegated GD-10–19 decisions and implementation defaults are marked above.

**Open tuning items:** final title and names, exact camera distances, jump physics, hit timing, damage and costs, art palettes, playtime, and performance must be validated in the vertical slice. Do not treat proposed numerical values as playtested balance. No code, assets or runtime build are included in this design document.

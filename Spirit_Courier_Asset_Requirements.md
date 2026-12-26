# Spirit Courier — Asset Requirements from the Art Bible, Animation Spec and Concept Board

Version 1.0 · 13 Dec 2026 · Compares `Spirit_Courier_Art_Bible.md`, `Spirit_Courier_Combat_Animation_Spec.md` and `Mythic Courier Across Sacred Realms.png` against the build at commit `48568f3`.

**Status key:** **Have** = in the game now · **Partial** = exists but short of the spec · **Missing** = not built.
**How made:** **Code** = procedural geometry/animation in TypeScript (the art bible's own pipeline; no model files) · **11L** = ElevenLabs sound generation · **File** = a small image/font file · **You** = needs a decision or an outside tool.

Most "assets" here are code, not files: the art bible asks for procedural ink-and-gouache geometry, and says not to import concept art as scenery.

---

## 0. Decisions

**Decided 13 Dec 2026:**
- **D1:** keep the conical hat. (A generated, Blender-rigged courier was tried on 13 Dec and rejected; the code-built 3D courier with hat and indigo coat stays.)
- **D2:** follow the art bible. Lanterns, shrine gates and the skyline use invented forms (split arches, pierced-oval stones, double-loop knots); no torii, tōrō or pagoda.
- **D3:** add the seasonal accents: red-leaf tree (C1), white ground flowers (C2), blossom branches (C3).
- **D4:** keep the Day 4 tested enemy values (Ox 115, Sentinel 160, Keeper 210); the spec's numbers are superseded.
- **D5:** music comes from the creator later; the engine only needs music hooks and a Music volume.

The original questions:


| # | Question | Why it matters |
|---|---|---|
| D1 | **Courier's hat.** The game's courier wears a wide conical hat. The concept board and art bible show bare, short dark hair. Keep the hat or match the board? | Changes the courier's main silhouette in every scene. |
| D2 | **Real-world shrine look in the concept board.** It shows torii-style gates, Japanese stone lanterns (tōrō) and a hilltop pagoda/castle. Art bible §1 says to avoid recognizable real religious iconography and use invented split arches and double-loop knots. Follow the bible (redesign these as invented forms) or the board? | Affects the C1 lantern, C2 shrine gate and the C1 skyline. This list follows the bible: invented split arches and pierced-oval lanterns. |
| D3 | **Seasonal foliage.** The board adds red maple leaves (C1), white ground flowers (C2) and blossom branches (C3); none of these are in the bible's palettes. Add them as accents? | Pure accent work; cheap either way. |
| D4 | **Enemy numbers.** Spec §5 lists Ox 65 HP, Sentinel 100, Keeper 165. Day 4 balance testing set Ox 115, Sentinel 160, Keeper 210. Keep the tested values? | Not an asset, but spec §15 says to record a design revision rather than change values silently. |
| D5 | **Music.** The spec asks for exploration/combat tracks with a 0.8 s crossfade. The connected ElevenLabs connector is sound effects and speech only; music needs the full ElevenLabs connector (Settings → Connectors) or another source. | Gates all of section 8.2. |

---

## 1. Courier (art bible §7, spec §6–8)

| Asset | Status | How | Notes |
|---|---|---|---|
| Rig hierarchy: pelvis → torso → head; shoulders → upper arm → forearm → hand; thigh → shin → foot | Partial | Code | Current rig is simpler (leg, torso, staff arm). Spec wants separate forearm/shin joints for gait angles and staff grips. |
| Costume: indigo/charcoal coat with hem and sleeve panels, sage trousers, wrapped boots, utility sash | Partial | Code | Coat, sash and ribbon exist. Add hem panels for secondary motion; concept also shows a scarf and patterned coat trim (spiral motif). |
| Head: short dark hair under the conical hat, simple brow/nose/eyes | Partial | Code | D1: hat stays. |
| Staff: pierced oval stone head in a split wooden fork, vermilion ribbon | Partial | Code | Ribbon exists; head shape to match the oval ring in the concept. |
| Spirit double: same silhouette, pale cyan/lavender, broken/doubled contour | Partial | Code | Translucent spirit exists; add doubled outline. |
| Body stays kneeling while projected | Missing | Code | Body currently freezes standing. |
| Tether: thin luminous thread, moving dashes near the limit, non-colour pulse at the limit | Partial | Code | Gold line exists. Concept shows a cyan flowing thread. Add dashes and limit pulse. |
| Exploration clips: idle breathing, walk, run, jump, rise/fall, land, ledge grab, climb, push/pull | Partial | Code | Walk/run/jump/hang/climb/push states exist. Add **land squash**, **idle breathing**. |
| Exploration clips: interact reach, project (kneel + separate), return, sanctuary bow, void-recovery fade, farewell | Missing | Code | 6 clips. |
| Combat clips: light, heavy, cast, guard, dodge, parry, hit, stagger, counter | Have | Code | Already timed to combat events. |
| Combat clips: distinct Barrage (3 beats), Soul Fracture brace, Ultimate (staff rises, threads converge), defeat kneel, victory exhale, combat idle loop | Missing | Code | Currently reuse the cast pose. |

## 2. Mara (art bible §7)

| Asset | Status | How | Notes |
|---|---|---|---|
| Spirit-form Mara for the ending (cream/clay clothes, vermilion double-loop ribbon, restrained gold edge) | Partial | Code | Ghostly courier-rig Mara exists in the ending. Needs her own hair/clothes/ribbon so she reads as the sister, not a copy. |
| Memory vignettes: 2–3 flat translucent silhouettes per memory | Missing | Code | Memories are text cards now. 3 vignettes (C1, C2 X75 "Mara reaching the crossing", C3). |
| Reunion and farewell poses (hand extended, walk onward) | Partial | Code | Walk-away exists; add reunion pose. |

## 3. Enemies (art bible §7, spec §6 and §9)

All five builders exist (`buildWarden`, `buildWisp`, `buildOx`, `buildSentinel`, `buildKeeper`) with a shared lean/arm/lunge pose. The spec asks for per-creature rigs and per-attack tells.

| Enemy | Model work | Pose/animation work | Status |
|---|---|---|---|
| Reed Warden | Bundled-reed body, forked wooden shoulders, flat oval mask, reed staff, charcoal seams | Torso twist 30° and cross-body draw for sweep; reverse shoulder windup for double; reeds bend on hit | Partial |
| Ribbon Wisp | Floating spindle of folded cloth around a dark oval core; 3–5 segment ribbon tails | Tail sine float; core shrinks ~15% and tails coil before each lash; tails droop on stagger | Partial |
| Hollow Ox | Low bark-and-stone quadruped, hollow chest aperture with threads, blunt horns, big hooves | Four two-joint legs; weight onto three legs, hoof lift and held pose before stomp; head arc for horn swings; radial dust at stomp | Partial |
| Bell Sentinel | Bell torso on a pivot, jointed branch arms, oxidized teal/bronze | Bell tilts 25° and pauses before each toll; three separate windups on the triple | Partial |
| Keeper of the Crossing | Layered mantle segments, split-arch head crest, long staff | Mantle lift, held overhead windups; phase 2 expanded mantle with dark threads | Partial |
| Corruption threads (all) | Charcoal-purple tangled bands, not red eyes or gore | Visible while hostile; unravel on purification | Missing |
| Purification (all) | Ink unravels, pale gold ribbons ascend; 1.2 s regular, 2.5 s boss | Replaces the current motes | Partial |
| Active-attacker marker (multi-enemy) | Subtle outline or ground marker | — | Missing |

## 4. Environment — shared kit (art bible §3, §8, §12)

| Asset | Status | How | Notes |
|---|---|---|---|
| Terrain: stone cap, side, step, ledge, gap, raised slab, bridge, 3 shades per material | Partial | Code | Exists as flat slabs. Concept adds **stone-block seams** and **moss on top caps**. |
| Double-loop knot motif generator (carved, glowing, crest versions) | Partial | Code | Used on switches; concept puts it on bridge abutments, gate crests and pillars. |
| Split-arch generator (shrine gates, sanctuaries, final gate) | Partial | Code | `shrineGate`/`bellGate`/`crossingGate` exist; unify into one parametric arch. |
| Stone lantern, invented form (pierced-oval window, paired stones) | Missing | Code | See D2; replaces the board's tōrō. |
| Ribbon flags / banners (tattered cloth on poles and pillars) | Partial | Code | `ribbonPost` exists; concept has long trailing banners in all three chapters. |
| Sanctuary kit: paired cairn, hanging cloth, gold double-loop light, 4 placements | Partial | Code | Cairns exist; add steady gold double-loop light and rest ring. |
| Puzzle kit grammar: block grip grooves + base track, recessed oval plate with glyph, gate on rails, dashed spirit-bridge edges | Partial | Code | Function exists; add the bible's grooves, glyph and rail details. |
| Foreground framing that fades when it covers actors | Partial | Code | Foreground layer exists; check fade-on-overlap. |
| Paper-grain overlay (optional) | Missing | File | One small tiling texture (P2). |

## 5. Environment — per chapter (art bible §4–6, concept board)

### C1 Ribbonbank

| Asset | Status | Notes |
|---|---|---|
| Reed beds, cairns, ribbon posts, ferry silhouette, hills | Have | `reeds`, `cairn`, `ribbonPost`, `ferry`, `hill` |
| Silver pampas-grass plumes (concept foreground and banks) | Missing | Instanced, with sway |
| Overhanging red-leaf tree with tied ribbons (foreground frame at the opening) | Missing | D3 |
| River water reflection strokes, illustrated plane | Partial | River layer exists; add offset reflection strokes |
| Pale sun disc and hazy far shore | Missing | Simple far-layer shape |
| Veiled crossing: broken span with carved knot abutments; cyan dashed ghost bridge | Partial | Ghost bridge exists; concept look is cyan dashed blocks |
| Distant hilltop structure (concept pagoda) | Missing | Invent a non-pagoda form per D2, or omit |

### C2 Veiled Grove

| Asset | Status | Notes |
|---|---|---|
| Giant trunks (3 profiles), arching roots | Partial | `trunk`, `rootArch`; concept roots are much larger and mossy |
| Hanging bronze bells on branch arches | Have | `bellGate`; concept also hangs bells from branches |
| Shrine split-arch with knot crest, hanging red cloths, stone steps | Partial | `shrineGate` exists; add crest, cloths, steps |
| Trapped souls: pale gold translucent figures and ribbon forms in the canopy (X77–86 vista) | Missing | Non-interactive; concept shows one inside a gold ring |
| White ground flowers and ferns | Partial | `fern` exists; flowers per D3 |
| Teal mist bands by depth | Have | `mistBand` |

### C3 Crossing Above

| Asset | Status | Notes |
|---|---|---|
| Pillars, walkways, lanterns | Have | `pillar`, `walkway`, `lantern` |
| Arched stone bridge spans (arches underneath walkways) | Missing | Concept's main structure |
| Tall rock spires rising from a cloud sea | Missing | Far/mid layers |
| Layered cloud sea below the walkways | Partial | `cloud` exists; concept fills the lower frame |
| Monumental final gate as a broken split ring (two halves) with knot at centre, steps up to it | Partial | `crossingGate` exists; reshape to the ring form |
| Drifting gold soul ribbons moving toward the gate | Missing | Ambient motion (P1) |
| Pillar knot carvings and long banners | Missing | Use the shared motif and banner kits |
| Blossom branch foreground frame | Missing | D3 |

## 6. Effects (art bible §9, spec §11)

| Effect | Status | Notes |
|---|---|---|
| Physical strike: ivory arc + ink flecks | Have | `slash` + `burst` |
| Spirit Strike: one clean cyan arc | Partial | Bolt exists; add the arc |
| Barrage: three distinct short ribbons | Partial | Same bolt ×3 |
| Soul Fracture: angular broken-ring burst | Partial | Gold slashes + pulse; add broken ring |
| Passage of Souls: converging gold threads, broad arc | Partial | 9 bolts + pulses |
| Parry: sharp crossed lines + contact spark | Partial | Gold burst only |
| Dodge: brief displaced afterimage silhouette | Missing | |
| Guard: closed semicircle that pulses on a guarded hit | Missing | |
| Stagger: broken-ring icon over the actor | Missing | Currently a text pop |
| Projection transition: duplicate separates, world desaturates slightly, spirit objects gain broken contours | Partial | Veil exists; add separation and contour change |
| Return: thread retracts, soft ring | Missing | |
| Switch activation: hollow → filled/rotated glyph | Have | Scale/rotation change |
| Sanctuary: rising gold ring | Missing | |
| Ox stomp radial dust | Missing | |

## 7. UI (art bible §11, spec §11)

| Asset | Status | How | Notes |
|---|---|---|---|
| Dark translucent panels, cream text, thin frames | Have | Code | |
| Double-loop motif on panels and title | Missing | Code/File | Small SVG |
| Weakness icons: staff (physical), knot (spiritual), cracked ring (posture) | Partial | File (SVG) | In-world glyph exists; HUD icons missing |
| Posture as a segmented bar or ring | Partial | Code | Plain bar now |
| "Space Dodge / Q Parry" prompt during enemy attacks (and controller glyphs) | Partial | Code | First-fight tip only; spec wants it on every enemy attack |
| Licensed font | Partial | File | System fonts now, which the bible allows |

## 8. Audio (spec §11)

### 8.1 Sound effects

Already made with ElevenLabs (Day 5): hit, heavy, parry, dodge, hurt, telegraph, stagger, boss phase, defeat, bolt, Passage of Souls, purify, spirit out/in, anchor, gate, block push, land, rest, memory, and three chapter ambiences.

| New sound | Source in spec | How |
|---|---|---|
| Staff swish for light/heavy (before impact) | "Staff swish/thud" | 11L |
| Airy pluck per spirit hit (Barrage needs 3 accents) | Spirit Strike/Barrage row | 11L |
| Muted guarded-hit thud | Guarded hit row | 11L (or pitch the hurt sound) |
| Per-enemy windup cues: reed rustle (Warden), cloth snap (Wisp), hoof lift + ground thud (Ox), bell hum (Sentinel), deep staff whoosh (Keeper) | "Windup: reed rustle/bell hum" | 11L, ~5 sounds |
| Layered bell crescendo for Passage of Souls | Ultimate row | 11L (current is a choir whoosh) |
| Gentle release chord for boss purification (longer than regular) | Purification row | 11L |
| Footstep variations (stone, root/wood, walkway) | — (polish) | 11L, 3 sets |
| Ledge grab / climb grunt-free cloth sound | Exploration | 11L |
| Tether at limit (thin taut hum) | Tether row in bible §8 | 11L |
| Boss intro sting | Spec §10 boss intro | 11L |

### 8.2 Music (D5)

| Track | Use |
|---|---|
| Ribbonbank exploration | C1 |
| Veiled Grove exploration | C2 |
| Crossing Above exploration | C3 |
| Combat loop (regular) | ENC-01..05, crossfade 0.8 s |
| Keeper boss theme (phase 2 variation optional) | ENC-06 |
| Reunion / farewell + credits | Ending |

Engine work: separate Master / Music / SFX volumes (spec §11). The pause menu has one volume today.

---

## 9. Suggested order (P0 first, cut from the bottom)

1. ~~Decisions D1–D5~~ (done).
2. **P0 readability:** per-enemy windup poses (section 3), stagger/guard/dodge effects (section 6), attack prompt on every enemy turn (section 7), windup sounds (8.1).
3. **P0 world look from the concept:** stone seams + moss caps, knot motif everywhere, C3 arched spans + cloud sea + split-ring gate, C2 shrine arch + trapped-soul vista, C1 pampas grass + water strokes.
4. **P1 story:** Mara's own model, kneeling projection pose, memory vignettes, purification ribbons, boss purification chord, music.
5. **P2:** foliage accents (D3), footsteps, paper grain, cloth secondary motion, blossom/leaf foreground frames.

With 5 days left before the 18 Dec deadline, items 2–3 fit Day 6 alongside QA; item 4 partly; item 5 only if time remains.

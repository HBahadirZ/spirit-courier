# SPIRIT COURIER — Art Direction & Environment Bible

Version 1.0 • Companion to Spirit_Courier_GDD.md and Spirit_Courier_Level_Beat_Sheet.md

## 1. Art direction mandate

**A living ink-and-gouache illustration built from real 3D geometry.** The player should feel as though they are walking through a beautifully illustrated book of invented folklore. The world is beautiful, melancholic, mysterious and otherworldly, but never uniformly dark. Its emotional journey moves from earthly warmth, through cool spiritual uncertainty, to a luminous farewell.

This is a production specification, not a claim that assets are implemented. The three chapters, character roles, puzzle positions and encounters follow the existing GDD and beat sheet. Additional costume, creature, composition, palette and asset details below are proposed art decisions; they can be refined without changing approved gameplay.

### Visual pillars

- **Ink defines form:** clean, purposeful dark contours with occasional angular breaks. Use heavier lines on nearby objects and characters, finer lines on interior details, and almost no lines on distant forms.
- **Gouache defines color:** opaque matte shapes, restrained hand-selected light/mid/dark face colors; no shiny plastic, photorealistic PBR or pervasive gradients. A subtle optional paper grain can unify the frame, but must not reduce readability.
- **Scale defines wonder:** small human figures against tall reeds, colossal trees and monumental crossing pillars. Every chapter contains a distinct landmark that grows in importance as the player approaches.
- **Motion defines life:** drifting ribbons, moving water, swaying reeds, softly oscillating bells and slowly rising souls. Most of the frame is calm so selected motion is expressive.
- **Composition defines emotion:** quiet negative space, intentional foreground framing and authored scenic silhouettes. Avoid dense random decoration.

Do not imitate a specific real-world sacred tradition. The visual culture is fictional: split arches, double-loop knots, pierced oval stones, cloth memorial ribbons and paired parallel lines are recurring motifs. Avoid recognizably real religious iconography. Do not use generic medieval castles, neon magic, glowing sci-fi interfaces, pixel sprites or horror gore as the default aesthetic.

## 2. Color and line system

| Use | Ribbonbank | Veiled Grove | Crossing Above |
|---|---|---|---|
| Sky | #E8D9BA | #A9B8B8 | #D8C7C8 |
| Dominant land/structure | #A89878 | #7C8588 | #89809C |
| Vegetation/secondary | #7E9076 | #4F7473 | #B2A5B9 |
| Ink | #302E34 | #253238 | #383046 |
| Shadow | #716A5E | #354F55 | #60566F |
| Distant forms | #C9C5B1 | #8EA7A8 | #C3B8C9 |
| Accent | #B65D4C | #C6A878 | #F5DDA2 |

Shared accents: Mara's ribbon #B65D4C (muted vermilion); spirit edge #C3E8E8; spirit secondary #B8B2DF; soul light #F5DDA2; corruption #514459; UI cream #F2E8D5. The ribbon is deliberately rare and emotionally recognizable, not a generic interactable marker. Gold identifies souls and sanctuaries with distinct shapes; never rely on color alone.

Use approximately 60% broad atmospheric/background tones, 30% supporting masses and 10% accents as a composition heuristic, not a pixel quota. Preserve dark player and hostile silhouettes against mid-value backgrounds. For physical assets use three explicitly selected shades per material; top faces lighter, front faces medium, side/recess faces darker. Never automatically multiply every surface by the same black outline or shadow.

Proposed ink thickness at 1080p: character exterior 2–3 px, internal character details 1–1.5 px; gameplay structures 1.5–2.5 px; near background 1 px; midground 0–1 px; far silhouettes no contour. Screen values are visual targets; world-space widths need testing across camera angles. No flickering subpixel hatching. Sparse grouped strokes suggest wood grain, rock fracture or cloth folds rather than filling all surfaces.

## 3. Rendering and world construction

Three.js, TypeScript, Vite; true 3D scenery, X horizontal, Y vertical, Z depth. Physical play remains on Z=0. Perspective camera supplies natural parallax. Start with the GDD depth bands below, adjust frustum and composition per scene.

| Band | Z | Content | Treatment |
|---|---:|---|---|
| Foreground | +3 | Reeds, tree edges, posts | Sparse dark framing; fade when obstructing actors |
| Play plane | 0 | Walkable terrain, actors, puzzles | Highest contrast, clear collision silhouettes |
| Near | -10 | Trees, shrines, riverbanks, pillars | Detailed but quieter than play plane |
| Middle | -40 | Groves, ferries, ridges, crossing spans | Larger simple masses, ~40% sky blend |
| Far | -150 | Mountain and monumental silhouettes | ~80% sky blend, broad shapes, no ink |

Build a Drawing helper with face(points,color) and line(points,width); box, cylinder, ellipsoid, rock, tree, arch and roof helpers. Merge static fill geometry by palette material, batch ink, apply polygon offset where needed, and selectively use inverted-hull backface outlines for rounded hero objects. Use flat unlit materials and manually assigned shades. Use actual thickness on all structures visible from combat angles; do not rely on side-view-only cards near arenas. Distant cards are acceptable outside orbit view.

Seed decorative chunks by chapter, layer and chunk index. Initial near/mid/far widths 20/60/200 units. Determine active chunks from camera frustum including combat orbit and wide reveals; preload neighboring chunks. Gameplay geometry, switches, sanctuaries and encounter staging remain authored and persistent. Seeded scatter must not modify colliders or obscure a landmark. Use instancing for reeds, stones and recurring props, shader/transform motion for vegetation, and no per-frame geometry rebuilding. Dispose only unshared resources. Design for 45+ fps at 1080p and under 50 MB before first frame as jam targets; profile rather than assume compliance.

## 4. Chapter 1 — Ribbonbank (X0–100)

### Visual identity
A broad river basin beneath a pale cream sky. Low terraced stone paths follow water, with soft sage reed beds and distant ferries reduced to tiny dark silhouettes. Warm sandstone and dusty olive imply a place once used by travelers. Wind-blown vermilion ribbon fragments punctuate the muted environment. Shallow water is an illustrated plane with narrow offset reflection strokes, not physically simulated. Broad horizontal shapes establish calm; occasional stone waymarkers and tall grasses give vertical punctuation. The far shore is hazy and largely empty.

Foreground: sparse reed clusters and occasional cut-off stone posts. Gameplay: warm stone terraces, shallow gaps, squared ledges, block and plate with recognizable contact edges. Near: layered reed banks, cairns, low split arches, wooden ferry posts. Mid: winding river channels, small ferry silhouettes, low hills. Far: flat pale mountain silhouettes. Sky: off-white upper area, warm haze at horizon, very slow cloud shapes if time permits.

| X range | Art direction and authored composition |
|---|---|
| 0–8 | Opening on a low bank with courier small in frame; one ribbon catches on staff. Broad river and pale sky occupy most negative space. |
| 8–20 | Clean stepping terraces and a shallow gap; a worn pale top edge marks the climbable ledge. Background quiet for movement tutorial. |
| 20–34 | Weighted gate framed by paired stone posts. Movable block has two engraved grip grooves; plate is a recessed oval with matching glyph. Gate visibly rises along rails. |
| 34–48 | Reed Warden clearing; sparse flattened reeds, level ground, low backdrop. Leave open foreground depth for camera orbit. |
| 48–54 | SAN-01 at X51: low cairn with paired carved stones and hanging cloth; gold soul mote held between stones. Warm quiet framing. |
| 54–72 | Veiled crossing: obvious physical break, body staging at X57; anchor (63,2) appears as translucent knotted loop in spirit form. Bridge X60–68 gains solid stone/ink edges after activation. |
| 72–79 | Optional memory glyph near (77,3), sheltered by a leaning reed post; a short ribbon knot silhouette hints at discovery. |
| 79–93 | Ribbon Wisp clearing; stronger vertical reeds beyond arena, empty silhouette space behind Wisp; safe inspection at X80. |
| 93–100 | Path rises and the distant canopy begins to tower above river silhouettes; wider camera reveal of grove. |

Keyframe: side-view gameplay still at the veiled crossing, stationary physical courier on left bank, projected cyan spirit over broken span, tiny ferry far behind, warm ochre water and restrained ink outlines. The bridge must not look physically walkable until activated.

## 5. Chapter 2 — Veiled Grove (X0–150)

### Visual identity
A deep teal forest of immense trunks and arching roots. The path is a sequence of natural stone shelves and invented shrines. Vertical lines dominate after Ribbonbank's horizontal openness. Bells hang from branch-like archways; tangled soul ribbons collect in the upper canopy. Light appears as gaps of cool sky, not volumetric spotlight effects. The grove should feel hushed and alive, then reveal that the spiritual traffic has stopped.

Foreground: occasional trunk cross-section, root silhouettes, dangling cloth kept away from actors. Gameplay: dark-root ledges with clear light caps, squared shrine gates and deliberate platforms. Near: tall branching trunks, bell structures, piled stones. Mid: overlapping columns of trees and distant shrines. Far: softened forest ridges and glimpses of crossing pillars. Teal desaturation by depth is essential; avoid flattening the forest into a single green wall.

| X range | Art direction and authored composition |
|---|---|
| 0–8 | SAN-02 at X4 in a root alcove with gold motif; opening reveals new scale. Clear backdrop for Barrage and health unlock card. |
| 8–28 | Sealed shrine: stone wall at X18 visibly marked by split outline / permeability seam; hidden latch at (20,2). Physical doorway stays convincingly solid until opened. |
| 28–44 | Hollow Ox arena, broad root clearing with low broken cairns behind it; preserve readable silhouette and stomp contact on floor. |
| 44–68 | Tether geometry: tracked stone block X48–53, elevated staging ledge (55,3), distant switch (62,4), gate X66. Arrange branches to frame the higher route without suggesting false collision. |
| 68–77 | Optional memory near (75,3), sheltered by old hanging cloth; the projected vignette shows Mara reaching the crossing. |
| 77–86 | Trapped-soul vista: many pale gold ribbon forms caught among high branches; silhouettes layered but no extra interactive souls. Camera widens for mandatory story line. |
| 86–92 | SAN-03 at X89, bell clearing with low stone seat and distinct gold double-loop crest. Pause before gauntlet. |
| 92–110 | Multi-enemy clearing: separated Warden and Wisp staging, broad background gap, minimal foreground props. |
| 110–119 | Guardian glyph on weathered pillar introduces Soul Fracture; angular fracture motif echoes ability effects. |
| 119–139 | Bell Sentinel arena: monumental empty bell arch in background, low ground detail and generous headroom; no hanging props cross attack silhouettes. |
| 139–150 | Ridge opens onto immense distant crossing; forest frame falls away, teal fades toward lavender. |

Keyframe: courier on a narrow stone shelf under gigantic teal trees, ribbons and bells hanging in distant branches, with a shaft-shaped opening in the canopy revealing the silhouette of the final gate. Use flat mist-colored silhouette layers, not realistic light rays.

## 6. Chapter 3 — Crossing Above (X0–95)

### Visual identity
An elevated spiritual crossing suspended over an immense haze-filled expanse. Lavender-gray stone pillars and broken bridge fragments occupy a quiet rose-lavender sky. The shapes become simpler and more monumental. Drifting souls are tiny warm-gold cloth-like marks moving toward the blocked gate. No literal outer space, futuristic city, or sprawling architecture; the setting remains part of the same invented folklore. The final gate uses the same split arch and double-loop patterns introduced in earlier shrines, enlarged to almost impossible scale.

Foreground: occasional broken rail or pillar edge, very sparse. Gameplay: sturdy suspended walkways with distinct caps, thin gaps and seal platforms. Near: thick supporting columns and partially broken arches. Mid: repeated suspended spans fading in haze. Far: a vast gate silhouette and pale distant ridgelines, with a dawn-colored opening only after purification. No dense particles over floor edges.

| X range | Art direction and authored composition |
|---|---|
| 0–12 | Monumental wide reveal; courier tiny against enormous pillars. Ease back to readable movement framing. |
| 12–40 | Twin seals: staging islands near X16 and X30, glyphs at (22,3)/(36,3), gate X39. Each seal has distinct halves of a paired knot, with persistent lit state; physical path between staging points clearly indicated. Geometry must follow tested tether layout. |
| 40–48 | SAN-04 at X44: final sanctuary formed by paired upright stones and a larger gold soul light. Open sky provides quiet moment for ultimate unlock. |
| 48–60 | Quiet approach to guardian; silhouette resolves from distant mass into visible actor. Weakness glyph accessible from safe inspection position. |
| 60–80 | Keeper arena: broad flat deck, no foreground obstruction, distant pillars create monumental frame. Allow space for boss staff/limb swings and camera orbit. |
| 80–88 | Reunion with Mara: uncluttered stone terrace, warm ribbon as recognition motif, restrained dialogue framing. |
| 88–95 | Farewell: opening between pillars grows warm; Mara travels onward, souls follow. Camera pulls back, the courier becomes small again. Credits. |

Keyframe: monumental open crossing with tiny courier and golden soul ribbons, lavender pillars, delicate ink edges, huge negative space and soft amber horizon; do not depict the final gate open in the pre-boss version.

## 7. Character art and silhouette specification

### Courier
Adult human male, lean traveler proportions, modest stylization (~6–7 heads tall), short dark hair, warm neutral skin, muted indigo/charcoal layered traveling coat, sage-gray trousers, wrapped boots, small utility sash, restrained vermilion ribbon attached to the staff. These appearance choices are proposed, not fixed by earlier design. No elaborate armor or equipment slots. Face simplified with brow, nose, small eyes and distinct hair silhouette. Staff slightly taller than shoulder height, wooden shaft with pierced oval stone head held in a split wooden fork. Staff remains instantly recognizable from side and three-quarter views. Broad coat hem and sleeve panels provide simple secondary animation. Build with tapered cylinders, ellipsoids and custom low-poly cloth panels, using parented joints and opaque matte colors. Avoid tiny fingers; hands can be stylized grips.

Spirit counterpart: identical silhouette and staff, semi-transparent pale cyan/lavender body with broken/doubled contour and faint thread linking to resting physical body. Body remains at actual projection point in a seated or stable kneeling pose, not disappearing. No spirit wings or new costume; player must recognize the same person.

### Mara
Proposed younger sister appearance: family resemblance in dark hair and simple facial proportions; muted cream and clay clothing, distinctive vermilion double-loop ribbon. Memory representation uses two or three flat translucent silhouettes, not full cinematic character simulation. Final spirit form retains readable facial and ribbon cues; gold edge accent is restrained. No implication that the courier can physically retrieve her at the ending.

### Enemies
| Enemy | Silhouette and materials | Attack readability and purification |
|---|---|---|
| Reed Warden | Tall, lean humanoid of bundled reeds, forked wooden shoulders, flat oval mask, reed staff; ochre and sage with charcoal seams | Broad side sweep winds up across body; two-hit variant resets shoulder clearly. Reeds loosen and corruption threads rise. |
| Ribbon Wisp | Compact floating spindle of folded cloth strips around a small dark oval core; long tapered ribbon tails, no human limbs required | Tails compress before each fast lash; distinct recoil between hits. Ribbons unwind into a pale gold knot. |
| Hollow Ox | Broad low quadruped of weathered bark and stone, hollow chest aperture, blunt curved horns and massive hooves | Hoof lifts and body settles before delayed stomp; double swing uses clear head arc. Dark chest threads dissolve, posture softens. |
| Bell Sentinel | Tall spirit construct with hanging bell torso and jointed branch-like arms, muted oxidized teal/bronze and dark bindings | Bell tilts and pauses before impact; three-hit pattern has three separate windups. Bell becomes still as threads rise. |
| Keeper of the Crossing | Monumental guardian, elongated layered mantle, split-arch head crest, long ceremonial arms/staff, lavender stone and ink folds | Phase 1 solemn, deliberate arcs; phase 2 reveals layered dark threads and longer attack combinations, not new mechanics. Purification replaces tangled threads with ascending gold ribbons. |

All enemy models must communicate physical vs spiritual nature by material and silhouette (opaque grounded vs floating/broken-contour). Corruption is tangled charcoal-purple bands, not blood, gore or generic red eyes. Enemies are purified, not killed. Use one animation interface for all rigs; humanoid variants share joints and timing utilities where possible, quadruped and Wisp use simpler specialized hierarchies. Boss scale must fit full attack framing; tune model height and arena camera together.

## 8. Gameplay object visual grammar

| Object/state | Visual shape and feedback |
|---|---|
| Walkable surface | Continuous light top cap and dark solid edge; no similar cap on non-playable background |
| Climbable ledge | Clear lip, short paired carved strokes; visible reachable handhold |
| Movable block | Rectangular mass, two grip grooves, contrasting horizontal base track |
| Pressure plate | Recessed oval with matching block glyph; sinks visibly under load |
| Physical gate | Thick slab with rail/hinge and explicit closed/open geometry |
| Permeable barrier | Broken double contour visible during projection; consistent knot seam |
| Spirit switch/anchor | Floating double-loop glyph on small pedestal, inactive hollow shape, activated filled/rotated shape and chime |
| Hidden bridge | Dashed translucent edges in spirit view; solid opaque stone with continuous cap only after activation |
| Tether | Thin curved or straight luminous thread with moving dashes near radius limit; limit indicated by tightening and a non-color pulse |
| Memory glyph | Small asymmetric ribbon knot inside oval frame; brief vignette, remains non-blocking |
| Weakness glyph | Distinct inspectable emblem visually connected to enemy; physical = staff icon, spiritual = knot, posture = cracked ring; text confirmation |
| Sanctuary | Paired stone forms and steady gold double-loop light; rest animation, quiet expanding ring, save confirmation |
| Purified foe | Unraveling lines and ascending ribbons, then clear arena; no lingering collider |

Never introduce decorative objects that perfectly mimic these interactive markers. Spirit mechanisms may indirectly change physical geometry, but no visual should imply the spirit can directly push an ordinary block. Use shape, state change, position and accessible text as redundant cues. Optional memories and visual soul ribbons must not look like mandatory pickups.

## 9. Spirit projection and effects

Projection transition (~0.25–0.4 s proposed): courier settles, translucent duplicate separates, physical environment desaturates slightly, spirit objects gain crisp broken contours. Keep physical ground legible for orientation. Camera follows spirit on the same plane. Tether remains visible near the limit; show body in wider framing when practical. No drain meter or timed urgency. Instant return: thread retracts and spirit dissolves into body with a short soft ring; controls immediately restore. Avoid fullscreen bloom, distortion or white flashes.

Combat spiritual energy uses the same line vocabulary: Spirit Strike = one clean cyan arc; Spirit Barrage = three distinct short ribbons; Soul Fracture = angular broken-ring burst at contact; ultimate Passage of Souls = converging gold threads and broad controlled arc. Effects are short and cannot obscure defensive telegraphs. Physical staff strikes use matte ivory motion strokes and small ink flecks; parry uses a sharp crossed line and contact spark; dodge uses brief displaced silhouette; guard uses closed semicircle; stagger uses broken-ring icon plus unstable pose. Use restrained hitstop (~60 ms per GDD) and small camera impulse; ensure combat timeline compensates.

## 10. Camera and composition rules

Side-scrolling exploration is the default. Initial camera follows GDD (relative Z12, Y2, target Y1.5, horizontal look-ahead). Tune framing so actor is readily visible at normal 1080p and 1024x640. Proposed typical actor height 15–22% of frame, scenic reveals may reduce to 5–10% only in safe sections. Keep readable ground and upcoming obstacle on screen. Use occasional foreground framing on outer edges, not a continuous curtain.

Combat camera rotates in real 3D to a three-quarter view (~0.8–1.2 s). Player on left, enemies opposite; silhouette separation matters more than dramatic angle. Maintain ground contact and all active attackers on screen. Reserve open positive-Z foreground/orbit corridor, test camera swept volume with final meshes. Use fallback side camera where needed. No cuts, big zooms, foreground wipes or heavy particles during reactive windows. Show full windup and impact. Wider framing for multi-enemy and Keeper. Reduced-motion option disables shake and simplifies transitions. Menus and subtitles avoid actor heads, weapons and telegraphs.

## 11. UI art direction

Quiet dark translucent panels (#302E34 or regional ink), cream typography, thin single-line frames and occasional double-loop motif. Avoid ornate large frames or simulated parchment that consumes screen space. Exploration HUD minimal: context prompts, no permanent inventory grid. Combat: health, spirit energy and posture clearly labeled, action list Light/Heavy/Spirit/Guard, target selection, visible enemy resources; defense prompts clear and separated from animation. Health solid bar, energy discrete pips, posture segmented ring/bar; shape plus labels distinguish them. Weakness information only after approved inspection. Text should remain readable at smallest target window. Subtitle bottom safe zone, scalable font, contrast backing. Use licensed or system fonts; no baked text in environment textures. Pause and reduced motion options follow GDD.

## 12. Asset production list (prioritized)

| Priority | Asset family | Minimum deliverable / reuse |
|---|---|---|
| P0 | Terrain kit | stone cap, side, step, ledge, gap, raised slab, bridge; all chapters via palette |
| P0 | Drawing/ink primitives | box, tapered cylinder, ellipsoid, line, custom polygon, arch; shared renderer |
| P0 | Courier + staff + spirit | one rig, all required exploration and combat poses |
| P0 | Puzzle kit | block, plate, gate, spiritual switch, anchor, bridge, seal, memory glyph |
| P0 | Sanctuary | one reusable paired cairn kit, four placements with minor variation |
| P0 | Enemies | Warden, Wisp, Ox, Sentinel, Keeper; prioritize Warden vertical slice |
| P0 | Ribbonbank scenery | reed clusters, stones, water, ferry silhouettes, hill generator |
| P0 | Grove scenery | 3 trunk profiles, roots, bell, shrine arch, forest ridge silhouettes |
| P0 | Crossing scenery | pillar, split arch, suspended span, broken rail, far gate |
| P0 | Essential VFX/UI | tether, projection, switch activation, hit, parry, dodge, posture, purification, HUD |
| P1 | Mara and memory presentation | simplified rig/silhouettes, ribbon, reunion pose |
| P1 | Ambient motion | reed sway, drifting ribbons, water strokes, soul drift, bell sway |
| P1 | Cinematic polish | opening ribbon, scenic camera volumes, phase change, farewell |
| P2 | Optional embellishments | birds, additional cloud variations, cloth secondary dynamics, subtle paper grain |

P0 is the required functional visual foundation. P1 includes story-critical character/presentation: if time is short simplify its implementation, do not omit the narrative ending. P2 is expendable. Build only needed variants; no generic asset library beyond this route.

Suggested geometry budget starting points: courier 2–5k triangles, regular enemy 1–4k, boss 5–10k, decorative objects 20–500 each before batching; these are soft targets, not measured requirements. Prefer shared palette materials and geometry reuse over strict polygon targets. Keep texture use minimal; 1 small optional tiling grain texture and UI icons are sufficient. Do not import concept art as playable scenery unless explicitly redesigning the pipeline.

## 13. Animation priorities

Courier: idle, run/walk, jump, fall, land, ledge grab/climb, push/pull, interact, project/return, combat idle, light/heavy strike, spirit cast, guard, dodge, parry, hit, stagger, defeat, farewell. Define pose keys and interpolation in code; staff contact and body weight transfer must be intentional. Reuse casting pose with different VFX. Enemies: idle, patrol, windup, strike, recovery, hit, stagger, purification; boss phase transition. Separate attack timing data from visual clips but synchronize contact event exactly. Defensive input readability takes priority over elaborate cloth motion. Ambient animation runs slowly and freezes or remains harmless on pause as appropriate.

## 14. Concept art brief and evaluation

Create a cohesive concept board of three wide 16:9 gameplay-like keyframes stacked vertically: Ribbonbank veiled crossing, Veiled Grove forest approach, Crossing Above pre-boss monumental vista. Render as a convincing in-engine 2.5D game with low-poly 3D forms, flat manually shaded gouache colors, crisp dark ink contours, layered atmospheric perspective, consistent courier costume/staff scale and clear walkable surfaces. No typography, labels, watermarks, photorealism, pixel art, dense painterly noise or elaborate detail beyond procedural production capability. This board is visual guidance, not a final asset or exact greybox layout. Compare against each region's palette and motif; separately validate actual camera rotation and collision in engine.

## 15. Art acceptance checklist

- [ ] All three regions share ink/gouache technique but have distinct palette, shape rhythm and landmarks.
- [ ] Courier silhouette, staff and ribbon remain identifiable across normal, spirit and combat cameras.
- [ ] Every mandatory puzzle, four sanctuaries and six encounters has visually correct state and authored placement per beat sheet.
- [ ] Physical surfaces, non-playable scenery and spirit-only geometry are unambiguous; no color-only state signals.
- [ ] Projection preserves stationary body, tether, instant return and no timed drain.
- [ ] Enemy windups and contact poses remain readable at every camera angle, including multi-enemy and boss phase 2.
- [ ] Purification feels like release, not conventional death.
- [ ] Foreground fade, frustum/chunk loading and material batching remain stable during orbit and scenic reveals.
- [ ] No clipping, z-fighting, excessive bloom, flashing or unlicensed assets.
- [ ] UI and subtitles remain legible at tested window sizes; reduced motion works.
- [ ] Measure FPS, first frame size/time and peak memory on desktop browser; simplify decorative layers before compromising gameplay readability.
- [ ] Opening and ending convey emotional arc with the ribbon motif even if optional memories are skipped.

## 16. Implementation sequence

1. Make one Ribbonbank test frame using procedural primitives, three depth bands, courier and one gameplay ledge. Lock contour weight and palette at real gameplay scale.
2. Add Warden and battle orbit; verify same meshes work from both angles, with clean silhouettes and readable contact timing.
3. Build spirit view, bridge, tether and sanctuary visual states; validate with actual greybox collisions.
4. Reuse core kit to build Grove and Crossing generators and authored landmarks; place props against beat-sheet coordinates.
5. Complete all enemy variants and story-critical Mara/ending assets; add ambiance and camera beats only after route is playable.
6. Profile and test visual accessibility, responsiveness, consistency and all encounter transitions; cut optional embellishments first.

Source basis: Spirit_Courier_GDD.md (GD-03–16, especially GD-12), Spirit_Courier_Level_Beat_Sheet.md (chapter routes, authored placements and arena staging), and Idea for the background(1).md (procedural drawing, depth bands, fading and batching). The visual specifics, extra palette entries, proposed animation durations and geometry budgets in this art bible are new recommendations, not verified performance or final concept approval.

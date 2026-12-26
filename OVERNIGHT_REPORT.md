# Overnight report, 13–14 Dec

You asked me to keep improving the game while you slept, without questions.
Everything below is committed on `main`. Nothing was deployed or published,
and no paid generation (ElevenLabs, Meshy, fal) was run.

## What changed

### Characters and combat
- **Code-built courier is back** (your call), and the five enemies are now
  3D figures in the same style: Reed Warden, Hollow Ox, Bell Sentinel,
  Keeper, Ribbon Wisp. Each one turns partly toward the camera and has its
  own windup weight (the bell tilts hard, the ox barely leans, the warden
  twists into its scythe swing).
- **Readable defence:** parry spark, dodge afterimage, guard arc on blocked
  hits, a broken-ring "stagger" mark, and a "Space dodge · Q parry" prompt
  (controller glyphs on a pad) every time an attack ring closes.
- **Corruption threads:** each spirit is pinned to the path by three violet
  ink tethers that sway, tug on the windup, and snap away first when it is
  purified.
- **Purification:** defeated spirits release rising gold ribbons instead
  of motes (the Keeper's last longer).
- **Weight:** heavy ground strikes (Ox stomp, gate fall, bell toll) throw
  dust and shake the frame; hard landings kick up path dust.
- **HUD:** posture bars read in quarters and glow when one more hit breaks
  them.
- **Controller rumble** on parries, hits taken and staggers.
- **Pause menu** is one tidy column, and it is no longer hidden when you
  pause during a chapter card.
- **Controller wording:** while a pad is in use, tips and prompts name pad
  buttons ("A to dodge, or Y to parry", "X — Rest at the cairn"); they switch
  back as soon as a key is pressed.

### World
- Shrine gates are invented split arches with a hanging double-loop knot
  (art bible D2, no torii); the final gate is a broken ring with steps.
- New scenery: pampas grass and red-leaf trees (chapter 1); white flowers
  and souls held in the canopy (chapter 2); rock spires, arched spans and
  blossom branches (chapter 3).
- Stone block seams and moss caps on the path; a gold knot light over each
  sanctuary, and a gold ring that lifts off it when you rest.
- A light paper grain over the whole frame.
- **Ending:** the final gate was a post-and-lintel shape the art bible rules
  out (D2). It is now a great red ring split at crown and foot, with the
  gold knot in the top gap and ribbons hanging from both halves.
- **Chapter-end walls** still block you at full height but are drawn low
  (above the jump apex). The huge slab no longer fills the left of the
  title screen or the last shots of the reunion.
- Removed low foreground ribbon posts in chapter 1 that looked like flags
  stuck to the wall.

### Story and screens
- **Memory vignettes:** both memory cards open with a small translucent
  ink scene (Mara guiding your hands through the knot; Mara tying her ribbon
  high on a branch with the shut gate far off).
- **Title screen:** the camera looks up the river with the courier small on
  the left, the card sits on the right with the knot mark, and the empty
  Life/Spirit panel no longer shows behind it.
- **Chapter cards:** each chapter (and a new journey, and Continue) opens from a paper
  wash with its number and name set large.
- **Tab icon:** the red and gold double-loop knot (before, the browser tab
  had none and asked the server for a missing file).
- **Credits:** knot mark plus "Built with Three.js · sound effects made with
  ElevenLabs". Your OpenGame handle is still left out until you pick a
  credit line.

### Phones and tablets
- **Touch controls:** a four-way pad, Jump/dodge, Act and Spirit/parry
  buttons, and pause. They stay hidden until the first touch, so desktop
  play is unchanged. In combat the arrows move beside the action buttons
  (for picking a target) and the action menu is tapped directly.
- Tips and prompts name the buttons instead of keys on touch ("Jump to dodge
  · Spirit to parry").
- Compact HUD on short screens; an upright phone is asked to turn sideways;
  no pinch zoom, double-tap zoom or pull-to-refresh.
- Checked in the browser at 844×390 and 375×812 with simulated touches
  (walk, jump, tapping a combat action, a touch dodge that avoided the hit).
  **Not tried on a real phone.**

### Sound
- **Music is ready to drop in.** Put loopable MP3s in `public/music/`
  (names in `public/music/README.md`): one per chapter, `combat`, `boss`,
  `ending`. They crossfade in 0.8 s; missing files stay silent, so the game
  ships fine without them. A Music volume appears in the pause menu once
  any track exists.
- Pause menu now has separate **Effects** volume.
- **Footsteps,** synthesized in code (no files), pitched per surface:
  earth, moss, stone.

## Checks
- `tsc` clean, vitest 24/24, production build passes.
- The production build (`npm run build`, served locally) loads, starts and
  pauses correctly.
- Every fight and the ending played through in the browser with no console
  errors; losing and retrying a fight restores it properly; resting saves
  and Continue returns to that cairn.
- Balance probe (scripted, 1280×720):
  - Light Strike only, no defending: wins the first two fights (Warden
    76/100 life left, Wisp 52/100), loses every fight from chapter 2 on.
  - Perfect dodges: wins everything at full life, 25–67 s per fight.
  - Perfect parries: wins everything at full life and about twice as fast
    (15–42 s).
- Rendering: about 100–120 draw calls and under 10k triangles in every
  chapter, ~0.3 ms CPU per frame.

## Not checked, for you
- **Nothing was listened to.** Footstep volume (gain 0.09) and the rest
  ring are by numbers only; the footsteps are the one to listen for.
- Controller rumble was not felt (no pad here); it silently does nothing on
  browsers without vibration support.
- The parry spark was seen in code and stills, not on a live parry frame.

## Your untracked files
`Spirit_Courier_Art_Bible.md`, `Spirit_Courier_Combat_Animation_Spec.md`,
`Mythic Courier Across Sacred Realms.png`, `Spirit_Courier_Asset_Requirements.md`
and `tools/` are untouched and still uncommitted.

## Waiting on you
- A deploy to a private preview when you want one (I never deploy without
  your yes).
- A credit line, if you want your name in the credits.
- Music: generate or pick tracks and drop them in `public/music/`.

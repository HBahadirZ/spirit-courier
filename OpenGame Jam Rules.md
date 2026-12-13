# OpenGame Game Jam #1: Rules and Guide

Organizer: Vesper Tech, Inc. (doing business as OpenGame)
Compiled 12 December 2026 from the [jam page](https://opengame.io/jam) and [official rules](https://opengame.io/rules). This is a summary. If anything differs, the official rules apply.

## At a glance

| | |
|---|---|
| **Deadline** | **18 December 2026, 11:59 pm PT** |
| What to make | A complete desktop browser game |
| Theme | None |
| Team size | Solo only |
| Entries | Up to 2 per person |
| Cost | Free |
| Cash prizes | $100,000 |

## Key dates

| Date | Event |
|---|---|
| 17 Nov, 9:00 pm PT | Kickoff (18 Nov, 12:00 am ET) |
| 18 Dec, 11:59 pm PT | Entries close. No new entries or versions afterwards |
| 30 Dec | Winners announced (subject to winner checks) |
| 7 Jan 2027 | Chroma Awards cross-submission deadline |

OpenGame's server clock is official.

## Who can enter

- Age 13 or older. Under 18 needs parent or guardian consent.
- Individuals only. No teams, but you can credit helpers on the game page.
- Up to two entries, in any tracks. Using a second account disqualifies you.
- Not eligible: residents of Cuba, Iran, North Korea, Syria and certain Ukrainian regions, sanctioned persons, OpenGame staff, sponsor staff working on the jam, judges, and their immediate families.

## Genre tracks

Pick one primary genre:

1. Shooter & survival
2. Action & adventure
3. RPG
4. Platformer
5. Strategy
6. Simulation & management
7. Racing & sports
8. Fighting
9. Puzzle & casual
10. Party, social & sandbox

## Game requirements

### Content
- Made during the jam.
- Complete and playable, not a prototype or tech demo.
- You own everything in it, or are licensed to use it.

### Technical
- Runs in a desktop browser with nothing to install.
- Static files, with `index.html` at the root.
- Playable with mouse and keyboard. Controller support is optional.
- Resizes to fill the window.
- No account, sign-in or email wall.
- No mobile or touch-only games, native executables or Steam downloads.

### Not allowed
- Payments, tips, crypto, ads, ad tracking or session recording.
- API keys in the build.
- Encrypted Godot `.pck` packs.

### Online services
Games may call AI models, third-party APIs and your own servers. Keep API keys on your server. The first frame must render without your server, because review is offline.

## AI and existing material

| Allowed | Not allowed |
|---|---|
| AI-generated images, models and audio made before or during the jam, if the tool's terms permit | A game that an AI made before the jam |
| Asset packs | Pre-existing games or projects already in development |
| General-purpose code, libraries and templates | Levels or systems built for another game |
| Tutorials, used to learn or build from | A tutorial's finished game |
| | Forks, mods and reskins of existing games |
| | Remakes of your own earlier games |

These allowances come with limits. Check the official rules if you plan to reuse something substantial.

## Build limits and performance

**Hard limits**
- 4.0 GB packed, 5.0 GB unpacked
- 25,000 files
- Maximum compression ratio 200:1
- No absolute paths, `../` traversal or symlinks
- Something must render within 30 seconds

**Targets (warnings only)**
- Under 50 MB downloaded before the first frame
- Playable in under 10 seconds
- Under 1.2 GB peak memory
- At least 45 fps at 1080p

**Tested window sizes:** 1920×1080, 1366×768, 2560×1440, 3440×1440 and 1024×640.

## Engines

Any engine with a web export works, including custom ones. Listed examples: Three.js, Phaser, PixiJS, Babylon.js, PlayCanvas, Godot 4, Unity 6, Defold, LÖVE, Bevy and Kaigen.

- **Unity 6:** use the Web build target.
- **Godot 4:** use the Web export preset with PWA off, and Extensions Support off unless you use a GDExtension.
- **Threaded builds:** allowed. They may show a blank screen on a plain local server, so test with OpenGame's local server or your private preview.

## How to submit

1. Install Node 18.17 or newer.
2. Run `npm i -g @opengamehq/cli`, then `opengame setup`.
3. Start from [opengame.io/handle](https://opengame.io/handle). Copy the prompt from the upload page into your coding agent (Claude Code, Codex, Cursor or OpenCode).
4. The agent exports, checks and uploads a **private preview**. It asks your approval before signing in and before deploying.
5. Play the preview, then **publish** it.
6. If the automated review fails the build, fix it using the notes and resubmit before the deadline.

**Only published entries are judged.** A private preview does not count. The latest published version at the deadline is the one judged.

The automated checks cover malware, archive safety, the root `index.html`, rendering and disallowed external services. Content, engine, originality and build date are checked at review.

## Judging

Five equally weighted criteria:

- Creativity and originality
- Depth
- Fun
- Performance
- Visual fidelity

There is no public vote. Plays, likes and in-game scores don't count, and multiplayer earns no extra points by itself.

**The two official pages differ here.** The jam page describes a panel of 29 (21 community, 5 sponsor, 3 OpenGame). The rules page says a panel of 20+ judges nominates entries and the OpenGame team picks the winners.

## Prizes

### Cash (a game can win only one)

| Award | 1st | 2nd | 3rd |
|---|---|---|---|
| Best Game Overall (every entry is eligible) | $25,000 | $17,500 | $7,500 |
| Each of the 10 genre tracks | $2,500 | $1,500 | $1,000 |

### Sponsor tracks (credits, can be won alongside cash)

| Sponsor | Prize | Perk for entrants |
|---|---|---|
| ElevenLabs (best use of its API) | 1st: 6 months Scale. 2nd and 3rd: 3 months Pro | 1 free month of Creator (131,000 credits) |
| fal.ai (best use of fal) | 3 winners, $1,666 each in credits | Small credit batches, first come, first served |
| Meshy AI (best use of Meshy) | 62,500 / 37,500 / 25,000 credits | Meshy Pro for $1 for one month, 50% off annual plans |

Some sponsor offers are limited, so claim early.

### Chroma Awards (separate, $20,500 for games)

- Five categories at $3,500 each: Arcade & party, Interactive narrative, Music & rhythm, Puzzle & strategy, Experimental & open format.
- Also a Meshy Game of the Year award with a VIP invite to the Chroma gala.
- To enter: submit to the jam by 18 December, then submit your game link at [submit.chromaawards.com](https://submit.chromaawards.com) by 7 January 2027, listing OpenGame under Community Awards.

## If you win

- Respond within 14 days with an eligibility declaration, tax form (W-9 or W-8BEN) and payment details.
- You may be asked to prove age, identity, residence or that you built the game during the jam.
- Cash is paid within 60 days after checks, in USD or a USD stablecoin.
- Non-US winners may have up to 30% tax withheld, or less under a tax treaty.
- Winning games must stay on OpenGame for at least one year, with any updates made in good faith.

## Rights and legal

- You keep ownership of your game.
- You give OpenGame a non-exclusive license to host and promote it while it is published.
- You promise it is original or licensed and free of malware and disallowed content, and agree to cover reasonable costs of claims caused by breaking that promise.
- Non-winning games can be taken down at any time.
- Delaware law applies. Claims are individual, not class actions, where the law allows.

## Reasons for disqualification

Work that isn't yours, pre-existing projects, prototypes, extra accounts or entries, false details, attacks on players or infrastructure, rule-breaking content, trying to influence judges, and Code of Conduct violations.

## Pre-submission checklist

- [ ] Built during the jam, and complete
- [ ] All assets owned or licensed
- [ ] `index.html` at the root of the build
- [ ] No API keys, ads, payments or login wall
- [ ] Works with mouse and keyboard and resizes properly
- [ ] Renders within 30 seconds
- [ ] Private preview tested
- [ ] **Published** before 18 December, 11:59 pm PT
- [ ] Optional: submitted to the Chroma Awards by 7 January 2027

## Links

- [Jam page](https://opengame.io/jam)
- [Official rules](https://opengame.io/rules)
- [Docs](https://docs.opengame.io)
- [Terms](https://opengame.io/terms)
- [Privacy](https://opengame.io/privacy)
- [DMCA](https://opengame.io/dmca)
- [Discord](https://discord.gg/9uUjSAQe2W)
- Contact: team@opengame.io

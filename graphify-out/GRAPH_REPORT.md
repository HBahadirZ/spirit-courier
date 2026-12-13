# Graph Report - D:\Projects\BeeZ\OpenJam Project  (2026-12-12)

## Corpus Check
- Corpus is ~7,571 words - fits in a single context window. You may not need a graph.

## Summary
- 64 nodes · 147 edges · 9 communities
- Extraction: 95% EXTRACTED · 4% INFERRED · 1% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Jam Rules & Compliance|Jam Rules & Compliance]]
- [[_COMMUNITY_Ink Rendering Technique|Ink Rendering Technique]]
- [[_COMMUNITY_Enemies, Story & Content|Enemies, Story & Content]]
- [[_COMMUNITY_Combat Core & Schedule|Combat Core & Schedule]]
- [[_COMMUNITY_2.5D Structure & Camera|2.5D Structure & Camera]]
- [[_COMMUNITY_Tech Stack & Performance|Tech Stack & Performance]]
- [[_COMMUNITY_Loop, Save & UI|Loop, Save & UI]]
- [[_COMMUNITY_Art Direction & World|Art Direction & World]]
- [[_COMMUNITY_Spirit Projection Puzzles|Spirit Projection Puzzles]]

## God Nodes (most connected - your core abstractions)
1. `Spirit Courier GDD` - 44 edges
2. `OpenGame Jam #1 Rules Summary` - 14 edges
3. `Background Art Technique Notes` - 13 edges
4. `Procedural Drawing System` - 11 edges
5. `Reactive Turn-based Combat (GD-07)` - 10 edges
6. `Three.js + TypeScript + Vite (GD-17)` - 8 edges
7. `Spirit Projection (GD-03)` - 7 edges
8. `Level Design: 3 Chapters, 6 Encounters (GD-13)` - 7 edges
9. `Enemies & Boss Roster (GD-09)` - 6 edges
10. `Ink-and-Gouache Art Direction (GD-12)` - 6 edges

## Surprising Connections (you probably didn't know these)
- `game_structure.md (empty)` --conceptually_related_to--> `Spirit Courier GDD`  [AMBIGUOUS]
  game_structure.md → Spirit_Courier_GDD.md
- `Spirit Projection (GD-03)` --conceptually_related_to--> `Judging Criteria (Creativity, Depth, Fun, Performance, Visuals)`  [INFERRED]
  Spirit_Courier_GDD.md → OpenGame Jam Rules.md
- `Spirit Courier GDD` --cites--> `Background Art Technique Notes`  [EXTRACTED]
  Spirit_Courier_GDD.md → Idea for the background.md
- `Spirit Courier GDD` --cites--> `OpenGame Jam #1 Rules Summary`  [EXTRACTED]
  Spirit_Courier_GDD.md → OpenGame Jam Rules.md
- `6-day Schedule Dec 13-18 (GD-18)` --references--> `Deadline 18 Dec 2026 11:59pm PT`  [EXTRACTED]
  Spirit_Courier_GDD.md → OpenGame Jam Rules.md

## Hyperedges (group relationships)
- **Procedural Ink Rendering Pipeline** — bg_drawing_helper, bg_polygon_offset, bg_inverted_hull, bg_flat_shading, bg_atmospheric, bg_chunks, bg_merge_meshes, gdd_procedural_drawing [EXTRACTED 1.00]
- **Combat Resource Loop** — gdd_dodge_parry, gdd_spirit_energy, gdd_posture, gdd_abilities [EXTRACTED 1.00]
- **Submission Compliance** — rules_browser_req, rules_no_monetization, rules_submission, rules_deadline, gdd_jam_compliance [INFERRED 0.85]

## Communities (9 total, 0 thin omitted)

### Community 0 - "Jam Rules & Compliance"
Cohesion: 0.26
Nodes (12): Audio & Music (GD-15), Action & Adventure Track Choice, Jam Compliance Section, AI & Existing Material Policy, Desktop Browser Static Build (index.html root), Chroma Awards Cross-submission, OpenGame Jam #1 Rules Summary, Genre Tracks (+4 more)

### Community 1 - "Ink Rendering Technique"
Cohesion: 0.35
Nodes (12): Atmospheric Perspective Fade, Seeded Chunk Generation along X, Depth Layers (z bands), Background Art Technique Notes, Drawing Helper (face/line), Unlit Flat Hand-picked Shades, Inkline ink-mesh.ts Reference, Inverted Hull Outline (+4 more)

### Community 2 - "Enemies, Story & Content"
Cohesion: 0.29
Nodes (8): Spirit Techniques & Progression (GD-08), Keeper of the Crossing (2-phase boss), Data Contracts (AttackDef, EnemyDef, ...), Enemies & Boss Roster (GD-09), Level Design: 3 Chapters, 6 Encounters (GD-13), Narrative Arc (GD-11), Courier & Sister Mara (GD-05), Weakness Inspection

### Community 3 - "Combat Core & Schedule"
Cohesion: 0.32
Nodes (8): Acceptance Checklist (GD-19), Reactive Turn-based Combat (GD-07), Dodge/Parry Timing Windows, Posture & Stagger, P0/P1/P2 Priorities, 6-day Schedule Dec 13-18 (GD-18), Spirit Energy (from parries), Deadline 18 Dec 2026 11:59pm PT

### Community 4 - "2.5D Structure & Camera"
Cohesion: 0.60
Nodes (6): Camera & Combat Transition (GD-14), Swept AABB Collision, Spirit Courier GDD, Exploration Mechanics EXP-01..14, Hybrid 2.5D Exploration + Turn Combat (GD-01), game_structure.md (empty)

### Community 5 - "Tech Stack & Performance"
Cohesion: 0.40
Nodes (5): Fixed 60Hz Timestep & Monotonic Input Clock, Performance Plan, Application State Machine, Three.js + TypeScript + Vite (GD-17), Performance Targets (45fps@1080p, <50MB, <1.2GB)

### Community 6 - "Loop, Save & UI"
Cohesion: 0.40
Nodes (5): Core Loop, Purification Outcome, Sanctuaries & Retry, Checkpoint / localStorage Save, UI/UX & Controls (GD-16)

### Community 7 - "Art Direction & World"
Cohesion: 0.40
Nodes (5): Ink-and-Gouache Art Direction (GD-12), Character Rigs & Animation Clips, Three Regions (Ribbonbank, Veiled Grove, Crossing Above), Folklore Spirit Realm (GD-04), Judging Criteria (Creativity, Depth, Fun, Performance, Visuals)

### Community 8 - "Spirit Projection Puzzles"
Cohesion: 1.00
Nodes (3): Environmental Puzzles PUZ-01..06 (GD-10), Spirit Projection (GD-03), Spirit Tether (8 units)

## Ambiguous Edges - Review These
- `Spirit Courier GDD` → `game_structure.md (empty)`  [AMBIGUOUS]
  game_structure.md · relation: conceptually_related_to

## Knowledge Gaps
- **1 isolated node(s):** `game_structure.md (empty)`
  These have ≤1 connection - possible missing edges or undocumented components.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Spirit Courier GDD` and `game_structure.md (empty)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `Spirit Courier GDD` connect `2.5D Structure & Camera` to `Jam Rules & Compliance`, `Ink Rendering Technique`, `Enemies, Story & Content`, `Combat Core & Schedule`, `Tech Stack & Performance`, `Loop, Save & UI`, `Art Direction & World`, `Spirit Projection Puzzles`?**
  _High betweenness centrality (0.788) - this node is a cross-community bridge._
- **Why does `OpenGame Jam #1 Rules Summary` connect `Jam Rules & Compliance` to `Combat Core & Schedule`, `2.5D Structure & Camera`, `Tech Stack & Performance`, `Art Direction & World`?**
  _High betweenness centrality (0.152) - this node is a cross-community bridge._
- **Why does `Background Art Technique Notes` connect `Ink Rendering Technique` to `2.5D Structure & Camera`?**
  _High betweenness centrality (0.138) - this node is a cross-community bridge._
- **What connects `game_structure.md (empty)` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
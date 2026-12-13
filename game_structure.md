1. Overall game structure

| | Exploration | Combat |
|---|---|---|
| Camera | Side-scrolling perspective | Cinematic third-person perspective |
| Movement | Free movement and platforming | Turn-based positioning |
| Environment | Large, layered landscapes | Local encounter area |
| Gameplay | Exploration, traversal and puzzles | Tactical decisions and reaction-based defense |
| Pacing | Atmospheric and exploratory | Intense and engaging |
| Controls | Movement and interaction | Action selection, parry and dodge |
| Transition | Seamless | Seamless |

The important thing is that these should feel like two perspectives of the same world, rather than two separate games.

2. Seamless combat transitions
Since our environment is already constructed in 3D, we can take advantage of that instead of creating separate combat scenes.
Encounter sequence
1. The player encounters an enemy while exploring.
2. The enemy notices the player and assumes a combat stance.
3.s. The character and enemy move into appropriate positions.
4. The camera smoothly rotates around the scene.
5. The combat interface appears.
6. Turn-based combat begins.
7. After combat, the interface disappear
8. The camera returns to its side-scrolling position.
9. Exploration resumes immediately.
There should be no loading screens, teleportation or separate battle arenas unless narratively necessary.

The mountain, village, forest or other scenery visible during exploration remains physically present during combat.

This would also demonstrate that our environments are genuinely three-dimensional.

3. Combat system
I would design something conceptually similar to the reactive turn-based combat of Clair Obscur: Expedition 33, but considerably smaller in scope and with its own identity.
Player turn
The player has several actions available.

| Action | Function |
|---|---|
| Light Attack | Reliable attack with low commitment |
| Heavy Attack | Higher damage with increased cost or risk |
| Special Ability | Character-specific offensive ability |
| Guard | Reduces incoming damage |
| Recover | Restores a combat resource |
| Environmental Action | Interacts with nearby environmental elements |

I would also consider introducing timed inputs during offensive attacks. However, these should be secondary to tactical decision-making and not make every action unnecessarily complicated.

Enemy turn
Enemy attacks happen in real time, requiring the player to react.

| Defensive action | Timing window | Reward |
|---|---|---|
| Dodge | Generous | Avoid incoming damage |
| Parry | Narrow | Negate damage and contribute toward a counterattack |
| Guard | No reaction required if selected | Reduce incoming damage |
| Perfect dodge | Precise | Avoid damage and gain a combat resource |


Example enemy turn
An enemy performs a three-hit attack:
- First strike — quick horizontal attack.
- Second strike — delayed overhead attack.
- Third strike — heavy finishing attack.
The player can dodge all three to survive safely or attempt to parry them to earn a stronger counterattack.

Different enemies should have recognizable attack patterns that players can gradually learn.


4. Combat depth without excessive complexity
I would limit the number of resources to three.

| Resource | Purpose |
|---|---|
| Health | Determines survival |
| Energy | Used to perform special attacks |
| Posture | Determines vulnerability to stagger |

Posture system
Both the player and enemies have posture.
- Heavy attacks damage enemy posture.
- Successful parries damage enemy posture.
- Blocking attacks damages the player's posture.
- Breaking an enemy's posture creates an opportunity for a powerful finishing attack.
This gives parrying a meaningful tactical purpose beyond simply avoiding damage.
Example tactical decisions

| Situation | Possible response |
|---|---|
| Enemy has high armor | Focus on posture damage |
| Enemy attacks repeatedly | Parry to generate energy or posture damage |
| Player has low health | Prioritize dodging |
| Enemy is close to staggering | Use a heavy attack |
| Enemy prepares a dangerous move | Use a defensive or interrupting ability |

This could create satisfying combat with relatively few underlying systems.


5. Connect exploration mechanics with combat
This is where I think we have the greatest opportunity for originality.

Rather than designing platforming puzzles and combat independently, the central mechanic of the game should be usable in both modes.

| Central mechanic | Exploration application | Combat application |
|---|---|---|
| Seasonal manipulation | Grow trees, freeze rivers | Freeze enemies, grow barriers |
| Ink manipulation | Draw platforms and bridges | Create weapons and shields |
| Color manipulation | Change physical properties of objects | Apply elemental properties |
| Wind manipulation | Glide and move platforms | Redirect projectiles and stagger enemies |
| Gravity manipulation | Change traversal direction | Manipulate enemy weight |
| Time manipulation | Restore broken structures | Delay attacks or accelerate actions |
| Sound manipulation | Activate mechanisms | Interrupt or synchronize attacks |
| Magnetism | Move metallic platforms | Disarm or pull enemies |

This would give the game a coherent identity instead of feeling like a platformer with a turn-based combat system attached to it.

6. Camera design
Because the camera is central to this concept, I would establish several camera configurations.

| Camera | Purpose |
|---|---|
| Exploration | Standard side-scrolling movement |
| Landscape | Wide cinematic environmental reveals |
| Puzzle | Frames relevant environmental elements |
| Combat overview | Shows the player and enemy clearly |
| Player attack | Emphasizes offensive animations |
| Enemy attack | Makes attack anticipation readable |
| Parry | Briefly emphasizes a successful parry |
| Finisher | Cinematic presentation of decisive attacks |
| Victory | Returns smoothly to exploration |

I would avoid excessive camera cuts during enemy attacks because players must clearly see the animations they are reacting to.

The camera should improve combat readability, not interfere with it.

7. Character and animation approach
We can continue using code-generated artwork for the characters as well.

I would design stylized, articulated 3D characters using procedurally constructed geometry and a skeletal hierarchy.
Reusable character animation library

| Exploration | Combat |
|---|---|
| Idle | Combat idle |
| Walk | Light attack |
| Run | Heavy attack |
| Jump | Special attack |
| Fall | Parry |
| Land | Dodge |
| Climb | Guard |
| Interact | Hit reaction |
| Balance | Stagger |
| | Defeat |
| | Victory |

Instead of creating separate animations for every enemy, humanoid enemies could share a common skeleton and animation library, with different weapons, body proportions and attack timing.

This would substantially reduce development work.

8. Enemy design
For the jam, I would prioritize enemy quality over quantity.

| Enemy archetype | Combat identity |
|---|---|
| Basic attacker | Teaches fundamental combat |
| Fast attacker | Quick multi-hit combinations |
| Heavy attacker | Slow attacks with misleading delays |
| Armored defender | Requires posture management |
| Ranged attacker | Different attack timing and defensive challenges |
| Final boss | Combines previously learned mechanics |

Enemy animations should communicate their attacks through anticipation, body language and weapon movement rather than relying entirely on timing indicators.

A successful parry should feel like the player understood the enemy's movement.
9. Combat presentation
We can make relatively simple animations feel satisfying through presentation.
| Effect | Purpose |
|---|---|
| Hitstop | Communicates attack impact |
| Weapon trails | Improves attack readability |
| Ink particles | Reinforces artistic identity |
| Brief slow motion | Emphasizes perfect parries |
| Camera shake | Communicates powerful hits |
| Impact frames | Emphasizes decisive strikes |
| Directional dust | Gives attacks physical weight |
| Layered sound effects | Makes attacks satisfying |
| Dynamic music | Distinguishes exploration and combat |
| Environmental reactions | Makes encounters feel grounded in the world |

These effects will contribute significantly to perceived production quality.
10. Revised game scope
With combat added, I would reduce the originally proposed exploration scope.

| Feature | Target |
|---|---:|
| Playtime | 15–25 minutes |
| Playable characters | 1 |
| Distinct environments | 3 |
| Central gameplay mechanics | 1 |
| Puzzle types | 4–6 |
| Player offensive abilities | 3–4 |
| Defensive abilities | 3 |
| Regular enemy archetypes | 3–4 |
| Elite enemies | 1 |
| Final bosses | 1 |
| Combat encounters | 6–8 |
| Endings | 1 |

Features I would exclude initially
Equipment inventories, character classes, party members, skill trees, random loot, crafting, complex status effects and extensive character progression.

We can add some of these if the fundamental gameplay is completed early, but they should not be part of the initial scope.

11. Revised design restrictions
I would consider the following our working design requirements moving forward. Everything else, including the story and setting, remains undecided.

| ID | Requirement |
|---|---|
| DES-01 | Artistic 2.5D side-scrolling game |
| DES-02 | Genuine 3D environment |
| DES-03 | Procedurally constructed, ink-outlined artwork |
| DES-04 | Side-scrolling exploration |
| DES-05 | Environmental puzzle-platforming |
| DES-06 | Turn-based combat |
| DES-07 | Real-time parry system |
| DES-08 | Real-time dodge system |
| DES-09 | Seamless exploration-to-combat transitions |
| DES-10 | Cinematic combat camera |
| DES-11 | Combat occurs within the exploration environment |
| DES-12 | Browser-based deployment |
| DES-13 | Complete, self-contained gameplay experience |
| DES-14 | Achievable within six days of solo development |
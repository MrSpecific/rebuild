# NPC activity and roadside adversaries

NPCs can now talk about an actual meal in progress, a fishing cast, or a search for food or firewood. The same live activity supplies the answer to “What are you doing?”, a more specific conversation option, the inspection/room description, and a short paired exchange with another NPC. Cooking answers use the ingredient's display name, including the name of a particular caught fish.

This builds on the existing food simulation. Conversation does not grant supplies, finish cooking, or fabricate catches. Activity disappears from the new descriptions when ingredients or tackle are lost, cooking heat goes out, the goal changes, the NPC moves, or combat/incapacitation interrupts them. The task survives a normal save/reload. Existing encounter memories, relationship boundaries, ambient repeat suppression, idle taper, and travel filtering still apply.

Idle actions can refer to a held weapon, carried container, or powered radio. Weather actions check whether the NPC is exposed. Generic human idle lines no longer assume the speaker owns boots, an armband, or a stock of goods. Template-specific authored actions remain available. Shopkeepers advertise actual in-stock catalog items and stop advertising when their stock is empty; these lines do not imply that they will buy every item a player offers.

## New fictional inhabitants

These are post-Collapse characters in the game, not claims about the real locations or communities.

| NPC | Initial home | Character and equipment |
| --- | --- | --- |
| Pass ambusher | Satus Pass | Former recovery driver; relatively tough, with a shotgun, padded vest, and three matching shells. Retaliates when threatened. |
| Verge cutpurse | Sappho Junction | Former upholstery apprentice; lightly equipped with a shiv, more inclined to flee. |
| Riverbank raider | Roza Recreation Site | Former fishing guide extorting travelers; spear and actual fishing gear. |
| Camp plunderer | Orchard Point | Former campground caretaker stealing supplies; hatchet and mixed provisions. More inclined to flee. |

Each has three opening lines, a distinct occupation answer, two past experiences, a personal aim, a fear, and real carried supplies. Their backstories remain attached to the individual. Existing parley, trade, reputation, combat, food, and faction mechanics apply.

All four have one initial home slot outside safe areas, with respawn intervals of five to eight hours on the world clock. They also join suitable habitat encounter pools, respecting disabled spawns and existing duplicate limits. The road-appropriate three join higher-level shared travel encounters; the river specialist stays out of the generic road roster. Existing level scaling favors stronger adversaries at higher levels and larger groups of weaker ones, without changing an already-spawned NPC's stats. First-level travel meets only the weakest. The fourteen ranked enemies in `enemy-ranks.ts` have no fixed homes and come only through encounters, travel and respawns.

## Verification

`test/npc-activity.test.ts` covers live task answers, natural-language questions, menu options, paired replies, description consistency, interruption, save/reload, real equipment, shelter-aware weather, and depleted shop stock.

`test/roadside-adversaries.test.ts` covers safe-area exclusion, disabled spawns, equipment/ammunition, authored hostile openings, parley and relationship boundaries, and inclusion in level-aware travel encounters. Existing catalog, world, routine, conversation, provisions, and ambient pacing tests also apply.

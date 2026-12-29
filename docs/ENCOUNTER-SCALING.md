# Enemy encounters and player level

New enemy compositions grow more demanding as character level rises. Existing NPCs keep their health, skills, gear, identity and relationships. Scaling starts above level 1, increases gradually, and stops increasing at level 20.

The encounter level is the lowest level among awake, living, active online players at the location. Offline, idle and sleeping players do not drive scaling. Travellers do not increase danger in the room they departed; a new roadside scene uses the participating travel party instead. A mixed-level group therefore retains the lowest member's scaling rather than inheriting the veteran's difficulty. Authored dangerous locations can still be dangerous for everyone.

## Composition

Human raiders are grouped into four strength bands from their authored health, strength/agility, starting weapon damage and armor absorption. At level 1, the existing candidate pool remains uniformly weighted. At level 20, bands 1–4 have weights 1, 4, 7 and 10 respectively. Intermediate levels interpolate those weights. Habitat, safe-area and disabled-spawn filters still apply. Civilians retain weight 1.

Incidental and new roadside groups have at most four members. For each potential additional member, the level-20 chance is 85% for band 1, 60% for band 2, 20% for band 3 and zero for band 4, increasing gradually from zero at level 1. Each group uses one template, so random group members do not belong to incompatible factions. The overall encounter frequency is unchanged; the differences are who arrives and how many arrive together.

Incidental groups share the area's existing encounter cooldown and spawn identity. Living or roaming members block replacement groups; the eight-NPC local crowd limit still applies. Noise-triggered groups give the normal warning before attacking. Safe settlements still produce civilian visitors.

New hostile roadside scenes use road-appropriate raiders, cutpurses, bandits, supply raiders, marauders, marksmen and enforcers. Selection is seeded by the scene ID, and the roster is saved in the shared location's fixtures. Later visitors encounter those actual NPCs; an existing shared scene does not reroll to match each visitor. Level-1 scenes retain the original single raider.

## Ordinary respawns

Ordinary non-story raider spawners outside safe areas and faction bases can choose tougher replacements of the same faction from the local habitat pool (Rust Gang spawners can also choose their enforcers). The original enemy always remains eligible unless its spawner is disabled. Only band 1–2 spawners gain extra slots: one at level 8, two at level 14 and three at level 20. Stronger replacements occupy original slots; bonus slots accept only band 1–2 enemies. Original spawn keys, roaming-member accounting and respawn intervals are preserved. Bonus slots do not fill past the twelve-enemy crowd threshold; authored baseline populations remain intact.

Story spawns, faction posts/deployments, civilian NPCs and population-backed wildlife keep their existing systems. Disabled spawners stay disabled, and territory clearances or opposing control continue to prevent respawns. There are no automatic stat upgrades, instant replacement waves or added loot rewards beyond the real inventories of the enemies generated.

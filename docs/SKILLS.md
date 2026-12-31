# Skills

Twenty-one skills, 0 to 200, learned by doing (`src/engine/progression.ts`). A success teaches 3, a failure 1,
at most once every 30 seconds. Nothing is chosen or spent.

## Levels and power

Players see a **level**, 0 to 200. The dice see **power**: a point every 3 levels up to 30, then one every 10, so
17 at level 100 and 27 at level 200. Use `skillPower` in rolls, `skillEdge` (the same with its fraction) for percentages, `skillBonus`
(half) for attack-like rolls, and `skillLevel` only for showing or describing.

| Level | Practice | Power |
| --- | --- | --- |
| 3 | 10 | 1 |
| 10 | 74 | 3 |
| 20 | 257 | 6 |
| 30 | 550 | 10 |
| 40 | 944 | 11 |
| 50 | 1,473 | 12 |
| 60 | 2,184 | 13 |
| 80 | 4,423 | 15 |
| 100 | 8,468 | 17 |
| 150 | 39,131 | 22 |
| 200 | 173,556 | 27 |

Only practice is saved, so the curve (`progression` in config.ts) can change without touching anybody's save. Power up
to 10 takes exactly what it did when 10 was the most there was. NPCs' skills are written as power (`powerThreshold`),
and NPCs stop improving by practice at level 30. For players, practice gains less as the skill rises: half as much at
level 25, a third at 50 (`progression.practiceHalvesAt`).

Core stats (STR, AGI, END and WITS) can grow to **60** through character level-ups, favoring the stats exercised
since the previous level. Character levels and their HP gains remain uncapped. Raising the old limits of 30 for
stats and 100 for skills leaves all existing XP thresholds, saved practice and earned levels intact; players at
the old limits resume growing through normal play. The `skills` command displays the configured skill cap and
only marks a skill as mastered when it reaches that cap.

## The skills

| Skill | What it does | Where |
| --- | --- | --- |
| Melee, Marksmanship, Archery | Hitting things. Bows and crossbows are Archery; other ranged weapons are Marksmanship | `combat.ts` |
| Athletics, Stealth, Perception, Hearing | Moving, hiding, noticing | `stealth.ts` |
| Sleight of Hand, Lockpicking | Stealing and locks (docs/THEFT.md) | `theft.ts` |
| Coercion | `threaten <person> [for money, for <item>, to leave]`; also talking down an attacker with a threat, `haggle hard`, and slightly better prices from timid traders | `coercion.ts` |
| Persuasion | `calm <person>`, `distract`, talking your way past an attacker, `haggle nicely`, and slightly better prices from sociable traders | `coercion.ts`, `conversation.ts` |
| Bartering | Every price, both ways (1% a point of power, half that past 10), and `haggle` | `economy.ts`, `haggle.ts` |
| First Aid | Bandages heal more; from level 9 they ease poison, sickness and burns; better `revive`; `diagnose` | `firstaid.ts` |
| Meditation | `meditate` gives back 3% more energy a point of power. Has to be taught (docs/FITNESS.md) | `meditation.ts` |
| Hacking | `hack <machine>` on computers, ticket machines, cameras, transmitters and laptops. Needs a battery pack or a charged solar panel | `hacking.ts` |
| Building | Stronger barricades and doors (8% a point of power), `reinforce barricade`, more back when dismantling | `building.ts` |
| Mechanics | Repairs, looking after weapons, stripping machines | `upkeep.ts`, `affordances.ts` |
| Crafting | Longer-lasting crafted gear | `commands.ts` |
| Cooking | Better meals, sometimes an extra serving; from level 6, a stew out of any foods (`cook jerky and beans`) | `commands.ts` |
| Animal Handling | Petting and taming | `world-actions.ts` |
| Survival | Searching, tracking, fishing, hunting | `scavenge.ts` |

Archery, Building, Mechanics and Animal Handling were split from broader skills. Until one is practised, a
player has half the broader skill's progress in it and an NPC has all of it (`PART_OF`).

## Costs

Coercion works on NPCs only, once a day each. It costs their good opinion, they won't deal with you for a day unless
you make good, and word gets round. Failing with somebody who'd fight starts a fight, except in safe places.
Robbing somebody ruthless costs no reputation. A failed haggle can put prices up for an hour, and
`haggle hard` costs some of the trader's good opinion whether it works or not.

The best bartering, haggle and mood still leave a trader's buying price above their selling price, fences included
(there's a test).

## Describing people

`self.ts` turns stats and skills into a sentence: "You're good with bartering and archery, fit, muscled, and
stealthy." It's in `inspect self` and `score`. Stats show from 14, skills from level 6 ("good", then "very good" at 18, "superb" at 36, "masterful" at 60, "legendary" at 85). Numbers are only in `skills`.
Others see somebody's build, and what they're good at depending on the observer's Perception.

`inspecting.ts` adds to a look: people (odds, mood, ailments), things (against what you're using, what they could
become, roughly what they'd fetch), and places (`inspect here`).

## Adding a skill

Add it to `Skill` (types.ts), `SKILLS` (progression.ts), the list in gm.ts, and `ARE` or `WITH` in self.ts. Call
`practice` wherever using it is resolved.

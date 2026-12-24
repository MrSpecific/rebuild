# Skills

Twenty skills, 0 to 10, learned by doing (`src/engine/progression.ts`). A success teaches 3, a failure 1,
at most once every 30 seconds. Nothing is chosen or spent.

| Skill | What it does | Where |
| --- | --- | --- |
| Melee, Marksmanship, Archery | Hitting things. Bows and crossbows are Archery; other ranged weapons are Marksmanship | `combat.ts` |
| Athletics, Stealth, Perception, Hearing | Moving, hiding, noticing | `stealth.ts` |
| Sleight of Hand, Lockpicking | Stealing and locks (docs/THEFT.md) | `theft.ts` |
| Coercion | `threaten <person> [for money, for <item>, to leave]`; also talking down an attacker with a threat | `coercion.ts` |
| Persuasion | `calm <person>`, `distract`, talking your way past an attacker | `coercion.ts`, `conversation.ts` |
| Bartering | Every price, both ways (1% a level), and `haggle` | `economy.ts`, `haggle.ts` |
| First Aid | Bandages heal more; from level 3 they ease poison, sickness and burns; better `revive`; `diagnose` | `firstaid.ts` |
| Hacking | `hack <machine>` on computers, ticket machines, cameras, transmitters and laptops. Needs a battery pack or a charged solar panel | `hacking.ts` |
| Building | Stronger barricades and doors (8% a level), `reinforce barricade`, more back when dismantling | `building.ts` |
| Mechanics | Repairs, looking after weapons, stripping machines | `upkeep.ts`, `affordances.ts` |
| Crafting | Longer-lasting crafted gear | `commands.ts` |
| Cooking | Better meals, sometimes an extra serving; from level 2, a stew out of any foods (`cook jerky and beans`) | `commands.ts` |
| Animal Handling | Petting and taming | `world-actions.ts` |
| Survival | Searching, tracking, fishing, hunting | `scavenge.ts` |

Archery, Building, Mechanics and Animal Handling were split from broader skills. Until one is practised, a
player has half the broader skill's progress in it and an NPC has all of it (`PART_OF`).

## Costs

Coercion works on NPCs only, once a day each. It costs their good opinion, they won't deal with you for a day unless
you make good, and word gets round. Failing with somebody who'd fight starts a fight, except in safe places.
Robbing somebody ruthless costs no reputation. A failed haggle can put prices up for an hour.

The best bartering, haggle and mood still leave a trader's buying price above their selling price, fences included
(there's a test).

## Describing people

`self.ts` turns stats and skills into a sentence: "You're good with bartering and archery, fit, muscled, and
stealthy." It's in `inspect self` and `score`. Stats show from 14, skills from level 2. Numbers are only in `skills`.
Others see somebody's build, and what they're good at depending on the observer's Perception.

`inspecting.ts` adds to a look: people (odds, mood, ailments), things (against what you're using, what they could
become, roughly what they'd fetch), and places (`inspect here`).

## Adding a skill

Add it to `Skill` (types.ts), `SKILLS` (progression.ts), the list in gm.ts, and `ARE` or `WITH` in self.ts. Call
`practice` wherever using it is resolved.

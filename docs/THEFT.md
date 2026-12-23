# Stealing

Code: `src/engine/theft.ts` (rules and numbers, in `THEFT`), `relationships.ts` (what people remember),
`reputation.ts` (deeds of kind `theft`), `src/engine/thieves.ts` (NPC thieves and getting things back, in `THIEVES`).

- **Pockets:** `steal from raider`, `steal knife from raider`, `pickpocket raider`. Never what's worn or in
  hand. People get a few dollars and one small thing in their pockets every two game days.
- **Stalls:** `steal rope` at a trader. Takes real stock. Dearer and heavier things are harder; over 3 kg can't be done.
- **The roll:** d20 + agility + Sleight of Hand, against 10 + wits + Perception + how wary they've become.
  Hidden +5, darkness and bad weather up to +8 (`conditions.ts`), asleep +6, distracted by somebody else +5. Miss by 4 or less and nobody knows.
- **Together:** `distract trader` holds someone's attention for 8 game minutes. It never helps the person doing it.
- **Caught:** the mark's opinion drops, word gets round, and they won't trade or work for you for a game day, unless
  you `give` back what you took or something worth as much. Off safe ground the bolder ones attack.
  A clean theft can still be seen by somebody else. Nobody thinks worse of you for robbing raiders.
- **Fencing:** a trader recognises their own goods for 14 game days. Anyone else will buy them, and a fence
  (`attrs.fence`) pays half as much again (`FENCE_PREMIUM` in `economy.ts`), always less than the thing would cost.
- **Players:** both must have PvP on, off safe ground, not in the same party. One small thing, or a tenth of their
  money up to $20, then not again for 12 game hours by anyone. Each party member standing with them is +3 against
  the thief. They find out ten game minutes later.
- **Locks:** Lockpicking covers car doors (`pick the lock on the van`) and any scenery check done with lockpicks.
  Players' own stashes can't be picked, only forced, and that needs PvP on for both (`docs/BASES.md`).

## Thieves who aren't players

Anyone whose template has `attrs.thief` (so far the chatty traveller, `pickpocket`). The world flag `npc:thieves` set to 0
turns them off.

- **You can see it coming.** They drift closer three game minutes before trying. Anyone looking at or speaking to
  them in that time puts them off, and they leave you alone for two game days.
- **You can stop it.** d20 + their agility and Sleight of Hand against 12 + your wits and Perception, +3 for each party
  member with you. If they miss, you always notice, and hitting them for it counts as standing up to them.
- **It's small.** One ordinary thing worth 2 to 15, or a tenth of your dollars up to $10 if you have $20. Never food,
  drink, medicine, dressings, lights, radios, bags, special finds, anything worn or in hand, or anything a job needs.
  At most once per two game days, and never in safe places, below level 2, or while you're idle, down or fighting.
- **You can get it back.** You notice five game minutes later, and which way they went if you were there. They stay next door for about three game
  hours. `accuse` (or talking to them) usually gets everything back, more surely with company or a weapon in hand; a bad
  try sends them one room on. Picking their pocket, or searching them, works too.
- **Or buy it back.** After two game days it's sold on, and any fence offers it to you for half the usual price.
  A friend who recovers it after that can leave you with two; the things are cheap enough not to matter.

## The Lamp Room

The lamp-keeper (`pdx_fence`) buys stolen goods in a cellar below the Shanghai Tunnels (`pdx_lamp_room`) and has three jobs:
Light Fingers, Set a Thief, What the Rust Gang Carries. They use the quest objective `{ type: "steal", from?, count, label }`,
which counts clean thefts from NPCs, for the thief and for whoever was distracting the mark.

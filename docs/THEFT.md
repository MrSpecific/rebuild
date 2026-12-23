# Stealing

Code: `src/engine/theft.ts` (rules and numbers, in `THEFT`), `relationships.ts` (what people remember),
`reputation.ts` (deeds of kind `theft`).

- **Pockets:** `steal from raider`, `steal knife from raider`, `pickpocket raider`. Never what's worn or in
  hand. People get a few dollars and one small thing in their pockets every two game days.
- **Stalls:** `steal rope` at a trader. Takes real stock. Dearer and heavier things are harder; over 3 kg can't be done.
- **The roll:** d20 + agility + Sleight of Hand, against 10 + wits + Perception + how wary they've become.
  Hidden +5, darkness and bad weather up to +8 (`conditions.ts`), asleep +6, distracted by somebody else +5. Miss by 4 or less and nobody knows.
- **Together:** `distract trader` holds someone's attention for 8 game minutes. It never helps the person doing it.
- **Caught:** the mark's opinion drops, word gets round, and they won't trade or work for you for a game day, unless
  you `give` back what you took or something worth as much. Off safe ground the bolder ones attack.
  A clean theft can still be seen by somebody else. Nobody thinks worse of you for robbing raiders.
- **Fencing:** a trader recognises their own goods for 14 game days. Anyone else will buy them.
- **Players:** both must have PvP on, off safe ground, not in the same party. One small thing, or a tenth of their
  money up to $20, then not again for 12 game hours by anyone. Each party member standing with them is +3 against
  the thief. They find out ten game minutes later.
- **Locks:** Lockpicking covers car doors (`pick the lock on the van`) and any scenery check done with lockpicks.
  Players' own stashes can't be picked, only forced, and that needs PvP on for both (`docs/BASES.md`).

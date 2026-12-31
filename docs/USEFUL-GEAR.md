# Useful gear

43 carried items, 4 things that stand in a room and 7 recipes, each tied to a
system the game already had. The catalog is `src/engine/useful-gear.ts` (data);
what the items do is `src/engine/gear-uses.ts`, with its tuning in `GEAR`.

They turn up in the search tables and with scavenger traders. The starter trader
carries canteens, purification tablets and tomato seeds. Saved traders get the
new stock once (`usefulStockV1`); existing non-starter traders receive the eight
additional instruments through `instrumentStockV1`, preserving existing counts.

## What they're for

- **Water.** A canteen holds several drinks and remembers whether they're clean.
  Tablets clean murky water, as does a cooking pot over a fire. A rain barrel
  fills while it rains.
- **Growing.** A planter takes one crop at a time: tomatoes, corn, potatoes,
  yarrow, carrots, beets, onions, cabbages, peas, or winter squash. Rain or a
  watering doubles the pace for a while. The [homestead catalog](HOMESTEAD-CATALOG.md)
  adds six crops plus more cookware, bedding, and writing tools.
- **Camping.** Sleeping bags and blankets are bedding, a tent is a roof you can
  carry, and a camp stove is a fire that lights in any weather.
- **Food.** A fishing rod beats bare hands, a fish trap works while you're away,
  and a game call helps with tracking.
- **Body.** Charcoal tablets settle poison, a first aid kit holds several
  bandages, a respirator keeps smoke out, a sun hat eases thirst in the heat.
- **Quiet.** A ghillie cloak helps you hide outdoors and soft shoes everywhere.
- **Trouble.** Smoke hides your party, firecrackers scatter animals, pepper spray
  stops one attacker, and a flare gives light that can be seen from far off.
- **Tools.** Hatchet, claw hammer, bolt cutters, multitool, grappling hook and
  work gloves carry the tool tags other systems already ask for.
- **Company.** The harmonica has twelve paired performer/listener descriptions;
  eight more [portable instruments](INSTRUMENTS.md) each have six pairs.
  Live music can cheer an NPC, pass without much interest, or prompt a request
  for quiet. Taste varies by individual and sociability; mood and friendship
  also affect the response. Templates can set `npc.musicTaste` to `enjoys`,
  `indifferent`, or `quiet`. Listeners who enjoy it gain mood and regard;
  those who want quiet lose a little mood and may move to an adjacent area.
  Stationary NPCs, followers, people keeping promises, and active combatants
  keep their commitments. Departures respect ordinary exits, barricades, and
  roaming limits. Both performers and NPC listeners have a three-game-hour
  effect cooldown shared across instruments and saved across reloads. Playing still varies during cooldown;
  awake online players retain the existing heartened benefit.
- **The time.** Without a timepiece, `time`, `weather` and the top bar only say
  roughly how late it is ("late afternoon"). A wristwatch gives the exact time while
  it's on your wrist, a pocket watch or alarm clock while it's on you (not in a bag)
  or, for everybody there, standing in the room. A sundial gives the nearest quarter
  hour in sunshine. Hands need some light to read; the digital and dive watches glow.
  A place can have a public clock that runs (`clock` on its `AreaDef`; Gastown's does).
  Items are in `timepieces.ts`, the rules in `telling-time.ts`: use `sayTime` or
  `exactTime` for any new text that tells a player the hour.
- **The rest.** Binoculars and a solar charger.

## Adding another

Add the template to `USEFUL_GEAR` with at least one tag from `capabilities.ts`
(the world validator insists), then put it in `USEFUL_STOCK` or a search table.
If it only needs a tool tag, a worn bonus (`shade`, `stealth`, `search`) or
portions, no code is needed. Otherwise add an attempt to `useGear`, and a button
to `gearActions`. A refusal says what's in the way, never what to type.

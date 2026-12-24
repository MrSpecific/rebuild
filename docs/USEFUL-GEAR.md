# Useful gear

33 carried items, 4 things that stand in a room and 7 recipes, each tied to a
system the game already had. The catalog is `src/engine/useful-gear.ts` (data);
what the items do is `src/engine/gear-uses.ts`, with its tuning in `GEAR`.

They turn up in the search tables and with scavenger traders. The starter trader
carries canteens, purification tablets and tomato seeds. Saved traders get the
new stock once (`usefulStockV1`).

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
- **The rest.** Binoculars, a solar charger, a harmonica.

## Adding another

Add the template to `USEFUL_GEAR` with at least one tag from `capabilities.ts`
(the world validator insists), then put it in `USEFUL_STOCK` or a search table.
If it only needs a tool tag, a worn bonus (`shade`, `stealth`, `search`) or
portions, no code is needed. Otherwise add an attempt to `useGear`, and a button
to `gearActions`. A refusal says what's in the way, never what to type.

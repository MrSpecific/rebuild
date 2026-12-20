# Clothing, armor, components, and utility gear

This expansion adds 40 items and 12 recipes in `src/engine/expedition-gear.ts`.
All items can be found through the existing search tables or bought from
wandering traders. Saved traders receive the new wares once without restoring
depleted stock. Selected hostile NPCs also have new clothing, armor, and utility
gear in their bonus-loot pools.

## Clothing and armor

Clothing uses separate slots: head, neck, torso, outer layer, legs, feet, and
hands. You can wear a sweater under a parka while also wearing a backpack and
body armor. Only one item fits each clothing slot; a headlamp and a beanie
compete for the head slot. A carried headlamp still works without being worn.

The clothing catalog includes wool beanies, scarves, flannel shirts, sweaters,
fleece jackets, winter parkas, canvas coats, cargo trousers, thermal trousers,
hiking boots, insulated boots, and wool gloves.

Worn insulation reduces the **additional hunger from cold weather** by 15% per
point, capped at 90%. Carrying the same clothes without wearing them gives no
protection. Ordinary hunger and hot-weather thirst are unchanged. Better item
quality improves insulation. Clothing does not add bag space.

The body-armor catalog adds padded cloth vests, reinforced denim jackets,
motorcycle jackets, chainmail vests, ballistic vests, plate carriers, and scrap
cuirasses. They use the existing single body-armor slot. Protection varies by
damage type, and heavier armor imposes a defense penalty from bulk. All ratings
are game balance values.

Try `wear winter parka`, `remove wool beanie`, `inspect plate carrier`, and
`inventory`. Wear suggestions exclude occupied slots.

## Materials and crafting

New components include fabric patches, leather strips, sewing thread, metal
plates, fasteners, rubber sheets, copper coils, LED modules, glass jars, and lamp
wicks. Some also work in freeform crafting. Battery packs and lamp oil serve as
both crafting ingredients and light refills.

Recipes add fabric patches, leather strips, wicks, padded vests, scarves, scrap
armor, repair kits, jar lamps, electric lanterns, noise traps, caltrops, and
portable snare kits. `recipes` lists consumed materials and required tools.
Sewing kits and equipment repair kits also work with `repair <item>`.

## Portable lights

LED flashlights, headlamps, electric lanterns, hooded oil lanterns, and jar lamps
have persistent on/off state and remaining charge or fuel.

- `light <item>` or `turn on <item>` switches it on.
- `douse <item>` or `turn off <item>` switches it off.
- `use <item>` toggles it.
- `refill <item>` consumes one matching battery pack or lamp-oil refill.
- `inspect <item>` shows state, remaining charge, runtime, and refill type.

Battery lights work immediately. Oil lights require an ignition source and
must be extinguished before refilling. They provide light without cooking heat.
An active light illuminates its area when carried at hand, worn, in a worn bag,
or left on the ground. It drains over game time, pauses while off, and remains
as an empty item when exhausted. Better quality increases runtime. Duplicate
lights get separate inventory rows and controls.

The original wind-up flashlight keeps its existing unlimited-light behavior.

## Traps

`set caltrops` and `set noise trap` deploy carried, single-use obstacles. Setting
a combat trap costs five energy and a combat cooldown. Each player can have one
combat trap armed per area. Safe areas reject combat traps.

Traps affect NPCs attacking the setter or their current party, while the setter
is present, online, and awake. They do not trigger on players or NPC bystanders.
Caltrops interrupt an attack at close range and knock the attacker down; a
noise trap reveals the attacker and costs it an attack turn. Triggering spends
the trap. Only its setter can `disarm <trap>` beforehand, leaving it on the
ground ready to pick up. Armed traps cannot be picked up.

`set snare` deploys a carried wildlife snare kit outdoors. It uses the existing
small-game population and catch system; check it with `look in snare` and take
the catch from the snare. Existing `build snare` crafting still works.

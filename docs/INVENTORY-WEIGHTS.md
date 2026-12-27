# Stockpile weights

Weight revision 2 reduces ammunition weight by 75% relative to revision 1. It covers firearm rounds, shotgun shells, field and Portland arrows, crossbow bolts, and steel sling shot. Each family retains its relative weight; weightless currency rounds remain weightless.

Batteries and small crafting supplies or seeds weigh 50% less. The small-supply cutoff is 0.15 weight units after revision 1; this includes nails, paracord, fabric patches, arrow components, and small repair materials. Bulk lumber and metal remain heavier hauling choices.

Examples for 100 units:

| Supply | Previous total | New total |
| --- | ---: | ---: |
| Field arrows | 2.4 | 0.6 |
| Portland arrows / bolts | 4 | 1 |
| 12-gauge shells | 3.2 | 0.8 |
| .308 rounds | 2.4 | 0.6 |
| .22 LR rounds | 0.8 | 0.2 |
| Radio batteries | 20 | 10 |

Quantities, prices, damage, quality, and carrying capacities are unchanged. These are game balance weights.

`src/engine/item-weights.ts` applies revisions in order. Original unversioned items receive both revisions; revision-1 saves receive only the second. The catalog, saved-area loader, and inventory transfers use the same function. The saved version prevents repeated reductions on reload. Explicit spawn weight overrides already use current units.

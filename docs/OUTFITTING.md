# Lighter packs and expanded outfitting

Portable equipment weighs 20% less. Food weighs 50% less; medicines, dressings,
and other medical supplies weigh 75% less. Small crafting materials and seeds
weigh 50% less. Drinks, including their containers, use the 20% reduction.
Fixed fixtures and structures keep their original weight.

Examples in carrying units:

| Item | Before | Now |
| --- | ---: | ---: |
| Backpack | 1 | 0.8 |
| Pipe | 3 | 2.4 |
| Canned beans | 1 | 0.5 |
| Bandage | 0.2 | 0.05 |
| Acetaminophen package | 0.1 | 0.025 |
| Full canteen | 1.8 | 1.44 |

Existing saved items receive the reduction once when loaded. Partly used packages
retain their remaining servings; package and empty-container weights scale together.
Grades, prices, stack quantities, ownership, and weapon hand requirements remain intact.

## Forty additional items

- Protection: knee pads, elbow pads, padded knee wraps, combat helmet, riot helmet,
  Kevlar vest, riot shield, reinforced wooden shield.
- Clothing: field jacket, rain poncho, work coveralls, thermal shirt, linen shirt,
  leather work boots, fingerless gloves, balaclava.
- Weapons: patrol baton, brush machete, hunting knife, quarterstaff, splitting axe,
  sledgehammer, recurve bow, hunting crossbow.
- Ammunition: field arrows for the recurve bow and field bolts for the crossbow.
- Tools: adjustable wrench, screwdriver set, combination pliers, folding saw,
  entrenching tool, socket set, sewing awl, utility shears.
- Supplies: oat bar, dried mango, canned mackerel, sesame crackers, gauze roll,
  field dressing.

All forty are available in existing search locations and from wandering traders
outside starter areas. Tailors carry clothes and pads; mechanics and toolsmiths
carry tools; herbalists carry dressings; cooks carry the new foods. Starter shops
receive a smaller selection of supplies, clothes, and a screwdriver set. Existing
merchant inventories update without resetting sold-out quantities.

Tools provide their described repair, cutting, digging, hammering, or prying
capabilities. New dressings support both `use field dressing` and `bandage me`;
the Bandage button uses the selected item. Food can be eaten normally.

## Hand requirements

The pack, shops, player trades, and pickup lists show a hand icon with a
**1-handed** or **2-handed** label for weapons. Shields show **Off hand**.
Inspecting a held item or a catalog entry explains the same requirement and any
shield restriction. These labels use the combat rules, including weapon-specific
overrides, so lighter carrying weights do not imply that a weapon needs fewer hands.

## Wearing protection

`wear knee pads`, `wear elbow pads`, and `wear combat helmet` add protection
alongside body armor. Knee pads and elbow pads have their own slots. Helmets share
the head slot with hats, so remove a hat first. Kevlar vests occupy the body-armor
slot. Clothing provides its listed insulation.

Supplementary armor adds at most two points of general damage absorption and two
points of resistance to each damage type. Body armor adds its own protection.
Pieces that absorb damage take wear. These are game balance values.

Use `wear riot shield` or `wear wooden shield` with a one-handed weapon or an empty
main hand. A shield occupies the off hand; dual wielding and two-handed weapons
require removing it first. Shields add bulk and can block melee blows. They give
no protection against bullets, even at higher quality, and cannot protect an
unconscious or otherwise helpless character.

## Crafting

A sewing kit is retained for all three recipes:

| Recipe | Consumed materials |
| --- | --- |
| `craft padded knee wraps` | Two fabric patches, sewing thread |
| `craft knee pads` | Rubber sheet, fabric patch, leather strip, sewing thread |
| `craft elbow pads` | Rubber sheet, fabric patch, sewing thread |

## Implementation

`src/engine/outfitting-catalog.ts` defines the additions and stock lists.
`src/engine/item-weights.ts` normalizes original authored weights, with a version
on each item to prevent repeated reductions. Both core and regional catalogs are
normalized after registration; saved area entities migrate on load and transferred
catalog items migrate on insertion. Explicit spawn weight overrides use current
units. Free-crafted items retain their weight version when their stats change.

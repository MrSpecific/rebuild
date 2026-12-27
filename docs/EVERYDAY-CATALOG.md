# Pantry, camp meals, and everyday equipment

This expansion adds 26 items, six cooking recipes, and twelve crafting recipes
in `src/engine/everyday-catalog.ts`. All equipment uses the existing clothing,
container, tool, and crafting rules.

## Food and cooking

Eight ready-to-eat pantry foods join shops and food searches: canned lentils,
chickpeas, chopped tomatoes, sweetcorn, and tuna; dried apricots, roasted peanuts,
and oat biscuits. The five tins also satisfy requests for generic canned food.
Juicy vegetables help with thirst; dry biscuits, peanuts, and tuna increase it.

Use `cook recipes` to check ingredients, then cook a named meal at a fire.
Ingredients can come from your inventory, any bag you carry, or loose supplies nearby.
The caravan cook sells the meals and prepares them through the existing paid
cooking service, using ingredients you carry.

| Meal | Ingredients consumed | Servings |
| --- | --- | --- |
| Lentil potage | Lentils, potato, filtered water | 2 |
| Tomato chickpea skillet | Chickpeas, canned tomatoes, cooking fat | 2 |
| Tuna cakes | Tuna, crackers, egg | 2 |
| Corn fritters | Sweetcorn, grain, egg, cooking fat | 3 |
| Apricot trail crumble | Dried apricots, oat biscuits, peanut butter | 3 |
| Tomato grain pot | Canned tomatoes, grain, filtered water | 2 |

Try `cook chickpeas and canned tomatoes` or `cook lentil potage`. Ingredient
names select a recipe; the complete recipe is still required. Each serving is
a separate item to eat, store, or give away.

## Clothing and bags

Six new layers offer lighter alternatives to existing cold-weather gear.
Insulation reduces additional hunger from cold by 15% per point while worn,
subject to the existing 90% cap and item-quality rules.

| Clothing | Slot | Insulation | Weight (kg) |
| --- | --- | --- | --- |
| Patchwork hood | Head | 1.5 | 0.35 |
| Soft neck wrap | Neck | 0.5 | 0.1 |
| Wool undershirt | Torso | 1 | 0.35 |
| Padded coat liner | Outer | 2 | 0.9 |
| Patched overalls | Legs | 1 | 1.1 |
| Felt-lined boots | Feet | 1 | 1.3 |

Only one item fits each slot. Clothes provide warmth but no extra carrying
capacity. The tailor stocks every new layer and bag.

| Bag | Slot | Storage (kg) | Added carry capacity (kg) | Accepts |
| --- | --- | --- | --- | --- |
| Forager's satchel | Shoulder | 8 | 5 | Food, seeds, hides, medicinal herbs |
| Medical belt roll | Waist | 3 | 2 | Medical supplies and medicines |
| Maker's tool roll | Waist | 5 | 3 | Blades, prying, hammering, digging, repair and writing tools, sewing thread |

Carrying capacity increases only while the bag is worn. Contents of any bag
you carry remain usable, and both belt rolls offer quick access while worn. Try `wear medical roll`
and `put bandage in medical roll`. The two rolls compete for the waist slot.

## Tools and crafting

The hand trowel provides `dig:2`, the pocket pry bar provides `pry:2`, and the
carpenter's mallet provides `hammer:3`. They work with existing scenery and
crafting requirements. The mallet also works as a modest bashing weapon.

All twelve equipment items have recipes. `recipes` shows materials and tools;
required tools remain after crafting.

| Craft | Materials consumed | Tools required |
| --- | --- | --- |
| Patchwork hood | 2 fabric patches, sewing thread | Sewing kit |
| Neck wrap | Rag, sewing thread | Sewing kit |
| Wool undershirt | 2 fabric patches, sewing thread | Sewing kit |
| Padded liner | 3 fabric patches, 2 sewing thread | Sewing kit |
| Patched overalls | 2 fabric patches, leather strip, sewing thread | Sewing kit |
| Felt boots | Hide, fabric patch, leather strip, sewing thread | Sewing kit, blade |
| Forager satchel | 2 fabric patches, paracord, sewing thread | Sewing kit |
| Medical roll | Fabric patch, leather strip, sewing thread | Sewing kit |
| Maker's roll | Hide, leather strip, sewing thread | Sewing kit, blade |
| Hand trowel | Metal plate, leather strip | Hammer |
| Pocket pry bar | 2 scrap, leather strip | Hammer |
| Carpenter's mallet | Firewood, plank, fasteners | Blade |

## Finding and buying

Food searches can find the pantry additions; clothing searches find layers,
supply searches find bags, and tool searches find hand tools. General searches
can also yield clothes, medical searches the medical roll, and water searches
the forager's satchel. Area-specific search tables still take precedence.

Outlying wandering traders sell all twenty pantry and equipment additions.
Starting shops gain the eight pantry foods, neck wrap, undershirt, hand trowel,
and medical roll. The cook stocks pantry foods and prepared meals; the herbalist
carries the medical roll. The mechanic and toolsmith stock the tools and maker's
roll. The river outfitter offers the forager's satchel, peanuts, and apricots;
the seed keeper offers the satchel and trowel.

Saved merchants receive their additions once, preserving custom wares and
existing stock counts. Sold-out items replenish through normal timed restocking.

# Gardening, camp equipment, and writing supplies

This catalog contains 39 items, ten cooking recipes, and seven crafting recipes
in `src/engine/homestead-catalog.ts`.

## Ten more crops

Carrots, beets, onions, cabbages, peas, winter squash, radishes, turnips, leeks,
and kale join tomatoes, corn, potatoes, and yarrow. Each added crop has its own
seed packet and edible harvest. The seed keeper sells all fourteen seed varieties
and the ten added vegetables.
Outlying wandering traders also carry the additions; food searches can find the
new seeds. Fresh vegetables come from growing or buying them.

Build a planter, then try `plant carrot seeds`, `water carrots`, and
`harvest carrots`. A planter holds one crop. Growth takes 60 game hours without
watering; rain and watering accelerate it under the existing gardening rules.
An ordinary harvest yields three items, or five after tending twice. There is
a 75% chance of recovering a seed packet for another planting. Crops retain
their progress, tending, and ownership across saves.

All fourteen crops have distinct descriptions for shoots, developing plants, and
harvest-ready growth. Planters still state readiness and soil moisture separately.
The growth times and yields are game rules, shared across crops.

Seeds can be stored in a forager's satchel and planted directly from the worn
bag. `put carrot seeds in forager satchel` stores them; `put carrot seeds in
planter` plants them. An explicit planter target selects that bed.

## Meals from the garden

All ten meals require a fire and make two servings. `cook recipes` lists
ingredients and missing supplies. The caravan cook sells the meals and can
prepare them through the paid cooking service using ingredients you carry.

| Meal | Ingredients |
| --- | --- |
| Root vegetable stew | Carrot, beet, potato, filtered water |
| Onion potato soup | Onion, potato, filtered water |
| Braised cabbage | Cabbage, onion, cooking fat |
| Pea grain pilaf | Garden peas, grain, onion, filtered water |
| Squash lentil stew | Winter squash, canned lentils, filtered water |
| Beet carrot hash | Beet, carrot, egg, cooking fat |
| Leek barley soup | Leek, barley grits, onion, filtered water |
| Turnip pea stew | Turnip, split peas, onion, filtered water |
| Kale bean pot | Kale, canned beans, canned tomatoes, filtered water |
| Skillet radishes | Radish, onion, cooking fat |

Try `cook root vegetable stew` or `cook squash and lentils`. Ingredient-based
commands still require the full recipe. Ambiguous ingredient lists ask you to
choose a meal before consuming anything.
Barley grits and split peas use one portion from their four-portion packets.

## Cookware and bedding

A folding mess tin (0.35 kg), camp kettle (0.7 kg), and deep iron skillet
(1.8 kg) join the cooking pot. All three can boil dirty water over a fire,
whether carried, accessible in a worn bag, or on the ground. The vessel is kept.
`purify water` also uses a nearby vessel and fire when no tablets are available.
A stove supplies heat but does not itself hold water.

Three bedding choices improve resting and sleeping recovery while held:

| Bedding | Weight (kg) | Warmth |
| --- | --- | --- |
| Woven coverlet | 0.7 | 1 |
| Canvas sleep roll | 1.8 | 2 |
| Fleece sleeping liner | 0.6 | 2 |

Only the warmest accessible bedding contributes; carrying several does not
stack their benefits. Existing shelter and recovery rules still apply.

## Writing tools

A carpenter's pencil, charcoal pencil, and tailor's chalk work with notes,
graffiti, and signs. All have the writing capability and limited durability:
30, 12, and 16 uses respectively. Notes still consume ordinary paper.

Try `write meet at the garden`, `read note`, or
`write SAVE THE SEEDS on the wall`. Writing tools also fit the maker's roll.

## Crafting and shops

`recipes` lists these seven additions. Materials are consumed; tools are kept.

| Craft | Materials | Required tool |
| --- | --- | --- |
| Woven coverlet | 2 rags, sewing thread | Sewing kit |
| Canvas sleep roll | Tarp, 2 fabric patches, paracord, sewing thread | Sewing kit |
| Fleece sleeping liner | 2 fabric patches, 2 sewing thread | Sewing kit |
| Mess tin | Metal plate, wire | Hammer |
| Camp kettle | 2 metal plates, wire, fasteners | Hammer |
| Iron skillet | 2 metal plates, scrap, fasteners | Hammer |
| Charcoal pencil | Charcoal, firewood, sewing thread | Blade |

Supply searches can find cookware and bedding; knowledge searches can find
writing tools. Tool searches also yield carpenter's pencils, and clothing
searches can yield tailor's chalk. Area-specific search tables retain priority.

The cook and toolsmith sell cookware. The tailor sells bedding and chalk;
the stationer sells all three writing tools. The river outfitter stocks the
mess tin, kettle, and canvas sleep roll. Outlying wandering traders carry all
new seeds, produce, and equipment. Starting wandering shops keep their current
smaller selection.

Saved merchants gain the current wares once (`homesteadStockV2`), including shops
that already received the first homestead expansion. Custom wares and
stock counts remain intact, including sold-out items. Normal timed restocking
continues to replenish them.

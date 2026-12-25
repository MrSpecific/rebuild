# Workshop and pantry catalog

This expansion adds 48 items and 14 recipes. All items can be found through
existing search locations or bought from wandering traders outside starter areas.
Specialists stock the parts of the catalog they work with. Saved merchants gain
the new wares once, without resetting depleted stock.

## Equipment

| Library | Additions |
| --- | --- |
| Weapons | Framing hatchet, brush billhook, camp cleaver, oak cudgel, boar spear, long-handled maul, target longbow, compact crossbow |
| Protection | Padded gambeson, motorcycle helmet, welder's apron, leather elbow guards, padded work mittens, reinforced work trousers, leather kneeguards, round buckler |
| Utility items | Canvas tool roll, insulated lunch bag, felt bedroll, cork float rig, pin punch set, cobbler's pliers, hand drill, steel file |

Weapons display their hand requirements. The hatchet, billhook, cleaver, and cudgel
use one hand; the spear, maul, longbow, and crossbow require both hands. The longbow
uses existing field arrows and the crossbow uses field bolts.

The gambeson and apron occupy the body-armor slot. The helmet, elbow guards,
mittens, trousers, and kneeguards occupy their named clothing or protective slots.
The buckler occupies the off hand and follows the existing shield restrictions.
Armor uses the existing limits on supplementary protection.

The tool roll sits at the waist and holds repair, cutting, sharpening, hammering,
and prying tools. The lunch bag hangs from the shoulder and holds food and drinks.
Each holds six weight units and adds three to carrying capacity. The bedroll
provides bedding, the cork rig works for fishing, the steel file sharpens blades,
and the other tools supply their listed repair or hammering capabilities.

## Materials and crafting

New materials: brass rivets, canvas webbing, felt sheets, cork sheets, steel buckles,
wooden toggles, heavy thread, and canvas panels. Every material has a recipe use.

| Command | Consumed materials | Tool retained |
| --- | --- | --- |
| `craft canvas tool roll` | Canvas panel, webbing, buckle, heavy thread | Sewing kit |
| `craft insulated lunch bag` | Canvas panel, felt, webbing, heavy thread | Sewing kit |
| `craft felt bedroll` | Two felt sheets, canvas panel, heavy thread, wooden toggle | Sewing kit |
| `craft cork float rig` | Cork sheet, heavy thread, fish hook | Blade |
| `craft padded gambeson` | Two canvas panels, two felt sheets, heavy thread | Sewing kit |
| `craft leather elbow guards` | Two leather strips, brass rivets, webbing | Hammer |
| `craft padded work mittens` | Fabric patch, felt, heavy thread | Sewing kit |
| `craft leather kneeguards` | Leather strip, felt, buckle, heavy thread | Sewing kit |

## Pantry and cooking

New ingredients: buckwheat, pearl millet, red lentils, couscous, dried cranberries,
pumpkin kernels, smoked paprika, ground cumin, dried leeks, and powdered milk.
Each package contains four cooking portions. Recipes consume portions, preserving
what remains. Cranberries and pumpkin kernels can also be eaten directly.

Cook at a fire:

| Command | Ingredients | Servings |
| --- | --- | ---: |
| `cook creamy buckwheat` | Buckwheat, powdered milk, cranberries, water | 2 |
| `cook leek lentil soup` | Red lentils, dried leeks, smoked paprika, water | 2 |
| `cook cranberry couscous` | Couscous, cranberries, water | 2 |
| `cook seeded millet cakes` | Pearl millet, pumpkin kernels, egg, cooking fat, water | 3 |
| `cook spiced buckwheat` | Buckwheat, cumin, dried leeks, cooking fat, water | 2 |
| `cook honey camp custard` | Powdered milk, egg, honey, water | 2 |

## Where to look

- Weapon searches can yield weapons and protective gear.
- Tool searches can yield utility items; scrap searches can yield the new materials.
- Food searches can yield pantry ingredients and prepared meals.
- Toolsmiths carry weapons and workshop tools; mechanics carry tools and materials.
- Tailors carry sewn protection, bags, bedding, and materials.
- River outfitters carry bucklers, cork rigs, bedrolls, lunch bags, and cork sheets.
- Camp cooks carry all new pantry ingredients and meals.

The definitions live in `src/engine/workshop-catalog.ts`. Weight normalization,
hand labels, armor slots, ingredient portions, and icon selection use the shared
systems already used by the other catalogs.

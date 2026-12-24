# Bramble Hollow

A fictional Heartland district with 16 rooms, four resident specialists, 20 new
items, and 15 crafting, cooking, brewing, and distillation recipes.

## Getting there

- From **Cedar Vale's Terraced Kitchen Gardens**, go **east** along Bramble Lane:
  one game hour, four kilometers. Go west to return.
- From **Riverside's East Siding**, go **north** along the orchard towpath:
  three-quarters of a game hour, three kilometers. Go south to return.
- The safe hub is **Bramble Hollow Market**. Routes through the orchard and creek
  form loops; the cellar is optional, and every room has a free route back home.

Travel distances are authored gameplay values. The map starts with visited places
and adjacent hints, then fills in as you explore.

## People and places

| Place | Resident or activity |
|---|---|
| Market | Orchard keeper: fresh fruit, baskets, pruning knives, honey |
| Preserving Kitchen | Preserves cook: ingredients, meals, preserves, paid cooking, and a public fire |
| Sleeping Loft | Sheltered beds and a shared donation hamper |
| Cooperage | Orchard cooper: tools, containers, working clothes, and equipment repairs |
| Brewhouse | Cellar brewer: cultures, fruit, brewing equipment and drinks; a fire for distillation |
| Old Fruit Rows | Windfall fruit, foraging, and deer |
| Clover Hive Walk | Donated honey; working hives are left undisturbed |
| Patched Glasshouse | Fictional remedy herbs and an apothecary kit |
| Drying Shed | Packed fruit salvage and raccoons |
| Willow Creek and Willow Stand | Fishing, water, basket material, and foxes |
| Packing Shed | Repair the sorting frame, then recover its supply bundle |
| Towpath and Ridge | The Riverside connection, route markers, views, and owls |

`list` shows the local specialist's stock. `services preserver` offers cooking;
`services cooper` offers repairs. Each new NPC has distinct dialogue, skills,
temperament, and a personal history.

## Catalog additions

| Category | New items |
|---|---|
| Fruit | Orchard apples, pears, plums, blackberries |
| Preserves | Apple butter, pear compote, plum jam, blackberry jam |
| Meals | Fresh apple porridge, pear grain bowl, plum crumble, berry oatcakes |
| Materials and gear | Willow rods, gathering basket, pruning knife, orchard apron, waxed cape |
| Brewing | Pear perry, plum wine, pear spirit |

Use `cook recipes` for meals and preserves. Preserves produce one jar with four
edible servings; eating consumes only one serving. They use two fruit portions,
honey, filtered water, and empty glass jars. The kitchen's paid cooking service
supports them too. Skilled cooking can yield extra output under the existing rules.

`craft gathering basket` uses three willow bundles, a rag, and sewing thread,
with a blade kept. The basket occupies the shoulder slot, holds ten weight units
of food, seeds, or crafting ingredients, and adds six carrying capacity while
worn. Its contents remain available for recipes. The pruning knife works as a
blade; the apron occupies the torso slot and the cape the outer slot.

`brew pear perry` uses two pears, culture, and water; it takes eight game hours.
`brew plum wine` uses two portions of plums, honey, culture, and water; it takes
ten. Both yield a four-serving bottle. Use `brew status` and `brew collect` to
manage the crock. `distill pear spirit` consumes four perry servings and produces
two spirit servings at a still beside a fire. Alcohol uses the existing impairment
rules. Recipes and times are game abstractions.

The new wares also enter suitable search pools and existing specialist shops.
Saved merchants receive additions once without resetting their stock counts;
starter wandering shops retain their smaller assortment.

## Salvage and shared harvests

- A prying tool opens the swollen brewhouse hatch. Bring a light to search the
  cellar trunk for brewing supplies. The ladder up is always available.
- Repair the packing shed's sorting frame with **two packets of fasteners and a
  plank**, then `lower sorting frame`. It yields a basket, cape, and thread.
- `cut cutting bed` at the willow stand requires a blade and yields three bundles.
- Donation containers and these special harvests are shared, once-per-area
  rewards. Their state persists across saves; another player cannot claim the
  same reward again. Ordinary searching follows the usual replenishment rules.
- Scenery rewards use the existing pickup menu; `collect all` takes the offered
  items. Missing tools, materials, or light do not consume the reward.

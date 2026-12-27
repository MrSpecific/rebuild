# Packs and carrying gear

Packs trade off cost, empty weight, storage, and the extra load they support while worn. Storage space and carrying capacity are separate: putting things in a bag does not make their weight disappear. Only one item can occupy each equipment slot. Back, shoulder, waist, and chest gear can be combined.

Carrying capacity is a comfortable load: exceeding it is allowed, with slower movement and attack recovery. Bag storage remains a firm limit. See [overburdened rules](OVERBURDENED.md).

The new catalog uses the existing quality system. Found gear can roll Common through Legendary; higher grades increase storage and carrying support and retain those stats through saves and travel. Shop catalog items use their base stats. Construction and price vary independently of found quality: an ultralight pack costs more than a larger canvas portage pack because it saves empty weight.

| Item | Slot | Worn carry bonus | Storage | Empty weight | Base value |
| --- | --- | ---: | ---: | ---: | ---: |
| Patched daypack | Back | 8 | 12 | 0.36 | 5 |
| Commuter backpack | Back | 16 | 22 | 0.68 | 22 |
| Wicker pack basket | Back | 18 | 26 | 1.44 | 14 |
| Ultralight trail pack | Back | 24 | 30 | 0.48 | 85 |
| Canvas portage pack | Back | 32 | 44 | 2.08 | 68 |
| Expedition frame pack | Back | 38 | 50 | 2.88 | 115 |
| Courier's shoulder bag | Shoulder | 10 | 14 | 0.68 | 28 |
| Canvas shoulder duffel | Shoulder | 16 | 24 | 1.20 | 32 |
| Medical haversack | Shoulder | 8 | 12 | 0.56 | 36 |
| Zippered hip pouch | Waist | 3 | 4 | 0.16 | 10 |
| Padded lumbar pack | Waist | 7 | 9 | 0.48 | 30 |
| Salvager's pocket vest | Chest | 5 | 7 | 0.60 | 24 |

Weights reflect the shared catalog weight adjustment. Prices at the counter vary with stock, relationships, and local conditions.

The haversack accepts medical supplies and medicines. The hip pouch, lumbar pack, and pocket vest accept items weighing at most one unit each. All four are quick to reach during combat. They provide carrying support, not armor. Other new bags accept general cargo, subject to the existing size and nesting rules.

`inspect` shows actual storage, carrying bonus, empty weight, and restrictions, including catalog previews at a shop. `compare` compares gear for the same slot. Wear gear to gain its capacity and use supplies inside it without unpacking.

## Availability

- Starter wandering shops add the patched daypack, commuter backpack, and hip pouch. Wandering traders elsewhere have the full selection.
- Tailors sell repaired and urban bags; river outfitters sell trail and hauling packs; toolsmiths offer baskets, duffels, and pocket vests.
- Portland's fence carries urban and lightweight gear. Continental quartermasters and Redoubt storekeepers carry expedition and medical bags. Emmett Loomis stocks baskets, courier bags, and portage packs.
- Small repaired bags occur in easy supplies finds, ordinary bags in medium finds, and larger or specialized gear in hard supplies, medical, or tools finds.
- Craft a patched daypack, wicker pack, or salvager's vest using the recipes in `src/engine/pack-catalog.ts`. Crafting retains the required sewing kit or blade.

The `packStockV1` migration appends the appropriate selection to saved merchants once, preserving their custom wares and existing stock counts. It does not refill sold-out equipment. Fresh templates are registered both with the engine catalog and after named world merchants load.

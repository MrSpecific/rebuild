# Fishing

`fish spot` opens the panel. Cast nearby or farther out, then watch for a strike.
A quiet first check leaves the line out; later checks use current weather, gear,
skill, tides and shared fishing pressure. `fish wait` checks the current state,
not a new roll. `fish reel` retrieves an empty line; `fish recast [near|deep]`
repositions it. Recasting costs energy. Quiet casts last up to five real minutes.
Hook, fight and keep/release decisions remain player actions; neither idle time
nor reconnecting grants a catch. Sitting/resting is supported, including normal
energy recovery. Sleep, travel, combat and losing the tackle end the cast.

The panel plays the fight in the page the moment a button is pressed, from what came with the
bite, and sends each move behind it (DESIGN.md, "Showing a press at once"). Moves made in the
panel aren't told in the transcript, only how the fight ends; typed ones are told in full. The
picture (`public/fishing-scene.js`) follows the hour, the weather and the kind of water.

Habitat pools separate streams, rivers, lakes, ponds, estuaries, sandy surf and
rocky saltwater shores. Elevation and watershed/region clues refine freshwater
populations. `AreaDef.fishing` can override habitat, supply an explicit species
list, or disable fishing with `habitat: "none"`. Known examples include Trillium
Lake and the Deschutes at Maupin. Validation rejects unknown species IDs.
These are plausible game populations, not live stocking reports. Catch sizes,
equal selection within pools and bite timing are gameplay choices. Migratory
salmon runs and current fishing regulations are not simulated.

The catalog draws on ODFW's [trout overview](https://myodfw.com/articles/oregons-trout-species),
[marine shore habitats](https://myodfw.com/articles/oregon-marine-shore-fishing),
[north Willamette warmwater fish](https://myodfw.com/articles/warmwater-fishing-north-willamette-area),
[catfish habitat](https://myodfw.com/fishing/species/catfish),
[mountain whitefish](https://myodfw.com/fishing/species/mountain-whitefish), and
[central Oregon waters](https://myodfw.com/articles/50-places-go-fishing-within-90-minutes-bend).
Trillium's rainbow and naturally reproducing brook trout are also described in
this [local fishery guide](https://www.bestfishinginamerica.com/or-trillium-lake-fishing-mount-hood-oregon.html).

Catches retain the `fish` ingredient template, with species, length and origin
stored on the item. Player quick fishing, interactive catches and NPC fishing
share the same catalog. Prose uses bounded narration memory independently of
the mechanical random stream, with weather details only when present.

Cooking keeps species in the meal name, description, keywords and saved
`cookedFish` metadata. This applies to grilling, recipes, NPC cooking and saved
smoker batches. Subsequent dishes retain the provenance; mixed batches stay
mixed. `cook trout chowder` requires actual trout. Unidentified legacy fish
remain usable under generic names, and cooked fish of different species remain
separate inventory/trade stacks even when graded for quality.

New dishes: herbed fish, crispy fish, fish leek soup, fish grain pilaf, fish
cabbage parcels and fish potato cakes. The cakes reuse cooked fish; all other
new dishes start with a fresh catch. `cook recipes fish` lists ingredients,
servings and effects; searching by species works too.

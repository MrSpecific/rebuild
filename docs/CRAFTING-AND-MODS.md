# Crafting freely and changing gear

Players say what they want to do; the engine works out what they mean from the thing, the part and the verb. What it has no rule for goes to the game master, who can use `modify_item` and `invent_item`.

## Changing what you have

| Say | What happens |
| --- | --- |
| `drive the nails through the bat`, `wrap the handle in tape`, `mount the binoculars on the rifle` | The change that fits the thing, the part and the words |
| `modify bat` | What could be done with what you have, as a numbered list |
| `take the scope off the rifle` | Whole parts come back whole, with their charge; materials come back where that makes sense |
| `improve knife` | Up a grade: fine, superior, exceptional. Needs materials, a tool, skill, and a workbench past the first |
| `combine X and Y` | A recipe for just those two, else one fitted to the other, else the game master |
| `name my bat Old Persuader` | Its name from now on, kept beside what it is. Whoever holds it can change it |
| `unname persuader` | It goes by what it is again |

Each change is a row in `MODS` in `src/engine/gear-mods.ts`: what it fits, what it takes, what it does. To add one, add a row. `test/gear-mods.test.ts` tries every row on every item it fits, and checks that it comes off without a trace.

- One change per place on a thing (grip, edge, sight, lining...), three in all, four at crafting power 6. Trimmings don't count.
- A failed roll costs one cheap material, never the thing or a whole part. A near miss on a weapon holds for 30 blows.
- What it adds is written to the item's own stats and kept in `attrs.mods`, so it can be taken away again. For things stats have no field for (bleeding, parrying, poison), fights ask `modSum`.
- Code that rewrites an item's own stats must do it inside `underMods`, or the changes get lost or counted twice.

### Choosing parts and mounting hardware

The modify menu offers a part picker when more than one attachment or material is suitable. Whole attachments remain separate choices, including duplicate flashlights; labels show battery charge, quality, condition, and the resulting mod's effects. Selecting a copy uses its exact entity ID. The picker supports paging and backing out without consuming anything. Equipped parts and full containers are excluded, and availability is checked again when selected. Direct commands can specify a copy: `mount #flashlightId on #weaponId`.

Weapons can declare `weapon.mounts.top` (`picatinny` or `scope`) and `weapon.mounts.underbarrel` (`picatinny`). Template hardware supplies defaults for older saved items; an explicit per-instance `mounts: {}` means no mounts. Do not infer rails from a weapon's name or assume every gun has them. The catalog's utility carbine has a replacement fore-end and both rails; its Mini-14 configuration has an aftermarket top rail only, and its Ruger American has conventional scope mounts. These are the particular salvaged configurations described in the game.

Rail foregrips, folding rail bipods, and clamped lights require an underbarrel rail and compete for its accessory slot. Rail optics require a top rail and compete with other sights. Improvised attachments remain available separately. The weapon's inspection and mod menus show its mounting hardware; unsupported direct requests explain the missing rail. Rail accessories are sold by the toolsmith and non-starter wandering traders, with a one-time update for saved shops that preserves sold-out quantities.

### More field adaptations

| Modification | Fits / place | Game effect |
| --- | --- | --- |
| Wrist loop | One-handed melee weapons and handguns / strap | Faster to ready |
| Bow stabilizer | Hand bows / brace | Better at long range, worse up close and slower to ready |
| Padded hip belt | Backpacks / straps | +3 carrying support |
| Shoulder pads | Backpacks and shoulder bags / straps | +2 carrying support; competes with the hip belt |
| Side pouches | Bags / pockets | +6 storage, +1 carrying support |
| Compression straps | Backpacks / fastenings | +2 carrying support, −2 storage |
| Felt collar | Soft coats and tops / lining | +0.75 insulation |
| Felt insoles | Boots and shoes / lining | +0.5 insulation |
| Toe caps | Boots / outer protection | +2 blunt resistance, +1 bulk |
| Reinforced palms | Soft gloves and mittens / outer protection | +1 slash resistance |
| Quiet fastenings | Bags, coats, tops and trousers / fastenings | +1 stealth |
| Leather shield facing | Shields / outer protection | +2 slash resistance, +1 bulk |

These use existing salvage and workshop materials; the catalog lists quantities and tools. They retain the normal mod cap and one-change-per-place rule. Added material weight still matters, and removal restores the original effects.

### Scopes and sights

In `src/engine/optics.ts`. They come off whole.

| Part | Fits | Far | Near | Close | Range | Found |
| --- | --- | --- | --- | --- | --- | --- |
| red dot sight | pistols, revolvers, rifles, bows | | +1 | +1 | | traders outside the starting places, toolsmith, weapon caches |
| homemade scope | rifles, bows | +2 | | -1 | +25% | crafted from a pipe, two pieces of glass and wire; toolsmith |
| rifle scope | rifles, bows | +3 | | -1 | +50% | traders, toolsmith, river outfitter, caches, the road marksman |
| long-range scope | rifles, bows | +5 | -1 | -3 | +100% | traders, hard weapon caches |

Binoculars lashed to a rifle count as a homemade scope. `long range` here is `far` in a fight, and every shot into another place.

### Silencers

`silencer` fits pistols and rifles, `string_silencers` fit bows and crossbows. Both come off whole. They're sold by wandering traders outside the starting places and by the mechanic, turn up in weapon caches, and can be crafted. The older rag-and-scrap muffler still works, lasts 12 shots and costs a point of accuracy. Anything with `quiet: true` counts (`silenced` in `gear-mods.ts`): no gunshot noise, and a sneak attack that hits doesn't end the sneaking.

## Making things

`craft <anything>` finds the kind of thing (`ARCHETYPES` in `src/engine/freecraft.ts`), then materials for it (`GROUPS`). Named materials come first, then the cheapest. Good blankets, books and the like (`IF_NAMED`) are only cut up when named. Steel protects, hide and wool warm, glass cuts and breaks (`MATERIAL`). `craft club with a leather grip` fits the grip as part of the making.

## How much there is in things

`src/engine/materials.ts` says how much each material yields.

| From one | Shafts | | From one | Points |
| --- | --- | --- | --- | --- |
| wooden plank | 16 | | metal plate, road sign | 10 |
| bundle of willow rods | 10 | | handful of nails | 8 |
| armful of firewood | 8 | | packet of fasteners | 6 |
| bundle of reeds | 8 | | bone | 4 |
| log slab | 24 | | scrap | 3 |
| | | | glass shard | 2 |

`craft arrows` uses one lot of wood and as many points as it takes. `craft 20 arrows from willow rods` does what it says. What's left over stays in the pack as shafts, points or lengths of cord, and gets used first next time. A rope or a coil of paracord is eight lengths, a roll of tape or coil of wire is used a bit at a time, and a plank cut for one handle leaves shafts.

New materials go in `PIECES`, and in `GROUPS` for what they can stand in for. A test checks that no batch can be bought as materials and sold back at a profit.

## What things are called

`src/engine/item-names.ts` has the rules. `item.name` is what every line of text uses, and it's short: the colour and
what the thing is ("a green .30-06 ridge rifle"). Grade and fitted changes are never in the name of gear. Lists show
them beside it as a label and icons (`itemTags`), and text with nothing beside it says the grade with `inFull`.

- A given name goes in `attrs.called`, and `name` becomes it. `attrs.plain` keeps what the thing is. Set names with
  `giveName` (a person's choice) or `describeAs` (the game master's), never by assigning `name`.
- Anything that decides how a thing works or looks from words must read `plainName(e)`, or a pistol called Shotgun is one.
- `introduce` says "Sally, the ridge rifle"; `yours` is for fights ("your ridge rifle", or "Sally"); `yourOwn` for elsewhere.
- Both names, the grade and the changes all find a thing: "sally", "ridge rifle", "fine rifle", "scoped rifle".
- Things saved with the old long names are put right as they load (`tidySavedName`).
- The game master's `name_item` names a thing without using up a change, but not another player's.

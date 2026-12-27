# Firearm catalog

The catalog includes named models and unbranded salvaged weapons, with one
selected ammunition type per weapon.
Damage, accuracy, weight, price, and quality bonuses are fictional game balance
values. This is not a ballistics or firearm-operation simulation.

| Model | In-game ammunition | Base damage | Accuracy |
| --- | --- | --- | --- |
| Glock 19 | 9mm | 2d6 | +1 |
| Beretta 92FS | 9mm | 2d6 | +2 |
| SIG Sauer P226 | 9mm | 2d6+1 | +1 |
| Colt Government Model 1911 | .45 ACP | 2d6+2 | 0 |
| Smith & Wesson 686 | .357 Magnum | 2d6+3 | +1 |
| Ruger Mark IV | .22 LR | 1d6+1 | +3 |
| Ruger 10/22 | .22 LR | 1d8+1 | +3 |
| Mossberg 500 | 12 gauge | 3d6 | 0 |
| Remington 870 | 12 gauge | 2d8+2 | +1 |
| Winchester Model 94 | .30-30 Winchester | 2d8+1 | +2 |
| Ruger American | .308 Winchester | 2d8+3 | +3 |
| Ruger Mini-14 Ranch Rifle | 5.56 NATO | 2d8 | +2 |
| Compact pistol | .380 ACP | 1d8+2 | 0 |
| Service revolver | .38 Special | 2d4+2 | +2 |
| Trail pistol | 10mm Auto | 2d6+2 | +1 |
| Hunting revolver | .44 Magnum | 2d6+3 | 0 |
| Field shotgun | 20 gauge | 2d6+2 | +2 |
| Ridge rifle | .30-06 Springfield | 2d8+2 | +2 |
| Utility carbine | 7.62×39mm | 2d8 | +1 |
| Lever carbine | .357 Magnum | 2d6+2 | +3 |

Use `inspect glock 19`, `wield glock 19`, and the normal attack commands.
Inspection lists the required ammunition and the accessible amount carried.
Each shot consumes one matching round, including misses; worn ammo containers
are accessible. The tactics system supplies magazine and reload behavior by
weapon kind. A weapon consumes only its specified ammo; related cartridges
are not interchangeable. Weapon names take priority over cartridge names when
choosing handling, so the .357 lever carbine handles as a two-handed rifle.
An empty gun falls back to a bash. Explicit bashes and empty-gun swings use
the existing unarmed base damage and blunt combat modifiers.

All new guns appear in hard searches at `loot:weapons` locations; their ammo
appears in medium searches. Selected bandits, enforcers, and sentries can drop
them as bonus loot. Existing player-level quality grading applies to discoveries.
Wandering traders outside starter areas sell the full catalog. Starter traders
carry the Ruger 10/22, service revolver, and field shotgun, plus seven ammo types:
9mm, .22 LR, .38 Special, .380 ACP, .357 Magnum, 12 gauge, and 20 gauge.

Specialist counters have distinct selections:

| Shop | Additional weapons | Ammunition focus |
| --- | --- | --- |
| River outfitter | Field shotgun, lever carbine, trail pistol | Rimfire, shotgun, .357, 10mm |
| Toolsmith | Service and hunting revolvers, lever carbine | .38, .357, .44, 9mm |
| Salvage mechanic | Compact pistol, utility carbine | .380, 9mm, .45, 7.62×39 |
| Portland fence | Compact and trail pistols | .380, 9mm, 10mm, .45, 7.62×39 |
| Continuity quartermaster | SIG P226, Mini-14, utility carbine | 9mm, 5.56, .308, .45, 7.62×39, 10mm |
| Redoubt cellar keeper | Ridge rifle, field shotgun, hunting revolver | Hunting rifle, rimfire, shotgun, .44 |
| Emmett Loomis, Troutdale | Ruger 10/22, service revolver, ridge rifle | Rimfire, .38, shotgun, .30-30, .30-06 |

Every new weapon has a specialist source with matching ammunition as well as
wandering-trader and search availability. The `firearmsStockV2` migration adds
the appropriate selection to saved merchants without resetting depleted stock
or removing other wares. These are stable assortments, not rerolls on opening
the shop. The original `pistol`
and `ammo_9mm` IDs remain unchanged; only 9mm continues to serve as currency.

Definitions live in `src/engine/firearms.ts`. Extend its catalog/stock exports
to add weapons and shop assortments. New ammunition also needs a fictional
balance entry in `ballistics.ts`. Ammo quantities count single rounds or shells,
not boxes; the shop's quantity controls can select several at once.

Model/chambering references: [Glock 19](https://us.glock.com/en/products/law-enforcement/pistols/g19),
[Beretta 92FS](https://www.beretta.com/en-us/product/92fs-FA0043),
[SIG P226](https://www.sigsauer.com/blog/sig-sauer-introduces-sig-custom-works-equinox-series),
[Colt Government Model](https://www.colt.com/wp-content/uploads/2023/02/governmentmodelmkivseries70modelo.pdf),
[S&W 686](https://en.wikipedia.org/wiki/Smith_%26_Wesson_Model_686),
[Ruger catalog](https://ruger-docs.s3.amazonaws.com/Ruger_Firearms.pdf),
[Ruger Mini-14](https://ruger.com/products/mini14RanchRifle/specSheets/5801.html),
[Mossberg 500](https://en.wikipedia.org/wiki/Mossberg_500),
[Remington 870](https://www.remarms.com/sites/default/files/documents/870%20Manual%20Final.pdf),
and [Winchester catalog](https://www.winchesterguns.com/content/dam/winchester-repeating-arms/support/print-catalogs/2014/2014-winchester-repeating-arms-catalog.pdf).

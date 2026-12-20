# Firearm catalog

The catalog uses real model names and one selected chambering per model.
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

Use `inspect glock 19`, `wield glock 19`, and the normal attack commands.
Inspection lists the required ammunition and the accessible amount carried.
Each shot consumes one matching round, including misses; worn ammo containers
are accessible. There are no magazine, reload, or alternate-cartridge rules yet.
An empty gun falls back to a bash. Explicit bashes and empty-gun swings use
the existing unarmed base damage and blunt combat modifiers.

All new guns appear in hard searches at `loot:weapons` locations; their ammo
appears in medium searches. Selected bandits, enforcers, and sentries can drop
them as bonus loot. Existing player-level quality grading applies to discoveries.
Wandering traders sell the full catalog. A one-time stock migration adds these
wares to saved traders without resetting stock counts. The original `pistol`
and `ammo_9mm` IDs remain unchanged; only 9mm continues to serve as currency.

Definitions live in `src/engine/firearms.ts`. Extend its catalog/stock exports
to add models without changing the combat system. Ammo quantities count single
rounds or shells, not boxes.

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

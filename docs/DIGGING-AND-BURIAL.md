# Digging, burial, and disposal

`dig hole` starts or continues a small excavation; `dig grave` makes room for a
body or a larger load. A carried digging-capable tool is required. Sand takes
less work than soil, gravel, or urban paving; frozen ground increases the work.
A pickaxe or crowbar can break hard surfaces. Each stroke costs energy, dirties
the player, and wears the tool. Work is saved between strokes and is shared with
other players. Resting never discards it. `dig new hole` starts another site.

Completing an excavation can uncover coastal razor clams, flint, bones, urban
scrap or pipe, or a rare supply cache. Finds use the normal pickup picker and NPC
grace period. Each site rolls only once, with a shared one-hour limit between
discovery attempts; refilling or reopening a hole cannot reroll its finds. There
are at most 16 excavation sites per area; empty ones can be filled and removed.

`bury <item>` uses a finished hole. `bury <corpse>` requires a finished grave and
offers three choices:

- **Marked:** consumes a plank or armful of firewood for a wooden marker.
- **Unmarked:** leaves a visible mound without identifying the occupant.
- **Hidden:** disguises the disturbed earth. The burier and witnesses know it;
  later arrivals can discover it by searching.

Add `marked`, `unmarked`, or `hidden` to the burial command to choose directly.
With multiple excavations, use `bury <item> in <hole> <choice>`. Equipped items
must be removed first. Living NPCs and players cannot be buried.

Contents keep their original IDs, quantities, condition, and nested inventory.
Recoverable projectiles associated with a body go into the grave with it.
Corpses continue to decay underground; their belongings remain inside the grave.
Ordinary opening, looting, or forcing a lock cannot bypass the earth. `dig up
<grave>` (or `exhume <grave>`) takes further work, brings the contents to the
surface, and offers pickup. Recovered corpses can be looted or butchered normally.
`fill hole` backfills an empty hole or buries existing contents in an unmarked mound.

`burn <corpse>` requires an outdoor campfire and extra wood, scaled to the body's
size. The pyre provides light and heat, burns down over an hour even while players
are away, and leaves temporary ashes. `douse pyre` smothers it, leaving charred
remains. `dump <corpse> in river`, `in lake`, or `in sea` removes a body at suitable
natural water; wells, taps, and small streams are not valid disposal sites.
Both methods first set belongings and recoverable projectiles aside in the pickup
picker. Neither erases witnesses' knowledge of earlier events.

These are shared world interactions: concealed burial is not locked storage.
All timing and excavation/fuel quantities are game balance, not real-world guidance.

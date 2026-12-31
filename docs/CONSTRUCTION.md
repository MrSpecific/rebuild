# Permanent construction

Players can build wooden cabins, stone huts, and brick houses at unoccupied,
permanent outdoor locations. Shared hubs, occupied businesses, existing floors,
temporary travel stops, and someone else's base are excluded.

## Player commands

- `build plans`: material totals and clickable instructions.
- `build wood`, `build stone`, or `build brick`: mark out a site.
- `build status`: show nearby projects, deliveries, tools, and work remaining.
- `build supply <building>`: contribute available materials to the current stage.
- `build work <building>`: perform a short bout of work with the appropriate tool.
- `build expand <building>`: choose a material and a room, workshop, or storeroom.
- `build cancel <building>`: cancel the current project.
- `dismantle <building>`: remove the building and recover salvage.

Foundations need a digging tool; timber work needs a hammer; masonry needs a
masonry trowel or, more slowly, a garden trowel. Work costs energy, wears tools,
and has a six-second cooldown. Stage completion practices the building skill.
Progress waits when the builder rests or leaves, and survives saved-state reloads.

## Materials and benefits

Search for stone on suitable outdoor ground or in rubble, and bricks in ruined
masonry or built-up outdoor areas. Wood uses the existing search and log-sawing
systems. Scavengers outside the starter camp and toolsmiths stock construction supplies, including mortar,
roofing felt, tools, and salvaged materials. Existing traders gain the stock list
without refilling stock they have already sold.

Only a finished roof provides shelter and opens storage. Cabins hold 120 weight,
stone huts 160, and brick houses 200. Additions may use another material. A room
or workshop adds 60 capacity; a storeroom adds 180. A completed workshop satisfies
workbench crafting requirements. Existing rooms stay usable during expansion.
Each building allows six rooms total and each location allows four buildings.

These rooms are additions within a structure at the existing location. The
separate `base build <direction> <name>` system creates connected map rooms.
An owned completed structure can anchor an outdoor base.

## Shared state and ownership

`Entity.construction` stores the owner ID, original party, plan, completed rooms,
installed materials, and the active stage's work and deliveries. Buildings are
ordinary persisted fixed entities; no schema migration or offline worker is
required. Any player present can contribute materials and labor. Only the owner
or their building party can expand, cancel, or dismantle. Storage respects the
existing stash permissions, with stable owner IDs surviving character renames.

Supply takes only what the current stage needs, leaving equipped gear and other
players' protected ground items alone. Actual consumed template counts are saved
separately from equivalent-material credits. Canceling an addition returns unused
stage deliveries; already installed work remains in the building. Dismantling
returns unused deliveries and half of installed materials, rounded down, and moves
stored possessions out before removing the structure. Salvage uses the standard
loot picker and pickup grace. A claimed base must be abandoned before dismantling.

The construction tests cover stage gating, shared saved progress, material
consumption, cooldowns, tools, shelter, crafting, ownership, expansion, salvage,
resource searches, trader migration, and read-only autocomplete.

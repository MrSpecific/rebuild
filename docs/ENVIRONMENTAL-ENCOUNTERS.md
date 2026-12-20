# Environmental encounters

Five authored encounters add obstacles, clues, and salvage choices to existing
areas. They appear in room descriptions when there is enough light. Use
`inspect <name>` to see actions as numbered, clickable/tappable choices, or type
the commands directly. Menus show energy costs, consumed components, and injury
risks before you choose.

| Location | Encounter | Choices |
| --- | --- | --- |
| Overgrown Fields | Washed-out footbridge | `repair footbridge` with a hammering tool, two planks, and two handfuls of nails; or `climb footbridge` to position a fallen beam using athletics. Opens the orchard east. |
| Mall Atrium | Flooded service passage | `oil sluice` with a lubricant, or `pry sluice` with a prying tool and a crafting check. Drains the steps to a service alcove below. |
| Under the Bridge | Suspicious cache | `survey cache` uses perception to trace a snagged cord, then `cut cache` uses a blade. `pull cache` risks injury and recovers fewer supplies. |
| Starlite Motel | Abandoned camp | `search camp` recovers obvious supplies. `survey camp` uses survival to follow chalk marks, then `dig camp` with a digging tool uncovers a separate stash. |
| Sealed Warehouse | Leaning shelving | `brace shelving` consumes a plank and paracord to preserve the hardware. `salvage shelving` attempts an unsupported recovery using crafting and agility, with injury risk and fewer supplies. |

The orchard contains a harvest basket; the service alcove contains an equipment
case. Both offer finite supplies through ordinary search/open commands. Their
return exits are always usable. Existing routes elsewhere remain accessible.

## Costs, skills, and consequences

- Each valid attempt spends its stated energy, including a failed check.
  Missing tools, missing components, insufficient energy, and darkness are
  rejected before spending energy or rolling.
- Carried components, including items in worn bags, are consumed together only
  on success. Reusable tools wear through the existing durability rules.
  Improvised tools may fail even on an otherwise safer method, but do not add
  an unstated injury risk.
- Checks use the specified stat and skill, group assistance, and tool quality
  where applicable. Resolved checks practice the relevant skill using the usual
  progression limits.
- The risky approaches can cause the minor injury shown in the menu. These
  mishaps never reduce HP below one. Failed explicit checks require five game
  minutes to reassess; the timer is per player and encounter, shared across its
  checked alternatives, and survives saving the player. An unchecked alternative
  remains available during that wait.
- All fine work requires light. A working light can enable it after dark.

## Persistence and shared discoveries

Completed repairs, clues, depletion, and descriptions use the existing shared
area scenery state. Other players see the same changes, including opened routes.
Alternative recovery methods share a completion condition: choosing a different
method, clicking an old menu, or reloading cannot produce a second reward.

Loot appears in the pickup interface. Choose individual items, take all, or take
none; unclaimed items stay on the ground. Recovering a stash completes the
encounter even if you choose not to carry its contents.

These are authored, persistent encounters, not randomly regenerating events.
They do not reset with weather changes or an NPC respawn.

## Authoring

`src/world/environmental-encounters.ts` appends scenery and optional exits to
existing area definitions and declares the two new areas. Existing spawner and
scenery-action indices remain stable. No save migration is required.

`SceneryAction` now supports:

- `materials: [{ template, qty }]`: required carried components, spent on success.
- `energy`: effort per valid attempt.
- `light`: require local illumination.
- `check.skill`: override the skill normally inferred from the checked stat.
- `check.damage`: minor nonfatal injury on failure.
- `check.retryMinutes`: a per-player cooldown for checked attempts on this scenery.

Existing `when`, `set`, `states`, `once`, `give`, and `entrance` fields provide
chaining, shared completion, finite loot, and exit menus. Recent-action shortcuts
also recheck the new prerequisites without mutating state or rolling dice.
World validation checks material templates and quantities, duplicate material
entries, skill names, and nonnegative finite costs. Tests cover the actual command
paths, alternate approaches, stale menus, shared rewards, and persistence.

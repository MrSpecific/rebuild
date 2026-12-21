# Cedar Vale

Cedar Vale adds one Heartland district with **18 rooms**, linking Old Town to the
interstate through a wooded valley. It is a fictional location; its terrain,
elevations, and travel distances are authored gameplay values.

## Getting there

- From the **Overgrown Fields**, go **south** along Cedar Lane. This is a
  one-game-hour journey. Go south again to reach the commons.
- From the **Starlite Motel**, go **west** along the forestry track. This is a
  one-game-hour journey to the ridge switchbacks. Go west to the mill road and
  north to the commons.

Both journeys have matching return routes and use the usual travel costs. The
existing Old Town, interstate, and orchard routes remain intact. Entering the
new district reveals its map normally; unexplored rooms remain unknown.

## Places and rooms

| Place | Rooms and reasons to visit |
| --- | --- |
| Cedar Lane | Directions, a courier, and paths toward the settlement and canal. |
| Cedar Vale Commons | Safe hub, cooking fire, route notice, and a caravan escort. |
| Millworkers' Hall | Camp cook selling provisions and preparing meals from your ingredients. |
| Hall Sleeping Loft | Sheltered beds, a tailor offering clothing work, and donated travel supplies. |
| Infirmary | A field medic offering wound treatment; exits to the lane and commons. |
| Cooperative Workshop | A mechanic selling tools and providing repairs. |
| Terraced Kitchen Gardens | Herbalist services and stock, plus a finite spare harvest. |
| Alder Canal Walk | Fishing water, raccoons, and a route around the settlement. |
| Old Concrete Weir | A bent service cabinet containing filter supplies. |
| Cedar Reservoir Shore | Deer, fishing water, and tackle left in a ruined skiff. |
| Cedar Ridge Lookout | Trail ranger, emergency weather receiver, and open high ground for radio use. |
| Cedar Ridge Switchbacks | Dense forest, coyotes and rabbits, and the route to the motel. |
| Old Mill Road | Foxes, timber salvage, and a connection between the ridge and settlement. |
| Mill Yard | Scrap prospector, useful boards, and paths to the pond and saw hall. |
| Silent Saw Hall | A hostile looter, an overhead gantry, and a stuck cellar hatch. |
| Overhead Mill Gantry | Repair a winch, then recover a maintenance bundle. |
| Mill Maintenance Cellar | Dark equipment storage, rats, and preserved maintenance supplies. |
| Reed-fringed Millpond | Fishing, boars, and a boardwalk connecting back to the weir. |

The commons, hall, loft, infirmary, workshop, and gardens forbid combat. The
rest of the valley uses ordinary NPC relationships and wildlife behavior.
`services` lists available work; `list` shows the local shopkeeper's inventory.
Each trading room has one shopkeeper.

## Routes

This diagram shows connectivity, not scale. The in-game map has fixed, distinct
positions for the new rooms and follows ordinary exploration visibility.

```mermaid
flowchart TD
  Fields[Overgrown Fields] --- Lane[Cedar Lane]
  Lane --- Square[Cedar Vale Commons]
  Lane --- Clinic[Infirmary]
  Clinic --- Square
  Lane --- Canal[Alder Canal Walk]
  Square --- Workshop[Cooperative Workshop]
  Workshop --- Canal
  Workshop --- Gardens[Kitchen Gardens]
  Gardens --- Weir[Old Concrete Weir]
  Canal --- Weir
  Square --- Hall[Millworkers' Hall]
  Hall --- Loft[Sleeping Loft]
  Square --- Road[Old Mill Road]
  Road --- Yard[Mill Yard]
  Yard --- Pond[Millpond]
  Pond --- Weir
  Weir --- Reservoir[Reservoir Shore]
  Reservoir --- Lookout[Ridge Lookout]
  Lookout --- Switchbacks[Ridge Switchbacks]
  Switchbacks --- Road
  Switchbacks --- Motel[Starlite Motel]
  Yard --- Saw[Silent Saw Hall]
  Saw --- Gantry[Overhead Gantry]
  Saw ---|Open hatch| Cellar[Maintenance Cellar]
```

## Discoveries

Use `inspect` to see tappable choices and their costs.

- **Weir:** `pry cabinet` with a prying tool recovers a filter cartridge and
  rubber sheets.
- **Saw hall:** `oil hatch` consumes lubricant; `pry hatch` offers a skill check
  with an injury risk. Either successful approach opens the cellar for everyone.
  Bring a working light. The return ladder always works.
- **Gantry:** `repair winch` consumes two packets of fasteners and a coil of
  wire. Then `lower winch` brings down a headlamp, battery cells, and metal plates.
- **Cellar:** `open locker` requires light and offers a repair kit, lamp oil,
  and a canvas work coat.
- Search the **travel chest**, **harvest hamper**, **skiff**, **weatherproof
  box**, and **timber stack** for the other authored supply caches.

These caches use the pickup interface, including take all and take none.
Completion and repairs are shared and saved. Reloading, another visitor, or a
stale menu cannot produce a second cache. Ordinary searches use location-specific
loot tables and the existing level-aware discovery system.

## Implementation

`src/world/cedar-vale.ts` defines the district, rooms, terrain profiles, place
groups, interactions, and two appended entrances. Registration runs before the
atlas is built; dynamic world rebuilds preserve the authored district. Existing
room IDs, spawner indices, and scenery-action indices remain unchanged. No save
migration is required.

The zone belongs to the Heartland atlas region and uses Old Town's weather feed.
High open ground, wooded slopes, water, buildings, and the underground cellar
have distinct environment profiles for the existing environmental systems.

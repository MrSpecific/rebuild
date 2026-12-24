# The Lower Willamette

Sixteen rooms at fifteen map places extend the real-world map south from
Portland through Milwaukie, Oak Grove, Jennings Lodge, and Gladstone to Oregon
City. The region belongs to the Pacific Northwest, shares Portland's weather
cell, and uses geographic map placement. Main Street in Milwaukie is its safe
starting and fast-travel hub.

Enter **southeast from the Sellwood Bridge**, or **south from Crystal Springs**.
Both routes reach SE 17th Avenue on the approach to Milwaukie. Existing Portland
exits remain available. The longer stretches charge the usual overland travel
costs in both directions.

## Places and activities

| Stretch | Places | Activities |
| --- | --- | --- |
| Milwaukie | SE 17th approach, Main Street, Milwaukie Bay Park, Kellogg Creek crossing | Cooking and medical services, treated drinking water, river fishing, herons |
| Trolley Trail | Historic Downtown Oak Grove, Stringfield Family Park, Jennings Lodge | Repair services, a shared supply of inner tubes, a repairable bench, route signs, woodland gathering |
| Gladstone and the rivers | Portland Avenue, John McLoughlin Bridge, Clackamette Park | Clothing repairs, tailoring supplies, dry branch gathering, fishing, beavers and herons |
| Oregon City | Main Street, the Municipal Elevator's lower passage and observation deck, McLoughlin Promenade, Willamette River Viewpoint, Carnegie Library and Library Park | Trading, shared elevator restoration, bluff views, an outdoor book exchange |

Milwaukie's waterfront makes a loop through the market and Kellogg Creek,
with a second way out along McLoughlin Boulevard to the SE 17th approach.
River Road and Jennings Avenue offer an alternative to the trail from Oak Grove.
From Stringfield, travelers can continue along the Trolley Trail through
Jennings Lodge and Gladstone or take the longer, exposed McLoughlin Boulevard
route to the river bridge. Oregon City's lower street, river viewpoint,
promenade, and upper landing make another loop. Library Park also connects back
to lower Main Street via Seventh Street and Singer Hill Road.

The elevator initially needs one wire and one packet of fasteners. Repairing
its controls sets the shared `lw_elevator_repaired` world flag, opening the lift
at both landings. **The public stairs always provide an alternative**; arriving
at the top before the repair cannot strand anyone. The repair consumes only a
complete set of materials and cannot be repeated after the flag is set.

The inner tubes and dry branches are finite, shared area rewards. Repairing the
park bench consumes fasteners and requires a hammer. These additions use the
existing scenery, service, wildlife, fishing, and travel systems.

## Geography and sources

These rooms are hand-authored, with approximate coordinates and compressed
travel links rather than every intervening block. They are not an OpenStreetMap
import. The names, public places, and broad connections were checked against
the sources below. The camps, trading tables, exchange shelf, damaged controls,
battery conversion, and other post-Collapse conditions are fiction, not claims
about present-day facilities or access.

- [NCPRD: Trolley Trail](https://ncprd.org/parks-and-trails/trolley-trail) and its
  [route map](https://cms-assets.ncprd.org/Trolley_Trail_Sign_11x17_light_blue_18fe07d599.pdf):
  the Milwaukie–Gladstone corridor, Oak Grove's public bicycle repair station,
  and connections to the parks. Links through Jennings Lodge and into central
  Gladstone summarize the trail and connecting local streets.
- [NCPRD: Milwaukie Bay Park](https://ncprd.org/parks-and-trails/riverfront-park-jefferson-st-boat-ramp):
  riverfront paths and the boat ramp between Johnson and Kellogg creeks.
- [NCPRD: Stringfield Family Park](https://ncprd.org/parks-and-trails/stringfield-family-park):
  the Naef Road location, loop path, two stream bridges, and pollinator beds.
- [Gladstone Downtown Revitalization Plan](https://www.ci.gladstone.or.us/media/22136):
  Portland Avenue as the downtown corridor.
- [Clackamas County: Jennings Avenue](https://www.clackamas.us/engineering/jennings-ave):
  the connecting road from River Road across McLoughlin Boulevard. River Road
  and Oak Grove Boulevard also appear on the NCPRD trail map above.
- [ODOT: Mobility Advisory Committee materials](https://www.oregon.gov/odot/Get-Involved/MAC/121423MACMinutes.pdf):
  the OR 99E crossing of the Clackamas between Gladstone and Oregon City.
  The bridge's rounded coordinate anchor is also checked against the
  [John McLoughlin Bridge reference](https://en.wikipedia.org/wiki/John_McLoughlin_Bridge).
- [Oregon City: Clackamette Park](https://www.orcity.org/Facilities/Facility/Details/Clackamette-Park-8):
  the park at the confluence, picnic shelters, and river access.
- [Oregon City: Municipal Elevator](https://www.orcity.org/2364/610-Bluff-Street) and
  [historic elevator brochure](https://www.orcity.org/DocumentCenter/View/3956/Brochure-on-Municipal-Elevator-PDF):
  the lower passage near Seventh Street and Railroad Avenue, upper observation
  deck, and connection to the bluff.
- [Oregon City: McLoughlin Promenade](https://www.orcity.org/Facilities/Facility/Details/McLoughlin-Promenade-1):
  bluff walk, views of Willamette Falls, and the public walkway and stairs to the
  lower river viewpoint. No route through industrial property or into the falls
  is implied.
  The city's [promenade street map](https://www.orcity.org/DocumentCenter/View/1830/McLoughlin-Promenade-Map-PDF)
  also locates Singer Hill Road and the Seventh Street connection.
- [Oregon City: Carnegie library](https://www.orcity.org/2644/606-John-Adams-Street)
  and [Library Park](https://orcity.org/facilities/facility/details/Library-Park-31):
  the public building and park at John Adams Street.

Data lives in `src/world/lower-willamette.ts`. `src/world/world.ts` registers
the zone, places, and entrances; entrance conflicts are reported in
`MISSING_LOWER_WILLAMETTE_WAYS` instead of replacing an existing exit.

# South Beach and Willapa Bay

Seven real places extend Grays Harbor and Willapa Bay. Nine reciprocal road
connections join them to Westport, Raymond/South Bend and Long Beach. Existing
routes remain intact. Locations are in `src/world/south-beach.ts`; named residents
are in `src/world/people/south-beach.ts`.

## Geography and references

| Place | Approximate map anchor | Geographic reference |
| --- | --- | --- |
| Westport Light State Park | 46.889, -124.122 | [Washington State Parks](https://parks.wa.gov/find-parks/state-parks/westport-light-state-park), [trail and town access](https://www.wta.org/go-hiking/hikes/westport-light-trail) |
| Twin Harbors State Park | 46.857, -124.107 | [Washington State Parks](https://parks.wa.gov/find-parks/state-parks/twin-harbors-state-park), [park map](https://parks.wa.gov/sites/default/files/2023-05/Twin%20Harbors%20Park%20Brochure.pdf) |
| Grayland Beach State Park | 46.794, -124.096 | [Washington State Parks](https://parks.wa.gov/find-parks/state-parks/grayland-beach-state-park), [county facility coordinates](https://pcema.info/wp-content/uploads/2024/03/Pacific-County-Hazard-Mitigation-Plan-2022-Final.pdf) |
| Tokeland Marina | 46.707, -123.967 | [Port of Willapa Harbor](https://www.portofwillapaharbor.com/index.php/individual-facilities/tokeland-marina-and-rv-park) |
| Bruceport County Park | 46.684, -123.891 | [Pacific County parks plan](https://www.co.pacific.wa.us/public-works/Documents/Documents/Parks_Planning_Documents/Final%20Parks%20Plan.pdf), [map anchor](https://mapcarta.com/23922218) |
| Bay Center Marina | 46.631, -123.956 | [Port facilities](https://portofwillapaharbor.com/index.php/facilities), [Palix River setting](https://pcema.info/wp-content/uploads/2024/03/Pacific-County-Hazard-Mitigation-Plan-2022-Final.pdf) |
| Robert Bush Memorial Park | 46.66629, -123.81071 | [City park inventory](https://southbend-wa.gov/wp-content/uploads/2023/10/SB-Park-Plan-05-09-22.pdf), [map anchor](https://mapcarta.com/W846962012) |

Descriptions are original, based on public names and physical settings. Residents,
camps, supplies, workspaces and repair conditions are fictional post-Collapse uses.
Coordinates anchor a place on the game map; they are not surveyed entrances.

Regional links compress intervening roads, with gameplay estimates for travel
hours. Westport–Grayland uses town roads and Highway 105. Grayland–Tokeland uses
Highway 105 and Tokeland Road. Tokeland–South Bend follows Highway 105 around the
north bay; South Bend–Bruceport uses Highway 101. Bay Center is reached by Bay
Center Road. Long Beach is reached around the south end of Willapa Bay by Highway
101 and the peninsula roads. No new route crosses the bay, tidal flats or harbour
mouth. Local beach paths return to their park. Robert Bush Memorial Park provides
a separate waterfront junction without replacing the existing combined town hub.

## Residents and conversations

| Resident | Home | Personal subjects | Practical outcomes |
| --- | --- | --- | --- |
| Mina Solis | Grayland Beach | Asking regulars instead of assuming; getting away from the hearth | Cooking service, supper errand, trusted recommendation of Twin Harbors |
| Cal Danner | Grayland Beach | Respecting the owner's repair preferences; leaving tools behind | Equipment repair and padding, trusted recommendation of Westport Light |
| Ellis Venn | Tokeland Marina | Separating observations from guesses; visiting friends without a work excuse | Road directions, trusted recommendation of Grayland Beach |
| Ruth Belden | Bay Center Marina | Accepting limited help without pressure; resting her hands | Basket-tie errand for a sewing kit, trusted recommendation of Bruceport |

Each has a distinct voice, appearance, carried inventory, daily routine, backstory,
private confidence and two personal conversation branches. The eight branches
include follow-ups, disagreement and stable response IDs remembered per listener.
Private retreat branches use the existing rapport gate. Once shared, the actual
destination appears on the player's map with directions. They occupy the existing
limited personal-topic slot rather than enlarging menus. All four also use the
engine's witnessed-event dialogue and faction-report systems.

Mina and Cal have two paired ambient exchanges at their shared workspace. Both
characters must be present and free to speak; normal duplicate suppression and
idle pacing apply. Ellis's scenery notebook contains conventions and blank columns,
not invented vessel arrivals or hostile-activity reports.

The two errands consume their requested materials and reward completion once.
Resident spawns are appended after established and incidental residents, preserving
existing save indices.

## Local activities

- Twin Harbors has a finite shared first-aid box with two bandages and a rag.
- Grayland's drying rack takes rope to repair. Completed work persists; repeated
  attempts do not consume more rope.
- Bruceport's shelf requires a hammer and fasteners. Repairing it frees two cloth
  pieces through the normal found-item collection flow.
- Westport Light's dune panel and Tokeland's log conventions offer one-time study
  rewards. The memorial is scenery, not a loot container.

Every addition declares its ground material so aftermath narration distinguishes
the concrete dune path, sandy campgrounds, wooden docks and dirt under the trees.

Tests cover reachability, reciprocal links and bearings, preserved roads and spawn
indices, private disclosure, map discovery, inventories and services, full errand
lifecycles, finite shared supplies and persistent repairs. The general dialogue
suite traverses all eight personal branches and their follow-ups.

# The Columbia Plateau (once "the Heartland")

The made-up heartland now sits on real ground east of The Dalles, along I-84 and the Columbia.
Every room and zone id is unchanged, so characters, bases, stashes, items and saved routes stay where they were.
The region id is still `heartland`; only its name changed.

| Zone id | Now | Where |
| --- | --- | --- |
| `oldtown` | Echo | the walled camp in Echo, on the Umatilla River just off I-84 |
| `interstate` | I-84 and I-82 | Echo on-ramp, the Stanfield truck stop (was "Mile 40"), Starlite Motel, Depot Nine by the Echo interchange, the Plymouth off-ramp (was "Riverside Off-Ramp") and the Column on the Washington bank |
| `riverside` | Umatilla | the barge village on the Columbia at Umatilla, the old Umatilla Bridge, the rail yard at Plymouth across the river |
| `marsh` | The Umatilla Bottoms | the flooded Umatilla River bottoms south of Umatilla |
| `reedbank` | Reedbank Reach | a quay below McNary Dam |
| `bramble_hollow` | Hermiston | the Bramble Hollow orchard and melon co-op |
| `cedar_vale` | Pilot Rock | the Cedar Vale mill settlement in the Blue Mountain foothills |

The caravan road from The Dalles follows I-84: Biggs Junction, LePage Park (John Day River), Arlington, Boardman,
Stanfield. The longer detour crosses the Sam Hill Bridge into the Horse Heaven Hills and comes down to Roosevelt,
with a punt over to Arlington. Biggs is also joined to Maryhill over the bridge. Walking hours follow real distances,
and no stage is longer than an ordinary rested walker can manage.

## Where things are

- `src/world/plateau.ts` gives every old heartland room its coordinates: a few placed one by one, and the
  grid-built districts (Echo, Pilot Rock, Hermiston, Reedbank) laid out around one real point each, so their inside
  directions still hold. Rooms through a door or up a ladder share the point of the room outside.
- `src/world/outward/plateau.ts` adds Pendleton (Main Street, the Underground, the Woolen Mills, the Round-Up grounds,
  the river parkway, McKay Creek), the Walla Walla valley (Athena, Milton-Freewater, Walla Walla, the penitentiary,
  Fort Walla Walla, the vineyards, Lowden) and the Tri-Cities (Hat Rock, Wallula Gap, Kennewick, the Blue Bridge,
  Pasco, Sacajawea Park, Richland, the Hanford gate, Prosser). Six people with a job each.
- Ways in: Echo on-ramp east to Pendleton; Pilot Rock north to McKay Creek; Reedbank east along US 730 to Hat Rock;
  Plymouth north up I-82 to Kennewick; Prosser up the Yakima valley to Toppenish.
- The map draws the plateau's rivers (Columbia, Snake, Yakima, Umatilla, Walla Walla, John Day), McKay and Cold Springs
  reservoirs, I-84, I-82, US 395, US 730, US 12, Oregon 11, McNary and John Day dams (`waters.ts`, `works.ts`).

## Elevations

The new coordinates have hand estimates in `src/world/elevations.json`, marked `"dataset": "estimate"`, because this
session could not reach the elevation service. `npm run world:elevations` replaces every estimate with a real sample;
the game shows estimated heights as "(estimated)" until then.

## Choices made without asking

- Depot Nine stays a highway yard by the Echo interchange, not the real Umatilla army depot, so it stays next to Echo.
- Cedar Vale, Bramble Hollow and Reedbank Reach keep their names as local settlements; Old Town, Riverside and Mile 40 are gone.
- The Pilot Rock to Starlite Motel track was removed: Pilot Rock is now reached from Echo (Butter Creek) and Pendleton (US 395).
- Bramble Hollow's lane now goes to the jack-knifed truck at Stanfield instead of Cedar Vale's gardens.
- The Hanford gate is kept by the Continuity. Nobody goes in.

## Over the Blue Mountains (src/world/outward/blues.ts)

Added 2026-12-30. Three zones, all in the heartland region: the Blue Mountains (hub Meacham), the Grande Ronde valley (hub La Grande) and the Powder River country (hub Baker City). 20 rooms, five people with one job each (the pass keeper at Meacham, the elk hunter at Ukiah, the rail dispatcher at La Grande, the nurse at Hot Lake, the assayer at the Geiser Grand).

Ways in: I-84 from Pendleton up Emigrant Hill to Deadman Pass (7 h), US 395 from the Pilot Rock mill yard to Ukiah (10 h), and Route 204 from Athena over Tollgate to Elgin (10 h, then 9 h). Ukiah joins the Grande Ronde by Route 244 and Lehman Hot Springs.

Heights for the new spots, and for the moved Cedar Vale lookout and switchbacks, come from AWS Terrain Tiles and are kept as estimates until the next `npm run world:elevations`. The lookout now stands on the rise southeast of Pilot Rock (about 579 m, the square is 524 m), so the reservoir trail runs southeast.


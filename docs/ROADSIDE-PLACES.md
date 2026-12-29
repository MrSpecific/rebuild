# Stops on sparse travel corridors

`src/world/roadside-places.ts` adds 20 real-world places and 30 reciprocal walking
connections. A density and travel-time audit selected three existing regions:

| Region | Areas before | Areas after | Main gap addressed |
| --- | ---: | ---: | --- |
| The dry side / Kittitas and Yakima | 10 | 17 | Ellensburg–Goldendale's 29-hour direct leg |
| Western Olympic Peninsula | 6 | 12 | Lake Crescent–Forks and Kalaloch–Ocean Shores |
| Southern Willamette Valley | 9 | 16 | Albany–Eugene and Corvallis–Eugene |

The additions are optional staged itineraries and branches. Existing direct
roads, travel times, ferries, quests and hubs remain available. New walking
times are authored gameplay estimates along the named road corridors, not
present-day driving times or straight-line shortcuts. A complete staged trip
can take longer than an existing compressed direct leg. Every new place has
at least two reciprocal connections; there are no isolated destination pins.

## Connected routes

- The existing Umtanum stop continues to **Roza, Selah, Yakima Sportsman State
  Park, Toppenish, Satus Pass and Brooks Memorial**, then rejoins Goldendale.
  **Naches** makes a valley loop between Selah and Yakima. The longest new stage
  is 13 hours, compared with the previous 29-hour uninterrupted option.
- **Sappho and Beaver** lie on the Lake Crescent–Forks corridor.
  **Bogachiel State Park** branches south from Forks toward the Hoh road.
  **Queets Bridge and Amanda Park** connect Kalaloch to Lake Quinault;
  **Moclips** provides a coastal route from Amanda Park to Ocean Shores.
  The Moclips route follows Moclips Highway and US 101, not a fictional beach
  shortcut through Queets or the Quinault reservation.
- **Peoria County Park and Harrisburg Riverfront Park** provide an east-bank
  itinerary from Albany. **Finley Refuge and Monroe, Oregon** make the west-bank
  alternative from Corvallis. They join at **Junction City** using the actual
  OR 99E road bridge at Harrisburg. **Orchard Point** adds a Fern Ridge loop,
  while **Alton Baker Park** connects both approaches to Eugene using city
  bridges. There is no invented Peoria–Finley river crossing.

## Gameplay

Five locations supply working cooking heat and shelter. Eight have existing
NPC service providers: tailors, mechanics, cooks or a herbalist. Natural inland
water sources support container filling and fishing. The tidal Queets crossing
and Moclips shore support fishing but are explicitly excluded as drinking-water
sources. Toppenish's fictional covered drinking tank becomes a clean source
after its outlet is repaired with an adjustable wrench; the change is shared
across players and persists with area state.

Beaver, Naches and Brooks Memorial have small finite shared caches. Loot uses
the existing collection and player-reservation flow; depleted scenery changes
its description. Finley's habitat panel offers a one-time study action.
Every new place has inspectable scenery and a readable route board generated
from the connections actually installed. Place names and aliases use existing
hearsay and map discovery. Oregon's Monroe is explicitly disambiguated from the
Washington town already in the map.

## Geography and sources

Names, physical setting and road relationships were checked against these
references. Coordinates are rounded map anchors around the named public places
or town centers, not surveyed building entrances. All descriptions are original.
Occupied camps, supplies, repairs and services are fictional post-Collapse
conditions, not statements about contemporary facilities or access.

| New place | Reference |
| --- | --- |
| Roza Recreation Site | [BLM Yakima River Canyon map](https://www.blm.gov/sites/default/files/documents/files/SPO_YakimaRiverCanyon_map.pdf), [BLM geolocated Roza photograph](https://commons.wikimedia.org/wiki/File:Roza_Recreation_Site_(32372126034).jpg) |
| Selah | [City geography](https://en.wikipedia.org/wiki/Selah,_Washington) |
| Naches | [Town geography](https://en.wikipedia.org/wiki/Naches,_Washington) |
| Yakima Sportsman State Park | [Washington State Parks, including map coordinates](https://parks.wa.gov/find-parks/state-parks/yakima-sportsman-state-park) |
| Toppenish | [City geography and murals](https://en.wikipedia.org/wiki/Toppenish,_Washington) |
| Satus Pass | [Pass location and US 97](https://en.wikipedia.org/wiki/Satus_Pass) |
| Brooks Memorial State Park | [Washington State Parks overview map](https://parks.wa.gov/sites/default/files/2024-08/Brooks%20Memorial%20Overview%20Map%208-22-24%20%281%29.pdf) |
| Sappho Junction | [Community and highway junction](https://en.wikipedia.org/wiki/Sappho,_Washington) |
| Beaver | [Community coordinates](https://en.wikipedia.org/wiki/Beaver,_Washington) |
| Bogachiel State Park | [Washington State Parks campground map](https://parks.wa.gov/sites/default/files/2024-11/Bogachiel%20Campground%20Map%2010-24-24.pdf), [park coordinates](https://en.wikipedia.org/wiki/Bogachiel_State_Park) |
| Queets: US 101 Bridge | [WSDOT US 101 bridge inventory](https://wsdot.wa.gov/publications/manuals/fulltext/M23-09/US101.pdf), [Quinault shoreline report](https://www.quinaultindiannation.com/DocumentCenter/View/284/QIN-Shoreline-Inventory-and-Characterization-Report-PDF) |
| Amanda Park | [Community geography](https://en.wikipedia.org/wiki/Amanda_Park,_Washington) |
| Moclips | [Community geography](https://en.wikipedia.org/wiki/Moclips,_Washington) |
| Peoria County Park | [Linn County park and river access](https://www.linncountyor.gov/parksrec/park/peoria-boat-ramp) |
| William L. Finley National Wildlife Refuge | [US Fish & Wildlife Service](https://www.fws.gov/locations/william-l-finley-national-wildlife-refuge/about-us), [refuge map](https://www.fws.gov/refuge/william-l-finley/map) |
| Monroe, Oregon | [Town geography](https://en.wikipedia.org/wiki/Monroe,_Oregon) |
| Harrisburg Riverfront Park | [City park inventory, Appendix B](https://mccmeetings.blob.core.usgovcloudapi.net/harrisbgor-pubu/MEET-Packet-93b840c284b14aa7b3d55871430e3e6d.pdf) |
| Junction City | [City geography](https://en.wikipedia.org/wiki/Junction_City,_Oregon) |
| Orchard Point | [Lane County park map with coordinates](https://cdnsm5-hosted.civiclive.com/UserFiles/Servers/Server_3585797/File/Government/County%20Departments/Public%20Works/Parks/OrchardPt.pdf) |
| Alton Baker Park | [Eugene Parks and Science Center trail map](https://eugenesciencecenter.org/wp-content/uploads/2019/08/Eugene-Solar-System-Trail-Map.2019.pdf) |

`npm run world:elevations` sampled all 20 new coordinate pairs using the existing
Open Topo Data NED/SRTM importer. The cache retains dataset provenance and the
normal radio-elevation integration; there are no runtime elevation requests.
See [ELEVATIONS.md](ELEVATIONS.md) for interpolation and accuracy limitations.

`test/roadside-places.test.ts` covers reciprocal routes, geographic bearings,
staged travel, exhausted travelers, atlas cells, map discovery, signs, usable
water and cooking heat, services, persistent repair state and finite shared
supplies. `MISSING_ROADSIDE_WAYS` reports any failed connection rather than
silently replacing an occupied direction.

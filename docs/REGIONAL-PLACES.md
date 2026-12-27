# More places along the long roads

Twenty-four real places fill four existing regions, chosen from an atlas density
audit rather than adding more blocks to central Portland:

| Region | Places before | Places after |
| --- | ---: | ---: |
| Cascade passes | 3 | 9 |
| Dry side / Kittitas and Wenatchee | 4 | 10 |
| Yamhill County | 4 | 10 |
| Victoria and the island | 5 | 11 |

Data is in `src/world/regional-places.ts`. Each location has its own atlas place,
approximate coordinates, inspectable scenery and environmental settings. There
are 36 reciprocal connections. Existing roads, ferries, quests and hubs remain
available. `MISSING_REGIONAL_WAYS` reports any route that could not be added
without occupying an existing direction.

The paths add intermediate stops and alternative itineraries. Fisgard Lighthouse
and Erratic Rock are intentional destinations with one walking way back; the
other additions have at least two connections. Regional travel costs use the
existing overland/recovery-stop system. Travel hours are gameplay estimates for
the stated roads and paths, not present-day driving times or navigation advice.

## Things to do

- Hyak has a mechanic and a broken shared drinking tank. Repairing its outlet
  with tape enables clean drinking water and container refills for everyone.
- Lake Easton and Dayton have cooks; the Skykomish depot and Dundee Billick Park
  have tailors; Olmstead Place and Beacon Hill Park have herbalists.
- Keechelus has a finite first-aid cache, Thorp a shared seed cabinet, Lafayette
  Locks a public toolbox, and Maud Williamson a small dry wood supply. These use
  the existing found-item collection and reservation flow.
- Repairing the seed shelf at Olmstead preserves the shared state and provides
  one seed packet. Dundee's bench and Fisgard's auxiliary signal lamp can also
  be repaired. The latter needs wire and a car battery and changes its visible
  state; it does not simulate navigation lights or restore the historic tower.
- Wellington and Erratic Rock have one-time study actions. Ross Bay offers a
  small act of care for a flower holder, rather than grave loot. Craigdarroch's
  fictional book exchange accepts a paper wrapper repair.
- The pass ranger, orchardist and winemaker recommend nearby new locations in
  their existing conversation slots. Names and aliases participate in normal
  hearsay/map discovery. Reading a route sign does not automatically reveal the
  entire region.

## Geography and sources

These are hand-authored game places, not an OSM import. Coordinates are rounded
anchors for the map. Public names, physical features and broad locations were
checked against the sources below. Descriptions are original. Camps, services,
supplies, repair work and other post-Collapse conditions are fiction, not claims
about current facilities, ownership, safety or access.

| Added place | Geographic reference |
| --- | --- |
| Hyak Trailhead | [Washington State Parks: Hyak](https://parks.wa.gov/find-sno-parks/hyak-sno-park) |
| Keechelus Lake: Railway Shore | [Washington State Parks trail brochure](https://parks.wa.gov/sites/default/files/2023-07/Palouse%20to%20Cascades%20State%20Park%20Trail%20Brochure%20_0.pdf) |
| Lake Easton State Park | [Washington State Parks](https://parks.wa.gov/find-parks/state-parks/lake-easton-state-park) |
| Deception Falls | [US Forest Service](https://nfs.fs2c.usda.gov/r06/mbs/recreation/deception-falls-picnic-area-and-interpretive-trail) |
| Wellington: Iron Goat Trail | [US Forest Service trailhead](https://nfs.fs2c.usda.gov/r06/mbs/recreation/wellington-trailhead) and [Washington Trails Association](https://www.wta.org/go-hiking/hikes/iron-goat-trail) |
| Skykomish: Great Northern Depot | [Sky Valley Heritage Hunt](https://www.skyvalleyheritagehunt.com/cities/skykomish) |
| South Cle Elum Rail Yard | [Cascade Rail Foundation](https://www.milwelectric.org/visit/) |
| Thorp Grist Mill | [Thorp Mill preservation society](https://www.thorp.org/) |
| Umtanum: Yakima River Canyon | [BLM / Recreation.gov](https://www.recreation.gov/camping/campgrounds/10344742) |
| Olmstead Place | [Washington State Parks](https://parks.wa.gov/find-parks/state-parks/olmstead-place-historical-state-park) |
| Wenatchee Confluence State Park | [Washington State Parks](https://parks.wa.gov/find-parks/state-parks/wenatchee-confluence-state-park) |
| Leavenworth Waterfront Park | [City of Leavenworth](https://cityofleavenworth.com/your-city-hall/departments/public-works/city-parks/waterfront-park/) |
| Rogers Landing | [Yamhill County](https://hhs.co.yamhill.or.us/Facilities/Facility/Details/Rogers-Landing-15) |
| Dundee Billick Park | [Chehalem Park and Recreation District](https://cprdnewberg.org/1349/Dundee-Billick-Park) |
| Dayton: Courthouse Square | [City of Dayton](https://www.daytonoregon.gov/page/parks_courthouse_history) |
| Lafayette Locks Historical Park | [Yamhill County's historic park naming record](https://www.co.yamhill.or.us/DocumentCenter/View/10876/BO-15-128-pdf?bidId=) |
| Erratic Rock State Natural Site | [Oregon State Parks](https://stateparks.oregon.gov/index.cfm?do=park.profile&parkId=96) |
| Maud Williamson State Recreation Site | [Oregon State Parks](https://stateparks.oregon.gov/index.cfm?do=park.profile&parkId=97) |
| Beacon Hill Park | [City of Victoria](https://www.victoria.ca/parks-recreation/parks-trails/our-parks/beacon-hill-park) |
| Ross Bay Cemetery | [City of Victoria](https://www.victoria.ca/parks-recreation/parks-trails/our-parks/ross-bay-cemetery) |
| Craigdarroch Castle Grounds | [Craigdarroch Castle](https://thecastle.ca/) |
| Fort Rodd Hill | [Parks Canada](https://parks.canada.ca/lhn-nhs/bc/fortroddhill) |
| Fisgard Lighthouse | [Parks Canada: harbour setting and causeway](https://parks.canada.ca/lhn-nhs/bc/fortroddhill/info) |
| Goldstream Park: Estuary Trail | [BC Parks](https://bcparks.ca/goldstream-park/) |

## Route abstractions

- The railway trail links Hyak, Keechelus, Lake Easton, South Cle Elum and Thorp.
  Access into towns is included in each connection's description. The existing
  direct road over Snoqualmie Pass is retained.
- Deception Falls–Wellington includes road access to the Iron Goat approaches;
  it is not a newly invented continuous riverside trail. Wellington–Stevens
  uses the old highway access. No ruined railway tunnel is made traversable.
- Umtanum stays on the highway/campground side for regional travel. Its footbridge
  is scenery leading toward local trails, not a shortcut to Olmstead Place.
- Leavenworth–Wenatchee Confluence uses town streets and US 2, not an invented
  continuous waterfront path between the cities.
- Rogers Landing–Dundee climbs back to local roads and 99W. Lafayette Locks does
  not create a crossing of the Yamhill River. Erratic Rock returns by its public
  access path; adjacent fields are not exits. Maud Williamson–Salem uses the
  west-bank roads and city bridges, not an unimplemented Wheatland ferry.
- Fort Rodd Hill–Esquimalt goes around the harbour through Colwood and View Royal;
  the short straight-line distance is not used as a walking time. Fisgard is
  reached by the existing causeway.
- Goldstream uses its eastern day-use/estuary access. Regional links go around
  through Langford; they do not cross the divided highway on foot or use the
  railway trestle. The current park access distinctions were checked against
  BC Parks even though the surrounding game setting is fictional.

Validation covers reciprocal connections, preserved existing links, geographic
bearings, hub reachability, deliberate dead ends, distinct atlas cells, hearsay
and exploration discovery, low-energy travel, working services, shared repairs,
material consumption and finite supplies.

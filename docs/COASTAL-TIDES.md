# Coastal tides and rock communities

The Oregon coast now continues from Florence through Reedsport, Coos Bay, Bandon, Port Orford, Gold Beach and Brookings to Crissey Field. Nineteen mainland locations and twelve settlement/landing rooms extend the existing map. Needle Roost, Proposal Steps, Seal Shelf, Coquille Perch, Battle Rock roost and Whaleshead Nook are fictional post-collapse communities beside real landmarks. Each has an authored resident, a shared kitchen, drinking water, a tide board and a persistent salvage trunk.

## Access

Each community has a two-way foot crossing with an `Exit.tide` threshold and a separate communal boat route through a mainland landing. Personal boats can use the landing channels too. Communal boats need neither money nor an owned vessel; players can leave when water cuts off the foot route. Long journeys must begin on the mainland, and direct friend visits cannot skip the crossing. Ordinary movement, fleeing, NPC movement and route advice respect tide gates. Completion of a timed walk checks the crossing again.

`tides` shows the board and approximate crossing windows in real time. `look` and exit labels show current access. Looking at or reading a tide board uses the same state. Asking a local about tides, hearing the weather radio bulletin and opening the fishing panel also use that state. Moving tidal water gives coastal fishing a small game bonus, not a claim about observed currents or fish abundance.

Salvage trunks are ordinary once-placed fixtures in the area's shared persistent state. A new visitor, a tide change or reloading the area does not replenish their contents.

## NOAA integration

`TIDES=noaa` in `cloudflare.config.ts` enables [NOAA CO-OPS tide predictions](https://api.tidesandcurrents.noaa.gov/api/dev/). No API key is required. Inland rooms make no tide requests. Regional reference stations are:

| Station | Reference |
| --- | --- |
| 9439040 | Astoria / lower Columbia |
| 9437540 | Garibaldi / northern coast |
| 9435380 | South Beach, Newport / central coast |
| 9432780 | Charleston / Coos Bay and Bandon |
| 9431647 | Port Orford / southern coast through Brookings |

Requests explicitly select `product=predictions`, `interval=6`, `units=metric`, `datum=MLLW` and `time_zone=gmt`. Three UTC calendar days provide at least a day of future coverage. The adapter rejects missing, incomplete, disordered, implausible or gapped tables. It interpolates between six-minute samples; it does not extrapolate forecasts or apply another station's table.

Resolved tables are cached by station in a bounded five-station Worker cache, normally refreshed after six hours. Area hosts check every ten minutes; failed requests back off for ten minutes and abort after three seconds. There are no module-import network requests or shared pending request promises. A valid cached forecast remains usable during an outage. Missing or expired data uses a deterministic, explicitly labelled game simulation with semidiurnal and spring/neap variation. All players use the same station and real-world clock (`state.now / time.scale`), so changing game speed does not change the tide period. These are forecasts or simulated tides, never described as live measurements.

Crossing thresholds are authored game values in metres relative to the reference station's MLLW datum, independent of the terrain elevation system. Crossings require a fifteen-minute margin before the water returns. Regional reference heights are a gameplay approximation, not site-specific surveys, storm-surge forecasts or real-world access advice. Boat passages and built stairs are also fictional. Offshore wildlife rocks without authored crossings remain inaccessible on foot.

## Geographic references and verification

- [Oregon Parks: Seal Rock](https://stateparks.oregon.gov/index.cfm?do=park.profile&parkId=147)
- [US Fish & Wildlife Service: Oregon Islands](https://www.fws.gov/locations/oregon-islands-national-wildlife-refuge)
- [Oregon Hikers: Whaleshead Beach trailhead](https://www.oregonhikers.org/field_guide/Whaleshead_Beach_Trailhead)
- [NOAA station selection](https://tidesandcurrents.noaa.gov/stations.html?sort=1&type=Tide+Predictions)

Mainland coordinates and elevations are approximate terrain locations, using the existing elevation provenance pipeline. Fictional outcrop/landing coordinates are offsets from those landmarks, not real building surveys.

`test/tides.test.ts` covers provider validation, cache/backoff/timeout, clock consistency and crossing windows. `test/coastal-settlements.test.ts` checks connected geography, both directions of access, boats, travel restrictions, current NPC answers and persistent shared salvage. `test/coast.test.ts` covers the entire registered coast. The live NOAA verification attempt on 2026-12-30 received HTTP 504 responses for all five stations; the adapter is validated against the documented response format and fixtures, with outage behaviour tested separately.

# Location elevations

Every catalog area has an explicit ground elevation in metres above sea level and provenance in `environment.elevationSource`. The 2,273 real-coordinate locations share 1,628 sampled coordinate pairs in `src/world/elevations.json`. The old Heartland is now the real Columbia Plateau (see PLATEAU.md). Points marked `"dataset": "estimate"` are hand estimates waiting for the next import, which always replaces them; they show as "(estimated)".

## Sources and accuracy

Terrain samples come from [Open Topo Data](https://www.opentopodata.org/api/), using its [USGS NED 10 m dataset](https://www.opentopodata.org/datasets/ned/) first and [SRTM 90 m](https://www.opentopodata.org/datasets/srtm/) where NED has no coverage. The cache records the actual dataset per point, coordinates, endpoint and update time. The initial import has 1,611 NED and 17 SRTM samples. Bilinear interpolation is rounded to whole metres; these are digital terrain estimates at the game's coordinates, not surveyed room elevations. NED and SRTM use their respective vertical datums; no false centimetre-level precision is implied. USGS elevation data are public domain; retain these source links when redistributing the cache.

Ground elevation is distinct from `environment.heightAboveGroundM`. Authored numbered floors use an approximate 3 metres per storey above ground, with the first floor at ground level; named roofs with unknown floor counts use a one-storey estimate. The Space Needle observation deck uses [its published 520-foot height](https://www.spaceneedle.com/about/) (158.5 m above ground). Other unknown structure heights default to ground level until authored. The existing `AreaDef.height` is a gameplay visibility bonus and is deliberately not treated as physical metres or added to terrain elevation.

## Updating and adding locations

Run `npm run world:elevations` after changing coordinates or adding real-world locations. The script discovers coordinates from the complete assembled world and fetches only missing samples. `--refresh` resamples everything. `--input path/to/export.json` accepts `{ "areas": [...] }`, useful for generated regions. Requests contain at most 100 coordinates and wait at least 1.1 seconds between batches. Successful batches are atomically checkpointed; rerun after a network failure to resume. Missing elevations, result-count mismatches, unexpected datasets and mismatched coordinates fail the import rather than becoming zero-height locations. Review the resulting cache diff before shipping.

The catalog coverage test requires an exact cached sample for every static coordinate. Runtime-generated rooms use an exact sample when available, otherwise a nearby point within 5 km labeled `nearby`, or their authored regional estimate labeled `regional`. Relocating a zone refreshes the elevation and provenance instead of keeping the previous site's terrain sample. Roadside travel stops interpolate the endpoints' ground elevations, label this `route`, and clear any rooftop height or building inherited from the departure point. These fallback estimates keep generated gameplay independent of an external API.

There are no elevation API calls during gameplay. Elevations and upper floors affect [radio reception](RADIO.md#range-and-elevation); environment inspection distinguishes ground elevation, estimated sources and occupied height.

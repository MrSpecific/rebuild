# Places along the way

`src/engine/waysides.ts` makes the temporary places people stop at on a long road. `journeys.ts` decides when
one turns up and who may share it ([LONG-TRAVEL.md](LONG-TRAVEL.md)). Nothing here is on the permanent map.

A stop has four parts, all picked from the journey's seed, so everyone who finds it finds the same one:

1. **A place** from `PLACES` (48 kinds) that suits the country. Country comes from the nearer end of the
   route: town, farm, dry, woods, high, wet or coast, and whether it's a road or a footpath.
2. **A description**: an opening that matches what was seen from the route, then one of its other lines.
3. **What was left there**: up to two of `LEAVINGS`, chosen by the place's traits. Notes, letters and graves
   are put together from parts, so few read the same.
4. **Who's there**: nobody, an animal of that country, a traveller (the same trades met elsewhere in that
   zone, sometimes trading, sometimes hurt, sometimes two of them), or robbers.

A traveller doesn't come upon the same kind of place again until eight others have gone by, where the country
has that many. Everything is finite: scenery is worked once, and an animal comes from a population of one.
Pausing with `stop`, with nothing sighted, finds only somewhere to sit, so it can't be used to farm supplies.

## Adding a place

- `look` finishes "Just off the route you see ...". It must be true in the dark, and mustn't mention people.
- Write one opening in `desc` for each `look`, in the same order. The first sentence is all a first visit shows.
- Leave weather, people and loot out of `desc`. It's still read after the loot has gone.
- `where` lists the country it suits; `on: "road"` keeps vehicles and signs off footpaths.
- Give it `within` if there's a roof, and `waterSource` on any water people could reach.
- One or two pieces of scenery, one of them with something to do (`once(...)`). The keywords mustn't repeat.

`test/waysides.test.ts` tries every overland road in the world, checks the results with the world's own
validator, and works every action once.

# Places along the way

`src/engine/waysides.ts` makes the temporary places people stop at on a long road. `journeys.ts` decides when
one turns up and who may share it ([LONG-TRAVEL.md](LONG-TRAVEL.md)). Nothing here is on the permanent map.

A stop has four parts, all picked from the journey's seed, so everyone who finds it finds the same one:

1. **A place** from `PLACES` (51 kinds) that suits the country. Country comes from the nearer end of the
   route: town, farm, dry, woods, high, wet or coast, and whether it's a road or a footpath.
2. **A description**: an opening that matches what was seen from the route, then one of its other lines.
3. **What was left there**: up to two of `LEAVINGS`, chosen by the place's traits. Notes, letters and graves
   are put together from parts, so few read the same.
4. **Who's there**: nobody, an animal of that country, a traveller (the same trades met elsewhere in that
   zone, sometimes trading, sometimes hurt, sometimes two of them), or robbers.

A traveller doesn't come upon the same kind of place again until eight others have gone by, where the country
has that many. Everything is finite: scenery is worked once, and an animal comes from a population of one.

## A plain stop

`stop` with nothing sighted rolls twice (`planPause`), from the journey's seed:

- **`PAUSES`**, what the place is good for: nothing but somewhere to sit (4 in 11), supplies to search for (3),
  something growing (2), or water to fish (2). Nothing grows under snow and nobody fishes through ice. In dry
  country and in town there's only a pond if the nearer end of the route has water.
- **`VISITORS`**, who comes by while you're there: nobody (5 in 10), a traveller (3), a harmless animal (1) or
  trouble (1), which is robbers or a dangerous animal. They turn up 1 to 6 game minutes after the first player.

`wayVisitors` (journeys.ts) brings them in, once per stop. Trouble gives a line of warning a game minute ahead,
so there's time to leave, and never comes for somebody asleep, idle, offline or out cold. Robbers only come where
a sighting could have been robbers (`dangerMs`). A traveller goes on after 10 to 20 game minutes, but not in the
middle of a conversation, a fight or a deal.

A stop can only have any of this once every `trips.sights.pauseMs` (3 real minutes) for each person who stops.
In between, `stop` finds only somewhere to sit, so it can't be used to farm supplies.

## Adding a place

- `look` finishes "Just off the road you see ...", or "the trail" on a footpath; write `{way}` where you need the word. It must be true in the dark, and mustn't mention people.
- Write one opening in `desc` for each `look`, in the same order. The first sentence is all a first visit shows.
- Leave weather, people and loot out of `desc`. It's still read after the loot has gone.
- `where` lists the country it suits; `on: "road"` keeps vehicles and signs off footpaths.
- Set `fish: true` and the "water" tag where a line could go in.
- Give it `within` if there's a roof, and `waterSource` on any water people could reach.
- One or two pieces of scenery, one of them with something to do (`once(...)`). The keywords mustn't repeat.

`test/waysides.test.ts` tries every overland road in the world, checks the results with the world's own
validator, and works every action once.

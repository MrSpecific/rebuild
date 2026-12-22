# Ordinary scenery

Most places describe cars, windows, trees, fountains, pianos and dumpsters nobody wrote actions
for. `src/engine/affordances.ts` gives each *kind* of thing the behaviour you'd expect, everywhere
it appears, including rooms the game master adds. Players aren't told about any of it: a refusal
says what's in the way ("Every door is locked"), never what to type.

| Kind | What works on it |
| --- | --- |
| Cars, vans, trucks | search (about 3 in 5 are locked), pry (quiet), smash (loud, sometimes an alarm), honk, siphon with a tube, climb on, get in and rest or sleep, strip |
| Dumpsters | search (food, junk, a raccoon, or worse), kick, climb in to hide |
| Water | drink, fill a bottle, wash or swim, throw in a dollar and wish, take the dollars back out. Described-as-dry fountains need rain |
| Fruit trees, gardens, hens | pick or shake down a few a day; feed hens for more eggs |
| Hives | take honey: smoke or a lit torch keeps the bees calm |
| Trees, statues, fire escapes, barricades | climb for a look at who's about next door, and at hidden ways |
| Windows, buildings, doors | smash, knock |
| Fireplaces, lanterns | light (a fire you can cook on; light for a dark room), put out |
| Pianos and the like | play: people here take heart, and like you a little more |
| Books | read: a little practice in some skill, once a day |
| Sofas, tables, machinery, bikes, ticket machines | search the cushions, break up for wood, strip for parts, kick |

Anything else described can still be searched (using the area's ordinary finds) or touched.

## How it lasts

Results are *traces* (`traces.ts`), saved with the area and seen by everyone: broken glass in the
room description, money in the fountain, a tree picked bare. Each has an end time, so places
recover. The game master sees them as `area.changes`.

Loud things are heard next door, scare animals, and can bring someone to look. People who live
somewhere mind having their garden picked or windows broken, and think less of whoever did it.
Safe places can't be wrecked.

## Adding to it

- Authored `SceneryAction`s always win over this for the same verb. So does a real item by that name.
- A new kind is a row in `KINDS` (words that recognise it, words that rule it out) and a row in `ACTS`.
- Durations and limits are in `AFFORDANCES`. `test/affordances.test.ts` tries every verb on every
  piece of scenery in the world.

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
| Loading docks | force the roll-up door: hard alone, much easier with a group or a crowbar, and a group finds more |
| Rails, doors | listen: who's about next door. Walk along a rail |
| Parapets, balconies, skybridges, windows | look out or over: who's about next door |
| Chandeliers, banisters | swing, bring down, slide |
| Clothes racks, counters, food carts, gas stations, tool chests, record bins | search, each with its own finds |
| Brewery tanks | drink, kick |
| Graves, shrines, offerings | pray or pay respects (soothing, once a day); steal from them (unlucky) |
| Street names | pry off a sign to keep |
| Fires always going, chalk marks | warm your hands; add a mark |

These last are in `fixtures.ts`.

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

## Things to find out by trying

`discoveries.ts` and `bikes.ts` run first, from the same hook.

- **Bikes** are an ordinary item. With one along, streets cost a third of the energy, long roads half
  the hours, and running from a fight is easier. A shop's bike costs $30, or can be lifted with a flat
  tyre (not in safe places); each shop has one more every 6 days. A bike won't go in, up or down, so it's left
  outside for anyone. Tyres puncture now and then, and often on broken glass; an inner tube mends them.
- **Books** can be taken from any shelf (3 per 3 days), read for practice, and written in. The notes in
  the margins travel with the book.
- **Leaving things**: small things left in a little library or mailbox show when someone looks at it.
  Anywhere else they're hidden, and turn up only when somebody searches that very thing. Kept 60 days.
  They're stored whole in the trace (`Trace.items`), 8 to a spot.
- **Shafts, grates, wells**: things dropped in stay there. A rope (and some nerve) gets you down a
  shaft or well; wire or fishing line reaches into a grate. A lit torch shows what's at the bottom.
- **Birds**, where the place describes them: scaring them up shows anyone hiding and is noticed next
  door. Feeding them, three times over at least 12 hours, gets you a present.

## Passing the time

`pastimes.ts`: arm wrestling, dice and cards with anybody, for money or not. Another player has to
ask the same back within 5 minutes; a different stake is a new offer. NPCs who aren't hostile play
for up to $5, once a day, and only with what they have on them. Skipping stones (the best is
scratched up for everyone to see), snowballs and snowmen in snow, and catching rain when it rains.

## High places

`vantage.ts`. A room's height in storeys is read from its name ("fourteenth floor", "roof", "summit",
"Top of ...") or set with `AreaDef.height`. Indoor rooms need a window, view, balcony or skybridge in
their scenery. Climbing something adds to it.

- Sight is 160 m from one storey up and 110 m more for each storey after, up to 6.5 km. Rain, snow
  and storms halve it, fog ends it, binoculars double it (and see down a street from the ground).
- Taking in the view (on its own, once per building and once on its roof, from four storeys up, or by looking out)
  puts up to 3 landmarks and 12 street corners on the player's map as places seen but not visited
  (`attrs.spotted`): they can be named in `route` and `navigate`. Looking again shows more after 6 hours.
  At night only lit and safe places can be made out.
- It also asks up to 10 areas who's there, those with spawns first: people within 1.3 km (further with
  binoculars), smoke and fire at any distance. Trouble is reported first. At night, only lights.
- From 4 storeys, a hidden compass-direction exit within 350 m gives itself away.

## Things made together

`together.ts` runs after the pastimes. One person can start any of these. More people make them
better, in a party or not. Tuning is in `TOGETHER`.

- **Murals.** Paint something on any wall painting in the world, or start a mural on any wall (one per
  room). Each person can add something once an hour of game time, with paint, a marker or charcoal.
  Painting beside someone counts double. Finished, it stays a year in the room's description with its
  makers' names, and everyone who worked on it gets experience and a good name. Admiring one takes
  heart, once a day, and shows who painted what. At the charcoal gallery it's faces and names, and the
  charcoal is provided. `@erase mural` paints one out.
- **The pot.** At a camp, a shared kitchen, or any fire with a cooking pot, anyone can put food in.
  Each different ingredient (+10%) and each extra cook (+15%) makes it go further, up to 1.8 times.
  People who live there sometimes add something. Anyone can take a bowl; serving feeds everyone
  hungry, including locals, who think better of every cook present. It keeps for a day.
- **Stories and songs.** By a fire, each person who takes a turn makes everyone heartened for longer.
  Locals tell one back, and it's often a true one about what's going on in the world. A song is only
  a song until somebody joins in.
- **Weights.** Cars, trucks, dumpsters and fallen trees move when enough people push within ten
  game minutes. Party members and friendly locals count without being asked, strength and a pry bar
  count for something, and more hands turn up more underneath.

# Weather and fire that last

Numbers are in `src/engine/config.ts` (`ground`, `conditions`, `fire.building`).

## What the weather leaves (`src/engine/ground.ts`)

Nothing is stored. Each room gets the last 14 days of hourly weather for its region (made up by
`proceduralHistory`, or fetched along with the report from Open-Meteo) and `groundFrom` plays it
through: snow piles up, settles and melts; puddles dry; creeks and rivers rise and fall. Rooms
under the same sky always agree, and a room nobody has opened for a week has a week's snow in it.
Hours are real hours, like the weather itself.

- Deep snow (15 cm) makes walking cost up to twice the energy and stops bikes. Tracks last longer.
  Snowmen stand until it melts.
- A creek floods after roughly 34 mm of rain in a day, a river after about 110 mm over several
  days. In the made-up Portland weather each is in flood about 6% of the time.
- Ways that cross water are listed in `src/world/crossings.ts`. They close while it's in flood.
  Where that would cut somebody off from their region's hub, the way back stays open and costs
  energy instead (`lastWay`, worked out, not written by hand).
- `@weather snow 40` makes it as if it had snowed for 40 hours; `@weather real` stops.

## Inside, outside, and in between (`src/engine/shelter.ts`)

- `placeOf(s, who)` is the one answer to "are they indoors?": `inside`, `covered` (a roof, no
  walls) or `open`, with words to finish "You're ...". Sleeping, rain on fires, cold, the `weather`
  command and the game master's context all use it. `coverOf(area)` is the room alone.
- An outdoor room with a roof has `within: "under the bridge"`. These, and rooms whose
  descriptions mislead about light, are listed in `src/world/enclosures.ts`.
- People can be better off than the room: lying down in a trailer, a freight car, a tent or under an
  overhang puts you in it until you get up. Plain `sleep` in the open takes the obvious dry spot, but
  never somebody's tent or car.

## Light (`src/engine/light.ts`)

- `lightNow(s, now)`: how well you can see (`clear`, `dim`, `dark`), what by, and whether it's
  `pitch` dark. `lightHere` is the yes or no of it.
- It starts from the sky: sun, or the moon by its phase (29.5 game days), less cloud. Each room lets
  in a share: `open`, `skylit` (malls, glass halls), `windows`, `few`, `none`. That's read from the
  description unless `AreaDef.light` or `dark` says. So a mall is bright under a good moon and black
  under cloud or at the new moon, and an ordinary room is black most nights.
- Fires, lit lamps, a light in someone's hand, safe places, and anywhere that says it keeps a lamp or
  a stove going are lit. So is any room with someone peaceable in it.
- In the pitch dark there's no description, no scenery and no list of what's lying about, and
  strangers are "somebody". You can still pick up a thing you know is there, and swing at a noise.
- New players start with an LED flashlight, switched off.

## Weather, the hour, and your chances (`src/engine/conditions.ts`)

`conditions(s, now)` gives what darkness, fog, rain, wind and lying snow add to a d20 for being
seen, being heard, searching, tracking, shooting and fishing. `exposure(s, who, mode, now)` adds
what somebody hidden gives away: their own light, footprints. Use these rather than checking the
weather or `lightHere` again. Failure texts say what got in the way.

## Fire in buildings (`src/engine/ruins.ts`, `src/world/burnable.ts`)

- **Starts** from a campfire on the floor (2% an hour watched, 6% not; never a proper hearth), a
  torch dropped to burn out, something set alight indoors, or on purpose. Wood catches most easily.
- **Grows** and spreads through the building, faster up than down. While it's small it can be
  beaten out; after that it takes water, or snow from outside. One fire reaches at most one other
  building. It carries on with nobody there.
- **Guts** a room it burns out at full height, for 30 game days.
- **Falls**: once 60% of the rooms are gutted, a wooden building comes down 4 times in 5, brick
  1 in 2, steel 1 in 5, concrete 1 in 10. That's permanent and shared (`ruin:<building>` flag). The
  ground floor becomes an open ruin with every way through kept; floors above and the roof are gone.
- **People**: players are hurt but never killed, and logged-out players wake in the ruin unhurt.
  People inside get out, unless they're tied up or out cold.
- **Belongings**: loose things that burn are lost. Everything else, and any claimed stash with all
  that's in it, lands in the ruin.
- **Never falls**: anywhere with a base in it, landmarks and hand-written places, anywhere people
  live or trade, anywhere a quest or plot names, and anywhere whose upper floors are a way through.
  At most a quarter of an area's buildings can ever be lost.
- Burning one on purpose is a violent deed on your name, and people talk about it.
- `@restore` puts a building back.

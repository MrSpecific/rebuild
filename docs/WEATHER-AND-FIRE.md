# Weather and fire that last

Numbers are in `src/engine/config.ts` (`weather`, `ground`, `conditions`, `fire.building`).

## Live weather and forecasts

`cloudflare.config.ts` selects Open-Meteo for areas with coordinates. Reports refresh every
15 real minutes; unlocated areas and unavailable/expired data use the deterministic fallback.
The adapter keeps a bounded 512-cell cache, a 3-second timeout and failure backoff. Recent cached
reports can bridge an outage for up to six hours and are labelled stale. No requests run at import.

Open-Meteo supplies modelled current conditions, not local station observations. Along with the
broad condition, the engine reads precipitation rate, WMO detail (showers, freezing rain, hail),
feels-like temperature, gusts, direction, cloud cover and visibility. Current precipitation is
converted from its reported interval to an hourly water-equivalent rate. Null measurements stay
unknown. Old saves and procedural weather work without these optional fields.

`weather` and the weather radio band include a short forecast when available. Forecast timestamps
use the real clock; future rain and snow never enter ground history. The history adapter only
accepts a contiguous valid hourly run ending at the current hour, and stale history keeps its original
time anchor. Provider documentation: https://open-meteo.com/en/docs.

Detailed weather reaches terrain-aware room descriptions, journey narration, NPC conversation
context and the GM. Major changes notify exposed, stationary players once; repeated samples,
initial loads and outage fallbacks do not produce repeated announcements.

## Exposure, visibility and lightning

- Reported dense fog and poor visibility reduce detection, search and ranged accuracy. Gusts count
  toward wind penalties; ice increases walking effort and makes a stable shot harder. Shelter keeps
  ice and falling precipitation effects out of covered rooms.
- Cold and rain add energy drain. Worn insulation, dry cover, bedding and fires help. Insufficient
  warmth accumulates exposure; after 30 game minutes it causes gradual HP loss and suppresses normal
  healing. Warnings explain how to recover. Cold alone cannot take the last HP. Stationary offline
  players retain their existing safe-rest behaviour; travel still progresses while disconnected.
- Heat increases thirst, including incremental travel needs. Felt temperature and shade affect the
  rate. Travel applies only the newly travelled fraction, so food and drinks remain useful.
- During a storm the engine occasionally simulates a shared lightning flash, followed by thunder.
  These are atmospheric events, not claims about individually observed API lightning strikes.
  A flash supplies three real seconds of light through open sky or windows, enabling ordinary
  inspection in the dark. Sealed rooms stay dark; travellers do not receive departure-room flashes.

## Water and lasting evidence

`collect rainwater [in <bottle or canteen>]` catches one drink during liquid rain. A ten-minute
(game-time) gathering interval prevents repeated commands from instantly filling a stockpile.
Rain barrels and tarp catchments remain the larger, unattended collection option.

`melt snow [into <container>]` needs settled snow outdoors, a cooking pot/heat-safe vessel and a fire
or working stove. It produces untreated water; `boil snow` boils the batch as well. A five-minute
batch interval applies. Existing purification commands and container capacity rules still apply.
Autocomplete offers these actions when their prerequisites are present.

Exposed blood accumulates actual rain exposure: it fades, then is permanently washed away after
six wet game hours. Dry weather cannot restore it, and a roof protects it. Freezing precipitation
is not counted as liquid washing. Corpse decay tracks accumulated biological age: freezing slows
it to 15%, chilly conditions to 40%, and hot conditions increase it to 150% of ordinary decay.
Thawing never reverses decay. Butchering, wildlife scavenging and autocomplete all use the same
freshness check; fires and other timed items keep their normal lifetimes.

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

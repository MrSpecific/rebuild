# How a place reads

The descriptions in the world data don't change. What people read is the description, adjusted when
it's shown, by `src/engine/scenes.ts`. Numbers are in `src/engine/config.ts` (`scenes`).

## Walking in, and looking

Walking in gives the short version (`describeArrival` in `commands.ts`, `arrival.ts`). `look`, and
logging in, give all of it (`describeRoom`).

| | Walking in | `look` |
| --- | --- | --- |
| Description | its first sentence, on the first visit only | all of it |
| Light, weather, ground | what has changed since they last read it, or else a scene line | all of it |
| Marks, traces, writing, scenery notes | none (scenery notes on the first visit) | all of them |
| Fire, smoke, flood | always | always |
| Hostile people and animals | a line each, in full | a line each |
| Everyone else | one line: "Charlie, two survivors and a few small animals are here." | a line each, with looks and what they're doing |
| Things on the ground, structures, parked rides | up to three, then "and 4 other things" | all of them |

People the player has dealt with, or was introduced to in the last few hours, go by name. A stranger
with a name is "a scavenger named Ione". Anyone hurt, tied up or unconscious is always told apart.
So a description's first sentence should be able to stand alone.

The main weather sentence uses `weatherProse` in `scenes.ts`, shared by `look`, arrivals and
the weather command. Rain describes the actual surface (grass, leaves, sand, boards, stone,
pavement, or a neutral fallback), with lying snow taking precedence. Fog, snowfall and heat
also distinguish wooded places from open ground. Covered places keep precipitation outside;
unlit places use sensations instead of visible detail. It's put the way somebody would say it
("It's raining, and the grass is soaked"), since it comes round more often than anything but the daylight. Wording is stable for the current
place and conditions and consumes no gameplay randomness. Arrival weather still follows
the existing suppression of unchanged conditions.

## Rewording (`SWAPS`)

Phrases of the world's descriptions that depend on the hour or the weather, each with other ways to
put it. "Rain drips from every awning." is only said when it's raining; people read on the library
steps by day and in the dry. The first wording that fits is used, and the original if none does.
A test fails when a phrase is no longer anywhere in the world.

## A line for the light and the weather (`LINES`)

### Sounding like a person

Read a new line aloud, after a description and before the weather. It should sound like somebody standing
there telling you, not like a report on the lighting.

- Say what it does to you or to something you can touch: "Two steps in the grass and your legs are soaked",
  not "Water clings to the grass and falls where the stems bend".
- No words nobody says out loud: recesses, subdued, edges remain distinct, individual, a boundary, detail.
- "It's", "there's" and "you can't" are fine. So is a short sentence.
- A small joke now and then. Most lines are plain, and the plain ones make the others work.
- Don't measure or hedge ("slightly", "begins to", "more clearly than"). Say it or leave it out.

Each line is about one thing (`HAS`: glass, awnings, rails, trees, a river, a stove), is used only
where the description mentions that thing, and only when its `when` holds: words from `moment()`,
where `a|b` is either and `!a` is not.

- Walking through adds at most one line, at about 6 places in 10, and never one that person read
  somewhere else in the last 8 game hours. So a long walk goes quiet; it doesn't repeat itself.
- `look` gives up to two, and the same ones again if nothing has changed. Only one of them is about the
  light and only one about the fog, and the daylight sentence is left off when a line has covered it.
  In the dark it's left off too: "It's dark" has been said.
- Weather and light come from the room's cover and glass (`shelter.ts`, `light.ts`): no rain under a
  bridge, none of the sky in a cellar, the moon only when it's up and clear.
- In the dark, only lines that ask for `dark`: things heard, smelled or felt.

To add one: write the line, and make sure it's true of everything its `HAS` pattern matches.

The scene pools include variations for glass, streets, trees, grass, gardens, water,
awnings, brickwork, metal, windows, corridors, leaks, porches, and rails. Keep details
concrete and brief. A new line should not invent a person, animal, working appliance,
or piece of furniture just to make a place livelier.

Beyond the city there are kinds for surf, sand, boats, tideflats, planks, creeks, waterfalls, fields,
orchards, vines, sagebrush, cliffs, mountains, highways, grain silos, wind turbines, lawns, evergreens,
reeds, ruts, main streets and steelwork. Their patterns are narrow on purpose: "the Hood River valley" isn't
a river, and a road "to the orchards" isn't in one. `sky` fits anywhere, but only gets a word where the
place has nothing of its own to say, and asks for `open` (no roof of any sort overhead).

## Lines for one place only (`SIGHTS`)

`src/world/sights.ts` holds lines that belong to a single room: Pike Place in the rain, the Space Needle's
grounds in fog. They're keyed by the room's id, as `[when, text]`, with the same words in `when` as `LINES`.

- They come before the general lines, and general ones come before the sky.
- Write about six for a place: something wet, windy, foggy, snowy, for the evening and for the dark. Lines ending in
  `dark` are the only ones used when you can't see, so give only what can be heard, felt or smelled.
- In fog, a line about an hour is left out unless it names `fog`, since most of them are about a view.
- If a line needs the sun or a sunset, say `clear`: `dusk clear`, not `dusk`.
- Nothing in a line is there to pick up or talk to. Use what the place's description already has in it.
- `test/places-variety.test.ts` checks the ids and the words.

## Writing a place by hand

- The first sentence is all that's shown on a first visit. Open on something particular to the place
  (a floodwall, a smokestack, cows), not on what sort of town it is and where. `test/places-variety.test.ts`
  counts the ones that start "A small farm town...".
- Leave out what the direction buttons already say ("The market is east, the brewhouse north"). Long roads
  that take hours are worth a sentence.
- Describe the work rather than the worker: people move about, sleep and die, and are listed anyway.
- If it's a view, give it a `SWAPS` wording for fog and for the night.

## Daylight

`src/engine/daylight.ts` has 100 descriptions across dawn, morning, afternoon,
evening, and night, with separate pools for built-up areas and open country.
Wording goes by the game day and the place, and stays consistent within each period, including
overnight across midnight. It uses no gameplay randomness or extra saved state.
These lines describe the available daylight; scene details supply weather,
materials, and surroundings. Keep the daylight wording suitable for cloudy skies
as well as clear ones.

## What people did (`recordMarks`, `markNotes`)

| Mark | From | Lasts (game days) |
| --- | --- | --- |
| Blood | somebody or something killed, knocked out, or a fresh carcass butchered/skinned | 4 outdoors, 10 indoors (knockouts: 1) |
| Casings | shots fired | 5 |
| A broken door or barricade | breaking through one | 7 |
| A name scratched up | somebody with a name of their own killed here | 21, from 6 hours after |

They're traces, saved with the area and seen by everyone. How they read is worked out when they're
shown: blood dries and goes dark, rain washes it off a street but not a floor, and snow covers most
things. Safe places are cleaned up within half a day.

`surfaces.ts` picks the material from an explicit `AreaDef.surface`, then local name,
description and terrain evidence. Meadows use grass, trails can use dirt or gravel,
woods use leaf litter, and an unknown outdoor surface stays "ground". Pavement is
never the default for an outdoor room. Authors can set `surface` where a location
contains several materials or inference would be ambiguous.

Blood and casings use that surface, accounting for shelter, mud and lying snow.
Fresh blood on existing snow remains visible; later snowfall can bury it. Butchery
marks retain their cause, and animal kills do not count toward human battle scars.
Wording combines the cause, age, material and conditions without consuming gameplay
randomness. Looking again under the same conditions gives the same description.

## The game master

Nothing here needs it. After something people would remember (somebody with a name killed, three
deaths in one place, a building burned down) it's asked for one sentence. The request starts
`(aftermath:<kind>)`, and the engine takes only a `change_place` from the answer, which is shown for
21 game days instead of the engine's own mark. The same place asks once every 3 game days at most.
Requests nobody typed, these and world moments, stop at 60% of the month's cap (`gm.quietShare`), so
the rest is there for players.

## Portland's streets, put together from parts

About 1,800 rooms in Portland are put together rather than written one by one: the street corners, and
the buildings on them with their insides, upper floors, roofs and back yards. What stands where is
settled by a hash in `src/world/portland/streets.ts` and must not move, since people have bases and
stashes there. How it's *told* is separate, and safe to add to:

| To add | Where |
| --- | --- |
| something true of one street | `STREET_LINES` in `wording.ts` |
| another way to say what's on a corner | `BUILDING_LINES` in `wording.ts` |
| a small thing to notice, by kind of street or part of town | `DETAILS_BY_FEEL`, `DETAILS_BY_ZONE` in `wording.ts` |
| another way to tell a building's front, inside, upstairs or roof | `WORDINGS` in `more-rooms.ts` |
| another floor of a tall building, or another kind of place behind one | `FLOORS`, `MORE_BACKS` in `more-rooms.ts` |
| what a tall building's windows show, by height | `VIEWS` in `more-rooms.ts` |
| another look at anything on a corner, by scenery name | `LOOKS` in `more-rooms.ts` |
| another hydrant | `HYDRANTS` in `streets.ts` |
| what's underfoot, or in view, by street or part of town | `GROUND`, `MORE_SKY` in `wording.ts` |
| what somebody did there since | `MORE_USES`, `BACK_NOTES` in `more-rooms.ts` |

- `Deal` in `streets.ts` hands these out in turn, so all of them come up once before any comes up twice,
  and neighbours differ. Adding one reshuffles who has which wording, floor and yard, but no way in or out.
- The avenue, the street and the building take turns to open a corner's description, because the first
  sentence is all that's shown on a first visit. Each has to make sense by itself.
- A new wording has to be true of the scenery already there, and let in as much light as the first one
  (`light.ts` goes by words like "dim", "aisles" and "stairwell"). `test/portland-variety.test.ts` checks
  the light, and how often anything repeats.
- Mark a use `empty` if it could only be true where nobody lives or works.

## Reading from the top

The page follows new text down only as far as its first unread line, so anything longer than the screen starts at its
top (`follow` in `public/index.html`). Someone partway through, or looking back, isn't moved by what comes in; a button
over the last line says there's more, and shows the latest blow if they're being attacked. Any command of theirs brings
them down to it. Never set `out.scrollTop` anywhere else.

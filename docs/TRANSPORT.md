# Horses, boats and vehicles

Rules: `src/engine/transport.ts`. Kinds, looks, prices, parts, fuel and feed: `src/engine/ride-catalog.ts`.
Landings and where they're found: `src/world/transport.ts`. Tests: `test/transport.test.ts`.
Bicycles are older and simpler (an item you carry): `src/engine/bikes.ts`.

## How it works

- A ride is an entity lying in the room. It stays where it was left, for anyone to find and move. Only its
  last user standing beside it (and not in your party) stops you, or a price in a safe place.
- `attrs.riding` on a person is what they're in. `attrs.driver` on the ride counts only while that person
  is aboard, awake and online; then anyone aboard can take over. Followers take free seats by themselves.
- Moving sends the ride first (`how: "ridden"`, which says nothing), then each rider. The driver's arrival
  is the line everybody reads.
- It's also storage: `put`, `get`, `look` and `claim` work on it, and what's inside goes along.

| Kind | Seats | Time on the road | Goes | Runs on |
| --- | --- | --- | --- | --- |
| canoe, rowboat | 2, 4 | 5 km/h | landing to landing | rowing, shared by everyone aboard |
| skiff | 4 | a third of rowing | landing to landing | fuel (or rowing, when it's out) |
| horse | 2 | half | roads, trails, snow | feed and rest |
| motorbike | 2 | an eighth | roads, trails | fuel |
| car, pickup, van | 4, 3, 6 | about an eighth | roads | fuel |

`travel` and `visit` take the ride along as far as it can get, for less energy and a shorter wait.

## Where they can go (exits)

`passable()` decides from the exit: never through a `door`, a `climb`, a `boat`, `requires`, `needsPeople`, or
anywhere indoors. Up, down, in and out only on a `road`, `trail` or `overland`. A `trail` is for horses and
motorbikes; so is an unmarked step from one thickly wooded room to another.

## Adding places

`src/world/transport.ts`: `WATERS` lists landings in order along a bank, and neighbours are joined by distance.
Ferry crossings are joined automatically. `RIDES` lists rooms that keep a ride, with a `price` or the parts it
`needs`. Anything that can't be placed lands in `MISSING_TRANSPORT`, which must stay empty.

## Keeping it moving

`advanceRides` runs when a room does, once a game day, with nobody watching. Four game days are one real day.

- A room that keeps a ride gets another 16 game days after its own has gone.
- Every 12 game days, any suitable room has a small chance of something new: boats at landings, broken-down
  vehicles on roads, stray horses in open country.
- One nobody has used for 60 game days, with nothing in it, is gone. A fire takes vehicles with it.
- About one in four ordinary wrecks in the scenery can be got going again (`fix`), once every 40 game days.

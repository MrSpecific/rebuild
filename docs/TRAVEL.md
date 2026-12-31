# Travel

Timed steps, roads, region travel and visits continue while the player is idle
or disconnected. The departure area saves the deadline and progress, keeps a
durable alarm, and completes the transfer even with no connected players or
after the area object restarts. Offline arrivals remain offline.

Each journey saves a needs budget for its travellers. Hunger, thirst and energy
change with the elapsed fraction of real travel time, with no second bill at
arrival. Idle recovery does not apply while travelling. Eating and drinking
change the actual needs, so their benefits survive arrival. Recovery stops
bridge an energy deficit without resetting energy gained from provisions.
Stopping retains the costs already paid and ends the journey at its departure
location. Repeating the same direction preserves the deadline.

Food, drink, radio, looking and checking the pack do not interrupt travel.
Long journeys also allow:

- Handcrafts with output weight at most 1, at most six material units, and no
  fire, workbench, placed structure, batch apparatus or additional workers.
- Known meals with at most four ingredient units and three servings, or basic
  roasting. Each batch needs carried firewood and a carried ignition tool.
  Preservation and elaborate meals require stopping first.

Travel crafting and cooking use carried supplies, including accessible bags.
They never draw from the departure area's ground items or fire. Unsupported
cooking/crafting attempts explain the restriction and leave the journey running.
Other activities may stop travel as before. Long-travel quick actions are
**Stop, Look, Pack, Help**; pack actions and typed commands remain available.

Default short steps remain 0.8 seconds. Roads take 15 seconds plus 15 seconds
times the square root of route hours, capped at two minutes before burden.
Region travel and visits start at one minute, adjusted for transport and burden.
Recovery adds at least 30 seconds, two seconds per missing energy point,
and at most ten minutes. These are configurable real-time durations.

## Forks

A long road can have junctions along it (`src/world/forks.ts`, `src/engine/forks.ts`), for places the road would
otherwise carry you past. The road is still one exit and one journey, and doing nothing means carrying on.

- On the way, a line and a **Turn off** button say a fork is coming up (`trips.forkMs`, 15 s before it). `turn off` ends
  the journey at the junction, for only the distance walked. `carry on`, or the road's direction again, undoes it.
- Setting out, `south to Harrisburg Turning` goes only that far. The direction bar has a button for it beside the road's.
- A junction is an ordinary small room with a signpost, a way on to each end of the road and its turnings.
- Routes, the map, direction marks and auto travel go by a fork when it's shorter. A fork counts as a place gone past
  once you've been at either end of its road, and so do the places it's signed for.
- Exits carry `forks: [{ to, at, name, sign }]`, `at` being how far along (0 to 1) going that way. `withForks(exits)`
  gives every way out including the ones cut short at a fork; use it wherever code walks the graph of rooms.

To add one, add an entry to `FORKS`: the two ends of a road that already exists (overland, by land, open to all),
real coordinates, a description, some scenery and its turnings. Several can share a road. `MISSING_FORKS` must stay
empty; it says why an entry didn't fit. Give a turning `dir` if no compass direction is free at both ends.

## Travelling by itself

`auto <place>`, `travel <place>`, or "Travel there" on the map or the button bar. `src/engine/auto-travel.ts` picks one
ordinary command at a time and runs it as the player's own: the marked way (`routeNow`), a drink or a meal when need
passes the warning level, `rest` when worn out, `urinate`. Nothing is cheaper, faster or safer than doing it by hand.

- State is `attrs.auto` on the traveller, valid only while `attrs.heading` is the same place. The host asks for each turn:
  `autoGo` in area-do.ts sets a timer when they connect, after a command, after a trip and on the tick, and only for
  somebody connected. The numbers are `trips.auto` in config.ts: 1.2 s between one thing and the next, 3 s somewhere new.
- It rests below 15 energy, or 35 with a roof or safe ground, until there's enough for the walk ahead (60 at most). Long
  roads keep their own recovery stops. Food must be plain: no medicine, alcohol, caffeine, side effects, cargo or keepsakes.
- Anything that doesn't break a journey (`keepsWalking` in trips.ts) leaves it going. Any other command pauses it, as do
  a fight, a new injury below 40% health, somebody or something in the way, a companion who can't keep up, and logging out.
  It never breaks down a door by itself.
- `pause` (or `stop`) on a long road pulls over at a roadside stop; `resume` rejoins the road, or works out the way
  again from wherever they've wandered to. `navigate stop` or a new destination ends it.
- Roadside sightings pass by unless the player says `journey stop`. Fares are paid like any other.

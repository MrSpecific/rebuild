# Travel and journey stops

An overland road, regional `travel`, or friend `visit` can exceed available energy. Recovery adds real waiting time: two seconds per missing energy, at least 30 extra seconds and at most ten extra minutes before load adjustments. The usual travel bar shows the total wait. Players who need recovery budget their arrival around eight energy; food, water, fares, fuel and transport requirements still matter.

Hunger, thirst and energy change progressively, including while idle or disconnected. Eating, drinking and radio use do not interrupt travel; longer journeys also allow small handcrafts and simple cooking using carried supplies. Durable alarms finish journeys after a server restart. The arrival rechecks the route, requirements and a visited friend's location. Costs already paid are never charged again.

Prolonged hunger or thirst slows newly started journeys by 25%, then at most 75%, using the most affected party member's pace alongside carrying load. It never blocks the route to supplies. Ongoing journeys keep their saved deadline and finish even if needs worsen or the player disconnects. Online travellers receive paced needs reminders and can eat or drink while moving; offline time adds no extra strain timer.

## On the route

### Changing destination

`navigate <place>` (also `nav`, `heading`, `goto`, or `go to <place>`) changes the
destination during either a short step or a long journey. The current leg finishes
at its existing endpoint, with the same deadline, progress, fare, fuel, and needs
budget. The replacement route is validated from that endpoint before changing any
plan. Unknown or unreachable destinations leave the existing trip and route intact.
While returning, the departure point is the next endpoint instead.

Regular navigation stays manual; active or paused automatic navigation keeps its
mode. `auto <place>` explicitly enables automatic continuation after the current
leg. `travel <place>` during a journey updates the destination without restarting
travel. Route changes and auto state persist with the character and update the map
and followers' heading information. Only the leader or driver may change a shared
journey; passengers and followers must ask them. Ferry passengers controlling their
own crossing may plan onward travel, but still reach the landing first.

The map's **Change destination** button opens the existing place picker without
stopping travel. Selecting a place updates the route while preserving auto mode;
the final destination and current leg endpoint are displayed separately. Controls
wait for a fresh connection and server acknowledgement before accepting more input.
At a temporary roadside stop, resume the saved journey before changing destination.

`navigate stop` clears onward navigation while finishing the current leg. Use
`stop` to pause the actual journey, or `turn back` to retrace the ground covered
immediately where that is allowed.

Departure-area NPC chatter, local broadcasts and automatic replies do not reach travellers. They cannot overhear local rumors or be targeted by NPCs left behind. `look` describes the journey rather than listing the departure room. Companions still share the trip, and direct messages and radio traffic remain available.

Every 28–41 real seconds, an online traveller may receive one short route detail, drawn from the regional weather, ground conditions and known terrain. Prose variation does not use combat or loot randomness. Missed ticks never produce a backlog of narration.

On routes of at least 28 seconds (about an hour's road), something may turn up: a place to stop, a traveller
resting at one, an animal that got there first, a watched spot, or an ambush. Longer routes look again every
minute, up to four times. Robbers only appear on routes of 45 seconds or more, and only as the first thing met.
The numbers are `trips.sights` in config.ts. What a place is and who is there are settled when it is sighted.
See [WAYSIDES.md](WAYSIDES.md). The selection and opportunity time persist with the trip. Optional sightings last up to 20 seconds; `journey stop` investigates and `journey pass` leaves them behind. Ignoring them continues travel. An ambush moves the player into a real scene with an armed NPC; it is never triggered for an offline player or retroactively after arrival.

## Turning back and map progress

`turn back` (also `turn around` or `journey back`) retraces the distance covered so far. It is available in the
quick actions and the map's travel display, including at a roadside stop. Going 40% of the way and turning
back takes another 40% of the original travel time and pays the return leg's needs; nothing already spent
is refunded. Repeating the command leaves the return deadline unchanged. A following party turns together
under its leader. A scheduled boat crossing must reach its landing first, and combat at a stop requires an
escape before returning. Return travel continues while idle or disconnected.

The map shows a moving position, route progress and time remaining. It follows the traveller until the player
pans the map; the locate button follows again. Stopping freezes the marker, and resuming or returning preserves
the position. Known or geographically placed endpoints can be interpolated; routes between separate schematic
maps show the travel summary without inventing coordinates. Temporary stops remain off the permanent map.

## Stopping and resuming

`stop` on a longer land route pauses in a temporary roadside area. Ordinary short steps still cancel without creating a stop. A boat crossing must reach its landing. A following party stops together; the leader controls the stop. Shared vehicles require everyone aboard to be travelling together.

Stops support the ordinary inventory, search, rest, cooking, conversation and combat commands. Sighted places have small search tables and a thing or two to open, dig up or read; an ordinary stop suits its surroundings and may turn out to have supplies, something to forage, water to fish or a visitor on the way (see [WAYSIDES.md](WAYSIDES.md)), at most once every three real minutes. Friendly and hostile sightings create actual NPCs with inventory and ordinary interaction rules. NPCs do not follow the player back onto the route.

`journey resume` (also `resume`) returns to the route with only the remaining duration and unpaid needs budget. Resting or eating at the stop remains useful. The Resume Journey quick action appears at stops. A fight blocks a normal resumption; `flee` makes an escape roll before rejoining the route. The original route and destination are checked again at arrival.

The stop and its occupants persist through disconnects and object restarts. Other travellers on the same route can discover it, including those heading in the opposite direction. Discoveries match the route endpoints and nearby progress (within 20% of the route), with a stable 75% chance per journey when a matching scene exists. Both automatic sightings and spontaneous stops can find an existing scene; a new sighting that already promised a particular feature keeps that feature. A journey remembers visited scenes rather than repeatedly offering the same stop.

Visitors share actual NPCs, dropped belongings, remaining loot and search state. Cleared enemies and collected supplies do not respawn when someone rediscovers the scene. Sightings describe the current occupants and loose items when visibility allows, rather than repeating the original encounter. Each travelling group retains its own destination, remaining time and unpaid needs; resuming one journey leaves unrelated visitors in place.

Offline occupants prevent cleanup. Once the last player leaves, the scene stays discoverable for 30 real minutes. Returning players keep it alive and restart that empty period when they leave. A short reservation protects arrivals already in progress. Expired empty scenes retire their entities and stop their alarms; a small closed definition prevents stale transfers from recreating them. Stops never enter the permanent world catalog, visited-location list, territory overlays or map.

Live stops have a separate location registry for discovery, login and radio routing. Coordinates interpolate along the journey; areas without coordinates use route-distance estimates. Radio reception and scanning still use real transmissions and ordinary range losses. This registry does not expose a map destination, and it is removed when the stop closes.

Implementation: `journeys.ts` owns narration, scene generation and stop/resume state; `trips.ts` owns clocks and progressive needs. Internal transfer metadata lets AreaDO load temporary definitions and restore a route without running an ordinary arrival at the departure area. Failed transfers restore the traveller instead of losing the saved route.

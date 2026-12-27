# Travel and journey stops

An overland road, regional `travel`, or friend `visit` can exceed available energy. Recovery adds real waiting time: two seconds per missing energy, at least 30 extra seconds and at most ten extra minutes before load adjustments. The usual travel bar shows the total wait. Players who need recovery budget their arrival around eight energy; food, water, fares, fuel and transport requirements still matter.

Hunger, thirst and energy change progressively, including while idle or disconnected. Eating, drinking and radio use do not interrupt travel; longer journeys also allow small handcrafts and simple cooking using carried supplies. Durable alarms finish journeys after a server restart. The arrival rechecks the route, requirements and a visited friend's location. Costs already paid are never charged again.

## On the route

Departure-area NPC chatter, local broadcasts and automatic replies do not reach travellers. They cannot overhear local rumors or be targeted by NPCs left behind. `look` describes the journey rather than listing the departure room. Companions still share the trip, and direct messages and radio traffic remain available.

Every 28–41 real seconds, an online traveller may receive one short route detail, drawn from the regional weather, ground conditions and known terrain. Prose variation does not use combat or loot randomness. Missed ticks never produce a backlog of narration.

On routes of at least 45 seconds, one procedural opportunity may appear: a roofless maintenance hut, a sheltered rocky hollow, a resting traveller, a watched bend, or an ambush. The selection and opportunity time persist with the trip. Optional sightings last up to 20 seconds; `journey stop` investigates and `journey pass` leaves them behind. Ignoring them continues travel. An ambush moves the player into a real scene with an armed NPC; it is never triggered for an offline player or retroactively after arrival.

## Stopping and resuming

`stop` on a longer land route pauses in an isolated temporary area. Ordinary short steps still cancel without creating a stop. A boat crossing must reach its landing. A following party stops together; the leader controls the stop. Shared vehicles require everyone aboard to be travelling together.

Stops support the ordinary inventory, search, rest, cooking, conversation and combat commands. Building and natural-feature discoveries have small search tables; an ordinary rest stop does not generate supplies. Friendly and hostile sightings create actual NPCs with inventory and ordinary interaction rules. NPCs do not follow the player back onto the route.

`journey resume` (also `resume`) returns to the route with only the remaining duration and unpaid needs budget. Resting or eating at the stop remains useful. The Resume Journey quick action appears at stops. A fight blocks a normal resumption; `flee` makes an escape roll before rejoining the route. The original route and destination are checked again at arrival.

The stop and its occupants persist through disconnects and object restarts. Offline occupants prevent cleanup. Once the last player leaves, its entities and loot are retired and alarms stop; a small closed definition prevents a stale transfer from recreating the same scene. Stops never enter the permanent world catalog, visited-location list, territory overlays or map. They are currently private to the travelling group, rather than pooled for strangers to rediscover.

Occupied stops have a separate location registry for login and radio routing. Coordinates interpolate along the journey; areas without coordinates use route-distance estimates. Radio reception and scanning still use real transmissions and ordinary range losses. This registry does not expose a map destination, and it is removed when the stop closes.

Implementation: `journeys.ts` owns narration, scene generation and stop/resume state; `trips.ts` owns clocks and progressive needs. Internal transfer metadata lets AreaDO load temporary definitions and restore a route without running an ordinary arrival at the departure area. Failed transfers restore the traveller instead of losing the saved route.

# Faction presence and witnessed intelligence

Factions have regional bases and outposts registered in `src/world/factions/presence.ts`. The force holding a position consists of actual awake, unbound NPCs. Garrisons and raiding groups can hold ground; scouts and patrols passing through do not claim it. Opposing forces can contest a position, and surviving battle winners remain temporarily as a garrison.

The world clock visits faction posts and sends small scouting, patrol, raid or reinforcement groups. These NPCs move through ordinary exits, carry their equipment and memories, and use existing combat. Deployments share a six-game-hour faction reserve cooldown and expire after eight game hours. Active deployments keep area clocks running when players leave. Orders are saved before delivery, and retries reuse the deployment ID. Locked, guarded and special travel routes are excluded.

Clearing a holding force creates a six-game-hour power vacuum. Ordinary armed respawns wait during that interval. A captured faction post cannot restore its old defenders through routine respawns; forces must reclaim it. Nearby factions can reinforce a vacated position or raid an opposing position. There are no hard territorial movement barriers.

## Reports and conversations

Only an actual visible encounter creates a report. Every report retains its room, forces, original observer, observation time and position revision. NPCs retain reports when transferred to another room and can share them with other people there. Retelling increments a hop count and changes the immediate source, without changing the observation time. Reports stop spreading after three retellings, and NPC conversations select reports the listener does not already know. Ambient sharing uses the existing idle taper and duplicate suppression.

Authored and general NPC conversations offer a report question when the NPC has new information. `ask <person> about patrols` also works. With no report, they say they haven't seen anybody (asked about danger, they fall back on what they know of the area). No language model or dialogue-text inference creates these reports.

How a report is said is in `src/engine/sightings.ts`, and nobody recites one. Somebody who was there says what they saw, with numbers. Somebody told by the witness names them and rounds the numbers. After that it's "I heard" or "people are saying", and `How do you know?` gets the chain. Times are "this morning" or "last night", and anything past `staleHours` is told in the past tense. A faction's own people are "ours", and what the speaker makes of it depends on their side and voice. When the listener had an older report, both sides of the conversation say what's changed. Overheard news gets an answer, and radio calls are short. To add wording, add templates to the tables there; every line has to be true of any report it can be used for. The map and faction briefings use `positionText`, which keeps exact numbers.

Reports received from NPCs reveal the named location on the player's map. The player sees only their own reports, never the server's current positions. Returning patrols and scouts bring their observations into faction briefings; reports passed to a defender at a held faction post also enter that faction's records.

## Telling people what you've seen

In any conversation with somebody who isn't hostile, a player can pass on what they know and the listener doesn't (`src/engine/tip-offs.ts`): their own sightings, reports they've heard, and dangerous animals they've come across. One thing to tell is offered as it is ("I saw three raiders at Union Station."); several open a short list. It can be typed too, but only matches real reports. People without a faction are offered things from the same region and the last 24 game hours; faction members, from anywhere in the last 72. Nobody is offered news of their own people at home. Now and then somebody asks whether you saw anyone on the way.

The listener gets the same dated report, so it spreads and ages like any other. It carries the player's name as `tip`. Told at a faction's held post, it enters their briefings at once; told elsewhere, it gets there when somebody carries it. A faction checks the newest tipped place within its reach before its ordinary patrol routes, and prefers it when choosing which enemy position to raid (`tippedPlace`).

A fresh firsthand report about a faction's enemies is worth 2 standing with that faction, at most 6 per game day. If one of the people it's about is in the room and awake, it costs 2 with them. `TIPS` holds the numbers. Dangerous animals are remembered in `attrs.animalsSeen`; whoever's been warned passes it on when asked about danger.

## Player controls

- `scout`: record the visible force here, including an empty position. Requires light and being out of combat.
- `faction enlist <name>`: enlist at a held faction post with standing 20. `faction rank` and `faction resign` manage service.
- `intel report`: at a held post, submit recent firsthand sightings.
- `intel`: standing 50 unlocks faction reports at a held post. Receiving a briefing adds those dated reports to the map.
- `strategy scout|patrol|reinforce|raid <known location>`: standing 70 permits deployment requests within three ordinary road moves. Officer requests use the target report the player knows, which may be out of date.

Map rings and place details distinguish friendly, hostile, neutral and cleared reports. Passing forces and stale reports use dashed rings. Details include the room, source, witness and age; after twelve game hours the report is marked as needing another check. Clearing one room does not erase a report about another room in the same map place. No territory borders are drawn.

## Persistence and limits

Area metadata stores the current position and recently accepted deployment IDs. Entity attributes store reports and deployment itineraries, so normal save/load and transfer preserve them. World flags store authoritative positions, faction reports, reserve cooldowns and pending orders. Reports are bounded to 12 per NPC and 120 per player or faction. Newer observations supersede old rumors; receiving an old story does not make it fresh.

The simulation is deliberately local: posts, nearby routes, active deployments and existing authored battles drive changes. It is not an omniscient strategic map for players, and groups do not conquer an entire region from a single encounter.

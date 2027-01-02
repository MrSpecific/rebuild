# Rebuild: design

Status: describes the playable prototype in this repo (December 2026). Prices
were checked on 2026-12-19 (sources at the end). Sections say what the prototype
does now and what is planned next.

## 1. Goals, setting and tone

**Setting.** Post-apocalyptic, near future: a few years after "the Collapse".
Survivors live in walled camps and barge villages among ruins, raiders hold the
overpasses, and wildlife is moving back into the towns.

**Tone.** Generous. The focus is exploring and adventuring together, in the
spirit of an old-school fantasy game, not hardcore survival. Needs rise slowly
and pause while you are offline; NPCs knock players down instead of killing
them; friends can revive you; PvP is opt-in.

**Goals**

- A text game that mixes a MUX/MUD with a tabletop RPG, played from a terminal in the browser, and later over SSH.
- Near real-time play: actions are announced to everyone in the same area.
- A world of **areas**, each with persistent memory: items, NPCs, corpses and history stay where they were left.
- A robust, deterministic rules engine that is a complete game on its own. An LLM **game master** (GM) is a later layer for free-form actions, behind a clean interface, and never writes state directly.
- Mechanics that encourage collaboration (section 8), with PvP available for those who want it.
- Stories at two scales: local quests and world-wide plots that evolve over time (section 9).
- Real-world data where it adds flavour: real weather and real places, with offline fallbacks (section 11).
- Every mechanic easy to tune (section 6).
- Running cost ideally under $10-20 a month for the whole project.

**Non-goals (for now)**

- Large scale. Design for tens of concurrent players, not thousands.
- Graphics, a map renderer or a mobile app. Text only.
- An LLM in the loop for routine actions, or LLM-written content that nobody reviews.
- Strong anti-cheat. Trusted, small community first.

## 2. Architecture

```
 browser (public/index.html)                 SSH client (later)
   | POST /api/login, /api/region               |  ssh
   | GET  /api/regions                          v
   | WebSocket /ws?token=...            +------------------------+
   v                                    | SSH bridge (small VPS) |
 +------------------------------+<--WS--| section 14, option (a) |
 | Worker  src/worker/index.ts  |       +------------------------+
 | - static assets (/public)    |
 | - /api/* -> WorldDO          |
 | - /ws: token -> area, then   |
 |   forwards to that AreaDO    |
 +------+-----------------------+
        | RPC                          | idFromName(areaId)
        v                              v
 +------------------------+     +--------------------------+  +----------------------+
 | WorldDO "world" (one)  |<--->| AreaDO "camp_square"     |  | AreaDO "pump_yard"   | ... one per area
 | accounts, sessions,    | RPC | entities, event log,     |<>| (same schema)        |
 | locations, mail,       |     | hibernating WebSockets,  |  |                      |
 | plots, flags           |     | alarm only while players |  +----------------------+
 | alarm every 15 min     |     | are present              |
 +------------------------+     +-----------+--------------+
                                            | src/engine (pure TS): handle/tick/arrive
                                            | GameMaster interface (NullGameMaster today)
                                            v
                             Open-Meteo (optional, cached)   LLM API (later)
```

Two Durable Object classes, both SQLite-backed (`exports` in `cloudflare.config.ts`):

- **AreaDO**, one per area (`idFromName(areaId)`). It owns everything physically in the area, including the player entities standing there and everything they carry. A DO is single-threaded, so two players cannot pick up the same item, and broadcasting is a loop over `ctx.getWebSockets()`.
- **WorldDO**, a single instance (`idFromName("world")`), for what spans areas: accounts, sessions, where each player is, mail, world plots and world flags. One object is plenty at this scale; it can be split later (accounts, mail, plots) without touching areas.

The game logic lives in `src/engine/`, plain TypeScript with no Cloudflare
imports. The DOs only load state, call the engine, deliver its output and save.
This keeps a move to a single VPS process (Node + SQLite) possible, and lets
the tests run the whole game in memory.

### 2.1 Login and connection flow

1. The browser loads `public/index.html` from static assets.
2. `POST /api/login {name, password, mode}` goes to `WorldDO.login`. `mode` is `new` or `existing`; without it, a new name creates an account (PBKDF2-SHA256, 100,000 iterations, random salt). It returns a session token and `needsRegion`, or an `error` with the `field` it's about. New players also get a short list of places to start.
3. A new player reads the intro (`public/intro.txt`, plain text) and picks one of four regions (`startingRegions()`: where players are now, then in the last week, then `FIRST_STARTS` in `src/world/world.ts`): `POST /api/region {token, region}` stores their location at that region's hub. `GET /api/regions` returns every region as `[{id, name, desc, online, recent}]`.
4. The client opens `/ws?token=...`. The Worker resolves the token with `WorldDO.session()` to `{name, display, area}` and forwards the upgrade to that area's DO with `X-Area`, `X-Player` and `X-Display` headers.
5. The AreaDO accepts the socket (Hibernation API, attachment `{name}`), closes any older socket for the same player (code 4001), creates the player with a starter kit if new, or logs them in, marks them online in the WorldDO, and mentions unread mail.
6. Client messages are JSON `{type: "cmd", line}` or plain text (handy for an SSH bridge), capped at 500 characters. The DO runs `engine.handle()`, which returns an `Outcome`: `messages`, `events`, `transfers` and `host` requests. The DO delivers messages, saves dirty entities and events in one `transactionSync`, performs transfers, runs host requests, sends each touched player a `status` message, and (re)schedules its alarm.

Server messages (`src/worker/shared.ts`): `{type:"out", text, n}`,
`{type:"status", hp, maxHp, hunger, thirst, energy, area, zone, level}`,
`{type:"moved"}`, `{type:"error", text}`. Close codes: 4000 moved, 4001
connected elsewhere, 4002 not in this area.

### 2.2 Moving between areas

1. The engine validates the exit (energy, tools, people needed) and returns a `Transfer` for the player and anyone following them.
2. The source DO extracts the entity with everything it carries (`AreaState.extract`) and calls `receive()` on the destination DO over RPC. The destination places the bundle, marks the player in transit, and announces the arrival. If the destination fails, the bundle is put back and the player is told to try again.
3. If the player's page connected with `?ahead`, `receive` hands back what they see on coming in, and the source sends it at once as `{type:"room", lines, status}`. The page shows it and holds anything they do next until it is connected there.
4. The source updates the WorldDO location, sends `{type:"moved"}` and closes the socket with code **4000**.
5. The client reconnects at once with the same token (and `?moved` if it was shown the room). The Worker looks up the new area and routes there; the destination shows the room unless the page has already seen it, then asks the WorldDO for their party, friends and letters in one call (`cameIn`).
6. If the client never reconnects (tab closed mid-move), the destination's alarm logs the player out after a 30 second grace period.

**Dropped connections.** The page sends `ping` when it has heard nothing for 25 s (the runtime answers `pong` without waking the object), so an idle connection isn't closed on it, and one that has silently died is replaced within seconds. It also checks on coming back to the tab or onto a network. A player who is cut off stays in the world for 30 s (`attrs.droppedAt`), so nobody is told of a short drop; one who logs out (code 1000) goes at once. Every line carries a rising number `n`. The page reconnects with `?back=<last n>` and gets the lines it missed instead of the room again. It says nothing for the first 5 s, holding commands meanwhile, then shows the banner. Every deploy still cuts everyone off once.

**Every command happens once.** The page keeps each command in an outbox until a status says it's been done (`did`), and
sends whatever is left there again on each new connection. The server keeps the page's id and the number of its last command on
the player (`attrs.lastCommand`), saved in the same write as what the command did, so a second copy is only answered, never
done, even after a move or a restart. Commands older than 10 s aren't sent again; the page names them instead. A direction
pressed in the last place isn't carried into the next. New messages that change something must be numbered commands.
A command with no word back for 2.5 s makes the page check the connection, so a dead one is replaced in about 6 s. One
player's messages are taken in order (`inbox`), and wait while the player is being handed to another area (`departing`).
A page's own newer connection closes the older with 4006; 4001 means another tab.

**Waiting moves.** A blow lined up during recovery stays lined up through a drink or a word. Another blow, going somewhere,
or the words in `CALLS_OFF` replace it.

**Writes are rationed.** The Free plan allows 100,000 rows a day, and past that no object starts. `save` writes what matters
at once and lets small changes (`whatMatters`: clocks, moods, who saw what) wait up to 30 s. Put a new field there only if
losing half a minute of it does no harm.

**One failure stays one failure.** Host requests are caught one by one, the alarm always sets the next, and questions to other
objects go through `steady` (`src/worker/steady.ts`), which asks again after a passing fault.

**Keeping it quick.** Nothing a player is waiting for should wait on another object. Commands run on a sign-in and name list a few seconds old, checked again behind them; the status goes out before other areas are told of a shot or an NPC walks off (`process`); a trip loads the next area before it's over (`warm`). Commands carry a number `n`, and a status gives back the last one done as `did`, so the page can tell its own answer from something else happening. The page puts lines in the order they happened: an answer that comes after other things goes below them.

**A status must stay cheap.** It's worked out after every command, and one that takes seconds stops the whole place,
including whoever is trying to connect to it. Lists work on `still(s)` and find names through an index (`Pool.exactly` in
`suggest.ts`), never by calling `find` for each thing. With more than `HEAVY_PACK` things on them, what there is to pick
from follows in its own `{type:"targets"}` message, at most every 0.4 s.

**Coming back.** An aim that stood when the connection went is good for its full hold again on return (`holdAim`), and the
page goes on showing it meanwhile. The page waits longer for each new try (6 s up to 24 s), says in the banner why it
can't get in, and passes that on as `?trouble=` once it's back: it's logged, and kept as a `connection` event in that place.

**Showing a press at once** (`public/instant.js`). An activity made of quick presses shouldn't wait for each answer.
The server stays the judge; the page draws what's already certain and swaps in the server's word when it comes.
- *Send what follows from a move, not only how things stand.* A fishing bite carries the table of what each move does
  and the fish's next turns (`FishingView.fight`); `StrikeView` carries how long a swing and an aim take.
- *Number it and forget it by `did`* (`Unanswered`). Moves not yet answered are played on top of the last status, so a late
  answer never moves things back. A wrong guess lasts until the answer.
- *Never show a guess about luck.* Whether a blow lands, or what's on the hook, waits for the server. Only the clock starts.
- *Pressing during the pause lines up one move; holding repeats* (`Rhythm`, `holdable`). Nothing goes by itself otherwise.
- *Don't grey a button while waiting*, and keep the panel's height the same from one stage to the next.
- The server accepts moves that arrive bunched together, but not more of them than the clock allows.
- If page and engine both work out a result, a test plays them side by side (`test/fishing-controls.test.js`).

- *Say which part is uncertain and hold only that.* A thing whose outcome is the server's to say (drinking, wielding)
  marks its own row until the answer; the rest of the panel stays live.
- *Never redraw between a finger going down and its click* (`betweenPresses`): the button would go and the press with it.

Used by fishing, the fight bar, the loot picker (`LootSelection.view`), the pack (`public/pack-guess.js`: moves between
bags, and drops) and the shop (`cartTotals` in `public/trade-balance.js`). Each shop row carries `worth`, what its price is
made of (`pricing` in `economy.ts`), so totals follow the taps. Two grades of one thing sold together wait for the server.
Confirm waits for quantities still on their way, and doesn't go through if the price isn't the one that was on screen.
A trade with another player (`public/trade-guess.js`) puts your own offers, take-backs and nod on the table at once, on top
of whatever the other does meanwhile. The page accepts with `trade accept @<rev>`, `rev` being which of their offers was on
screen, so an offer changed while the nod was on its way is never agreed to.

**Getting there takes a moment** (`src/engine/trips.ts`, `trips` in `config.ts`). Typed by a player, a step out of
doors, a road, `travel` and `visit` don't happen at once: the rules are checked, the player sets off
(`attrs.trip`), and the bar over the command line fills as `readyWhy: "travelling"`. The area object holds the
timer (`watchTrip`) and calls `endOfTrip`, which checks the rules again and moves as above. Durable alarms preserve
travel through disconnects and object restarts. Hunger, thirst and energy are paid progressively; stopping keeps
the costs already paid. Looking, eating, drinking, radio use and checking your pack don't break step. On a longer
land route, `stop` enters a temporary roadside scene and `journey resume` restores only the remaining time and needs.
Travellers on the same route can discover the same saved scene, sharing its NPCs and remaining supplies while keeping
their own journeys. Empty scenes remain discoverable for 30 real minutes; occupied scenes survive disconnects.
`turn back` starts a return leg whose duration and needs budget match the distance already covered,
including prior stops. The leader redirects followers/passengers; a ferry must reach its landing. A return
finishes at the original area without executing the outward movement, and survives disconnect/restart.
`Trip.leg` stores segment positions on the original route, while `returnFrom` preserves return progress across pauses.
Status packets include `TravelView`: route endpoints, leg position, remaining time and permission to turn back.
The map interpolates a live marker and shows progress/ETA without marking destinations visited; paused trips freeze.
Geographic endpoints share the selected sheet's projection, never coordinates from different schematic sheets.
Short steps still cancel in place. See [LONG-TRAVEL.md](LONG-TRAVEL.md) for encounters, narration and cleanup.
Followers and passengers see the same bar. Rooms indoors, the doors
into them, fleeing and walking out of a fight are still at once, and so is anything that runs commands
without `ctx.trips` (tests, NPCs, the game master).

Fast travel and fleeing use the same path. Offline players stay as entities in
the area where they logged out; they are hidden from others and their needs are
frozen.

## 3. Cloudflare Durable Objects versus a VPS

| | Workers + Durable Objects | One small VPS (Node or Go process + SQLite/Postgres) |
|---|---|---|
| Cost at low scale | $5/mo Workers Paid covers it; the Free plan also allows SQLite DOs | about $4-7/mo for the box |
| Idle cost | none: hibernating sockets accrue no duration, empty areas have no alarms | the box runs 24/7 either way |
| Ops | no servers, TLS, patching or backups to run; DO SQLite is durable | you run updates, TLS, backups, process supervision |
| Real-time fan-out | built in per area | built in, all in one process (simplest) |
| Raw TCP / SSH | not possible on Workers; needs a bridge | native |
| Cross-area queries | needs a global index (the WorldDO) | trivial: one database |
| Global ticks | WorldDO alarm plus per-area alarms | a `setInterval` in one process |
| Local development | `cf dev` emulates DOs well | simplest possible |
| Lock-in | DO APIs are Cloudflare-specific | portable |

**Honest take.** A single VPS process is the simplest mental model for a MUD,
and does SSH natively. Durable Objects win on idle cost, on ops and on the fit
between "area" and "object". The costs are sharding (anything global goes
through the WorldDO) and a bridge for SSH. Because the engine does not import
Cloudflare APIs, moving to a VPS later means rewriting only `src/worker/`.

## 4. Data model

### 4.1 Entities with optional typed components

Everything in an area (player, NPC, animal, item, corpse, locker) is an
`Entity` (`src/engine/types.ts`) with a few core fields (`id`, `kind`
`player|npc|item`, `name`, `keywords`, `desc`, `loc`, `updatedAt`, `template`)
and optional components: `stats`, `needs`, `conditions`, `item`, `weapon`,
`armor`, `food`, `container`, `equipment`, `npc` (brain), `player`, `decay`,
`fixed`, and a free-form `attrs` bag for new features and the GM. New
mechanics add an optional component rather than a table or migration.

`loc` is either `{area}` (lying in the area) or `{in: entityId}` (carried, or
inside a container or corpse). Items, NPCs and fixtures are created from
templates in `src/engine/content.ts`, which is pure data and could move to JSON
or a builder tool later.

### 4.2 Per-area SQLite (AreaDO)

```sql
CREATE TABLE entities (id TEXT PRIMARY KEY, data TEXT NOT NULL);   -- whole Entity as JSON
CREATE TABLE events (seq INTEGER PRIMARY KEY AUTOINCREMENT,
  at INTEGER, type TEXT, actor TEXT, target TEXT, text TEXT, data TEXT); -- last 500 kept
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT);
  -- 'area': this DO's area id; 'state': spawn clocks, wildlife populations, init flag
```

The area's static definition (name, description, exits, spawners, fixtures,
tags, zone, coordinates) comes from `src/world/world.ts`, not SQLite, so editing
the world is a code change reviewed in git. Only what changes at runtime is
stored. The whole area is loaded into memory on first use; at our scale an area
holds tens of entities.

### 4.3 WorldDO SQLite

```sql
CREATE TABLE accounts (name TEXT PRIMARY KEY, display TEXT, salt TEXT, hash TEXT, created INTEGER);
CREATE TABLE sessions (token TEXT PRIMARY KEY, name TEXT, created INTEGER);
CREATE TABLE locations (name TEXT PRIMARY KEY, area TEXT, zone TEXT, online INTEGER, updated INTEGER);
CREATE TABLE mail (id INTEGER PRIMARY KEY AUTOINCREMENT, recipient TEXT, sender TEXT,
  subject TEXT, body TEXT, at INTEGER, read INTEGER DEFAULT 0);
CREATE TABLE plots (id TEXT PRIMARY KEY, state TEXT);   -- PlotState JSON per world plot
CREATE TABLE flags (key TEXT PRIMARY KEY, value TEXT);  -- world flags, e.g. "spawn:raider" = 1.5
```

`locations` is an index, not the owner: the player entity itself lives in the
AreaDO. It answers "which DO is this player in", `who`, `tell`, mail delivery,
region online counts and world broadcasts.

**Ownership rule.** An entity lives in exactly one area. Moving it to another
area is a transfer (2.2) that removes it from the source and adds it to the
destination. Group membership is a field on each player (`player.group`); a
claimed locker stores the group name in `container.group`.

## 5. Events and time

### 5.1 Every change is an event

Handlers mutate the in-memory `AreaState` and return an `Outcome` with
messages and `GameEvent`s (`enter`, `leave`, `say`, `take`, `attack`,
`knockout`, `death`, `bind`, `starve`, `decay`, `craft`, `group`, `gm` and
more). The AreaDO appends events to its log in the same transaction as the
entity changes. The log gives:

- **Area memory** for the GM context bundle (the last 20 events today; summaries of older events later).
- **Quest progress**: `engine.postprocess` feeds each event to every online player's quests.
- **World plots**: events that some plot listens to are forwarded to the WorldDO (`plotsCareAbout`).
- **Audit**: who did what, for griefing reports and debugging.

### 5.2 Game time

Game time is real time multiplied by `config.time.scale` (4 by default, so a
game day is 6 real hours). Rates in the config are per game hour. Real-time
cooldowns (fast travel, attack spam) use real milliseconds so they cannot be
skipped.

### 5.3 Lazy, time-based simulation

Nothing ticks while an area is empty. State stores timestamps and rates, and
`advance(state, now)` (`src/engine/sim.ts`) works out in closed form everything
that would have happened since each entity's `updatedAt`: needs, regeneration,
energy, starvation and the time of death, waking up, decay stages, livestock
production, wildlife regrowth and respawns. It runs on every command, arrival
and tick.

The AreaDO sets an alarm every `tickMs` (6 s) **only while players are
present**, for NPC turns (aggressive raiders and dogs attack, defenders fight
back). When the last player leaves, the alarm is deleted and the area costs
nothing until someone returns, at which point `advance` catches it up.

**Worked example (a passing test in `test/engine.test.ts`).**

1. Ana subdues a raider at the overpass (`subdue raider`): at 0 HP it is knocked out for 120 game minutes instead of killed.
2. `tie raider` uses their rope: the raider is `bound`. They log out.
3. Free NPCs forage for themselves, but a bound one cannot: its hunger rises at half a player's rate. Two game days later it is awake, still tied up, and hungry.
4. Once hunger reaches 100 it loses 2 HP per game hour. `advance` computes the exact time of death, turns it into a corpse holding its pipe and jacket, and emits a `starve` event. Here that happens within a week.
5. The corpse rots: fresh (24 game hours), rotting (72), bones (168). Then the bones crumble and the gear is left on the ground for the next scavenger.

All of that resolves in one `advance` call when someone next enters the area,
however long it has been empty.

## 6. Tunable mechanics

Every number lives in `src/engine/config.ts` (`DEFAULT_CONFIG`) with generous
defaults. A host overrides any of them with `withConfig()`; the Worker reads the
`CONFIG_JSON` var, a partial config merged section by section, e.g.
`{"time":{"scale":8},"needs":{"hungerPerHour":2}}`. Key defaults:

| Setting | Default | Meaning |
|---|---|---|
| `time.scale` | 4 | game time runs 4x real time (game day = 6 real hours) |
| `time.tickMs` | 6000 | real ms between NPC turns in an occupied area |
| `needs.hungerPerHour` / `thirstPerHour` | 100/72, 100/48 | full to starving in 3 game days, parched in 2 |
| `needs.playerStarveDamagePerHour` | 0 | players never starve to death |
| `needs.pauseWhileOffline` | true | while logged out, only the gentle `idle` rules apply |
| `idle.afterMinutes` / `energyPerHour` / `healPerHour` | 8 / 30 / 5 | idle after 8 game minutes (2 real) without a command, or logged out: energy returns, and HP a little faster than on your feet |
| `idle.needsMult` / `needsCap` | 0.4 / 60 | hunger and thirst rise at 40% speed while idle or away, and stop at 60 (below the warning at 70) |
| `energy.perMove` (+`outdoorExtra`) | 2 (+1) | energy per step |
| `energy.restPerHour` / `sleepPerHour` | 55 / 80 | recovery; x1.5 indoors or in a safe area, and more with fitness and good food (docs/FITNESS.md) |
| `energy.minToMove` | 5 | ordinary steps require rest below this; hunger/thirst never block movement |
| `needs.slowAfterMinutes` / `restrictAfterMinutes` | 30 / 90 | continuous game minutes hungry/thirsty before slowed movement / restricted strenuous work |
| `needs.criticalAt` | 90 | halves those grace periods at critical hunger/thirst |
| `needs.remindEveryMinutes` / `noticeGapMinutes` | 20 / 5 | repeat cadence / minimum gap for escalating notices, in game minutes |
| `explore.searchCooldownMinutes` | 120 | per player per area, game minutes |
| `health.regenPerHour` | 3 | HP per game hour for a player on their feet (+9 resting, +15 asleep, +3 with wounds dressed); NPCs use `npcRegenPerHour`, 6 |
| `knockout.playerMinutes` / `npcMinutes` | 10 / 120 | game minutes down |
| `knockout.reviveFraction` | 0.5 | HP restored when a friend revives you |
| `knockout.rescue` | 1 / 6 min, 0.3 HP | how long a player lies there alone (or with party members online), and what they wake with |
| `knockout.npcsSpareDowned` | true | NPCs never attack downed players |
| `combat.attackCooldownMs` | 1500 | real ms between a player's attacks |
| `combat.npcAttackCooldownMs` | 5000 | real ms between an NPC's attacks (ticks and counterattacks); an NPC warns before its first blow |
| `combat.npcAggroRoll` | 12 | d20 at or above this for an aggressive NPC to pick a fight on a tick |
| `combat.assistBonus` / `assistCap` | +2 / +6 | teamwork bonus per ally on the same target |
| `xp.groupBonusPerMember` | 0.1 | +10% kill XP per other group member credited |
| `trips.stepMs` / `leastMs` | 800 / 300 | real ms for a step out of doors on foot, shorter by bike or ride but never under the least |
| `trips.roadMs` + `roadHourMs` x sqrt(hours), up to `mostMs` | 1500 + 1500, 8000 | real ms for a road between places |
| `trips.crossingMs` / `journeyMs` | 2000 / 6000 | real ms for a ferry, and for `travel` or `visit` on foot |
| `trips.sneak` / `rush` | 1.5 / 0.6 | sneaking takes longer, rushing less |
| `travel.cooldownMinutes` | 30 | real minutes between fast travels |
| `energy.travelCost` / `travelHunger` | 30 / 15 | fast travel cost in energy, and hunger and thirst |
| `wildlife.growthPerDay` / `migrationPerDay` | 0.35 / 0.25 | logistic regrowth rate, animals wandering in per game day |
| `trade.markup` / `buyback` | 1.5 / 0.5 | trader sell and buy multipliers |
| `decay.corpseFresh/Rotting/BonesHours` | 24 / 72 / 168 | corpse stages |

## 7. Core mechanics

### 7.1 Vitals: health, hunger, thirst, energy

- **Health** regenerates while not starving, faster asleep. Level-ups raise max HP and heal 25% of it (`health.levelUpHeal`). Each level is 50 XP further than the last: 100, 150, 200 and on (`xpForLevel`). Players from before that kept their level once, by `keepLevel`.
- **Hunger and thirst** rise per game hour (faster outdoors in cold or heat). At 70 you get a warning and a small combat penalty. Staying above that level for 30 game minutes makes new travel take 25% longer and attack recovery 15% longer. At 90 minutes those penalties reach a capped 75% and 35%; rushing, starting a new work shift, and heavy crafting must wait. At a need level of 90+, both grace periods halve. The worse need determines the penalty; hunger and thirst do not multiply each other. Load penalties still apply separately.
- **Energy** drains slowly while awake, and each step costs energy (more outdoors). Below 25 you are warned and fight worse. Tiredness also gets paced reminders, with rest as its recovery action.
- **Recovery remains possible.** Hunger and thirst never prohibit walking, long travel or escape. Search, forage, fishing, hunting/defense, trading, cooking, basic handcrafts, food/water recipes and building a campfire, rain barrel or snare remain available. Existing work shifts can finish and pay out. The extra strain eases as the corresponding need improves; getting below 70 clears its exposure timer immediately. Energy under 5 still requires `rest` or `sleep` before ordinary steps, and long journeys can add recovery stops. Resting and sleeping restore energy, better under a roof or in a safe area; moving or fighting ends it.
- **Reminders** arrive at most once per 20 game minutes (five real minutes at default time scale), or at a new severity after at least five game minutes. Hunger, thirst and fatigue share one message budget. Notices vary, offer clickable carried food/water when available, and never catch up as a burst after a missed tick. The status panel explains active strain and restrictions.
- **Search and forage.** `search` (also `forage`, `scavenge`, `explore`) rolls against easy/medium/hard finds (DC 6/13/18), with bonuses for wits, survival, companions, familiarity and equipment. `find water` works in suitable outdoor woodland, wild and wetland areas even without a water tag, with a +2 terrain bonus. Default easy finds there also include untreated water; authored resource lists and loot tiers retain their overrides. Arid, alpine, coastal and explicitly dry terrain do not gain automatic water sources. Gathered woodland water needs boiling or purification. Water's shared search pool holds eight opportunities and recovers one per game hour (other resource pools retain five and half an opportunity per hour). Search menus, autocomplete and NPC directions reflect this availability.
- **Offline.** Ordinary needs use gentle idle recovery; paid travel needs continue on their existing schedule. Strain timers and warnings pause while logged out, survive saves/transfers, and resume without adding offline time. Sleeping suppresses reminders. Trips already underway keep their arrival deadline even if needs worsen; slower pacing applies when setting off again.

Planned: spoilage of raw food, sickness, temperature and clothing, campfires.

### 7.2 Combat and death

Tabletop style (`src/engine/combat.ts`): d20 + strength (melee) or agility
(ranged) modifier + weapon accuracy + assist bonus, against 10 + agility
modifier minus armour bulk. Damage is a dice expression minus armour soak; a
natural 20 is a critical. Ranged weapons use ammo and suffer in storms.
Helpless (unconscious or bound) targets are hit automatically.

The [firearm catalog](FIREARMS.md) adds named real-world pistols, revolvers,
shotguns, and rifles with matching ammunition, search/loot availability, and
trader stock. Inspection shows ammo requirements and carried rounds. All combat
numbers are game balance values; gun bashes use blunt melee damage.

- **NPCs never kill players.** At 0 HP a player is **downed** for 10 game minutes, NPCs leave them alone, and a friend can `revive` them at half HP.
- **NPCs die**, or now and then are only knocked out (7.2b), and leave a corpse holding their belongings. `subdue` knocks them out instead, so they can be tied up, questioned (later, by the GM) or let go.
  Unconscious or bound NPCs can also be searched through `search <NPC>`, `loot <NPC>`, inspection links,
  and search suggestions. The loot picker lists actual carried and equipped instances without spawning
  extra pocket loot or taking anything automatically. `steal from <NPC>` previews those choices;
  naming an item or `all` explicitly takes it. Successful pickups clear the victim's equipment slots,
  preserve nested contents and stack identity, and mark stolen goods. Recovering the player's own
  stolen equipment is not theft. Witnesses can react, but an unconscious victim does not acquire
  knowledge of an unseen thief. Every pickup rechecks location and incapacitation; waking up,
  moving away or losing the item to another player invalidates it. This does not expose player inventories.
- **How it reads** (fight-lines.ts): combat.ts rolls, then asks for the words. Each line is written once with
  slots and told three ways (whoever struck, whoever was struck, the room). Pools go by the manner of the blow and by
  how much of the target's health it took; misses go by how near they were. A player's last 14 lines aren't repeated
  while there's another to use. Picking words never touches the dice. Lines end in an empty `beat` tag (markup.ts)
  that tells the page whose blow it was. A new animal attack verb needs a manner in `mannerOf`, or it reads as itself.
- **How it's going** (battle-signs.ts, from squads.ts): the player is told once when a fight turns dire (with a clear way out,
  if others are blocked) and once when they turn it round. The page draws the swing as the line over the fight controls,
  each enemy's danger as five bars with what they're about to do beneath, a mark on ways out somebody's standing in, and Run when it's dire.
- **PvP is opt-in.** Both players must have `pvp on`; groupmates cannot fight each other; safe areas protect players and human NPCs. Animals can be hunted there, including aimed, thrown, and cross-area shots, and can retaliate against their attackers. Safe-ground hunting does not spawn extra wildlife or provoke attacks on bystanders. Attacking a player flags you hostile for 30 game minutes, during which you cannot turn PvP off. In the prototype a player beaten in PvP is downed like any other, never killed.
- `flee` runs through a random exit nobody is blocking on d20 + agility vs 8.

**Attack styles and damage types.** The verb picks the style: `stab` (pierce),
`slash`/`cut` (slash), `bash`/`club`/`smash` (blunt), `shoot` (ballistic),
`throw <item> at <target>`, and `punch`/`kick` (unarmed, even with a weapon in
hand). A weapon lists the styles it supports (knife: stab, slash; crowbar: bash,
stab); asking for one it can't do falls back to its first style with a note.
Each style has numbers in `config.combat.styles`: accuracy, armour penetration,
bleed chance and stun chance. Defaults: stabs and shots punch through armour,
slashes bleed and hit unarmoured targets harder, blunt hits stun and a critical
blunt hit knocks someone down (double stun).

- **Bleeding** loses a little HP per game minute for `bleedMinutes`, never below 1 HP. A bandage stops it.
- **Stun** stops a fighter attacking for `stunSeconds` (real seconds). NPCs skip their turn; players see "still reeling" and a red bar over the input.
- **Armour** has a kind (soft or hard) and per-type resistances on top of soak. The riot vest resists bullets and points but takes blunt force worse; the leather jacket turns slashes.
- **Defence**: a miss against melee reads as a dodge; a defender holding a melee weapon may **parry** (no damage); hard armour may **block** (extra soak).
- **Stances**: `stance defensive|normal|aggressive` trades attack for defence and parry chance.
- **Cooldown**: after a swing the status message carries `readyInMs`, and the web client draws a draining bar and countdown over the prompt.

#### Tactics: range, cover, guns, bows, two weapons (src/engine/tactics.ts)
- **Range** is per pair of combatants: close, near or far (in each entity's `attrs.ranges`, forgotten after
  `combat.rangeStaleMinutes`). Fights start close. An opening shot at someone who isn't already on you starts near.
  Melee only lands at close range; swinging at someone further off spends the turn closing in (NPCs "charge").
  `advance` closes in; `retreat` / `back off` opens one band from everyone you're fighting, with an agility contest
  against anyone close. Each weapon has accuracy per band (`weapon.rangeMods`), defaulting by ammo: pistols
  0/0/-3, shotguns +1/0/-4, rifles -2/+1/+1, bows -3/0/+1, slings -1/0/-2, thrown 0/-1/-4.
- **Cover**: `cover [behind X]` / `take cover` uses scenery the area describes (cars, walls, counters, crates and so on),
  placed structures and heavy fixed things, or a doorframe indoors. +`combat.coverDefense` (4; 3 indoors) against
  ranged attacks that aren't from close range. Charging or moving leaves it. NPCs with ranged weapons take cover
  when shot at from range.
- **Guns** have a magazine (`weapon.magazine`; by default from the weapon's name or ammo: pistols 8, revolvers 6,
  shotguns and rifles 5). Magazines are counted, not filled: rounds stay in the pack (9mm is money too) and the gun
  tracks shots since its last reload (`attrs.spent`). When it runs dry, the next attack reloads instead of firing
  (that's the turn); `reload` does it on purpose. Gunshots (`weapon.loud`) send animals running, wake sleepers and
  draw aggressive NPCs. Works with the firearm catalog in firearms.ts.
- **Bows** (`draw`) add the archer's strength bonus to damage; arrows (`recover`, 60%) often land on the ground to
  be picked up again. Bows and arrows can be made through freeform crafting (stave + cord; stave + point).
- **Two weapons**: `wield X in off hand` / `dual wield X` (light: weight up to `combat.offhandMaxWeight`, and
  neither weapon two-handed). Every attack adds an off-hand strike at -`combat.offhandPenalty` (one less with melee
  skill), with no strength bonus; a dual-wielder can't parry. Two-handed: bows, slings, shotguns, rifles, and
  anything weighing 3 or more, unless the weapon says otherwise.
- **Switching**: changing weapons in a fight delays your next move (switching.ts, tuned in `combat.switching`):
  time to put the old one away plus time to ready the new one, by how each handles (light, one-handed, heavy,
  sidearm, long gun, bow). Each point of power in the skill for that weapon (`skillEdge`) takes 4% off: 40% at level 30, 68% at 100. A
  holster or sheath is quicker, a backpack slower. It follows what's left of the last swing. `switch` goes back to
  the previous weapon. The client's weapon menu is `weaponChoices`.
- **Who's who**: `targetMark` (targets.ts) gives everyone you could go for an icon (people by role, animals by the words
  in `ANIMAL_ICONS`), a stance and who they're going for. Hostile: they're after you, your party or your animals, or
  they can't stand you. Friendly: they like you, or they're going for whoever is after you. Unknown: a voice in the
  dark. The client frames the icon by stance (diamond, circle, square, broken line) so it never rests on colour alone.
- **Aiming** (aiming.ts, tuned in `combat.aim`): `aim at X` with a gun, bow, blade, fists or something to throw
  (`aim knife at deer`), or `aim north` into another place. It steadies over 1.5 to 2.6 real seconds, down to half that
  with skill. Striking early gets a share of the +4 to hit (+6 if they haven't noticed you). Once steady, damage is the
  better of two rolls, criticals come on 18 (16 on the unaware) and cover counts half. Being hurt, or doing anything
  that isn't looking or talking (`keepsAim`), loses it. A skittish animal that can see you may bolt. It lives in
  `attrs.aim`, spent by the next attack, and needs no timer.
- **Grappling** (grappling.ts, `combat.grapple`): `grapple X` takes hold: they can't leave and spend their turns
  struggling. Again squeezes, until they pass out; it takes longer the tougher they are and starts half done from
  behind. Someone held can be tied. `let go` releases; `struggle` gets you out of one.
- **Knocking out**: `subdue` uses the blunt side of what you hold, and a good blow can put them out at once: likelier
  when they're hurt, unaware or you've aimed, less for the tough (`combat.knockOut`).
- **Ways to attack** (ways.ts): `strikeView` sends the client what your weapon can do (stab, slash, club, shoot, throw,
  grapple, knock out), how your aim is coming and the rounds in the gun. The attack button does the one last picked
  for that weapon (attack-menu.js), and becomes Reload when the gun is empty. Keys: Alt+A aim, Alt+S ways, Alt+R reload.
- **Gunshots carry**: the first shot in a minute sends a `noise` host request to every neighbouring area
  (noise.ts). Players there hear which way it came from, prey and livestock bolt away from it, and aggressive
  people who roam may head toward it (35%).
- **Armed NPCs**: a template's `sidearm` (`{ chance, guns, rounds }`) gives some of them a gun from the list and a
  few rounds; their usual weapon stays in the pack. Out of rounds, they put the gun away and fight with that.
  Raiders 15%, highway bandits 25%, Rust enforcers 35%, mercenaries 50%, rogue sentries 60%, bridge militia 80%.
- **Fight panel**: while a fight is on (or you're behind cover) the Pack pane shows each opponent's range band,
  cover and rough health, and your weapon with rounds ready and condition (`fightView` in ui.ts). Buttons for
  cover, advance, back off, reload and breaking free lead the quick bar over the command line. Out of a fight, Reload
  waits behind the ways out while the gun isn't full.

#### Bystanders (src/engine/bystanders.ts)
Whoever sees a blow struck decides once what to do about it, and again if there's gunfire or somebody goes down. It runs
on the events of each command and tick, so it doesn't matter how the blow was struck. Hunting doesn't count, and nothing
happens in safe areas, where there's no fighting. All the numbers are in `BYSTANDERS`.
- **Whose side**: friendship (with faction standing and what they've heard), same faction or pack, faction ties, and who
  started it (`whoStarted`), weighed by moral code. A guard takes a stranger's side against a raider, and a raider's side
  is the other raider's.
- **Join in**: that, plus nerve (bravery, being a guard, wounds, fear, the odds) and some luck, has to reach `joinAt`. One
  person per blow, a turn's pause before their first swing, and at most three NPCs on one opponent (two, and slower to
  come, while a player is below level 4). Peaceful and passive people never do. Joined NPCs fight by the ordinary rules
  (`npcTurn`), and fighting back against someone who stepped in to stop you isn't self-defence.
- **Run or hide**: fright (timidity, gunfire, a death) over `scareAt`. People who roam leave by an ordinary way; traders and
  people who stay put get behind cover, won't trade or talk, and come out about 45 seconds after the last blow. One may
  shout for help, which is heard next door (`noise`, kind `cry`): raiders and brave, decent people may come and look.
- **Watch**: everyone else, with a remark now and then. A raider who's settled to watch doesn't pick a fight meanwhile.
- **Shouting for help** (any shout with "help" in it) makes the undecided think again, helped by wits and persuasion.
- People knock each other down rather than kill, except the ruthless, who still spare traders and anyone with a name.
  NPCs drop a quarrel with each other after 30 game minutes. Being outnumbered makes fighters likelier to run.
- **Between players**, two who've traded blows in the last `pvp.fightMinutes` count as fighting for both of them: the fight
  bar, a bare `attack`, weapon switching and fast travel.

#### Battles (src/engine/battles.ts, src/world/factions/battles.ts)
Coming into certain outdoor rooms, a player may find two factions fighting there. The fighters only go for each other
until somebody hits one, bystanders leave them to it, and it ends by itself. Players can stay out, take a side, or try to
talk both down. See [POWER.md](POWER.md).

#### Weapon upkeep (src/engine/upkeep.ts)
- Weapons last longer: a weapon's set `durability` counts three times over (`DURABILITY.weaponLife`), the default
  for weapons is 360 hits, and makeshift weapons 24.
- Besides damage (`attrs.worn`, fixed by `repair`), blades, guns and bows collect grime (`attrs.grime`), one per
  blow landed or shot fired. A blade 25+ is dull (-1 damage), 50+ very dull (-2). A gun past 30 is fouled and jams
  1% a shot per point over, up to 25%: the jam is the turn and spends no round. A bowstring past 40 is frayed
  (-1 accuracy). Clubs and hammers don't collect grime.
- `sharpen <blade>` (whetstone 3, pocket sharpener 2), `clean <gun>` (gun cleaning kit 3, gun oil 2, any oil or
  grease 1), `wax <bow>` (bowstring wax 3, oil 1), or `maintain <weapon>`, outside a fight: clears the grime,
  leaves it at its best (+1 damage for blades, +1 accuracy for guns and bows) for 5 uses per tool quality, mends
  8% of its damage per quality, and uses up one use of the tool. Inspect shows the condition; the inventory panel
  tags it and offers the right button. Sold by traders, found in tool and weapon caches, carried by some raiders.

[Environmental encounters](ENVIRONMENTAL-ENCOUNTERS.md) add authored obstacles
and discoveries through shared scenery state. Tool and material requirements,
explicit skill checks, effort costs, minor injuries, and retry timers support
alternative approaches. Completed work opens optional routes or offers finite
loot through the pickup interface; stale menus revalidate against current state.

[Cedar Vale](CEDAR-VALE.md) adds 18 authored rooms in a Heartland district linking
Old Town and the interstate. A safe service hub, multi-room mill, reservoir, and
ridge form looping routes with distinct terrain profiles. Shared encounter state
gates cellar access and a repair/recovery chain; finite caches use the loot picker.

### Sneaking (src/engine/stealth.ts)

`Concealment.steady` is the sneaking mode. It never times out, `sneakIn` rolls it afresh in each new area, and `reveal` ends it, so anything that reveals ends sneaking; `noteSneakEnds` tells the player. In a fight an attacker may stay hidden two ways, both decided in `attack`: a silenced shot that hits, or `quietTakedown` for melee. A survivor of a silenced shot gets a fresh, alerted check. For shots from another area, `shooterStealth` takes a snapshot where the shooter is and `noticesShot` rolls where the target is. Deeds nobody saw are recorded as unseen. Numbers are in `config.stealth`.

### Shooting into other places (src/engine/longshot.ts, src/engine/perch.ts)

`shoot raider north`, or just `shoot raider` when nobody nearer fits. Numbers are in `LONGSHOT`.

- **From somewhere high** (a roof, a tower, a window level you can look out of, or up a tree, crane or fire escape), any place in the open that the weapon carries to, the nearest three each way. **On the ground**, only the next place along an open street, with a penalty to hit and more chance of being noticed. Never into or out of safe places, never into buildings, not in fog, and after dark only at people in lit places or carrying a light.
- **Reach** is in metres by cartridge or kind of weapon: pistols 90, bows 130, .22 rifles 200, .30-30 320, 5.56 500, .308 700. Scopes add a share of it (`reach` on the mod). Past half and past three quarters of it costs accuracy.
- **How it travels.** The shooter's area makes a `longshot` host request; the target's area runs an ordinary `attack` with the shooter standing in for a moment (`attrs.afar`), so damage, experience, jobs, reputation and bystanders need nothing special; `shotLanded` brings what changed home. Anything that loops over players inside `postprocess` and shouldn't count a stand-in uses `present`.
- **Being noticed** is `noticesShot` in stealth.ts, with distance and height against it. Nobody who missed it learns a name, so an unseen shot costs no reputation.
- **What they do about it.** Whoever noticed comes for the shooter a place at a time (`mind.chase`, `onTheWay`), by ordinary ways, even through places nobody is in: the area sets its own alarm. The frightened, and anyone whose answer to a threat is `flee`, run, and not towards the shot. Traders, anyone who doesn't roam and anyone with no way there take cover.
- Climbing up or looking out with a ranged weapon in hand lists the enemies in reach as buttons (`sights` host request).

What a player is told about a shot at them goes by what they know (`incoming.ts`). Not knowing anyone is there, they get only what it does: "An arrow lodges in the wall next to you", "A windowpane breaks above your head", picked from the place's own scenery or the cover they're behind. Within ten game minutes of the last shot they know they're being shot at, but not by whom. If they can see the shooter, the shooter is named. Other players there who can't see the shooter get no name or direction either. Whoever fires from hiding in the same place is seen once the shot is away, as before. Things thrown from hiding work the same way.

### 7.2b Enemies in a fight: threat, coordination, the swing

`threat.ts` places every enemy from 1 (hungry scrapper) to 5 (deserter sergeant), with a **drill** from 0 (gets in its
own way) to 3 (a trained squad), a fighting style and whether they lead. Set `threat`, `drill`, `style` and `leads` in a
template's `npc`, or leave them to be worked out from its build and gear. Enemies for the ranks are in `enemy-ranks.ts`,
with `PARTIES` saying who comes with whom. `squads.ts` does the rest, and its numbers are all in `SQUADS`:

- **Moves.** Better enemies are quicker and surer, and use moves of their style. The big ones are shown a turn ahead
  and have an answer: *aim* (hurt them, take cover, close in), *huge swing* (`retreat`, and they stagger), *flank* (hit
  that one), *fall back* (don't let them recover), *drag* (hit whoever's dragging). Others are at once: covering fire,
  grit in the eyes, springing back, dressing a wound, rallying.
- **Room.** At most two blows in four seconds land on one player from different people, one while they're below level 3.
- **The swing.** `swingFor` compares what each side has left and what it deals, tilted by who has gone down lately. When
  a friend goes down, the rest may lose heart, more so if it was the leader or they're losing. A crowd scatters, mostly
  leaving its fallen and sometimes dropping things. A drilled group signals, then goes together the turn after with
  anybody who can't walk. No way out, and they falter. Seeing somebody off is worth half their XP, never on top of
  beating them later.
- **Ways out.** `blockedExits` says who stands in which. Trained people cover exits on purpose, a crowd only by its
  size. One way is always open, first of all the one the player came in by. Getting past is agility and Athletics,
  easier with `rush` and with each try, never below 10%. A failed try costs a turn. `flee` takes an open way. Sneaking
  past unseen is unaffected.
- **Knocked out.** A player's killing blow only puts a person out 35% of the time with something blunt, 10% with a
  blade, 6% with a bullet, and people at their last can pass out from bleeding. It pays and counts like a killing, once.

`npm run fights` plays typical fights for each level and reports how they go; `npm run fights -- 12 3 id,id` for one.
Check it after changing any of these numbers. NPCs in a walk-in battle keep the rules in POWER.md.

### 7.3 NPCs and animals

The [NPC catalog](NPC-CATALOG.md) documents 20 additional archetypes, their
regular spawn locations, specialized stock, skills, and threat responses.
Incidental visitors also draw from these people according to the area's habitat;
new animals remain tied to wildlife populations. New spawners append after the
existing entries to preserve saved population and cooldown indices.

[NPC services](NPC-SERVICES.md) provide paid repairs, padding, cooking, wound
treatment, and battery charging through `services` / `service`. Personal opinion
affects prices. Menus select an exact provider and item, then quote payment;
execution rechecks the quote, materials, funds, and availability before mutation.
The template fallback enables these services for already-saved NPCs.

`npc.role` is one of `raider`, `trader`, `survivor`, `guard` (people) or
`prey`, `predator`, `livestock` (animals). `npc.temper` is `aggressive`
(attacks on sight), `defensive` (fights back) or `passive`.

- **Raiders** (the Rust Gang) attack on sight, carry scrap and gear, and belong to a faction that a world plot tracks.
- **Traders** sell from a list (`list`, `buy`) at value x 1.5 and buy anything at value x 0.5 (`sell`), paid in scrap.
- **Survivors and guards** offer rumours and quests through `talk`.
- **Wildlife behavior.** [Species profiles](WILDLIFE.md) control activity periods, diets, grazing, scavenging, and territorial warnings. Skittish animals can flee through legal exits, spreading alarm through a herd and leaving saved tracks. Blocked routes leave them present. Food distractions consume actual servings and do not erase grudges.
- **Hunting and wildlife populations.** A spawner can be marked `wildlife: {capacity}`. Each such spawner keeps a population; each kill lowers it, and the number of animals present is capped by it. The population regrows logistically (`growth * P * (1 - P/K)`) plus a migration trickle, integrated in one-day steps when the area next wakes. Hunt the fields out and they stay quiet for days; leave them alone and they refill.
- **Livestock.** `tame chicken` with grain (or `give grain to chicken`) makes it yours: it stops being skittish, cannot be attacked by its owner, and lays an egg every 12 game hours, up to 4 lying around.
- **Respawns.** Non-wildlife spawners refill after `respawnMinutes` of game time, scaled by world flags (`spawn:<template>`).

**Looks and names.** Raiders, survivors, traders and common animals get random
looks at spawn ("a tall, scarred raider", "a mangy, brindled feral dog"), and
some people get a name ("Sledge, a burly raider"). Tables live in
`src/engine/variety.ts`, picks are seeded from the entity id and stored, and
nearby duplicates are avoided. The look words are keywords, so `attack tall
raider` works; corpses keep who they were. Turn it off with `npcs.variety`.

Planned: NPC movement between areas (faction standing is in section 12d; attacking traders has
consequences), raids on camps, feeding and breeding livestock, pens in bases.

### 7.4 Regions and fast travel

The world is split into **regions** (`Zone` in `types.ts`): today **Old Town**
(hub: Camp Square) and **Riverside** (hub: River Landing). At sign-up a new
player picks a region from a list showing how many players are online in each
(`WorldDO.regions()` counts online rows in `locations`), and starts at its hub.

`regions` lists them in game; `travel <region>` fast travels to a hub. It is
limited: a 30 minute **real-time** cooldown (so it cannot be skipped by idling
offline), refused while anything is fighting you, and it costs 30 energy plus 15
hunger and thirst. Within a region you walk.

Planned: roads between regions that can be walked the slow way, travel
encounters, and generated regions from real places (section 11).

### 7.5 Items, crafting and trade

The [expedition gear catalog](EXPEDITION-GEAR.md) adds clothing slots with
cold-weather insulation, more body armor, recipe components, persistent portable
lights, and single-use NPC combat traps. Lighting and trap state survive saves;
traders gain the expanded catalog without resetting depleted stock.

Inventory has a weight limit (60 + 3 x strength, plus worn bag bonuses): a
starting character with 12 strength can carry 96 weight units. Weapons and armour are
equipped with `wield` and `wear`. Stackable items (scrap, ammo) merge. Recipes
(`craft`, `recipes`): bandage from two rags, a pipe spear (knife + pipe, rope as
a tool), and a water filter cartridge that needs two people. Scrap is the
currency.

Weight revision 3 reduces drink contents and common liquid fuels/oils by 25%, preserving modeled
empty-container weights. Catalog items and older saves use the same one-time migration, including
partly used canteens and reusable bottles; servings, hydration, prices and solid supplies are unchanged.

### Hunting, butchering, cooking and fishing

Drinks use per-serving game hydration values, upgraded once for older saved contents while preserving
quality and remaining servings. Filtered bottled water restores 65 thirst, canned beer 30, wine 25,
and undiluted spirits 10; most nonalcoholic drinks gain 15 over their original values. Intoxication,
caffeine, healing and food effects are unchanged, and thirst cannot fall below zero. The drink response
reports the actual reduction. The hydration version travels with liquid poured into a reusable bottle.
Repeat-action labels capture a bottle's description before it is consumed, retaining its exact ID only
in the executable command. Invalid old water-item names are repaired without replacing custom names.

Beer includes brown ale, red ale and dark lager. Starter traders carry six familiar beer styles;
other general traders carry the full selection. Food stalls and existing alcohol sellers add four
stable, varied choices once. These catalog additions preserve sold-out counts. Beer can also appear
among drink-location searches, alongside its existing availability at alcohol locations.

Shared [procedural local opportunities](PROCEDURAL-OPPORTUNITIES.md) turn observed weather and
terrain into finite windfall, water and salvage interactions. They use ordinary scenery actions,
persist across visits, and expose their current shared state through descriptions and NPC conversation.

- `tracks` / `track [animal]` reads evidence without attacking or creating wildlife. Light, survival skill, and weather affect what you learn; saved signs can outlast an animal's departure.
- `hunt [animal]` (or `stalk` to approach quietly): with nothing in sight, a tracking roll (d20 + wits + 1 per groupmate vs
  `hunting.trackDc`) draws an animal from the area's wildlife population, if any is left; otherwise you're told the
  area is hunted out. Hidden and away animals still count against the spawn cap. Striking an animal you stalked gets `hunting.stalkBonus` and it can't bolt; ordinary hits on
  skittish prey make it bolt with `hunting.preyBoltChance`.
- Animals die as carcasses carrying `yields` (meat, hide, bone, feathers). `skin` takes hides/feathers, `butcher`
  takes the rest; both need a blade (knife, spear, or a crafted bone knife). Meat is only good while the carcass is
  fresh. A groupmate helping adds a cut of meat.
- `cook` needs a fire: camp cookfires (areas tagged `fire`) or a campfire built from two armfuls of firewood
  (`build fire`), which burns for `cooking.campfireHours`. Raw meat and fish become much better food.
- **Usable described features:** `place-features.ts` recognizes water/falls aliases and clearly working cooking
  facilities. Plain room prose can supply an inspectable target for an explicitly local flowing stream/waterfall
  or burning cooking hearth when no corresponding scenery was authored. It does not read signs, views or exit
  descriptions as local resources, and a bare kitchen or cold stove does not imply heat. Authored `cooking`,
  `cookingWhen`, and `waterSource` metadata take precedence; `waterSource.accessible: false` marks a visible source
  beyond reach. Current scenery states and shared repair flags govern filling, drinking and washing together.
  A legacy `water` tag supplies water only if there is no described source; it cannot bypass a dry, locked or
  inaccessible source. Natural water remains untreated, and bathing/swimming still require appropriate facilities.
  Inspection explains usable water and cooking heat, and NPC advice and cooking routines use the same live checks.
- `stoke fire` feeds a finite campfire with available firewood, a plank or ten small sticks. Players can
  choose fuel and quantities (`stoke fire with 2 planks`, `stoke fire with 5 sticks`). A plank adds twice
  `fire.fuelHours`, an armful adds that duration, and individual sticks add one tenth. The saved decay timer
  extends without resetting elapsed time; a full fire refuses excess fuel rather than consuming it. Static
  hearths are already tended. `feed fire`, `tend fire` and `add wood to the fire` are aliases.
- `bundle planks` prepares one armful of firewood per plank; `bundle sticks` gathers ten shafts/sticks per
  armful. Quantities and `all` work (`bundle 3 planks`, `bundle all sticks` leaves spare sticks). Only carried
  items and accessible, visible loose wood are used. Neither action uses equipment, arrows, fixed scenery,
  another person's inventory or contents of ground containers. Both require being clear of combat and stopped;
  autocomplete and `help fire` show the available actions. Bundling is one-way preparation, with no crafting XP.
- `fish` remains a quick attempt at suitable natural water; a crafted fishing line adds +5, and better or
  better suited gear and bait add more (docs/fishing.md). Water barrels,
  wash tubs and fountains aren't fishing spots. Frozen edges, travel and combat prevent casting.
- **Interactive fishing:** the waterside **Fish** button or `fish spot` opens a compact panel with an
  drawn scene, bite cue, line-tension meter and landing progress. Two buttons under it pick the gear
  (handline, pole, rod, fly rod, spear) and bait between casts, and the choice is remembered. Keyboard commands work too:
  `fish cast near|deep`, `fish hook`, `fish reel|steady|ease`, `fish keep|release`, `fish stop`.
  Fishing gear must remain at hand. Near casts are gentler; deep casts have harder bites, higher strain
  and larger possible catches. Reel gains line but adds tension, steady gains less, and easing off
  lowers both tension and progress. Slack or excessive strain loses the fish, and any lure on the line, but not the gear.
- Casts cost 2 energy and share a 4-game-minute, per-player/per-area cooldown with quick fishing.
  A float waits 9–13 real seconds, then gives 25 seconds to hook; fights allow 90 seconds, with a
  1-second delay between moves. Landed fish have a 2-minute keep/release window. Timers survive idle
  time, disconnects and reloads; no fish is awarded automatically. Moving, fighting, resting or losing
  the tackle ends the cast. Server-issued cast/revision tokens reject repeated or stale button presses.
- A kept catch records its length and actual location while retaining the ordinary `fish` ingredient,
  weight and food values, so existing cooking recipes work. Players keep a bounded fishing record
  (kept, released, best length). Size is descriptive and a personal record, not extra food portions.
- Quick and interactive catches share persisted **fishing pressure** at each location: keeping a fish
  adds 1 up to 6, applying a bite-roll penalty; pressure recovers by 1 per game hour. Releasing a fish
  adds no pressure. Weather, time of day, flooded streams, tackle and survival skill also affect bites.
  The panel reflects actual conditions, uses reduced-motion preferences and offers ordinary focusable
  buttons and labeled meters; its animations and countdowns never decide or submit gameplay actions.
- New recipes: campfire, bone knife, hide vest, fishing line. Hides, bones and feathers sell to traders.

Named meals in `camp-kitchen.ts` include mushroom barley pot, mushroom egg skillet, leftover
meat pilaf, meat leek broth, tomato poached eggs, squash corn chowder, apricot seed bites and
cabbage buckwheat pan. They use existing portion consumption and meal benefits; the recipe
book displays food, water, energy and any temporary effect per serving. The two leftover
recipes require cooked meat. Mushroom dishes require `cultivated_mushrooms`, stocked through
the pantry and food traders, and never substitute the potentially poisonous `pale_mushrooms`.

### Synonyms

`src/engine/synonyms.ts` is a plain data file: multi-word PHRASES ("pick up", "knock out", "light a fire"),
single-word VERBS ("stab" → attack, "grab" → take), NOUNS for targets ("mutt" → dog, "gun" → pistol) and FILLER
words ignored when matching ("the", "my", "that"). Unknown words one or two typos from a command get "Did you
mean…?"; anything else goes to the game master. Later, a verb could shape the action (a stab needs a blade).

### Hostiles losing interest

While a player lies downed in an area, each tick every aggressive NPC that has nobody awake to fight wanders off
with chance `knockout.hostilesLeaveChance` (25%), announced to the room. Spawners bring them back later as usual.

## 8. Collaboration

The owner's direction is that collaboration is encouraged by mechanics, while
PvP stays possible for those who opt in. In the prototype:

| Mechanic | How it works |
|---|---|
| Groups | `group invite`, `accept`, `group leave`. Shown in `look` and `score`. |
| Follow | `follow <name>`: you move when they move (if you have the energy). |
| Teamwork bonus | +2 to hit per ally who hit the same target in the last 4 game minutes, up to +6. |
| Shared credit | Everyone who hit a target, and the group members present, get kill XP and quest credit. |
| Group XP bonus | +10% XP per other credited group member. |
| Heavy items | Items with `liftPeople` (the generator) need that many group members present; the weight is shared. |
| Exits for two | Exits with `needsPeople` (the overpass roller shutter) need that many group members. |
| Co-op crafting | Recipes with `people: 2` (the water filter) need a groupmate present; helpers get XP. |
| Group lockers | `claim locker` locks a fixed locker to your group; only members can take from or put into it. |
| Helping heals more | Bandaging someone else heals 1.5x and gives XP; `revive` a downed friend for XP. |
| Searching together | Each groupmate present adds +1 to search rolls. |
| Quests built for two | Mara's quests ask you to bring friends and need a second person to craft. |

Planned: group bases (claimable areas with storage, defences and building),
shared group quests and a group chat channel.

## 9. Quests and world plots

Both are data-driven state machines fed by game events (`src/engine/quests.ts`).

**Local quests** (`QuestDef`): a giver NPC (by template) offers them through
`talk`; `accept` takes one on; `quests` shows progress. Objectives are `kill`
(credited through shared kill credit, so the whole group progresses), `collect`
(checked at turn-in) and `visit`. Progress is stored on the player entity, so
it travels with them between areas. Quests can require earlier ones. Rewards
are XP, scrap and items. Seed quests: "Rats in the Pump House" and "Clean
Water" (Mara), "The Rust Gang" (Old Tom).

**As a party** (`src/engine/missions.ts`): when one member takes a job, party members in the room
who could take it get it too. Party members here who have done their own part pool what they carry
to finish it, all are paid when one reports back, and each gets a quarter more XP (`TOGETHER_XP`).

**World plots** (`PlotDef`): stages with text (shown by `news`), an optional announcement broadcast to
every online player, and transitions: `count` (N matching events anywhere, e.g. 10 raider deaths),
`time` (game hours in the stage) and `aid` (points toward a shared effort). Every stage has a time
transition, so nothing waits forever for players who aren't there. The WorldDO holds each plot's
state, receives forwarded events, and checks time on an alarm every 15 minutes.

Areas learn where a plot stands from world flags: `plot:<id>` is its stage and `plot:<id>:round` counts
how often it has come round. `src/engine/story.ts` works the rest out from the definitions, so
areas store nothing. While a stage lasts it can:

| Field | Effect |
|---|---|
| `flags` | spawn rates (`spawn:<template>`), prices (`economy:prices`, `price:<id>`), any flag exits and scenery read; gone when the stage ends |
| `signs`, `props`, `spawns` | a sentence in a room's description, things and people in it (`dressed()`) |
| `talk`, `asks` | rumours when people are asked for news; what particular people bring up themselves |
| `takes` | who collects what for a shared effort: gifts are used up and count |
| `credit` | thanks for everyone who helped on a track: XP, a deed people have heard of, a keepsake; a letter if they're away |

Help reaches a track three ways: gifts (`takes`), work on a prop (`SceneryAction.aid`, plus one per
party member present, up to three) and finishing a job (`QuestDef.rewards.aid`). Each person who
joins an effort others began adds one more point. Players who help before a stage turns bad are still
thanked if a later one ends well.

Quests with `during` are only offered in given stages, lapse when the plot moves on, and can be done
again next round.

Taking a job is one step: the reply that offers it (`offer_quest`) starts it, with no `accept` after. Handing it
in is one step too: the reply carries `turn_in`, and `answer` is what they say before anything changes hands.

**Plots by region**: a plot with a `region` is announced, appears in `news` and moves prices and wildlife only
there (`plotReaches`, `plotFlags`, `regionOf`). Its stage is known everywhere, so jobs carried out of the
region still work. The Rust Gang has no region and reaches everyone.

| Heartland plot (`src/world/heartland.ts`) | Where | What decides it |
|---|---|---|
| Black Water | the marshes, Riverside | oil from the pump yard's old lines reaches Stilt Village |
| The Long Haul | the Interstate, Old Town, Riverside | getting trucks moving between the towns again |
| The Ash Circle | Cedar Vale, Old Town | the Ash Circle recruits the hungry: feed people, or guard against the fire |

The factions' stories (`src/world/factions/storylines.ts`) are The Count, in the Northwest (the Continuity writes
everyone down, then calls them up; it can end in a flood of false cards, a general strike, a brokered charter or good
order), and The Column, in the Heartland (a Mexican relief column, a hungry road, and a depot full of fuel; it can feed the road, stand off, go home or be turned back). `PlotDef.sides`
says whose side each track is on. Every ending helps somebody and costs somebody.

Four more, each about one faction finding out what it means by what it says, are in `src/world/factions/arcs.ts`, and the
six people and four jobs that came with them are in `neighbours.ts`:

| Plot | Where | What decides it |
|---|---|---|
| Thirty-Two | the Redoubt | forty sick people at the gate: build cabins and nurse them, or string wire and hunt for whoever fed them |
| The Long Meeting | the Commons | the seventeen-year-old who burned the kitchen has come back: rebuild beside him, vote him out, or split in two |
| The Six O'Clock Train | the shipyard | a railway before the frost at fourteen hours a shift, or a slow one; after the accident, the truth or a culprit |
| Nine O'Clock | Kelley Point | an order comes at last: trade eleven deserters for vaccine, row them over the river, or find out who sent it |

Words that are commands in their own right (look, write, ask, help) mustn't be an action's `verbs`: the thing would answer
to them in place of the command.

In the Gorge, The Ninth Gate (`src/world/gorge/storyline.ts`): a cracked gate in Bonneville Dam. People either
brace it and keep the lights, or let the lake down and are safe in the dark. If nobody does either, it breaks.

| Plot | How it can go |
|---|---|
| The Rust Gang | Left alone they put tolls on the roads and prices rise; beaten, they scatter and regroup. Kill Rook and the gang is leaderless: feed the deserters for an amnesty, or Vee takes over |
| The Long Cough | Medicine to the clinic stops it early; otherwise it becomes an outbreak, which breaks or burns out |
| The River | The Vanport levee holds if enough people work on it, or floods the plain until the breach is closed |
| The Wall on the Bridge | Feed the militia and the bridge opens as a market; arm the Square, or wait, and it's a standoff that can turn into shooting |

**Contested places and strength** ([POWER.md](POWER.md)): six places that two factions both want (`PlotDef.contest`), and one
strength for each faction that everything done for or against it moves (`PlotDef.power`, `src/engine/power.ts`). What a
faction holds keeps it strong, and how strong it is shows in signs, people, prices and talk.

The game works all of this without the LLM. `storyBrief(s)` gives the GM the local state of things, and
`aid()` lets an improvised act count toward an effort. Stages only move through their triggers.

### Missions in steps (src/engine/escorts.ts, src/world/missions/)

A quest with `steps` unfolds one objective at a time. Besides `kill`, `collect` and `visit`, an objective can be
`learn` (a clue somebody told you or you found) or `escort` (walk somebody there alive). Each mission has two or
three endings, which change a place for everyone and send the player a note later. How to write one:
`docs/MISSIONS.md`.

### Carrying things for people (src/engine/runs.ts, src/world/runs/)

The post, honest loads, and loads nobody will tell you the truth about. A run is a quest with `run` terms, whose cargo
is a real item. How it works and how to add one: `docs/DELIVERIES.md`.

## 10. Messaging

| Command | Reach | How |
|---|---|---|
| `say`, `'` | the area | engine message to the room |
| `emote`, `:` | the area | free-form action text |
| `whisper <name>` | one player in the area | others see that you whispered |
| `shout` | the area and every area its exits lead to | host request; neighbouring AreaDOs' `hear()` |
| `tell <name>` | anywhere, if online | WorldDO looks up the location and calls `deliver()` on that AreaDO; suggests mail if offline |
| `mail send <name> <subject>: <body>` | persistent | stored in the WorldDO `mail` table; delivered to offline players; online recipients get a notice; unread count shown at login |
| `who`, `news` | world | WorldDO |

Planned: group and region channels, notice boards in camps, mail with attached
items (needs a courier mechanic).

## 11. Real-world data

Both adapters are optional, cached, and fall back to procedural content, so the
game works offline and costs nothing by default. `credits` shows the
attributions in game.

**Weather** (`src/data/weather.ts`). `proceduralWeather(region, time)` is a
deterministic, smooth noise function of region and hour, with seasons and a
day/night cycle, so areas in a region agree without storing anything. With
`WEATHER=open-meteo` and coordinates on an area, `OpenMeteoWeather` fetches
current conditions from Open-Meteo, rounds coordinates to about 1 km (better
cache hits, no precise positions sent), caches for 15 minutes, times out after
3 s, and on failure serves stale or procedural weather and backs off for 5
minutes. Weather affects hunger in cold, thirst in heat and ranged attacks in
storms. Licensing (see the comments in `weather.ts`): the free API is for
**non-commercial use only**; it is limited to 600 calls a minute, 5,000 an
hour, 10,000 a day and 300,000 a month; data is **CC BY 4.0** and must be
credited ("Weather data by Open-Meteo.com"). A commercial game needs a paid
plan.

**Places** (`src/data/places.ts`, `scripts/import-osm.ts`). At import time
only, one Overpass API query fetches named, game-relevant places (pharmacies,
hospitals, supermarkets, hardware stores, stations, bridges, parks, water
towers, industrial land...) around a point. Each becomes a post-apocalyptic
area with a profile for its category (description, loot tags, spawns, indoor or
outdoor, safe), and `buildWorld` links each place to its nearest neighbours with
two-way compass exits that follow the real bearings, adding links until
everything is connected. It is pure and deterministic. The game server never
calls Overpass. Licensing: map data is **© OpenStreetMap contributors, ODbL
1.0**; a generated world file is a **derivative database**, so it keeps the
attribution string, players see the credit, and if the file is shared publicly
it must be offered under the ODbL. The Overpass usage policy asks for low
volume and an identifying User-Agent; the importer sends one query per run as
`rebuild-game-importer`.

**Importing a region:**

```sh
npm run world:import -- --lat <deg> --lon <deg> --radius 800 --neighbors 3 --out world/generated/<name>.json
```

Useful flags: `--zone pdx_alberta --name "Portland: Alberta" --desc "..."` set the
region written into the file; `--save-raw raw.json` keeps the Overpass response
and `--input raw.json` rebuilds from it offline. Every build runs the world
validator and refuses to write a file whose areas would break the world. Each
category (hospital, bridge, zoo, viewpoint, garden, cemetery, marina, stadium,
mall, campus, theatre, ferry terminal, market, brewery and more) brings its own
scenery, views and search table, and `test/places.test.ts` checks every
category description against the validator.

Then register it in `src/world/world.ts`: import the JSON and call
`addGeneratedZone({id, name, desc}, json.areas)`. The first area becomes the
safe hub unless `hub` is given, and the region appears in the region picker.
Weather for generated areas uses their real coordinates.

**Pinning the starter regions.** Set `OLDTOWN_COORDS` or `RIVERSIDE_COORDS` to
`"lat,lon"` in `cloudflare.config.ts` or `.dev.vars` to give a hand-built region real
coordinates, and so real weather when `WEATHER=open-meteo`.

**Portland, Oregon** (`src/world/portland/`). The first real city, built by hand
from real places: six regions (Downtown & Old Town with the Pearl, the
Eastside, the West Hills, Oaks Bottom & Sellwood, North Portland, Southeast),
about 70 areas, each with real coordinates
(so real weather and, later, a geographic map), scenery, views, search tables,
NPC spawns and exits that follow the real bearings between places (checked in
`test/portland.test.ts`). Regions connect by real routes: the Burnside, Steel
and Tilikum bridges, a rope ferry, the MAX tunnel, the Springwater Corridor and
the hill trails. Puzzles and world flags: light the GO BY TRAIN sign (flag
`pdx_go_by_train_lit`), crank the Weather Machine, pump the Wurlitzer. The
places, names and history are public knowledge; coordinates are approximate and
written by hand, not copied from OpenStreetMap, so this data is not an ODbL
derivative. Portland's own animals (coyote, elk, heron), its camp organisers (the Square's
steward, OMSI's curator, the head Rosarian) and their six quests live in
`src/world/portland/npcs.ts` and are added to the shared catalogs when the world
loads. Use the OSM importer to add more neighbourhoods around it.

Planned: per-region climate in procedural weather, more OSM categories, real
roads between imported places, and a builder pass to hand-edit generated areas.

## 11a. Readable output

The engine tags what text *is*, never how it looks: `⟦kind|text⟧` with kinds
such as `title`, `exits`, `dir`, `weather`, `hostile`, `friendly`, `player`,
`item`, `dmg`, `heal`, `crit`, `miss`, `say`, `warn`, `xp` (`src/engine/markup.ts`).
Somebody listed as here who would talk to you carries their id as well,
`⟦npc#id|Ione⟧` (`person()`), and the client makes the name start a conversation
(`talk #id`). Several people told of together have an empty id, and a click asks
which. Animals, the unconscious and anyone who won't talk to you get a plain tag.
Player-typed text has the bracket characters stripped so nobody can fake a tag.
The web client renders each tag as a span with class `t-<kind>`; colours are CSS
variables at the top of `public/index.html` (`--c-title`, `--c-hostile`, ...),
with a dark and a light palette (Theme button, remembered per browser). Small
icons (◆ room, ⇄ exits, ⚔ hostile, ☺ friendly, ★ XP) are CSS-only. `plain()`
strips tags for tests and logs, and `ansi()` colours them for a future SSH front end.

Suggested next actions use `t("cmd", command)` for literal commands such as
`find wood`, or `commandLink(command, label)` when readable text should target an
exact item. Missing-material hints, nearby tools, recipe help and water-treatment
prompts use these links. They run through the same command handler as typed input;
the client supports clicking, Enter and Space, with a visible keyboard focus ring.
Tag suggestions where they are authored rather than guessing actions from quoted
NPC speech or player text. Use `around()` when styling text that already contains
links so the command metadata survives.

**Tab completion.** After "Did you mean 'stab'?", Tab fills in the corrected
command (keeping the target). Otherwise Tab completes the first word from the
command list (sent once on connect). Commands with structured targets use only their filtered picker;
an empty list never falls back to unrelated room or inventory names. Other commands can complete later
words from names here and in your pack (sent with each status update); press Tab again to cycle.
The logic is `public/complete.js`, tested in `test/complete.test.ts`.

**Suggestions.** Two letters list the commands they could start, and a command and a space list what
it would work on. `src/engine/suggest.ts` decides both, and only offers what the game would accept
at that moment: `trade` lists who would trade, `buy` what you can afford, `craft` what you have the
makings of. A choice can have a second half (`then`): "give beans to ", then who would take them.
A command with nothing to work on is left out of the list and of Tab, but still works when typed.
Leading spaces, tabs and repeated spaces keep the same target filtering, including multiword commands
and second halves. Articles such as "the" do not hide matching targets. The picker refreshes as targets
change while typing; Escape keeps it dismissed until the input changes.

Butchering and skinning share the action's carcass pool and duplicate-name order, then filter by the
blade in hand, remaining yields and freshness. `look in`/`inside`/`into` offers accessible open containers;
`journey` offers the current leader's stop/pass actions or a paused journey's resume action; `help` lists
help topics. Journey suggestions exclude departure-room scenery and carcasses.

- A new command with a target needs a line in `KIND_OF`, and a rule in `KINDS` if none fits. Aliases follow.
- Rules only look. They never change anything, roll dice, or name what the player hasn't noticed,
  and they don't advertise what's meant to be found by trying (what scenery does, odd uses of items).
- `test/suggest.test.ts` runs what's offered, in made-up rooms and places from the world, and fails if
  the game says no. `EVERY=9 npx vitest run test/suggest.test.ts` tries more of the world.
- The lists go out with a status only when they differ from the last ones sent.

## 12b. Bookmarks and routes

Players can remember places and find their way back, without teleporting
(`src/engine/bookmarks.ts`, tested in `test/bookmarks.test.ts`).

- `bookmark` saves where you are under the place's name; `bookmark here as home`
  names it. Up to 20, stored on the player (`attrs.bookmarks`), so they travel
  between areas. `bookmarks` lists them with the distance from here;
  `unbookmark <name>` forgets one.
- `route <name>` shows the way: the steps, hours on the road, fares and any
  tool the way needs. `goto <name>` (also `go to <name>` or `go <name>` when no
  exit here matches) takes the next step, as an ordinary move with all its
  costs, fares, locked doors and dangers; type it again to keep walking. Fast
  travel stays the only shortcut, with its own limits.
- Routes use the cheapest known way (overland roads cost more), skip hidden
  ways the player hasn't found, crowd-only and puzzle-closed exits. The engine
  doesn't import world data: the host calls `setWorldLookup(getArea)`.
- The direction buttons keep the way marked for as long as it holds (`guide.ts`, tested in
  `test/guide.test.ts`): a pin on the next step toward your destination, and a figure on the way after
  whoever you follow. Following a friend or party member who's navigating, you get their destination on
  your buttons, your map and each arrival line unless you have your own; the World object keeps where
  each player is heading (`headings`) and passes it only to people who may know where they are. Left
  behind, a friend's button leads to where they are now; an NPC's or a stranger's only shows the way
  you saw them go.
- The map marks bookmarked places with a star (`MapNode.bookmark`).

- `auto <place>` (or "Travel there" on the map and the button bar) goes the whole way without being told
  each step (`auto-travel.ts`, tested in `test/auto-travel.test.ts`). It only chooses the next ordinary command,
  so pace, costs, fares and dangers are those of going by hand. See [TRAVEL.md](TRAVEL.md).

Possible next steps: shared group bookmarks, and bookmarks in the side panel.

## 12a. Map (easy version now, geographic later)

What's built: a panel beside the terminal draws the player's current region as a
node-and-line graph. Regions whose areas all have real coordinates (Portland)
use a geographic layout (`geoLayout`): places sit where they really are around
the hub, distances square-root compressed so downtown and far parks both fit. Each player has a visited list (`attrs.visited`, added on
login and arrival). The panel shows visited areas as labelled boxes, the current
one highlighted, exits as lines labelled with their direction (dashed with a lock
when the exit needs a group), and exits leading somewhere unvisited as "?".
The area Durable Object sends `{type:"map", view}` on connect, and every move
reconnects, so the map is always current.

The code keeps layout separate from the view, so it can grow without a rewrite:

- `layoutZone(areas, hub)` in `src/world/map.ts` returns positions. Today it walks
  exits outward from the hub, one grid step per compass direction (up/down/in/out
  go diagonally), nudging to avoid overlaps. An area can pin itself with
  `pos: {x, y}`.
- `mapView(zoneAreas, zone, current, visited)` filters to what the player knows and
  returns nodes and edges with positions. `layout` says which layout made them.
- The client only draws nodes and edges; it doesn't care how they were placed.

Planned expansion:

1. **Geographic layout** for regions imported from OpenStreetMap: areas already
   carry `coords`, so add a `geoLayout` (equirectangular projection around the
   region centre, scaled so neighbours sit about one unit apart) and pick it in
   `layoutZone` when every area has coordinates. Hand-built areas keep the grid, or
   get `pos`/`coords` added.
2. Region overview map (all regions and their hubs, for fast travel).
3. Optional extras: live markers for groupmates, notes/pins, then map tiles under
   the geographic layout (tile licensing applies).

## 12b. Admin tools

Accounts named in `ADMINS` (comma-separated; empty by default, so deployed games
have none unless you add one) get `@` commands and an admin panel in the browser.
Commands (`@help` lists them): `@heal`, `@revive` (works while you're unconscious),
`@vitals <hp|hunger|thirst|energy> <n> [name]`, `@item <template> [qty]`,
`@spawn <template>`, `@goto <area>`, `@advance <hours>` (shifts every clock in the
area back and runs the simulation, so needs, decay, wildlife and respawns catch
up), `@reset` (removes NPCs and items, keeps players and their gear, respawns),
`@templates`, `@areas`. Every use is written to the area's event log as an `admin`
event and to the Worker log. Later: an audit view, and admin auth stronger than
the account password.

## 12c. Being knocked out

A downed player is told how long until they come to on their own (in real minutes,
from `knockout.playerMinutes` and the time scale), who in their group can revive
them, and what still works: look, score, say, shout, tell, mail, quests, wait. Any
blocked command, `wait` and `score` repeat the updated estimate, and the status bar
shows "UNCONSCIOUS ~N min".

**Found and carried off (src/engine/rescue.ts).** What happens next depends on who's there:

- *Nobody.* After `knockout.rescue.aloneMinutes` somebody finds them. They're moved to the nearest safe
  place (`nearestSafe`: ways anyone could walk back by first, no gates, fares or hidden ways; not where a faction
  is after them; somewhere with people over somewhere empty) and wake at `hpFraction` of their health, patched
  up, untied and with hunger and thirst eased. The rescuer is a real person in that room, who remembers it. A
  friendly person who was standing there when it happened does it instead, and goes back. Nothing is lost.
- *Another player on their feet.* Nobody steps in while they're there. They can `revive` the player or drag them.
  When they leave, the wait starts again. If nothing is done, the player gets up where they are after `playerMinutes`.
- *Party members elsewhere* are told who's down and where (host request `down`), and the wait is `partyMinutes`.
- *They log out while down:* they're found when they come back.

`drag <name> <direction>`, or `drag <name> to safety` for the next step of the way, is an ordinary move with verb
`haul`: twice as long, twice the energy, the same locks and guards. Arriving anywhere safe brings them round at
`reviveFraction`. The first in a while is worth `dragXp` and a good deed. A player who has recently attacked
someone can't drag anybody outside their party.

The transfer is `how: "rescued"` or `"dragged"`. Whoever moves is still unconscious until the far end takes them in,
so a failed move is tried again (three times, then they come round where they are). What they're told waits in
`attrs.woke` until they've reconnected.

## 12d. NPC minds, conversations, money and missions

### Identity and pronouns (src/engine/pronouns.ts, src/engine/npc-identities.ts)
Players can use `pronouns` for a choice menu or set them directly (`pronouns she/her`,
`pronouns they/them`, `pronouns he/they`, `pronouns name`). Custom forms use
`pronouns custom ey em eir eirs emself plural`; the final word controls verb agreement.
Mixed sets use the first set in deterministic narration. Settings are free to change even
when incapacitated or travelling, persist with the character, and appear in inspection,
friend overviews and GM context. Older player saves default to singular they.

NPC identity is separate from personality, ability, faction and moral code. Existing authored
pronouns come from explicit voice labels. A selection of named characters has authored gender
and heritage details; trans history stays in biography and optional conversation, not visual
inspection. Generic human NPCs get persistent identities from independent hashes of their IDs:
a cast-design mix of 44% women, 44% men and 12% nonbinary people, with trans and varied heritage
backgrounds across all roles. These are writing weights, not claims about local demographics.
Migration fills absent fields once; animals retain their own neutral grammar.

Shared narration uses explicit `{subject}`, `{object}`, `{their}`, `{theirs}`, `{self}`,
`{be}`, `{have}`, `{do}`, `{was}` placeholders and `{verb:checks|check}` for singular/plural
agreement. Capitalized placeholders capitalize the result. Literal dialogue is never rewritten:
an NPC's references to somebody else must retain that person's pronouns.

### NPC minds (src/engine/minds.ts)
Each NPC has a personality (bravery, greed, sociability, wanderlust, aggression, base mood), drives (hunger,
boredom, fear), a mood from -100 to 100 with its last five reasons, and one goal at a time: flee, eat, scavenge,
wander, patrol, go home, hunt, trade, socialize, follow, rest or idle. Goals are scored from drives and personality;
a small "stickiness" keeps them from flip-flopping. NPCs only think while a player is in the area (every 15 s of
real time, with jitter), so an empty world costs nothing. Wanderers leave a short trail and drift home; their
spawner does not refill while they are away (forgotten after 12 game hours). Hostiles never walk into safe hubs.
Mood moves with being hurt, gifts (food counts double), eating, chatting and seeing an ally die, and shifts
prices and the chance of an attack. Admins: `@mind`, `@goal`, `@mood`. The game master may only set a goal or nudge
mood (`npc_goal`, `npc_mood`), clamped.

Human NPC food routines (`npc-provisions.ts`) prefer safe, ready food from their actual carried inventory.
Drinks do not satisfy hunger, and raw meat/fish are cooked before eating. Hunger falls by the serving's
nutrition. Preparation takes game time and rechecks the ingredients, heat and tools when it finishes;
combat, unconsciousness, moving away or losing supplies interrupts it without creating a meal.
Hungry NPCs can gather firewood, build the same finite-lived campfire as players outdoors in suitable
weather, forage edible plants, search local food tables, or fish with carried tackle. These spend the
shared search/resource pools or add fishing pressure, and respect player pickup protection. Failed
attempts have a retry delay. Ambient narration uses the existing room/idle throttles, while completed
actions are logged with the actual item. Maintained business kitchens use scenery `cooking: true`;
`cookingWhen` can restrict them to a repaired/open state. Both players and NPCs use that heat.

### Reputation (src/engine/reputation.ts, src/engine/word.ts)
Players carry a short list of deeds (`player.deeds`, at most 24): `violence` (attacking or killing someone who
meant no harm, or someone's animal), `protection` (fighting raiders or predators, or fighting back), `kindness`
(finished jobs, gifts that land), `word` (deals kept or broken) and `theft` (being caught). Hunting is none of them.
Repeats in one zone within 24 hours become one story with a count, and a killing replaces the attack that led to it.
Everyone awake who sees it happen remembers it at once, judged by their moral code, and the victim's friends and
people of the same role and code take it personally. Word then spreads: the rest of the zone hears after 30 minutes
(at 80%), other zones hear only of big deeds (8 or more) after 12 hours (at 40%), and everything fades with a
two-week half-life. Unwitnessed acts are private history: no suspicion, reputation, faction penalty or credit,
rumor, or revenge lead. `witnessesOf` requires a living, awake observer in the same location, light,
and visibility of actor and victim; sleeping/offline observers and animals cannot report. A surviving
assault victim remembers an identified attacker privately, but public assault consequences require an
independent witness, so a later unwitnessed killing does not leave an orphaned faction penalty.
Death events retain identifying witness IDs before the corpse replaces the victim; encounter dialogue and
GM contacts use that evidence rather than a later sighting of the player. Prior witnessed acts remain known.
A stranger's opinion of a player is their base opinion plus what they've heard (capped at plus or minus 40; half as
much once they've dealt with the player themselves). Raiders read it the other way.

How it comes out (`word.ts`): nobody recites deeds at you. Walking in, at most one stranger every 2 hours shows it
(a nod, a bag moved to the other side). In conversation someone may allude to a story if it's big enough for how
talkative they are; then nobody else brings it up for 12 hours, and that person never does again. Stories lose
detail with distance. Asked outright ("what do people say about me?") they tell you. `reputation` sums up what is
being said where you are. Write deeds as `verb + commonName(npc)`, in the forms `ACTS` in `word.ts` knows, or as a
plain clause that works after "you" and "they". The game master sees the top deeds as `actor.known_for`.

### Factions and standing (src/engine/factions.ts, src/world/factions/)

There is no good or evil score. A player has a standing with each faction, -100 to 100, kept on
`player.standing`, and what one faction thanks you for another holds against you.

| Faction | Where | Wants | The cost of it |
|---|---|---|---|
| The Continuity (what's left of the US government and army) | Guard base by PDX; Depot Nine on the Interstate | Everyone counted, carded and working until there's a country to hand back | Levies, locked medicine; its orders are written by the Administrator |
| The Canadians | Kelley Point, HMCS Nanoose | Rivers open, the sick treated | May not take sides, so they watch |
| The Mexican column | The Riverside off-ramp | Feed the road, take their people home | Every town fed is fuel they needed |
| The Redoubt (preppers) | Above Stevenson | Their own fed and left alone | Turn families away; old hatreds are comfortable there |
| The Commons (anarchists) | Central Eastside warehouses | No locked door between a hungry person and a shelf | Nobody can promise anything; what they free was somebody's winter |
| The Workers' Council (communists) | Swan Island | The yards running, the same plate for all who work | Hard on anyone who can't |
| Vancouver militia, Rust Gang, Ash Circle | As before | As before | |

What moves it: hurting, robbing, killing or giving to their people; jobs (`rewards.standing`, or +10 with the
giver's faction); shared efforts (`PlotDef.sides`, per point); `{ standing }` in dialogue and `standing` on scenery
actions. Friends and enemies of a faction hear about it (`ties`), and everyone nearby judges deeds by their own
`values`, but hearsay alone stops at +25 and -35. Grudges cool 1.5 a game day, down to -20. Friendship keeps.

How it shows (never as a number, and never announced): nods and looks from people who know the name, what they say
in passing, traders who won't serve you, exits with `guarded` (be liked, sneak, fight, or come when nobody's there), fighters who step in beside
you from 35, who go for you on sight at `strikesAt`, and hunting parties well below that. `reputation` adds a line for each faction with a view. The game master gets `area.factions`.

**Jobs with a choice** use `QuestDef.endings`: `{ turn_in: "job", ending: "ship" }` in any character's dialogue
finishes it that way, with its own words, rewards and standing. `rewards.deed` says what people hear you did; an empty
one means nobody hears.

Adding a faction: an entry in `FACTIONS`, people with `attrs.faction`, somewhere for them to live. Its `because`
should make a decent person hesitate. If it can't, it's a monster and belongs in the wildlife.

### Families: grief, revenge and thanks (src/engine/kin.ts, src/engine/kin-words.ts)
What a player does to somebody can matter to somebody else. `kinHears` files a `Matter` on the player
(`player.kin`, so it travels) when a person is killed, hurt or robbed, or saved, patched up, spared, freed or helped.
Whose family it is comes from `Backstory.ties` with `kin` set (`src/world/people/bonds.ts`); strained ties without
`kin` are left out, and rivals never avenge or thank anybody. People without a name turn out to have family some of
the time (`KIN.chance`), and whoever fits is given the part when the player meets them.

Word takes time (`near`, `region`, `far`). Then somebody walks up, once, or says it first when spoken to. How they
take it depends on their temper (`temperOf`: soft, cold, fierce), who started it, and the answer: the truth, a lie, an
apology, money now or within the week (a `deal` with `amends`), or nothing. A lie is harder to believe than the truth
and can come out later. Nobody knows who did an unseen killing, so the family only asks whether you've seen them, and
not with the body lying there. That is the one way an unwitnessed act can come back, and only if the player says so.
Refused, a proud family makes it a feud: they find you in the open, speak first, and can be paid, talked down,
beaten and let live, or killed, which brings at most one more (`hunters`). Everything lapses after 30 days.
Whatever was settled, somebody whose family you killed is never warm on seeing you again (`grieves`).

Thanks work the same way round: families come to say so and offer something, people you saved step in beside you,
and people you spared mostly leave you alone (`mercy`, `truce`). None of it is announced as a score.
`SECRETS` holds back pairs whose tie is a story still to be found out. The game master sees `actor.families`.
Numbers are in `KIN`; words are by temper, with placeholders explained at the top of `kin-words.ts`.

**Something to get back** (src/engine/scores.ts, `SCORES`): now and then somebody who knows the player asks them to
fetch a keepsake from a person elsewhere. The holder has their own account of it (a gift, need, a debt, spite). The
player can ask, buy, take it, keep it, or leave it, and tell the truth or not on going back.

### Deals: promises, debts and favours (src/engine/deals.ts)
An NPC keeps its deals with players in its mind (at most 6, 3 open per player), so they persist and travel with
it. A **promise** comes from plain speech said to someone ("I'll bring you two firewood tomorrow"; "tonight",
"soon", "in 3 hours" set the deadline, default 24 hours) or from the GM's `deal` effect. A **debt** comes from
`ask <trader> about a loan` (friendly traders lend 20 in the local currency, 24 back within 48 hours) or the GM. A
**favour** is owed to the player: a gift that lands when someone is hungry or hurt, or the GM. Giving the item
counts toward a promise or debt ("That's 1 of 2"); keeping it raises their opinion and earns a `word` deed. Within
12 hours of the deadline they remind you (at most every 3 hours) when you arrive or are around; past it the deal
breaks, opinion drops, a broken-word deed spreads, and a ruthless lender outside a safe area comes to collect.
Favours are repaid an hour or more later with something useful they carry. `ask <npc> about deals` lists what is
open. The GM sees `deals_with_actor` on each NPC.

Handing over: `give X to Y`, `give Y X`, `give X` (when it's plain who is waiting for it), "here's the X" and a
reply in conversation all do the same thing (`giftWords`, `handsOver`, `owedNow`). Giving a job's giver what they
asked for hands the job in (`handIn` in dialog.ts), and they won't take part of it. `wouldDo` in content.ts lists
things as good as the one asked for. Supply requests also accept planks or bundles of ten wooden shafts/sticks
for each armful of firewood, fabric patches for rags, paracord for rope, cord for sewing thread, fasteners for
nails, copper coils for wire, clean dressings for bandages, and working lighters or flint and steel for matches.
These substitutions are directional and specific to supply requests, not blanket recipe/device compatibility.
`supplies.ts` shares condition checks, bundle accounting and item allocation between promises, the journal,
collection jobs and NPC cooking fuel. Partial stick donations persist; jobs reserve each physical item only
once, prefer exact supplies, and consume only the pieces required. Empty food containers and spent tools don't
fulfill requests for their contents or function. Conversations explain alternatives and offer the actual held
item. Someone waiting on a promise stays where it was made until it's due. Turning up
late with it still counts, and bringing it after they've given up wins back half the goodwill. `quests` lists
promises too, from notes kept on the player.

### Freeform crafting (src/engine/freecraft.ts)
When `craft <words>` matches no recipe, the engine looks for an archetype noun in the words (blanket, cloak,
vest, club, spear, shiv, pouch, trinket, each with synonyms such as quilt, poncho, cudgel, javelin, dagger, satchel,
charm). It picks materials from the player's pack by group (soft: hide, rag, tarp; wood: plank, firewood, pipe;
point: bone, glass, scrap, nails; and so on), preferring ones the player named, checks tools (binding, blade), uses
them up and makes a `crafted_thing` with the archetype's base stats: weapon dice, accuracy, soak, container capacity,
weight, and `warmth` (bedding and cloaks make resting and sleeping recover energy faster, most of all outdoors).
Naming a stud (nails, glass, scrap, wire) on a club or spear uses one and adds a damage step. `craft X called Y`
names it. Otherwise, with the GM on, one quiet "(crafting)" call answers with `tune_item`: a name, a description and
stat steps of -1, 0 or 1. The engine applies it once, only to the item the actor just made, clamps each stat to the
archetype's range, and allows one net step up (two with crafting skill bonus 2+); weight going down counts as an
improvement.

### Talking to what the room describes
Areas can list scenery (the ferryman, the nets, the cook). Anything a description mentions as a person must be
an NPC or talkable scenery; the world validator (`@check`, and `test/world.test.ts`) fails the build otherwise.
Names match loosely: exact name first, then keywords and synonyms, then one typo (two for long words). A miss
lists what is here. In the web client, typing a verb and a space opens a picker of valid targets.

### Movement and exits
Exits carry a kind (road, trail, door, gate, climb, boat, overland) used in messages, and optional rules:
`requires` (a capability such as pry, or an item), `fare` (paid on the way, waived by a flag), `overland` hours
(costs energy, hunger and thirst), `hidden` with a search DC, and `oneWay`. `leave`, `exit`, `enter`, `climb`,
`back` and `go to <place>` all resolve to an exit. The validator checks reciprocity and that no area is a trap: from
every area a hub can be reached without needing a group, a tool, a fare or a hidden way.

### Item capabilities (src/engine/capabilities.ts)
What an item can do (blade, pry, binding, fire, fuel, food, drink, container, fishing, weapon, medical...) comes
from its template, read live, so saved items never go stale. "You need a blade to skin anything (a kitchen
knife, ... would do)" names real items. `look <item>` shows what it is good for.

### Conversations and back-stories (src/engine/dialog.ts, src/engine/characters.ts)
Authored characters are small node graphs: each node has lines (optionally per mood) and numbered options with
conditions (mood, trust, quest state, items, flags) and effects (trust, mood, give, take, pay, charge, flag,
offer a quest, turn one in, reveal a secret). The player types a number; `0` or `bye` ends it. Trust per
character runs from -10 to 10, and secrets unlock at a trust level. People without an authored character get a
generated back-story (past, wants, fears) from tables seeded by their id, shown by `@story` and given to the
game master. Authoring: `npm run dialog -- list | show <id> | check | play <id> | new <id> [name]`; `check`
also runs inside the world validator, catching unreachable nodes, missing targets and unknown quests or items.

### Money (src/engine/currencies.ts, src/engine/economy.ts)
US dollars are the main currency (Will, 2026-12-19), but scrap and 9mm rounds trade as money too. Every
currency is a stackable item, so it can be dropped, stashed and looted. Prices are worked out in value units (an
item's `value`) and turned into money at local rates:

    worth of one unit here = base rate x local trust x stability x currency flag x daily drift

- Base rates: $1 = 0.2, 1 scrap = 1, one 9mm round = 3 (so a can of beans is about $29 or 6 scrap).
- Local trust, per region, in `config.money.accepted` (favourite first): Old Town takes dollars and scrap; Riverside
  dollars (0.9), scrap and rounds; the Interstate prizes dollars (1.1) and rounds (1.2); the Marsh prefers scrap
  and takes dollars at 0.6. A region that doesn't list a currency won't take it. A trader can override with
  `attrs.accepts`.
- Stability: world flag `economy:stability` (1 normal, 0 collapse). Dollars (volatility 1) lose worth with it;
  scrap (0.2) barely moves; rounds (0.5) in between. `currency:<id>` scales one currency, for plots and the GM.
- Daily drift: up to 5% x volatility, deterministic per game day.

A trader sells at value x 1.5 and buys at x 0.5. Each unit below what that trader normally has of a ware adds 10% and
each above takes 10% off (less per unit in a pile of more than four), within 0.7 to 1.6. A happy trader gives up to 10% off, a sour one
charges up to 10% more. `economy:prices` and `price:<item>` scale prices.

**Traders differ** (`trader-tastes.ts`). A specialist's own line is any kind making up a fifth of their wares: they sell
it for 5% less and pay 20% more for it. They also pay 20% more for what their work needs (`INTERESTS`, or
`attrs.interests`, a list of ware kinds) and for a soft spot of their own that goes by name, charge 5% more for
their sidelines, and pay 25% less for things they've no use for. General dealers have two soft spots and one kind they don't care for.

**Stock** (`trader-stock.ts`). `attrs.sells` is what a trader could sell; what's out, and how many, is worked out from
who they are, where they stand and the day, and isn't saved. Cheap small things come by the dozen and dear ones singly.
General dealers show a small part of their list, each leaning to different kinds; specialists show most of theirs.
About half of a dealer's goods, and most of a specialist's, are regulars. Every ware comes round again each four game
days, on its own day, and may then be short, heavy or missing. `LOCAL` goods are plentiful, so cheaper, near where
they come from. `attrs.basics` lists what someone is never without. Only what players change is saved (`attrs.stock`);
a whole pile refills in 16 game hours, whatever its size. A thing sold to someone who doesn't deal in it goes on the
stall secondhand (`attrs.secondhand`) until it's bought or about 15 game hours pass.

**Marketplaces** (`src/world/markets.ts`, `stall-keepers.ts`). Ten markets have two to five stalls, each with one line of
goods, and everybody there carries more. With several traders in a room, `list <name>` or a tab in the shop window picks
one; `list` and `buy` go on meaning that one (`attrs.stall`), and `buy` tries the others when it hasn't got the thing.
Tests run with `trade.evenStock` (four of everything) unless they turn it off; `test/trader-stock.test.ts` does.

**Traders have limited money**: a purse in value units (`attrs.purse`), down when they buy and up when they sell,
do paid work or are repaid. The usual amount is 30 plus 0.4 of the dearest thing they sell, a quarter more or less by
person, half as much again for fences (`trade.purse`; `attrs.purseUsual` sets one person's). It drifts back to that
within 24 game hours, from either side. They won't buy, make change or lend beyond it. In the shop
window, what you buy at the same time counts toward what they can pay.

**Who's asking** (`dealFactor`): bartering, any haggle, the trader's opinion of you (up to 10% either way), and the
better of persuasion (sociable traders who don't dislike you) and coercion (timid ones, half in safe places). Together
at most 28% off, or 25% on. A trader never pays more than 85% of what they'd charge the same player for the same
thing, so nothing can be bought and sold straight back at a profit (`test/trader-money.test.ts`).

Paying: the currency you name (`buy rope with scrap`), else the first local currency you have enough of, else a
mix (favourite first). Being paid: the local favourite, or the one you name (`sell hide for scrap`). `exchange 20
dollars for scrap` changes money at a trader, who keeps 10%. `wallet` shows each currency and what it is worth
locally. Fares in money can be paid in any local currency. Shifts (`work`: bars, farms,
kitchens, docks, workshops, clinics, market stalls, stables, timber crews, schools, guard posts, camps; `docs/WORK.md`) pay in the local favourite. New characters start with $60 and 5 scrap; characters saved before
dollars existed keep their scrap, which still spends everywhere it did. Money is not lost when you are
knocked out (`money.loseWhenDowned`, default 0; players are downed, never killed).

### The journal (src/engine/journal.ts, src/engine/journal-view.ts)

The Journal panel (public/journal.js) has two pages. **Jobs** is worked out from what already exists
and sent whenever it changes: quests and party missions (`attrs.quests`), promises and debts to
people (`attrs.promises`), and below them the world's plots that reach the player's region, asked for
when the page is on show, because WorldDO keeps them. **Journal** is sent when the page asks.

Only what nothing else remembers is written down, with `jot`: the first time in a place, people met
who have a name or a trade, how a job ended, what was read, first views from high places, world news
heard while online, levels, knockouts, and deeds that people have stopped telling (reputation.ts keeps
24). Notes live on the player (`player.journal`, at most 300, oldest places dropped first). Visits and
finished jobs from before this existed are listed last, under "Before that". To record something
new, call `jot` with a `kind` and, if it should only be written once, a `ref`.

### Small missions
Five short local quests, all offered in conversation: the ferryman's nets (bring 2 rope, earn a free ferry pass),
dogs on the bridge (kill 2 feral dogs), word from the marsh (Old Tom: visit the stilt village), grill supplies (the
cook: 3 raw meat) and the sealed trailer (the cook: pry open the trailer on the interstate). Quest rewards may set
flags, which conversations and exits read.

### Scripted playtest
`npm run playtest` drops a fresh player into every area and runs about sixty everyday commands, flagging silence,
"not understood", crashes and junk output (`undefined`, `NaN`). It runs as part of `npm test`.

### Defaults chosen while Will was away (all in config.ts unless noted)
- Dollars primary, scrap and rounds as barter money (Will's call); rates and regional trust as above. Defaults
  chosen: the Marsh prefers scrap; exchange cut 10%; start with $60 + 5 scrap; no money lost when downed.
- Odd jobs: 6 + 1/level value units (about $30) per two-hour shift, 15 energy, 4 game hour cooldown; only at hubs and areas tagged `jobs`.
- Ferry to the marsh: 2 scrap each way, waived by the ferryman's pass (world.ts).
- Overland legs cost 8 energy, 4 hunger and 5 thirst per hour walked.
- NPCs think every 15 s only while players are present; minimum stay 20 game minutes before wandering on.
- Lockers stay separate objects (each claimable by a group), listed as "(x2)".
- Trust runs -10 to 10.

### What NPCs are called (src/engine/naming.ts)

Engine code always writes an NPC's full name ("a gaunt, sunburnt raider"). As text goes out to each
player, `personal()` keeps that for the first mention, for rooms and for looking at someone, and
otherwise uses "the raider", or "the gaunt raider" when several are present. Panels use `shortName()`.

### Talking to anyone (src/engine/conversation.ts, src/engine/voices.ts)

People without an authored tree get a conversation built from what's true about them: their history
in the first person, one of ten steady voices, what they need today (`bring` makes a real promise
in deals.ts), and news from their own memories, the area and the nearby map. Replies change as you
talk. `Relationship.talk` keeps what they've told you and where they last sent you, so they notice
repeats and ask how it went. Harder subjects wait until they know you.

The generated voices are gruff, chatty, wary, dry, kind, practical, formal, hopeful,
reflective, and restless. Role, morals, bravery, and a deterministic hash of the
NPC's ID choose a fitting voice; changing mood, renaming, and reloads do not reroll
it. Each voice supplies greetings, friendly welcomes, refusals, repeat answers,
introductions, farewells, and thanks, plus matching guidance for the game master.
Generated histories include twenty civilian occupations, ten experiences, twelve
civilian ambitions, and twelve fears, with first-person versions for each. Saved
backstories remain intact; new spawns draw from the expanded tables.

**Sounding like people** (src/engine/manner.ts, tellings.ts, work-tellings.ts). The tables hold facts; what's
said is a telling of the fact, and each has a short one and a long one. `suits()` sends terse people to the short
half of any list and talkers to the long half, so every pool of lines should have both. Whoever you ask keeps to
the telling they gave. After a loss, a fear, a hope or an old job you can say something back (`react:`: kind, the
same happened to me, or harsh), which changes goodwill and goes away if you ask about something else. Some people
pause before the hard answers (`BEATS`), one stranger in three remarks on a fifth question in a row (`MANY`), and
`farewell()` says goodbye with what you've just promised, told or look like.
Writing a line: say what happened or what it's like, not "I'd like" or "I worry about"; one small true detail beats
a general thought; nobody describes the game (price lists, options, what a service includes); nobody is witty
every time. Then read whole conversations, not the line.

Players can type instead of picking a number: `hear()` maps plain questions to a meaning
(`MEANINGS`), an authored reply, or local knowledge. The rest goes to the game master with the last
few lines, the speaker's voice and their real backstory (secrets only once earned). With other
players in the room, NPCs only answer when spoken to by name or already in conversation.

Aggressive people can be talked down before or during an unprovoked attack: explain yourself (wits),
threaten (strength, friends help) or pay a toll. Success is an hour's truce (game time), broken if
you attack; failure starts the fight. Tuning is in `PARLEY` and `TALK_RULES`.

**What's on offer** (src/engine/talk.ts). Everyone has a pool of things to be asked: their history (with
follow-ups once they've told you that part), trade, faction, four small subjects of their own, local
knowledge, and whatever the moment adds. Each has a weight, nudged by the person's id; the top few that
haven't been asked are offered, then the last few that have. How a question is worded also belongs to the
person. People who like you can be asked more personal things; people who've cooled offer three replies,
starting with what's wrong, which they answer from what they actually hold against you.

Authored personal threads can supply a `resume` line and a response-specific `recall` in each voice.
Returning to an unfinished thread recalls only a response this listener actually chose, using the
existing persisted `PersonalThread.responses`. It does not repeat goodwill rewards or reopen finished
paths. Without a recorded answer, the NPC uses its own resume line or the ordinary conversational
bridge. Exact typed `About …` options work for authored characters as well as generated people.
Dizzy, Kofi, Marguerite and Wilhelmina have individual threads in `city-neighbors-personal.ts`;
Dizzy's Esplanade walk and Wilhelmina's Lan Su visit depend on an earlier choice and earned rapport.
`west-hills-personal.ts` adds Amos's name tags, Carol's platform cooking and Clementine's
chair-side conversations, with callbacks to the listener's own answers. Carol's instructions
name usable recipes and their actual ingredients. Clementine's Tanner Springs recommendation
requires both an earlier conversation choice and rapport, then supports map discovery and routing.

Mavis, Leon and Oren also discuss pocket privacy, checking directions and giving tired strangers
space. Disagreement can stay neutral; dismissing a personal boundary costs goodwill. Accepted
negative personal choices, negative-trust authored replies and explicit spoken threats feed
`social-friction.ts`. Friction is per listener, decays over time and remembers recent choice keys
to prevent repeated clicks from rerolling a confrontation. Wary people and actual revenge contacts
are more likely to react; friendship makes escalation less likely. Safe areas remain safe, and an
NPC's existing guard/flee/retaliate/lethal response still governs what happens. Verbal confrontations
use ordinary combat pacing, including a full initial response interval, and do not fabricate an
assault record. Respecting a boundary or apologizing can cool tension without erasing history.

Revenge contacts offer a finite, persisted conversation about their recorded victim and place.
Listening or asking for distance ends their pursuit goal; dismissing the loss or threatening them
can provoke a fight. Returning to the menu preserves the outcome. `npc-context.ts` supplies current
injury, hunger, shelter-aware weather and relationship cues to both generated and authored dialogue;
inspection reflects current tension or a defensive stance using the NPC's pronouns. NPC exchanges
can likewise acknowledge actual hunger, injuries or snow while retaining ambient pacing and deduplication.

- The words are in `talk-lives.ts` (history, trade, faction, small talk) and `talk-moments.ts` (hour,
  weather, place, feelings, openers). `Template.asks` gives one kind of person their own questions.
  `when` uses the tags of `moment()` in scenes.ts.
- `fresh()` picks a line this player hasn't heard from anyone (the last 160 are remembered as short codes
  in `attrs.heardLines`). `theirs()` settles an answer about themselves the first time and keeps it.
- Used replies: `Relationship.talk.asked` for generated people, `attrs.picked` on the player (by the
  words, not the number) for written ones. They print with the `asked` tag and a tick. News, needs and
  the weather come round again after six game hours. A written reply is only ticked once nothing unread
  is left behind it. Manners, leave-taking, business and anything that does something ("Thanks.", "I'll do
  it.", "Let's trade.") are never ticked: see `repeatable()` and `canUseUp()`.
- **Marks on replies** (`tones.ts`). A reply that's a lie, harsh, a threat, kind, a help, costs you, or goes
  behind somebody's back has an icon after it, before it's picked. Questions, thanks and plain talk have none.
  The mark says what you'd be doing, never how it will be taken. Engine replies are marked by intent
  (`toneOf`) or where they're made; a written one by what it does (`toneOfOption`): handing in a job helps,
  losing trust is harsh. An ending that's a lie, or a betrayal, goes in `ENDING_TONES`; a single line in
  `LINES`, or `tone` on the option. Sent as `⟦opt#lie|2) No. Sorry.⟧`; the icons are `t-*` in index.html.
- **No pressing "Thanks."** When everything you could say to a written character's answer is manners ("Thanks.",
  "I'm on it.", "Back to business."), the conversation goes straight back to the questions, and whatever goodwill the
  thanks was worth is given once (`roundAgain` in `dialog.ts`). Give a reply an `answer` if it deserves one.
- Written characters who've told you about somewhere can be asked how they know and who those people are.
- Anyone willing to trade who has something available (`canTrade()`) says so in conversation, written
  characters included. Business sits on top of the usual number of questions. Availability uses actual
  spare belongings or spendable accepted currency, after reserving essentials and keepsakes. Empty,
  broke NPCs have no trade offer or autocomplete entry. Cash-only buyers and goods-only barterers remain
  available; existing carts recheck possessions and interest at checkout.
- Ordinary human NPCs have an 80% chance of a small cash pocket and a 55% chance of one or two extra
  supplies, varied by role. `npc-pockets.ts` applies this once at spawn, or once when an old living NPC
  loads. The version marker survives transfers; trading, looting, conversation and elapsed time never
  regenerate these belongings. Shopkeepers retain their separate stock and purse rules.
- **They ask too** (`talk-back.ts`): now and then somebody who's told you something about themselves wants to know
  the same about you (your work, where you're from, what you want, miss or fear), with answers to pick, "I'd rather
  not say", or your own words typed. `QUESTIONS` holds the lines. Answers aren't checked against anything. The person
  remembers (`Relationship.talk.yours`), mentions it once on another day, and says so when asked what they think of you;
  the game master sees it as `told_by_actor`; and the player's last answer comes first when others ask (`attrs.about`).
  `TALK_BACK` limits it to one question per person per 2 game hours and one per 40 minutes overall. The lines are said by
  anyone, so they claim nothing about the speaker's trade, family or home. What they notice about you as you walk up
  ("You look hurt") has answers as well (`NOTICE_ANSWERS`). Tests run with `TALK_BACK.curious = 0`
  (`test/fixtures/quiet-people.ts`); turn it up in a test that's about being asked.
- Written characters greet you once per conversation. Back at the start node they say "You're welcome" or "What else?"
  (`backTo` in dialog.ts), and nothing on top of an `answer` or a secret.
- Written characters also get up to two questions about now at their first node (`DialogState.extras`),
  and their options can use `when: { now: "night !fog" }` and `when: { feels: "friendly" | "cool" }`.
- Leaving (src/engine/leaving.ts): somebody who means to wander off, head home or go and look at something
  while you're talking says where they're headed, and you answer: a farewell, "get lost", "one more thing"
  (they'll stay about four more real minutes, once), or "I'll walk with you". No answer in about two real
  minutes and they go anyway. Nobody does this in the first minute or so of a conversation, or once it's
  gone quiet for three. Someone who's gone off you may just go. Fights, flight, noises and being sent away
  don't wait. New ordinary movement should call `setOff()`; sudden movement, `moveNpc()`.
- Lines shared by everybody shouldn't name real places (a named place goes on the listener's map), claim
  things the game doesn't do, or describe the speaker's past.

## 12e. Living in the world: following, parties, bags, writing, fire, building, wear, trading

All of these are pure engine modules with tests; tunables are in `config.ts` under the named key.

- **Friends** (`friends.ts`, kept by the World object; `friend`, `friends`, `visit`): both players have to
  agree. Only friends and party members see whether someone is online and where (`who` names everyone but places
  only them). `visit <name>` goes to the room they're in and is a long journey like `travel`: the same energy and
  food, and one cooldown shared by both (`travel` in `config.ts`). It won't take you into a base you couldn't
  enter. A refusal isn't announced, and the same person can't ask again for a week.
- **Following and parties** (`commands.ts` follow handlers, `parties.ts`, `party`): follow a player or an NPC
  and move with them; `lose`/`nofollow` to shake followers; owned animals `heel`/`stay`. Parties live in the
  WorldDO (`parties` table), persist across areas and logins, and offer "join <member>" at login (`/api/join`).
- **Bags** (`carry.ts`, `Wearable` on templates): worn packs, belts, holsters and rigs by slot add carrying
  capacity; quick bags (belt, holster, chest rig) let you draw mid-fight without losing a turn.
- **Help** (`help.ts`): topics, per-command help with its other words, did-you-mean; a test fails if a command
  has no help entry.
- **Writing** (`writing.ts`, `writing`): notes on paper, graffiti and carvings kept per area (capped; graffiti
  fades), hand-lettered signs; text cleaned and length-capped; `@erase` for admins.
- **Fire** (`fire.ts`, `fire`): torches burn down to charcoal; `burn` feeds a campfire or burns things up;
  `burn area` (asks first) sets the area alight by its flammability: smoke, burns that stop at 1 HP, NPCs flee,
  loose things burn, a fierce fire jumps to a neighbour through a host `fire` request (`AreaDO.ignite`), rain
  shortens it, and the area stays scorched for a week. `warm up` or resting by a campfire gives a "warm" buff;
  a campfire counts as shelter.
- **Building** (`building.ts`, `building`): barricades block one exit both ways for anyone outside the builder's
  party; their strength lives in a world flag `barricade:<area>><neighbour>` so the far side can see and bash it.
  Lean-tos (shelter, keep rain off), snares (catch small game from the area's wildlife), workbenches (a recipe
  `station`), crates; `dismantle` returns some materials.
- **Wear** (`interact.ts` `maxDurability`, `wear`): weapons wear per hit and parry, armor per soaked hit
  (defaults 120/150 uses); anything heavy can be wielded as a makeshift weapon (12 uses); `repair` with duct
  tape, nails or wire, fully at a workbench.
- **Trading** (`trade.ts`, NPC cart in `commands.ts`, `bargaining`): a trader window with a cart and running
  total (the entire NPC cart is validated before any goods or money move); two-sided player trades where any change clears both acceptances and
  the swap is checked and done all at once; `give` to a player is an offer they `accept` or `decline`.
  `status.trade` drives a self-contained panel in the client. The
  [inventory and shop controls](INVENTORY-AND-SHOPS.md) use exact item identities,
  responsive cards, bag and equipment metadata, and explicit checkout currencies.
  Inventory buttons execute normal commands directly; shop changes build a cart
  for confirmation. Unfulfilled purchases remain selected after partial checkout.
  Merchant cash does not limit selecting sale quantities; personal buyers still decline goods they do
  not need. `trade-terms.ts` nets the selected currencies, including automatic payment credited by
  the offered goods. Insufficient cash leaves the whole cart untouched. An explicit `less <amount>`
  confirmation accepts the current reduced payout, rechecking funds and belongings before transfer.
  The panel states both the payout and the amount forgone; no shortfall is silently accepted.
  A real concession worth at least three value units can earn 1–5 opinion, at most once per NPC/player
  per game day; failed goodwill rolls also use that opportunity. Purchases can be negotiated 5–30%
  down through bartering, persuasion or coercion, with harder checks for larger discounts. Intimidation
  costs opinion. Offers last an hour, belong to the exact cart, end on edits, and cannot be rerolled by
  reopening a window. One attempt per NPC/player per game hour; confirmation remains separate.

- **Find-then-use**: crafting counts materials in your pack, any bag you carry and on the ground here, says how many
  you have and where to get more; commands that act on carried things pick a loose item up first.
  `test/chains.test.ts` runs the common chains end to end.
- **Talking to locals** (`src/engine/gossip.ts`): any person can be asked about water, food, shelter,
  medicine, salvage, trade, danger, hunting, a place within five steps, or someone in the room. Answers come
  from the real map (area tags and spawns, routes that skip hidden ways), so directions are true. Attitude
  decides how much: friends name two places and add what's there, strangers one, enemies nothing. Topics
  that neither authored lines nor the map cover go to the game master as "ask <name> (<id>) about ...",
  answered in that person's voice, with a plain "nothing to add" when the GM is offline.
- **Greetings and replies**: on login or arrival, up to two people who know you react (by name if friendly,
  a cold look if hostile), at most once per 45 game minutes each. `say hello/thanks/bye/how are you` gets
  an answer from whoever you name, or the friendliest person here.

Lasting weather, floods, fires that take buildings, and what weather and the hour do to
searching and hiding: docs/WEATHER-AND-FIRE.md.

## 12. The game master contract

The engine is a complete game without the GM. Anything the parser does not
recognise becomes a `{type: "gm", player, text}` host request, and the AreaDO
hands it to a `GameMaster` (`src/engine/gm.ts`): `ClaudeGameMaster` when a key is
set and the budget allows, otherwise `NullGameMaster`, which narrates that
nothing happens.

**Not yet tried against the real API.** Everything here is tested with simulated
replies, including through the local dev server against a stand-in API that enforces
the published schema limits.

### 12.1 When to invoke

- The verb is unknown or needs judgement ("climb the wall with the rope", "convince the trader to lower prices", "interrogate the tied-up raider").
- Lines that begin like a command but say more than it covers ("dig out the old cellar", "tie a rope across the path to trip people"). `src/engine/beyond.ts` looks at what the command answered: if it only failed to match the words, and the line is elaborate, the whole line goes to the GM, with the command's own refusal as the fallback. Real refusals (no fire, no rope, not safe), typos and simple misses ("take lamp") stay with the engine and cost nothing.
- Captives: tying someone up asks once, quietly ("(left bound)"), whether anything will come of leaving them there.
- World moments: when a player arrives alone at a place that has been empty of people for `gm.beatEmptyHours` (12), there is a `gm.beatChance` (25%) chance of a `{type: "gm", beat: true}` request whose text starts "(world moment)". The GM sets a small scene. Beats are silent when there is no key, no budget, or the call fails; they count against the same budget.
- Personal moments: `gm-history.ts` keeps up to 64 factual activities from the last 30 game days on the player, across saves and area transfers. Completed crafting, cooking, hunting, human NPC kills, butchering, helping, trading and arrivals count; chat, failed attacks and GM-generated follow-ups do not. After five new activities, a check starts at 12%, increasing by 3.5 percentage points for each repetition beyond two in the strongest activity, capped at 65%. A failed check consumes that batch; idle ticks never keep rolling. Checks are at least two real minutes apart and successful requests fifteen real minutes apart (`gm.activityChance`, `gm.activityMinActions`, `gm.activityCooldownMinutes`). Travel, sleep, combat, offline players and competing GM requests defer the check. These calls use the existing quiet-call budget and may deliberately return no effects.
- Later: explicit `do <text>` and `gm <question>` commands, and beats on plot stage changes.
- Never for anything the rules handle: moving, looking, talking, items, combat rounds, trading.

### 12.2 Input: the context bundle

`gmContext(state, actor, text, recentEvents)` builds a `GmRequest`, kept under
about 3-5K tokens:

- `actor`: the player entity (stats, needs, conditions, inventory via the area).
- `context.area`: id, name, description, tags.
- `context.entities`: everything visible here as `{id, name, kind, state}` (state like `bound`, `unconscious`, `ok`).
- `context.recent`: the last 20 events from the area log.
- `context.weather`: current condition.
- `context.activity`: bounded recent facts with stable event ids, activity counts and unresolved human-death leads. Private GM knowledge, not something every NPC automatically knows. `personal_jobs` lists current offers and accepted jobs; NPC context includes actual dollars available for payment and any persistent story connection.
- `text`: the player's request, treated as untrusted.

Also in it: what the actor carries, scenery that can be acted on, changes people
have made here, notes the GM left on people and things, efforts under way, what
is already set to happen (`coming`), what has happened here in the past
(`history`: ties, deaths, fires, deals and the GM's own rulings, kept far longer
than other events), the time of day, and the world plots as they stand around
here (`going_on`, `tracks`). The fixed system
prompt (role, setting and tone, rules summary, effect schema, injection rules)
is cached with prompt caching.

### 12.3 Output: structured effects only

`GmResponse` is `{effects: GmEffect[]}`, validated against a schema. The model
never writes state directly. Every field in the schema is required and left blank
when it doesn't apply (`BLANKABLE` in `gm-prompt.ts`), because the API refuses
schemas with more than 24 optional fields; `test/gm-schema.test.ts` holds the line. The allowed effects:

| Effect | Parameters |
|---|---|
| `narrate` | `to`: `actor` or `room`, `text` |
| `set_condition` | `target`, `condition`: `bound` or `unconscious`, `value`, optional `minutes` |
| `damage` | `target`, `amount` (capped) |
| `move_item` | `item`, `to` (an entity or this area), optional `qty` (part of a stack; money always needs one) |
| `create_item` | `template` (from the content catalog), `to` |
| `destroy_item` | `item`, optional `qty` |
| `do` | `command`: one ordinary command, run for the actor under all its own rules (see below) |
| `pass_way` | `dir`: past a barricade, a flood, a guard or a missing tool, once, for a roll of `gm.passDc` (13; guards `passGuardDc`, 18). Never a base's door or a way the story or a puzzle keeps shut |
| `npc_give` | `npc`, `item`, optional `qty`: worth up to `gm.giveStranger`, `giveFriend`, more when persuaded or given something in the same answer; not what they wear or sell; every `gm.giveHours` |
| `npc_stance` | `npc`, `attack` or `stand_down`, `target`: NPC against NPC takes a roll of `gm.persuadeDc`; calling off an attacker takes that or a bribe, and lasts `gm.truceHours` |
| `find` | `what`: something the place's own search pools still hold, inside a roll's success, better for harder rolls |
| `put_up` | `template` (from `gm.structures`, with how many things it uses up), `name`, `desc`: a working shelter, trap, crate or bench. Nothing comes back out of it when it's taken apart |
| `vitals` | `target`, `hp`, `energy`, `hunger`, `thirst`: small, and relief only every `gm.easeHours` |
| `relieve` | `target`, `status` (from `gm.relieves`), for a roll or something used up |
| `modify_item`, `invent_item` | gear changed or made in ways no recipe covers (`gear-mods.ts`, `freecraft.ts`) |
| `name_item` | `item`, `name`: a name of its own for the actor's thing or one lying about, changing nothing else (`item-names.ts`) |
| `noise` | `kind`: heard next door, like any other |
| `standing` | `faction` (present here), `delta` up to `gm.maxStanding`, every `gm.standingHours` |
| `journal` | `text`: a line in the actor's journal |
| `reveal_way` | `dir`: an existing hidden exit, after a successful roll at least as difficult as its discovery DC. Does not bypass locks, fares or other prerequisites |
| `introduce_contact` | `event`, `template`, `name`, `relation` (`sibling`, `associate`, `client`), `intent` (`revenge`, `work`, `gratitude`). Creates a shared NPC tied to a real unused activity; family/associate and revenge hooks require a recorded human NPC death. The new relationship is authored now, not a claim about previously established relationships. Spawn caps apply. They follow normal routes for up to a game day, begin with an explanation rather than an attack, and retain their connection in conversation/context |
| `offer_job` | `event`, `npc`, `title`, `text`, `item`, `qty` (1–10), `dollars` (1–50): an optional supply job tied to actual activity. Requires a willing, living giver with enough real money. `opportunities` opens accept/decline/hand-in/abandon choices, also reachable from conversation and `quests`. Maximum three open jobs; offers expire after seven game days; no penalty for declining or abandoning. Completion rechecks both inventories, transfers real supplies and money once, and refuses without taking supplies when payment is unavailable |
| `set_attr` | `target`, `key`, `value`, optional `seen` (what others notice when they look). A note the GM reads back later; an empty value clears it, six per entity |
| `change_place` | `key`, `text` (one sentence everyone reads here), optional `scenery`, `days` (up to `gm.maxChangeDays`). Same key replaces, empty text undoes; `gm.maxPlaceChanges` per place |
| `block_way` | `dir`, `what`: a weak barricade (`gm.blockHp`) with nothing to salvage |
| `status` | `target`, `status` (from `gm.statuses`) |
| `npc_opinion` | `npc`, `delta` (up to 20 either way), `why`: lasting, unlike mood |
| `npc_leave` | `npc`: walks off by an ordinary way; not if bound, owned or keeping a post |
| `deed` | `kind`, `text`, `size` 1 to 6: feeds reputation, one per 6 hours |
| `aid` | `track`: one point toward a local plot's shared effort, every `gm.aidHours` |
| `effort` | `name`, `total` (2 to 8), `progress`, `look`, `effects` when done |
| `spawn_npc` | `template` (from `gm.spawnTemplates`), optional `hostile` (comes for the actor), `note` |
| `roll` | `ability`, optional `skill`, `dc`, `success` and `failure` lists of the effects above |
| `schedule` | `hours` (0.25 to 48), `note`, `effects`, optional `only_if` and `aftermath` |
| `advance_plot` | `plot`, `to` (a stage that exists) |

`do` (`carryOut` in `src/engine/gm-acts.ts`) is how the GM uses the rest of the game. `gmTurn` in
`engine.ts` hands it a way to run a line as the actor, so the command's own checks, dice, costs and
messages apply. Only the verbs in `gm.commands` and ways out are allowed: no talking, paying, trading,
fast travel, groups or admin, nothing that names another player unless it helps them, and
`gm.maxCommands` (3) an answer. It can't lead back to the GM. When a command doesn't come off, the
rest of the answer is dropped, since it told of something that didn't happen. Later consequences
(`schedule`) can't use it. What an answer does also goes through the same after-steps as a command, so
bystanders, quests and the marks a fight leaves all see it.

`context.area.ways` lists only ways the actor knows of, with what's in the way: "north (barricaded)".

`spawn_npc` is capped at `gm.maxSpawns` (2) per answer and `gm.maxSpawnedHere`
(4) living GM arrivals per area; arrivals carry `attrs.gm_spawned`.

`schedule` is a delayed consequence (a tied-up guard is found, tracks are
followed, a debt comes due). One per answer, at most `gm.maxPending` (3) per
area, kept in the area's meta (`gmPending`) so it survives restarts. The area's
tick applies due items through the same validator, with no "something changes"
filler; the player who caused it is the actor only if they are still here and
online, otherwise effects go to the room and can't target players. `only_if`
(`bound`, `alive`, `free`, `unconscious`, `here`) is checked when it comes due, so
nobody rescues a captive who was already freed. When a place has been empty, what
was due is played at the time it was due, before hunger and thirst are worked out,
so friends who come at six hours beat starvation at four days. Nobody is told what
they weren't there to see; `aftermath` is what they find instead.

An `effort` (`src/engine/lasting.ts`) is work too big for one go: each go costs
`gm.effortEnergy`, the same person must rest `gm.effortRestMinutes` between goes,
a groupmate at your side adds a step, and anyone can carry on with it. The
half-done work shows in the room; the finishing effects are fixed at the start and
lapse after 21 days without a go.

### Captives (src/engine/captives.ts)

Anyone tied up hungers and thirsts from then on, whatever kind of person they are,
at half a player's rate, and dies of it in a few days. `tie <name> to <something>`,
`feed <name> <food>`, giving food or water, and `untie` all work on them. A body
found still tied remembers who did it: when that player comes back it becomes a
violent deed that people hear about.

### 12.4 Validation and application

`applyGmEffects` (`src/engine/gm.ts`) checks and applies every effect; the
model's answer is re-checked against the state as it is when the answer arrives.
A `roll` effect (ability, optional skill, difficulty, success and failure
branches) lets the GM set the odds while the engine rolls the dice.
`advance_plot` is refused for now (plots move through their own triggers), and
`set_attr` keys always get a `gm_` prefix, and the few such keys the engine uses itself are refused. The rules:

- Every id must exist in the area or the actor's inventory. No cross-area effects except plot changes.
- Permissions: no taking other players' items or opening other groups' lockers, no effects on other players beyond capped damage and allowed conditions, and PvP rules still apply.
- Caps: damage per call, about 8 effects per call, created items only from an allow-list of templates.
- Valid effects become ordinary events (actor `gm`, original request in `data`) and go through the same save-and-broadcast path, so quests and plots see them. Invalid effects are dropped and logged; if nothing valid remains, the GM narrates a refusal.

### 12.5 Cost control, failure and safety

- **Model:** Claude Haiku 5.5 (`claude-haiku-5-5`) at low effort, with structured outputs (a JSON schema) and the system prompt cached. Key: the `ANTHROPIC_API_KEY` Worker secret. Budget: $5 a month, kept in the WorldDO (`gmAllow` before a call, `gmCharge` after, from reported usage); each area keeps its last 200 calls in `gm_log` for review.
- **Rate limits:** per player (for example 1 call per 10 s, 100 a day) and a global monthly spend cap kept in the WorldDO; past the cap, canned answers.
- **Caching:** prompt caching for the fixed prompt; reuse identical requests in an unchanged area state for a short time.
- **If the API refuses the schema** (a 400), the same question is asked once more in words, and if that works the area stops sending the schema. Two timeouts in a row do the same.
- **Timeouts** report no usage but may be billed, so the most they could have cost is counted against the budget.
- **When something is wrong,** `@gm` shows the last problem.
- **Fallback:** the game never blocks on the LLM; on error or over budget it falls back to `NullGameMaster`.
- **Latency:** say "You attempt to ..." at once; the result follows in 1-3 s.
- **Prompt injection:** player text (and names and say lines that come back through the event log) is untrusted data, wrapped in delimiters. The model can only emit the effect schema and the engine enforces every rule, so a successful injection at worst produces a capped, validated effect. Every call is logged with input and output for review.

## 13. Authentication

- **Now:** name + password. Passwords are hashed with PBKDF2-SHA256 (100,000 iterations, per-account salt) in the WorldDO; login returns a random session token that the client keeps in `sessionStorage` (per tab, so two windows can be two characters) and sends on the WebSocket URL. A new name creates an account.
- **Gaps:** sessions never expire and there is no logout or rate limiting on login attempts; minimum password length is 4. Fix before inviting players.
- **Later:** passkeys (WebAuthn) or an email magic link, a signed cookie instead of a token in the URL, an admin or builder role, and SSH keys linked to an account with a one-time code.

## 14. SSH options

| Option | How | Cost | Pros | Cons |
|---|---|---|---|---|
| **a. SSH bridge on a small VPS** | Go (`charmbracelet/wish` on `gliderlabs/ssh`) or Node (`ssh2`). Each SSH session logs in through `/api/login` and opens a WebSocket to the Worker, the same as a browser | about $4-7/mo | real `ssh` client; game stays on Cloudflare; bridge is stateless (about 200 lines) | one more box to run; second hop of latency |
| b. Cloudflare Tunnel / browser-rendered SSH | Cloudflare Access can render an SSH terminal in the browser for a host behind a Tunnel | free tier of Zero Trust, but still needs a host running sshd | no open ports | still needs a machine; browser SSH, not a plain `ssh` client; aimed at admins |
| c. Everything on a VPS | Run the game as one Node or Go process with SQLite, WebSocket and SSH in one place | about $4-7/mo | simplest, native SSH, one database | gives up the DO model; we run ops ourselves |

**Recommendation:** web only first. When SSH matters, add option (a) with Go
`wish`. The AreaDO already accepts plain-text lines, so the bridge only needs to
log in, follow `moved` reconnects, and strip the JSON framing of server
messages.

## 15. Hosting cost at low scale

Assumptions: up to 10 concurrent players, about 50,000 commands a month, about
30 areas, about 300 "area-hours" a month with players present, and about 2,000
GM calls a month at about 4K input and 300 output tokens once the GM exists.

| Item | Usage | Included | Monthly cost |
|---|---|---|---|
| Workers Paid plan | base | 10M requests, 30M CPU ms | **$5.00** |
| DO requests | about 50K WS messages (billed 20:1), connects and RPCs, plus area alarms every 6 s while occupied (about 180K) and a WorldDO alarm every 15 min (about 3K) | 1M | $0 |
| DO duration | areas stay awake while occupied because of the 6 s alarm: 300 area-hours x 0.125 GB is about 135,000 GB-s; empty areas and idle sockets cost nothing | 400,000 GB-s | $0 |
| DO SQLite rows written / storage (both classes) | under 1M rows, under 1 GB | 50M rows, 5 GB | $0 |
| Open-Meteo weather (optional) | a few regions, cached 30 min: about 1,500 calls | free tier, non-commercial | $0 |
| LLM GM (later), Claude Haiku 5.5 | 2,000 x (4K in, 300 out) is about 8M in, 0.6M out | none | about $1.10 |
| Domain | about $10-12/yr | | about $1 |
| **Web-only total** | | | **about $7/mo** |
| SSH bridge VPS (option a) | smallest instance | | +$4-7 |
| **With SSH** | | | **about $11-14/mo** |

The second DO class adds no fixed cost: the WorldDO is one object that sleeps
between calls. The main lever is per-area duration: 10 areas occupied 8 hours a
day would be about 1.1M GB-s, roughly 0.7M over the included amount and a few
dollars a month. If that happens, raise `time.tickMs` or run NPC turns only when
a player acts.

Haiku 5.5 is $0.10 per million input tokens and $0.50 per million output (prompts
under 100K tokens); input over 100K tokens is billed at 5x, so keep the context
bundle small. Cached system prompt reads are $0.01 per million. Even 10x the GM
traffic (20,000 calls) is about $11. Set the global GM cap at $5 a month to start.

The Workers **Free** plan also allows SQLite-backed Durable Objects (100,000 DO
requests and 100,000 rows written a day), so development and a private alpha can
run at $0 plus LLM usage. Move to Paid ($5) before inviting players so a daily
limit cannot stop the game.

## 16. Roadmap

| Phase | Scope | State |
|---|---|---|
| 0. Scaffold | Worker, AreaDO with hibernating sockets, seed world, look/say/move | done |
| 1. Persistent world | entities with components, items, event log, lazy simulation, corpses and decay | done |
| 2. Players | WorldDO accounts and sessions, region picker, transfers with reconnect, offline players | done (password auth only) |
| 3. Rules | stats, d20 combat, knockouts, statuses, NPC temper and roles, vitals, search, rest, crafting, trade | done |
| 4. Together | groups, follow, assists, shared credit, lockers, co-op exits, items and recipes, opt-in PvP | done |
| 5. Stories and comms | local quests, world plots and flags, shout, tell, mail, news | done (about 40 quests, 4 plots) |
| 6. Real-world data | procedural and Open-Meteo weather, OSM import | done (no generated region registered yet) |
| 7. Game master | LLM `GameMaster`, effect validator, rate limits and spend cap, memory summaries, logging | next |
| 8. Hardening | session expiry, login rate limits, passkeys, admin role, event log viewer, deploy | next |
| 9. Bases and economy | claimable group bases, building, regional prices and stock, faction reputation | later |
| 10. SSH | Go `wish` bridge with key linking | later |
| 11. Authoring | more regions, quests and plots; builder tools; GM-proposed content for review | ongoing |

## 17. Open questions for Will

1. **GM quota:** the model (Claude Haiku) and the $5/month cap are decided. Should players also have a daily GM quota?
2. **Auth:** is name + password enough for a friends-only alpha, or do you want passkeys or email links before anyone else plays? Who gets admin or builder rights?
3. **First real place:** which real-world city or neighbourhood should be imported first as a region, and should the two hand-built regions be pinned to real coordinates (for real weather)?
4. **Open-Meteo licensing:** will the game ever take money (subscriptions, donations beyond a tip jar)? If so we need a paid weather plan or procedural weather only.
5. **SSH priority:** needed for the first playtest, or after the web version is solid?
6. **Bases:** how permanent should group bases be? Can they be raided or lost if the group is inactive, and is there upkeep?
7. **PvP death:** today a player beaten in PvP is only downed. Should PvP losses cost something (dropped items, a respawn at home, a bounty on the attacker), and should some areas be PvP-free beyond the safe hubs?
8. **World plots:** hand-written in the repo and reviewed, generated by the GM and approved by you, or a mix? How often should a world-scale event happen?
9. **Time scale:** is 4x (a game day every 6 real hours) right, and should needs keep pausing while offline?
10. **Fast travel:** is a 30 minute real-time cooldown the right limit, or should travel cost an item (fuel, a ferry ticket) instead?
11. **Name and lore:** is "Rebuild" the final name, and how much of the Collapse should be explained versus left to the GM and players?
12. **Money:** dollars primary with barter money is decided. Should money ever be lost when downed (today: no)?
13. **Dialogue authoring:** keep characters in TypeScript (`characters.ts`, checked by `npm run dialog -- check`), or move them to JSON/YAML files a non-programmer could edit?

## Sources (checked 2026-12-19)

- Workers pricing (Paid plan $5/mo, 10M requests, 30M CPU ms): https://developers.cloudflare.com/workers/platform/pricing/
- Durable Objects pricing (1M requests, 400,000 GB-s, SQLite 25B rows read / 50M written / 5 GB included; WebSocket messages billed 20:1; Free plan allows SQLite DOs; SQLite storage billing on since January 2026): https://developers.cloudflare.com/durable-objects/platform/pricing/
- Durable Objects WebSocket Hibernation (no duration charges while hibernated; attachments up to 16 KB): https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- D1 pricing (25B reads, 50M writes, 5 GB included on Paid; Free 5M reads and 100K writes a day; not used by the prototype, kept for reference): https://developers.cloudflare.com/d1/platform/pricing/
- Claude pricing (Haiku 5.5: $0.10 / $0.50 per million tokens up to 100K-token prompts, $0.50 / $2.50 above; Haiku 4.5: $1 / $5): https://platform.claude.com/docs/en/about-claude/pricing
- Alternative LLM, Gemini 3.5 Flash-Lite ($0.30 input / $2.50 output per million tokens, from a third-party aggregator dated 2026-12-05; Google's own page could not be fetched, so confirm there): https://anotherwrapper.com/llm-pricing/gemini-3.5-flash-lite and https://ai.google.dev/pricing
- VPS reference, Hetzner Cloud CX23 (2 vCPU, 4 GB, EUR 5.99/mo excl. VAT, listed as currently unavailable): https://www.hetzner.com/cloud/cost-optimized
- Open-Meteo terms (free API non-commercial, rate limits, CC BY 4.0 attribution): https://open-meteo.com/en/terms
- OpenStreetMap copyright and licence (ODbL 1.0): https://www.openstreetmap.org/copyright
- Overpass API (shared public instance; usage policy): https://overpass-api.de

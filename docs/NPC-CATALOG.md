# NPC catalog

The catalog adds 37 types of people and wildlife to the existing roster. Each
has a regular world spawn, varied appearance and ambient actions, and an authored
personality, moral code, threat response, and skill profile. People also have
distinct dialogue, possessions, and faction affiliations.

## Specialist traders

Use `talk <npc>`, `list`, `inspect <item>`, and `buy <item> with cash` (or another
accepted currency). These traders keep specialized stock through restocking.

| NPC | Regular area ID | Specialty | Response to assault |
| --- | --- | --- | --- |
| Salvage mechanic | `main_street` | Repair supplies, fittings, tools, weapon upkeep | Retaliates |
| Itinerant tailor | `school_yard` | Sewing supplies, warm layers, padded armor | Flees |
| Caravan cook | `barge_hall` | Meals, ingredients, coffee, water | Guards |
| Traveling herbalist | `church` | Dressings, medicines, herbs, tea | Guards |
| Radio tinker | `signal_box` | Radios, batteries, lights, electronic parts | Flees |
| River outfitter | `marsh_jetty` | Fishing rods, hooks, line, traps, cord, water containers | Retaliates |
| Seed keeper | `feed_store` | Ten crop seeds, garden vegetables, grain, shovels, canteens | Flees |
| Toolsmith | `cv_mill_yard` | Hand tools, sharpening and repair supplies, hardware | Retaliates |
| Traveling stationer | `camp_bunker` | Paper, markers, books, satchels, school bags | Flees |

Specialists also offer [paid services](NPC-SERVICES.md): repairs, clothing padding,
meal preparation, wound treatment, and battery recharging. Use `services` for a
numbered, tappable menu with prices and payment choices. Field medics offer wound
treatment as well. The radio tinker also participates in existing radio
conversations on personal channel 1.
The mill-yard toolsmith also repairs equipment through `services toolsmith`.
Each new trader's regular location has just one trader. Only the marketplaces in
`src/world/markets.ts` have several (see "Marketplaces" in [DESIGN.md](DESIGN.md)).

The [everyday catalog](EVERYDAY-CATALOG.md) expands these shops with pantry
foods, prepared meals, lighter clothing, specialized bags, and hand tools.
Saved specialists gain their new wares without resetting depleted stock.
The [homestead catalog](HOMESTEAD-CATALOG.md) adds garden produce and meals,
cookware, bedding, and writing tools to the relevant specialist shops.

## Travelers and defenders

| NPC | Regular area ID | Character |
| --- | --- | --- |
| Caravan guard | `i_rest_stop` | Honorable convoy escort; strong perception; carries a working radio and sometimes a sidearm |
| Trail ranger | `fields` | Honorable defender with strong perception, hearing, and survival skills |
| Traveling courier | `i_motel` | Fast, quiet traveler who escapes danger |
| Displaced homesteader | `pump_yard` | Peaceful survivor who guards against attacks |
| Scrap prospector | `siding` | Skilled salvager who fights back if threatened |
| Bridge engineer | `old_bridge` | Surveys crossings; strong crafting and perception; carries a crowbar |
| Schoolteacher | `school_gym` | Peaceful resident rebuilding a classroom beside the field medic |
| Night watchkeeper | `bell_tower` | Strong hearing and perception; operates a GMRS radio on personal channel 1 |
| Marsh guide | `reeds` | Skilled at survival, stealth, and reading the surroundings; roams and flees danger |

They use the existing persistent relationship system. Gifts can improve their
opinion; attacks create personal grudges. Memories distinguish individual players
and NPCs and survive area transfers. Moral codes influence how they judge what
they witness. The courier, prospector, and marsh guide can roam using the existing
mind system. Guides and teachers offer conversation and local advice through the
normal dialogue system; these roles do not add paid escorts or skill-training menus.

## Enemies

| NPC | Regular area ID | Character |
| --- | --- | --- |
| Rust Gang scout | `i_offramp` | Stealthy lookout who retreats when attacked |
| Road marauder | `i_onramp` | Aggressive club fighter, sometimes carrying a sidearm |
| Bridge extortionist | `under_bridge` | Opportunistic checkpoint thug |
| Outlaw hunter | `mall_roof` | Patient rifle user with tracking and stealth skills |
| Depot looter | `rail_yard` | Lightly armed thief who runs from retaliation |
| Chatty traveller | `main_street` | Pickpocket who never fights; see [THEFT.md](THEFT.md) |
| Ash Circle preacher | `crypt` | Determined, ruthless melee enemy |
| Rust Gang breaker | `cv_saw_hall` | Strong armored melee opponent stripping the mill; fights lethally |
| Road marksman | `i_truck_wreck` | Rifle robber with four .30-30 rounds; flees retaliation |
| Marsh ambusher | `drowned_mall` | Quick spear fighter with strong stealth and survival; retaliates |
| Tunnel scavenger | `mall_service_alcove` | Lightly armed opportunist with sharp hearing; flees retaliation |

Their equipment and bonus loot use the item catalog, including the new clothing,
components, lights, traps, and weapon supplies. Equipment is carried as real items;
combat and loot use the existing engine rules.

The twelve new human types have authored personal histories, ambitions, and
fears. Talk to them, then ask about their history or plans. Hostile people keep
personal answers to themselves until you negotiate a truce; sensitive subjects
still use the ordinary familiarity rules. Their identity, history, and memories
survive saves and area transfers. Ambient chatter and generated voices retain
the existing repetition limits.

## Wildlife

| Animal | Regular area ID | Behavior | Population capacity |
| --- | --- | --- | --- |
| Coyote | `drowned_mall` | Wary predator; sharp hearing; flees retaliation | 3 |
| Red fox | `water_tower` | Skittish, quiet prey with sharp hearing | 3 |
| Raccoon | `school_roof` | Defensive scavenger; flees danger | 4 |
| Elk | `fields` | Large, skittish prey with a dangerous kick | 2 |
| Crow | `school_yard` | Daytime scavenger; flock alarms | 5 |
| Gray squirrel | `ditch_orchard` | Skittish daytime forager | 5 |
| Canada goose | `reeds` | Grazes by day; warns before defending its ground; flock alarms | 4 |
| Great horned owl | `water_tower` | Hunts small wild prey at night; rests by day | 2 |

Each spawner allows one living animal at a time, backed by its area's population.
Hunting reduces that population; ordinary wildlife recovery replenishes it over
time. Carcasses yield meat and species-appropriate hides, bones, or feathers. These species are not added to incidental
visitor pools, so observing and shouting cannot bypass their population limits.

The [wildlife behavior guide](WILDLIFE.md) describes species diets, activity
periods, tracks, feeding, territorial warnings, and herd flight. Use `tracks` to
read signs without attacking and `inspect <animal>` to learn its behavior.

## People with names, and people on the street

`src/world/people` holds hand-written people, one short record each (`Soul`, in `soul.ts`): a look, a day, a past, something they want, something they only tell a friend, and sometimes an errand. `soul()` turns a record into a template, a character and a quest; `withPeople()` puts everybody in their rooms.

`src/engine/street-people.ts` holds the trades and types you pass: rag pickers, lamplighters, deserters, census takers, muggers. Each individual gets looks, perhaps a name, one telling detail (`VarietyTable.details`), a past, and its own answers to its trade's questions (`asks`). `passerBy()` in `src/world/people/index.ts` puts them on about one street corner in four, one building room in nine and one country room in three, wherever nobody lives already. The choice comes from the room's id, so it is the same every time, and spawns are only ever added at the end of a room's list, because saved worlds know them by position. New areas get people without being asked. They can also wander in as incidental encounters.

`npc.day` is a routine: parts of the day, each with one or more things to be doing, shown after the person's name in a room ("Adelaide Firth is here, stamping an envelope with great ceremony."). Cover all 24 hours. `pastime()` in `src/engine/routines.ts` picks one, and says nothing when they are hurt, tied, frightened, fighting, or away from home.

Thirteen more trades live in `src/engine/street-people-country.ts` and keep to the dry plateau, the coast, the mountains or British Columbia: ranch hands, ditch riders, sheepherders, barge hands, clam diggers, shake splitters, mountain packers, newcomers in line at the border, cattle rustlers. `countryPasserBy()` puts them in about half the outdoor rooms there that have one person or nobody, after everyone else has been placed. `passerBy()` never picks them, so adding one doesn't change who stands on an existing corner. Add new trades to that file for the same reason.

### Further out

`src/world/people/plateau.ts` has eighteen people from Pilot Rock and Pendleton to the Walla Walla valley, the Tri-Cities and the caravan road; `outward.ts` has ten in the valley, the mountain, the Olympic coast, the Cascades and British Columbia. Each has a personal story, and ten have an errand. Several know each other: Ida Kessler and Thea Brandvold trade water levels, Kass Oyelaran and Norma Dietz are planning a turbine for a grain dryer, Dominic Ayala once stood outside Winnie Achterberg's lamp. Loose ends for later stories: the loaded trucks Wren Colby logs leaving Hanford at night, the polite recruiter Vic Amato moved nine people away from, the crack Gil Ferreira is watching in McNary's lower lock gate, and the grain Norma Dietz can't cover.

### Camp neighbors and personal conversations

Three more residents share the camp's everyday work:

| Person | Area ID | Conversation |
| --- | --- | --- |
| Mavis Chen | `pump_yard` | A former hotel housekeeper managing the washing; competitive about dominoes and candid about wanting time off. Has a small errand for three rags. |
| Leon Saye | `school_yard` | A sign painter who cares about legibility, gets nervous over the first brushstroke, and would like an afternoon to paint the washing lines. |
| Oren Pike | `camp_bunker` | A former hotel night clerk who keeps track of bedding and enjoys company more than he readily admits. Mavis's longtime domino opponent. |

Use `talk mavis`, `talk leon`, or `talk oren` in their rooms. Their habits,
greetings, daily routines, histories, and relationships are authored individually.
They are appended after existing residents so saved respawn positions stay intact.

Character-specific personal threads cover these neighbors and the four annex
residents. Nell discusses mystery endings with Rosa; Rosa talks about letting
people choose their own fit; Dev tells on himself about his parts labels and lost
pencil; Kit admits to resenting the early slug round. The new neighbors each have
an everyday thread and a private memory. Follow-ups allow sympathetic replies or
polite disagreement, and remember where each listener stopped. Private memories
use the existing rapport threshold and stay out of generated-dialogue context
until that listener earns it. A reply that reaches the threshold can immediately
offer the newly available memory.

Authors can add `personal` branches to a `Soul`, using `personalStory()` in
`src/world/people/personal-story.ts`. Write a specific question, opening,
listening response, disagreement, acknowledgment, and a follow-up with its own
responses. Lines are unquoted here; the conversation renderer adds the speaker
and quotes. These stories are registered by template, so an unrelated NPC cannot
inherit them from a similar name or occupation. Named characters use their authored
personal topics instead of fresh generic anecdotes. Saved profiles remain intact,
and previously started generic conversations can still be finished by their listener.

### Focused conversations across the world

There are now 38 authored personal threads across 23 characters. The city and road
collections cover Iggy and Teo downtown, Walt and Selma on the east side, Gus and Pip
in the hills, Remy aboard Nanoose, Itzel with the Column, Adelaide and Delia in the
Gorge, Dot at the Starlite, and Hester at Cedar Vale's weir. Subjects draw on their
actual work, possessions, and relationships. Walt has two different follow-up paths
through his cribbage conversation.

Only one personal thread is suggested at a time. Named characters no longer receive
generic weather or friendship filler alongside their written options. Exhausted
questions leave their main menu; jobs and newly unlocked replies remain available.
Unnamed conversations offer at most five options, and do not pull in the generic
small-talk pool merely to fill space. An available authored question can still be
typed exactly even when another personal thread occupies the suggested slot.

Four continuations recall the listener's specific answer: Teo's wrapping and labels,
Selma's crossword hints and disagreements, Adelaide's handwriting and drafts, and
Hester's notes and corrections. A `continues` record names a source topic and path,
with an opening for each stable response ID. Entering a path or leaving early does
not count as answering. Replies persist per listener; stale choices cannot rewrite
them. Older saves without a recorded reply do not get an invented answer. Generated
dialogue receives only the callback that belongs to the current listener.

Nell, Teo, Pip, and Dot share real places they go for a break once rapport permits:
the School Kitchen Garden, Tom McCall Waterfront Park, Hoyt Arboretum, and Mile 40
Rest Stop. These answers identify actual world destinations, add them to the
listener's map, and offer usable directions. Ask where they go to clear their head.
Strangers are not shown the destinations in menus or generated-dialogue context.
The old generic walking story is no longer assigned or offered afresh.

Use `npm run dialog -- coverage` to see coverage and gaps by zone, or append a zone
ID such as `oldtown`. This includes all placed authored characters, not only `Soul`
records. `show <id>` includes personal branches and callback variants. `check`
validates destination IDs, duplicate saved intent IDs, follow-up responses, missing
callback references, privacy boundaries, and unreachable continuation cycles.

[South Beach and Willapa Bay](SOUTH-BEACH.md) adds Mina Solis and Cal Danner at
Grayland Beach, Ellis Venn at Tokeland Marina, and Ruth Belden at Bay Center.
Their eight personal threads connect daily work, boundaries and friendships to
real local destinations. Two errands, cooking and repair services, and paired
camp conversations give the new stops practical reasons to visit.

### Overheard NPC conversations

`src/engine/npc-conversations.ts` contains twelve short exchanges for specific pairs
in relevant places: Mavis and Mara at the pump, Leon and the tailor in the yard,
Oren and the stationer in the bunker, and other coworkers along the road. Each
reply belongs to its opening, rather than being selected independently. Both
speakers must be present, awake, mutually nonhostile, and free to talk. Someone
bound, frightened, fighting, or already talking with a player is not recruited.
When a pair has no authored exchange, only applicable conditions such as actual
rain, wind, injury, or browsing a trader's stock provide small talk; otherwise
they remain quiet.

Room-wide ambient memory tracks action/exchange IDs and quoted wording as well as
rendered text. Changing the speaker's or listener's name cannot bypass repetition
suppression. Both participants use the speaker cooldown, and the room keeps up to
32 recent entries so a busy room cannot discard a line after only eight messages.
This memory survives reloads; required gameplay messages are not suppressed.

Optional chatter tapers with real time without player input: after two minutes,
the room allows at most one ambient action or exchange per 30 seconds; after five
minutes, one per 90 seconds; after ten minutes, one per three minutes. Commands
and arrivals restore the usual pace without clearing duplicate or speaker
cooldowns. An active player keeps a shared room lively, but NPCs still pace
unsolicited remarks aimed at an idle companion. NPC speech cannot renew player
attention. Attention survives saves; older saves get a fresh grace period.
Tune these steps with `minds.ambientIdleTiers`. Direct replies, movement, combat,
and actual item transfers continue normally.

## Incidental encounters and saved worlds

Observing may bring a new person into view. Shouting may attract hostile people.
Candidate types depend on settlement, road, industrial, waterfront, wilderness,
and ruin characteristics from area tags and environment properties. Safe areas
exclude hostile arrivals; existing encounter cooldowns, route checks, and visitor
limits still apply. Disabled types and types already present are excluded. A
second incidental trader is excluded while a living trader is present, keeping
`list` and `buy` unambiguous.

New regular spawners are appended after existing spawners. Saved population and
respawn keys retain their indices, and the new entries initialize when the area
next advances. Appearance, skills, possessions, and relationships remain stored on
NPC instances.

The original definitions and placements live in `src/engine/npc-expansion.ts`;
the twelve additional human types live in `src/engine/npc-frontier.ts` and are
registered by the same catalog. Incidental
selection lives in `src/engine/npc-encounters.ts`. The catalog, appearance tables,
world assembly, and observation/shouting actions register those definitions.

## Conversations about witnessed encounters

`src/engine/encounters.ts` records kills, knockouts, butchering and skinning that a
human NPC actually sees involving a player. Combat and carving supply structured
facts before a victim or consumed carcass disappears. Unseen events, sleeping
witnesses and events in darkness do not become first-hand accounts.

Each NPC retains at most eight encounters for 48 game hours. Accounts distinguish
watching, attacking, taking a hit, an animal fighting back, an ally being killed,
and the actual meat yield. Party XP alone does not make someone a participant.
Location, surface and weather are captured at the time, so moving elsewhere or
changing weather cannot rewrite the story.

The latest relevant encounter can become a conversation option, an opening, or an
answer to a direct question about the fight, hunt, butchering or skinning. Replies
combine those facts with the speaker's involvement and relevant local detail.
Nonlethal outcomes never describe the target as dead. NPC-to-NPC exchanges also
use these memories; a listener only claims to have witnessed an event if they
hold the same first-hand memory.

Optional comments are more likely from participants, share ambient cooldowns and
the existing idle taper, and remember whom they have already told. Prose selection
uses a separate stable selector, never the combat or loot RNG. No game master call
is needed.

## Who belongs to whom

Relationships between people in the world are written in `src/world/people/bonds.ts`, one entry for each pair, with
both sides. `weaveBonds()` records the tie on both of them (`Backstory.ties` in `src/engine/dialog.ts`: who, how, their
character `id`, what `kin` they are, and whether it's `strained` or a `rival`), and adds to both conversations:

- each can be asked about the other, in a question that doesn't give away the answer;
- once one has told you their side, the other has something to say about it (`met`);
- some have a message to carry (`word`). You offer, deliver it, and bring back what was said.

Their lines are about the person and the past, never how they are today, because a player may just have changed that.
`KIN_BACK` says what each side has to call the other, and `test/bonds.test.ts` carries every message end to end.

The people in `kinfolk.ts` were written because somebody was already waiting for them, or hiding from them: Winnie's
grandson, the family Hob sold a false map to, the sister of the man Dominic killed. They're placed after everybody
else, markets included, so saved worlds keep their places. Add new ones to the end of that file, with a bond.
`more-stories.ts` and `stories-further.ts` give personal stories to people written before there were any.

The second half of the pairs is in `bonds-further.ts`: the last of the older people, and the people out in the towns
who are known by a trade ("the dispatcher", "the mill boss"). Those keep the trade in rooms, jobs and on the map, and
each has a name in `called.ts` that you can ask for. Once a player has it (flag `name:<id>`), that's what stands in
front of what they say, and `talk sandoval` finds them. In their own lines, narrate them by trade ("The dispatcher
looks both ways"); other people can use the name. Older notes that say, for example, "the curator at OMSI" are matched to
the right person in `ALSO_SAID`.

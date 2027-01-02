# Rebuild

A text-based online game, part MUD and part tabletop RPG, set in the near future a
few years after a collapse. Players connect through a terminal in the browser
(SSH is planned), pick a starting region, and explore, scavenge, trade, hunt and
fight together. The tone is closer to an old-school fantasy adventure than to
hardcore survival: needs are gentle, NPCs knock you down rather than kill you,
and most mechanics reward playing with friends. The world is made of **areas**
that remember what happens in them: a raider you tie up and leave stays there,
starves after a few game days, and rots to bones next to their gear. Everything
runs on a deterministic rules engine; an LLM **game master** for free-form
actions comes later, behind a clean interface.

## Quick start

You need Node 22.19 or later. `cf dev` runs the Worker and both Durable
Object classes locally, so no Cloudflare account is needed.

```sh
npm install
npm run dev            # cf dev, serves http://localhost:8787
```

1. Open http://localhost:8787, pick a name and password (a new name creates a character), then pick a starting region.
2. To play a second character, open a second browser window in private/incognito mode (the session is kept per tab) and log in with another name.

Optional recovery emails, welcome messages, and password resets use Resend. See [email setup](docs/EMAIL.md) for the verified sender and API key configuration.

Checks:

```sh
npm test               # vitest: engine, weather and OpenStreetMap import tests
npm run typecheck      # tsc --noEmit
npm run profile:startup # build and profile Worker startup locally; see docs/WORKER-STARTUP.md
npm run smoke          # two-player end-to-end check; needs `npm run dev` running
```

## Things to try

A short session for two players, Ana and Ben, both starting in **Old Town**:

1. `look`, `score`, `inventory`. You start with food, water, a bandage, a knife and 15 scrap. The status bar shows HP, food, water and energy.
2. `talk tom` and `talk survivor` in Camp Square for rumours. `list` to see the trader's wares.
3. Ana: `group invite ben`. Ben: `accept` (or `group accept`), then `follow ana`. Ben now moves when Ana moves.
4. `north` to the Pump House Yard. `talk mara`, then `accept` to take on "Rats in the Pump House".
5. `down` into the pump house cellar. `attack rats` together: allies hitting the same target get a teamwork bonus, and the whole group gets kill credit and bonus XP. Swarms come back every few minutes until you have cleared three. If someone is downed, the other can `revive` them or `bandage` them (bandaging someone else heals more).
6. `up`, `talk mara` to turn in. She then offers "Clean Water": `search` around for rags, and `craft filter` needs both of you in the same place.
7. Back in Camp Square, `down` into the bunker. `claim locker` for your group, `put beans in locker`, and `sleep` (sleeping indoors restores energy faster). `wake` when rested.
8. `up`, `east` to Main Street, `south` to the Farm & Feed Store. `get grain`, then `tame chicken`: a tamed chicken lays eggs over time. `get rope` while you're there.
9. `east` into the fields to hunt rabbits and deer. Hunt them all and the fields stay empty for a while.
10. From Main Street, `east` to the Overpass. Raiders attack on sight. `subdue raider` knocks one out; `tie raider` with the rope. The roller shutter `east` needs two group members, and so does hauling the generator inside (`get generator`).
11. `shout` (heard in neighbouring areas), `tell ben ...` (anywhere), `mail send ben Supplies: meet at the bunker` (kept until read), `who`, `news` (world plots), `weather`, `time`.
12. In River Landing, `talk to ferryman` and answer with numbers. Bring him two coils of rope for a free ferry pass, then go `south` by boat to the marsh. `work` a shift at the fish market, `value hide`, `sell hide`, `barter pipe for rope`.
13. `regions`, then `travel riverside` to fast travel to the River Landing. It costs energy and food, is blocked mid-fight, and has a 30 minute real-time cooldown.

## Commands

| Group | Commands |
|---|---|
| Moving | `n` `s` `e` `w` `ne` `nw` `se` `sw` `u` `d` `in` `out`, `go <dir>`, `flee`, `regions`, `travel <region>` |
| Looking | `look` / `l`, `look <thing>`, `look in <container>`, `observe` / `watch`, `score`, `inventory` / `i`, `quests`, `weather`, `time`, `news`, `credits` |
| Talking | `say` / `'`, `emote` / `:`, `whisper <name> <msg>`, `shout [msg]` / `yell [msg]`, `tell <name> <msg>`, `who`, `mail`, `mail send <name> <subject>: <msg>`, `mail read <n>`, `mail delete <n>` |
| Items | `get <item> [from <container>]`, `get all`, `drop`, `put <item> in <container>`, `give <item> to <name>`, `wield`, `wear`, `remove`, `eat`, `drink` |
| Fighting | `attack` / `kill <target>`, `subdue <target>`, `tie` / `untie <target>`, `bandage [name]`, `revive <name>`, `pvp on` / `pvp off`, `flee` |
| Together | `group`, `group invite <name>`, `group accept`, `group leave`, `follow <name>` / `follow stop`, `claim locker` |
| People and animals | `talk <npc>`, `ask <person> about <topic>`, `accept`, `list`, `buy <item>`, `sell <item>`, `tame <animal>`, `pet <animal>` / `pat <animal>` / `stroke <animal>` |
| Survival and making | `search` / `forage`, `rest`, `sleep`, `wake` / `stand`, `recipes`, `craft <thing>` |

Change your character's name with `rename Briar`, or tap your name in the header
to start the command. Names use 2–24 letters, numbers, spaces and `. _ - '`.
Your progress, inventory, pets, crops, bases, relationships, mail, and party stay
with you. Previous names remain reserved and still work for signing in (with
the same password), tells, and mail. See [character names](docs/CHARACTER-NAMES.md).

The web [Pack and shop panels](docs/INVENTORY-AND-SHOPS.md) provide direct buttons
for equipping, stowing, retrieving, and moving items between bags. Shops have
searchable Buy/Sell/Cart views and payment selectors. Text commands still work.

Anything the parser doesn't know goes to the game master: Claude Haiku, which
answers with effects the engine checks and applies (it sets the odds, the engine
rolls the dice). With no API key, or once the month's budget is spent, a polite
offline fallback answers instead. The game master can also bring someone in
(a scavenger drawn by a shout), set consequences that land hours later, and
now and then set a small scene when you arrive somewhere that has been empty
for a long time.

Word gets around. People who see you hurt someone harmless, fight off raiders or
help out remember it, and the story reaches the rest of the neighbourhood within
the hour (big things travel further, more slowly). Strangers who've heard of you
greet you, or eye you, accordingly.

People remember deals. Say "I'll bring you two firewood tomorrow" to someone and
they'll hold you to it: a reminder near the deadline, thanks when you deliver,
a grudge if you don't. Friendly traders lend money (`ask <trader> about a loan`),
someone you fed when they were starving owes you a favour, and `ask <npc> about
deals` shows what's open between you.

Fights have range and cover. Melee needs you up close; guns and bows work from
a distance, each best at its own range. `cover` (or `take cover behind the cars`)
gets you behind something solid, `advance` and `retreat` change the distance,
guns hold a magazine (`reload`), arrows can be picked up again, `switch` goes back
to your last weapon, and a light weapon in your off hand (`wield knife in off
hand`) gives an extra strike. Gunshots are heard next door, and some raiders
and guards carry guns. While you fight, the Pack panel shows each opponent's
range and cover. Look after your weapons between fights: blades go dull, guns
foul and jam, and bowstrings fray, so `sharpen knife` (whetstone), `clean pistol`
(gun cleaning kit or oil) and `wax bow` (bowstring wax).

Crafting isn't limited to the recipe list. Describe what you want to make,
`craft animal hide blanket`, `craft nail-studded club`, `craft bone charm called
Lucky`, and the engine works out what kind of thing it is, which of your
materials and tools it needs, and its stats. The game master then names it and
gives it a small, balanced twist.

Follow-up questions: when the game asks something like "Bandage whom?" or "Go where?",
just type the answer ("Ash", "north"). Typing another command instead runs that command,
and `cancel` drops the question. "bandage my wounds" and "bandage me" target yourself.
Hit points are always whole numbers.

Field gear includes disposable lighters, refillable brass Zippos, lighter fluid,
paracord, fishing hooks, replacement radio batteries, and FRS, GMRS, VHF ham,
HF ham, CB, and receive-only weather radios. Search tables, trader stock, and
selected enemy loot pools include the new gear. Existing wandering traders gain
the expanded stock without resetting quantities already sold. Empty Zippos stay
in inventory: `refill zippo` consumes one lighter-fluid refill. Paracord works as
a binding tool. `craft fish hook` uses wire and a blade (kept), then
`craft fishing tackle` uses a hook and paracord to make a fishing line. The original
`craft line` recipe still works.

Try `radio frs`, `radio on`, `radio tune 4`, then `radio say Meet at the bridge`.
`radio` offers a selection menu; `use <radio>` selects that set. `radio power low`
trades range for battery life, `radio power high` restores full power, and
`radio battery` consumes one replacement battery. `radio scan` estimates range;
`radio listen` on a weather receiver reads the local weather report. `inspect frs`
shows the catalog specifications before buying.

Carrying a radio adds a collapsible **Radio** panel with set selection, channel tuning,
power, listening, scanning, battery replacement, and a message box. Every control targets
the displayed set by identity, including duplicate radios. Receive-only sets hide transmission
and power controls; disconnected, stale, busy, and incapacitated controls are disabled.
Draft messages survive status updates. The radio and pickup panels share a scrollable space
above combat, preserving the command line and transcript on small screens.

Autocomplete offers the selected set's valid channels after `radio tune`, `radio tune channel`,
or `radio tune to channel`, and appropriate power settings and subcommands. It leaves radio
message text alone. `radio tune channel 3` and `radio tune 3` both work.

Radio broadcasts reach awake, online players with an accessible, switched-on,
charged set tuned to the same band and channel. FRS and GMRS share personal
channels; ham VHF, ham HF and CB use separate channel groups. Distance, transmitter
power, item quality, elevation, forest/building cover, wall material, and weather
affect reception. Weak signals lose words to static. Speaking into a radio reveals
concealment. Settings and battery charge persist through reconnects and travel;
transmissions have a three-real-second cooldown. `tell` remains direct player chat.

Wandering traders, Mara, and Old Tom now operate real GMRS sets, initially on personal
channel 1. In active areas, traders advertise their location, sentries check in, and injured
or hungry operators can call for help. Matching broadcasts reach other active areas through
the same distance, weather, and terrain model as player transmissions. NPCs respond on the
next tick to signals they can receive; friendly contacts recognize you, strangers are cautious,
and NPCs with grudges refuse help. Static can obscure the words they respond to. Conversations
are remembered without awarding opinion or skill points. Replies are throttled, ambient
broadcasts rotate wording, and NPC transmissions never trigger automatic reply loops.
Operators spend battery charge and stop when their set is flat, lost, inaccessible, or switched
off. Existing operators receive their initial set once; stolen radios do not regenerate.
This is ambient interaction, not a new quest system: a distress call reflects actual needs.

This is a gameplay radio prototype: ranges and channel presets are balance values,
not real equipment specifications. Charge is spent on transmissions only. Weather
receivers use the existing local weather report; there are no always-on background stations,
repeaters, antenna deployment, idle battery drain, or ionospheric propagation yet.
Terrain loss currently uses the sending and receiving areas, not every intervening
ridge. Distances use distinct map coordinates where available; otherwise connected
exits supply a route estimate, with optional `distanceKm` overrides. Disconnected
areas without coordinates cannot exchange broadcasts.

`terrain` (or `environment`) describes the area's terrain, biome, tree cover,
building density, water cover, elevation, and building type/material/condition/floors.
Regions provide defaults and areas override them. Every authored area has a profile;
generated areas and old area definitions receive compatible defaults. These values
are approximate game-world descriptions and provide shared inputs for future
travel, shelter, weather, and survival mechanics.

Autocomplete filters item suggestions by action: `wear` offers armor and wearable
gear, `wield` offers weapons, and `equip` offers usable equipment of either kind.
Already equipped items appear under `remove`; occupied bag and belt slots aren't
offered for wearing again. `eat` and `drink` have separate lists and omit empty
containers. Aliases such as `put on`, `don`, and `sip` use the same filters. Duplicate
items keep their original numbering, and Tab won't fall back to unrelated names
when a filtered list has no matches.

Animal contact: `pet dog` can earn personal trust, provoke a bite, or frighten the
animal into fleeing. Survival skill, personality, mood, fear, and remembered
mistreatment affect the result. Friendship persists without granting ownership;
`tame` remains a separate action. Petting attempts cost one energy and have a
five-game-minute cooldown per animal; repeated friendly contact does not farm skill XP.

Noise: `shout` or `yell get away` can scare wildlife, alert nearby enemies, or draw
an occasional new enemy through an open exit. Enemy hearing affects detection.
Shouting reveals concealment, but friendly and owned animals are left alone and
safe areas prevent unprovoked attacks. Animals already in sight can still be hunted
on safe ground and may defend themselves; players and human NPCs remain protected.
Messages still reach neighbouring areas on every shout;
world reactions have a shared ten-game-minute cooldown.

Observation: `observe`, `observe around`, or `watch` costs two energy and can spot
concealed figures, expose an item on the ground, or notice an arriving NPC. Perception
and light affect discoveries; items use the same limited, level-scaled loot pools
as searches and offer pickup/inspect buttons. `observe dog` still examines that
specific target. Active observation requires a break from combat and has a saved
five-game-minute cooldown. Incidental arrivals share a thirty-game-minute cooldown,
respect blocked routes and population limits, and track visitors wandering elsewhere.

Trading: when a trader takes several currencies, selecting an item opens a numbered,
tappable payment menu with prices and your balances. Nothing changes hands until you
choose. This also covers sale proceeds and barter differences or change. Use
`buy belt pouch with scrap`, `sell hide for cash`, or `barter rag for rope with 9mm rounds`
to specify the currency directly. Automatic payment is an explicit menu option
(`with auto`) that can combine available currencies. `cancel` leaves without trading.
Bulk purchase quotes include rising prices as stock falls; purchases use only the
chosen currency and stop when it runs out. Stock and funds are checked again on selection.

Side quests: `quests` and conversations with the giver show current objectives,
reminders, and where to report back. One-off visit objectives count places already
recorded in your travel history, including when accepting a quest or recovering a
saved game. Reaccepting a stale offer never resets active or completed progress.
Collected items must still be carried at hand-in; kill credit starts with the quest.

Trading missions: named traders offer six wholesale orders between Portland, Troutdale,
Pendleton and Walla Walla. Pay for a real lot from the seller's stock, then sell intact goods
to the named buyer for the quoted price. Each order is personal and one-time; missing goods
can be replaced. `abandon <mission>` confirms closing a mission without a reward or refund,
leaving your goods and other party members' missions alone. The Journal also has an Abandon button.
Use its star button or `focus <mission>` / `unfocus <mission>` to keep chosen jobs at the top;
stars persist across reconnects. Definitions live in `src/world/trade-missions.ts`.

The Sealed Trailer asks you to inspect its interior, even if someone else opened or
looted it: `east`, open it if needed, `in`, then `out`, `west`, `talk cook`.
Go By Train requires both visiting the clock tower and the sign actually being lit.
The `world_flag` objective type records those shared world changes; completed old
quests keep their rewards. Dialogue validation checks that offered quests have a
reachable hand-in response, and lifecycle tests cover every quest's reward path.

Ask people about the places and problems around them: `ask mara about water`,
`ask tom about supplies`, or `ask ferryman about fare`. Use `about topics` to
see what they know. Their advice can change after shared repairs or completed
jobs. At the chapel, `read notices` points you toward a repair: bring a pipe
to the bell tower, `repair bell`, then `ring bell`.

NPC ambient actions remember recent lines and rotate social partners. Greetings,
trader calls, idle behaviour, and other spontaneous messages are spaced at least
45 real seconds apart per NPC and 5 seconds apart across the room. Recent room
messages also suppress identical lines from NPCs with the same description.
These cooldowns and recent choices survive saves; actors keep their narration
memory when they move. Pickups, movement, and combat still report their outcomes.

Waiting, resting, eating, cooking, and conversations use recent-choice
memory for variety. Authored dialogue still respects its mood and quest conditions,
and single-line clues remain available when asked again. Prose choices use a
separate deterministic stream from gameplay rolls. Narration history is bounded
to 24 channels with three recent choices each; room history keeps eight messages.
Ambient timing can be tuned in `config.ts` under `minds`.

Food finds include vegetable soup, peaches, sardines, oat crackers, peanut butter,
trail mix, dried apples and field rations alongside beans. `find food` searches
for whatever is edible locally; shops and relief caches carry a mix too. Soup
and peaches help with thirst, while dry snacks and salty fish make you thirstier.
Try `buy soup`, `eat trail mix`, or `harvest potatoes` at the South Park Blocks
gardens, then `cook potato` at a fire for a more filling meal.

`cook recipes` (or `recipes cooking`) lists multi-ingredient meals, batch sizes,
and any missing ingredients. Try `cook bean stew` with beans, a potato, and filtered
water, or `cook apple porridge` with grain, dried apples, and filtered water.
Ingredient lists work too: `cook beans and potatoes`, `cook fish with potato`,
or `cook peanut butter and crackers`. These select a matching recipe and still
require its full ingredient list. If several meals match, the game lists them
so you can choose by name; nothing is consumed until a single recipe is selected
and all its ingredients are available.
Fish chowder, camp hash, and peanut oat cakes round out the first recipes. Each
batch makes two separate servings to eat, give away, or store. Cooking requires
a fire and checks the whole recipe before using anything; ingredients come from
your inventory, any bag you carry, then loose supplies on the ground. `cook all` still
cooks individual raw foods, leaving meal combinations for you to choose.

The [everyday catalog](docs/EVERYDAY-CATALOG.md) adds eight pantry foods, six
prepared meals, six clothing layers, three specialized bags, and three hand
tools. Try `cook lentil potage`, `craft hand trowel`, or `wear forager satchel`.
Six cooking and twelve crafting recipes make the additions usable with existing
supplies; shops and search tables provide them throughout the world.

The [homestead catalog](docs/HOMESTEAD-CATALOG.md) adds ten growable crops and
their harvests, ten garden meals, three cooking vessels, three bedding choices,
and three writing tools. Try `plant carrot seeds`, `cook squash lentil stew`,
`boil water` with a mess tin, or `write meet at the garden` with a pencil.

The consumables catalog adds 58 drinks, brewing supplies, and medicines:

| Kind | Examples |
|---|---|
| Soft drinks | Cola, diet/cherry cola, grape/orange/lemon-lime/cream soda, root beer, ginger ale, juice, sparkling water, sports drinks |
| Coffee and tea | Canned coffee/latte, cold brew, energy drinks, coffee beans/grounds/instant, black/green/herbal tea |
| Beer and cider | Lager, pilsner, pale ale, IPA, stout, porter, wheat beer, amber/sour ale, dry cider |
| Wine and spirits | Red/white/rosé/sparkling wine, bourbon, rye, Scotch, gin, vodka, light/Jamaican rum, tequila, brandy |
| Medicines | Acetaminophen, ibuprofen, aspirin, naproxen, loratadine, cetirizine, diphenhydramine, calcium carbonate, bismuth subsalicylate |

Shops stock these supplies; local search tables put drinks in shops and cafés,
alcohol in bars and breweries, and medicine in medical locations. Raider loot
can include cola, lager, or ibuprofen. `brew recipes` includes six hot-drink recipes: one
ingredient serving plus filtered water makes two cups at a fire. Ingredients
can come from your pack, any bag you carry, or the ground. Try `brew coffee beans`.

Eleven additional energy supplies include bottled sweet, green, peach and mint
teas, three energy drink flavours, three protein shakes, and caffeine pills.
Sweet tea restores 22 energy, 32 thirst and 5 HP per bottle at common quality.
Protein drinks replenish hunger, thirst and energy without caffeine; mint tea
is also caffeine-free. These supplies appear in shops and local scavenging,
with sweet tea, green tea and chocolate protein drinks in starter trader stock.

Energy snacks add honey, peanut and berry granola bars, fruit-and-nut and
chocolate energy bars, chocolate bars, peanut butter cups, caramel chews, fruit
gummies, peppermints, lemon drops and sour candies. Bars restore 18–32 energy;
sweets restore 12–20, with smaller hunger benefits. These lightweight foods have
no caffeine effects and follow the usual quality, energy cap and overeating
rules. Find them in food searches or trader stock; starter traders carry granola
bars, energy bars and peppermints.

Caffeinated drinks and pills restore energy and briefly improve search; another caffeine
serving while that effect is active causes jitters. Herbal tea gives gentle
energy recovery. Medicine effects are fictional game abstractions, using game
servings rather than real doses: temporary pain relief, allergy relief, or a
settled stomach. Matching medicine effects do not stack or waste supplies, except caffeine pills
can be used again for energy with the usual jitters; diphenhydramine
also causes drowsiness. These packaged medicines do not repair wounds or cure poisoning.
Alcohol generally restores 8 energy per serving, including existing saved bottles and
craftable brews. It still causes capped, temporary impairment, and spirits
increase thirst.

Drinking while already hydrated (thirst at 10 or below) starts a hidden
20-game-minute bathroom timer. More drinks do not reset or stack it. When due,
a private reminder and neutral status ask for `urinate` or `pee` before ordinary
travel continues. That single quiet action clears the need without changing
stats or adding a cooldown. Fleeing danger remains available. The timer survives
saves, area travel and logging out; it never adds damage or debuffs. Both the
hydration threshold and delay are configurable under `needs`.

Wine bottles have four servings and spirits eight; medicine packs have four,
brewing supplies six. `look`, inventory, and use messages show the contents left.
Drinking one serving reduces the bottle's weight and value. Empty liquor/wine
bottles remain but cannot be drunk; exhausted medicine and ingredient packaging
is discarded. Contents survive dropping, trading, bags, saves, and area travel.
Scavenged bottles have a 35% chance of being partly full; shop bottles start full.

The [apothecary and brewing expansion](docs/APOTHECARY-AND-BREWING.md) adds
24 items and 18 recipes: eight craftable remedies, six ingredients, three reusable
tools, four fermented drinks, and three distillation products. Start with
`recipes medicine`, `brew recipes`, or `distill recipes`. Remedies can cure selected
statuses or grant timed benefits with side effects. Fermentation takes game time
and persists in a crock through saving and travel; use `brew status` and
`brew collect` to manage batches. The still requires a fire. Existing and new
specialist merchants stock supplies, and searches can turn them up.

Nourishing food restores energy too: beans +12, trail mix +14, field rations +20,
and cooked meals +14–22 (before quality bonuses), capped at 100 energy. Old saved
food gets the benefit as well. Eating when already full (hunger at or below 20,
the configurable well-fed threshold) has a 40% chance of costing energy instead:
at least 5, or half that food's energy benefit rounded up. Drinks are exempt;
the meal that brings a hungry player to full is not penalized.

Energy also returns while you manage inventory, browse shops, read, wait, or have
conversations, including numbered replies. Quiet activities recover 30 energy per
game hour by default, measured by elapsed time rather than clicks. After eight game
minutes without commands, the existing idle recovery applies too. Movement, work,
and searching interrupt quiet recovery; active combat and careful searches block
it. Resting and sleeping remain faster. Quiet activity does not reduce hunger and
thirst the way being idle or logged out does.

While recovering, HP and energy bars shimmer and show “↑ recovering”
when their net recovery rate is positive. Full stats and blocked healing stop
the indication. Reduced-motion settings retain the label and outline without
animation.

Search finds and bonus enemy loot can be **common, fine, superior, exceptional,
superb, or legendary**, in ascending order.
Grades improve relevant stats: weapon damage, armor protection, medical healing,
food and water benefits, durability, and bag capacity. Existing beneficial effect
chances rise and harmful effect chances fall; unsafe food can still make you sick.
`look fine knife` or `look superior soup` shows the actual stats, and traders pay
more for better grades. Names, inventory actions, saves, and area transfers retain
the exact item. Simple cooking preserves its grade; multi-ingredient meals keep
their recipe stats and use lower-grade ingredients first within your inventory.

Quality odds interpolate from level 1 to level 20, then stop increasing:

| Player level | Common | Fine | Superior | Exceptional | Superb | Legendary |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 88% | 10% | 2% | 0% | 0% | 0% |
| 20+ | 35% | 35% | 24% | 4% | 1.8% | 0.2% |

Superb items add +4 weapon damage/armor protection, scale food, hydration,
energy, durability, and bag capacity by 1.75×, and have 3.2× base value.
Legendary items add +5, scale those benefits by 2×, and have 5× base value.
Healing items gain +8/+10 to their healing roll respectively. Beneficial effect
chances improve and harmful chances decrease, but unsafe food remains risky.
The odds above apply to eligible discovered items; alcohol and medicine packs
retain their fixed gameplay potency. Saved grades are never rerolled.

Search rolls also gain 0.25 per level after the first, capped at +5; local find
tables and depleted pools still apply. Raiders keep their ordinary belongings
and have a 35–65% chance of one bonus item. The credited players' average level
before kill XP determines that shared drop, rolled once on death. Uncredited
deaths, starvation, and owned NPCs don't generate bonus loot. Ordinary shop
stock, crafting, currency, and material stacks aren't randomly upgraded.
Tune the curves under `loot` in `config.ts`, grades in `quality.ts`, and enemy
drop choices in each NPC template's `npc.loot` list.

## NPCs, principles, and relationships

NPCs remember players and other NPCs by identity, including attacks (even misses),
gifts, and conversations. Each NPC stores opinions of up to 32 people and six recent
memories per person; these survive area transfers and saves. New individuals start
with their own memories. `look <npc>` explains their principles and attitude toward
you; room colors and the combat picker use that same personal attitude.

Peaceful NPCs avoid hurting others, honorable ones use nonlethal retaliation,
pragmatic ones weigh fighting against escape, ruthless ones fight lethally, and
animals act on instinct. Personality and template preferences choose fleeing,
guarding without striking, fighting to subdue, or lethal retaliation. Guards gain
real defense and parry bonuses; fleeing NPCs use available exits and guard themselves
when trapped. Existing player knockout protections still apply.

| New NPC | Encounter | Response to being attacked |
| --- | --- | --- |
| Highway bandit | Jack-knifed Truck | Flees after an attempted robbery meets resistance |
| Rust Gang enforcer | Warehouse | Lethal retaliation with heavy equipment |
| Ash Circle zealot | Mall Atrium | Lethal retaliation |
| Rogue checkpoint sentry | Water Tower top | Fights to subdue |
| Wild boar | Reeds | Territorial attack |
| Field medic | School Gym | Guards and parries without striking |
| Wary drifter | Starlite Motel | Flees, or guards when trapped |
| Freelance mercenary | Motel Roof | Fights to subdue |

`give <item> to <npc>` can improve their opinion based on the gift, their needs and
personality. Enough appreciated gifts can turn a neutral NPC friendly. Gifts have
at most one chance to improve opinion per giver every 30 game minutes, and an NPC
refuses gifts from a current opponent or someone who attacked them within the last
24 game hours. Friendship affects that person's treatment, not everyone's. Existing
NPCs gain role/template defaults without requiring a save reset. `@mind <npc>` also
shows their principles, relationships, and remembered events.

## Progression and world interaction

### Stats, skills, and concealment

`skills` shows twelve proficiencies: melee, marksmanship, athletics, survival,
crafting, cooking, medicine, stealth, sleight of hand, lockpicking, perception, and hearing. Meaningful actions
earn three practice points on success or one on failure, at most once per skill
per 30 game seconds. Empty searches, invalid commands, hiding alone, and attacking
helpless targets do not train the relevant skills. Skills range from 0–10;
each rank takes more practice than the last and awards 10 character XP.

Combat trains strength or agility, travel and rushing train endurance, crafting
trains strength, and observation/survival/cooking/medicine train wits. Stealth
trains agility. On each character level, the most-practiced eligible stat rises
by one (cap 30), and the practice tally resets. Multi-level rewards distribute
growth using those tallies. Old saves with no history default to endurance.
The usual +4 maximum HP per level remains, with another +2 for each endurance
point, and leveling restores health. `stats` shows the current practice tally.

Skills affect outcomes: weapon accuracy, defense/escape, search/tracking/fishing,
bandage healing, crafted gear durability, and cooked food/energy benefits.
New players start at rank zero. NPCs use the same system, with role-based senses:
guards are observant, and predators have especially good hearing. Saved NPCs
pick up these defaults without needing to respawn.

Try `hide`, `hide behind crates`, `sneak north`, `stalk deer`, `unhide`, `scan`,
or `listen`. Stealth and agility oppose each observer's perception and hearing.
Cover helps hiding; armor bulk and overloading make it harder. Observers already
targeting you are harder to shake. A successful hide can break an NPC's target;
sneaking checks both the departure and arrival areas, and followers must remain
concealed independently. Concealment lasts five game minutes; retrying takes
15 game seconds and costs energy. Detection results are remembered per observer
for 30 game seconds, so repeated observation cannot force free rerolls.

`sneak` on its own starts sneaking until something ends it: every ordinary move is
a quiet one, half again as slow, with a fresh roll in each new place. `stop
sneaking` ends it, and so do attacking, rushing, talking, searching, handling
items, resting, riding and long journeys.

A target gets a last perception check when a hidden player strikes. If it fails,
that one blow is a sneak attack: +3 accuracy, an extra roll of the weapon's
damage, and no parry or block. Striking reveals you, with two exceptions: a hit
with a silenced gun or bow, and a melee blow that kills or knocks out, if nobody
notices (the victim may cry out, and everyone else about gets a fresh check).
Talking, handling items, crafting, searching, ordinary movement (unless you're
sneaking) and rushing also reveal you. Idle raiders may conceal themselves; `scan` and
`listen` can uncover them. An unseen ambusher gives an anonymous warning before
its first attack. `rush north` moves noisily; `rush raider` adds attack accuracy
based on athletics. Both cost six extra energy and leave you at -2 defense for
one game minute. Safe-area and PvP restrictions still apply.

### Day and night

The existing accelerated clock now drives outdoor visibility: dawn 05:00–08:00,
daylight 08:00–17:00, dusk 17:00–20:00, and night 20:00–05:00. A full day takes
six real hours at the default 4× speed. `time`, room descriptions, and the header
use the same clock; outdoor phase changes are announced once, including after
an area wakes from storage. Night makes unlit outdoor searches harder and blocks
reading; light sources and fires restore visibility. Darkness hinders visual
detection but not hearing. Normal interiors keep their ambient light; explicitly
dark interiors still need a light at any hour.

### Understanding items

`what is cetirizine?`, `whatis cetirizine`, and `inspect cetirizine` explain an
item's description, game effects, contents, and usage before you buy it. Owned
or nearby items show their actual quality and remaining contents; otherwise the
command shows catalog information. Ambiguous names ask you to choose. Inspecting
scenery examines it and offers actions without executing a search or taking loot.

Scenery steps offer newly available actions as tappable numbered choices: pry a
trailer open, go inside, then search its cartons. At an open doorway, `search trailer`
shows what is visible and offers entry; inside it searches the shared pallet cache.
Repeating a completed step explains its current state without consuming another tool
use or replaying rewards. Scenery can link to a local exit with `entrance`; movement
still applies the normal access checks.

## Code layout

```
public/index.html        web terminal: login, region picker, status bar, WebSocket client
src/engine/              pure TypeScript rules engine (no Cloudflare imports)
  types.ts               entities, components, events, outcomes, host requests
  config.ts              every tunable number, with generous defaults
  content.ts             item and NPC templates, recipes, search loot tables
  quality.ts             discovery grades, level curves, item ratings and stat modifiers
  narration.ts           recent prose choices and room chatter suppression
  state.ts               AreaState: entities in one area, lookup, spawning, inventory helpers
  commands.ts            command parser and handlers
  combat.ts              d20 combat, knockouts, corpses, XP and shared credit, NPC turns
  sim.ts                 lazy time-based simulation: needs, energy, decay, wildlife, respawns
  quests.ts              local quests and world plots (data-driven state machines)
  gm.ts                  game master contract: effects, context bundle, validation and application
  gm-prompt.ts           game master prompt, output schema, cost and budget rules
  beyond.ts              hands lines a command has no room for to the game master
  lasting.ts             what the game master leaves behind: notes, changed places, long efforts
  captives.ts            people left tied up: hunger, feeding, blame
  engine.ts              public API for hosts: handle, tick, login, logout, arrive, initArea
  rng.ts                 seeded RNG and dice
  minds.ts               NPC personality, mood, drives and goals; autonomous movement and actions
  capabilities.ts        what items can do (blade, pry, fire...), read from templates
  economy.ts             prices, stock, scarcity
  shifts.ts              paid work at bars, farms, docks... (docs/WORK.md)
  dialog.ts              conversation engine, conditions and effects, generated back-stories
  characters.ts          authored characters (Mara, Old Tom, the ferryman, the cook)
  variety.ts, markup.ts  NPC looks and names; colour tags for output
src/worker/
  index.ts               Worker entry: /api/login, /api/regions, /api/region, /ws routing, static assets
  area-do.ts             AreaDO: one per area; entities, event log, sockets, transfers, alarms
  world-do.ts            WorldDO: one per game; accounts, sessions, locations, mail, plots, flags
  shared.ts              Env, config setup, game clock, stubs, server message types
src/world/world.ts       seed world: regions (zones) Old Town and Riverside, and their areas
src/data/weather.ts      procedural weather and the cached Open-Meteo adapter
src/data/places.ts       OpenStreetMap (Overpass) places turned into linked areas
scripts/import-osm.ts    npm run world:import: build a world file from OSM around a point
scripts/dialog.ts        npm run dialog: list, show, check, play or scaffold characters
scripts/playtest.ts      npm run playtest: every area x everyday commands, flags rough edges
src/world/validate.ts    world consistency checks (also @check in game)
scripts/smoke.mjs        two-player end-to-end check against `npm run dev`
test/                    vitest suites (engine, weather, places) and an Overpass fixture
docs/DESIGN.md           architecture and design
cloudflare.config.ts     Worker name, domains, assets, Durable Objects, vars (read by cf)
wrangler.config.ts       build settings only (minify, source maps)
```

## Hunting and cooking

In the Overgrown Fields: `hunt deer` tracks one down and strikes from cover; then `skin deer` and
`butcher carcass` (you need a knife). `search` outdoors for firewood, `build fire`, then `cook all`.
`fish` at the pump yard, river landing or old bridge. Plain-English variants work too ("stab dog",
"pick up the rope", "light a fire"); the list lives in `src/engine/synonyms.ts`.

## Fighting, objects and the terminal

- Pick a style with the verb: `stab`, `slash`, `bash`, `shoot`, `punch`, `kick`, or `throw rope at dog`.
  Slashes can cause bleeding (a bandage stops it), blunt hits can stun, armour resists some types
  more than others. `stance defensive` trades attack for defence. A bar over the prompt shows when
  you can swing again.
- The action bar has large tap controls: select an enemy, tap **Attack**, and tap again when
  its countdown clears. The combat row slides up for eligible targets and down when none
  remain; friendly NPCs alone keep it closed until you select or attack one. Hidden controls
  cannot receive taps or keyboard focus, and reduced-motion preferences disable the animation.
  **Next** switches targets without attacking. When your selected target dies, selection and
  combat repeat move to the most recent attacker still visible and eligible in this area.
  Attacks that miss also count. With no eligible attacker, or if a target leaves, hides, or
  is knocked out, repeat attacks stop until you choose again. Duplicate names never select
  a different NPC accidentally. Switching preserves your attack style and cooldown.
- **Repeat** (or `again` / `repeat`) retries the last action, including searches, cooking,
  gathering and item use. **Recent** remembers the last five distinct actions in this area
  and only shows those still applicable. Dead or departed targets, missing items, empty
  containers and consumables, completed scenery steps, and recipes without their supplies
  disappear on the next status update. Actions can reappear when their prerequisites return.
  Each tap sends one command; nothing attacks automatically. Controls wait for a fresh
  status after reconnecting or moving. `target <name>` selects an enemy; bare `attack`
  attacks that selected enemy. `target clear` clears the selection.
- `take second carcass`, `take all rags`, `drag carcass west`, `throw rag north`, `open backpack`.
  Heavy things suggest dragging; identical things stack in listings.
- Searches, scenery discoveries, observation finds, and defeated enemies open a pickup panel.
  `loot <corpse>` / `search <container>` also open it; bare `get` offers loose items nearby.
  Check individual items and tap **Take selected**, **Take all**, or **Take none**.
  Each row shows contents, description, source and weight, with your current carrying limit.
  Keyboard-only play uses `collect 1, 3`, `collect all`, or `collect none`.
  Unclaimed items stay on the ground or in their container. Pickup checks current access and
  capacity, so another player's pickup, a locked container, travel, or an old tap cannot take
  the wrong item. Heavy items remain available after a partial pickup. Explicit commands such
  as `get beans` and `get all from corpse` still take the items you named directly.
- NPCs have looks and sometimes names: `attack tall raider`, `talk to Wren`.
- Output is colour-coded (Theme button for light/dark). Tab fills a "Did you mean" suggestion,
  or completes commands and names here; press it again to cycle.

## Map and admin panel

The panel on the right shows a map of your current region: places you've been,
where you are now, exits labelled by direction, and "?" for exits you haven't
explored. Hide or show it with the **Map** button.

To get admin tools (heal, revive yourself, set vitals, give items, spawn, teleport,
advance time, reset an area), create a file called `.dev.vars` in the repo
(it's git-ignored) containing:

```
ADMINS=Will
```

Use your immutable account name (several names can be comma-separated), then restart
`npm run dev` and reload. An **Admin** section appears under the map, and the
`@` commands work in the terminal (`@help`). Only list trusted accounts; this
allowlist also controls the standalone **`/admin/`** dashboard. Deployed access
is configured by the `ADMINS` binding in `cloudflare.config.ts`.

The separate dashboard lists players, connection times, character details and
inventory, a periodically refreshed activity feed, and temporary or permanent
account bans. See [Administration](docs/ADMIN.md) for access and behavior.

## Living in the world

- `follow <name>`, `party invite <name>`, `wear backpack`, `stow all`
- `write <message> on wall`, `carve <words> into door`, `make sign <words>`
- `light torch`, `build fire`, `burn plank`, `warm up`, `burn area` (careful), `douse fire`
- `build barricade north`, `build lean-to`, `build snare`, `build workbench`, `dismantle <thing>`
- `wield plank` (makeshift), `repair knife`
- `trade` at a trader, `trade <player>`, `give <item> to <player>` then they `accept`
- `ask <person> about water` (or food, shelter, medicine, trade, danger, a place, someone here): true directions from the map, more if they like you
- `say hello` and someone answers; people who like you greet you by name when you come back

See docs/DESIGN.md section 12e for how each works.

## Configuration and tuning

Every game number (time scale, hunger and energy rates, knockout times,
cooldowns, wildlife growth, trade prices and so on) lives in
`src/engine/config.ts`. Override any of it without code changes through the
`CONFIG_JSON` var in `cloudflare.config.ts` (or `.dev.vars`), for example
`{"time":{"scale":8},"travel":{"cooldownMinutes":10}}`.

Other vars: `WEATHER` (`procedural`, the default, or `open-meteo` for real
weather), and `OLDTOWN_COORDS` / `RIVERSIDE_COORDS` (`"lat,lon"`) to pin the
starter regions to real places. See [docs/DESIGN.md](docs/DESIGN.md) for real-world
data, licensing, and how to import a region from OpenStreetMap.

## Design

The [workshop and pantry guide](docs/WORKSHOP-AND-PANTRY.md) covers 48 more weapons,
armor pieces, utility items, materials, ingredients, and meals, with 14 recipes.
The [crafting and gear changes guide](docs/CRAFTING-AND-MODS.md) covers making things
freely, fitting and improving gear, and how much each material yields.
The [outfitting guide](docs/OUTFITTING.md) covers lighter inventory weights, forty
additional items, layered protective gear, shields, and pad crafting.
The [expedition gear guide](docs/EXPEDITION-GEAR.md) covers layered clothing,
armor, new crafting components, rechargeable/refillable lights, and deployable
traps, including their commands and game effects.
The [useful gear guide](docs/USEFUL-GEAR.md) covers water, growing food, camping,
fishing, and getaways.
The [instrument guide](docs/INSTRUMENTS.md) covers eight new portable instruments,
where to find them, and how to play them. Start with the music basket in the
School Gym, or search the Old Music Hall and Sellwood Antique Row. Each instrument
has varied performance descriptions and can influence nearby NPCs.

The [NPC catalog guide](docs/NPC-CATALOG.md) lists specialist traders, travelers,
guards, enemies, and wildlife, with their locations and encounter behavior.
New residents include a seed keeper at the Farm & Feed Store, a stationer in the
Bunker, a river outfitter at Marsh Jetty, and a toolsmith in Cedar Vale Mill Yard.
An engineer, teacher, watchkeeper, and marsh guide bring their own histories;
four new adversaries occupy the saw hall, truck wreck, drowned mall, and service
alcove. Try `talk seed keeper`, `ask teacher about history`, or
`services toolsmith` when you meet them.
Use `services` for [specialist work](docs/NPC-SERVICES.md): repairs, clothing
padding, meal preparation, wound treatment, and battery recharging.
The [wildlife guide](docs/WILDLIFE.md) covers tracking, food distractions,
scavenging, territorial warnings, daily activity, and herd flight.
Generated conversations now draw on ten voices and a broader set of personal
histories. Look for crows in the School Yard, squirrels in Ditchside Orchard,
geese in the Reeds, and an owl at the Foot of the Water Tower. All twenty animal
types have behavior profiles; `inspect` describes their habits and `track` reads
their signs. Herons and otters take fish, while owls hunt small wild prey at night.
The [environmental encounter guide](docs/ENVIRONMENTAL-ENCOUNTERS.md) covers
repairable crossings, flooded passages, suspicious caches, and salvage choices.
Start with `inspect footbridge` in the Overgrown Fields.
Explore [Cedar Vale](docs/CEDAR-VALE.md), an 18-room Heartland district with a
settlement, mill, reservoir, and wooded ridge. Enter south from the Overgrown
Fields or west from the Starlite Motel.
Continue to [Bramble Hollow](docs/BRAMBLE-HOLLOW.md), a 16-room orchard district
with four new specialists, 20 items, and 15 recipes. Enter east from Cedar Vale's
kitchen gardens or north from Riverside's East Siding. Gather fruit and willow,
cook four-serving preserves, repair the packing shed, and brew pear perry or
plum wine. The new gear includes a gathering basket, pruning knife, work apron,
and waxed cape.
Explore [Reedbank Reach](docs/REEDBANK.md), a 14-room river district with four
specialists, muskrats and kingfishers, 20 items, and 15 recipes. Enter east from
Riverside's Fish Market or southeast from Stilt Village. Fish with a handline,
weave a creel, cook riverside meals, and repair the quay's pump and supply hoist.

Head south into [the Lower Willamette](docs/LOWER-WILLAMETTE.md): 16 rooms based
on real places from Milwaukie through the Trolley Trail, Oak Grove, and Gladstone
to Oregon City. Enter southeast from the Sellwood Bridge or south from Crystal
Springs. Fish at the river parks, visit repair and supply stops, and restore the
Municipal Elevator while keeping the public stairs as an alternative route.

See [docs/DESIGN.md](docs/DESIGN.md) for goals, architecture, the data model,
mechanics, quests and plots, the game master contract, costs, the roadmap and
open questions.

## Deploying

The game runs at https://rebuild.willchristenson.com (a custom domain on the
`rebuild` Worker), with the workers.dev address kept on as a fallback. Both are
set in `cloudflare.config.ts`. Deploys use Cloudflare's `cf` CLI, which is installed with the
project and has its own sign-in: run `npx cf auth login` once. Wrangler stays installed because `cf`
builds with it, and because `npm run logs` uses it.

| Command | What it does |
| --- | --- |
| `npm run whoami` | Shows which Cloudflare account cf is signed in to. If it's the wrong one: `npx cf auth logout`, then `npx cf auth login`. |
| `npm run check` | Type-checks and runs the tests. |
| `npm run deploy:dry` | Checks, then builds the Worker without uploading it (output in `.cloudflare/output`). |
| `npm run deploy` | Checks, then deploys. Stops without deploying if a type error or test fails. |
| `npm run logs` | Streams live logs from the deployed Worker (Ctrl+C to stop). |

The deployment check runs the full suite with test-file isolation. The whole-world
playtest is split into six independently scheduled files; each area still receives
the complete command and scenery-action checks. Run `npx vitest run playtest` to
run all six parts, or `npm run playtest` for the standalone sequential version.
The test sequencer starts the broad world scans early, even without a timing cache,
so small unit tests can fill the remaining worker slots. World validation reuses
catalog indexes within each call and only applies plot changes to affected rooms;
every plot stage still validates the entire world.
Scene conditions also reuse bounded, lazily parsed syntax while evaluating the
current weather and time on every call; they do not cache whether a line is true.

### Game master key and budget

The game master needs an Anthropic API key, kept as a Worker secret (never in a file):

```sh
npx cf workers secrets update ANTHROPIC_API_KEY --worker rebuild --type secret_text
```

For local play, put `ANTHROPIC_API_KEY=...` in `.dev.vars` (git-ignored). Without
a key the game still works, using the offline fallback. Spending is capped at
`gm.monthlyUsd` ($5 by default) per calendar month, counted from the token usage
the API reports; past the cap the fallback answers until the month turns. Each
player also gets a short cooldown and a daily limit (`gm` in `src/engine/config.ts`).
`@gm` (admin) shows this month's spend, and `npm run logs` shows each call's cost.

Durable Object data (accounts, areas, mail) survives deploys. Keep `ADMINS`
empty in `cloudflare.config.ts`; set it only in `.dev.vars` for local testing.

## Status

Playable prototype, deployed for testing. The repository has no remote. The game master runs on Claude Haiku when a key is set, accounts use a name and password with optional email recovery,
and SSH is not built yet.


Bleeding persists after combat and during online downtime. A bandage stops it
immediately; `compress` (or `apply pressure`) suppresses blood loss while you
hold pressure for two game minutes, then stops it. Moving, fighting, taking a
hit, sleeping or `stop` interrupts compression. Natural clotting checks occur
every five game minutes, with better odds at higher HP and with good nutrition,
hydration and the well-fed effect. Wounds clot within 60 game minutes at most.
These settings live under `combat`. Passive healing does not cancel out active
bleeding or poison; both retain the game's nonlethal damage floor of 1 HP.

Poison can come from coated weapons, rare rattlesnake bites, pale mushrooms,
spoiled ration packets and untreated murky water. It persists after combat,
stacks up to three doses, drains HP and energy, and blocks passive healing.
Existing herbs, antidotes and clearing draughts cure it; bandaging alone does
not. Inspect suspect food and water for their risks. Rattlesnakes have a limited
population near the water tower and a long respawn interval. Offline protection
continues to use the existing `needs.pauseWhileOffline` setting.

Firearms use ammunition-specific game damage and wound values. At common
quality, an ordinary 9mm pistol averages 17 damage before armor,
pump shotguns average 26.5–27, and the .308 hunting rifle averages 32. Even the
rimfire Ruger 10/22 averages 15.5 (16.5 at Fine quality); the Mini-14 averages 25.
Inventory weapon rows show effective average damage per shot or hit, with the
dice and modifier details in a tooltip. Existing saved weapons receive these
values without replacing their quality or modifications.
Firearm hits bypass some ordinary armor, while
ballistic resistance still absorbs damage and reduces the chance of bleeding.
Gunshot bleeding is more likely and usually faster than cuts; a heavier wound
can worsen existing bleeding, including when a player is knocked unconscious.
Bandages, compression and natural clotting still work normally. These are game
balance values rather than estimates of real firearm performance.

The same calculations drive combat, inspection, comparisons and item rankings,
including saved, graded and modified guns. Ammunition use, scarcity, reloading,
cover, accuracy and range rules are unchanged. Bows, slings, thrown objects and
striking with an empty gun do not receive the firearm bonuses.

Finishing bottled water (filtered or murky) has a 75% chance of leaving a usable empty
plastic bottle (weight 0.02). Keep it in your pack or drop it normally. Recovered
bottles hold one serving and remain reusable after their contents are drunk or
used in a recipe. `fill bottle` draws nearby water; `fill bottle from cistern`
selects a source. Untreated water keeps its sickness and poison risks until
purified with tablets or boiled in a cooking pot at a fire.

Use `fill bottle with brewed coffee` or `bottle brewed black tea` to save one
serving of an existing drink. With several bottles, use `fill #<bottle id> with
#<drink id>` or `bottle #<drink id> in #<bottle id>`. Pouring consumes exactly one
source serving and preserves its hydration, energy, healing, caffeine, alcohol
and other drink effects. Bottled contents persist through saving and travel.
Empty bottles show a Fill inventory action; filled ones show Drink.

Everyday NPC errands draw from 34 supplies, including repairs, shelter, medical
supplies, gardening, fishing, lighting, food and small comforts. Firewood and
bottled water have the highest weights, together accounting for roughly 40% of
routine requests. Each request has several explanations in the NPC's own words.
Requests are stable for an NPC throughout a game day and after a reload; hunger
and injuries still take priority. Accepted promises retain their original item
and deadline even when that NPC's next daily request changes. Asking "what are
you looking for?" offers an errand; questions about hopes and plans still lead
to personal conversation.

/**
 * Help: topics of commands, each with how to type it and what it does.
 *
 * The command handler (commands.ts) adds the other words that do the same thing, read from the
 * command table and synonyms, so 'help yank' explains 'pull'. Text is tagged (⟦cmd|...⟧ is
 * clickable in the web client, colored on SSH, plain elsewhere).
 */
import { t } from "./markup";

export interface HelpEntry {
  /** How to type it: the first word is the command. */
  usage: string;
  does: string;
}

export interface HelpTopic {
  id: string;
  title: string;
  blurb: string;
  entries: HelpEntry[];
  notes?: string[];
}

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: "factions", title: "Factions and field reports", blurb: "positions, patrols, eyewitness reports and service",
    entries: [
      { usage: "scout", does: "record visible armed groups here, or check whether a reported position has been cleared; needs light and cannot be done while fighting" },
      { usage: "ask <person> about patrols", does: "ask for a dated eyewitness report or a rumor they actually received; hearing a report marks its location on your map" },
      { usage: "faction enlist <name>, faction rank, faction resign", does: "enlist at a held faction post with standing 20; rank follows your current standing" },
      { usage: "intel, intel report", does: "at your faction's held post, submit recent firsthand sightings; standing 50 unlocks briefings and their map reports" },
      { usage: "strategy scout|patrol|reinforce|raid <known location>", does: "at your faction's held post, officers (standing 70) can request a real group along nearby roads; one deployment per faction every six hours" },
    ],
    notes: ["Map rings show reported friendly, hostile, neutral or cleared positions. Dashed rings indicate passing forces or old reports. Open a marker for its witness and age. Reports do not track unseen movements; revisit or ask for fresh news.", "A passing patrol does not own the location. Garrisons and raiding groups can hold positions, and clearing them leaves a temporary power vacuum."],
  },
  {
    id: "moving", title: "Moving", blurb: "getting around, the map, fast travel",
    entries: [
      { usage: "north / n, south, east, west, ne, nw, se, sw, up, down, in, out", does: "walk that way" },
      { usage: "go <direction or place>", does: "walk somewhere ('go to the market')" },
      { usage: "sneak, stop sneaking / unsneak", does: "go quietly from now on, slower and at some cost in energy; observers contest your stealth with perception and hearing. Attacking, rushing, talking and most other things end it" },
      { usage: "sneak <direction>", does: "a single quiet move" },
      { usage: "rush <direction or target>", does: "move noisily or charge an enemy with an attack bonus; costs energy and briefly lowers defense" },
      { usage: "hide [behind <scenery>], unhide", does: "try to conceal yourself in cover, or step out; observers already watching you are harder to shake" },
      { usage: "leave / exit, enter, climb, back", does: "the obvious way out, in, up, or back where you came from" },
      { usage: "map", does: "a map of places you've been, seen from up high or heard about; click a place to head there" },
      { usage: "share map / sharemap [with <player>]", does: "show someone here the places on your map" },
      { usage: "exits", does: "just the ways out" },
      { usage: "flee", does: "run from a fight (it can fail)" },
      { usage: "regions", does: "the world's regions and who's playing in each" },
      { usage: "travel <region>", does: "fast travel to another region (not often)" },
      { usage: "turn back", does: "retrace the distance already travelled, or return from a roadside stop; time and needs keep advancing" },
      { usage: "turn off / carry on", does: "leave a long road at the next fork, or go on past it; '<direction> to <fork>' sets out only that far" },
      { usage: "journey / journey stop / journey pass / journey resume", does: "check your journey, pause to investigate a sighting, pass it by, or resume from a temporary stop" },
      { usage: "bookmark / mark [here as <name>]", does: "remember where you are ('bookmark here as home'), or a place on your map ('bookmark camp at <place>', or 'Mark it' on the map)" },
      { usage: "bookmarks / marks", does: "your bookmarks, and how far each one is" },
      { usage: "route / directions / way / path <place>", does: "the way to a bookmark, or anywhere you've been: steps, hours, fares" },
      { usage: "goto / headto <place>", does: "take the next step toward a bookmark or anywhere you've been ('go to camp square' works too); keep typing it to keep walking" },
      { usage: "navigate / nav / heading <place>", does: "set or change destination, including while travelling: finish the current leg, then follow the new route. Auto travel stays in its current mode. Pick 'Change destination' on the map; 'navigate stop' clears the route without cancelling the leg" },
      { usage: "auto / autotravel <place>", does: "travel there without choosing each step, eating, drinking and resting as you need to ('auto' alone sets off for your destination)" },
      { usage: "pause / resume", does: "stop on the way to look around, and go on again from wherever you are" },
      { usage: "unbookmark / unmark / forget <bookmark>", does: "forget a bookmark" },
    ],
    notes: ["Some ways need a tool (a pry bar), a fare (the ferry), a puzzle solved, or hours on foot. 'search' can find hidden ways.", "Not enough energy for a long road, 'travel' or 'visit'? Recovery stops make the journey longer. Hunger, thirst and energy change along the way; eat, drink or use your radio without stopping. Travel continues while idle or disconnected. On a longer route, 'stop' pauses at a temporary roadside location; 'journey resume' continues with the time and effort remaining. A short step is simply cancelled.", "Along the way you may notice a traveller, danger, or somewhere worth searching. 'journey stop' investigates; 'journey pass' keeps going. Ignoring a sighting passes it by. Ambushes force a stop: fight, or 'flee' to try to regain the route. Stops stay off the map. Other travellers on the same route may find you or what you leave behind; empty stops fade after 30 minutes. Boat crossings must reach a landing before stopping.", "Long journeys on foot allow small handcrafts and simple cooking with carried supplies. On a ferry, on horseback, or riding in a vehicle driven by someone else, even short trips allow seated work: 'craft arrows', 'craft cordage', 'sharpen knife', 'clean pistol' or 'wax bow'. Drivers and rowers need their hands for the journey. Use 'craft recipes' to see suitable projects; large projects, fire and workstations need a proper stop. Cooking uses one firewood per batch and an ignition tool; you cannot use the departure camp's fire or ground supplies. The quick bar offers Turn Back, Stop, Look, Pack and Help; at a stop it offers Resume Journey and Turn Back. The map shows your progress and remaining travel time. Turning back retraces the distance already covered; it does not refund effort."],
  },
  {
    id: "looking", title: "Looking", blurb: "looking around, yourself, the world",
    entries: [
      { usage: "look / l", does: "the place you're in" },
      { usage: "look <thing>", does: "a closer look at something or someone" },
      { usage: "inspect self | here | <person, thing or direction>, what is <item>?, whatis <item>", does: "a longer look: what you're like, what a place has to offer, how somebody carries themselves, what a thing is good for" },
      { usage: "compare <item> [with <item>]", does: "which is better, and how" },
      { usage: "scan, listen", does: "look or listen for concealed people; repeated checks against the same person wait 30 seconds" },
      { usage: "observe / watch [around]", does: "watch quietly; perception can reveal concealed people or an interesting item, and someone may approach. Costs 2 energy; wait 5 minutes between attempts" },
      { usage: "terrain / environment", does: "inspect terrain, biome, tree cover, building density, elevation, and building construction" },
      { usage: "look in <container>", does: "what's inside" },
      { usage: "look <direction>, look up, look down, look over <place>", does: "views from here" },
      { usage: "look for <thing>", does: "search for something specific" },
      { usage: "read <thing>", does: "read a sign, a logbook, a note" },
      { usage: "score", does: "your stats, vitals and what's affecting you" },
      { usage: "rename <new name>", does: "change your character name; progress, possessions, mail and party membership stay with you. Previous names still reach you and remain reserved" },
      { usage: "pronouns [she/her, he/him, they/them, she/they, he/they, xe/xem, ze/hir, it/its, name]", does: "choose or change your pronouns at any time; also shown on your score and friend overview. Mixed sets use the first set in narration" },
      { usage: "pronouns custom <subject> <object> <their> <theirs> <self> <singular|plural>", does: "set all five forms and verb agreement, e.g. 'pronouns custom ey em eir eirs emself plural'. 'pronouns reset' restores they/them" },
      { usage: "reputation", does: "what people are saying about you around here" },
      { usage: "skills", does: "what you've practised, and how far you've got" },
      { usage: "effects", does: "buffs and debuffs, explained" },
      { usage: "inventory / i [kind]", does: "what you're carrying and wearing, e.g. 'i weapons'" },
      { usage: "quests", does: "jobs you've taken on" },
      { usage: "focus <mission>, unfocus <mission>", does: "star or unstar a mission by name; starred missions stay at the top of your journal, including after reconnecting" },
      { usage: "abandon <mission>", does: "close an active mission after confirming. Keep your belongings, but receive no reward or refund. Other party members keep their own attempts" },
      { usage: "tradejob", does: "trading orders offered in NPC conversations: buy a real lot of products at a quoted price, carry it to the named buyer, and sell it for the agreed amount. You fund your own lot and keep the profit" },
      { usage: "opportunities", does: "personal offers prompted by your past activities; accept, decline, hand in or abandon a job" },
      { usage: "deliver", does: "hand over what you're carrying for whoever's here" },
      { usage: "journal", does: "where you've been, who you've met and what you've done" },
      { usage: "tides", does: "read the local tide board and low-tide crossing windows; communal boats remain available when foot crossings close" },
      { usage: "weather, time, news", does: "the sky, the hour (exactly, if you have a watch or a clock), what's happening in the world" },
    ],
    notes: ["Durations in descriptions follow the world clock, which runs faster than real time. Travel countdowns and timers labeled 'real time' show how long you actually wait."],
  },
  {
    id: "talking", title: "Talking", blurb: "chat, radio, mail, NPCs",
    entries: [
      { usage: "say <message>", does: "speak to everyone here (also ' <message>). Say hello, thanks or goodbye and someone answers" },
      { usage: "emote <action>", does: "act something out (also : <action>). Simple gestures work by themselves: smile, nod, wave, shrug, dance, 'wave to tom'" },
      { usage: "whisper <name> <message>", does: "only they hear it" },
      { usage: "shout / yell [message]", does: "make noise, heard here and next door; may scare animals or attract enemies. Reveals your hiding place. Shout for help in a fight and somebody might" },
      { usage: "radio [set, on, off, status, scan, listen]", does: "select an accessible radio and switch it on; scan finds receivable channel activity from the last ten real minutes, listen recalls the latest message on your channel, and weather sets give a local bulletin" },
      { usage: "radio tune <channel>, radio power low/high, radio battery", does: "tune the selected set (also 'radio tune channel 3'), trade range for battery life, or fit a battery. The Radio panel provides tap controls; NPC operators usually start on personal channel 1" },
      { usage: "radio say <message>, transmit <message>", does: "broadcast to awake, online listeners with powered radios on the same band and channel; distance, terrain, walls and weather affect reception. Incoming calls break sneaking unless you wear a radio headset. Speaking reveals concealment even with a headset" },
      { usage: "pet / pat / stroke <animal>", does: "try a gentle approach; a way with animals and the animal's trust, mood and fear affect whether it warms to you, flees or bites. Friendship doesn't make it your property" },
      { usage: "tell <name> <message>", does: "send a direct message anywhere; separate from physical radio channels" },
      { usage: "who", does: "who's online, and where your friends and party are" },
      { usage: "mail, mail send <name> <subject>: <message>, mail read <n>", does: "letters that wait for people offline" },
      { usage: "talk <person>", does: "strike up a conversation; pick a reply or say it in your own words. A mark beside a reply says it's a lie (mask), harsh (face), a threat (swords), kind (heart), a help (hand), costs you (coin) or goes behind somebody's back (eye). Some trouble can be talked down" },
      { usage: "ask <person> about <topic>", does: "ask about the area, a place, a person or themselves. Friends tell you more" },
      { usage: "calm / persuade <person>", does: "talk somebody round" },
      { usage: "threaten <person> [for money | for <item> | to leave]", does: "lean on somebody. They won't forget it" },
      { usage: "accept", does: "take a job someone offered (or a party invite)" },
    ],
  },
  {
    id: "items", title: "Items", blurb: "picking up, using, giving things",
    entries: [
      { usage: "get <item> [from <container>]", does: "pick something up ('get all', 'get 2.rag')" },
      { usage: "drop <item>", does: "put it down" },
      { usage: "put <item> in <container>", does: "store it" },
      { usage: "give <item> to <name>", does: "hand it over (a player gets to accept or decline); useful gifts can improve an NPC's opinion of you. They remember who helps or attacks them" },
      { usage: "use <item> [on <thing>]", does: "use something, or use it on something ('use pipe on boxcar')" },
      { usage: "refill <light or lighter>", does: "replace a portable light battery, top up lamp oil, or refill a Zippo; inspection shows the supply needed" },
      { usage: "wield <weapon>", does: "ready a weapon" },
      { usage: "wear <clothing, armor or bag>", does: "put it on; clothing layers use separate slots and insulation protects against cold exposure and fatigue" },
      { usage: "remove <item>", does: "take it off or put it away" },
      { usage: "eat <food>, drink <drink>", does: "restore food, water and energy; eating when already full can cost energy. Bottles show servings left" },
      { usage: "collect rainwater [in <container>] / melt snow [into <container>]", does: "catch a drink during rain, or melt settled snow with a cooking pot and a fire; carry a bottle or canteen, then boil or purify the water" },
      { usage: "fill water bottles / fill <bottle or canteen> [from <source>], bottle <drink>", does: "fill your empty bottles from local water, or refill a specific container; 'fill bottle with brewed tea' saves one serving of a drink. Untreated water still needs purifying; rain catchments have a limited supply" },
      { usage: "use <medicine>", does: "use one serving for a temporary effect; the same effect won't stack. Look at medicines for details" },
      { usage: "hack <machine>", does: "get into an old computer, a ticket machine, a laptop; they need power" },
      { usage: "steal <item> [from <name>], pickpocket <name>", does: "help yourself to what isn't yours" },
      { usage: "distract <name>", does: "hold someone's attention" },
      { usage: "accuse <name>", does: "have it out with whoever took something of yours" },
      { usage: "loot <corpse>", does: "choose items to take from a body" },
      { usage: "search <NPC>, loot <NPC>", does: "search an unconscious or bound NPC's actual belongings, including equipped gear. Choose what to take or leave everything. Witnesses may notice theft; waking or leaving removes those pickup choices" },
      { usage: "collect <numbers> / all / none", does: "choose from discovered items: 'collect 1, 3', 'collect all', or 'collect none'. The pickup panel has checkboxes and buttons; unclaimed items stay where they are" },
      { usage: "open / close <container>", does: "open or shut it" },
      { usage: "drag <thing> <direction>", does: "haul something heavy, or someone who's out cold" },
      { usage: "drag <name> to safety", does: "take a downed player a step nearer somewhere safe, where they'll come round" },
      { usage: "throw <item> [at <target> | <direction>]", does: "throw it" },
    ],
    notes: ["Pick one of several with 'second corpse' or '2.corpse'. 'get all corpses', 'drop all rags'.", "Discoveries can be common, fine, superior, exceptional, superb or legendary. 'look <item>' shows quality and benefits; use its grade in commands, e.g. 'wield legendary knife'. Higher levels improve search and loot odds; superb and legendary finds are especially rare."],
  },
  {
    id: "bags", title: "Bags", blurb: "carrying more: packs, belts, holsters",
    entries: [
      { usage: "wear <bag>", does: "one per slot (back, shoulder, waist, chest, hip); worn, it lets you carry more" },
      { usage: "stow <item>", does: "pack something into what you're wearing ('stow all')" },
      { usage: "look in <bag>", does: "what's in it and how full it is" },
      { usage: "put <items> in <bag>, get <items> from <bag>", does: "'put 3 rags in satchel', 'get all from backpack'" },
      { usage: "move <items> to <bag>, unpack <item or bag>, empty <bag> [into <bag>]", does: "sort things from bag to bag" },
      { usage: "remove <bag>", does: "take it off (and lose its carry bonus)" },
    ],
    notes: ["Carrying capacity is a comfortable load, not a pickup limit. Above it, movement and attack recovery take longer; inventory and the overburdened status show the penalties. Drop or store items, or wear a better pack, to recover. Containers still have firm storage limits.", "What's in worn gear is at hand. Belts, holsters and rigs are quick in a fight; a backpack takes a moment."],
  },
  {
    id: "fighting", title: "Fighting", blurb: "attacks, styles, defense, statuses",
    entries: [
      { usage: "repair / fix [item]", does: "patch worn gear with duct tape, nails or wire; at a workbench it's good as new" },
      { usage: "sharpen <blade>, clean <gun>, wax <bow> (or: maintain <weapon>)", does: "look after a weapon between fights: blades go dull, guns foul and jam, bowstrings fray. Needs a whetstone, a gun cleaning kit or gun oil, or bowstring wax. Leaves it at its best for a while and mends a little damage" },
      { usage: "wield <anything heavy>", does: "fight with a makeshift weapon (a plank, a brick); it falls apart fast" },
      { usage: "attack [target]", does: "fight (also kill, hit, k); with no name, your last enemy, or whoever is after you" },
      { usage: "target <name>, target clear", does: "select or clear a combat target without attacking; the target picker and Next button do this too" },
      { usage: "again / repeat", does: "repeat your last action in this area, including attacks, searches, cooking, and item use; the Repeat button does the same. Attacks keep the exact enemy and still respect cooldowns" },
      { usage: "stab / slash / bash / shoot / punch / kick <target>", does: "attack in a style: bleeding, stuns and armor matter" },
      { usage: "shoot <target> <direction>, climb down", does: "shoot into another place your weapon reaches: from somewhere high, anywhere in the open; on the ground, the next place along. A scope reaches further" },
      { usage: "aim [at <target>], aim <thing> at <target>, aim <direction>", does: "take your time, then attack, shoot or throw. A couple of seconds gives a surer hit that does more, most of all against somebody who hasn't noticed you. Getting hurt or doing something else spoils it" },
      { usage: "grapple <target> (or: choke), let go", does: "get hold of somebody; keep at it and they pass out. While you hold them they can hardly fight, and you can tie them up" },
      { usage: "struggle (or: break free)", does: "get out of somebody's grip" },
      { usage: "subdue <target> (or: knock out)", does: "knock out instead of kill. A solid blow can do it at once, likelier if they're hurt or never saw it coming" },
      { usage: "cover [behind <thing>], duck (or: take cover)", does: "get behind something solid (a car, a wall, a counter): much harder to hit from range, no help against someone standing over you. Charging or moving leaves it" },
      { usage: "advance [target], charge (or: close in)", does: "close the distance. Melee only lands up close; swinging at someone further off closes in instead" },
      { usage: "retreat, fallback (or: back off)", does: "open distance from everyone you're fighting (close to near, near to far). Getting away from someone up close takes an agility check" },
      { usage: "reload [gun]", does: "refill a gun's magazine from the rounds you carry; it takes a turn. An empty gun reloads instead of firing" },
      { usage: "switch", does: "go back to the weapon you held before. Changing weapons mid-fight takes a moment, less with practice" },
      { usage: "wield <weapon> in off hand, dual wield <weapon>", does: "hold a light one-handed weapon in your other hand for an extra, weaker strike each attack, but no parrying. 'unwield off hand' stops" },
      { usage: "trip <target>", does: "knock them down: they fight badly until they stand" },
      { usage: "stance defensive | normal | aggressive", does: "trade defense for attack" },
      { usage: "stand", does: "get up after being knocked down" },
      { usage: "tie <target>, untie <target>", does: "tie up (or free) someone who's down" },
      { usage: "bandage [name], heal [name]", does: "use medical supplies to heal yourself, a nearby NPC or another player, and stop bleeding" },
      { usage: "diagnose [name]", does: "what's wrong with someone" },
      { usage: "revive <name>", does: "bring an unconscious NPC or player round; ongoing bleeding and restraints still need attention" },
      { usage: "aid <name>, help <name>", does: "choose how to help someone nearby: check their condition, wake them, tend wounds or free them. 'help <name> up' helps them to their feet" },
      { usage: "pvp on | off", does: "opt in to player fights" },
    ],
  },
  {
    id: "together", title: "Together", blurb: "parties, following, helping each other",
    entries: [
      { usage: "friend <name>", does: "ask someone to be friends. Friends can see when the other is online and where they are" },
      { usage: "friends", does: "your friends, and anyone who's asked ('friend accept', 'friend decline', 'friend remove <name>')" },
      { usage: "friend inspect <name>", does: "see a friend or party member's appearance, visible equipment, carried items and radio contact; also available in the Friends panel" },
      { usage: "friend message <name>: <message>", does: "send a friend a direct message, or leave mail if they're offline" },
      { usage: "friend radio <name>: <message>", does: "check contact, then broadcast using your selected radio; they must be awake and listening on the same band/channel within range. Other listeners can hear it" },
      { usage: "visit <name>", does: "travel to a friend or party member, wherever they are. Counts as a long journey, like 'travel'" },
      { usage: "party", does: "your party and where everyone is ('party help' for all party commands)" },
      { usage: "party invite <name>", does: "invite anyone, even offline; they 'party accept'" },
      { usage: "psay <message>", does: "talk to your whole party, wherever they are" },
      { usage: "follow <name>", does: "go where they go (players or NPCs)" },
      { usage: "unfollow", does: "stop following" },
      { usage: "followers", does: "who's following you" },
      { usage: "lose <name>", does: "shake off a follower ('lose all')" },
      { usage: "nofollow on | off", does: "turn away followers outside your party" },
      { usage: "encourage <name>", does: "a pep talk: a short boost for someone else" },
      { usage: "heel <animal>, stay <animal>", does: "your tamed animal follows you, or stays" },
      { usage: "claim <crate> [for me | for party]", does: "lock a stash (a crate, a locker, a cache) to your party, or to you alone; 'unclaim <crate>' takes the lock off" },
      { usage: "unclaim <crate>", does: "take your lock off a stash" },
      { usage: "force <crate>", does: "pry somebody's locked stash open (a crowbar or pry bar, and a few goes); people notice" },
    ],
    notes: ["Party members get teamwork bonuses, share kill credit, lift heavy things and open jammed ways together."],
  },
  {
    id: "money", title: "Money", blurb: "buying, selling, barter, work",
    entries: [
      { usage: "trade [npc]", does: "ask a shopkeeper or willing traveller to trade: pick quantities, review the total, then 'trade confirm'. Ordinary people trade spare belongings and can spend only money they carry" },
      { usage: "trade equipment show|hide", does: "set the trade window's Show equipped toggle. Equipped items start hidden; your choice is saved with your character. Items already selected for trade stay visible" },
      { usage: "trade negotiate barter|persuade|intimidate <percent>", does: "ask for 5–30% off the purchases in your selected cart. Skills, their opinion and the size of the discount affect success; intimidation costs goodwill. One attempt per merchant per hour" },
      { usage: "trade confirm for <currency> less <amount>", does: "explicitly accept their available payout when they cannot cover your sales. The cart shows exactly what you give up; a meaningful concession may earn goodwill" },
      { usage: "trade <player>", does: "ask a player to trade; both offer things and money, both 'trade accept', and it swaps at once" },
      { usage: "deal <player>", does: "same as trade" },
      { usage: "decline", does: "turn down an item someone holds out to you (or a party invite)" },
      { usage: "wallet", does: "your money and what it's worth here" },
      { usage: "list [kind or item]", does: "what a trader here sells: 'list weapons', 'list rope', 'list all'" },
      { usage: "services [npc]", does: "browse nearby specialists and tap a service; also 'ask mechanic about services'" },
      { usage: "service repair | reinforce | cook | treat | recharge", does: "choose an eligible item or meal, review the cost, then choose payment; cancel spends nothing" },
      { usage: "service <action> [item or meal] [at <npc>] [with <money>]", does: "request work directly, e.g. 'service repair pipe at mechanic with scrap'; named payment authorizes the work immediately" },
      { usage: "buy [N] <item> [with <money>]", does: "choose how to pay, or name a currency to buy directly" },
      { usage: "sell <item> [for <money>]", does: "choose your payment, or name a currency to sell directly" },
      { usage: "value <item>", does: "what it's worth here" },
      { usage: "barter <yours> for <theirs> [with <money>]", does: "swap goods and choose how to settle the difference" },
      { usage: "haggle [nicely|hard]", does: "try for a better deal, for a while" },
      { usage: "exchange <n> <money> for <money>", does: "change money (for a cut)" },
      { usage: "work / shift [kind]", does: "a paid shift: bars, farms, kitchens, docks, workshops, clinics and camps; 'work done' knocks off early" },
    ],
    notes: ["Dollars are the main money; scrap and 9mm rounds work too, at rates that vary by region.", "When several currencies are accepted, a numbered menu lets you choose before anything changes hands. 'with auto' lets a purchase or barter combine available currencies; 'cancel' leaves the menu."],
  },
  {
    id: "transport", title: "Horses, boats and vehicles", blurb: "riding, rowing, driving, fuel",
    entries: [
      { usage: "ride / drive / row <thing> [direction]", does: "get on or in, and go ('get in truck', 'drive north', 'ride to <region>')" },
      { usage: "get out, dismount", does: "leave it where it is. Anyone can find it there" },
      { usage: "ride with <name>", does: "take a seat with someone; followers find one by themselves" },
      { usage: "load <someone> into <thing>", does: "bring along somebody who can't walk" },
      { usage: "refuel <vehicle>, siphon <vehicle>", does: "fuel in, or out" },
      { usage: "feed <horse>", does: "win a stray over, or give a tired one its wind back" },
      { usage: "fix <vehicle>, strip <vehicle>", does: "fit the parts it lacks, or take it to pieces" },
      { usage: "buy <horse, boat or vehicle>", does: "when there's a price on it" },
      { usage: "name <thing> <name>", does: "call it something" },
      { usage: "where's my <thing>", does: "where you last left it" },
    ],
  },
  {
    id: "survival", title: "Survival", blurb: "searching, food, rest, hunting, crafting",
    entries: [
      { usage: "search", does: "a menu: a quick look, a careful search (takes time, finds better), or a specific resource" },
      { usage: "search for <thing>", does: "look for something specific: wood, water, a crowbar ('find', 'look for')" },
      { usage: "chop wood", does: "gather loose firewood" },
      { usage: "fell tree / cut down tree", does: "use an axe in woodland; three efforts leave two logs. Work and the limited supply of dead trees are shared and saved" },
      { usage: "split log / saw log", does: "turn one cut log into two armfuls of firewood with an axe, or two rough planks with a wood saw; collect the results from the ground" },
      { usage: "forage", does: "look for edible plants and herbs" },
      { usage: "stop", does: "give up a careful search" },
      { usage: "compress / apply pressure", does: "hold pressure on your own bleeding wound for two minutes; moving, fighting or stopping interrupts it. Bandages stop bleeding immediately" },
      { usage: "urinate / pee", does: "take a brief bathroom break when prompted after drinking while already hydrated; no stat penalties" },
      { usage: "wash / wash hands / rinse", does: "clean dirt and blood at accessible water. Uses one soap portion if carried. Washing does not treat bleeding" },
      { usage: "bathe / swim", does: "bathe at the Pump House Yard wash tubs or River Landing steps; swim a short circuit at the landing if rested and not overburdened. Cold water leaves you wet and chilled" },
      { usage: "dry off", does: "dry wet clothing with a towel or rag; warm up by a fire to stop shivering. Wetness also dries naturally" },
      { usage: "cut hair [short / cropped] / shave head", does: "trim with grooming scissors or utility shears; shaving needs a grooming razor. Hair grows slowly during active play, and appearance shows in inspections" },
      { usage: "rest, sleep, wake [name]", does: "get your energy (and health) back; a good sleep leaves you well rested. 'wake' gets you up; 'wake <name>' wakes a nearby sleeper or revives someone unconscious" },
      { usage: "meditate", does: "somewhere quiet, once somebody has shown you how: the quickest way to get your energy back" },
      { usage: "exercise [push-ups / a run / yoga...]", does: "get fitter, so energy and wounds recover faster and food goes further. 'exercise' lists what you can do here; 'skills' shows your fitness" },
      { usage: "recipes [all]", does: "what you can make now, what's one thing short, and the rest; 'recipes all' describes them" },
      { usage: "craft <thing>", does: "make something ('build fire', 'craft sling bag'). Not in the recipes? Describe it: 'craft hide blanket', 'craft nail-studded club', 'craft bone charm called Lucky', 'craft 20 arrows from willow rods'" },
      { usage: "modify <item>", does: "what you could do to it; or just say it: 'nail spikes to bat', 'line coat with hide', 'take scope off rifle', 'improve knife', 'name bat Persuader', 'unname Persuader'" },
      { usage: "modify <item> catalog", does: "all compatible upgrades, required parts, bonuses and drawbacks. Normal modification menus have more pages when needed" },
      { usage: "modify <armor or clothing> for <upgrade>", does: "add a quilted liner, leather panels, joint padding, reinforced seams, storm flap, utility loops, shield rim or helmet liner. Compatible slots and materials are listed in the catalog" },
      { usage: "paint <item> [color] / dye <clothing> [color]", does: "choose a cosmetic color, or see a color menu. Uses one matching paint can or prepared fabric dye bottle. Paint equipment; dye cloth garments and fabric bags. Colors stay until recolored and don't use functional upgrade slots" },
      { usage: "modify <weapon> for <upgrade>", does: "fit upgrades such as a recoil pad, cheek rest, bipod, laced grip, shaft collar or arrow rest; one per slot, within the weapon's upgrade limit" },
      { usage: "strip <upgrade> from <weapon>", does: "remove a reversible upgrade and recover usable parts; conflicting upgrades must come off first" },
      { usage: "cook recipes [filter]", does: "meal ingredients, servings, nutrition and effects; filter by ingredient or benefit, e.g. 'cook recipes meat' or 'cook recipes trail fuel' (also 'recipes cooking')" },
      { usage: "cook <meal>", does: "make one batch at a fire, e.g. 'cook bean stew'; uses inventory, worn bags, and loose supplies here" },
      { usage: "cook <ingredient> and <ingredient>", does: "find a matching meal, e.g. 'cook beans and potatoes'; explains any missing ingredients" },
      { usage: "cook [food | all]", does: "cook individual raw meat, fish, or potatoes at a fire" },
      { usage: "cook jerky", does: "dry two raw meat and one serving of preserving salt into three light jerky packets at a drying rack; takes twelve hours, then 'preserve collect'" },
      { usage: "recipes medicine / craft <remedy>", does: "craft two-serving remedies with an apothecary kit; recipes show ingredients and fire requirements; use a remedy to apply its listed buffs, cures, and side effects" },
      { usage: "preserve recipes / preserve <recipe>", does: "load a smoker, drying rack, or pickling vat; ingredients and fuel are used when the batch starts, and progress continues while away" },
      { usage: "preserve status / preserve collect [#station id]", does: "check saved batches or set finished food on the ground to collect; only the station owner and their party can use it" },
      { usage: "preserve discard #station-id", does: "discard an unfinished batch before dismantling a station; ingredients are lost" },
      { usage: "inspect <salvage site>", does: "choose individual components to recover with suitable tools, or strip the remaining frame for scrap; parts stay depleted" },
      { usage: "repair <public fixture>", does: "work through shared repair stages; inspect the fixture for parts and tools. Completed taps, stoves and walkways remain usable for everyone" },
      { usage: "brew <recipe>, brew recipes", does: "brew coffee or tea at a fire, or start ale, cider, mead, or root beer in an empty fermentation crock" },
      { usage: "brew status / brew collect [#crock id]", does: "check timed batches and bottle finished brews; crocks retain batches across travel and offline time" },
      { usage: "distill <recipe>, distill recipes", does: "use a camp still beside a fire to turn brew servings into spirits, or herbs into an aromatic hydrosol" },
      { usage: "hunt [animal], stalk <animal>", does: "track and hunt game, or approach quietly first; animals already in sight can be hunted on safe ground too, and may defend themselves" },
      { usage: "tracks / track [animal]", does: "read wildlife signs without attacking; survival skill identifies species and travel directions; darkness and weather affect tracks" },
      { usage: "skin / butcher <carcass>", does: "get meat and hide" },
      { usage: "fish", does: "fish where there's water" },
      { usage: "fish spot | cast near | cast deep", does: "open the fishing panel or cast a line; nearby casts are gentler, farther casts can bring larger fish" },
      { usage: "fish with <gear> | bait <bait> | bait none", does: "choose what to fish with and what goes on the hook; both are remembered. Bait is optional, and brings more bites" },
      { usage: "fish wait | reel | recast [near|deep]", does: "a quiet cast stays in the water for later strikes. Wait, reel in the empty hook, or recast at the same or a different distance. You can sit or rest while fishing; sleeping puts an end to the cast. Fish species depend on the local water and region" },
      { usage: "fish hook | reel | steady | ease", does: "set the hook on a bite, then keep line tension between slack and breaking point" },
      { usage: "fish keep | release | stop", does: "keep or release a landed fish, or put the line away" },
      { usage: "tame <animal>", does: "win an animal over with food" },
    ],
    notes: ["Walking costs energy; if exhausted, 'rest' or 'sleep'. Unanswered hunger and thirst bring increasingly urgent reminders, then slower walking and attack recovery. Prolonged weakness prevents rushing, new work shifts and heavy crafting. You can still walk to supplies, search, trade, cook, make basic supplies or defend yourself. Eating and drinking relieve the corresponding strain; offline time does not increase it. Herbs help poison and sickness."],
  },
  {
    id: "building", title: "Building", blurb: "barricades, shelters, snares, workbenches",
    entries: [
      { usage: "build barricade <direction>", does: "nail planks across a way (2 planks, nails, a hammer); only your party gets through" },
      { usage: "break barricade [direction]", does: "bash at a barricade (walking into one does the same); a hammer or pry bar helps" },
      { usage: "reinforce / repair barricade [direction]", does: "nail another plank across it (a plank, a hammer)" },
      { usage: "build lean-to", does: "a tarp shelter: sleep dry anywhere, keep the rain off a fire" },
      { usage: "set / deploy <trap>", does: "deploy a carried snare outdoors, or set a single-use caltrop/alarm trap against NPC attackers; one combat trap per person per area, no combat traps in safe areas" },
      { usage: "disarm <trap>", does: "disarm your own combat trap before it triggers; take it from the ground to reuse it" },
      { usage: "build snare", does: "set a wire snare; small game gets caught over a few hours ('look in snare')" },
      { usage: "build workbench", does: "needed for some recipes (crate, nail club)" },
      { usage: "dismantle <thing>", does: "take down something you or your party built, and get some materials back" },
    ],
    notes: ["Things you build show in the room. Fire burns them.", "'recipes' lists everything you can make, and what needs a workbench."],
  },
  {
    id: "bases", title: "Bases", blurb: "claiming a place, doors, rooms, stashes",
    entries: [
      { usage: "base", does: "what's here and where your bases are (also: bases)" },
      { usage: "base claim [for party] [name]", does: "claim this room as your base (or your party's): indoors, or by a lean-to, and nobody else living there. It counts as shelter and is bookmarked as \"home\"" },
      { usage: "build door <direction>", does: "in your base: hang a door (2 planks, nails, a hammer). Your people pass; anyone else has to break it down" },
      { usage: "base allow <name>, base deny <name>", does: "let someone through your doors, or stop letting them" },
      { usage: "base open, base lock", does: "prop the doors open for anyone, or bar them again" },
      { usage: "base build <direction> <room name> [: what it's like]", does: "add a room to your base (4 planks, 2 nails, a hammer), up to 6 rooms and what the place allows" },
      { usage: "base name <name>, base abandon", does: "rename your base, or give it up" },
      { usage: "build tarp catchment / build rain barrel", does: "collect rain outdoors while you are away; holds 6 or 12 drinks. Fill a bottle or canteen from the catchment when you return" },
      { usage: "build lockbox", does: "make fixed storage from a plank, metal plate, fasteners and a padlock, using a hammer; only you and your party have access" },
      { usage: "stash <item> / hide <item> in cache", does: "leave supplies in a cache or lockbox. Use get <item> from <container> to retrieve them; normal weight limits and access rules apply" },
      { usage: "build cache", does: "dig a hidden stash (a plank, something to dig with). Only you and your party see it, unless somebody searches and finds it" },
    ],
    notes: ["One base of your own and one for your party.", "'goto home' or 'navigate home' finds the way back."],
  },
  {
    id: "construction", title: "Construction", blurb: "wood, stone, brick, and expanding buildings",
    entries: [
      { usage: "build plans", does: "compare wood, stone, and brick building plans, their materials, and finished storage capacity" },
      { usage: "build wooden cabin / stone hut / brick house", does: "mark out a permanent building site on unclaimed outdoor ground. Foundations, walls, and roofing each need materials and repeated work" },
      { usage: "build status [building]", does: "see shared, saved progress, delivered supplies, missing materials, and the tool needed for the current stage" },
      { usage: "build supply <building>", does: "contribute some or all missing materials from your pack or loose nearby. Equipped gear and another player's protected finds are left alone. Anyone can help" },
      { usage: "build work <building>", does: "work on a supplied stage using a digging tool, hammer, or masonry trowel. Work costs energy and wears tools. A garden trowel can substitute for masonry work" },
      { usage: "build expand <building>", does: "choose a wood, stone, or brick room, workshop, or storeroom addition. The owner or building party chooses the plan; everyone can contribute. Finished rooms remain usable during construction" },
      { usage: "build expand <building> stone workshop", does: "choose an addition directly. Workshops supply a crafting bench; storerooms add extra storage. A building can grow to six rooms" },
      { usage: "build cancel <building>, dismantle <building>", does: "cancel unfinished work or take down your building. Unused deliveries are returned in full; installed materials yield partial salvage. Stored possessions are set aside" },
      { usage: "search for stone / search for bricks", does: "gather building stone on suitable ground or recover bricks from rubble. Suppliers sell mortar, roofing felt, and construction tools. Search for wood or saw cut logs for planks" },
    ],
    notes: ["The roof must be finished before a new building provides shelter or storage. Resting in a finished building gets you indoors.", "Construction is shared and saved across visits. You can stop to gather supplies or rest without losing work. Rooms and additions occupy the building at its current location.", "A finished building can anchor an outdoor base: use 'base claim'. Existing 'base build' commands add connected map rooms to a claimed base."],
  },
  {
    id: "digging", title: "Digging and burial", blurb: "holes, graves, buried finds, and disposal",
    entries: [
      { usage: "dig hole, dig grave", does: "work with a carried digging tool; repeat to finish. Sand is easiest, soil takes longer, and hard urban ground needs a pickaxe or crowbar. Frozen ground adds work. Graves hold larger loads" },
      { usage: "dig new hole", does: "start another excavation. Everyone shares the holes, progress, and occasional finds: coastal clams, buried scrap, or a rare supply cache" },
      { usage: "bury <item or corpse> [in <hole>]", does: "lower something into a finished hole and replace the earth. Corpses need a grave; you choose a marker, an unmarked mound, or a concealed site. Unequip gear first" },
      { usage: "bury <corpse> marked / unmarked / hidden", does: "choose the burial directly. A marked grave uses one plank or armful of firewood. Hidden sites can be found by searching, and witnesses remember where they are" },
      { usage: "dig up <grave>, exhume <grave>", does: "work to uncover a known burial; belongings remain real items inside, even after a body decays" },
      { usage: "fill hole", does: "backfill an excavation. Empty holes disappear; contents are buried in an unmarked mound" },
      { usage: "burn <corpse>", does: "build a funeral pyre outdoors using a burning campfire and extra wood. Larger bodies need more fuel. It burns down over an hour, including while you are away" },
      { usage: "dump <corpse> in river / lake / sea", does: "dispose of a body at suitable natural water. Belongings and recoverable projectiles are set aside first, for both water disposal and burning" },
    ],
    notes: ["Digging costs energy and wears tools. Rest whenever you need to; unfinished work is saved.", "Buried items remain shared world objects. Concealment is not a lock, and it does not erase what witnesses saw."],
  },
  {
    id: "fire", title: "Fire", blurb: "torches, campfires, burning, warmth",
    entries: [
      { usage: "light <lantern or flashlight>", does: "switch a portable light on; oil lights need an ignition source. Use toggles the light; douse turns it off" },
      { usage: "light torch, light fire", does: "light a torch (lighter, matches, flint or a fire here), or build a campfire" },
      { usage: "burn <thing>", does: "feed a campfire (fuel keeps it going), or burn something up" },
      { usage: "stoke fire [with <quantity> <wood>]", does: "feed your campfire using firewood, planks or small sticks from your pack or nearby; 'stoke fire with 2 planks' chooses the fuel. A well-fed fire refuses excess wood" },
      { usage: "bundle [quantity | all] planks / sticks", does: "prepare firewood: one plank or ten small sticks makes an armful. Try 'bundle 3 planks' or 'bundle 20 sticks'; materials can be in your pack or loose nearby" },
      { usage: "burn area, set fire to the place", does: "set the whole place alight (asks first; it hurts everyone here and can spread)" },
      { usage: "douse / extinguish [torch | fire]", does: "put out a torch or campfire; water knocks back a burning area" },
      { usage: "warm up", does: "warm yourself at a fire: the cold stops making you hungry" },
      { usage: "ignite / kindle <thing>", does: "same as light" },
    ],
    notes: ["A lit torch lights dark places and lasts a couple of hours (less in the rain), leaving charcoal.", "You can 'build fire' at a temporary journey stop with enough wood, then cook or rest before continuing. Sitting or sleeping beside a burning campfire restores energy faster, even somewhere already sheltered. Stoke it to keep the warmth going.", "Resting by a campfire counts as shelter. Fire never kills a player outright, but it burns: get out."],
  },
  {
    id: "writing", title: "Writing", blurb: "notes, graffiti, carvings, signs",
    entries: [
      { usage: "write <message>", does: "write a note on paper (needs something to write with); give it or drop it" },
      { usage: "write <message> on <wall>, graffiti / spray / scrawl <message>", does: "leave words here for everyone (paint, a marker or charcoal)" },
      { usage: "carve <words> into <thing>", does: "carve with a blade; carvings don't fade" },
      { usage: "sign <words>, make sign <words>", does: "letter a plank and put it up here" },
      { usage: "takedown sign (or 'take down sign')", does: "take down a sign you put up (you keep the plank)" },
      { usage: "read [writing | note | sign]", does: "read what's written here, or on a thing" },
      { usage: "scrub <n>, erase <n>", does: "scrub out your own graffiti; with spray paint, paint over anyone's" },
    ],
    notes: ["Graffiti fades after a few weeks, and only a few bits fit in one place: new paint covers the oldest."],
  },
  {
    id: "world", title: "The world", blurb: "scenery, puzzles, other things to do",
    entries: [
      { usage: "pull / push / turn / oil / pry / ring <thing>", does: "work things in the world (levers, doors, bells)" },
      { usage: "<verb> <thing> with <item>", does: "use a particular tool ('pry door with pipe')" },
      { usage: "wait", does: "let a little time pass" },
      { usage: "save, logout, quit", does: "nothing to do: the world remembers as you go. While you're away you rest, and get only a little hungrier" },
      { usage: "credits", does: "where the real-world data comes from" },
    ],
    notes: ["If a description mentions something, you can probably look at it, and often do something with it.", "Try anything. What the rules don't cover, the Game Master decides."],
  },
];

/** Distance between two short words (for "did you mean"). */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[a.length]![b.length]!;
}

/** The command words an entry covers ("north / n, south" → north, n, south). */
export function entryWords(e: HelpEntry): string[] {
  return e.usage.split(/,|\//).map((x) => x.trim().split(/\s+/)[0]!.toLowerCase()).filter((w) => /^[a-z]/.test(w));
}

function usageText(u: string): string {
  // Command words clickable (they fill the input, since most need more), <placeholders> marked.
  return u.split(/(,\s*|\s+\/\s+|\s*\|\s*)/).map((part) => {
    if (/^(,\s*|\s+\/\s+|\s*\|\s*)$/.test(part)) return part;
    return part.replace(/<[^>]+>/g, (m) => t("arg", m)).replace(/^([a-z][a-z'-]*)/, (m) => t("verb", m));
  }).join("");
}

export function helpOverview(): string {
  const lines = [t("head", "Help"), "'help <topic>' or 'help <command>'."];
  for (const tp of HELP_TOPICS) lines.push(`  ${t("cmd", `help ${tp.id}`)}${" ".repeat(Math.max(1, 12 - tp.id.length))}${tp.blurb}`);
  return lines.join("\n");
}

export function helpTopic(tp: HelpTopic): string {
  const lines = [t("head", tp.title)];
  for (const e of tp.entries) lines.push(`  ${usageText(e.usage)}\n      ${e.does}`);
  for (const n of tp.notes ?? []) lines.push(t("note", n));
  return lines.join("\n");
}

export function helpEntry(e: HelpEntry, tp: HelpTopic, also: string[]): string {
  return [
    `${usageText(e.usage)}: ${e.does}`,
    also.length ? t("note", `Also: ${also.join(", ")}`) : "",
    t("note", `More in ${tp.title.toLowerCase()}: 'help ${tp.id}'`),
  ].filter(Boolean).join("\n");
}

export function findTopic(q: string): HelpTopic | undefined {
  const w = q.toLowerCase();
  return HELP_TOPICS.find((tp) => tp.id === w || tp.title.toLowerCase() === w || tp.id.startsWith(w) && w.length >= 3);
}

export function findEntry(word: string): { e: HelpEntry; tp: HelpTopic } | undefined {
  const w = word.toLowerCase();
  for (const tp of HELP_TOPICS) for (const e of tp.entries) if (entryWords(e).includes(w)) return { e, tp };
  return undefined;
}

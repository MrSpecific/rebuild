// Where the factions live: the Continuity's base by the airport and its depot on the Interstate, the
// Canadians at Kelley Point, the Workers' Council on Swan Island, the Commons in the warehouses, the
// Redoubt above Stevenson, and the Mexican column's kitchen at the off-ramp.
//
// Who they are and what they want: src/engine/factions.ts. Their people: people.ts. The stories they
// pull people into: storylines.ts.

import type { AreaDef, Exit, Scenery } from "../../engine/types";
import type { PlaceSeed } from "../atlas";
import { pdx } from "../portland/util";

const sc = (name: string, keywords: string[], desc: string, more: Partial<Scenery> = {}): Scenery => ({ name, keywords, desc, ...more });
const door = (dir: Exit["dir"], to: string, desc: string, more: Partial<Exit> = {}): Exit => ({ dir, to, desc, kind: "door", ...more });
const building = (kind: "public" | "industrial" | "commercial" | "residential" | "vehicle", material: "wood" | "metal" | "masonry" | "concrete", floors = 1) => ({ treeCover: 0, building: { kind, material, condition: "intact" as const, floors } });
const one = (template: string, respawnMinutes = 30) => ({ template, max: 1, respawnMinutes });
const some = (template: string, max: number, respawnMinutes = 45) => ({ template, max, respawnMinutes });

const YARD = { easy: ["rag", "paper", "scrap"], medium: ["fasteners", "rope", "canned_food"], hard: ["bandage"] };
const LARDER = { easy: ["rag", "water_bottle"], medium: ["potato", "crackers"], hard: ["canned_soup"] };

const COLUMBIA = "pdx_columbia", NORTH = "pdx_north", EAST = "pdx_eastside";

const hill = (lat: number, lon: number, a: Omit<AreaDef, "zone" | "region" | "coords" | "source">) => ({ ...a, zone: "gorge_east", region: "gorge", coords: { lat, lon }, source: "hand:gorge" });

export const FACTION_AREAS: AreaDef[] = [
  // ---------------- The Continuity: the Air National Guard base, south of the airport ----------------
  pdx(COLUMBIA, 45.5800, -122.6010, {
    id: "pdx_guard_gate", name: "The Guard Base Gate", outdoor: true,
    desc: "Concrete blocks set in a zigzag, and past them a striped barrier and a flagpole. The flag is clean. It's the only clean thing for a mile. " +
      "A painted board gives the hours of registration, and a strip of carpet has been put down so that people waiting don't have to stand in the mud.",
    exits: [
      { dir: "north", to: "pdx_airport", kind: "road", desc: "the service road to the airport" },
      { dir: "southeast", to: "pdx_grotto", kind: "overland", overland: { hours: 1 }, desc: "down the frontage road toward the Grotto" },
      { dir: "east", to: "pdx_guard_yard", kind: "road", desc: "past the barrier, into the registration yard",
        guarded: { faction: "continuity", atLeast: -15, flag: "cont_card", refusal: "{guard} puts a hand flat on the barrier. \"Not today. Not you.\" They're looking at a list, and they've stopped at a line on it." } },
    ],
    spawns: [some("cont_regular", 2)],
    scenery: [
      sc("the flag", ["flag", "flagpole", "pole"], "Fifty stars. Somebody mends the fly end where the wind gets it, in thread that almost matches."),
      sc("the board", ["board", "hours", "notice"], "White paint on green, a stencil and a steady hand.",
        { read: "REGISTRATION, SUNRISE TO NOON. ONE CARD PER PERSON. A CARD IS A MEAL. Underneath, smaller: 'The Government of the United States thanks you for your patience.'" }),
      sc("the barrier", ["barrier", "blocks", "carpet"], "A striped pole on a counterweight, oiled. The strip of carpet is from a hotel. It has little anchors on it."),
    ],
    views: { north: "The airport, and a light at the top of the control tower." },
    finds: YARD,
  }),
  pdx(COLUMBIA, 45.5800, -122.5985, {
    id: "pdx_guard_yard", name: "The Registration Yard", outdoor: true,
    desc: "A parade ground with folding tables down the middle of it, and rope strung between cones to make a queue. Trucks are parked in a row with their " +
      "noses out. Beyond the tables a hangar stands open, with washing hung across the mouth of it. A stair climbs the side of a brick block to a door with a light over it.",
    exits: [
      { dir: "west", to: "pdx_guard_gate", kind: "road", desc: "out past the barrier" },
      door("in", "pdx_guard_hangar", "into the hangar"),
      door("up", "pdx_guard_office", "up the stair to the Administrator's office",
        { kind: "door", guarded: { faction: "continuity", atLeast: 25, refusal: "{guard} gets to the foot of the stair before you do. \"Administrator's not seeing anybody. You want an appointment, you want a different century.\"" } }),
      { dir: "northwest", to: "pdx_columbia_slough", kind: "trail", hidden: { dc: 13 }, desc: "through the cut in the fence, down to the slough" },
    ],
    spawns: [some("cont_regular", 2), one("cont_clerk")],
    scenery: [
      sc("the registration tables", ["registration tables", "tables", "table", "cones", "queue", "rope"], "Name, date of birth, trade, next of kin. The last box is the one people stop at. The pens are on strings."),
      sc("the trucks", ["trucks", "truck"], "Six, washed, with full tanks and a stencil on each door: CONTINUITY. Under one of the stencils you can still read a bakery's telephone number."),
      sc("the fence", ["fence", "wire", "mesh"], "Chain link and razor wire. Along the north side somebody has kept the grass long, and somebody else hasn't mentioned it."),
    ],
    finds: YARD,
  }),
  pdx(COLUMBIA, 45.5800, -122.5985, {
    id: "pdx_guard_hangar", name: "Hangar One", outdoor: false, environment: building("industrial", "metal"),
    desc: "Room for two fighter jets, and three hundred people live in it. Blankets on wires make streets, and the streets have names chalked on the floor. " +
      "There's a school at one end and a cage of stores at the other. It smells of soap and boiled oats. Nobody looks up when a truck starts, and everybody counts how many leave.",
    exits: [door("out", "pdx_guard_yard", "out to the yard")],
    spawns: [one("cont_quartermaster"), some("cont_family", 2)],
    scenery: [
      sc("the blanket streets", ["blankets", "streets", "street", "wires", "chalk"], "Pennsylvania Avenue is four cots and a potty. Somebody has drawn a front door on their blanket, with a letterbox."),
      sc("the school", ["school", "blackboard", "class"], "Benches and a sheet of plywood painted black. Today's lesson is still up: the three branches of government, with a line through one of them, and a question mark by another."),
      sc("the cold stores", ["cold stores", "cage", "stores", "fridges", "fridge"], "Behind the wire, two hospital fridges hum on their own batteries. A sheet on the door has a column headed IN, a column headed OUT, and a column headed WHO, which has been filled in very neatly every time."),
    ],
    tags: ["shelter"],
    finds: LARDER,
  }),
  pdx(COLUMBIA, 45.5800, -122.5985, {
    id: "pdx_guard_office", name: "The Administrator's Office", outdoor: false, environment: building("public", "masonry", 2),
    desc: "A plain room with a very large desk in it. Two flags, a framed photograph of a building that isn't there now, and a map of the city stuck with pins in four colours. " +
      "In the corner a teletype sits under a dust sheet with the sheet turned back. A camp bed is folded behind the door, and it has been slept in.",
    exits: [door("down", "pdx_guard_yard", "down the stair to the yard", { kind: "door" })],
    spawns: [one("cont_administrator")],
    scenery: [
      sc("the desk", ["desk", "tray", "trays"], "Three trays: IN, OUT and PENDING. PENDING is a foot deep. A letter on top begins 'Dear Mrs. Alvarez, It is with' and doesn't go on."),
      sc("the map", ["map", "pins"], "Blue for registered, green for medicine, red for refused. The black ones aren't in the key. There are eleven of them, and the string of beads hung from the last one looks like a child's."),
      sc("the teletype", ["teletype", "machine", "printer", "orders", "roll"], "An old machine, beautifully kept. A long roll of paper hangs out of it, order after order, each one signed by somebody in a mountain a thousand miles off. The ribbon is new. The line it's meant to be plugged into stops at the skirting board.",
        {
          actions: [{
            verbs: ["tear", "take", "pull", "read"], label: "Tear off the last few orders", once: "player", every: 72, xp: 15,
            give: { template: "cont_orders" },
            text: "You read them first. Then you follow the wire down the wall with your eyes, and get to the end of it, and read them again. The paper tears more loudly than you'd like.",
            room: "{name} tears a strip off the teletype.",
            repeatText: "You've taken what there was. The rest of the roll is blank, with a pencil line ruled down the margin to keep it straight.",
          }],
        }),
    ],
    finds: { easy: ["paper"], medium: ["marker"], hard: ["battery_cells"] },
  }),

  // ---------------- The Canadians: Kelley Point ----------------
  pdx(NORTH, 45.6540, -122.7625, {
    id: "pdx_kelley_landing", name: "The Canadian Landing", outdoor: true,
    desc: "A floating pontoon and a path of duckboards up the sand, very straight, with a rope handrail. At the top is a long white tent with a red leaf on its side. " +
      "Out in the channel lies a grey ship with her lights on. A box for rifles stands at the end of the duckboards, with numbered pegs, like the one for umbrellas in a museum.",
    exits: [
      { dir: "south", to: "pdx_kelley_point", kind: "trail", desc: "along the beach to the point" },
      door("in", "pdx_kelley_hospital", "into the hospital tent"),
      { dir: "north", to: "pdx_nanoose_deck", kind: "boat", desc: "the ship's boat, out to the Nanoose",
        guarded: { faction: "canada", atLeast: -40, refusal: "{guard} steps in front of the boat, going slightly pink. \"I'm so sorry. You're not to come aboard. I did ask.\"" } },
    ],
    spawns: [some("can_sailor", 2)],
    tags: ["water"],
    scenery: [
      sc("the rifle box", ["rifle box", "box", "pegs", "rifles"], "Thirty numbered pegs and thirty brass tags. Eleven rifles, a crossbow, and a rolling pin somebody evidently felt strongly about."),
      sc("the pontoon", ["pontoon", "duckboards", "boards", "handrail"], "Every board is numbered on the underside, so it can all be picked up in one tide and put down somewhere else."),
      sc("the grey ship", ["grey ship", "ship", "nanoose", "channel"], "HMCS Nanoose, a coastal patrol ship, smaller than you'd want. A line of socks is pegged along her rail."),
    ],
    views: { north: "The ship, and Washington behind her." },
    finds: YARD,
  }),
  pdx(NORTH, 45.6540, -122.7625, {
    id: "pdx_kelley_hospital", name: "The Hospital Tent", outdoor: false, safe: true, environment: building("public", "wood"),
    desc: "Forty cots in two rows under white canvas, a stove at each end, and a queue on benches down the side. People who shot at each other last week are lying next " +
      "to each other, being told off for the same cough. A table by the entrance has a kettle on it, and a stack of forms.",
    exits: [door("out", "pdx_kelley_landing", "out to the landing")],
    spawns: [one("can_surgeon"), some("survivor", 1, 60)],
    tags: ["shelter"],
    scenery: [
      sc("the cots", ["cots", "cot", "beds", "rows"], "Each has a number, a blanket and a pair of knitted slippers. Nobody can account for the slippers. They come from Saskatchewan, in sacks."),
      sc("the forms", ["forms", "form", "table"], "HOW DID WE DO TODAY? There's a row of faces to circle, from very sad to very happy. Under 'Any other comments' the top one says, 'I was dead when I came in.'",
        { read: "HOW DID WE DO TODAY? A row of faces to circle, and a line for comments. 'I was dead when I came in.' 'More biscuits.' 'You saved him. I don't know what to put.'" }),
      sc("the kettle", ["kettle", "tea", "stoves", "stove"], "Always on. Nobody has ever been seen to fill it.",
        { actions: [{ verbs: ["drink", "pour", "sip"], label: "Pour yourself some tea", thirst: 25, text: "Strong, sweet and slightly medicinal. Somebody you haven't met pats you on the shoulder as they go by.", room: "{name} pours a mug of tea." }] }),
    ],
    finds: { easy: ["rag", "paper"], medium: ["bandage"], hard: ["acetaminophen"] },
  }),
  pdx(NORTH, 45.6555, -122.7625, {
    id: "pdx_nanoose_deck", name: "The Deck of the Nanoose", outdoor: true, safe: true,
    desc: "Grey paint, coiled rope, and a deck you could eat off if you were asked to. The gun on the bow wears a canvas cover, and the cover has been darned. " +
      "Tomatoes grow in ammunition boxes all along the sunny side. An awning is rigged over the stern, with a door under it leading inside.",
    exits: [
      { dir: "south", to: "pdx_kelley_landing", kind: "boat", desc: "the ship's boat, back to the landing" },
      door("in", "pdx_nanoose_wardroom", "in under the awning to the wardroom"),
    ],
    spawns: [some("can_sailor", 1)],
    tags: ["water"],
    scenery: [
      sc("the gun", ["gun", "cover", "canvas"], "The cover hasn't been off in a good while. There's a wren's nest in the fold of it, and a small typed notice asking you to respect the wren."),
      sc("the tomatoes", ["tomatoes", "tomato", "boxes", "plants"], "Tied up with signal flags. If you know your flags, the plants are asking for medical assistance."),
      sc("the rail", ["rail", "socks", "rope"], "From here you can see both banks, and anything anybody does on either. There are two folding chairs, and a notebook on a string."),
    ],
    views: { view: "Two rivers coming together, brown and green, and people on both sides of them.", south: "The white tent, and the queue." },
    finds: YARD,
  }),
  pdx(NORTH, 45.6555, -122.7625, {
    id: "pdx_nanoose_wardroom", name: "The Wardroom", outdoor: false, safe: true, environment: building("vehicle", "metal"),
    desc: "A low room with a long table bolted to the floor and a picture of a king nobody has had news of. Charts cover the bulkhead. " +
      "A shelf holds a jar of coffee, eleven mugs on hooks, and one hook with a ribbon on it. The radio in the corner is turned down, not off.",
    exits: [door("out", "pdx_nanoose_deck", "out on deck")],
    spawns: [one("can_commander")],
    tags: ["shelter"],
    scenery: [
      sc("the charts", ["charts", "chart", "bulkhead"], "The river as it was surveyed, and in pencil on top, the river as it is. Somebody has marked every clinic, kitchen and grave from here to Astoria, and used the same pencil for all of them."),
      sc("the radio", ["radio", "set", "log"], "Numbers in groups of five go out from here at nine every night. The log has a column for replies. It was ruled with great care, and it is empty."),
      sc("the hooks", ["hooks", "hook", "mugs", "ribbon", "shelf"], "Each mug has a name on it. Nobody touches the ribbon, but it has been dusted."),
    ],
    finds: { easy: ["paper"], medium: ["pdx_coffee"], hard: ["binoculars"] },
  }),

  // ---------------- The Workers' Council: Swan Island ----------------
  pdx(NORTH, 45.5622, -122.7095, {
    id: "pdx_shipyard_hall", name: "The Union Hall", outdoor: false, safe: true, environment: building("industrial", "metal"),
    desc: "The plate shop, cleared to the walls and set with benches. Banners hang from the crane rail: Longshore, Boilermakers, Nurses, and a newer one for Everybody Else. " +
      "A blackboard as long as a bus lists every shift, who worked it, and what it made. At the front there's a table with one chair, and the chair has a short leg, so that nobody gets comfortable.",
    exits: [door("west", "pdx_swan_island", "out to the dry docks"), door("north", "pdx_shipyard_mess", "through to the mess")],
    spawns: [one("council_chair"), some("council_picket", 2)],
    tags: ["shelter"],
    scenery: [
      sc("the banners", ["banners", "banner", "crane rail"], "The old ones are silk and the new one's a tarpaulin. AN INJURY TO ONE, says the tarpaulin, and then the painter ran out of room, and had to go round the corner."),
      sc("the blackboard", ["blackboard", "board", "shifts", "shift"], "Names down the side, hours across the top. Pump, 40 feet of rail, 212 loaves, one stove. At the foot: OWED BY US, and a list twice as long as OWED TO US."),
      sc("the benches", ["benches", "bench", "chair", "table"], "Worn shiny. A vote was held to sand them, and there's a minority report."),
    ],
    finds: YARD,
  }),
  pdx(NORTH, 45.5626, -122.7095, {
    id: "pdx_shipyard_mess", name: "The Shipyard Mess", outdoor: false, safe: true, environment: building("industrial", "metal"),
    desc: "Long tables, one queue, one ladle. The same thing goes on every plate, and people watch the ladle to make sure of it. An oven built out of a ship's boiler " +
      "takes up the end wall. By the hatch hangs a row of tin tokens on nails, one for each shift worked, and a jar for people who haven't got one.",
    exits: [door("south", "pdx_shipyard_hall", "back to the hall")],
    spawns: [one("council_storekeeper")],
    tags: ["shelter", "fire"],
    scenery: [
      sc("the oven", ["oven", "boiler", "loaves", "bread"], "It takes a day to heat and does ninety loaves at a go. A brass plate says it was laid down in 1943, for a ship called the Star of Oregon."),
      sc("the tokens", ["tokens", "token", "nails"], "Washers, stamped with a number. You can tell who's been ill from the gaps."),
      sc("the jar", ["jar", "queue", "ladle", "tables"], "FOR ANYONE SHORT. People put a token in as they pass, not looking at it, so that nobody will feel looked at taking one out."),
    ],
    finds: LARDER,
  }),

  // ---------------- The Commons: the warehouses ----------------
  pdx(EAST, 45.5125, -122.6600, {
    id: "pdx_commons_yard", name: "The Commons Yard", outdoor: true,
    desc: "Four loading docks round a square of cobbles, with every door taken off its hinges and made into a table. Beans climb the fire escapes. A black flag and a " +
      "tea towel dry on the same line. Somebody is always sweeping, somebody is always arguing, and it's often the same person.",
    exits: [
      { dir: "north", to: "pdx_eastside_industrial", kind: "road", desc: "out to the warehouses" },
      { dir: "southwest", to: "pdx_omsi", kind: "trail", desc: "under the tracks to OMSI" },
      door("in", "pdx_commons_kitchen", "into the kitchen"),
    ],
    spawns: [some("commons_hand", 2)],
    scenery: [
      sc("the door tables", ["tables", "table", "doors", "door", "hinges"], "Oak, steel, one with a brass knocker. They took the first one off for firewood, and then somebody put a plate on it."),
      sc("the beans", ["beans", "fire escapes", "escapes", "pots"], "Runner beans, four floors of them. A tag on the lowest pot says PICK SOME, and on the back, SERIOUSLY."),
      sc("the line", ["line", "flag", "washing", "tea towel"], "The flag has a burn in it. The tea towel has the Oregon coast on it. Both get ironed, by somebody who won't admit to it."),
    ],
    finds: { easy: ["wild_greens", "rag"], medium: ["scrap", "rope"], hard: ["canned_food"] },
  }),
  pdx(EAST, 45.5125, -122.6600, {
    id: "pdx_commons_kitchen", name: "The Commons Kitchen", outdoor: false, safe: true, environment: building("commercial", "masonry", 2),
    desc: "Steam, onions and forty conversations. Six pots stand on a range built from filing cabinets, and nobody seems to have been told to stir them, and all of them are being " +
      "stirred. Coats hang on hooks along the wall with a name chalked over each. There's no lock on the larder. There's no door on the larder.",
    exits: [door("out", "pdx_commons_yard", "out to the yard"), door("up", "pdx_commons_loft", "up the ladder to the loft", { kind: "climb" })],
    spawns: [one("commons_cook"), some("survivor", 1, 60)],
    tags: ["shelter", "fire"],
    scenery: [
      sc("the pots", ["pots", "pot", "range", "soup", "stove"], "Soup, soup, tea, soup, something for the dogs, and soup. The spoon in the fifth has a ribbon on it since the incident."),
      sc("the hooks", ["hooks", "hook", "coats", "names"], "Eighty names. A few have a coat and no owner any more, and those get worn by whoever's cold, and hung back up."),
      sc("the larder", ["larder", "shelves", "shelf"], "Never full, never empty. A slate says WE'RE LOW ON and then everything."),
    ],
    finds: LARDER,
  }),
  pdx(EAST, 45.5125, -122.6600, {
    id: "pdx_commons_loft", name: "The Print Loft", outdoor: false, environment: building("commercial", "masonry", 2),
    desc: "A long attic under a slope of skylights, warm from the kitchen below. A hand press stands in the middle on a floor black with ink. Strings criss-cross the rafters " +
      "with sheets pegged out to dry: recipes, songs, a warning about a bridge, and, at the far end, turned to face the wall, some that aren't any of those.",
    exits: [door("down", "pdx_commons_kitchen", "down the ladder to the kitchen", { kind: "climb" })],
    spawns: [one("commons_printer")],
    scenery: [
      sc("the press", ["press", "hand press", "ink", "roller"], "Cast iron, older than the state. A bicycle chain has been added, and an argument about the bicycle chain has been written on the frame in three hands."),
      sc("the drying sheets", ["sheets", "sheet", "strings", "pegs", "recipes", "songs"], "You turn one round. It's a ration card, grey on cream, with an eagle. It's a very good eagle. The line for a name has been left empty, over and over, four hundred times."),
      sc("the skylights", ["skylights", "skylight", "rafters"], "One pane is propped open with a wooden spoon, for the smell. It would also do for a person in a hurry."),
    ],
    finds: { easy: ["paper", "rag"], medium: ["marker", "paper"], hard: ["oil_can"] },
  }),

  // ---------------- The Redoubt: above Stevenson ----------------
  hill(45.7080, -121.8860, {
    id: "redoubt_gate", name: "The Redoubt Gate", outdoor: true,
    environment: { buildingDensity: 0.05, treeCover: 0.8 },
    desc: "The road climbs through firs and stops at a wall of logs with a gate in it that would do for a castle. The bark's still on. A sign lists what they'll trade and " +
      "what they won't. Off to one side, where the trees keep the rain off, the ground has been worn flat by people sitting on it.",
    exits: [
      { dir: "south", to: "gorge_stevenson", kind: "road", desc: "down the hill to Stevenson" },
      { dir: "east", to: "gorge_hood_waterfront", kind: "overland", overland: { hours: 5 }, desc: "a logging road along the bluffs, and a raft over to Hood River" },
      { dir: "north", to: "redoubt_green", kind: "road", desc: "through the gate",
        guarded: { faction: "redoubt", atLeast: 10, flag: "redoubt_known", refusal: "\"That's far enough.\" {guard} doesn't raise their voice or the rifle. \"Folk we know go in. Folk we don't, trade at the gate and go home.\"" } },
    ],
    spawns: [some("redoubt_rifle", 2), one("redoubt_grandmother")],
    tags: ["wild"],
    scenery: [
      sc("the gate", ["gate", "wall", "logs"], "Two feet thick. On the inside of the peephole somebody has cut a row of notches, thirty-one of them, low down, the way you'd mark a child's height."),
      sc("the sign", ["sign", "list"], "Neat black capitals on a sheet of steel.",
        { read: "WE TRADE: SALT, SEED, SHOT, TOOLS. WE DON'T: PEOPLE, STORIES, CREDIT. Then a line in a different hand: 'Sponsor's a full larder. Ask.'" }),
      sc("the worn ground", ["ground", "worn ground", "trees", "firs"], "A ring of stones, a pram with three wheels, a tidy heap of tins. People have waited here a long time for somebody to change their mind."),
    ],
    views: { south: "The river, a mile down, and the bridge like something made of matches." },
    finds: { easy: ["firewood", "wild_greens"], medium: ["rope", "medicinal_herbs"], hard: ["ammo_308"] },
  }),
  hill(45.7092, -121.8860, {
    id: "redoubt_green", name: "The Redoubt Green", outdoor: true,
    environment: { buildingDensity: 0.3, treeCover: 0.4 },
    desc: "A square of mown grass with log houses round it, woodpiles you could set a level on, and hens. A bell hangs from a frame in the middle. Everybody carries a rifle, including " +
      "whoever's hanging out the sheets. On the uphill side, behind a white fence, there's a row of small crosses, and the grass round those is cut with scissors.",
    exits: [
      { dir: "south", to: "redoubt_gate", kind: "road", desc: "out through the gate" },
      door("down", "redoubt_cellar", "down the steps to the Long Cellar",
        { kind: "door", guarded: { faction: "redoubt", atLeast: 25, refusal: "{guard} is somehow already standing on the top step. \"That's what we've got,\" they say. \"All of it. You see why not.\"" } }),
    ],
    spawns: [one("redoubt_marshal"), some("redoubt_rifle", 1)],
    scenery: [
      sc("the bell", ["bell", "frame"], "A school bell. One ring for supper, two for fire. Three is everybody to the wall. The rope's been spliced where it wears, at the height of a child's hand."),
      sc("the crosses", ["crosses", "cross", "fence", "graves", "names"], "Thirty-one, all from the same three months. The names are cut deep. Seven of them share a surname with whoever's on the gate."),
      sc("the houses", ["houses", "woodpiles", "woodpile", "hens", "sheets"], "Every door has a flag by it. They aren't all the same flag, and there are one or two you'd cross a street to get away from. The curtains are gingham."),
    ],
    finds: { easy: ["firewood", "feather"], medium: ["egg", "nails"], hard: ["ammo_3030"] },
  }),
  hill(45.7092, -121.8860, {
    id: "redoubt_cellar", name: "The Long Cellar", outdoor: false,
    environment: { terrain: "underground", treeCover: 0, building: { kind: "bunker", material: "concrete", condition: "intact", floors: 1 } },
    desc: "It goes on and on. Shelves to the ceiling on both sides, lit by a string of bulbs: jars, sacks, tins with the dates turned outward, salt, candles, boots in every size. " +
      "A ledger lies open on a lectern, like a Bible. It's cold, and perfectly dry, and somebody has worked out how long all of it would last, and written the date on the wall.",
    exits: [door("up", "redoubt_green", "up the steps to the green", { kind: "door" })],
    spawns: [one("redoubt_storekeeper")],
    tags: ["shelter"],
    scenery: [
      sc("the shelves", ["shelves", "shelf", "jars", "sacks", "tins", "candles", "boots", "peaches"], "Peaches, beans, peaches, wheat. One shelf is all baby food. Nobody up here has a baby."),
      sc("the ledger", ["ledger", "lectern", "book"], "Every tin in and out for twenty-two years. The first winter takes up forty pages. The writing gets very small, and then for a week it's in somebody else's hand."),
      sc("the date", ["date", "wall", "bulbs"], "It has been crossed out and moved nearer four times."),
    ],
    finds: { easy: ["canned_food"], medium: ["canned_peaches"], hard: ["ammo_308"] },
  }),

  // ---------------- The Interstate: Depot Nine, and the Mexican column ----------------
  {
    id: "i_depot_gate", zone: "interstate", region: "oldtown", outdoor: true, name: "Depot Nine",
    desc: "A highway maintenance yard with a new fence round it, and the same green stencil on everything that can't walk away. Two fuel tanks stand behind sandbags. " +
      "A sign on the wire has been shot at, and then carefully mended, and then shot at. A row of plastic chairs faces the gate, for people with claims.",
    exits: [
      { dir: "east", to: "i_onramp", kind: "road", desc: "out to the on-ramp" },
      { dir: "southeast", to: "overpass", kind: "road", desc: "down the maintenance track to the overpass" },
      door("in", "i_depot_store", "into the depot",
        { guarded: { faction: "continuity", atLeast: 15, refusal: "\"Claims are Thursdays,\" {guard} says, not moving. \"It isn't Thursday.\" You get the feeling that it very seldom is." } }),
    ],
    spawns: [some("cont_regular", 2)],
    tags: ["loot:scrap"],
    scenery: [
      sc("the tanks", ["tanks", "tank", "sandbags", "fuel"], "Twelve thousand gallons each. You knock on one, and it's a long way up before the note changes."),
      sc("the sign", ["sign", "wire", "gate"], "The bullet holes have been filled and sanded.",
        { read: "DEPOT NINE. PROPERTY OF THE UNITED STATES. HELD FOR RELIEF CONVOY 4. Under it, in biro: 'who?'" }),
      sc("the chairs", ["chairs", "chair"], "Orange, from a school. One has a cushion on it, brought from home. Somebody comes a lot."),
    ],
    finds: YARD,
  },
  {
    id: "i_depot_store", zone: "interstate", region: "oldtown", outdoor: false, name: "Depot Nine: the Store", environment: building("industrial", "metal"),
    desc: "A steel shed stacked to the roof with other people's emergencies: cots, water, blankets, bottled gas, all in shrink-wrap, all stamped with the date it was meant to be used by. " +
      "A narrow path runs through the middle to a table with a lamp, a ledger and a chessboard set out for a game against nobody.",
    exits: [door("out", "i_depot_gate", "out to the gate")],
    spawns: [one("cont_warrant")],
    tags: ["shelter"],
    scenery: [
      sc("the stacks", ["stacks", "stack", "cots", "blankets", "water", "shrink-wrap", "gas"], "Convoy Four was to have picked it all up in the first autumn. Mice have been at the cots. Everything else is perfect."),
      sc("the ledger", ["ledger", "table", "lamp"], "FUEL HELD: 21,400 gal. The same figure every day for two years, in ink, initialled. Tucked in the back are nine letters asking for permission to give some of it away. They're all to the same address, and they were all returned."),
      sc("the chessboard", ["chessboard", "chess", "board", "game"], "White has a winning attack and hasn't noticed. Or has, and doesn't want the game to end."),
    ],
    finds: { easy: ["water_bottle"], medium: ["wool_blanket"], hard: ["fuel_can"] },
  },
  {
    id: "i_column", zone: "interstate", region: "riverside", outdoor: true, name: "The Column",
    desc: "Army trucks in two straight lines on the hard shoulder, green, dusty, with an eagle on each door and PLAN DN-III-E under it. Awnings join them into a street. " +
      "A scout compares route notes with a driver while passengers wait beside their luggage. Under the kitchen awning, volunteers hand meals along a serving counter.",
    exits: [
      { dir: "south", to: "i_offramp", kind: "road", desc: "down the shoulder to the off-ramp" },
      { dir: "east", to: "rail_yard", kind: "road", desc: "along the frontage road to the rail yard" },
      door("in", "i_column_kitchen", "in under the awning, to the kitchen"),
    ],
    spawns: [some("mex_soldier", 2), one("mex_captain")],
    scenery: [
      sc("the trucks", ["trucks", "truck", "lines", "eagle"], "Forty when they crossed the river, painted on the first tailgate. Thirty-one now. Between the seats somebody has a goldfish."),
      sc("the passenger list", ["passenger list", "list", "names", "tailgate"], "Pinned to a tailgate under plastic: names, villages, how many children. Four hundred and six people who've been told they're going home. A few have been crossed out, and the ones above them have been told, you can see, because there are flowers."),
      sc("the awnings", ["awnings", "awning", "queue", "counter"], "Tarpaulins cover the serving line and a row of seats. A volunteer leaves room in the queue for someone who needs to sit while waiting."),
    ],
    finds: YARD,
  },
  {
    id: "i_column_kitchen", zone: "interstate", region: "riverside", outdoor: false, safe: true, name: "The Field Kitchen", environment: building("vehicle", "metal"),
    desc: "A truck with its sides let down, a griddle as long as a door, and a machine that turns maize into tortillas at the rate of one a second. Bowls go out one side full " +
      "and come back the other empty. Everybody who isn't carrying something is peeling something.",
    exits: [door("out", "i_column", "out to the trucks")],
    spawns: [one("mex_cook")],
    tags: ["shelter", "fire"],
    scenery: [
      sc("the tortilla machine", ["tortilla machine", "machine", "tortillas", "maize", "Lupita"], "The crew calls it Lupita. A repair date and cleaning instructions are taped to its housing. Its steady output frees the cooks to work on the rest of the meal."),
      sc("the griddle", ["griddle", "bowls", "bowl", "beans"], "Beans, vegetables, and eggs when supplies allow. Condiments are kept to one side so people can choose their own. The crew can tell you what went into each dish."),
      sc("the peelings", ["peelings", "potatoes", "buckets", "peeling"], "Kitchen volunteers sort vegetables into wash bowls. A sergeant demonstrates the job to a new arrival, then makes room at the table."),
    ],
    finds: LARDER,
  },
];

export const FACTION_PLACES: PlaceSeed[] = [
  { id: "pdx_guard_gate", name: "the Guard base", kind: "industrial" },
  { id: "pdx_kelley_landing", name: "the Canadian landing", kind: "dock" },
  { id: "pdx_nanoose_deck", name: "HMCS Nanoose", kind: "dock", deadEnd: true },
  { id: "pdx_shipyard_hall", name: "the Union Hall", kind: "warehouse" },
  { id: "pdx_commons_yard", name: "the Commons", kind: "warehouse" },
  { id: "redoubt_gate", name: "the Redoubt", kind: "camp" },
  { id: "i_depot_gate", name: "Depot Nine", kind: "industrial" },
  { id: "i_column", name: "the Column", kind: "camp" },
];

/** Ways from the rooms that were already there, to these. [from, exit] */
export const FACTION_LINKS: [string, Exit][] = [
  ["pdx_airport", { dir: "south", to: "pdx_guard_gate", kind: "road", desc: "the service road to the Guard base" }],
  ["pdx_grotto", { dir: "northwest", to: "pdx_guard_gate", kind: "overland", overland: { hours: 1 }, desc: "up the frontage road to the Guard base" }],
  ["pdx_columbia_slough", { dir: "southeast", to: "pdx_guard_yard", kind: "trail", hidden: { dc: 13 }, desc: "up the bank and through a cut in the fence" }],
  ["pdx_kelley_point", { dir: "north", to: "pdx_kelley_landing", kind: "trail", desc: "along the beach to a white tent" }],
  ["pdx_swan_island", { dir: "east", to: "pdx_shipyard_hall", kind: "door", desc: "into the plate shop, where there are lights" }],
  ["pdx_eastside_industrial", { dir: "south", to: "pdx_commons_yard", kind: "road", desc: "through an arch, toward the smell of onions" }],
  ["pdx_omsi", { dir: "east", to: "pdx_commons_yard", kind: "trail", desc: "under the tracks to the Commons" }],
  ["gorge_stevenson", { dir: "north", to: "redoubt_gate", kind: "road", desc: "up the hill, into the firs" }],
  ["gorge_hood_waterfront", { dir: "northwest", to: "redoubt_gate", kind: "overland", overland: { hours: 5 }, desc: "a raft to the far shore, and a logging road west into the firs" }],
  ["i_onramp", { dir: "west", to: "i_depot_gate", kind: "road", desc: "to a fenced maintenance yard" }],
  ["overpass", { dir: "northwest", to: "i_depot_gate", kind: "road", desc: "up the maintenance track to a fenced yard" }],
  ["i_offramp", { dir: "north", to: "i_column", kind: "road", desc: "up the shoulder, where trucks are parked in rows" }],
  ["rail_yard", { dir: "north", to: "i_column", kind: "road", desc: "along the frontage road, toward music" }],
];

/** The box of vaccine that came off a Continuity truck, and is still in the slough. */
export const FACTION_SCENERY: Record<string, Scenery[]> = {
  pdx_columbia_slough: [sc("the drowned truck", ["drowned truck", "truck", "cab", "tailgate", "strap", "frosted box", "box"], "A green truck, nose down in the lilies, with a line of holes stitched along the door. CONTINUITY, says the stencil, upside down in the water. Something the size of a picnic box is still strapped in the back, and there's frost on it.",
    {
      actions: [{
        verbs: ["unstrap", "take", "search", "open"], label: "Unstrap the frosted box", energy: 6, once: "player", every: 72, xp: 10,
        give: { template: "cont_cold_box" },
        text: "You wade out to your ribs. The strap's frozen to the buckle, and then it isn't. The box is heavier than it looks, and it hums.",
        room: "{name} wades out to the drowned truck and comes back with a box.",
        repeatText: "Water, weed, and a map with one road marked on it. There's nothing left to unstrap.",
      }],
    })],
};

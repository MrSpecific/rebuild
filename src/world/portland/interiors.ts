// What's inside the buildings on Portland's street corners (see streets.ts).
//
// A building on a corner is a place of its own: the sidewalk out front, the inside, a way
// through to the back (an alley, a yard, a loading lot that comes out on the next street), and
// for taller buildings, an upper floor or the roof. Each building type has its own inside; what
// people have made of it since (a camp, a workshop, stripped bare) is picked by a stable hash.

import type { EnvironmentProfile, Finds, Scenery } from "../../engine/types";
import type { PlaceKind } from "../atlas";
import { MORE_USES } from "./more-rooms";
import type { Bit, Flavour } from "./streets";

const sc = (name: string, keywords: string[], desc: string): Scenery => ({ name, keywords, desc });

export interface RoomSpec { name: string; desc: string; scenery: Scenery[]; finds?: Finds }

export interface Interior {
  kind: PlaceKind;
  /** Short name, used in room names: "the bank tower". */
  title: string;
  building: NonNullable<EnvironmentProfile["building"]>;
  /** The sidewalk out front. */
  front: string;
  /** `outdoor`: a courtyard, say. */
  inside: RoomSpec & { outdoor?: boolean };
  /** Upstairs or the roof, for taller buildings. */
  up?: RoomSpec & { outdoor?: boolean };
  /**
   * A tall building: how many storeys (picked per building between min and max), more floors to
   * explore above the first one up (cycled), and the roof. Floors are named "<building>, 14th
   * floor", and the roof says how many floors up it is, so heights can be read from the names.
   */
  tall?: { min: number; max: number; floors: RoomSpec[]; roof: RoomSpec };
  /** Small things to find once, by searching a particular spot inside. */
  stash: { name: string; keywords: string[]; desc: string; give: string[] };
}

const FIND_INSIDE: Finds = { easy: ["rag", "paper"], medium: ["matches", "canned_food", "water_bottle"], hard: ["bandage", "lighter"] };
const FIND_WORK: Finds = { easy: ["scrap", "wire", "rag"], medium: ["pipe", "rope", "oil_can"], hard: ["crowbar"] };
const FIND_HOME: Finds = { easy: ["rag", "paper", "firewood"], medium: ["canned_peaches", "matches", "canned_soup"], hard: ["bandage"] };

/** Keyed by the building's scenery name in streets.ts. */
export const INTERIORS: Record<string, Interior> = {
  "the bank tower": {
    kind: "tower", title: "the bank tower", building: { kind: "commercial", material: "concrete", condition: "damaged", floors: 20 },
    front: "Granite steps climb to a row of glass doors under a bronze canopy. Most of the doors are gone, and leaves have drifted in across the lobby floor beyond.",
    inside: { name: "Bank tower lobby", desc: "A lobby of grey marble two storeys high, cold as a cave. Teller counters run along one wall behind thick glass. The elevator doors stand open on dark shafts, and a stairwell door is propped with a fire extinguisher.",
      scenery: [sc("the teller counters", ["counters", "teller", "glass", "windows"], "Marble counters behind bulletproof glass, the little slide-trays still in place. Someone has written PRICES HAVE CHANGED on the glass in lipstick."),
        sc("the cash machine", ["cash machine", "atm", "machine"], "A cash machine set into the marble. People have been at it with crowbars, and it has outlasted all of them."),
        sc("the elevator shafts", ["elevators", "elevator", "shafts", "doors"], "Brushed steel doors open on black shafts. Cables hang down into the dark. A cold draught comes up from the basement.")], finds: FIND_INSIDE },
    up: { name: "Bank tower, upper offices", outdoor: false, desc: "Up the stairs, an office floor of grey cubicles, windows out on two sides. The wind comes straight through.",
      scenery: [sc("the cubicles", ["cubicles", "desks", "partitions", "chairs"], "Grey fabric partitions in rows. Photos of somebody's children are still pinned up. Most of the chairs have gone for firewood."),
        sc("the view", ["view", "windows", "city", "bridges"], "Every bridge in the city, the river curling between them, and the mountains: Hood, St. Helens, and Adams far off, when the cloud allows.")], finds: FIND_INSIDE },
    tall: { min: 14, max: 30, floors: [
      { name: "", desc: "A floor of glass-walled meeting rooms around a dead atrium of potted trees, now dead too. Whiteboards still carry the last meeting's arrows and figures. Wind sings in a broken pane.",
        scenery: [sc("the whiteboards", ["whiteboards", "whiteboard", "arrows", "figures"], "Arrows, boxes and percentages from a meeting about next year. Somebody has added, in different ink: THERE WASN'T ONE.")] },
      { name: "", desc: "A law firm's floor: dark wood, leather chairs, walls of bound books nobody will read. A corner office has been made into a bedroom with a view.",
        scenery: [sc("the corner office", ["corner office", "office", "bedroom", "leather chairs"], "A big corner office, a mattress on the rug, a camp stove on the desk. Somebody lives at the top of the city.")] },
      { name: "", desc: "A trading floor of long desks and dead screens, chairs scattered as if everyone stood up at once. Pigeons have found a way in and the carpet shows it.",
        scenery: [sc("the dead screens", ["screens", "monitors", "desks"], "Rows of black screens, six to a desk. Your reflection in every one.")] },
    ], roof: { name: "", desc: "Out through a service door onto the roof: gravel, humming nothing, dead cooling units, a window-washing crane, and wind that never stops. The whole city lies below you.",
      scenery: [sc("the window-washing crane", ["crane", "gantry", "cradle"], "A steel gantry on rails around the roof edge, its cradle hanging over the side on cables. Not for the faint-hearted."),
        sc("the cooling units", ["cooling units", "units", "vents"], "Big grey boxes, fans still. Something to get behind when the wind or anything else comes at you.")] } },
    stash: { name: "the deposit-box room", keywords: ["deposit boxes", "boxes", "vault", "deposit-box room"], desc: "A room of little steel doors behind a round vault door, swung open. Most of the boxes have been pried. Not all.", give: ["dollars", "lighter", "matches"] },
  },
  "the parking garage": {
    kind: "building", title: "the parking garage", building: { kind: "commercial", material: "concrete", condition: "damaged", floors: 6 },
    front: "A concrete ramp curves up out of sight under an unmarked concrete arch. The pay booth beside it is smashed, its barrier arm snapped off.",
    inside: { name: "Parking garage, ground level", desc: "Low concrete ceilings, pillars, and cars parked nose to tail, dust thick on every windshield. It's dim and dry in here and smells of oil and pigeons. A ramp spirals up.",
      scenery: [sc("the dusty cars", ["cars", "car", "windshields", "pillars"], "Rows of cars in their bays, tyres flat. Most have been opened and searched. Pillars and car bodies make good cover."),
        sc("the pay booth", ["booth", "pay booth", "barrier"], "A glass booth with a stool and a cash drawer, long empty. Somebody has slept in it.")], finds: FIND_WORK },
    up: { name: "Parking garage, top deck", outdoor: true, desc: "The open top deck, six levels up, puddles in every low spot. A few cars, a ring of stones where someone cooks, and a view over the roofs. You can see who's coming from a long way off.",
      scenery: [sc("the fire ring", ["fire", "ring", "stones", "ashes"], "A ring of bricks with old ashes and a grill across it. Someone has cooked up here, out of sight of the street."),
        sc("the parapet", ["parapet", "wall", "edge", "view"], "A waist-high concrete wall around the deck. Good for looking over. Good to duck behind.")], finds: FIND_WORK },
    stash: { name: "a car's trunk", keywords: ["trunk", "boot", "station wagon"], desc: "An old station wagon tucked into a corner bay, its trunk still shut.", give: ["fuel_can", "rope", "water_bottle"] },
  },
  "the department store": {
    kind: "building", title: "the department store", building: { kind: "commercial", material: "masonry", condition: "damaged", floors: 5 },
    front: "Display windows run along the sidewalk, glass gone, mannequins still posed in last season's coats. The revolving door is frozen half-turned.",
    inside: { name: "Department store floor", desc: "A huge shop floor in half-dark: cosmetics counters, racks of clothes picked over a hundred times, an escalator going nowhere. Light comes in grey from the windows. It goes on further than you can see.",
      scenery: [sc("the clothes racks", ["racks", "clothes", "coats", "rails"], "Rail after rail, mostly bare hangers. What's left is the stuff nobody wanted: sequins, silk ties, a lot of beige."),
        sc("the escalator", ["escalator", "stairs", "steps"], "A dead escalator, now just a steep metal staircase. It climbs into darkness.")], finds: FIND_INSIDE },
    up: { name: "Department store, home goods", outdoor: false, desc: "Up the dead escalator: furniture, beds, kitchenware, all in display rooms that look like homes nobody lived in. Somebody has moved into one, a whole family's things laid out on a show bed.",
      scenery: [sc("the show rooms", ["rooms", "show rooms", "beds", "furniture", "kitchens"], "Little pretend rooms, three walls each: a bedroom, a kitchen, a den. One has real blankets on its bed, a pot on its stove.")], finds: FIND_HOME },
    tall: { min: 4, max: 6, floors: [
      { name: "", desc: "Men's and women's coats, shoes in boxes to the ceiling, mirrors everywhere. Everything warm went long ago; the party clothes are all still here.",
        scenery: [sc("the mirrors", ["mirrors", "mirror", "fitting rooms"], "Full-length mirrors on every pillar. You look like someone who walked a long way.")] },
      { name: "", desc: "Staff only, it says. There are offices up here, a staff canteen, a stockroom. The canteen has become a kitchen for whoever lives in the store.",
        scenery: [{ ...sc("the canteen", ["canteen", "kitchen", "tables", "stove", "fire"], "A staff canteen with a tended woodstove in the old salad bar. A flat iron plate holds cooking pots."), cooking: true }] },
    ], roof: { name: "", desc: "The store's flat roof, the steel frame of its old lettering along the edge, ducts and skylights, and a view along the street both ways.",
      scenery: [sc("the skylights", ["skylights", "skylight", "ducts"], "Grimy skylights over the shop floors, a few smashed. Don't step on them.")] } },
    stash: { name: "the stockroom shelves", keywords: ["stockroom", "shelves", "boxes"], desc: "A stockroom behind a 'staff only' door, shelves to the ceiling, almost all bare.", give: ["leather_jacket", "rag", "backpack"] },
  },
  "the hotel": {
    kind: "building", title: "the hotel", building: { kind: "commercial", material: "masonry", condition: "damaged", floors: 9 },
    front: "A hotel's brass revolving door, a torn red awning, and a doorman's podium, empty. Brass letters spell the hotel's name over the entrance.",
    inside: { name: "Hotel lobby", desc: "A lobby of dark wood and faded carpet, a chandelier hanging dead overhead. Armchairs stand in little groups as if waiting for guests. Behind the front counter, key hooks, most empty.",
      scenery: [sc("the front counter", ["counter", "reception", "keys", "hooks"], "A long wooden counter, its bell missing. Room keys hang on hooks behind, brass tags with numbers."),
        sc("the chandelier", ["chandelier", "crystal", "ceiling"], "Crystal drops, grey with dust. Some have been taken: they make good fire-starters in the sun.")], finds: FIND_INSIDE },
    up: { name: "Hotel corridor, upper floor", outdoor: false, desc: "A long corridor, carpet soft with damp, doors on both sides. Some rooms are open and empty; some are shut and quiet; one has a candle burning behind its door some nights.",
      scenery: [sc("the room doors", ["doors", "rooms", "numbers"], "Numbered doors, a few kicked in. The rooms beyond are all alike: two beds, a TV, a window on the street.")], finds: FIND_HOME },
    tall: { min: 6, max: 12, floors: [
      { name: "", desc: "Another corridor of numbered doors, the carpet patterned with roses, the ice machine dead in its alcove. A room service tray still waits outside one door.",
        scenery: [sc("the room service tray", ["tray", "room service", "plates"], "A silver tray, two plates, a cloche. Whatever was under it is long gone. The little bud vase still has a dry rose.")] },
      { name: "", desc: "The suites: double doors, a corridor wider than the others, a view down over the street from a tall window at its end. One suite has been made into a home, its door painted with a sun.",
        scenery: [sc("the painted door", ["door", "suite", "sun"], "A suite door painted with a big yellow sun. Knock first.")] },
    ], roof: { name: "", desc: "The hotel's flat roof, a water tank on legs, the old neon letters of its name standing along the parapet, taller than you. The street a long way down.",
      scenery: [sc("the neon letters", ["letters", "neon", "name"], "The hotel's name in giant metal letters, their neon tubes broken. You could hide behind an O.")] } },
    stash: { name: "the housekeeping cart", keywords: ["cart", "housekeeping", "linens"], desc: "A housekeeping cart abandoned in a corner, linens still folded on it.", give: ["rag", "bandage", "matches"] },
  },
  "the walled-off lobby": {
    kind: "building", title: "the walled office lobby", building: { kind: "commercial", material: "concrete", condition: "damaged", floors: 12 },
    front: "A wall of old office doors, stacked and wired, closes off the building's ground floor. One door in the middle has hinges and a rope handle.",
    inside: { name: "Walled office lobby", desc: "Behind the wall of doors: a dim office lobby that someone has made a camp. A ring of chairs around a fire pit dug into the floor tiles, bedrolls against the wall, a water jug.",
      scenery: [sc("the fire pit", ["fire", "pit", "chairs", "ring"], "A hole chopped in the floor tiles and lined with bricks. The chairs around it are office chairs, wheels off."),
        sc("the bedrolls", ["bedrolls", "beds", "blankets"], "Blankets and foam pads rolled up neatly against the wall. Whoever lives here keeps it tidy.")], finds: FIND_HOME },
    stash: { name: "the mail slots", keywords: ["mail slots", "slots", "mailboxes"], desc: "A wall of brass mail slots, one for each office upstairs. A few still have something in them.", give: ["paper", "dollars", "lighter"] },
  },
  "the cast-iron front": {
    kind: "building", title: "the cast-iron building", building: { kind: "commercial", material: "masonry", condition: "damaged", floors: 3 },
    front: "Iron columns frame tall arched windows. A hand-painted shingle over the door shows a hammer and anvil.",
    inside: { name: "Cast-iron building workshop", desc: "A long, high room with a pressed-tin ceiling, turned into a workshop. A forge glows in an old fireplace. Benches along the walls are covered in tools, half-made things and scrap sorted into tins.",
      scenery: [{ ...sc("the forge", ["forge", "fireplace", "coals", "anvil"], "An old marble fireplace with a forge built into it, bellows made from a car's air pump. Coals glow beneath a small side grate for heating a meal. An anvil from a railroad rail."), cooking: true },
        sc("the benches", ["benches", "tools", "tins", "scrap"], "Every tool you can think of, and some you can't, hung on nails. Scrap sorted by kind into coffee tins.")], finds: FIND_WORK },
    up: { name: "Cast-iron building, upstairs flat", outdoor: false, desc: "Up a narrow stair, a flat of three small rooms with tall windows on the street. Someone's home: a bed, a stove, drying herbs, a cat.",
      scenery: [sc("the drying herbs", ["herbs", "bunches", "lavender"], "Bunches of rosemary, lavender and mint hang from the curtain rail, the room full of their smell.")], finds: FIND_HOME },
    stash: { name: "the scrap tins", keywords: ["tins", "coffee tins", "scrap"], desc: "Coffee tins of sorted bolts, nails, springs and wire. One tin is labelled FREE.", give: ["scrap", "wire", "pipe"] },
  },
  "the neon dragon": {
    kind: "shop", title: "the dragon bar", building: { kind: "commercial", material: "masonry", condition: "damaged", floors: 2 },
    front: "A narrow bar front under a long neon dragon, unlit. The door is painted red.",
    inside: { name: "The dragon bar", desc: "A dim bar, all dark wood and red vinyl booths, a long mirror behind the bottles. It's open again, after a fashion: candles on the tables, something clear and fierce in jars behind the bar.",
      scenery: [sc("the booths", ["booths", "vinyl", "tables", "candles"], "Red vinyl booths, patched with tape. Candles in jars on every table."),
        sc("the bar mirror", ["mirror", "bottles", "jars", "bar"], "A long mirror, cracked in one corner. Old bottles line the shelves, empty, kept for show. The real drink is in the jars.")], finds: FIND_INSIDE },
    stash: { name: "the till", keywords: ["till", "register", "cash register"], desc: "An old brass cash register at the end of the bar, its drawer stuck.", give: ["dollars", "bourbon", "gin", "vodka"] },
  },
  "the red lanterns": {
    kind: "shop", title: "the noodle house", building: { kind: "commercial", material: "masonry", condition: "damaged", floors: 2 },
    front: "Faded red lanterns over a shuttered restaurant front. Duck is still promised in gold paint on the window.",
    inside: { name: "Noodle house", desc: "A small restaurant, chairs up on the tables. The kitchen behind a swing door is all stainless steel and woks hanging on hooks. It smells of old oil and, faintly, of star anise.",
      scenery: [sc("the woks", ["woks", "kitchen", "steel", "hooks"], "Big black woks, still seasoned. A good wok is worth a lot these days."),
        sc("the tables", ["tables", "chairs", "lazy susan"], "Round tables with lazy susans, chairs stacked on top. Someone has been eating here: a clean bowl, chopsticks.")], finds: FIND_INSIDE },
    stash: { name: "the pantry", keywords: ["pantry", "shelves", "jars"], desc: "A narrow pantry behind the kitchen. Most of it was eaten long ago.", give: ["canned_soup", "green_tea", "black_tea", "crackers"] },
  },
  "the old hotel": {
    kind: "building", title: "the old hotel", building: { kind: "residential", material: "masonry", condition: "damaged", floors: 5 },
    front: "A narrow brick hotel front, its door a steel grille, its name in faded paint on the brick five floors up.",
    inside: { name: "Old hotel hallway", desc: "A narrow hall and a narrow stair. The rooms are tiny, a bed and a sink each; most doors stand open. It's quiet. Some of the rooms are lived in, and their doors are shut.",
      scenery: [sc("the tiny rooms", ["rooms", "doors", "beds", "sinks"], "Rooms the size of a closet, each with an iron bed and a sink. Somebody's mother lived in one of these once, maybe.")], finds: FIND_HOME },
    up: { name: "Old hotel roof", outdoor: true, desc: "Up the last stair and through a hatch: a flat tar roof, water tanks, a garden in buckets. Old Town's roofs all around, close enough to jump to.",
      scenery: [sc("the bucket garden", ["buckets", "garden", "tomatoes", "beans"], "Five-gallon buckets of tomatoes, beans and squash, watered from the old roof tank."),
        sc("the water tank", ["tank", "water tank", "cistern"], "A wooden water tank on iron legs, collecting rain.")], finds: FIND_HOME },
    stash: { name: "a loose floorboard", keywords: ["floorboard", "board", "floor"], desc: "A floorboard in one of the empty rooms is loose at one end.", give: ["dollars", "lighter", "knife"] },
  },
  "the loft building": {
    kind: "building", title: "the loft building", building: { kind: "residential", material: "masonry", condition: "intact", floors: 5 },
    front: "A brick warehouse turned lofts, its old loading dock now a terrace of pots and climbing beans. A steel door stands half open.",
    inside: { name: "Loft building, ground floor", desc: "A big open loft, brick walls and timber posts, a freight elevator's iron cage at one end. It's a shared kitchen now: long tables, a wood stove, jars of everything on open shelves.",
      scenery: [sc("the shared kitchen", ["kitchen", "stove", "tables", "jars", "shelves"], "A wood stove made from an oil drum, long tables, jars of beans and grains on shelves. A card says: WASH YOUR BOWL."),
        sc("the freight elevator", ["freight elevator", "elevator", "cage"], "A wooden freight elevator in an iron cage, its rope pulled by hand. It still works, slowly.")], finds: FIND_HOME },
    up: { name: "Loft building, roof garden", outdoor: true, desc: "The roof is all garden: raised beds, a chicken run, rain barrels, and a view of the Fremont Bridge's arch. Bees work the flowers.",
      scenery: [sc("the raised beds", ["beds", "garden", "vegetables", "flowers", "bees", "barrels", "rain barrels", "chicken run"], "Raised beds of kale, beans, squash and flowers for the bees. Somebody here knows what they're doing.")], finds: FIND_HOME },
    stash: { name: "the tool closet", keywords: ["closet", "tool closet", "tools"], desc: "A narrow closet under the stairs, full of garden tools.", give: ["rope", "knife", "water_bottle"] },
  },
  "the condo tower": {
    kind: "tower", title: "the condo tower", building: { kind: "residential", material: "concrete", condition: "damaged", floors: 12 },
    front: "A glass condo tower over a gutted ground floor. A doorway has been cut through the old lobby glass and framed with timber.",
    inside: { name: "Condo tower lobby", desc: "A gutted lobby, glass on two sides, rain blowing in. The mailboxes have been torn off the wall. The stairwell is the only way up, its door marked with a painted arrow.",
      scenery: [sc("the stairwell", ["stairwell", "stairs", "arrow", "door"], "A concrete stairwell with a painted arrow: UP = PEOPLE, KNOCK. It's dark, but somebody has tied a rope along the rail.")], finds: FIND_INSIDE },
    up: { name: "Condo tower, eighth floor", outdoor: false, desc: "A hallway of apartments, most doors open. Through them, floor-to-ceiling windows and the whole river below. Some flats are lived in: curtains, plants, a smell of soup.",
      scenery: [sc("the windows", ["windows", "view", "river", "glass"], "Floor-to-ceiling windows on the river, the bridges, the mountains. Worth climbing for."),
        sc("the apartments", ["apartments", "flats", "doors", "plants"], "Doors open on bare rooms, or shut on lived-in ones. Somebody's kept their houseplants alive all these years.")], finds: FIND_HOME },
    tall: { min: 8, max: 16, floors: [
      { name: "", desc: "A residents' gym and a lounge with a dead fireplace and leather sofas. Treadmills face the windows as if running toward the view.",
        scenery: [sc("the treadmills", ["treadmills", "gym", "machines"], "Treadmills facing the river. Somebody has strung washing between them.")] },
      { name: "", desc: "A corridor of flats, some doors marked with chalk: EMPTY, TAKEN, DON'T. Through the open ones, kitchens of marble and steel, and views worth more than anything inside.",
        scenery: [sc("the chalk marks", ["chalk", "marks", "doors"], "EMPTY. TAKEN. DON'T. One door has just a drawn eye.")] },
    ], roof: { name: "", desc: "The roof deck: a dry hot tub, planters gone to weeds, deck chairs blown into a corner. Glass railings all round, and the city below.",
      scenery: [sc("the hot tub", ["hot tub", "tub", "deck chairs"], "A hot tub full of rainwater and leaves. A frog lives in it.")] } },
    stash: { name: "the storage cages", keywords: ["cages", "storage", "lockers"], desc: "Wire storage cages in the basement, one per flat. Most have been cleared out.", give: ["backpack", "rope", "canned_food"] },
  },
  "the gallery": {
    kind: "shop", title: "the gallery", building: { kind: "public", material: "masonry", condition: "intact", floors: 1 },
    front: "A white gallery front, big windows, its door propped open with a lump of sculpture.",
    inside: { name: "The charcoal gallery", desc: "White walls, floor to ceiling, covered in charcoal drawings: faces, mostly, with names and dates. People come here to draw the people they've lost. It's very quiet.",
      scenery: [sc("the drawings", ["drawings", "faces", "charcoal", "walls", "names"], "Hundreds of faces. Old people, children, dogs. Names written under them. A tin of charcoal sticks sits by the door for anyone who wants to add one.")], finds: FIND_INSIDE },
    stash: { name: "the flat files", keywords: ["flat files", "drawers", "prints"], desc: "A cabinet of wide, shallow drawers for prints. Most are empty; a few still hold paper.", give: ["paper", "paper", "matches"] },
  },
  "the copper tanks": {
    kind: "building", title: "the brewery", building: { kind: "industrial", material: "masonry", condition: "damaged", floors: 2 },
    front: "Big windows showing copper brewing tanks, and a door with a hand-painted card: BEER WHEN THERE IS BEER.",
    inside: { name: "The brewhouse", desc: "Copper kettles and steel tanks, hoses, a smell of malt and yeast. One tank has been cleaned and something is bubbling in it again. A long bar runs along the windows.",
      scenery: [sc("the copper tanks", ["tanks", "copper", "kettles", "hoses"], "Brewing kettles green with age, all but one. That one shines, and it's warm to the touch."),
        sc("the bar", ["bar", "taps", "stools"], "A long wooden bar, stools along it, taps that pour nothing. The brewer serves from a jug.")], finds: FIND_INSIDE },
    stash: { name: "the grain sacks", keywords: ["grain", "sacks", "malt", "barley"], desc: "Sacks of old malt in the back, most of it mouldy. Some isn't.", give: ["grain", "ipa", "stout", "pale_ale"] },
  },
  "the warehouse": {
    kind: "warehouse", title: "the warehouse", building: { kind: "industrial", material: "metal", condition: "damaged", floors: 1 },
    front: "A corrugated-steel warehouse front, one roll-up door jammed a foot open. You could roll under.",
    inside: { name: "Warehouse floor", desc: "A long steel shed, dim, pigeons in the rafters. Shelving runs in rows into the dark, mostly bare. Forklifts sit where they stopped. It smells of oil and wet cardboard.",
      scenery: [sc("the shelving", ["shelving", "shelves", "racks", "rows"], "Steel racking three storeys high, empty but for a few shrink-wrapped mysteries at the top."),
        sc("the forklifts", ["forklifts", "forklift", "machinery"], "Two forklifts, tyres flat, batteries long dead. Heavy steel, good cover.")], finds: FIND_WORK },
    stash: { name: "a shrink-wrapped bundle", keywords: ["bundle", "shrink-wrap", "wrap"], desc: "A shrink-wrapped bundle on a low shelf, half hidden behind a forklift.", give: ["rope", "wire", "fuel_can"] },
  },
  "the machine shop yard": {
    kind: "industrial", title: "the machine shop", building: { kind: "industrial", material: "metal", condition: "damaged", floors: 1 },
    front: "A chain-link fence around a yard of rusting lathes and drill presses, its sliding fence pushed open.",
    inside: { name: "Machine shop", desc: "A low shop of oil and steel: a big lathe, a milling machine, tool chests on wheels. Someone still works here with hand tools, and keeps it swept.",
      scenery: [sc("the tool chests", ["tool chests", "chests", "drawers", "tools"], "Red steel tool chests, drawers labelled in a neat hand. Some drawers are locked."),
        sc("the lathe", ["lathe", "mill", "machines", "machinery"], "A big engine lathe, oiled and covered with a tarp. Without power it's a sculpture. But someone keeps it oiled.")], finds: FIND_WORK },
    stash: { name: "the scrap bin", keywords: ["scrap bin", "bin", "offcuts"], desc: "A steel bin of offcuts and swarf by the back door.", give: ["scrap", "pipe", "wire"] },
  },
  "the furniture warehouse": {
    kind: "warehouse", title: "the furniture warehouse", building: { kind: "commercial", material: "concrete", condition: "damaged", floors: 2 },
    front: "Plate-glass windows, smashed, show sofas stacked to the ceiling. A door has been cut through a window frame.",
    inside: { name: "Furniture showroom", desc: "Sofas, armchairs, beds and lamps in a maze, half of it pushed into walls and rooms by people who've lived here. It's surprisingly cosy. Somewhere in the maze someone is snoring.",
      scenery: [sc("the sofa maze", ["sofas", "maze", "beds", "armchairs"], "A maze of furniture, some of it built into little dens. Mind whose den you walk into.")], finds: FIND_HOME },
    stash: { name: "under the cushions", keywords: ["cushions", "cushion", "sofa"], desc: "So many sofa cushions. Things fall down the back of sofas.", give: ["dollars", "lighter", "scrap"] },
  },
  "the corner store": {
    kind: "shop", title: "the corner store", building: { kind: "commercial", material: "wood", condition: "intact", floors: 2 },
    front: "A corner store with jars in the window and a hand-lettered price card.",
    inside: { name: "Corner store", desc: "A small shop with wooden shelves, jars and sacks of what people grow and make: beans, honey, pickles, soap, candles. A counter at the back, a ledger, a cat asleep on the scales.",
      scenery: [sc("the shelves of jars", ["jars", "shelves", "honey", "pickles", "beans", "sacks", "candles", "soap"], "Every jar labelled by hand. What it is, when it was made, and who made it."),
        sc("the ledger", ["ledger", "book", "accounts"], "A big ledger of who owes what to whom. Most debts here are paid in eggs.")], finds: FIND_INSIDE },
    stash: { name: "the back stockroom", keywords: ["stockroom", "back room", "crates"], desc: "A narrow back room stacked with empty crates and a few full ones.", give: ["canned_food", "pdx_honey", "pdx_hazelnuts", "pdx_marionberry_jam"] },
  },
  "the theatre": {
    kind: "venue", title: "the theatre", building: { kind: "public", material: "masonry", condition: "damaged", floors: 2 },
    front: "An old movie palace front: a ticket booth, posters for films from long ago behind glass, a marquee with half its letters.",
    inside: { name: "Theatre auditorium", desc: "A dark auditorium of red seats sloping down to a torn screen. It smells of dust and old popcorn. A hand-cranked projector sits on a cart in the aisle, a reel ready.",
      scenery: [sc("the projector", ["projector", "reel", "cart", "crank"], "A projector converted to a hand crank and a car headlight. Somebody runs films here some nights, to a full house."),
        sc("the seats", ["seats", "rows", "aisle"], "Red velvet seats in rows, a few missing. People sleep across them on cold nights.")], finds: FIND_INSIDE },
    up: { name: "Theatre projection booth", outdoor: false, desc: "A tiny room up a ladder, little windows looking down on the auditorium. Film cans in stacks, some labelled, some not.",
      scenery: [sc("the film cans", ["film cans", "cans", "films", "reels"], "Round steel cans of film, labels faded. Some of these haven't been watched in thirty years.")], finds: FIND_INSIDE },
    stash: { name: "the concession stand", keywords: ["concession", "stand", "candy"], desc: "A glass concession counter, long looted. Things get kicked under counters.", give: ["crackers", "lighter", "dollars"] },
  },
  "the bicycle shop": {
    kind: "shop", title: "the bike shop", building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 },
    front: "Bikes hang in the window of a little wooden shop. A tyre inflator on a chain by the door is free to use.",
    inside: { name: "Bike shop", desc: "Bikes hang from the ceiling by the dozen. The floor is a working shop: a stand, a wheel truing jig, tins of parts. The smith works on a stool, singing to themselves.",
      scenery: [sc("the hanging bikes", ["bikes", "bicycles", "ceiling", "hooks"], "Road bikes, cargo bikes, kids' bikes, a tandem. Bikes are how Portland moves now."),
        sc("the parts tins", ["tins", "parts", "chains", "spokes"], "Chains, spokes, brake pads and inner tubes, sorted into tins.")], finds: FIND_WORK },
    stash: { name: "the inner-tube pile", keywords: ["inner tubes", "tubes", "pile"], desc: "A heap of old inner tubes, too patched to use. Good rubber, though.", give: ["rope", "wire", "scrap"] },
  },
  "the pub": {
    kind: "shop", title: "the pub", building: { kind: "commercial", material: "wood", condition: "intact", floors: 2 },
    front: "A low wooden pub front, smoke from the chimney, its door open on warmth and voices.",
    inside: { name: "The pub", desc: "A low-beamed room, a fire going, tables full of people with stories. The beer is thin, the cider is good, and nobody asks where you came from until you've had a drink.",
      scenery: [sc("the fire", ["fire", "fireplace", "hearth"], "A big brick fireplace, always going. The best seats are the ones nearest it."),
        sc("the tables", ["tables", "drinkers", "voices", "stories"], "Tables of drinkers and talkers. The talk is weather, raiders, prices and old times.")], finds: FIND_INSIDE },
    stash: { name: "the lost-and-found box", keywords: ["lost and found", "box", "lost"], desc: "A box behind the bar: LOST & FOUND. People leave things in pubs.", give: ["knife", "zippo_lighter", "wool_scarf", "dry_cider"] },
  },
  "the record store": {
    kind: "shop", title: "the record store", building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 },
    front: "A record store window stacked with sun-bleached sleeves. A gramophone's horn shows in the gloom behind.",
    inside: { name: "Record store", desc: "Crates of records to the ceiling, alphabetised by someone who cares. A wind-up gramophone in the back plays something scratchy and lovely. It feels like the world never ended in here.",
      scenery: [sc("the gramophone", ["gramophone", "horn", "music"], "A wind-up gramophone with a brass horn. It plays 78s, and there's a stack of them by it."),
        sc("the record bins", ["records", "bins", "crates", "sleeves", "vinyl"], "Thousands of records. Jazz, punk, folk, a whole bin of Portland bands nobody else ever heard of.")], finds: FIND_INSIDE },
    stash: { name: "the back counter", keywords: ["back counter", "counter", "drawer"], desc: "A counter with a drawer, and under it, a shoebox.", give: ["dollars", "pdx_record", "note"] },
  },
  "the old bank": {
    kind: "building", title: "the library bank", building: { kind: "public", material: "masonry", condition: "intact", floors: 2 },
    front: "Columns and wide steps, people reading on them. A brick props open the heavy door. Carved over it: SAVINGS & TRUST.",
    inside: { name: "Library in the old bank", desc: "A high banking hall turned library: shelves of salvaged books where the desks were, readers at the old counters. The vault door stands open at the back, and that's the rare-books room.",
      scenery: [sc("the shelves", ["shelves", "books", "library", "readers"], "Books from every house on the street, sorted roughly. Take one, bring it back, or bring two."),
        sc("the vault", ["vault", "vault door", "rare books"], "A round steel vault door, open. Inside, the rare books: first editions, a family Bible, a box of old maps.")], finds: FIND_INSIDE },
    stash: { name: "the returns cart", keywords: ["returns", "cart", "returns cart"], desc: "A cart of returned books waiting to be shelved. Things get left in books.", give: ["book", "book", "note", "dollars"] },
  },
  "the bungalows": {
    kind: "house", title: "the bungalow", building: { kind: "residential", material: "wood", condition: "damaged", floors: 1 },
    front: "A Craftsman bungalow behind a low hedge, its deep porch sagging. The front door is unlocked.",
    inside: { name: "Bungalow living room", desc: "A living room with a brick fireplace and built-in bookshelves, a kitchen beyond. Nobody lives here now. Somebody did, a while: a mattress by the fire, a stack of dry wood.",
      scenery: [sc("the fireplace", ["fireplace", "fire", "bricks", "wood"], "A brick fireplace with a stack of split wood beside it. Still draws well."),
        sc("the bookshelves", ["bookshelves", "books", "shelves"], "Built-in shelves either side of the fireplace. Paperbacks, a dictionary, a photo of a family on a beach.")], finds: FIND_HOME },
    up: { name: "Bungalow attic", outdoor: false, desc: "A low attic room under the roof, a dormer window, a bed under the slope. Dry and warm. Somebody's kept their treasures up here: a box of letters, a guitar.",
      scenery: [sc("the guitar", ["guitar", "strings"], "An old acoustic guitar, three strings left. It still sounds nice."), sc("the dormer window", ["dormer", "window"], "A little window looking down on the street.")], finds: FIND_HOME },
    stash: { name: "the kitchen cupboards", keywords: ["cupboards", "kitchen", "pantry"], desc: "Kitchen cupboards, most doors hanging open. The high ones are hard to reach.", give: ["canned_peaches", "canned_soup", "matches"] },
  },
  "the chicken yard": {
    kind: "house", title: "the chicken house", building: { kind: "residential", material: "wood", condition: "damaged", floors: 1 },
    front: "A house behind a fence of old doors, chickens everywhere, a rooster on the porch rail.",
    inside: { name: "Chicken house kitchen", desc: "The house is mostly for the hens now: roosts in the living room, nest boxes in the bathroom. The kitchen is the people's, warm and cluttered, an egg basket on the table.",
      scenery: [sc("the nest boxes", ["nest boxes", "boxes", "nests", "hens"], "Nest boxes made from drawers, lined with straw. A hen glares at you from one."),
        sc("the egg basket", ["basket", "eggs", "egg basket"], "A wire basket of brown and blue eggs. Not yours.")], finds: FIND_HOME },
    stash: { name: "the feed bin", keywords: ["feed bin", "bin", "feed"], desc: "A galvanised bin with a lid, mostly scratch grain.", give: ["egg", "rag", "rope"] },
  },
  "the church": {
    kind: "venue", title: "the church", building: { kind: "public", material: "wood", condition: "damaged", floors: 1 },
    front: "A wooden church with a short steeple, its double doors open on the smell of beans and herbs.",
    inside: { name: "Church nave", desc: "A plain wooden nave, pews turned into drying racks for beans, seed corn and herbs. Light comes through coloured glass. It's the neighbourhood's seed library now, and its meeting hall.",
      scenery: [sc("the drying pews", ["pews", "beans", "corn", "herbs", "racks"], "Pews strung with drying bean pods, braided corn, bunches of herbs. Labels on each: variety, year, grower."),
        sc("the coloured glass", ["glass", "windows", "stained glass"], "Stained glass windows of saints and lambs. One has been mended with a bottle bottom.")], finds: FIND_HOME },
    up: { name: "Church steeple", outdoor: false, desc: "A ladder up into the steeple: a tiny room of beams and pigeon feathers, louvres on four sides looking over the roofs.",
      scenery: [sc("the louvres", ["louvres", "view", "roofs"], "Wooden slats on all four sides. You can see a long way between them.")], finds: FIND_HOME },
    stash: { name: "the seed drawers", keywords: ["seed drawers", "drawers", "seeds"], desc: "An old card catalogue full of seed packets. Take one, return two next year, says the card.", give: ["wild_greens", "paper", "matches"] },
  },
  "the Victorian house": {
    kind: "house", title: "the Victorian", building: { kind: "residential", material: "wood", condition: "damaged", floors: 3 },
    front: "A tall Victorian house with a leaning turret, fancy trim and a wide porch, steps worn hollow.",
    inside: { name: "Victorian parlour", desc: "A tall parlour of dark wood and faded wallpaper, a piano in the corner, a staircase curving up. The house is split between three households now, and this is the shared room.",
      scenery: [sc("the piano", ["piano", "keys"], "An upright piano, badly out of tune, much loved."),
        sc("the staircase", ["staircase", "stairs", "banister"], "A carved staircase curving up to the turret.")], finds: FIND_HOME },
    up: { name: "Victorian turret room", outdoor: false, desc: "A round room at the top of the turret, windows all round, a chair and a cot. It leans a little. You can see the forest on the hills and the river below.",
      scenery: [sc("the round windows", ["windows", "view", "hills"], "Windows all round. The forest close above, the river and the city below.")], finds: FIND_HOME },
    stash: { name: "the window seat", keywords: ["window seat", "seat", "cushion"], desc: "A window seat with a hinged lid under the cushion.", give: ["lighter", "dollars", "rag"] },
  },
  "the courtyard": {
    kind: "house", title: "the courtyard apartments", building: { kind: "residential", material: "masonry", condition: "damaged", floors: 2 },
    front: "An archway into a courtyard of old apartments, roses and blackberries pouring out of it.",
    inside: { name: "Courtyard garden", outdoor: true, desc: "A U of two-storey apartments around a garden gone wild: roses, blackberries, a fig tree taller than the roof. Doors open off the paths. Several are lived in.",
      scenery: [sc("the fig tree", ["fig", "tree", "figs"], "A fig tree taller than the roof, its figs ripe in late summer. Everybody shares."),
        sc("the apartment doors", ["doors", "apartments", "flats"], "Painted doors, numbered, each with its own pot of something growing by it.")], finds: FIND_HOME },
    stash: { name: "the laundry room", keywords: ["laundry room", "laundry", "machines"], desc: "A little laundry room in the corner, dead machines and a sink.", give: ["rag", "rag", "bandage"] },
  },
  "the corner market": {
    kind: "shop", title: "the corner market", building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 },
    front: "A corner market with its awning rolled out and wooden bins of apples, potatoes and greens on the sidewalk.",
    inside: { name: "Corner market", desc: "A narrow grocery of wooden bins and slate prices, a scale on the counter, strings of onions overhead. The grocer trades in anything useful.",
      scenery: [sc("the bins", ["bins", "apples", "potatoes", "greens", "slate"], "Bins of what's in season, prices chalked on slate. Today: apples, potatoes, kale."),
        sc("the scale", ["scale", "counter", "weights"], "An old brass scale with iron weights. Everything here is by weight.")], finds: FIND_INSIDE },
    stash: { name: "the bruised bin", keywords: ["bruised", "seconds", "bruised bin"], desc: "A bin by the door marked SECONDS - FREE.", give: ["dried_apples", "potato", "wild_greens"] },
  },
  "the gas station": {
    kind: "shop", title: "the gas station", building: { kind: "commercial", material: "concrete", condition: "ruined", floors: 1 },
    front: "A gas station canopy over dry nozzles, the little shop behind it with its glass door shattered.",
    inside: { name: "Gas station shop", desc: "A little shop of empty shelves and a dead drinks fridge, the floor gritty with broken glass. The counter has a lottery machine and a hundred dead lighters in a bin.",
      scenery: [sc("the shelves", ["shelves", "racks", "snacks"], "Wire shelves that once held chips and candy. Long empty."),
        sc("the drinks fridge", ["fridge", "drinks", "cooler"], "A glass-doored fridge, dark and smelling of old milk.")], finds: FIND_WORK },
    stash: { name: "the lighter bin", keywords: ["lighter bin", "lighters", "bin"], desc: "A bin of cheap plastic lighters by the till. Most are empty. Most.", give: ["lighter", "cola", "energy_drink", "oil_can"] },
  },
};

/** What's behind a building: a yard, an alley, a lot, by the feel of its street. */
export const BACKS: Record<string, RoomSpec[]> = {
  city: [
    { name: "Alley", desc: "A narrow service alley between brick walls, dumpsters, fire escapes overhead, puddles that never dry. It runs through to the next street.",
      scenery: [sc("the dumpsters", ["dumpsters", "dumpster", "bins"], "Green steel dumpsters, lids open. Raccoons know these better than you do. Steel sides: good cover."),
        sc("the fire escapes", ["fire escapes", "fire escape", "ladders"], "Iron fire escapes zig-zag up the walls, ladders pulled up.")] },
    { name: "Loading lot", desc: "A loading lot behind the building, a dock, a dead delivery van and a lot of pigeons. A gap in the fence leads through to the next street.",
      scenery: [sc("the delivery van", ["van", "delivery van", "truck"], "A delivery van, doors open, long emptied. Good to hide behind."),
        sc("the loading dock", ["dock", "loading dock", "platform"], "A raised concrete dock with rubber bumpers, a roll-up door above it.")] },
  ],
  home: [
    { name: "Back yard", desc: "A back yard gone to garden: beans on the fence, a rain barrel, a few hens. A path through a gap in the hedge leads to the next street.",
      scenery: [sc("the rain barrel", ["rain barrel", "barrel", "water"], "A blue barrel under the downspout, full after any rain. The water's clean enough to drink, just.")] },
    { name: "Garden and garage", desc: "A long garden behind the house, an old garage at the end of it with its door gone, and an alley beyond leading on to the next street.",
      scenery: [sc("the garage", ["garage", "car", "workbench"], "A single garage, a car on blocks inside, a workbench of rusted tools. The car body is decent cover.")] },
  ],
  work: [
    { name: "Yard", desc: "A gravel yard behind the building, stacked with pipe, pallets and rusting machinery, behind a chain-link fence with a gap at the far end.",
      scenery: [sc("the stacks", ["pallets", "pallet", "pipe", "machinery", "stacks"], "Stacks of pallets and pipe, a dead generator, rusted machinery. Plenty to hide behind."), sc("the dead generator", ["generator"], "A diesel generator on a trailer, its tank dry and its panel smashed.")] },
  ],
};

/** `empty`: only somewhere nobody lives or works. A pub that's open hasn't had its wiring stripped. */
export interface Use { text: string; scenery?: Scenery; empty?: true }

/** Buildings with people going about their business in them, by scenery name. */
export const LIVED_IN = new Set(["the cast-iron front", "the neon dragon", "the loft building", "the gallery", "the copper tanks", "the machine shop yard", "the corner store", "the bicycle shop", "the pub", "the record store", "the old bank",
  "the chicken yard", "the church", "the Victorian house", "the corner market", "the hardware store", "the laundromat", "the coffee shop", "the apartment block", "the school"]);

/** What people have made of a building's inside since: a line added to its description. */
export const USES: Use[] = [
  { text: "" },
  { text: "" },
  { text: "Someone has been sleeping here recently: a nest of blankets, a candle stub, a tin cup.", empty: true },
  { text: "It's been stripped: even the wiring is gone from the walls.", empty: true },
  { text: "Water has come in through the ceiling, and a dark pool has spread across the floor.", scenery: sc("the pool", ["pool", "water", "puddle"], "Grey rainwater, an inch deep, with a skin of dust. Don't drink it."), empty: true },
  { text: "Chalk marks on the wall count days: a lot of them." , scenery: sc("the chalk marks", ["chalk", "marks", "tally"], "Tally marks in fives, dozens of rows. Somebody waited here a long time."), empty: true },
  { text: "A trail of bootprints in the dust leads in and out again.", empty: true },
  ...MORE_USES,
];

// ---------------------------------------------------------------------------
// More kinds of buildings. These take the place of a corner's main feature where that feature
// was something you can't go into (a skybridge, a bus shelter, a row of dead cars).

const STASH_WORK: Finds = { easy: ["scrap", "wire", "rag"], medium: ["duct_tape", "nails", "paracord"], hard: ["crowbar", "fuel_can"] };

export const MORE_INTERIORS: Record<string, Interior> = {
  "the fire station": {
    kind: "building", title: "the fire station", building: { kind: "public", material: "masonry", condition: "damaged", floors: 2 },
    front: "A brick fire station with two tall red bay doors, one rolled up. A hose tower rises at the back like a little lighthouse.",
    inside: { name: "Fire station engine bay", desc: "Two engine bays under a high ceiling. One engine is gone; the other sits on flat tyres, its lockers hanging open. Turnout coats still hang on their hooks along the wall, boots below them. A brass pole drops through a hole in the ceiling.",
      scenery: [sc("the fire engine", ["engine", "fire engine", "truck", "lockers"], "A red engine on flat tyres, its compartments open and mostly stripped. Hose, still neatly folded on top. Heavy steel, good cover."),
        sc("the turnout coats", ["coats", "turnout coats", "boots", "hooks"], "Heavy fireproof coats and helmets on hooks, names stencilled on the backs. Nobody has taken them. Some things people leave alone."),
        sc("the brass pole", ["pole", "brass pole", "hole"], "A brass pole from the floor above, polished by a century of hands. You could climb it, with effort.")], finds: FIND_WORK },
    up: { name: "Fire station dormitory", outdoor: false, desc: "Up the stairs: a long room of narrow beds, a kitchen with a big table, a TV gone grey. The crew left in a hurry. A calendar on the wall stopped in a spring long ago.",
      scenery: [sc("the narrow beds", ["beds", "bunks", "dormitory"], "A row of narrow beds, blankets folded at the foot of each. Dry and quiet. A good place to sleep."),
        sc("the calendar", ["calendar", "wall"], "A firefighters' charity calendar, open on April. Someone has drawn a moustache on April.")], finds: FIND_HOME },
    stash: { name: "the equipment room", keywords: ["equipment room", "equipment", "shelves", "axes"], desc: "A cage of shelves: rope, lanterns, first-aid boxes, axe brackets. Most of the brackets are empty.", give: ["pdx_fire_axe", "bandage", "flashlight", "paracord"] },
  },
  "the school": {
    kind: "building", title: "the school", building: { kind: "public", material: "masonry", condition: "damaged", floors: 2 },
    front: "A brick school behind a chain-link fence, a playground of rusted climbing frames, and wide front steps under a carved name.",
    inside: { name: "School hallway", desc: "A long hallway of lockers, children's paintings still taped to the walls, curling. Classroom doors stand open on little chairs and chalkboards. The gym is at the end, through double doors.",
      scenery: [sc("the lockers", ["lockers", "locker"], "Rows of narrow metal lockers, most of them pried open. Gym clothes, a lunchbox, a love note nobody read."),
        sc("the paintings", ["paintings", "pictures", "walls"], "Children's paintings of houses, suns, dogs and families, the colours faded. MY FAMILY, says one, with nine people and a lizard."),
        sc("the chalkboards", ["chalkboards", "chalkboard", "classrooms", "chalk"], "Chalkboards with the last day's lesson still on them: long division, and a list of things to bring on the field trip.")], finds: FIND_INSIDE },
    up: { name: "School library, upstairs", outdoor: false, desc: "The school library: low shelves of picture books and chapter books, beanbags gone flat, a reading rug with the alphabet around its edge. It's somebody's school again: a few new chairs, a slate with today's lesson.",
      scenery: [sc("the low shelves", ["shelves", "books", "picture books"], "Books for children, the best-read books in the city now: people teach their kids to read from them."),
        sc("the slate", ["slate", "lesson"], "A slate with today's lesson in chalk: WATER MUST BE BOILED. 7 x 8 = 56. Also: be kind.")], finds: FIND_INSIDE },
    stash: { name: "the teachers' supply closet", keywords: ["supply closet", "closet", "supplies"], desc: "A narrow closet of paper, glue, markers and art supplies, picked over.", give: ["marker", "book", "school_bag", "paper"] },
  },
  "the grocery store": {
    kind: "building", title: "the grocery store", building: { kind: "commercial", material: "concrete", condition: "damaged", floors: 1 },
    front: "A supermarket front of plate glass, half of it boarded, shopping carts piled into a barricade across the entrance with a gap left to squeeze through.",
    inside: { name: "Grocery store aisles", desc: "Long aisles of bare shelves under a dark ceiling, the floor sticky, the air sour. The produce section is a compost heap that has grown into a garden: tomatoes in the bins. The freezers along the back are tombs.",
      scenery: [sc("the bare aisles", ["aisles", "shelves", "aisle signs"], "Aisle after aisle, stripped in the first month. People still walk them, hoping. Now and then someone finds a can that rolled under."),
        sc("the produce garden", ["produce", "bins", "tomatoes", "garden"], "The produce bins have become planters. Tomatoes, potatoes and a pumpkin vine climbing the mister pipes."),
        sc("the freezers", ["freezers", "freezer", "coolers"], "Glass-doored freezers, long dead. Don't open them.")], finds: FIND_INSIDE },
    stash: { name: "the stockroom", keywords: ["stockroom", "pallet racks", "stock"], desc: "A big stockroom of empty pallet racks. Mostly empty.", give: ["canned_food", "peanut_butter", "cola", "canned_sardines"] },
  },
  "the hardware store": {
    kind: "shop", title: "the hardware store", building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 },
    front: "An old hardware store with a wooden front, keys painted on the window, and a wheelbarrow chained outside full of rainwater.",
    inside: { name: "Hardware store", desc: "Narrow aisles under a pressed-tin ceiling, drawers of nuts and bolts to the rafters, a smell of oil and sawdust. It's run again: a counter at the back, a ledger, things to trade hung behind it.",
      scenery: [sc("the bolt drawers", ["drawers", "bolts", "nuts", "screws"], "Hundreds of little wooden drawers, each labelled in pencil: 3/8 CARRIAGE, WOOD SCREW #8. Somebody keeps them sorted."),
        sc("the counter", ["counter", "ledger", "trades"], "A worn counter, a brass bell, a ledger, and things behind it on hooks: saws, a hand drill, coils of rope.")], finds: STASH_WORK },
    stash: { name: "the back shelves", keywords: ["back shelves", "bins", "back room"], desc: "Bins in the back marked RETURNS and ODDS. People still bring things back.", give: ["duct_tape", "nails", "paracord", "shovel"] },
  },
  "the pharmacy": {
    kind: "shop", title: "the pharmacy", building: { kind: "commercial", material: "concrete", condition: "ruined", floors: 1 },
    front: "A chain pharmacy, its windows long gone, a green cross over the door hanging by one bolt.",
    inside: { name: "Pharmacy floor", desc: "Shelves tipped over, a drift of empty pill bottles and torn packaging across the floor. The pharmacy counter at the back is behind a steel shutter, pried up a foot. It was the first place looted, and the last place people stop looking.",
      scenery: [sc("the empty pill bottles", ["bottles", "pill bottles", "packaging"], "Orange plastic bottles by the hundred, all empty. Somebody sat here and read every label."),
        sc("the pharmacy shutter", ["shutter", "pharmacy counter", "counter"], "A steel shutter, pried up a foot and jammed. Behind it, shelves of drawers. You could crawl under.")], finds: { easy: ["paper", "rag"], medium: ["bandage", "aspirin", "glass_jar"], hard: ["ibuprofen", "acetaminophen"] } },
    stash: { name: "the drawers behind the counter", keywords: ["drawers", "behind the counter", "dispensary"], desc: "Drawers of the dispensary, labelled alphabetically. Almost all empty.", give: ["ibuprofen", "acetaminophen", "bandage", "loratadine", "pdx_salve"] },
  },
  "the laundromat": {
    kind: "shop", title: "the laundromat", building: { kind: "commercial", material: "concrete", condition: "damaged", floors: 1 },
    front: "A laundromat with a big front window, the washers in rows behind it like portholes.",
    inside: { name: "Laundromat", desc: "Rows of front-loading washers and stacked dryers, plastic chairs, a folding table. People wash clothes here by hand now, in the big sinks, and hang them across the room on lines.",
      scenery: [sc("the washers", ["washers", "dryers", "machines", "portholes"], "Dead machines, doors open. A few still have someone's clothes in them, years later."),
        sc("the washing lines", ["lines", "washing", "clothes"], "Lines strung across the room, hung with drying shirts and socks. Not yours.")], finds: FIND_HOME },
    stash: { name: "the lost-sock bin", keywords: ["lost bin", "bin", "socks"], desc: "A bin of unclaimed clothes: socks, a sweater, a scarf.", give: ["wool_sweater", "flannel_shirt", "wool_beanie", "sewing_kit"] },
  },
  "the coffee shop": {
    kind: "shop", title: "the coffee shop", building: { kind: "commercial", material: "wood", condition: "intact", floors: 1 },
    front: "A little coffee shop with a chalkboard easel out front and a bicycle rack. The smell of coffee, real coffee, drifts out of it.",
    inside: { name: "Coffee shop", desc: "Mismatched chairs, a long wooden bar, an espresso machine converted to a woodstove boiler. Portland never gave up its coffee. People sit with cups and talk about the weather as if nothing ever happened.",
      scenery: [{ ...sc("the espresso machine", ["espresso machine", "machine", "boiler", "stove", "fire"], "A chrome espresso machine plumbed into a woodstove. It hisses, and it works. The stove has room beside the boiler for a cooking pot."), cooking: true },
        sc("the chalkboard easel", ["chalkboard", "easel", "menu"], "Today: DRIP (CHICORY). TEA. NOT COFFEE (DON'T ASK). Trade or tip.")], finds: FIND_INSIDE },
    stash: { name: "the bean sacks", keywords: ["bean sacks", "sacks", "beans", "burlap"], desc: "Burlap sacks in the back, most of them empty, one heavy.", give: ["coffee_beans", "instant_coffee", "canned_latte", "cold_brew"] },
  },
  "the auto shop": {
    kind: "warehouse", title: "the auto shop", building: { kind: "industrial", material: "metal", condition: "damaged", floors: 1 },
    front: "An auto shop with two roll-up bays, a car still up on a lift in one, tyres stacked outside.",
    inside: { name: "Auto shop bays", desc: "Two service bays, a car up on a lift, oil-black floor, a wall of tools. It smells of rubber and old oil. Somebody has been stripping the cars for parts, carefully.",
      scenery: [sc("the car on the lift", ["car", "lift", "engine"], "A sedan up on the lift, wheels off, half its engine laid out on a tarp. Heavy steel to hide behind."),
        sc("the tool wall", ["tool wall", "tools", "wrenches", "pegboard"], "A pegboard of outlines where tools used to hang. A few are still there.")], finds: STASH_WORK },
    stash: { name: "the parts shelves", keywords: ["parts", "parts shelves", "boxes"], desc: "Steel shelves of boxed parts: filters, belts, plugs. Mostly picked over.", give: ["fuel_can", "oil_can", "battery_cells", "pdx_tire_iron"] },
  },
  "the apartment block": {
    kind: "building", title: "the apartment block", building: { kind: "residential", material: "masonry", condition: "damaged", floors: 4 },
    front: "A four-storey apartment block of tired brick, a row of dead buzzers by the door with most of the names scratched off.",
    inside: { name: "Apartment block stairwell", desc: "A stairwell that smells of damp and cooking. Doors on each landing, some open on empty flats, some shut and lived behind. Someone has run a rope up the middle of the stairs for a dumbwaiter: a bucket on a pulley.",
      scenery: [sc("the bucket pulley", ["bucket", "pulley", "rope", "dumbwaiter"], "A bucket on a rope through a pulley at the top of the stairwell. People haul water and wood up in it."),
        sc("the buzzer panel", ["buzzer", "panel", "names"], "A panel of buzzers by the door, dead. A few names are still in their slots.")], finds: FIND_HOME },
    up: { name: "Apartment block, top floor", outdoor: false, desc: "An upstairs landing, a corridor of flats. One door is open on a living room with a view over the street and a tidy bed nobody's slept in for years.",
      scenery: [sc("the skylight", ["skylight", "light", "roof"], "A grimy skylight. A ladder under it reaches a hatch to the roof, padlocked."),
        sc("the empty flat", ["flat", "living room", "bed"], "A neat flat, the bed made, the dishes done, a coat on the hook. Whoever lived here meant to come back.")], finds: FIND_HOME },
    tall: { min: 4, max: 6, floors: [
      { name: "", desc: "A higher landing, quieter, most doors shut. A child's bike on the landing, a pot of geraniums by a door, a smell of woodsmoke.",
        scenery: [sc("the geraniums", ["geraniums", "pot", "flowers"], "Red geraniums in a pot by a door. Somebody waters them.")] },
    ], roof: { name: "", desc: "Through the padlocked hatch (someone has cut the lock): a tarred roof, a washing line, chimneys, and the neighbourhood's roofs all around.",
      scenery: [sc("the chimneys", ["chimneys", "chimney", "washing line"], "Brick chimney stacks, a couple smoking. A washing line strung between two of them.")] } },
    stash: { name: "the mailboxes", keywords: ["mailboxes", "mailbox", "letters"], desc: "A bank of brass mailboxes in the lobby, little doors bent open. Letters nobody will collect.", give: ["note", "dollars", "paper", "canned_soup"] },
  },
};

const sh = (text: string, name: string, keywords: string[], desc: string): Bit => ({ text, scenery: sc(name, keywords, desc) });

/** The corner feature, by the feel of the street, that opens onto MORE_INTERIORS. */
export const MORE_BUILDINGS: Partial<Record<Flavour, Bit[]>> = {
  towers: [
    sh("A pharmacy takes the {corner} corner, its green cross hanging by one bolt.", "the pharmacy", ["pharmacy", "drugstore", "green cross"], "A chain pharmacy, windows out. It was looted first and hardest. People still check."),
    sh("A coffee shop on the {corner} corner has a chalkboard easel out, and smoke from its stovepipe.", "the coffee shop", ["coffee shop", "cafe", "coffee"], "A coffee shop, open, after a fashion. It smells of the old world."),
    sh("On the {corner} corner, a fire station's red bay doors face the street.", "the fire station", ["fire station", "bay doors", "firehouse"], "A brick fire station, its bay doors tall and red, one rolled up."),
  ],
  transit: [
    sh("A coffee shop on the {corner} corner has a chalkboard easel out, and smoke from its stovepipe.", "the coffee shop", ["coffee shop", "cafe", "coffee"], "A coffee shop, open, after a fashion. It smells of the old world."),
    sh("A pharmacy takes the {corner} corner, its green cross hanging by one bolt.", "the pharmacy", ["pharmacy", "drugstore", "green cross"], "A chain pharmacy, windows out. It was looted first and hardest. People still check."),
  ],
  lofts: [
    sh("A coffee shop on the {corner} corner has a chalkboard easel out, and smoke from its stovepipe.", "the coffee shop", ["coffee shop", "cafe", "coffee"], "A coffee shop, open, after a fashion. It smells of the old world."),
    sh("A grocery store fills the {corner} corner, its entrance barricaded with shopping carts.", "the grocery store", ["grocery", "supermarket", "store", "carts"], "A supermarket, stripped, its front barricaded with carts."),
  ],
  industrial: [
    sh("An auto shop sits on the {corner} corner, a car still up on a lift in one bay.", "the auto shop", ["auto shop", "garage", "bays", "tyres"], "A two-bay auto shop, tyres stacked outside, a car on a lift."),
    sh("On the {corner} corner, a fire station's red bay doors face the street.", "the fire station", ["fire station", "bay doors", "firehouse"], "A brick fire station, its bay doors tall and red, one rolled up."),
  ],
  main: [
    sh("A hardware store takes the {corner} corner, keys painted on its window.", "the hardware store", ["hardware store", "hardware", "keys"], "An old wooden hardware store, keys painted on the window, open for trade."),
    sh("A laundromat on the {corner} corner has washing lines strung across its windows.", "the laundromat", ["laundromat", "washers", "laundry"], "A laundromat, its machines dead, its sinks busy."),
    sh("A grocery store fills the {corner} corner, its entrance barricaded with shopping carts.", "the grocery store", ["grocery", "supermarket", "store", "carts"], "A supermarket, stripped, its front barricaded with carts."),
  ],
  homes: [
    sh("A brick school stands on the {corner} corner behind a chain-link fence.", "the school", ["school", "playground", "fence"], "A brick school, its playground rusting, its steps worn."),
    sh("A four-storey apartment block stands on the {corner} corner.", "the apartment block", ["apartment block", "apartments", "block"], "Tired brick, four storeys, washing on a few balconies."),
  ],
  victorian: [
    sh("A brick school stands on the {corner} corner behind a chain-link fence.", "the school", ["school", "playground", "fence"], "A brick school, its playground rusting, its steps worn."),
    sh("A four-storey apartment block stands on the {corner} corner.", "the apartment block", ["apartment block", "apartments", "block"], "Tired brick, four storeys, washing on a few balconies."),
  ],
  arterial: [
    sh("An auto shop sits on the {corner} corner, a car still up on a lift in one bay.", "the auto shop", ["auto shop", "garage", "bays", "tyres"], "A two-bay auto shop, tyres stacked outside, a car on a lift."),
    sh("A pharmacy takes the {corner} corner, its green cross hanging by one bolt.", "the pharmacy", ["pharmacy", "drugstore", "green cross"], "A chain pharmacy, windows out. It was looted first and hardest. People still check."),
    sh("On the {corner} corner, a fire station's red bay doors face the street.", "the fire station", ["fire station", "bay doors", "firehouse"], "A brick fire station, its bay doors tall and red, one rolled up."),
  ],
};
Object.assign(INTERIORS, MORE_INTERIORS);

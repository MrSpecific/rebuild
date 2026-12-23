// Landmarks inside Portland's street grids: real places worth walking to, each a place of a few
// rooms, with people, things to do and a few side quests. Their front rooms are tagged
// "entrance", and streets.ts opens them onto the nearest street corners.
//
// Hand-written from public knowledge, approximate coordinates, as util.ts describes.

import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { Template } from "../../engine/content";
import type { AreaDef } from "../../engine/types";
import { seedPlaces } from "../atlas";
import { person } from "./characters";
import { pdx } from "./util";

const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });

const INDOOR = (floors: number, kind: "public" | "commercial" = "public", material: "masonry" | "concrete" = "masonry") =>
  ({ environment: { treeCover: 0, building: { kind, material, condition: "damaged" as const, floors } } });

export const LANDMARK_AREAS: AreaDef[] = [
  // ---------- Central Library, SW 10th & Yamhill ----------
  pdx("pdx_downtown", 45.5195, -122.6828, {
    id: "pdx_library_steps", name: "Central Library steps", outdoor: true, tags: ["entrance"],
    desc: "A grand Georgian library of red brick and carved stone fills its whole block, its tall arched windows dark. Names of great writers are carved around the top. The front steps are swept, and a hand-lettered card in the door says OPEN, MOSTLY.",
    exits: [{ dir: "in", to: "pdx_library_hall", desc: "through the heavy doors" }],
    scenery: [
      { name: "the carved names", keywords: ["names", "carved names", "writers", "stone"], desc: "Names carved in the stone frieze: Homer, Dante, Shakespeare, and further round, names nobody remembers why they were chosen." },
      { name: "the card in the door", keywords: ["card", "door", "doors"], desc: "OPEN, MOSTLY. BOOKS OUT = BOOKS BACK. NO FIRES INSIDE, EVER.", read: "OPEN, MOSTLY. BOOKS OUT = BOOKS BACK. NO FIRES INSIDE, EVER." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["book", "water_bottle"], hard: ["note"] },
  }),
  pdx("pdx_downtown", 45.5195, -122.6828, {
    id: "pdx_library_hall", name: "Central Library, great hall", outdoor: false, ...INDOOR(3),
    desc: "A tall hall of marble and dark wood, a grand stair sweeping up under a coffered ceiling. Daylight comes grey through the high windows onto long reading tables. People read here in coats and scarves. The librarian keeps a desk by the stair, under a lamp that burns rendered fat.",
    exits: [
      { dir: "out", to: "pdx_library_steps", desc: "out to the steps" },
      { dir: "up", to: "pdx_library_stacks", desc: "up the grand stair" },
    ],
    spawns: [{ template: "pdx_librarian", max: 1, respawnMinutes: 60 }],
    scenery: [
      { name: "the reading tables", keywords: ["tables", "reading tables", "readers", "chairs"], desc: "Long oak tables with brass lamps, dead. Readers sit wrapped in blankets, turning pages with gloved fingers." },
      { name: "the librarian's desk", keywords: ["desk", "librarian's desk", "lamp", "ledger"], desc: "A desk with a ledger of loans in a tidy hand, a fat-lamp, and a stack of returned books waiting to be shelved.", read: "LOANS. Each line: a name, a book, a date. Many lines are crossed through: returned. Some have a small cross beside them, and no date back." },
      { name: "the grand stair", keywords: ["stair", "stairs", "staircase", "marble"], desc: "A sweeping marble stair, its brass rail polished by hands. It climbs into the dim upper floors where the stacks are." },
    ],
    finds: { easy: ["paper"], medium: ["book", "note"], hard: ["marker"] },
  }),
  pdx("pdx_downtown", 45.5195, -122.6828, {
    id: "pdx_library_stacks", name: "Central Library, the upper stacks", outdoor: false, ...INDOOR(3),
    desc: "Floor after floor of shelving in the half-dark, aisles running off into black. It's cold and very quiet. Books lie where they fell. A few aisles have been cleared and sorted; most haven't. Something rustles, far off between the shelves.",
    exits: [{ dir: "down", to: "pdx_library_hall", desc: "back down the stair" }],
    spawns: [{ template: "rat_swarm", max: 1, respawnMinutes: 180 }],
    scenery: [
      { name: "the shelves", keywords: ["shelves", "stacks", "aisles", "books"], desc: "Metal shelving to the ceiling, numbered by a system nobody remembers. Books slumped and fallen. You could spend a lifetime." },
      {
        name: "the map case", keywords: ["map case", "maps", "drawers", "case"], desc: "A tall oak cabinet of wide flat drawers: old maps of the city, the rivers, the railroads. Some drawers stick.",
        actions: [{ verbs: ["search", "open"], label: "Search the map case", once: "player", give: { template: "pdx_transit_map" }, text: "Under a survey of the 1894 flood, you find a folded transit map, nearly new. The whole city, every line.", room: "{name} goes through the map case drawers." }],
      },
    ],
    finds: { easy: ["paper", "book"], medium: ["book", "note"], hard: ["book"] },
  }),

  // ---------- Keller Fountain Park, SW 3rd & Clay ----------
  pdx("pdx_downtown", 45.5124, -122.6787, {
    id: "pdx_keller_fountain", name: "Keller Fountain", outdoor: true, tags: ["entrance"],
    desc: "A whole block of concrete cliffs and terraces with water pouring over them: the Keller Fountain, still running on rain and the old pipes from the hills. Water crashes down eighteen feet into a pool and you can feel it in your chest. Trees ring the top. Pathways wind down between the falls.",
    exits: [{ dir: "in", to: "pdx_keller_behind", desc: "along the ledge behind the falls" }],
    scenery: [
      {
        name: "the falls", keywords: ["falls", "fountain", "water", "pool", "cascade", "terraces"], desc: "A concrete canyon with water pouring off its ledges into a deep pool. The water comes from the hill reservoirs, more or less clean.",
        actions: [{ verbs: ["drink"], label: "Drink from the falls", text: "You lean into the spray and drink. Cold, a bit gritty, good.", room: "{name} drinks from the falls.", thirst: 35 }],
      },
      { name: "the stepping stones", keywords: ["stones", "stepping stones", "ledges", "paths"], desc: "Square concrete stepping stones and ledges run right across the falls. Kids used to scramble over them. Some still do." },
    ],
    finds: { easy: ["rag", "scrap"], medium: ["water_bottle", "fish_hook"], hard: ["zippo_lighter"] },
  }),
  pdx("pdx_downtown", 45.5124, -122.6787, {
    id: "pdx_keller_behind", name: "Behind Keller Fountain's falls", outdoor: true,
    desc: "A wet ledge behind the main curtain of water, the city a roaring grey blur through it. It's a hollow in the concrete, dry at the back, and someone has used it: a sleeping pad on a pallet, a candle stub in a tin, marks on the wall.",
    exits: [{ dir: "out", to: "pdx_keller_fountain", desc: "back along the ledge" }],
    scenery: [
      { name: "the curtain of water", keywords: ["curtain", "water", "falls", "spray"], desc: "A sheet of falling water a foot from your face. Nobody outside can see you here." },
      {
        name: "the sleeping hollow", keywords: ["hollow", "pad", "pallet", "candle", "tin"], desc: "A sleeping pad on a pallet, a tin with a candle stub, scratched tally marks. Whoever slept here hasn't been back in a while.",
        actions: [{ verbs: ["search"], label: "Search the hollow", once: "area", set: { hollow: "searched" }, when: "!hollow=searched", give: { template: "ammo_22lr" }, text: "Wrapped in a plastic bag under the pad: a little box of .22 rounds, kept dry.", room: "{name} searches the hollow behind the falls." }],
        states: [{ when: "hollow=searched", desc: "A sleeping pad on a pallet, already searched. Nothing left but the tally marks." }],
      },
    ],
    finds: { easy: ["rag"], medium: ["matches"], hard: ["ammo_22lr"] },
  }),

  // ---------- Big Pink: the US Bancorp Tower, SW 5th & Oak ----------
  pdx("pdx_downtown", 45.5221, -122.6764, {
    id: "pdx_big_pink", name: "Big Pink plaza", outdoor: true, tags: ["entrance"],
    desc: "The tallest tower in the city, forty-two storeys of pinkish granite and glass, catches whatever light there is and blushes with it. Everyone calls it Big Pink. At the foot of it a plaza of planters and steps, and lobby doors that someone guards.",
    exits: [{ dir: "in", to: "pdx_big_pink_lobby", desc: "into the lobby" }],
    scenery: [
      { name: "Big Pink", keywords: ["tower", "big pink", "granite", "glass"], desc: "Forty-two storeys of rose granite and dark glass. At the very top, a light shows some nights. It's how the city knows someone is watching." },
      { name: "the planters", keywords: ["planters", "steps", "trees"], desc: "Concrete planters gone wild with ferns and young maples. Good to sit on, good to crouch behind." },
    ],
    finds: { easy: ["paper", "scrap"], medium: ["wire", "water_bottle"], hard: ["lighter"] },
  }),
  pdx("pdx_downtown", 45.5221, -122.6764, {
    id: "pdx_big_pink_lobby", name: "Big Pink lobby", outdoor: false, ...INDOOR(42, "commercial", "concrete"),
    desc: "A tall lobby of pink stone, a security desk, dead escalators. Someone has made it a guardroom: a stove, bedrolls, a slate of names. The stairwell door is open, a rope tied along its rail. Forty-two floors of stairs. They count them out loud, people say, so as not to give up.",
    exits: [
      { dir: "out", to: "pdx_big_pink", desc: "out to the plaza" },
      { dir: "up", to: "pdx_big_pink_f12", desc: "up the stairs, a long way" },
    ],
    scenery: [
      { name: "the security desk", keywords: ["security desk", "desk", "slate", "names"], desc: "A curved marble desk, a slate of names on it: who's on watch at the top tonight, who's next.", read: "WATCH: Dar. Then: Pell. Then: whoever's fit. WATER UP. BRING THE JAR DOWN." },
      { name: "the stairwell", keywords: ["stairwell", "stairs", "rope", "rail"], desc: "Concrete stairs, a rope tied along the rail for the climb. Floor numbers are painted big on every landing." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["water_bottle", "matches"], hard: ["flashlight"] },
  }),
  pdx("pdx_downtown", 45.5221, -122.6764, {
    id: "pdx_big_pink_top", name: "Big Pink, the 42nd floor", tags: ["floor"], outdoor: false, ...INDOOR(42, "commercial", "concrete"),
    desc: "The top floor: an old restaurant, its tables pushed to the walls, glass on every side. The whole city lies below, the rivers, all the bridges, the hills, and the mountains: Hood, St. Helens, Adams, Jefferson on a clear day. A spotter sits by a window with binoculars and a signal lamp.",
    exits: [{ dir: "down", to: "pdx_big_pink_f28", desc: "down the long stairs" }],
    spawns: [{ template: "pdx_spotter", max: 1, respawnMinutes: 60 }],
    scenery: [
      { name: "the view", keywords: ["view", "city", "mountains", "bridges", "windows"], desc: "Every bridge on the river. The West Hills, Mount Tabor's green hump, the airport flats. Smoke from cookfires in a hundred places. Mount Hood, white and enormous, when the cloud lifts." },
      { name: "the signal lamp", keywords: ["lamp", "signal lamp", "shutter"], desc: "A big signal lamp on a tripod, burning lamp oil, with a shutter for flashing. They signal to the hilltops at night." },
      { name: "the binoculars", keywords: ["binoculars", "glasses", "logbook"], desc: "Good binoculars on a strap, and a logbook of what's been seen: fires, movement, the Rust Gang's trucks.", read: "Night 41: two fires at the Coliseum. Trucks moving on I-5, north. Signal from Tabor answered. Night 42: rain. Saw nothing. Night 43: lights on Council Crest again. Nobody's supposed to be up there." },
    ],
    finds: { easy: ["paper"], medium: ["lamp_oil", "matches"], hard: ["headlamp"] },
  }),

  pdx("pdx_downtown", 45.5221, -122.6764, {
    id: "pdx_big_pink_f12", name: "Big Pink, 12th floor", outdoor: false, tags: ["floor"], ...INDOOR(42, "commercial", "concrete"),
    desc: "The twelfth-floor landing, where climbers stop to breathe: a bench dragged out of an office, a water jar, a tally of who's gone up tonight chalked on the wall. Beyond the stair door, a floor of empty offices, glass walls, wind.",
    exits: [{ dir: "down", to: "pdx_big_pink_lobby", desc: "down the stairs" }, { dir: "up", to: "pdx_big_pink_f28", desc: "on up, sixteen more floors" }],
    scenery: [
      { name: "the resting bench", keywords: ["bench", "jar", "water jar", "tally"], desc: "A bench, a jar of water with a tin cup, a chalk tally on the wall. Climbers' etiquette: drink a little, leave a little." },
      { name: "the windows", keywords: ["windows", "window", "view", "glass"], desc: "Office windows over the rooftops of downtown, the Willamette grey beyond, the east side's flat streets running off to the mountains." },
    ],
    finds: { easy: ["paper"], medium: ["water_bottle"], hard: ["marker"] },
  }),
  pdx("pdx_downtown", 45.5221, -122.6764, {
    id: "pdx_big_pink_f28", name: "Big Pink, 28th floor", outdoor: false, tags: ["floor"], ...INDOOR(42, "commercial", "concrete"),
    desc: "The twenty-eighth floor, an empty bank's executive suite: thick carpet, dark wood, a boardroom table under a dead chandelier. A gale whistles through one broken pane. Your legs burn. Fourteen floors to go.",
    exits: [{ dir: "down", to: "pdx_big_pink_f12", desc: "down the stairs" }, { dir: "up", to: "pdx_big_pink_top", desc: "up the last fourteen floors" }],
    scenery: [
      { name: "the boardroom table", keywords: ["boardroom", "table", "chandelier", "chairs"], desc: "A table for twenty, polished, every chair still tucked in. Somebody has left a deck of cards dealt out for a game nobody finished." },
      { name: "the windows", keywords: ["windows", "window", "view", "glass", "pane"], desc: "Floor-to-ceiling glass over the whole city. The bridges look like toys from here. You can see the Coliseum, and the smoke over it." },
    ],
    finds: { easy: ["paper"], medium: ["note", "dollars"], hard: ["bourbon"] },
  }),

  // ---------- The KOIN Tower, SW 3rd & Columbia ----------
  pdx("pdx_downtown", 45.5138, -122.6780, {
    id: "pdx_koin_tower", name: "KOIN Tower plaza", outdoor: true, tags: ["entrance"],
    desc: "A tower of red brick and blue glass climbs thirty-five storeys to a pointed blue cap, like a crayon or a rocket, depending on who you ask. The little plaza at its foot has an old cinema's doors under an awning, and the lobby doors beside them are chained, with one link cut.",
    exits: [{ dir: "in", to: "pdx_koin_lobby", desc: "through the cut chain into the lobby" }],
    scenery: [
      { name: "the pointed cap", keywords: ["cap", "point", "tower", "crayon", "rocket"], desc: "A pyramid of blue glass on top of the brick tower. On clear nights the glass catches the moon." },
      { name: "the cinema doors", keywords: ["cinema", "doors", "awning"], desc: "Old cinema doors, glass painted over from inside. Someone has written SHOWS FRIDAYS (MAYBE) on the paint." },
    ],
    finds: { easy: ["paper", "scrap"], medium: ["wire", "water_bottle"], hard: ["zippo_lighter"] },
  }),
  pdx("pdx_downtown", 45.5138, -122.6780, {
    id: "pdx_koin_lobby", name: "KOIN Tower lobby", outdoor: false, ...INDOOR(35, "commercial", "masonry"),
    desc: "A narrow lobby of brick and brass, an old television station's logo on the wall, the elevator doors pried open on empty shafts. The stairwell door has a notice nailed to it, and footprints in the dust go up, and not many come down.",
    exits: [{ dir: "out", to: "pdx_koin_tower", desc: "out to the plaza" }, { dir: "up", to: "pdx_koin_f18", desc: "up the stairwell" }],
    scenery: [
      { name: "the notice on the door", keywords: ["notice", "stairwell door", "door", "footprints"], desc: "A sheet of plywood nailed to the stairwell door, words burned into it with a hot nail.", read: "THE TOP IS OURS. COME UP SLOW, HANDS SHOWING. - THE CAP" },
      { name: "the television logo", keywords: ["logo", "television", "station", "wall"], desc: "The station's call letters in brushed steel. The studios were on the lower floors, they say. The transmitter is long dead." },
    ],
    finds: { easy: ["paper", "wire"], medium: ["radio_battery", "copper_coil"], hard: ["frs_radio"] },
  }),
  pdx("pdx_downtown", 45.5138, -122.6780, {
    id: "pdx_koin_f18", name: "KOIN Tower, 18th floor", outdoor: false, tags: ["floor"], ...INDOOR(35, "commercial", "masonry"),
    desc: "An eighteenth floor of empty offices, their glass partitions etched with frost on cold mornings. Somebody has set tripwires of fishing line across the corridor, strung with tin cans. They've been stepped over, carefully.",
    exits: [{ dir: "down", to: "pdx_koin_lobby", desc: "down the stairs" }, { dir: "up", to: "pdx_koin_cap", desc: "on up to the top" }],
    scenery: [
      { name: "the tin-can tripwires", keywords: ["tripwires", "cans", "fishing line", "wire"], desc: "Fishing line strung ankle-high, tin cans with pebbles hung on it. An alarm. Whoever's at the top wants to know when someone's coming." },
      { name: "the windows", keywords: ["windows", "window", "view", "glass"], desc: "Windows over the Keller Fountain's green block and the river, the Hawthorne Bridge's towers just south." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["fishing_line", "wire"], hard: ["paracord"] },
  }),
  pdx("pdx_downtown", 45.5138, -122.6780, {
    id: "pdx_koin_cap", name: "KOIN Tower, inside the cap, 35th floor", outdoor: false, tags: ["floor"], ...INDOOR(35, "commercial", "masonry"),
    desc: "Inside the pointed cap at the top of the tower: a room of sloping blue glass, a penthouse once, a nest now. Sleeping bags, a rain catcher, a telescope on a tripod pointed south toward Council Crest. Somebody has been watching the hill.",
    exits: [{ dir: "down", to: "pdx_koin_f18", desc: "down the stairs" }],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 120 }],
    scenery: [
      { name: "the telescope", keywords: ["telescope", "tripod", "council crest"], desc: "A brass telescope on a wooden tripod, aimed at the radio towers on Council Crest. A pencil list by it: dates, and numbers of figures seen." },
      { name: "the sloping glass", keywords: ["glass", "windows", "view", "slope"], desc: "Sloping blue glass on all four sides, the whole city framed in it, tinted the colour of a cold sea." },
      { name: "the nest", keywords: ["nest", "sleeping bags", "rain catcher"], desc: "Sleeping bags, a tarp funnel catching rain into a jug, tins of food stacked by size. Somebody lives up here, and is out." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["canned_food", "water_bottle"], hard: ["flashlight"] },
  }),

  // ---------- Pioneer Place, SW 5th & Yamhill ----------
  pdx("pdx_downtown", 45.5178, -122.6767, {
    id: "pdx_pioneer_place", name: "Pioneer Place entrance", outdoor: true, tags: ["entrance"],
    desc: "Glass doors and a big glass pyramid over the old shopping mall's entrance, most of the panes broken and patched with tarp and plywood. A market spills out onto the sidewalk on good days. Inside it's dim, and it goes down.",
    exits: [{ dir: "in", to: "pdx_pioneer_atrium", desc: "into the mall" }],
    scenery: [
      { name: "the glass pyramid", keywords: ["pyramid", "glass", "panes", "tarp"], desc: "A glass pyramid roof over the entrance, half its panes gone and patched. Rain drums on the tarps." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["cola", "crackers"], hard: ["wool_scarf"] },
  }),
  pdx("pdx_downtown", 45.5178, -122.6767, {
    id: "pdx_pioneer_atrium", name: "Pioneer Place atrium", outdoor: false, ...INDOOR(4, "commercial", "concrete"),
    desc: "A tall atrium of balconies and dead escalators, shop fronts on every level with their shutters down or smashed. The ground floor is a market now: stalls of blankets, cans, tools, coffee. A fountain in the middle is used as a well. The escalator down to the food court is black.",
    exits: [
      { dir: "out", to: "pdx_pioneer_place", desc: "out to the street" },
      { dir: "down", to: "pdx_pioneer_food_court", desc: "down the dead escalator" },
    ],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 60 }, { template: "scavenger", max: 1, respawnMinutes: 90 }],
    scenery: [
      { name: "the market stalls", keywords: ["stalls", "market", "blankets", "tools"], desc: "Folding tables and old shop counters dragged out: blankets, canned food, tools, home-made soap. Everything for trade." },
      {
        name: "the fountain", keywords: ["fountain", "well", "basin"], desc: "A round fountain basin, its pump dead. Rain runs into it from the broken roof. People boil it.",
        actions: [{ verbs: ["drink"], label: "Drink from the fountain", text: "Flat, faintly of pennies. You'll live.", thirst: 15 }],
      },
      { name: "the shop fronts", keywords: ["shop fronts", "shops", "shutters", "balconies"], desc: "Clothing shops, a jeweller, a phone shop, a chocolatier, all gutted. Upstairs some shops have been walled into rooms." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["canned_food", "cola"], hard: ["leather_jacket"] },
  }),
  pdx("pdx_downtown", 45.5178, -122.6767, {
    id: "pdx_pioneer_food_court", name: "Pioneer Place food court", outdoor: false, ...INDOOR(4, "commercial", "concrete"),
    desc: "The basement food court, pitch black but for whatever light you bring. Tables and chairs in drifts, counters of a dozen dead restaurants, and a smell of old fryer fat and something living. Water drips somewhere. Rats have the run of it.",
    exits: [{ dir: "up", to: "pdx_pioneer_atrium", desc: "up the escalator" }],
    spawns: [{ template: "rat_swarm", max: 2, respawnMinutes: 120 }],
    scenery: [
      { name: "the food counters", keywords: ["counters", "restaurants", "kitchens"], desc: "Counters of noodle bars, burger joints, a pretzel stand. Their kitchens are behind, and nobody's cleaned them since." },
      {
        name: "the walk-in cooler", keywords: ["cooler", "walk-in", "freezer", "door"], desc: "A steel walk-in cooler door behind the noodle bar, latched shut. Whatever's in there has been in there a long time.",
        actions: [{ verbs: ["open", "search"], label: "Open the walk-in", once: "area", when: "!cooler=open", set: { cooler: "open" }, give: { template: "canned_peaches" }, text: "The smell nearly knocks you down. Holding your breath, you find a case of tinned peaches on a high shelf, untouched.", room: "{name} opens the walk-in cooler. The smell rolls out." }],
        states: [{ when: "cooler=open", desc: "The walk-in cooler stands open and stinking, already cleared." }],
      },
    ],
    finds: { easy: ["rag", "scrap"], medium: ["canned_soup", "crackers"], hard: ["pdx_cart_noodles"] },
  }),

  // ---------- Revolution Hall: the old Washington High School, SE 12th & Stark ----------
  pdx("pdx_eastside", 45.5196, -122.6534, {
    id: "pdx_revolution_hall", name: "Revolution Hall", outdoor: true, tags: ["entrance"],
    desc: "A great brick high school with a columned front and a clock tower, a concert hall since before the end. Music comes out of it: a fiddle, a drum, someone singing. Posters on the doors announce a dance every week, rain or not.",
    exits: [{ dir: "in", to: "pdx_revolution_auditorium", desc: "into the hall" }],
    scenery: [
      { name: "the clock tower", keywords: ["clock", "tower", "columns"], desc: "A brick clock tower over a columned porch. The clock is stopped at ten to four. The music people won't let anyone fix it: it's their joke." },
      { name: "the dance posters", keywords: ["posters", "doors", "dance"], desc: "Hand-drawn posters on the doors: DANCE SATURDAY. BRING A LIGHT. BRING A FRIEND. NO FIGHTS (WE MEAN IT).", read: "DANCE SATURDAY. BRING A LIGHT. BRING A FRIEND. NO FIGHTS (WE MEAN IT)." },
    ],
    finds: { easy: ["paper"], medium: ["water_bottle"], hard: ["pdx_record"] },
  }),
  pdx("pdx_eastside", 45.5196, -122.6534, {
    id: "pdx_revolution_auditorium", name: "Revolution Hall auditorium", outdoor: false, safe: true, ...INDOOR(3),
    desc: "A high school auditorium with a deep balcony, rows of old wooden seats, and a stage hung with quilts. Musicians practise on it most days, and it's warm in here with bodies and candles. Nobody fights in Revolution Hall. Up the back stair is the roof.",
    exits: [
      { dir: "out", to: "pdx_revolution_hall", desc: "out the front" },
      { dir: "up", to: "pdx_revolution_roof", desc: "up the back stair to the roof" },
    ],
    spawns: [{ template: "pdx_bandleader", max: 1, respawnMinutes: 60 }, { template: "survivor", max: 2, respawnMinutes: 60 }],
    scenery: [
      { name: "the stage", keywords: ["stage", "quilts", "musicians", "instruments"], desc: "A wooden stage hung with quilts for sound. Fiddles, a drum kit made from paint cans, an upright bass held together with tape." },
      { name: "the wooden seats", keywords: ["seats", "rows", "balcony", "candles"], desc: "Old wooden seats that fold up with a bang. Candles along the balcony rail. People sit and listen, or dance in the aisles." },
    ],
    finds: { easy: ["paper", "rag"], medium: ["matches", "herbal_tea"], hard: ["pdx_record"] },
  }),
  pdx("pdx_eastside", 45.5196, -122.6534, {
    id: "pdx_revolution_roof", name: "Revolution Hall roof", outdoor: true,
    desc: "The flat roof of the old school, its old roof deck still there with picnic tables, a view west over the Central Eastside's warehouses to the river and the towers beyond. Someone has planted hops up the clock tower.",
    exits: [{ dir: "down", to: "pdx_revolution_auditorium", desc: "back down" }],
    scenery: [
      { name: "the hops", keywords: ["hops", "vines", "clock tower"], desc: "Hop vines climbing strings up the clock tower, heavy and fragrant in late summer. The brewers down the street trade for them." },
      { name: "the picnic tables", keywords: ["picnic tables", "tables", "benches"], desc: "Weathered picnic tables. A good place to sit and watch the sun go down over the hills." },
    ],
    finds: { easy: ["rag"], medium: ["wild_greens"], hard: ["pdx_hard_cider"] },
  }),

  // ---------- Colonel Summers Park garden, SE 20th & Belmont ----------
  pdx("pdx_southeast", 45.5153, -122.6452, {
    id: "pdx_colonel_summers", name: "Colonel Summers Park", outdoor: true, tags: ["entrance"],
    desc: "A neighbourhood park of big trees and lawn, its community garden plots spread out over half of it now: beans on poles, squash, corn, rows of potatoes. A rain-fed paddling pool is a duck pond. People garden here in the mornings and argue about slugs.",
    exits: [],
    spawns: [{ template: "survivor", max: 2, respawnMinutes: 90 }, { template: "feral_chicken", max: 2, respawnMinutes: 240 }],
    scenery: [
      {
        name: "the garden plots", keywords: ["plots", "garden", "beans", "squash", "corn", "potatoes"], desc: "Dozens of plots, each with a name on a stick. Some generous soul has a plot marked SHARE: TAKE WHAT YOU NEED.",
        actions: [{ verbs: ["pick", "forage", "harvest"], label: "Pick from the share plot", once: "player", give: { template: "potato", qty: 2 }, text: "You dig a couple of potatoes from the share plot, and pat the soil back.", room: "{name} digs in the share plot." }],
      },
      { name: "the duck pond", keywords: ["pond", "paddling pool", "ducks"], desc: "An old paddling pool full of rainwater, ducks on it, a little island of pallets in the middle." },
      { name: "the big trees", keywords: ["trees", "elms", "oaks", "lawn"], desc: "Old elms and oaks, a hundred years tall. The kind of trees you sit under." },
    ],
    finds: { easy: ["wild_greens", "firewood"], medium: ["potato", "egg"], hard: ["pdx_seed_packet"] },
  }),

  // ---------- Alberta Park, NE 19th & Killingsworth ----------
  pdx("pdx_northeast", 45.5640, -122.6458, {
    id: "pdx_alberta_park", name: "Alberta Park", outdoor: true, tags: ["entrance"],
    desc: "A park of tall Douglas firs, their trunks straight as masts, the ground under them soft with needles. The lawn has gone to meadow, and deer graze it at dusk. In the middle of the firs it's dim and hushed, and you could forget there was ever a city.",
    exits: [{ dir: "in", to: "pdx_alberta_grove", desc: "into the firs" }],
    spawns: [{ template: "deer", max: 2, respawnMinutes: 240 }],
    scenery: [
      { name: "the meadow", keywords: ["meadow", "lawn", "grass", "deer"], desc: "Waist-high grass where the playing fields were, deer tracks through it." },
    ],
    finds: { easy: ["firewood", "wild_greens"], medium: ["medicinal_herbs", "feather"], hard: ["pale_mushrooms"] },
  }),
  pdx("pdx_northeast", 45.5640, -122.6458, {
    id: "pdx_alberta_grove", name: "Alberta Park, the fir grove", outdoor: true,
    desc: "Deep in the firs, needles thick underfoot and the light green and dim. A fallen giant lies across the path, its root ball taller than you. Something has dug a den under it. You can smell it.",
    exits: [{ dir: "out", to: "pdx_alberta_park", desc: "back out to the meadow" }],
    spawns: [{ template: "coyote", max: 2, respawnMinutes: 240 }],
    scenery: [
      { name: "the fallen fir", keywords: ["fallen fir", "fir", "log", "root ball", "den", "trees"], desc: "A Douglas fir three people couldn't reach around, down in some storm, its roots up in the air. A den under it, well used. It makes a good wall to put your back against." },
    ],
    finds: { easy: ["firewood", "feather"], medium: ["pale_mushrooms", "bone"], hard: ["hide"] },
  }),

  // ---------- Chapman School and the swifts, NW 26th & Thurman ----------
  pdx("pdx_northwest", 45.5352, -122.7036, {
    id: "pdx_chapman_school", name: "Chapman School and Wallace Park", outdoor: true, tags: ["entrance"],
    desc: "An old brick school beside a sloping park, and behind it a tall brick chimney. Every September, at dusk, thousands of little swifts swirl over it in a funnel and pour down into the chimney to roost. People still come and sit on the slope to watch them, as they always did.",
    exits: [{ dir: "in", to: "pdx_chapman_boiler", desc: "into the school, down to the boiler room" }],
    spawns: [{ template: "pdx_birder", max: 1, respawnMinutes: 60 }],
    scenery: [
      { name: "the chimney", keywords: ["chimney", "swifts", "birds", "funnel"], desc: "A tall square brick chimney, its top stained white. At dusk in September the swifts come in thousands, a whirling funnel of tiny birds, and drop into it like smoke going backwards." },
      { name: "the slope", keywords: ["slope", "park", "hill", "grass"], desc: "A grassy slope facing the chimney, the best seats in town for the swifts. Flattened grass where people sat to watch last evening." },
    ],
    finds: { easy: ["feather", "paper"], medium: ["book", "marker"], hard: ["school_bag"] },
  }),
  pdx("pdx_northwest", 45.5352, -122.7036, {
    id: "pdx_chapman_boiler", name: "Chapman School boiler room", outdoor: false, ...INDOOR(2),
    desc: "A low boiler room under the school, its great iron boiler cold, the base of the chimney opening into it. The floor under the flue is soft with years of droppings, and the air is full of small rustlings and the dry smell of birds. It's oddly peaceful.",
    exits: [{ dir: "out", to: "pdx_chapman_school", desc: "back out to the park" }],
    scenery: [
      { name: "the boiler", keywords: ["boiler", "iron", "pipes"], desc: "An iron boiler as big as a car, cold for years. Heavy enough to stop anything." },
      { name: "the flue", keywords: ["flue", "chimney", "droppings", "feathers"], desc: "The chimney's base, open into the room. Feathers drift down from it. Looking up you can see a square of sky, a long way off." },
    ],
    finds: { easy: ["feather", "feather"], medium: ["rag", "charcoal"], hard: ["feather"] },
  }),
];

// What kind of place each landmark is (the atlas would otherwise guess from its front room).
seedPlaces([
  { id: "pdx_library_steps", name: "Central Library", kind: "building" },
  { id: "pdx_keller_fountain", name: "Keller Fountain Park", kind: "park" },
  { id: "pdx_big_pink", name: "Big Pink", kind: "tower" },
  { id: "pdx_koin_tower", name: "The KOIN Tower", kind: "tower" },
  { id: "pdx_pioneer_place", name: "Pioneer Place", kind: "mall" },
  { id: "pdx_revolution_hall", name: "Revolution Hall", kind: "venue" },
  { id: "pdx_colonel_summers", name: "Colonel Summers Park", kind: "park" },
  { id: "pdx_alberta_park", name: "Alberta Park", kind: "park" },
  { id: "pdx_chapman_school", name: "Chapman School and Wallace Park", kind: "building" },
]);

export const LANDMARK_TEMPLATES: Record<string, Template> = {
  pdx_librarian: {
    kind: "npc", name: "the librarian", keywords: ["librarian", "bookkeeper", "reader"],
    desc: "Cardigan over cardigan over a coat, reading glasses on a chain, fingerless gloves, a pencil behind one ear. They know where every book in the building is, and who has it. Try 'talk librarian'.",
    stats: stats(11, 8, 10, 10, 17),
    npc: {
      temper: "passive", role: "survivor",
      talk: [
        "\"Books out, books back. It's the only law in this building and I enforce it.\"",
        "\"The upper stacks are dark and the rats are bold. Take a light.\"",
        "\"People think the world ended. It didn't. It just stopped printing.\"",
      ],
    },
    attrs: { quests: ["pdx_overdue"] },
  },
  pdx_spotter: {
    kind: "npc", name: "the spotter", keywords: ["spotter", "watcher", "lookout"],
    desc: "Lean and wind-burned from the top of a tower, binoculars round their neck, a blanket round the rest. They watch the whole city from forty-two floors up. Try 'talk spotter'.",
    stats: stats(13, 10, 12, 12, 14),
    npc: {
      temper: "defensive", role: "guard", attack: { damage: "1d4", verb: "swings the binoculars at", styles: ["bash"] },
      talk: [
        "\"Forty-two floors. I counted them the first time. Then I stopped counting.\"",
        "\"Fires at the Coliseum every night. That's the Rust Gang. Watch which way their trucks go and you'll know where they'll hit next.\"",
        "\"Tabor answers my lamp. Council Crest used to. Not lately.\"",
      ],
    },
    attrs: { quests: ["pdx_light_the_hills"] },
  },
  pdx_bandleader: {
    kind: "npc", name: "the bandleader", keywords: ["bandleader", "fiddler", "musician", "leader"],
    desc: "A fiddle under one arm, a ragged top hat, and the calloused fingertips of someone who has played every night for years. Try 'talk bandleader'.",
    stats: stats(12, 9, 13, 11, 13),
    npc: {
      temper: "passive", role: "survivor",
      talk: [
        "\"Saturday. Bring a light, bring a friend. Bring strings, if you find any.\"",
        "\"Music's the thing people forget they need, until they hear it.\"",
        "\"Nobody fights in this hall. It's not a rule. It's just how it is.\"",
      ],
    },
    attrs: { quests: ["pdx_strings_for_saturday"] },
  },
  pdx_birder: {
    kind: "npc", name: "the birder", keywords: ["birder", "counter", "watcher", "naturalist"],
    desc: "A notebook in a plastic bag, a pencil, a pair of old opera glasses, and the patience of someone who has counted birds every evening of their life. Try 'talk birder'.",
    stats: stats(10, 8, 11, 10, 15),
    npc: {
      temper: "passive", role: "survivor",
      talk: [
        "\"Vaux's swifts. They come every September and leave for Central America. Nobody told them the world ended.\"",
        "\"Thirty-one thousand last year. I counted. Well, I estimated. Same thing, at that speed.\"",
        "\"The herons are doing well. Everything's doing well, really. Except people.\"",
      ],
    },
    attrs: { quests: ["pdx_swift_count"] },
  },
};

export const LANDMARK_QUESTS: Record<string, QuestDef> = {
  pdx_overdue: {
    id: "pdx_overdue", title: "Overdue", giver: "pdx_librarian",
    returnTo: "Talk to the librarian in the Central Library ('talk librarian').",
    offer: "The librarian turns the loans ledger toward you, a fingernail on a column of crosses. \"Books that walked out and never came back. I don't need those books. I need any books: the city's full of them, in houses, schools, waiting rooms. Bring me three and I'll call the account square.\"",
    reminder: "\"Three books. Any three. Houses, schools, the stacks upstairs if you're brave.\"",
    complete: "The librarian checks each spine, nods, and crosses three names off the ledger with a flourish. \"Good. Here: the stacks are dark and you'll want this.\"",
    objectives: [{ type: "collect", template: "book", count: 3, label: "Bring the librarian three books" }],
    rewards: { xp: 60, items: ["headlamp"] },
  },
  pdx_light_the_hills: {
    id: "pdx_light_the_hills", title: "Light the Hills", giver: "pdx_spotter",
    returnTo: "Climb Big Pink and talk to the spotter ('talk spotter').",
    offer: "The spotter lowers the binoculars. \"Tabor answers my lamp at night. Council Crest used to, then stopped. I need somebody on both hills to see who's up there now, and tell them Big Pink's still watching. Mount Tabor's east, past Hawthorne. Council Crest is up the Marquam Trail, south-west. Then come back up these stairs and tell me.\"",
    reminder: "\"Tabor's summit, and Council Crest. Both. Then all forty-two floors back up to me.\"",
    complete: "The spotter writes it all in the logbook, slowly. \"Good. Now I know who's on the hills. Take this, and the lamp's thanks.\"",
    objectives: [
      { type: "visit", area: "pdx_tabor_summit", label: "Climb to Mount Tabor's summit" },
      { type: "visit", area: "pdx_council_crest", label: "Climb Council Crest" },
    ],
    rewards: { xp: 90, items: ["led_flashlight"], scrap: 10 },
  },
  pdx_strings_for_saturday: {
    id: "pdx_strings_for_saturday", title: "Strings for Saturday", giver: "pdx_bandleader",
    returnTo: "Talk to the bandleader in Revolution Hall ('talk bandleader').",
    offer: "The bandleader holds up a fiddle with two strings. \"Saturday's dance needs four strings on this, and I'm out. Wire's wire: copper, fine steel, it doesn't matter. Bring me three lengths and you're in the band. Well. You're welcome at the dance.\"",
    reminder: "\"Three lengths of wire. The warehouses on Water Avenue are full of it.\"",
    complete: "The bandleader strings the fiddle there and then, tunes it, and plays you a reel so fast it makes you laugh. \"Saturday. Come.\"",
    objectives: [{ type: "collect", template: "wire", count: 3, label: "Bring the bandleader three lengths of wire" }],
    rewards: { xp: 45, items: ["pdx_record", "pdx_hard_cider"] },
  },
  pdx_swift_count: {
    id: "pdx_swift_count", title: "The Swift Count", giver: "pdx_birder",
    returnTo: "Talk to the birder at Chapman School ('talk birder').",
    offer: "The birder licks a pencil. \"I count the swifts, and I count everything else, too: who's flying, who's not. My knees won't take the hills any more. Bring me three feathers from anywhere in the city, and tell me where, and that's my survey done for the year.\"",
    reminder: "\"Three feathers. Herons, crows, pigeons, swifts if you're lucky. Any.\"",
    complete: "The birder lays the feathers on the notebook and names each bird, delighted. \"You've a good eye. Here, the swifts would want you to have this.\"",
    objectives: [{ type: "collect", template: "feather", count: 3, label: "Bring the birder three feathers" }],
    rewards: { xp: 40, items: ["wool_beanie", "trail_mix"] },
  },
};

export const LANDMARK_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries([
  person({
    id: "pdx_librarian", name: "the librarian", templates: ["pdx_librarian"],
    voice: "Precise, dry, quietly funny. Speaks in complete sentences and expects the same.",
    backstory: {
      summary: "Keeps the Central Library open, lends its books and keeps the loans ledger.",
      past: ["Was a reference librarian here for nineteen years.", "Stayed when the power went because somebody had to lock up, and never left.", "Stopped a crowd burning the books for heat the first winter, by burning the furniture instead."],
      wants: ["every book back on its shelf", "someone to take over the ledger one day", "a working lamp in the stacks"],
      fears: ["fire", "damp", "being the last person who reads"],
      secrets: [{ text: "\"There's a cross in the ledger by my own name. I lent myself a book in the first month, a book of poems, and I've never brought it back. I read it every night.\"", trust: 4 }],
      ties: [{ who: "the curator at OMSI", how: "trades manuals for lamp oil" }],
    },
    hello: ["The librarian looks up over their glasses. \"Borrowing, returning or browsing?\"", "\"Quietly, please. What can I find for you?\""],
    warm: "\"Ah, my best patron. What are we reading?\"",
    cold: "\"Returns only, today.\"",
    pastAsk: "How did you end up keeping the library?",
    past: "\"Somebody had to lock up. Then somebody had to unlock in the morning. Nineteen years of habit is hard to break.\"",
    secretAsk: "Is there a book you've never returned?",
    secretTrust: 4,
    chat: [
      ["What's up in the stacks?", "\"Everything. Eight floors of everything, mostly fallen over. And rats, who are not readers.\""],
      ["What should I read?", "\"Anything about fixing things, growing things, or people who were braver than they felt. Avoid anything about the end of the world. Too soon.\""],
    ],
    quests: [["pdx_overdue", { ask: "Can I help with the overdue books?", pitch: "\"You could. It's not the books that matter, it's the shelves being full.\"", status: "\"Three books. Any three. I'm not fussy.\"", ready: "The librarian is already holding out a hand.", handIn: "Three books, as promised." }]],
    topics: [{ keywords: ["books", "library", "ledger", "loans"], says: ["\"Books out, books back. That's the entire system. It has survived the apocalypse; it'll survive you.\""] }],
  }),
  person({
    id: "pdx_spotter", name: "the spotter", templates: ["pdx_spotter"],
    voice: "Terse, wry, a watcher's habit of looking past you while talking. Counts things.",
    backstory: {
      summary: "Keeps the night watch at the top of Big Pink, signalling to the hilltops.",
      past: ["Was a window cleaner on this very tower, on a rope and a seat.", "Climbed the stairs on day three to see how bad it was, and stayed to watch.", "Set up the lamp signals with Mount Tabor in the first year."],
      wants: ["to know who's on Council Crest", "the Rust Gang's trucks watched every night", "somebody younger to take the climb"],
      fears: ["the stairs, one day, being too many", "a fire nobody sees in time"],
      secrets: [{ text: "\"There's a second lamp hidden on the forty-first floor. If they ever take this one, the hills will still see us. Don't tell anyone.\"", trust: 4 }],
      ties: [{ who: "the Square's steward", how: "sends the watch log down every morning" }],
    },
    hello: ["The spotter doesn't look up from the binoculars. \"You climbed it. Good for you. What?\"", "\"Forty-two floors to ask me something. Must be a good question.\""],
    warm: "\"Ah. My favourite stair-climber.\"",
    cold: "\"I'm watching. You're in the way.\"",
    pastAsk: "How did you end up up here?",
    past: "\"I washed these windows for six years, on a rope. Thought I'd come up and see the view from the inside for once. Never went back down, much.\"",
    secretAsk: "What happens if somebody takes the lamp?",
    secretTrust: 4,
    chat: [
      ["What can you see from here?", "\"Everything. The Coliseum fires. Trucks on the freeways. Who's cooking and who isn't. The whole city's a clock if you watch long enough.\""],
      ["Who's on Council Crest?", "\"That's the question, isn't it. Lights, lately. No answer to the lamp.\""],
    ],
    quests: [["pdx_light_the_hills", { ask: "Need anything from the ground?", pitch: "\"I need eyes on two hills. Mine only go so far.\"", status: "\"Tabor, and Council Crest. Both, then back up here.\"", ready: "The spotter puts the binoculars down, for once.", handIn: "I've been to both hills." }]],
    topics: [{ keywords: ["rust gang", "gang", "trucks", "coliseum"], says: ["\"Their fires are at the Coliseum every night. Trucks go out north and come back heavy. Where they've been, people stop cooking.\""] }],
  }),
  person({
    id: "pdx_bandleader", name: "the bandleader", templates: ["pdx_bandleader"],
    voice: "Warm, loud, theatrical, always half-singing. Calls everyone 'friend' or 'darling'.",
    backstory: {
      summary: "Runs the Saturday dances in Revolution Hall and keeps its no-fighting peace.",
      past: ["Played fiddle in a bluegrass band that once opened for somebody famous here.", "Played a set the night the lights went out, by candlelight, and just kept going.", "Talked two gangs out of a fight in the aisles by playing until they danced."],
      wants: ["strings", "a piano that's in tune", "every Saturday full"],
      fears: ["silence", "the night somebody brings a gun to the dance"],
      secrets: [{ text: "\"The night I talked those gangs down? I was so scared I couldn't feel my fingers. I played the same tune nine times. They thought it was a dance.\"", trust: 3 }],
      ties: [{ who: "the projectionist at the Bagdad", how: "old friends, share an audience" }],
    },
    hello: ["\"Friend! Come for the music, stay for the music. What can I do for you?\"", "The bandleader plays you in with a little flourish. \"Welcome to the Hall.\""],
    warm: "\"Darling! My favourite dancer. What brings you?\"",
    cold: "\"Practice, friend. Make it quick.\"",
    pastAsk: "How did the dances start?",
    past: "\"We were playing the night the lights went. So we lit candles and played on. People came back the next night. And the next. Fourteen years of Saturdays, give or take.\"",
    secretAsk: "How did you stop that fight in the aisles?",
    secretTrust: 3,
    chat: [
      ["Why does nobody fight here?", "\"Because we'd stop playing. Nobody wants to be the one who stopped the music.\""],
      ["Can I play?", "\"Can you keep time? Then yes. Bring something that makes a noise, Saturday.\""],
    ],
    quests: [["pdx_strings_for_saturday", { ask: "Anything the band needs?", pitch: "\"Strings, darling. Always strings.\"", status: "\"Three lengths of wire. Fine stuff, if you can.\"", ready: "The bandleader is already loosening the tuning pegs.", handIn: "Three lengths of wire." }]],
    topics: [{ keywords: ["music", "dance", "saturday", "band"], says: ["\"Saturday, sundown. Bring a light and a friend. And no fights. We mean it.\""] }],
  }),
  person({
    id: "pdx_birder", name: "the birder", templates: ["pdx_birder"],
    voice: "Gentle, delighted, precise about birds and vague about everything else.",
    backstory: {
      summary: "Counts the swifts at Chapman School every September and keeps a survey of the city's birds.",
      past: ["Led Audubon swift-watch nights here for twenty years.", "Kept counting through the collapse because the swifts kept coming.", "Has a notebook for every year, all of them dry, all of them in order."],
      wants: ["a complete survey this year", "somebody to take the notebooks after"],
      fears: ["a September with no swifts", "the chimney falling down"],
      secrets: [{ text: "\"The year everything ended, I counted forty thousand swifts. The most ever. I sat on this slope and cried. They didn't care. It was the best thing anybody ever did for me.\"", trust: 3 }],
      ties: [{ who: "the Rose Garden's Rosarian", how: "trades seed for owl pellets, strange but true" }],
    },
    hello: ["The birder looks up from the notebook, smiling. \"Hello! Did you see the crows this morning? No? Never mind.\"", "\"Shh, a wren. There. Gone. Hello!\""],
    warm: "\"My fellow surveyor! What have you seen?\"",
    cold: "\"Please don't startle the birds.\"",
    pastAsk: "How long have you been counting?",
    past: "\"Twenty years before, and every year since. The swifts don't stop, so neither do I.\"",
    secretAsk: "What was the best count you ever had?",
    secretTrust: 3,
    chat: [
      ["What are the swifts?", "\"Vaux's swifts. Tiny, all wings, they can't perch, only cling. They roost in this chimney on the way south. Thousands, in a funnel. You must see it.\""],
      ["Are animals coming back?", "\"Oh, everything. Coyotes in the parks, elk on Sauvie, herons everywhere. The city's become a very good place to be a bird.\""],
    ],
    quests: [["pdx_swift_count", { ask: "Can I help with your survey?", pitch: "\"You could be my legs, if you like.\"", status: "\"Three feathers. From anywhere, any bird.\"", ready: "The birder has the notebook open already.", handIn: "Three feathers for the survey." }]],
    topics: [{ keywords: ["swifts", "birds", "chimney", "september"], says: ["\"Come at dusk in September. Sit on the slope. Watch the chimney. That's all. You'll never forget it.\""] }],
  }),
].map((c) => [c.id, c]));

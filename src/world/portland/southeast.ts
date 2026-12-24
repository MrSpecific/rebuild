// Southeast Portland: Ladd's Addition, Hawthorne Boulevard, Laurelhurst Park, Crystal Springs and Reed Canyon.
// Real places, years after the Collapse. See util.ts for how this data was made.

import type { AreaDef } from "../../engine/types";
import { pdx } from "./util";

const Z = "pdx_southeast";

export const SOUTHEAST: AreaDef[] = [
  pdx(Z, 45.5120, -122.6300, {
    id: "pdx_hawthorne_blvd", name: "Hawthorne Boulevard", outdoor: true, safe: true,
    desc: "A long street of bungalows, vintage shops and old cafés, where the neighbourhood barricaded both ends and " +
      "kept going. The marquee of the Bagdad Theater still hangs over the sidewalk, its letters rearranged into the week's " +
      "news. A barter board stands outside the old hardware store. Mount Tabor rises to the east.",
    exits: [
      { dir: "west", to: "pdx_ladds", desc: "west to Ladd's Addition" },
      { dir: "north", to: "pdx_laurelhurst", desc: "north to Laurelhurst Park" },
      { dir: "east", to: "pdx_mt_tabor", kind: "road", desc: "east, up toward Mount Tabor" },
      { dir: "south", to: "pdx_crystal_springs", kind: "overland", overland: { hours: 1 }, desc: "the long walk south to Reed College and Crystal Springs" },
      { dir: "in", to: "pdx_bagdad", kind: "door", desc: "the Bagdad Theater" },
    ],
    spawns: [
      { template: "survivor", max: 2, respawnMinutes: 60 },
      { template: "scavenger", max: 1, respawnMinutes: 60 },
    ],
    tags: ["hub", "fire", "jobs", "loot:general"],
    scenery: [
      { name: "the marquee", keywords: ["marquee", "letters", "theater", "theatre"], desc: "The Bagdad's big marquee, its plastic letters rearranged by hand.", read: "TONIGHT: FILM NIGHT (BIKE POWER). TRADE TUES. WATER AT TABOR. COYOTES ON 39TH, KEEP CHICKENS IN." },
      { name: "the barter board", keywords: ["board", "barter", "notices", "noticeboard"], desc: "A plywood board covered in pinned notes.", read: "HAVE: 3 CHICKENS. WANT: ROPE, NAILS. — HAVE: BIKE TUBES. WANT: ANYTHING. — LOST: GREY CAT, ANSWERS TO PICKLE. — WORK: HELP DIG A WELL, LAURELHURST, PAID IN EGGS." },
      { name: "the barricades", keywords: ["barricades", "barricade", "ends"], desc: "Buses parked across both ends of the boulevard, with a gate cut through each and someone always watching it." },
    ],
    views: { east: "Mount Tabor's wooded cone at the end of the street.", west: "The boulevard running downhill toward the river and the downtown towers." },
    finds: { easy: ["rag", "paper", "scrap"], medium: ["canned_food", "canned_peaches", "rope", "matches"], hard: ["lighter", "backpack"] },
  }),
  pdx(Z, 45.5122, -122.6295, {
    id: "pdx_bagdad", name: "The Bagdad Theater", outdoor: false, safe: true,
    desc: "An old movie palace with Moorish arches, painted tiles and a dark balcony. Once a week they run a film off a " +
      "projector powered by a row of people pedalling bicycles. The rest of the week it's a dormitory.",
    exits: [{ dir: "out", to: "pdx_hawthorne_blvd", kind: "door", desc: "out onto Hawthorne" }],
    fixtures: ["locker", "locker"],
    spawns: [{ template: "pdx_projectionist", max: 1, respawnMinutes: 30 }],
    tags: ["shelter", "fire"],
    scenery: [
      { name: "the projector", keywords: ["projector", "bicycles", "bikes", "pedals", "booth"], desc: "A film projector wired to a row of bicycles on stands.",
        actions: [{ verbs: ["use", "push"], label: "Pedal the projector bikes", check: { stat: "end", dc: 10, fail: "You pedal until your legs burn, but the lamp only flickers." }, text: "You pedal hard. The lamp flares, the reel turns, and an old film flickers across the screen. Everybody in the house cheers.", room: "{name} pedals the projector bikes, and the screen lights up.", shout: "From the Bagdad Theater, laughter and the crackle of an old film soundtrack.", xp: 5 }] },
      { name: "the balcony", keywords: ["balcony", "arches", "tiles"], desc: "Moorish arches and painted tiles, faded, and a balcony full of sleeping bags." },
    ],
    finds: { easy: ["rag", "paper"], medium: ["matches", "crackers", "trail_mix", "tambourine"], hard: ["flashlight", "acoustic_guitar", "fiddle"] },
  }),
  pdx(Z, 45.5080, -122.6500, {
    id: "pdx_ladds", name: "Ladd's Addition", outdoor: true,
    desc: "An old neighbourhood laid out on the diagonal, its streets meeting at a central circle and four diamond-shaped " +
      "rose gardens. Easy to get lost in, which is the point: the residents planted the circle with vegetables and fenced it, " +
      "and strangers who don't know the way in tend to wander back out.",
    exits: [
      { dir: "northwest", to: "pdx_eastside_industrial", desc: "down Hawthorne to the warehouses" },
      { dir: "east", to: "pdx_hawthorne_blvd", desc: "east up Hawthorne Boulevard" },
      { dir: "north", to: "pdx_lone_fir", desc: "north across Hawthorne to Lone Fir Cemetery" },
    ],
    spawns: [
      { template: "survivor", max: 1, respawnMinutes: 90 },
      { template: "feral_chicken", max: 2, respawnMinutes: 60, wildlife: { capacity: 5 } },
    ],
    tags: ["wild", "loot:food"],
    scenery: [
      { name: "the central circle", keywords: ["circle", "fence", "vegetables", "garden"], desc: "A round park in the middle, fenced and planted with corn, squash and beans. Hens scratch between the rows." },
      { name: "the rose diamonds", keywords: ["roses", "diamonds", "rose", "gardens"], desc: "Four diamond-shaped rose gardens at the corners, gone wild and thorny. Good rose hips in winter." },
    ],
    views: { view: "Diagonal streets lined with huge old elms, all looking the same in every direction." },
    finds: { easy: ["wild_greens", "grain", "firewood"], medium: ["egg", "medicinal_herbs"], hard: ["shovel"] },
  }),
  pdx(Z, 45.5210, -122.6250, {
    id: "pdx_laurelhurst", name: "Laurelhurst Park", outdoor: true,
    desc: "A park of tall firs around a duck pond, with paths winding through and a Victorian bandstand by the water. " +
      "The fir needles muffle every sound. Ducks, geese, and something bigger leaving tracks in the mud at night.",
    exits: [
      { dir: "south", to: "pdx_hawthorne_blvd", desc: "south to Hawthorne Boulevard" },
      { dir: "north", to: "pdx_hollywood", desc: "north through the old houses to the Hollywood District" },
      { dir: "west", to: "pdx_lone_fir", desc: "west along Stark Street to Lone Fir Cemetery" },
    ],
    spawns: [
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 2 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 5 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the duck pond", keywords: ["pond", "ducks", "geese", "water"], desc: "A spring-fed pond with an island in the middle, ducks and geese all over it.",
        actions: [{ verbs: ["drink"], label: "Drink from the pond", text: "Cool and a bit muddy. You drink.", thirst: 20 }] },
      { name: "the well", keywords: ["well", "dig", "hole", "shovels"], desc: "Someone is digging a well by the bandstand: a hole, a tripod of poles, a bucket on a rope." },
      { name: "the bandstand", keywords: ["bandstand", "gazebo"], desc: "A little Victorian bandstand, its paint peeling, used as a lookout post." },
    ],
    views: { up: "Fir crowns, very high, and grey sky between." },
    finds: { easy: ["firewood", "wild_greens", "feather"], medium: ["pdx_bike_tube", "pale_mushrooms", "medicinal_herbs", "egg"], hard: ["flint"] },
  }),
  pdx(Z, 45.4795, -122.6355, {
    id: "pdx_crystal_springs", name: "Crystal Springs Garden", outdoor: true,
    desc: "A rhododendron garden around a spring-fed lake, the rhodies grown into a jungle twice your height, flowering " +
      "purple and red in spring. Waterfowl crowd the lake. Reed College's canyon is just east.",
    exits: [
      { dir: "north", to: "pdx_hawthorne_blvd", kind: "overland", overland: { hours: 1 }, desc: "the long walk north to Hawthorne" },
      { dir: "east", to: "pdx_reed_canyon", kind: "trail", desc: "the path into Reed Canyon" },
      { dir: "southwest", to: "pdx_antique_row", kind: "road", desc: "down SE 28th to Sellwood" },
    ],
    spawns: [
      { template: "heron", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } },
      { template: "rabbit", max: 2, respawnMinutes: 40, wildlife: { capacity: 5 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the lake", keywords: ["lake", "springs", "water", "waterfowl"], desc: "Clear spring water over gravel, cold all year.",
        actions: [{ verbs: ["drink"], label: "Drink from the spring lake", text: "Cold, clear spring water. You drink your fill.", thirst: 40 }] },
      { name: "the rhododendrons", keywords: ["rhododendrons", "rhodies", "jungle", "flowers"], desc: "Rhododendrons twenty feet high, a maze of twisted trunks and leathery leaves." },
    ],
    views: { view: "Water, rhododendrons and ducks. Very green, very quiet." },
    finds: { easy: ["firewood", "wild_greens", "murky_water"], medium: ["feather", "medicinal_herbs", "fishing_line"], hard: ["egg"] },
  }),
  pdx(Z, 45.4815, -122.6290, {
    id: "pdx_reed_canyon", name: "Reed College Canyon", outdoor: true,
    desc: "A steep wooded canyon through the old college campus, where the spring that feeds Crystal Springs begins. Brick " +
      "college halls stand along the rim, their libraries still full. A research reactor sits in a squat building on the " +
      "campus, long shut down; people give it a wide berth anyway.",
    exits: [
      { dir: "west", to: "pdx_crystal_springs", kind: "trail", desc: "the path down to Crystal Springs" },
      { dir: "up", to: "pdx_reed_library", kind: "trail", desc: "the steps up to the library" },
    ],
    spawns: [
      { template: "deer", max: 1, respawnMinutes: 90, wildlife: { capacity: 2 } },
      { template: "coyote", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } },
    ],
    tags: ["wild", "water"],
    scenery: [
      { name: "the reactor building", keywords: ["reactor", "building", "bunker"], desc: "A squat concrete building with a faded trefoil sign and a locked steel door. The reactor was tiny and shut down cleanly. Nobody believes that." },
      { name: "the canyon spring", keywords: ["spring", "creek", "canyon", "water"], desc: "Water welling up clear from the canyon floor and running off west.",
        actions: [{ verbs: ["drink"], label: "Drink from the spring", text: "Ice-cold and clean.", thirst: 40 }] },
    ],
    views: { up: "College halls of brick and ivy along the canyon rim." },
    finds: { easy: ["firewood", "wild_greens"], medium: ["pale_mushrooms", "medicinal_herbs"], hard: ["flint"] },
  }),
  pdx(Z, 45.4820, -122.6300, {
    id: "pdx_reed_library", name: "The College Library", outdoor: false,
    desc: "A brick library with tall leaded windows, long tables and stacks that go on and on. A handful of people live " +
      "here and teach whoever turns up: reading, maths, medicine, how to fix an engine. The librarian keeps a list of who " +
      "has borrowed what.",
    exits: [{ dir: "down", to: "pdx_reed_canyon", kind: "trail", desc: "the steps down into the canyon" }],
    tags: ["shelter", "loot:knowledge"],
    scenery: [
      {
        name: "the librarian", keywords: ["librarian", "teacher", "tutor"],
        desc: "Ink on their fingers, reading glasses on a chain, a pencil behind each ear.",
        talk: [
          "\"Borrow anything you like. Bring it back. That's the only rule, and it's not negotiable.\"",
          "\"First aid's on the second floor. So are the people who wrote it on the walls when the books ran out.\"",
          "\"The reactor? Shut down years before the end. Stop asking.\"",
        ],
      },
      { name: "the borrowing list", keywords: ["list", "ledger", "cards"], desc: "A card file of who borrowed what.", read: "BOTANY OF THE PACIFIC NW: Rosarians (Rose Garden). WHERE THERE IS NO DOCTOR: Oaks Park. SMALL ENGINE REPAIR: OMSI, OVERDUE." },
      { name: "the stacks", keywords: ["stacks", "books", "shelves", "tables"], desc: "Shelves to the ceiling, long tables, and lamps that run on a bike generator in the basement." },
    ],
    finds: { easy: ["paper", "charcoal"], medium: ["marker", "bandage"], hard: ["flashlight"] },
  }),
];

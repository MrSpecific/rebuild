// Real public places south of Portland, with fictional post-Collapse inhabitants and repairs.
// Coordinates are approximate authored anchors, not an OSM import or a navigational survey.
// Geographic sources and route abstractions: docs/LOWER-WILLAMETTE.md.
import type { AreaDef, Exit, Zone } from "../engine/types";
import type { PlaceSeed } from "./atlas";

export const LOWER_WILLAMETTE_ZONE: Zone = {
  id: "pdx_lower_willamette", name: "The Lower Willamette", region: "pacific_northwest",
  hub: "lw_milwaukie_main", coords: { lat: 45.4447, lon: -122.6408 },
  desc: "Milwaukie's river market, the old trolley route through Oak Grove and Gladstone, and Oregon City's streets beneath the bluff. The falls are still running; the elevator needs work.",
  environment: { terrain: "urban", biome: "temperate_forest", treeCover: 0.35, buildingDensity: 0.35, waterCover: 0.1, elevationM: 20 },
};

function room(lat: number, lon: number, a: Omit<AreaDef, "region" | "zone" | "coords" | "source">): AreaDef {
  return { ...a, region: "pdx", zone: LOWER_WILLAMETTE_ZONE.id, coords: { lat, lon }, source: "hand:lower-willamette" };
}
const streetFinds = { easy: ["scrap", "rag", "paper"], medium: ["fasteners", "wire", "pdx_bike_tube"], hard: ["repair_kit"] };
const bankFinds = { easy: ["firewood", "murky_water"], medium: ["fishing_line", "fish"], hard: ["rope"], resources: { water: ["murky_water"], wood: ["firewood"] } };
const parkFinds = { easy: ["firewood", "wild_greens"], medium: ["feather", "medicinal_herbs"], hard: ["pdx_seed_packet"] };
const river = { terrain: "wetlands" as const, biome: "wetland" as const, treeCover: 0.45, buildingDensity: 0.05, waterCover: 0.55, elevationM: 10 };
const walk = (hours: number) => ({ overland: { hours } });

export const LOWER_WILLAMETTE_AREAS: AreaDef[] = [
  room(45.4540, -122.6445, {
    id: "lw_se_17th", name: "SE 17th Avenue: Milwaukie Approach", outdoor: true,
    desc: "The road out of Sellwood narrows between low workshops and garden fences. Faded cycle markings continue toward Milwaukie. A repaired trail sign stands beside a stack of wheel rims; the rims rattle when a cart brushes past.",
    exits: [
      { dir: "northwest", to: "pdx_sellwood_bridge", kind: "road", ...walk(0.5), desc: "via SE 17th and Tacoma Street to the Sellwood Bridge" },
      { dir: "north", to: "pdx_crystal_springs", kind: "road", ...walk(0.75), desc: "through Sellwood and Eastmoreland to Crystal Springs" },
      { dir: "south", to: "lw_milwaukie_main", kind: "road", ...walk(0.35), desc: "SE 17th toward downtown Milwaukie" },
      { dir: "southwest", to: "lw_bay_park", kind: "road", ...walk(0.4), desc: "via McLoughlin Boulevard to the riverfront park" },
    ],
    tags: ["loot:scrap"], finds: streetFinds,
    scenery: [
      { name: "the trail sign", keywords: ["sign", "trail sign", "markings"], desc: "Old route markings have been traced with fresh paint.", read: "MILWAUKIE SOUTH. SELLWOOD BRIDGE NORTHWEST. CRYSTAL SPRINGS NORTH, THROUGH EASTMORELAND. Keep the cart lane clear." },
      { name: "the wheel rims", keywords: ["rims", "wheel rims", "workshops", "fences"], desc: "Bent bicycle rims tied together with wire. The useful wheels have already gone into service." },
    ],
  }),
  room(45.4447, -122.6408, {
    id: "lw_milwaukie_main", name: "Milwaukie Main Street", outdoor: true, safe: true,
    desc: "Canvas awnings bridge the gaps between Main Street's old shopfronts. A cook keeps a pot beside a sheltered fire, and a herbalist has laid out sealed packets on a folding table. A noticeboard points travelers toward the river and the trolley route south.",
    exits: [
      { dir: "north", to: "lw_se_17th", kind: "road", ...walk(0.35), desc: "Main Street and SE 17th toward Sellwood" },
      { dir: "southwest", to: "lw_bay_park", kind: "road", desc: "across McLoughlin Boulevard to Milwaukie Bay Park" },
      { dir: "south", to: "lw_kellogg_bridge", kind: "road", desc: "down Main Street to the Kellogg Creek crossing" },
    ],
    spawns: [{ template: "camp_cook", max: 1, respawnMinutes: 60 }, { template: "herbalist", max: 1, respawnMinutes: 60 }],
    tags: ["hub", "fire", "jobs", "loot:food"], finds: { easy: ["paper", "rag"], medium: ["canned_food", "matches"], hard: ["water_bottle"] },
    scenery: [
      { name: "the noticeboard", keywords: ["noticeboard", "board", "notices"], desc: "Routes and requests written on the backs of old price cards.", read: "South: Kellogg Creek, Oak Grove, Stringfield, Jennings Lodge, Gladstone, Oregon City. Repair supplies at Oak Grove. Water here is treated. River water is not." },
      { name: "the covered water tank", keywords: ["tank", "water", "tap"], desc: "A covered tank of treated water, filled by the market households. A cup hangs from its tap.", actions: [{ verbs: ["drink", "sip"], label: "Drink treated water", thirst: 30, text: "You rinse the cup and drink cool water from the market tank.", room: "{name} takes a drink at the market tank." }] },
      { name: "the awnings", keywords: ["awnings", "canvas", "shopfronts", "table", "pot", "fire"], desc: "Overlapping canvas keeps the trading tables dry. The cooking fire has its own clear space beneath a metal hood." },
    ],
  }),
  room(45.4415, -122.6427, {
    id: "lw_bay_park", name: "Milwaukie Bay Park", outdoor: true,
    desc: "A riverside path curves past open lawn toward the boat ramp. The Willamette moves beyond the pilings, carrying small branches downstream. Rope loops mark the working boats; the empty stretch of bank is left for fishing.",
    exits: [{ dir: "northeast", to: "lw_milwaukie_main", kind: "road", desc: "back across the boulevard to Main Street" }, { dir: "southeast", to: "lw_kellogg_bridge", kind: "trail", desc: "the riverside path to Kellogg Creek" }, { dir: "north", to: "lw_se_17th", kind: "road", ...walk(0.4), desc: "McLoughlin Boulevard back to the SE 17th approach" }],
    tags: ["water", "wild"], environment: river, finds: bankFinds,
    spawns: [{ template: "heron", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } }],
    scenery: [
      { name: "the boat ramp", keywords: ["ramp", "boat ramp", "boats", "ropes", "pilings"], desc: "A broad ramp ending in brown river water. These boats belong to the households above; their lines are neatly coiled." },
      { name: "the fishing bank", keywords: ["bank", "fishing bank", "river", "water", "willamette"], desc: "A clear patch of bank with room to cast a line. Small ripples gather behind the pilings." },
    ], views: { west: "The Willamette, with wooded slopes rising beyond the opposite bank." },
  }),
  room(45.4398, -122.6418, {
    id: "lw_kellogg_bridge", name: "Kellogg Creek Crossing", outdoor: true,
    desc: "The path crosses Kellogg Creek near its mouth. Water slips beneath the bridge into the Willamette, while the trolley route continues south beside the old transport corridor. The railings have been rubbed smooth by hands and pack straps.",
    exits: [{ dir: "north", to: "lw_milwaukie_main", kind: "road", desc: "Main Street back to the market" }, { dir: "northwest", to: "lw_bay_park", kind: "trail", desc: "the riverside path into Milwaukie Bay Park" }, { dir: "south", to: "lw_oak_grove", kind: "trail", ...walk(0.75), desc: "the Trolley Trail south to Oak Grove" }],
    tags: ["water"], environment: { ...river, waterCover: 0.35 }, finds: bankFinds,
    scenery: [
      { name: "the creek", keywords: ["creek", "kellogg", "water", "mouth"], desc: "Kellogg Creek joins the larger river below the crossing. A snag catches leaves just short of the mouth." },
      { name: "the railings", keywords: ["railings", "bridge", "path", "trolley route"], desc: "Repaired railings beside a well-used crossing. The path south follows the former trolley corridor rather than the riverbank." },
    ],
  }),
  room(45.4168, -122.6390, {
    id: "lw_oak_grove", name: "Historic Downtown Oak Grove", outdoor: true, safe: true,
    desc: "The Trolley Trail meets a short row of shops along Oak Grove Boulevard. A mechanic works beside the public bicycle stand, sorting usable parts from a heap of bent mudguards. A tin of patches sits under the workbench, just out of the rain.",
    exits: [{ dir: "north", to: "lw_kellogg_bridge", kind: "trail", ...walk(0.75), desc: "the Trolley Trail toward Milwaukie" }, { dir: "southeast", to: "lw_stringfield", kind: "trail", ...walk(0.5), desc: "the Trolley Trail toward Stringfield Family Park" }, { dir: "south", to: "lw_jennings", kind: "road", ...walk(1), desc: "River Road south, then Jennings Avenue back to the trail" }],
    spawns: [{ template: "salvage_mechanic", max: 1, respawnMinutes: 60 }],
    tags: ["loot:tools"], finds: streetFinds,
    scenery: [
      { name: "the bicycle stand", keywords: ["stand", "bicycle stand", "repair station", "bench", "workbench", "tools"], desc: "An old public repair stand, still useful for holding a bicycle steady. The mechanic keeps their own tools in a separate roll." },
      { name: "the patch tin", keywords: ["tin", "patch tin", "patches", "mudguards"], desc: "A tin left for passing cyclists. Two usable inner tubes are folded beneath scraps of rubber.", states: [{ when: "lw_tubes=taken", desc: "The public tin holds only dried rubber scraps. The mechanic still sells repair supplies." }], actions: [{ verbs: ["search", "open"], label: "Check the public patch tin", once: "area", when: "!lw_tubes=taken", set: { lw_tubes: "taken" }, give: { template: "pdx_bike_tube", qty: 2 }, text: "You unfold two usable inner tubes from the public tin and leave the scraps together." }] },
    ],
  }),
  room(45.4065, -122.6245, {
    id: "lw_stringfield", name: "Stringfield Family Park", outdoor: true,
    desc: "A loop path leads away from the Trolley Trail, past a playground and two small stream bridges. The pollinator beds near Naef Road have become shaggy at the edges. A loose seat plank rests crookedly on one of the benches.",
    exits: [{ dir: "northwest", to: "lw_oak_grove", kind: "trail", ...walk(0.5), desc: "the Trolley Trail back to Oak Grove" }, { dir: "south", to: "lw_jennings", kind: "trail", ...walk(0.4), desc: "the Trolley Trail through Jennings Lodge" }, { dir: "southeast", to: "lw_clackamas_bridge", kind: "road", ...walk(1.25), desc: "out to McLoughlin Boulevard and south to the Clackamas River bridge" }],
    tags: ["wild"], environment: { terrain: "plains", treeCover: 0.6, buildingDensity: 0.05, waterCover: 0.1 }, finds: parkFinds,
    spawns: [{ template: "raccoon", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } }],
    scenery: [
      { name: "the park bench", keywords: ["bench", "benches", "plank", "seat"], desc: "The wood is sound, but the seat needs a packet of fasteners to hold it level.", states: [{ when: "lw_bench=fixed", desc: "The seat is fastened level again. A useful place to stop beside the path." }], actions: [{ verbs: ["repair", "fix"], label: "Secure the loose bench seat", when: "!lw_bench=fixed", materials: [{ template: "fasteners", qty: 1 }], needs: { item: "hammer" }, set: { lw_bench: "fixed" }, energy: 2, text: "You secure the loose seat plank and test it with your weight. It holds.", room: "{name} repairs the park bench." }] },
      { name: "the pollinator beds", keywords: ["beds", "pollinator beds", "flowers", "playground", "bridges", "stream"], desc: "Seed heads stand among low shrubs. Beyond them, the looping path crosses the stream twice and returns beside the playground." },
    ],
  }),
  room(45.3923, -122.6167, {
    id: "lw_jennings", name: "Trolley Trail: Jennings Lodge", outdoor: true,
    desc: "The old right-of-way threads between fences and quiet side streets. Blackberry canes lean across the trail's edge without quite closing it. A direction board has fallen face down in the grass, its post still planted beside the path.",
    exits: [{ dir: "north", to: "lw_stringfield", kind: "trail", ...walk(0.4), desc: "the Trolley Trail toward Stringfield Family Park" }, { dir: "southeast", to: "lw_gladstone", kind: "trail", ...walk(0.75), desc: "the end of the Trolley Trail and local streets into Gladstone" }, { dir: "northwest", to: "lw_oak_grove", kind: "road", ...walk(1), desc: "Jennings Avenue to River Road, then north to Oak Grove Boulevard" }],
    tags: ["wild", "loot:general"], environment: { treeCover: 0.5, buildingDensity: 0.2 }, finds: parkFinds,
    scenery: [
      { name: "the direction board", keywords: ["board", "direction board", "sign", "post"], desc: "A fallen route board. Its lettering is still readable when you lift one edge.", read: "TROLLEY TRAIL. MILWAUKIE NORTH. GLADSTONE SOUTHEAST. Below, in fresh paint: OREGON CITY VIA THE MCLOUGHLIN BRIDGE." },
      { name: "the blackberry canes", keywords: ["canes", "blackberry", "brambles", "fences"], desc: "The canes catch at the edges of packs. The middle of the trail remains clear; no need to push through a garden fence." },
    ],
  }),
  room(45.3802, -122.5946, {
    id: "lw_gladstone", name: "Gladstone: Portland Avenue", outdoor: true, safe: true,
    desc: "Portland Avenue runs between modest storefronts toward the Clackamas River. Covered handcarts wait outside a shared kitchen. A tailor has made a dry working corner beneath an awning, with repaired coats hanging from a line above the table.",
    exits: [{ dir: "northwest", to: "lw_jennings", kind: "trail", ...walk(0.75), desc: "local streets back to the Trolley Trail at Jennings Lodge" }, { dir: "southwest", to: "lw_clackamas_bridge", kind: "road", ...walk(0.3), desc: "through town to the McLoughlin Bridge approach" }],
    spawns: [{ template: "itinerant_tailor", max: 1, respawnMinutes: 60 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    tags: ["fire", "loot:general"], finds: { easy: ["rag", "paper"], medium: ["sewing_thread", "fabric_patch"], hard: ["sewing_kit"] },
    scenery: [
      { name: "the shared kitchen", keywords: ["kitchen", "handcarts", "carts", "awning", "table", "coats"], desc: "A covered cooking fire and a row of clean pots. The carts are packed for the next supply walk, their loads kept under waxed cloth." },
      { name: "the route chalking", keywords: ["chalking", "routes", "chalk", "wall"], desc: "Two lines of chalk on the kitchen wall.", read: "Milwaukie: follow the trolley route northwest. Oregon City: southwest to McLoughlin Bridge, then south beyond Clackamette Park." },
    ],
  }),
  room(45.3732, -122.6014, {
    id: "lw_clackamas_bridge", name: "John McLoughlin Bridge", outdoor: true,
    desc: "The highway bridge spans the Clackamas River beneath a broad steel arch. Most of its road surface is empty; the remaining carts keep to a strip cleared along one side. Downstream, the Clackamas meets the Willamette beside Clackamette Park.",
    exits: [{ dir: "northeast", to: "lw_gladstone", kind: "road", ...walk(0.3), desc: "off the north end and into Gladstone" }, { dir: "northwest", to: "lw_stringfield", kind: "road", ...walk(1.25), desc: "McLoughlin Boulevard north, then Naef Road to Stringfield" }, { dir: "southwest", to: "lw_clackamette", kind: "road", desc: "off the south end to Clackamette Park" }],
    tags: ["loot:scrap"], environment: { treeCover: 0, buildingDensity: 0.05, waterCover: 0.5, elevationM: 20 }, finds: streetFinds,
    scenery: [
      { name: "the steel arch", keywords: ["arch", "bridge", "steel", "road", "carts"], desc: "The arch holds above an open strip of roadway. Wheel tracks show which surface patches have been kept clear." },
      { name: "the rivers below", keywords: ["rivers", "clackamas", "willamette", "water", "confluence"], desc: "Two rivers join just downstream. Their currents carry separate lines of floating leaves into the meeting water." },
    ], views: { southwest: "Clackamette Park at the joining of the rivers; Oregon City farther south." },
  }),
  room(45.3718, -122.6032, {
    id: "lw_clackamette", name: "Clackamette Park", outdoor: true,
    desc: "The park opens onto the meeting of the Clackamas and Willamette rivers. Picnic shelters stand back from the water, their tables scuffed by traveling packs. Driftwood lies above the boat ramp in uneven bands left by earlier high water.",
    exits: [{ dir: "northeast", to: "lw_clackamas_bridge", kind: "road", desc: "up the approach to the McLoughlin Bridge" }, { dir: "south", to: "lw_oc_main", kind: "road", ...walk(0.5), desc: "through the riverside streets into downtown Oregon City" }],
    tags: ["water", "wild"], environment: river, finds: bankFinds,
    spawns: [{ template: "beaver", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }, { template: "heron", max: 1, respawnMinutes: 90, wildlife: { capacity: 3 } }],
    scenery: [
      { name: "the picnic shelters", keywords: ["shelters", "picnic shelters", "tables", "roof"], desc: "Open-sided roofs over rows of picnic tables. Packs are kept well above the marks left by the river." },
      { name: "the driftwood", keywords: ["driftwood", "wood", "ramp", "boat ramp", "river", "water"], desc: "Small dry branches have collected above the damp logs near the ramp.", states: [{ when: "lw_branches=taken", desc: "The easy dry branches have been gathered. The larger logs are still damp." }], actions: [{ verbs: ["gather", "collect"], label: "Gather the dry branches", once: "area", when: "!lw_branches=taken", set: { lw_branches: "taken" }, give: { template: "firewood", qty: 3 }, text: "You gather three dry bundles from above the high-water line." }] },
    ],
  }),
  room(45.3588, -122.6067, {
    id: "lw_oc_main", name: "Oregon City Main Street", outdoor: true, safe: true,
    desc: "Brick storefronts stand in the narrow strip between the river and the bluff. Trading tables occupy the sheltered doorways. Around Seventh Street, a passage leads toward the municipal elevator; farther south, a street-level route reaches the river viewpoint and the public stairs.",
    exits: [{ dir: "north", to: "lw_clackamette", kind: "road", ...walk(0.5), desc: "north through town to Clackamette Park" }, { dir: "southeast", to: "lw_elevator_tunnel", kind: "door", desc: "Seventh Street and Railroad Avenue to the elevator passage" }, { dir: "southwest", to: "lw_falls_view", kind: "road", desc: "south along the lower town to the river viewpoint" }, { dir: "east", to: "lw_library", kind: "road", ...walk(0.25), desc: "around via Singer Hill Road and Seventh Street to Library Park" }],
    spawns: [{ template: "scavenger", max: 1, respawnMinutes: 60 }, { template: "survivor", max: 1, respawnMinutes: 60 }],
    tags: ["loot:general", "jobs"], finds: streetFinds,
    scenery: [
      { name: "the trading tables", keywords: ["tables", "doorways", "shopfronts", "storefronts", "brick"], desc: "Goods laid on old doors supported by trestles. Anything light enough to blow away is tied down." },
      { name: "the bluff passage", keywords: ["passage", "elevator", "bluff", "stairs", "seventh street"], entrance: "southeast", desc: "The elevator passage runs under the rail corridor. If the lift is out, the route southwest reaches the public stairs by the river viewpoint." },
    ],
  }),
  room(45.3578, -122.6065, {
    id: "lw_elevator_tunnel", place: "lw_elevator", name: "Municipal Elevator: Lower Passage", outdoor: false,
    desc: "The passage carries footsteps beneath the rail corridor to the foot of the municipal elevator. A salvaged battery bank supplies the lift, but the control panel is dark. The terminals behind its loose cover have worked free of their bindings.",
    exits: [{ dir: "northwest", to: "lw_oc_main", kind: "door", desc: "back along Seventh Street to Main Street" }, { dir: "up", to: "lw_elevator_deck", kind: "door", opensWhen: "flag:lw_elevator_repaired", closedMsg: "The lift controls are dead. The panel needs repair; the public stairs are reached through Main Street and the river viewpoint.", desc: "the municipal elevator to the observation deck" }],
    tags: ["shelter", "loot:tools"], within: "in the elevator passage", light: "few", finds: streetFinds,
    environment: { terrain: "underground", treeCover: 0, buildingDensity: 0.6, waterCover: 0, elevationM: 15 },
    scenery: [
      { name: "the lift control panel", keywords: ["panel", "control panel", "controls", "terminals", "cover"], desc: "The battery indicator still registers a charge. Wire and a packet of fasteners would secure the loose control terminals.", states: [{ when: "flag:lw_elevator_repaired", desc: "The terminals are secured and the call light is on. The lift runs between this passage and the observation deck." }], actions: [{ verbs: ["repair", "fix"], label: "Repair the lift controls", when: "!flag:lw_elevator_repaired", materials: [{ template: "wire", qty: 1 }, { template: "fasteners", qty: 1 }], energy: 4, worldFlag: "lw_elevator_repaired", text: "You secure the terminals and refit the cover. The call light comes on; the lift settles at the lower landing.", room: "{name} restores the elevator controls." }] },
      { name: "the battery bank", keywords: ["battery bank", "bank", "batteries", "lift", "elevator", "passage"], desc: "Large salvaged batteries in a locked service cage. The households above maintain their charge; the loose control wiring is the present fault." },
    ],
  }),
  room(45.3577, -122.6059, {
    id: "lw_elevator_deck", place: "lw_elevator", name: "Municipal Elevator: Observation Deck", outdoor: false,
    desc: "Windows wrap around the elevator's upper landing, opening a wide view across the roofs below. The bluff walk meets the deck on its east side. Someone has wiped a clear strip across each window at eye level, leaving the corners dusty.",
    exits: [{ dir: "down", to: "lw_elevator_tunnel", kind: "door", opensWhen: "flag:lw_elevator_repaired", closedMsg: "The lift controls are dead. Follow the promenade southwest to the public stairs and the river viewpoint.", desc: "the elevator down to the lower passage" }, { dir: "southwest", to: "lw_promenade", kind: "trail", desc: "the McLoughlin Promenade along the bluff" }, { dir: "east", to: "lw_library", kind: "road", desc: "Seventh Street to the Carnegie library and its park" }],
    tags: ["shelter"], light: "windows", within: "in the observation deck", environment: { elevationM: 55, treeCover: 0.1, waterCover: 0, buildingDensity: 0.5 }, finds: { easy: ["rag", "paper"], medium: ["scrap", "wire"], hard: ["binoculars"] },
    scenery: [{ name: "the observation windows", keywords: ["windows", "glass", "view", "roofs"], desc: "Clean strips through dusty glass frame the lower town. The river bends past the roofs; farther upstream, the falls break its surface." }, { name: "the lift doors", keywords: ["doors", "lift", "elevator", "landing"], entrance: "down", desc: "The lift doors face the upper landing. The public stairs remain reachable along the promenade whether or not the elevator runs." }],
    views: { west: "The roofs of lower Oregon City, the Willamette, and the rising ground of West Linn.", southwest: "The river widens into the broken white water of Willamette Falls." },
  }),
  room(45.3557, -122.6078, {
    id: "lw_promenade", name: "McLoughlin Promenade", outdoor: true,
    desc: "Stone piers and low railings follow the lip of the bluff. Below lie the rail corridor, the old highway, and the river. Houses stand back from the walk behind clipped hedges. To the southwest, a walkway and public stairs descend toward the river viewpoint.",
    exits: [{ dir: "northeast", to: "lw_elevator_deck", kind: "trail", desc: "the bluff walk to the elevator's observation deck" }, { dir: "down", to: "lw_falls_view", kind: "climb", desc: "the public walkway and stairs over the highway to the river viewpoint" }, { dir: "east", to: "lw_library", kind: "road", desc: "the residential streets to Library Park" }],
    tags: ["loot:general"], environment: { terrain: "hills", elevationM: 55, treeCover: 0.4, buildingDensity: 0.3 }, finds: parkFinds,
    scenery: [
      { name: "the stone piers", keywords: ["piers", "stone", "railings", "wall", "hedges", "houses"], desc: "Short stone piers divide the railing into bays. The houses face the bluff from behind narrow gardens." },
      { name: "the public stairs", keywords: ["stairs", "walkway", "highway", "steps"], entrance: "down", desc: "The walkway reaches across the highway to a stairway. It provides a route between the upper bluff and the river viewpoint without the elevator." },
    ], views: { west: "The river below the bluff, with the industrial shoreline and the falls farther upstream." },
  }),
  room(45.3538, -122.6105, {
    id: "lw_falls_view", name: "Willamette River Viewpoint", outdoor: true,
    desc: "The lower viewpoint faces upstream toward Willamette Falls. Water spreads over the dark ledge in a wide, uneven sheet. Old industrial buildings frame the view, their empty windows catching the light. The public stairs climb back across the highway to the bluff.",
    exits: [{ dir: "northeast", to: "lw_oc_main", kind: "road", desc: "the lower streets back to Main Street" }, { dir: "up", to: "lw_promenade", kind: "climb", desc: "the public stairs and walkway to McLoughlin Promenade" }],
    tags: ["loot:scrap"], environment: { treeCover: 0.15, waterCover: 0.5, buildingDensity: 0.25, elevationM: 20 }, finds: { easy: ["scrap", "rag"], medium: ["wire", "fasteners"], hard: ["pdx_rain_shell"] },
    scenery: [{ name: "Willamette Falls", keywords: ["falls", "willamette falls", "water", "river", "ledge"], desc: "A broad fall across the river, broken by rock and old industrial works. The viewpoint offers a view, not a route into the water." }, { name: "the industrial shoreline", keywords: ["buildings", "windows", "shoreline", "works", "stairs"], desc: "Silent buildings stand along the river. The way onward is the public stairway behind you, not the fenced industrial ground." }],
    views: { southwest: "Willamette Falls across the river, white water gathering below the ledge." },
  }),
  room(45.3574, -122.6021, {
    id: "lw_library", name: "Carnegie Library and Library Park", outdoor: true, safe: true,
    desc: "The Carnegie library faces a small park on John Adams Street. Books are aired beneath the entrance canopy on dry days and carried inside when rain begins. A reading bench stands beside a covered exchange shelf, its boards worn pale at the front edge.",
    exits: [{ dir: "west", to: "lw_elevator_deck", kind: "road", desc: "Seventh Street toward the elevator landing" }, { dir: "southwest", to: "lw_promenade", kind: "road", desc: "the residential streets back to the bluff walk" }, { dir: "northwest", to: "lw_oc_main", kind: "road", ...walk(0.25), desc: "Seventh Street and Singer Hill Road back down to Main Street" }],
    spawns: [{ template: "survivor", max: 1, respawnMinutes: 60 }],
    tags: ["loot:general"], environment: { treeCover: 0.5, buildingDensity: 0.3, elevationM: 60 }, finds: { easy: ["paper", "rag"], medium: ["pencil", "notebook"], hard: ["pdx_field_guide"] },
    scenery: [
      { name: "the exchange shelf", keywords: ["shelf", "exchange shelf", "books", "book", "reading bench", "bench"], desc: "A covered shelf of shared books. A handwritten card asks readers to keep the pages dry.", read: "READ HERE OR BRING IT BACK. Field guides on the left, stories on the right. If a page comes loose, tuck it inside the cover." },
      { name: "the library entrance", keywords: ["library", "entrance", "canopy", "building"], desc: "The old Carnegie building still anchors the park. The exchange shelf outside gives travelers somewhere to read without interrupting the work indoors." },
    ],
  }),
];

export const LOWER_WILLAMETTE_PLACES: PlaceSeed[] = LOWER_WILLAMETTE_AREAS
  .filter(a => a.id !== "lw_elevator_deck")
  .map(a => ({ id: a.place ?? a.id, name: a.place === "lw_elevator" ? "Oregon City Municipal Elevator" : a.name,
    kind: a.id.includes("bridge") ? "bridge" : ["lw_bay_park", "lw_stringfield", "lw_clackamette", "lw_library"].includes(a.id) ? "park" : a.place === "lw_elevator" ? "tower" : a.id === "lw_falls_view" ? "landmark" : "street" }));

export const LOWER_WILLAMETTE_ENTRANCES: [string, Exit][] = [
  ["pdx_sellwood_bridge", { dir: "southeast", to: "lw_se_17th", kind: "road", ...walk(0.5), desc: "Tacoma Street and SE 17th toward Milwaukie" }],
  ["pdx_crystal_springs", { dir: "south", to: "lw_se_17th", kind: "road", ...walk(0.75), desc: "through Eastmoreland and Sellwood to SE 17th in Milwaukie" }],
];

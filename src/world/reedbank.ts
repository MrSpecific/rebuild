/** A fictional river-working district. Distances are authored gameplay values. */
import type { AreaDef, Exit, Scenery, Zone } from "../engine/types";
import type { PlaceSeed } from "./atlas";

export const REEDBANK_ZONE: Zone = {
  id: "reedbank", name: "Reedbank Reach", region: "heartland", hub: "rb_quay",
  desc: "A working quay on the Columbia below McNary Dam, linked by raised paths to Umatilla and the marsh, with net workshops, a communal kitchen, reed beds, and an old pumping station.",
  environment: { terrain: "wetlands", biome: "wetland", waterCover: 0.35, treeCover: 0.2, buildingDensity: 0.1, elevationM: 90 },
};
export const REEDBANK_PLACES: PlaceSeed[] = [
  { id: "rb_commons", name: "Reedbank Quay", kind: "dock" },
  { id: "rb_works", name: "Reedbank Working Yard", kind: "industrial" },
  { id: "rb_wetlands", name: "Reedbank Wetland Walk", kind: "wetland" },
];
const indoors = { treeCover: 0, waterCover: 0, building: { kind: "industrial" as const, material: "wood" as const, condition: "damaged" as const, floors: 1 } };
const room = (id: string, name: string, desc: string, outdoor: boolean, rest: Omit<AreaDef, "id" | "name" | "desc" | "outdoor" | "zone" | "region">): AreaDef => ({ id, name, desc, outdoor, zone: "reedbank", region: "riverside", ...rest });
const cache = (key: string, desc: string, give: { template: string; qty?: number }[], text: string): Scenery => ({
  name: `the ${key}`, keywords: [key], desc,
  states: [{ when: `${key}=empty`, desc: "The shared supplies have been recovered. Only empty packing remains." }],
  actions: [{ verbs: ["search", "open"], label: `Search the ${key}`, when: `!${key}=empty`, once: "area", light: true, set: { [key]: "empty" }, give, text }],
});

export const REEDBANK_AREAS: AreaDef[] = [
  room("rb_causeway", "Reedbank Causeway", "A raised gravel path crosses the low ground below McNary Dam, with water on both sides of it. Flood wrack marks how high it has come, and it's higher than your knee. A route sign stands above the flood line. Umatilla's fish market lies west.", true, {
    pos: { x: -2, y: 0 }, tags: ["water", "wild"], environment: { elevationM: 22, waterCover: 0.2 },
    exits: [{ dir: "west", to: "fish_market", kind: "overland", overland: { hours: 0.25 }, distanceKm: 1 }, { dir: "east", to: "rb_quay", kind: "road" }, { dir: "north", to: "rb_fishbank", kind: "trail" }, { dir: "south", to: "rb_reedbeds", kind: "trail" }],
    scenery: [{ name: "the route sign", keywords: ["sign", "route sign", "flood line"], desc: "Arrows and journey times cut into a high wooden post.", read: "UMATILLA fish market west: a quarter of an hour. REEDBANK QUAY east: supplies, meals and beds. STILT VILLAGE: follow the southern boardwalk to the levee, then southwest. The raised paths require no boat or toll." }],
    finds: { easy: ["firewood", "rag"], medium: ["cork_float", "paracord"], hard: ["marlinspike"] },
  }),
  room("rb_quay", "Reedbank Quay", "The timber quay stands high over a slow river, on piles wrapped in old tyres. A broad awning shelters the stores, and a work notice hangs beside it. Rope is coiled everywhere, and all of it is coiled the same way.", true, {
    place: "rb_commons", pos: { x: 0, y: 0 }, safe: true, tags: ["hub", "water", "lit", "shelter"], environment: { terrain: "urban", waterCover: 0.3, buildingDensity: 0.35 },
    exits: [{ dir: "west", to: "rb_causeway", kind: "road" }, { dir: "east", to: "rb_netshop", kind: "door" }, { dir: "in", to: "rb_cookhouse", kind: "door" }],
    scenery: [{ name: "the work notice", keywords: ["notice", "work notice", "awning", "supplies"], desc: "A charcoal note lists the quay's jobs and services.", read: "Cookhouse: fire, meals, beds upstairs. Net workshop: clothing repair and padding. Pump house: equipment repairs and battery charging. Boatyard hoist: two fastener packets and one wire coil needed. Marked reed bed: cut spare reeds with a blade. Craft recipes include a creel and handline." }],
  }),
  room("rb_cookhouse", "Quay Cookhouse", "A wide pot stands beside the brick range, big enough to bathe in, and the room smells of fish and bay. Covered bowls warm on a shelf. A recipe card is pinned where the light reaches it.", false, {
    place: "rb_commons", pos: { x: 0, y: 1 }, safe: true, tags: ["lit", "fire", "shelter"], environment: indoors,
    exits: [{ dir: "out", to: "rb_quay", kind: "door" }, { dir: "up", to: "rb_bunkroom", kind: "climb" }],
    scenery: [{ name: "the recipe card", keywords: ["recipe card", "card", "range", "pot", "bowls", "shelf"], desc: "Seven local meals, written around an old stain.", read: "Cook recipes: reed-smoked fish, river chowder, smoked fish pot, barley fish stew, watercress soup, quay pea soup, fish barley cakes. Bring ingredients to services cook for paid preparation, or use the fire yourself. Dry peas and barley are portioned cooking supplies." }],
  }),
  room("rb_bunkroom", "Dry Quay Bunkroom", "Plain bunks stand in rows with reed mats beneath them to keep the bedding clear of the floor. The repaired roof doesn't let in a drop. A guest hamper holds donated dry clothing, folded by size.", false, {
    place: "rb_commons", pos: { x: 0, y: 2 }, safe: true, tags: ["lit", "shelter"], environment: { ...indoors, building: { kind: "residential", material: "wood", condition: "intact", floors: 2 } },
    exits: [{ dir: "down", to: "rb_cookhouse", kind: "climb" }],
    scenery: [cache("guest hamper", "Dry donations for travelers who need them.", [{ template: "wool_watchcap" }, { template: "reed_sleeping_mat" }], "You recover a wool watchcap and a dry reed sleeping mat."),
      { name: "the bunks", keywords: ["bunks", "beds", "bedding", "mats"], desc: "A sheltered place to rest or sleep. The shared bedding stays here; the guest hamper contains the spare supplies." }],
  }),
  room("rb_netshop", "Net Workshop", "Loops of drying cord hang so thick from the ceiling that you have to push through them. Folded smocks lie beside a long sewing table. Cork floats are strung along the wall like onions.", false, {
    place: "rb_works", pos: { x: 2, y: 0 }, safe: true, tags: ["lit", "shelter", "loot:supplies"], environment: indoors,
    exits: [{ dir: "west", to: "rb_quay", kind: "door" }, { dir: "north", to: "rb_boatyard", kind: "door" }, { dir: "east", to: "rb_sluice", kind: "door" }, { dir: "south", to: "rb_boardwalk", kind: "door" }],
    scenery: [{ name: "the sewing table", keywords: ["table", "sewing table", "cord", "smocks", "nets"], desc: "The mender's stock is for sale. List mender shows the supplies; services mender lists clothing repairs and reinforcement." }],
    finds: { easy: ["rag", "sewing_thread"], medium: ["fabric_patch", "cork_float"], hard: ["net_mending_roll"] },
  }),
  room("rb_fishbank", "Sheltered Fishing Bank", "A low branch hangs over still shallows, worn smooth where people sit. Fish break the surface beneath it, and small bird prints mark the mud. It's the quietest corner of Reedbank.", true, {
    place: "rb_wetlands", pos: { x: -2, y: -2 }, tags: ["water", "wild"], environment: { treeCover: 0.55, waterCover: 0.6, elevationM: 15 },
    exits: [{ dir: "south", to: "rb_causeway", kind: "trail" }, { dir: "east", to: "rb_boatyard", kind: "trail" }],
    scenery: [{ name: "the fishing shallows", keywords: ["shallows", "branch", "fish", "bank"], desc: "A good place to use 'fish'. A carried fishing tool improves your chances. The water itself still needs treatment before drinking." }],
    finds: { easy: ["murky_water", "firewood"], medium: ["fish", "cork_float"], hard: ["bank_handline"], resources: { water: ["murky_water"], wood: ["firewood"] } },
  }),
  room("rb_boatyard", "Old Repair Slip", "Empty boat cradles point toward the river, waiting for hulls that went downstream and stayed there. A hand hoist holds a stores sling above the slip, its linkage missing a few fittings. The ground is speckled with old paint in every color.", true, {
    place: "rb_works", pos: { x: 2, y: -2 }, tags: ["water", "loot:tools"], environment: { terrain: "industrial", treeCover: 0.05, buildingDensity: 0.15, waterCover: 0.3 },
    exits: [{ dir: "west", to: "rb_fishbank", kind: "trail" }, { dir: "east", to: "rb_pump_house", kind: "door" }, { dir: "south", to: "rb_netshop", kind: "door" }],
    scenery: [{ name: "the hand hoist", keywords: ["hoist", "hand hoist", "linkage", "sling", "cradles"], desc: "Two packets of fasteners and a coil of wire would repair the linkage. Then the stores sling could be lowered.",
      states: [{ when: "rb_sling=taken", desc: "The repaired hoist carries an empty sling." }, { when: "rb_hoist=fixed", desc: "The linkage is repaired. The stores sling is ready to lower." }],
      actions: [
        { verbs: ["repair", "fix"], label: "Repair the hoist linkage", when: "!rb_hoist=fixed", materials: [{ template: "fasteners", qty: 2 }, { template: "wire", qty: 1 }], energy: 4, light: true, set: { rb_hoist: "fixed" }, text: "You secure the hoist linkage. The handle turns without slipping." },
        { verbs: ["lower", "turn", "pull"], label: "Lower the stores sling", when: "rb_hoist=fixed,!rb_sling=taken", notYet: "Repair the hoist linkage first.", once: "area", light: true, set: { rb_sling: "taken" }, give: [{ template: "bank_handline" }, { template: "cork_float", qty: 2 }, { template: "lamp_oil" }], text: "The sling settles onto the slip. You recover a handline, spare floats, and lamp oil." },
      ] }],
    finds: { easy: ["scrap", "fasteners"], medium: ["wire", "rubber_sheet"], hard: ["marlinspike", "river_lantern"] },
  }),
  room("rb_pump_house", "Reedbank Pump House", "An old hand pump and a battery bench share the room, and neither looks sure of the other. A stiff hatch leads down beneath the station. Replacement seals would put the public water tap back into service.", false, {
    place: "rb_works", pos: { x: 4, y: -2 }, safe: true, tags: ["lit", "shelter", "loot:tools"], environment: { ...indoors, building: { kind: "industrial", material: "masonry", condition: "damaged", floors: 1 } },
    exits: [{ dir: "west", to: "rb_boatyard", kind: "door" }, { dir: "south", to: "rb_sluice", kind: "door" }, { dir: "down", to: "rb_pump_cellar", kind: "door", opensWhen: "rb_hatch=open", closedMsg: "The hatch is stuck. Inspect hatch; a prying tool can free it. The cellar needs a light." }],
    scenery: [
      { name: "the hand pump", waterSource: { when: "rb_pump=fixed", quality: "clean" }, keywords: ["hand pump", "pump", "tap", "seals"], desc: "A rubber sheet and a coil of wire would replace the worn seal and its binding. The tap draws from a treated cistern.",
        states: [{ when: "rb_pump=fixed", desc: "The repaired pump draws treated water from the cistern.", note: "The public water tap is working." }],
        actions: [
          { verbs: ["repair", "fix"], label: "Replace the pump seal", when: "!rb_pump=fixed", materials: [{ template: "rubber_sheet", qty: 1 }, { template: "wire", qty: 1 }], energy: 3, light: true, set: { rb_pump: "fixed" }, text: "You replace the seal and tighten its binding. Treated water flows from the tap." },
          { verbs: ["drink", "sip"], label: "Drink from the public tap", when: "rb_pump=fixed", notYet: "Repair the pump seal before using the tap.", thirst: 30, text: "You drink cool, treated water from the repaired tap." },
        ] },
      { name: "the service hatch", keywords: ["hatch", "service hatch"], entrance: "down", desc: "A stiff metal lid over a sound ladder. A prying tool can lift it.", states: [{ when: "rb_hatch=open", desc: "The hatch is open; the cellar ladder is clear." }],
        actions: [{ verbs: ["pry", "open"], label: "Lift the service hatch", when: "!rb_hatch=open", needs: { item: "pry" }, energy: 3, light: true, set: { rb_hatch: "open" }, text: "You lever the service hatch open. A ladder descends into the dark cellar." }] },
      { name: "the battery bench", keywords: ["battery bench", "bench", "battery"], desc: "The keeper's charging supplies are for paid service. Services keeper lists repairs and battery charging." },
    ],
  }),
  room("rb_pump_cellar", "Pump Service Cellar", "Dry shelves stand above the old damp line, and a maintenance chest rests on the highest of them. Below the line the plaster is soft enough to mark with a thumb. Now and then the pipes knock.", false, {
    place: "rb_works", pos: { x: 4, y: -1 }, dark: true, tags: ["shelter", "loot:tools"], environment: { ...indoors, terrain: "underground", elevationM: 12, building: { kind: "industrial", material: "concrete", condition: "damaged", floors: 1 } },
    exits: [{ dir: "up", to: "rb_pump_house", kind: "climb" }],
    scenery: [cache("maintenance chest", "A dry chest containing forgotten night-work supplies.", [{ template: "river_lantern" }, { template: "net_mending_roll" }, { template: "lamp_oil" }], "You recover a caged river lantern, a net-mending roll, and lamp oil.")],
    finds: { easy: ["scrap", "rag"], medium: ["wire", "rubber_sheet"], hard: ["repair_kit"] },
  }),
  room("rb_sluice", "Sluice Walk", "Water moves beneath a broad concrete crossing, smooth on one side and torn white on the other. A carved water marker records old flood heights. The top one is above your head, and has a date but no comment.", true, {
    place: "rb_wetlands", pos: { x: 4, y: 0 }, tags: ["water"], environment: { treeCover: 0.05, waterCover: 0.6, elevationM: 21 },
    exits: [{ dir: "north", to: "rb_pump_house", kind: "door" }, { dir: "west", to: "rb_netshop", kind: "door" }, { dir: "south", to: "rb_levee", kind: "trail" }],
    scenery: [{ name: "the water marker", keywords: ["marker", "water marker", "crossing", "flood heights"], desc: "Several years of flood lines cut into concrete.", read: "Raised routes: quay to the west, levee to the south. The old low channels are not paths. Treat river water before drinking." }],
    finds: { easy: ["murky_water", "scrap"], medium: ["fish", "cork_float"], hard: ["fish_hook"] },
  }),
  room("rb_reedbeds", "Managed Reed Beds", "Narrow dry paths divide a tended reed stand into squares, cut one year in three. A marked cutting bed holds spare craft material. Beyond it, fresh tracks cross the mud.", true, {
    place: "rb_wetlands", pos: { x: -2, y: 3 }, tags: ["water", "wild"], environment: { treeCover: 0.1, waterCover: 0.55, elevationM: 14 },
    exits: [{ dir: "north", to: "rb_causeway", kind: "trail" }, { dir: "east", to: "rb_boardwalk", kind: "trail" }],
    scenery: [{ name: "the marked cutting bed", keywords: ["cutting bed", "marked bed", "reeds", "craft material"], desc: "Four bundles of spare reeds remain in the marked bed. Cut them cleanly with a blade.", states: [{ when: "rb_reeds=cut", desc: "The marked bed has already been cut. Leave the remaining stand to grow." }],
      actions: [{ verbs: ["cut", "harvest"], label: "Cut the spare reeds", when: "!rb_reeds=cut", once: "area", needs: { item: "blade" }, energy: 3, light: true, set: { rb_reeds: "cut" }, give: [{ template: "reed_bundle", qty: 4 }], text: "You gather four bundles of cut reeds for weaving or cooking." }] }],
    finds: { easy: ["reed_bundle", "firewood"], medium: ["watercress", "feather"], hard: ["silvermoss"], resources: { plants: ["watercress", "reed_bundle"], wood: ["firewood"], water: ["murky_water"] } },
  }),
  room("rb_boardwalk", "Southern Boardwalk", "The boards are a mix of old decking and new, and they knock underfoot in different notes. The marsh lies in shallow pools on either side, green with the cooperative's watercress beds. A lidded harvest basket sits beside them.", true, {
    place: "rb_wetlands", pos: { x: 2, y: 3 }, tags: ["water", "wild"], environment: { treeCover: 0.25, waterCover: 0.5, elevationM: 17 },
    exits: [{ dir: "west", to: "rb_reedbeds", kind: "trail" }, { dir: "north", to: "rb_netshop", kind: "door" }, { dir: "east", to: "rb_levee", kind: "trail" }],
    scenery: [cache("harvest basket", "Spare fresh greens from the tended beds, already gathered for visitors.", [{ template: "watercress", qty: 3 }], "You recover three portions of watercress from the shared harvest basket."),
      { name: "the tended beds", keywords: ["beds", "watercress beds", "pools"], desc: "The cooperative gathers its extra greens into the harvest basket. The boardwalk keeps feet clear of the growing plants." }],
    finds: { easy: ["reed_bundle", "murky_water"], medium: ["watercress", "fish"], hard: ["fishing_creel"] },
  }),
  room("rb_levee", "Reedbank Levee", "The river stands higher on one side of this bank than the meadows do on the other, which is worth not thinking about. Steps climb to a small viewing platform. A firm embankment trail leads southwest toward the stilt village in the Umatilla bottoms.", true, {
    place: "rb_wetlands", pos: { x: 4, y: 3 }, tags: ["water", "wild"], environment: { terrain: "plains", treeCover: 0.05, waterCover: 0.35, elevationM: 25 },
    exits: [{ dir: "north", to: "rb_sluice", kind: "trail" }, { dir: "west", to: "rb_boardwalk", kind: "trail" }, { dir: "up", to: "rb_watch", kind: "climb" }, { dir: "southwest", to: "stilt_village", kind: "overland", overland: { hours: 0.5 }, distanceKm: 2 }],
    scenery: [{ name: "the embankment trail", keywords: ["trail", "embankment", "steps"], desc: "The route stays on raised ground. The stilt village is half an hour southwest; no boat is required." }],
    finds: { easy: ["firewood", "rag"], medium: ["cork_float", "paracord"], hard: ["wool_watchcap"] },
  }),
  room("rb_watch", "Levee Viewing Platform", "The river bends around a low green island that nobody has a way to reach. Raised paths, wetland pools, and the quay's rooflines are visible from here. A bench carries a short carved route note.", true, {
    place: "rb_wetlands", pos: { x: 4, y: 4 }, tags: ["wild"], environment: { treeCover: 0, waterCover: 0, elevationM: 32 },
    exits: [{ dir: "down", to: "rb_levee", kind: "climb" }],
    scenery: [{ name: "the carved bench", keywords: ["bench", "route note", "note", "steps"], desc: "Someone has cut the return routes where resting travelers can read them.", read: "UMATILLA: causeway west of the quay. MARSH: southwest from the levee. Kitchen and beds at the quay. Both roads home stay above the low channels." }],
    views: { west: "The quay and causeway link the working buildings to Umatilla.", east: "McNary Dam closes off the river upstream, a long grey wall with its spillway gates rusted shut.", north: "The old pumping station stands above the sluice crossing." },
  }),
];

const ENTRANCES: Record<string, { exit: Exit; text: string }> = {
  fish_market: { exit: { dir: "east", to: "rb_causeway", kind: "overland", overland: { hours: 0.25 }, distanceKm: 1, desc: "the raised causeway to Reedbank Reach" }, text: "A raised causeway runs east toward McNary Dam and Reedbank Reach, a quarter of an hour away." },
  stilt_village: { exit: { dir: "northeast", to: "rb_levee", kind: "overland", overland: { hours: 0.5 }, distanceKm: 2, desc: "the embankment trail to Reedbank Reach" }, text: "An embankment trail leads northeast to Reedbank Reach on the Columbia, half an hour away." },
};
export function withReedbankEntrance(area: AreaDef): AreaDef {
  const link = ENTRANCES[area.id];
  return link ? { ...area, exits: [...area.exits, link.exit], desc: `${area.desc} ${link.text}` } : area;
}

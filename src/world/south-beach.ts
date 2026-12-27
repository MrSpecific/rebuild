// Real coastal geography; fictional post-Collapse residents and work.
// Approximate map anchors and geographic references: docs/SOUTH-BEACH.md.
import type { AreaDef } from "../engine/types";
import type { PlaceSeed } from "./atlas";
import { joinWay, type NorthWay } from "./north/ways";
import { FOREST_ENV, SHORE, TOWN, road, roomsFor, sc, type Room } from "./outward/kit";

const room = roomsFor("olympic", "hand:south-beach");
const coast = { terrain: "plains" as const, treeCover: 0.15, buildingDensity: 0.03, waterCover: 0.4, elevationM: 7 };
const place = (lat: number, lon: number, a: Room) => ({ ...room("wa_grays_harbor", lat, lon, a), place: a.id });

export const SOUTH_BEACH_AREAS: AreaDef[] = [
  place(46.889, -124.122, {
    id: "wa_westport_light", name: "Westport Light State Park", outdoor: true, surface: "pavement",
    desc: "A concrete walking path follows the dunes at Westport Light. Sand has gathered in its expansion joints; beyond the beach grass, the ocean fills the western horizon. The Grays Harbor Lighthouse stands inland from the beach. A stone bench has room for a pack and a person willing to put it down.",
    environment: coast, tags: ["water"], finds: SHORE,
    scenery: [
      sc("the stone bench", ["bench", "stone bench"], "The bench faces the dunes. It is a place to sit without being in anybody's doorway.", {
        actions: [{ verbs: ["study", "read"], label: "Read the dune trail panel", once: "player", xp: 2,
          text: "The panel separates the walking path from the dune vegetation. You trace the access back toward Westport before putting your pack on.", repeatText: "You remember where the path returns to town." }],
      }),
      sc("the dune trail panel", ["panel", "dunes", "path", "sand", "grass", "lighthouse"], "The paved route stays clear of the dune grass. The lighthouse is an inland landmark, not a working promise of safe passage.",
        { read: "Westport harbour by the town streets. Twin Harbors State Park by the roads south. No through route across the harbour mouth." }),
    ],
  }),
  place(46.857, -124.107, {
    id: "wa_twin_harbors", name: "Twin Harbors State Park", outdoor: true, surface: "sand",
    desc: "Shore pines crowd the camping loops at Twin Harbors. A signed path threads the dunes toward the Pacific, while the highway runs behind the campground. A closed wooden box rests beneath the picnic shelter; a strip of red cloth marks its first-aid latch.",
    environment: { ...coast, treeCover: 0.55 }, tags: ["shelter", "water"], finds: SHORE,
    scenery: [
      sc("the first-aid box", ["box", "first aid box", "latch", "cloth"], "A small shared reserve for travellers. The lid fits tightly enough to keep the contents dry.", {
        states: [{ when: "twin_aid=taken", desc: "The first-aid box is empty. Its lid still closes properly." }],
        actions: [{ verbs: ["open", "search"], label: "Check the first-aid box", once: "area", set: { twin_aid: "taken" },
          give: [{ template: "bandage", qty: 2 }, { template: "rag" }], text: "Two wrapped bandages and a clean cloth remain in the shared box.", repeatText: "The shared box has already been emptied." }],
      }),
      sc("the dune path", ["path", "pines", "dunes", "shelter", "highway", "sign"], "The local path reaches the beach and returns to the campground. Regional travel uses the roads, not a walk along an unknown tide line.",
        { read: "Westport Light north by the town roads. Grayland Beach State Park south by Highway 105 and Cranberry Beach Road. For Aberdeen, return through Westport harbour." }),
    ],
  }),
  place(46.794, -124.096, {
    id: "wa_grayland_beach", name: "Grayland Beach State Park", outdoor: true, safe: true, surface: "sand",
    desc: "Campground loops lie behind grassy dunes at Grayland Beach. A cooking hearth and a folding repair bench share a cleared stopping place. The kettle has a lid, the needles have a tin, and a chalkboard divides the available work into meals and mending. Marked beach paths lead out through the dunes.",
    environment: coast, tags: ["fire", "shelter", "water"], finds: TOWN,
    scenery: [
      sc("the camp workboard", ["board", "workboard", "chalkboard", "hearth", "bench", "kettle", "tin", "needles"], "MEALS: MINA. MENDING: CAL. Underneath: please empty the pockets first.",
        { read: "Mina Solis can cook from your ingredients. Cal Danner repairs equipment and pads clothing. Ask either about work. Tokeland Marina is farther south by the roads; Twin Harbors is north." }),
      sc("the drying rack", ["rack", "drying rack", "line"], "The rack beside the hearth leans where its lashing has come loose. It holds empty hooks, not a free supply of food.", {
        states: [{ when: "grayland_rack=lashed", desc: "The drying rack stands square, with a fresh lashing holding its crosspiece." }],
        actions: [{ verbs: ["repair", "fix"], label: "Lash the drying rack", when: "!grayland_rack=lashed", needs: { item: "rope", consume: true }, set: { grayland_rack: "lashed" }, xp: 3,
          text: "You square the crosspiece and bind it with rope. The rack no longer rocks under a gentle pull." }],
      }),
    ],
  }),
  place(46.707, -123.967, {
    id: "wa_tokeland_marina", name: "Tokeland Marina", outdoor: true, surface: "boards",
    desc: "The marina at Tokeland faces the northern end of Willapa Bay. A public fishing pier extends beyond the working moorings. A tally shelf holds pencil stubs, tied bundles of line and a landing notebook; empty spaces in the notebook are left empty instead of filled with guesses.",
    environment: { ...coast, buildingDensity: 0.15 }, tags: ["water", "loot:tools"], finds: SHORE,
    scenery: [
      sc("the landing notebook", ["notebook", "book", "shelf", "pencils", "line"], "Blank columns are headed ARRIVED, DEPARTED, and NOT SEEN. No completed entries have survived on this page.", {
        read: "No mark means no observation. A destination written by a departing crew is an intention, not proof of arrival. Ellis Venn keeps the shelf in order.",
        actions: [{ verbs: ["study"], label: "Study the landing log's conventions", once: "player", xp: 3,
          text: "You learn to distinguish a stated destination from a witnessed arrival. A crossed-out heading shows where someone made the same distinction before you.", repeatText: "You already know the difference between an intention and an arrival." }],
      }),
      sc("the fishing pier", ["pier", "moorings", "bay", "water", "dock"], "The pier looks across the bay. The route to Bay Center goes around by South Bend and Bruceport; there is no scheduled crossing here.",
        { read: "Grayland Beach by Tokeland Road and Highway 105. Raymond and South Bend around the bay on Highway 105. Bay Center lies on the other side of the bay, reached by the roads." }),
    ],
  }),
  place(46.684, -123.891, {
    id: "wa_bruceport_park", name: "Bruceport County Park", outdoor: true, surface: "dirt",
    desc: "Trees shelter Bruceport's camping ground above Willapa Bay. A path descends toward the shore, separate from the road access to Highway 101. The picnic shelter holds a narrow shelf with one loose bracket and a folded packing cloth caught behind it.",
    environment: { ...FOREST_ENV, terrain: "hills", waterCover: 0.2, elevationM: 30 }, tags: ["shelter", "water"], finds: SHORE,
    scenery: [
      sc("the packing shelf", ["shelf", "bracket", "cloth", "shelter"], "One bracket needs fasteners and a hammer. The cloth behind it is pinned against the wood.", {
        states: [{ when: "bruceport_shelf=fixed", desc: "The shelf sits level on its repaired bracket. The trapped cloth has been removed." }],
        actions: [{ verbs: ["repair", "fix"], label: "Repair the packing shelf", when: "!bruceport_shelf=fixed", needs: { item: "hammer" }, materials: [{ template: "fasteners", qty: 1 }], set: { bruceport_shelf: "fixed" },
          give: [{ template: "rag", qty: 2 }], xp: 3, text: "You secure the bracket and free two usable pieces of packing cloth from behind the shelf." }],
      }),
      sc("the bay path", ["path", "bay", "trees", "road", "shore"], "The path returns to this campground. The regional journey goes back to the highway; it does not cross the bay's mudflats.",
        { read: "Raymond and South Bend via Highway 101. Bay Center via Highway 101 and Bay Center Road." }),
    ],
  }),
  place(46.66629, -123.81071, {
    id: "wa_robert_bush_park", name: "Robert Bush Memorial Park", outdoor: true, surface: "boards",
    desc: "South Bend's waterfront boardwalk runs beside Robert Bush Memorial Park. Marine emblems and planters line the walk; the memorial faces a town built along the Willapa River. A route board at the street end distinguishes the road round the north bay from Highway 101 toward Bruceport.",
    environment: { ...coast, buildingDensity: 0.3 }, tags: ["water"], finds: { easy: ["paper"], medium: ["rag"], hard: ["charcoal_pencil"] },
    scenery: [
      sc("the memorial", ["memorial", "planters", "emblems", "boardwalk", "river"], "The memorial records Pacific County's war dead. The adjoining Ray Spurrell Boardwalk looks over the river; the planting boxes keep the walking space apart from the street."),
      sc("the route board", ["board", "route board", "street", "routes"], "A hand-drawn road diagram is fixed over an old notice.",
        { read: "Town streets to Raymond and South Bend. Highway 105 around the north bay to Tokeland Marina. Highway 101 to Bruceport County Park, then Bay Center Road for Bay Center Marina. Neither road is a crossing of the bay." }),
    ],
  }),
  place(46.631, -123.956, {
    id: "wa_bay_center", name: "Bay Center Marina", outdoor: true, surface: "boards",
    desc: "Working docks meet the Palix River near its mouth on Willapa Bay. Oyster baskets sit in stacks with their damaged handles turned outward. A sorting table has room for a pair of gloves and a bundle of replacement ties. The road back to Highway 101 leaves between the settlement's buildings.",
    environment: { ...coast, terrain: "wetlands", buildingDensity: 0.15 }, tags: ["water"], finds: SHORE,
    scenery: [
      sc("the basket stacks", ["baskets", "handles", "table", "gloves", "ties"], "Empty work baskets, sorted so a broken handle cannot be mistaken for a sound one. The tool bundle bears Ruth Belden's name. These are somebody's work supplies."),
      sc("the road sign", ["sign", "road", "palix", "river", "docks", "bay"], "A board points back toward Bay Center Road, with the longer routes written underneath.",
        { read: "Bruceport County Park and South Bend north via Highway 101. Long Beach around the south end of Willapa Bay, using Highway 101 and the peninsula roads. Tokeland is not a walking shortcut across the water." }),
    ],
  }),
];
export const SOUTH_BEACH_PLACES: PlaceSeed[] = SOUTH_BEACH_AREAS.map(a => ({ id: a.id, name: a.name, kind: a.id.includes("marina") || a.id === "wa_bay_center" ? "dock" : "park" }));
export const SOUTH_BEACH_WAYS: NorthWay[] = [
  road("wa_westport_harbor", "wa_westport_light", "through Westport to the dune trail access", "by the town streets to Westport harbour", { hours: 0.75 }),
  road("wa_westport_light", "wa_twin_harbors", "back to Montesano Street and south to Twin Harbors", "north on the town roads to Westport Light", { hours: 1 }),
  road("wa_twin_harbors", "wa_grayland_beach", "south on Highway 105, then Cranberry Beach Road", "back to Highway 105 and north to Twin Harbors", { hours: 2 }),
  road("wa_grayland_beach", "wa_tokeland_marina", "by Highway 105 and Tokeland Road to the marina", "back by Tokeland Road and Highway 105 to Grayland Beach", { hours: 4.5 }),
  road("wa_tokeland_marina", "wa_robert_bush_park", "around the bay on Highway 105 to South Bend's Robert Bush Memorial Park", "around the bay on Highway 105, then down Tokeland Road", { hours: 8 }),
  road("wa_raymond", "wa_robert_bush_park", "along South Bend's town streets to Robert Bush Memorial Park", "back along the town streets into Raymond and South Bend", { hours: 0.25 }),
  road("wa_robert_bush_park", "wa_bruceport_park", "on Highway 101 to Bruceport's campground access", "back on Highway 101 to South Bend's waterfront park", { hours: 2 }),
  road("wa_bruceport_park", "wa_bay_center", "back to Highway 101, then Bay Center Road to the docks", "back by Bay Center Road and Highway 101 to Bruceport", { hours: 4 }),
  road("wa_bay_center", "wa_long_beach", "around the south end of Willapa Bay by Highway 101 and the peninsula roads", "around the south end of Willapa Bay, then along Bay Center Road", { hours: 12 }),
];
export function withSouthBeachWays(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  return SOUTH_BEACH_WAYS.filter(w => !joinWay(get, set, w)).map(w => `${w.a} <-> ${w.b}`);
}

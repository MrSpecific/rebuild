// Real landmarks in four sparsely populated map regions. Approximate authored coordinates;
// routes compress intervening public roads and paths. Post-Collapse uses are fictional.
// Sources, route choices and gameplay notes: docs/REGIONAL-PLACES.md.
import type { AreaDef } from "../engine/types";
import type { PlaceKind, PlaceSeed } from "./atlas";
import { joinWay, type NorthWay } from "./north/ways";
import { FARM, FOREST_ENV, MOUNTAIN, SHORE, TOWN, TOWN_ENV, road, roomsFor, sc, trail, type Room } from "./outward/kit";

const places: PlaceSeed[] = [];
function place(zone: string, kind: PlaceKind, lat: number, lon: number, a: Room, deadEnd = false): AreaDef {
  places.push({ id: a.id, name: a.name, kind, ...(deadEnd ? { deadEnd } : {}) });
  return { ...roomsFor(zone === "or_yamhill" ? "valley" : "puget", "hand:regional-places")(zone, lat, lon, a), place: a.id };
}
const C = "wa_cascades", D = "wa_kittitas", Y = "or_yamhill", V = "bc_victoria";
const bank = { terrain: "wetlands" as const, treeCover: 0.5, waterCover: 0.4, buildingDensity: 0.02 };
const dry = { terrain: "plains" as const, treeCover: 0.15, waterCover: 0.03, buildingDensity: 0.05 };

export const REGIONAL_AREAS: AreaDef[] = [
  // Snoqualmie and Stevens: stops along both passes, instead of another distant endpoint.
  place(C, "trail", 47.391, -121.399, {
    id: "wa_hyak", name: "Hyak Trailhead", outdoor: true, safe: true,
    desc: "The old railway grade leaves Hyak beside a broad gravel staging area. Bent ski poles hold up a drying line beneath a patched canopy. A mechanic has claimed the dry end; at the other end, a covered drinking tank drips steadily from a split fitting.",
    tags: ["shelter", "loot:tools"], environment: { ...FOREST_ENV, elevationM: 790 }, finds: TOWN,
    spawns: [{ template: "salvage_mechanic", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the drinking tank", ["tank", "fitting", "tap", "water"], "Boiled water carried from camp fills this covered tank. The outlet needs a wrap of tape before it will hold water for travellers.", {
        waterSource: { when: "hyak_tank=sealed", quality: "clean" },
        states: [{ when: "hyak_tank=sealed", desc: "The outlet holds. A cup hangs beside the covered supply of drinking water." }],
        actions: [
          { verbs: ["repair", "fix"], label: "Seal the drinking tank outlet", when: "!hyak_tank=sealed", needs: { item: "duct_tape", consume: true }, set: { hyak_tank: "sealed" }, text: "You wrap the split fitting until it holds pressure. The camp's drinking water is usable again.", xp: 2 },
          { verbs: ["drink"], label: "Drink from the repaired tank", when: "hyak_tank=sealed", thirst: 35, text: "You fill the cup and drink the cool, clean water." },
        ],
      }),
      sc("the route board", ["board", "route board", "railway", "grade", "canopy", "ski poles"], "A route board is tied to the canopy.", { read: "Snoqualmie Pass uphill. Palouse to Cascades trail east beside Keechelus Lake, then Lake Easton State Park. The tunnel is not a shortcut through this camp." }),
    ],
  }),
  place(C, "shore", 47.356, -121.354, {
    id: "wa_keechelus_shore", name: "Keechelus Lake: Railway Shore", outdoor: true,
    desc: "The railway path runs above the west shore of Keechelus Lake. Water-worn stumps show where the reservoir has drawn back. A sheltered notch beside the path holds a small bundle wrapped in waxed cloth; the freeway is a pale scratch across the water.",
    tags: ["wild", "water"], environment: { ...bank, elevationM: 760 }, finds: SHORE,
    scenery: [
      sc("the wrapped bundle", ["bundle", "cloth", "notch"], "A trail cache tucked above the high-water mark, with a faded first-aid cross on the wrapping.", { actions: [{ verbs: ["open", "search"], label: "Check the trail cache", once: "area", give: [{ template: "bandage", qty: 2 }, { template: "matches" }], text: "Two dry bandages and a packet of matches survived beneath the waxed cloth.", repeatText: "Only the empty wrapping remains." }] }),
      sc("the reservoir", ["lake", "water", "stumps", "shore", "freeway"], "Dark water lies beyond a broad strip of exposed ground. The railway path stays above it; crossing the lakebed would save no time."),
    ],
  }),
  place(C, "park", 47.242, -121.195, {
    id: "wa_lake_easton", name: "Lake Easton State Park", outdoor: true, safe: true,
    desc: "Forest closes around the campground at Lake Easton. The picnic shelter has become a stopping place for packs, wet boots and a cooking fire kept clear of the roof. A cook stirs a pot while the lake catches brief strips of sunlight between the trees.",
    tags: ["shelter", "fire", "water"], environment: { ...bank, elevationM: 670 }, finds: SHORE,
    spawns: [{ template: "camp_cook", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the picnic shelter", ["shelter", "roof", "boots", "packs", "pot", "fire"], "Dry benches at one end, a properly cleared cooking hearth at the other. The long trail has somewhere to pause."),
      sc("the trail sign", ["sign", "trail sign", "campground", "lake"], "Old railway symbols survive beneath fresh route names.", { read: "Hyak via Keechelus Lake. South Cle Elum Rail Yard east along the Palouse to Cascades trail. Roslyn by the Easton roads." }),
    ],
  }),
  place(C, "landmark", 47.710, -121.196, {
    id: "wa_deception_falls", name: "Deception Falls", outdoor: true,
    desc: "A short forest loop leaves the highway for Deception Falls. Spray beads along the viewing rail and the rushing water drowns out nearly every other sound. A picnic table stands well back from the slippery stones, its surface polished by years of rain.",
    tags: ["wild", "water"], environment: { ...FOREST_ENV, waterCover: 0.15, elevationM: 560 }, finds: MOUNTAIN,
    scenery: [
      sc("the viewing rail", ["rail", "viewing rail", "falls", "water", "stones", "spray"], "The falls turn sharply through the rocks below. You can see them from the rail without stepping onto the wet stone."),
      sc("the picnic table", ["table", "picnic table", "loop", "path"], "A quiet place for a meal, if you like your quiet loud. The loop returns to the highway access; Wellington lies farther up the pass."),
    ],
  }),
  place(C, "trail", 47.748, -121.123, {
    id: "wa_wellington", name: "Wellington: Iron Goat Trail", outdoor: true,
    desc: "The abandoned railway grade reaches Wellington beneath a long concrete snow shed. Water ticks from the roof into fern beds. The interpretive panels remember the trains lost to the avalanche; a newer strip of paint keeps walkers on the open grade and away from the tunnel mouths.",
    tags: ["wild"], environment: { ...FOREST_ENV, elevationM: 950 }, finds: MOUNTAIN,
    scenery: [
      sc("the interpretive panels", ["panels", "panel", "history", "paint"], "Weathered panels tell the history of the railway and the Wellington disaster.", { read: "The 1910 avalanche destroyed two trains waiting at Wellington. Snow sheds later protected the line. This is a memorial route, not a salvage yard.", actions: [{ verbs: ["study"], label: "Study the railway history", once: "player", xp: 3, text: "You trace the old line on the panel and understand why the protective sheds were built after the disaster.", repeatText: "You remember the route and the reason for the snow sheds." }] }),
      sc("the snow shed", ["shed", "snow shed", "roof", "ferns", "tunnels", "tunnel"], "The roof shelters part of the old grade. Collapsed tunnel approaches are fenced off; the walk uses the trail and old highway access."),
    ],
  }),
  place(C, "station", 47.7092, -121.3617, {
    id: "wa_skykomish_depot", name: "Skykomish: Great Northern Depot", outdoor: true, safe: true,
    desc: "The depot's broad eaves shelter a luggage scale and a row of repaired walking sticks. A tailor has stretched a torn pack across one bench. Beyond the platform, the railway still divides the small town, but the noticeboard concerns travellers on foot.",
    tags: ["shelter", "loot:general"], environment: TOWN_ENV, finds: TOWN,
    spawns: [{ template: "itinerant_tailor", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the noticeboard", ["noticeboard", "board", "notices"], "Pack weights and destinations in several hands.", { read: "Leave room for food. Deception Falls is east along US 2; Wellington and Stevens Pass beyond. The old town is just outside. No train service promised." }),
      sc("the luggage scale", ["scale", "luggage scale", "sticks", "bench", "pack", "platform", "eaves"], "The scale has no power, but its heavy pan makes a handy place to empty a pack before repairing it."),
    ],
  }),

  // Kittitas and the Wenatchee valley: railway, farming and river stops.
  place(D, "station", 47.183, -120.953, {
    id: "wa_south_cle_elum", name: "South Cle Elum Rail Yard", outdoor: true,
    desc: "The Milwaukee Road depot stands beside the long, level trail. Concrete foundations mark vanished railway buildings. A covered sorting bench has replaced the baggage counter's daily work; a mechanic checks salvaged wheel bearings in a shallow tray.",
    tags: ["loot:tools"], environment: TOWN_ENV, finds: { easy: ["scrap", "rag"], medium: ["wire", "fasteners"], hard: ["repair_kit"] },
    spawns: [{ template: "salvage_mechanic", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the depot", ["depot", "foundations", "railway", "trail"], "The depot and former substation tell the story of the Milwaukee Road. The trail follows the old right-of-way toward Easton or Thorp."),
      sc("the sorting bench", ["bench", "tray", "bearings", "counter"], "Bearing races lie sorted by size, with the cracked ones kept apart. Repair work here has a better chance than improvising beside the road."),
    ],
  }),
  place(D, "industrial", 47.068, -120.673, {
    id: "wa_thorp_mill", name: "Thorp Grist Mill", outdoor: true,
    desc: "The old wooden mill rises above a narrow ditch in Thorp. Its working machinery is quiet, but the yard has become a place to weigh grain before taking it to Ellensburg. A handcart waits under the eaves beside a small public seed cabinet.",
    tags: ["loot:food"], environment: dry, finds: FARM,
    scenery: [
      sc("the mill ditch", ["ditch", "mill", "machinery", "yard", "handcart", "eaves"], "Mills Ditch once brought water from the Yakima to power the mill. The surviving timberwork deserves more care than a hurried attempt to start it."),
      sc("the seed cabinet", ["cabinet", "seed cabinet", "seeds", "grain"], "A few planting supplies left for the next traveller with somewhere to grow them.", { actions: [{ verbs: ["open", "search"], label: "Check the seed cabinet", once: "area", give: [{ template: "pdx_seed_packet" }, { template: "grain", qty: 2 }], text: "You take a sealed seed packet and two portions of grain, leaving the cabinet dry and shut.", repeatText: "The shared cabinet is empty." }] }),
    ],
  }),
  place(D, "shore", 46.855, -120.482, {
    id: "wa_umtanum", name: "Umtanum: Yakima River Canyon", outdoor: true,
    desc: "The Yakima bends beneath dry canyon slopes at Umtanum. A suspension footbridge reaches the opposite bank; the highway stays on this side. Cottonwoods shade the camping ground, and the moving water carries the smell of warm stone and willow.",
    tags: ["wild", "water"], environment: { ...bank, treeCover: 0.15, elevationM: 400 }, finds: SHORE,
    spawns: [{ template: "heron", max: 1, respawnMinutes: 120, wildlife: { capacity: 2 } }],
    scenery: [
      sc("the footbridge", ["bridge", "footbridge", "cables", "bank"], "A narrow crossing over the Yakima, leading to the canyon trails rather than another town. Your onward road remains on the campground side."),
      sc("the river", ["river", "yakima", "water", "cottonwoods", "canyon", "camping ground"], "The river keeps moving even where it looks placid. The campground has river water, not a supply of treated drinking water."),
    ],
  }),
  place(D, "farm", 46.971, -120.467, {
    id: "wa_olmstead_place", name: "Olmstead Place", outdoor: true, safe: true,
    desc: "An old log cabin, a farmhouse and a hay barn stand beside Coleman Creek. The heirloom garden is still tended. Beneath a small lean-to, drying seed trays sag on a loose shelf; a herbalist has moved the most fragile packets out of the damp.",
    tags: ["loot:food"], environment: { ...dry, treeCover: 0.35 }, finds: FARM,
    spawns: [{ template: "herbalist", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the seed shelf", ["shelf", "trays", "packets", "lean-to"], "The shelf needs a handful of fasteners and a hammer, before the next wet packet splits.", { states: [{ when: "olmstead_shelf=fixed", desc: "The shelf is secure, and the seed trays stand above the damp ground." }], actions: [{ verbs: ["repair", "fix"], label: "Secure the seed shelf", when: "!olmstead_shelf=fixed", needs: { item: "hammer" }, materials: [{ template: "fasteners", qty: 1 }], set: { olmstead_shelf: "fixed" }, xp: 3, give: { template: "pdx_seed_packet" }, text: "You secure the shelf and raise the trays. A spare seed packet has been set aside as thanks." }] }),
      sc("the homestead", ["cabin", "farmhouse", "barn", "garden", "creek", "coleman"], "Old farm buildings beside a creek trail. Beds of useful plants sit close enough to the house to watch over."),
    ],
  }),
  place(D, "park", 47.455, -120.325, {
    id: "wa_wenatchee_confluence", name: "Wenatchee Confluence State Park", outdoor: true,
    desc: "Two rivers meet beyond the lawns of Wenatchee Confluence. The loop trail carries bicycle tracks past the launch, while the quieter wetland paths disappear into the Horan Natural Area. A pair of fishing lines dries across the back of an empty bench.",
    tags: ["wild", "water"], environment: bank, finds: SHORE,
    spawns: [{ template: "heron", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the confluence", ["rivers", "wenatchee", "columbia", "water", "launch"], "The Wenatchee meets the much broader Columbia. Eddies hold floating leaves before the main current draws them away."),
      sc("the loop trail", ["trail", "paths", "wetland", "horan", "bench", "lines"], "The Apple Capital Loop Trail reaches the city along the waterfront. Travel toward Leavenworth uses local streets and US 2 after leaving the park."),
    ],
  }),
  place(D, "park", 47.593, -120.660, {
    id: "wa_leavenworth_waterfront", name: "Leavenworth Waterfront Park", outdoor: true,
    desc: "A few steps below Leavenworth's painted shopfronts, the Wenatchee River becomes louder than the town. Paths slip between cottonwoods toward Blackbird Island. An empty lunch basket rests on a bench with a note weighted under its handle.",
    tags: ["wild", "water"], environment: bank, finds: SHORE,
    scenery: [
      sc("the basket note", ["note", "basket", "handle", "bench"], "A small piece of domestic correspondence, left where somebody expects it to be found.", { read: "I went back for the cups. Don't start without me. If you get cold, come up to the square." }),
      sc("the island paths", ["paths", "island", "blackbird", "river", "cottonwoods"], "Easy paths follow the river and island channels. To go on toward Wenatchee, return to the town streets and the valley highway."),
    ],
  }),

  // Yamhill: fill the space between Newberg, the vineyards and McMinnville.
  place(Y, "dock", 45.285, -122.971, {
    id: "or_rogers_landing", name: "Rogers Landing", outdoor: true,
    desc: "The access road drops from Newberg to a broad launch on the Willamette. Driftwood has collected behind the debris boom. Fresh rope secures a floating tie-up; above it, a rack of drying nets moves slightly in the river breeze.",
    tags: ["water", "loot:scrap"], environment: bank, finds: SHORE,
    scenery: [
      sc("the launch", ["launch", "ramp", "tie-up", "rope", "nets", "rack"], "A useful place to load a small boat. The road returns uphill to Newberg; the walking route to Dundee uses roads, not a path across the river."),
      sc("the debris boom", ["boom", "debris", "driftwood", "river", "water"], "A floating barrier catches branches before they reach the ramp. Ash Island lies out in the river beyond."),
    ],
  }),
  place(Y, "park", 45.278, -123.008, {
    id: "or_dundee_billick", name: "Dundee Billick Park", outdoor: true, safe: true,
    desc: "Dundee's playing fields have gone shaggy around the edges, but the skatepark's concrete still sheds the rain. A tailor has spread repaired coats under cover. A picnic bench nearby has one loose seat, marked with a strip of red cloth.",
    tags: ["loot:general"], environment: TOWN_ENV, finds: TOWN,
    spawns: [{ template: "itinerant_tailor", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the picnic bench", ["bench", "seat", "cloth"], "The loose seat needs fasteners before it can hold a tired walker.", { states: [{ when: "billick_bench=fixed", desc: "The repaired seat is solid. Somebody has folded the red warning cloth beneath it." }], actions: [{ verbs: ["repair", "fix"], label: "Fasten the loose bench seat", when: "!billick_bench=fixed", needs: { item: "hammer" }, materials: [{ template: "fasteners", qty: 1 }], set: { billick_bench: "fixed" }, xp: 3, text: "You fasten the seat, test it and remove the warning cloth. A small comfort for the next person through." }] }),
      sc("the skatepark", ["skatepark", "concrete", "fields", "coats", "cover"], "Smooth hollows and scuffed edges. The park sits below the vineyard hills, close to the town roads."),
    ],
  }),
  place(Y, "plaza", 45.220, -123.077, {
    id: "or_dayton_square", name: "Dayton: Courthouse Square", outdoor: true, safe: true,
    desc: "Big trees shelter Dayton's square. The old blockhouse watches over a bandstand and a dry ornamental fountain. A cook has set up beside the picnic shelter, where damp travellers can sit without being expected to buy anything.",
    tags: ["fire", "loot:food"], environment: TOWN_ENV, finds: TOWN,
    spawns: [{ template: "camp_cook", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the blockhouse", ["blockhouse", "timbers", "history"], "The blockhouse was moved here from Fort Yamhill. It is a reminder of the region's colonial military history, not a new fort claiming the square."),
      sc("the bandstand", ["bandstand", "fountain", "shelter", "trees"], "The fountain is dry, but the shelter still gives shade. Local roads lead toward Lafayette, Dundee and the farms around Maud Williamson."),
    ],
  }),
  place(Y, "landmark", 45.242, -123.109, {
    id: "or_lafayette_locks", name: "Lafayette Locks Historical Park", outdoor: true,
    desc: "The old lock walls lie beside the Yamhill River, empty of the barges they once served. Ferns soften the concrete edges. The picnic shelter above the bank holds a dry public toolbox with its lid wedged against the wind.",
    tags: ["water", "loot:tools"], environment: bank, finds: SHORE,
    scenery: [
      sc("the lock walls", ["locks", "walls", "concrete", "river", "yamhill", "ferns"], "The navigation works once helped boats reach McMinnville. The remains are for looking at from the bank; there is no working lock or river crossing here."),
      sc("the public toolbox", ["toolbox", "tools", "lid", "shelter"], "The useful contents have been gathered in one corner.", { actions: [{ verbs: ["open", "search"], label: "Check the public toolbox", once: "area", give: [{ template: "fasteners", qty: 2 }, { template: "duct_tape" }], text: "You find two packets of fasteners and a usable roll of tape. You secure the lid again.", repeatText: "The toolbox has already been emptied." }] }),
    ],
  }),
  place(Y, "landmark", 45.137, -123.298, {
    id: "or_erratic_rock", name: "Erratic Rock State Natural Site", outdoor: true,
    desc: "A short uphill path ends beside an enormous boulder that does not belong to these hills. Beyond the fence, farmland folds toward the Coast Range. The rock makes an excellent windbreak while you unfold a map, but there is no onward path through the adjoining fields.",
    tags: ["wild"], environment: { terrain: "hills", treeCover: 0.1, buildingDensity: 0, elevationM: 90 }, finds: MOUNTAIN,
    scenery: [
      sc("the erratic boulder", ["rock", "boulder", "erratic", "fence", "fields", "farmland", "map"], "Floodwater carried this foreign rock into the Willamette Valley during the Ice Age. The scale makes the ordinary river seem very small.", { actions: [{ verbs: ["study"], label: "Study the flood-carried boulder", once: "player", xp: 3, text: "You compare the boulder with the surrounding ground and picture a valley filled with water. The return path is the way you came.", repeatText: "The boulder still makes a good place to think about distances." }] }),
    ],
  }, true),
  place(Y, "park", 45.095, -123.059, {
    id: "or_maud_williamson", name: "Maud Williamson State Recreation Site", outdoor: true,
    desc: "Tall Douglas firs shade a level patch of ground beside the Salem-Dayton road. The old farmhouse stands beyond a covered picnic shelter. A neatly stacked supply of fallen branches has been left under the eaves, away from the wet grass.",
    tags: ["wild", "shelter"], environment: { ...FOREST_ENV, elevationM: 45 }, finds: MOUNTAIN,
    scenery: [
      sc("the dry branches", ["branches", "wood", "supply", "eaves"], "A small shared supply, already collected and dry.", { actions: [{ verbs: ["take", "gather"], label: "Take a little dry firewood", once: "area", give: { template: "firewood", qty: 2 }, text: "You take two bundles of dry wood and leave the shelter tidy.", repeatText: "The dry stack has been used up." }] }),
      sc("the farmhouse", ["farmhouse", "shelter", "firs", "grass", "road"], "A historic house beside a stand of firs. Dayton lies up the road; the other direction reaches the Salem approaches."),
    ],
  }),

  // Victoria: a city walk and a western coastal/forest circuit.
  place(V, "park", 48.408, -123.361, {
    id: "bc_beacon_hill", name: "Beacon Hill Park", outdoor: true, safe: true,
    desc: "Paths wander among ponds, open grass and wind-shaped trees above the Strait. The city feels farther away than it is. A gardener's handcart waits beside a bed of useful plants, and a herbalist sorts the day's cuttings beneath a folded canvas shade.",
    tags: ["wild"], environment: { treeCover: 0.45, buildingDensity: 0.03, waterCover: 0.1 }, finds: FARM,
    spawns: [{ template: "herbalist", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the garden beds", ["beds", "plants", "handcart", "cuttings", "shade", "canvas"], "Useful plants share space with flowers. Someone has kept the paths wide enough for a cart without paving every corner."),
      sc("the Strait", ["strait", "sea", "trees", "grass", "ponds"], "Open water beyond Dallas Road. The shoreline walk leads east toward Ross Bay; the legislature is back toward the harbour."),
    ],
  }),
  place(V, "cemetery", 48.413, -123.342, {
    id: "bc_ross_bay", name: "Ross Bay Cemetery", outdoor: true,
    desc: "Rows of old markers stand beneath the cemetery trees with the sea just beyond Dallas Road. Fresh flowers rest beside a few much older inscriptions. The paths are swept, and a small wooden box at the entrance holds replacement ties for the flower holders.",
    environment: { treeCover: 0.5, buildingDensity: 0.02 },
    scenery: [
      sc("the grave markers", ["markers", "graves", "inscriptions", "flowers", "trees"], "Names in many hands and styles, facing the same salt wind. Nothing here has been left for scavenging."),
      sc("the flower ties", ["box", "ties", "holders", "entrance"], "A box of short ties for securing flowers, with a request to use only what is needed.", { actions: [{ verbs: ["repair", "tie"], label: "Secure a loose flower holder", once: "player", xp: 2, text: "You tie the loose holder securely and tuck the flowers back inside. There is no name you recognize. You do it anyway.", repeatText: "The holder is secure." }] }),
    ],
  }),
  place(V, "landmark", 48.423, -123.343, {
    id: "bc_craigdarroch", name: "Craigdarroch Castle Grounds", outdoor: true,
    desc: "Craigdarroch rises above Rockland's houses, all stone, steep roofs and elaborate windows. The grounds have become a quiet meeting place for people exchanging books. A covered shelf by the approach holds two volumes with badly repaired spines.",
    tags: ["loot:books"], environment: TOWN_ENV, finds: { easy: ["paper"], medium: ["rag"], hard: ["sewing_thread"] },
    scenery: [
      sc("the castle", ["castle", "stone", "roofs", "windows", "houses"], "A house built from coal wealth, much grander than the streets around it. The surviving windows catch the light; this stop is on the grounds, not a route through the private rooms."),
      sc("the book shelf", ["shelf", "books", "volumes", "spines"], "The shared shelf needs a sheet of dry paper to replace a ruined wrapper.", { actions: [{ verbs: ["repair", "wrap"], label: "Replace a book's damaged wrapper", once: "player", needs: { item: "paper", consume: true }, xp: 3, text: "You fold a new wrapper around the damaged binding. The next reader will be able to carry it without losing pages.", repeatText: "The book you wrapped is ready for its next reader." }] }),
    ],
  }),
  place(V, "landmark", 48.431, -123.452, {
    id: "bc_fort_rodd", name: "Fort Rodd Hill", outdoor: true,
    desc: "Concrete gun positions overlook the approach to Esquimalt Harbour. Grass grows between the old works, and the path toward Fisgard Lighthouse is clear. A Canadian sailor has spread a coil of line on the edge of an empty emplacement to dry.",
    tags: ["loot:scrap"], environment: { treeCover: 0.3, buildingDensity: 0.1, waterCover: 0.1 }, finds: TOWN,
    spawns: [{ template: "can_sailor", max: 1, respawnMinutes: 90 }],
    scenery: [
      sc("the gun positions", ["positions", "guns", "emplacement", "concrete", "line"], "The old coastal batteries command the harbour entrance. Their empty fittings are history, not a ready artillery weapon."),
      sc("the lighthouse path", ["path", "lighthouse", "fisgard", "harbour", "grass"], "The path reaches the causeway to Fisgard. Land routes back to Esquimalt go around the harbour through Colwood and View Royal."),
    ],
  }),
  place(V, "tower", 48.430, -123.447, {
    id: "bc_fisgard", name: "Fisgard Lighthouse", outdoor: true,
    desc: "The lighthouse stands above the harbour entrance at the end of its causeway. A small auxiliary lamp, added long after the original tower was built, hangs dark in a weatherproof bracket. Salt has eaten its wiring; the tower itself still shines white against the water.",
    tags: ["loot:scrap"], environment: { treeCover: 0, buildingDensity: 0.05, waterCover: 0.7 }, finds: SHORE,
    scenery: [
      sc("the auxiliary lamp", ["lamp", "wiring", "bracket", "light"], "A local signal lamp needs fresh wire and a battery. Repairing it won't restore every system in the old lighthouse.", { states: [{ when: "fisgard_lamp=lit", desc: "The auxiliary lamp casts a steady light above the causeway." }], actions: [{ verbs: ["repair", "fix"], label: "Restore the causeway signal lamp", when: "!fisgard_lamp=lit", materials: [{ template: "wire", qty: 1 }, { template: "car_battery", qty: 1 }], set: { fisgard_lamp: "lit" }, xp: 4, text: "You replace the corroded lead and connect the battery. A steady light picks out the causeway for the walk back." }] }),
      sc("the tower", ["tower", "lighthouse", "causeway", "water", "harbour"], "Fisgard marks the entrance to Esquimalt Harbour. The only walking route returns along the causeway to Fort Rodd Hill."),
    ],
  }, true),
  place(V, "park", 48.477, -123.548, {
    id: "bc_goldstream", name: "Goldstream Park: Estuary Trail", outdoor: true,
    desc: "Tall fir and cedar crowd the Goldstream River before it reaches the head of Finlayson Arm. The estuary trail is soft with needles. A viewing platform keeps feet off the muddy bank, and the forest smells quite different from the salt air in Victoria.",
    tags: ["wild", "water"], environment: { ...FOREST_ENV, waterCover: 0.2, elevationM: 15 }, finds: MOUNTAIN,
    spawns: [{ template: "heron", max: 1, respawnMinutes: 120, wildlife: { capacity: 3 } }],
    scenery: [
      sc("the estuary platform", ["platform", "estuary", "river", "goldstream", "mud", "bank"], "The river spreads toward salt water. Watching from the platform leaves the fragile bank undisturbed."),
      sc("the forest trail", ["trail", "firs", "cedar", "trees", "needles"], "The route returns through the eastern day-use access. Getting to the west-side roads means going around through Langford, not scrambling across the highway or onto a railway trestle."),
    ],
  }),
];

export const REGIONAL_PLACES: PlaceSeed[] = places;

export const REGIONAL_WAYS: NorthWay[] = [
  road("wa_snoqualmie_pass", "wa_hyak", "down the local road to Hyak Trailhead", "up the local road to Snoqualmie Pass", { hours: 0.75 }),
  trail("wa_hyak", "wa_keechelus_shore", "along the railway trail beside Keechelus Lake", "back along the railway trail to Hyak", { hours: 1.25 }),
  trail("wa_keechelus_shore", "wa_lake_easton", "along the Palouse to Cascades trail to Lake Easton", "along the railway trail toward Keechelus Lake", { hours: 4.5 }),
  road("wa_lake_easton", "wa_roslyn", "through Easton and Cle Elum to Roslyn", "via Cle Elum and Easton to Lake Easton", { hours: 6 }),
  trail("wa_lake_easton", "wa_south_cle_elum", "east on the railway trail to South Cle Elum", "west on the railway trail to Lake Easton", { hours: 5 }),
  road("wa_skykomish", "wa_skykomish_depot", "through town to the Great Northern depot", "from the depot back into town"),
  road("wa_skykomish_depot", "wa_deception_falls", "along US 2 to the Deception Falls turnoff", "back down US 2 to the Skykomish depot", { hours: 3 }),
  trail("wa_deception_falls", "wa_wellington", "via the highway access and Iron Goat trail approaches to Wellington", "down the Iron Goat approaches and highway access to Deception Falls", { hours: 3.5 }),
  road("wa_wellington", "wa_stevens_pass", "up the old highway access to Stevens Pass", "down the old highway access to Wellington", { hours: 1.5 }),
  road("wa_deception_falls", "wa_stevens_pass", "up US 2 to Stevens Pass", "down US 2 to Deception Falls", { hours: 3 }),
  road("wa_roslyn", "wa_south_cle_elum", "through Cle Elum and across the Yakima to the rail yard", "across the Yakima and through Cle Elum to Roslyn", { hours: 1.75 }),
  trail("wa_south_cle_elum", "wa_thorp_mill", "along the railway trail, then into Thorp to the mill", "out of Thorp and along the railway trail to South Cle Elum", { hours: 7 }),
  road("wa_thorp_mill", "wa_ellensburg", "along the valley roads into Ellensburg", "along the valley roads to Thorp Mill", { hours: 3 }),
  road("wa_ellensburg", "wa_olmstead_place", "east through the valley streets to Ferguson Road and Olmstead Place", "back from Ferguson Road into Ellensburg", { hours: 2 }),
  road("wa_ellensburg", "wa_umtanum", "down Canyon Road and SR 821 to Umtanum", "up SR 821 and Canyon Road to Ellensburg", { hours: 4 }),
  road("wa_olmstead_place", "wa_umtanum", "by county roads to the Canyon Road junction, then down SR 821", "up SR 821, then county roads to Olmstead Place", { hours: 4.5 }),
  trail("wa_wenatchee", "wa_wenatchee_confluence", "up the waterfront trail to the confluence", "down the waterfront trail into Wenatchee", { hours: 1 }),
  trail("wa_leavenworth", "wa_leavenworth_waterfront", "down the town paths to Waterfront Park", "up the paths to Leavenworth's square"),
  road("wa_leavenworth_waterfront", "wa_wenatchee_confluence", "out through town, down US 2 and the Olds Station roads to the confluence", "via the Olds Station roads and US 2 to Leavenworth, then down to Waterfront Park", { hours: 8 }),
  road("or_newberg", "or_rogers_landing", "down River Street to Rogers Landing", "up River Street into Newberg", { hours: 0.5 }),
  road("or_rogers_landing", "or_dundee_billick", "back up the landing road and along local streets and 99W to Dundee", "by 99W and local streets to the Rogers Landing access road", { hours: 1 }),
  road("or_dundee_billick", "or_dundee_hills", "up the town roads into the Dundee Hills", "down from the vineyard hills into Dundee", { hours: 1 }),
  road("or_dundee_billick", "or_dayton_square", "along 99W and the Dayton approach to Courthouse Square", "back toward Dundee by the Dayton approach and 99W", { hours: 2.5 }),
  road("or_dayton_square", "or_lafayette_locks", "through Lafayette to the locks park access road", "back through Lafayette toward Dayton's square", { hours: 1.25 }),
  road("or_lafayette_locks", "or_mcminnville", "back to 99W and into McMinnville", "out on 99W through Lafayette to the locks park", { hours: 2.5 }),
  road("or_mcminnville", "or_erratic_rock", "out along Highway 18, then up the Erratic Rock access path", "down the access path and back along Highway 18 to McMinnville", { hours: 3 }),
  road("or_dayton_square", "or_maud_williamson", "south on the Salem-Dayton road to Maud Williamson", "north on the Salem-Dayton road to Dayton", { hours: 3.5 }),
  road("or_maud_williamson", "or_salem_capitol", "by the west-bank roads and Salem's river bridges into the city", "out across Salem's bridges and north by the west-bank roads", { hours: 6 }),
  trail("bc_legislature", "bc_beacon_hill", "along the James Bay streets into Beacon Hill Park", "back through James Bay toward the legislature", { hours: 0.5 }),
  trail("bc_beacon_hill", "bc_ross_bay", "along Dallas Road to Ross Bay Cemetery", "back along Dallas Road to Beacon Hill Park", { hours: 0.5 }),
  road("bc_ross_bay", "bc_craigdarroch", "through Fairfield and Rockland to Craigdarroch's grounds", "through Rockland and Fairfield to Ross Bay", { hours: 0.5 }),
  road("bc_craigdarroch", "bc_inner_harbour", "down the Fort Street corridor toward the Inner Harbour", "up the Fort Street corridor to Craigdarroch", { hours: 0.75 }),
  road("bc_esquimalt", "bc_fort_rodd", "around the harbour through View Royal and Colwood to Fort Rodd Hill", "around the harbour through Colwood and View Royal to Esquimalt", { hours: 3 }),
  trail("bc_fort_rodd", "bc_fisgard", "along the causeway to Fisgard Lighthouse", "back along the causeway to Fort Rodd Hill"),
  road("bc_fort_rodd", "bc_goldstream", "via Colwood and Langford to Goldstream's east-side day-use access", "back through Langford and Colwood to Fort Rodd Hill", { hours: 3.5 }),
  road("bc_goldstream", "bc_sooke", "back through Langford, then along Sooke Road to the harbour", "along Sooke Road through Langford, then to Goldstream's east-side access", { hours: 8 }),
];

/** Append only; report occupied directions and missing endpoints rather than overwriting routes. */
export function withRegionalWays(get: (id: string) => AreaDef | undefined, set: (a: AreaDef) => void): string[] {
  return REGIONAL_WAYS.filter(w => !joinWay(get, set, w)).map(w => `${w.a} <-> ${w.b}`);
}

// Portland's things: weapons made from what the city left behind, armor, local food and drink,
// and the odd objects its quests turn on. Registered into TEMPLATES and RECIPES at world load,
// like npcs.ts, so the engine catalog doesn't change. Ids start with pdx_ to stay out of its way.

import type { Recipe, Template } from "../../engine/content";

export const PORTLAND_ITEMS: Record<string, Template> = {
  // ---------- Weapons ----------
  pdx_machete: {
    kind: "item", name: "a brush machete", keywords: ["machete", "blade", "brush"],
    desc: "A long blade for clearing blackberry, the city's real enemy. Edge sharpened on a curb, handle wrapped in bike tape.",
    item: { weight: 1.5, value: 22 }, weapon: { damage: "1d8+1", accuracy: 1, styles: ["slash", "stab"] },
    attrs: { blade: true, tags: ["blade:2", "pry:1"] }, durability: 60,
  },
  pdx_fire_axe: {
    kind: "item", name: "a fire axe", keywords: ["axe", "fire axe", "ax"],
    desc: "A red-headed fire axe from a station on the eastside: a blade on one side, a pick on the other. Heavy, slow, final.",
    item: { weight: 3.5, value: 30 }, weapon: { damage: "1d10+1", accuracy: -1, styles: ["slash", "bash"] },
    attrs: { blade: true, pries: true, tags: ["blade:1", "pry:3", "hammer:2"] }, durability: 80,
  },
  pdx_hatchet: {
    kind: "item", name: "a camp hatchet", keywords: ["hatchet", "axe", "tomahawk"],
    desc: "A short camp hatchet, balanced enough to throw. Splits kindling, and other things.",
    item: { weight: 1, value: 12 }, weapon: { damage: "1d6+1", accuracy: 1, styles: ["slash", "throw"] },
    attrs: { blade: true, tags: ["blade:1", "hammer:1"] }, durability: 50,
  },
  pdx_bike_chain: {
    kind: "item", name: "a bike-chain flail", keywords: ["chain", "flail", "bike chain"],
    desc: "A doubled bicycle chain on a wrapped handle. Every courier in the city carried one by the second winter.",
    item: { weight: 1, value: 9 }, weapon: { damage: "1d6+1", accuracy: 0, styles: ["bash", "slash"] }, durability: 40,
  },
  pdx_hockey_stick: {
    kind: "item", name: "a taped hockey stick", keywords: ["stick", "hockey", "hockey stick"],
    desc: "A Winterhawks stick from the Coliseum, blade wrapped in black tape. Reach, and a satisfying crack.",
    item: { weight: 1, value: 6 }, weapon: { damage: "1d6", accuracy: 1, styles: ["bash"] }, durability: 25,
  },
  pdx_rebar_spear: {
    kind: "item", name: "a rebar spear", keywords: ["spear", "rebar", "pike"],
    desc: "A length of rebar ground to a point and lashed to a broom handle. Keeps a coyote, or a raider, at arm's length.",
    item: { weight: 3, value: 14 }, weapon: { damage: "1d10", accuracy: 0, styles: ["stab", "throw"] },
    attrs: { tags: ["pry:1", "dig:1"] }, durability: 45,
  },
  pdx_harpoon: {
    kind: "item", name: "a sturgeon harpoon", keywords: ["harpoon", "gaff", "spear"],
    desc: "A barbed iron harpoon on an ash shaft, made by the Columbia fishers for sturgeon longer than a canoe.",
    item: { weight: 3, value: 26 }, weapon: { damage: "1d10+1", accuracy: 1, styles: ["stab", "throw"] },
    attrs: { tags: ["fishing:1"] }, durability: 70,
  },
  pdx_rivet_hammer: {
    kind: "item", name: "a shipyard rivet hammer", keywords: ["hammer", "rivet", "sledge"],
    desc: "A short, heavy hammer from the Swan Island yards, its face mushroomed by ten thousand rivets.",
    item: { weight: 2, value: 15 }, weapon: { damage: "1d8", accuracy: 0, styles: ["bash"] },
    attrs: { tags: ["hammer:3", "pry:1"] }, durability: 90,
  },
  pdx_slingshot: {
    kind: "item", name: "an inner-tube slingshot", keywords: ["slingshot", "sling", "catapult"],
    desc: "A forked branch and a strip of bike inner tube. Quiet, and good for rabbits. Needs steel shot.",
    item: { weight: 0.3, value: 8 }, weapon: { damage: "1d4+1", accuracy: 1, ranged: true, ammo: "pdx_steel_shot", styles: ["shoot", "bash"] }, durability: 40,
  },
  pdx_steel_shot: {
    kind: "item", name: "steel shot", keywords: ["shot", "ball bearings", "bearings", "steel shot"],
    desc: "Ball bearings and hex nuts, slingshot ammunition.",
    item: { weight: 0.05, value: 1, qty: 1 }, attrs: { tags: ["ammo"] },
  },
  pdx_compound_bow: {
    kind: "item", name: "a compound bow", keywords: ["bow", "compound", "compound bow"],
    desc: "A hunting bow from a sporting-goods store, its pulleys still smooth. Silent, deadly, and arrows can be made.",
    item: { weight: 2, value: 45 }, weapon: { damage: "1d10", accuracy: 1, ranged: true, ammo: "pdx_arrow", styles: ["shoot", "bash"] }, durability: 120,
  },
  pdx_arrow: {
    kind: "item", name: "arrows", keywords: ["arrow", "arrows"],
    desc: "Straight hazel shafts, goose-feather fletching, broadheads cut from sheet steel.",
    item: { weight: 0.05, value: 1, qty: 1 }, attrs: { tags: ["ammo"] },
  },
  pdx_crossbow: {
    kind: "item", name: "a hunting crossbow", keywords: ["crossbow", "xbow"],
    desc: "A heavy hunting crossbow with a cocking stirrup and a scope with no glass in it. Slow to load, quiet, and it hits like a truck.",
    item: { weight: 3, value: 60 }, weapon: { damage: "1d10+2", accuracy: 1, ranged: true, ammo: "pdx_bolt", styles: ["shoot", "bash"], magazine: 1, twoHanded: true, draw: false }, durability: 120,
  },
  pdx_bolt: {
    kind: "item", name: "crossbow bolts", keywords: ["bolt", "bolts", "quarrel", "quarrels"],
    desc: "Short, heavy crossbow bolts with steel tips. Often worth pulling back out of whatever they hit.",
    item: { weight: 0.05, value: 1, qty: 1 }, attrs: { tags: ["ammo"] },
  },
  pdx_throwing_knife: {
    kind: "item", name: "a throwing knife", keywords: ["throwing knife", "knife", "dart"],
    desc: "A flat, balanced knife with no handle to speak of, filed from a saw blade. Throw it, then go and get it back.",
    item: { weight: 0.2, value: 8 }, weapon: { damage: "1d4+1", accuracy: 2, styles: ["throw", "stab"] },
    attrs: { blade: true, tags: ["blade:1"] }, durability: 40,
  },
  pdx_tire_iron: {
    kind: "item", name: "a tire iron", keywords: ["tire iron", "lug wrench", "iron", "wrench"],
    desc: "A four-way lug wrench from the raceway pits. Takes wheels off, and people down.",
    item: { weight: 1.5, value: 7 }, weapon: { damage: "1d6+1", accuracy: 0, styles: ["bash"] },
    attrs: { tags: ["pry:2", "hammer:1"] }, durability: 70,
  },

  // ---------- Armor ----------
  pdx_hockey_pads: {
    kind: "item", name: "a set of hockey pads", keywords: ["pads", "hockey", "padding"],
    desc: "Shoulder and chest pads from a Coliseum locker room, strapped on over everything. Smells like a locker room, too.",
    item: { weight: 3, value: 20 }, armor: { soak: 1, kind: "soft", resist: { blunt: 2 } },
  },
  pdx_rain_shell: {
    kind: "item", name: "a waxed rain shell", keywords: ["shell", "raincoat", "jacket", "rain shell"],
    desc: "A good outdoor-store rain shell, rewaxed every autumn. In Portland, the most valuable thing you can wear.",
    item: { weight: 1, value: 25 }, armor: { soak: 0, kind: "soft", resist: { slash: 1 } },
  },
  pdx_police_vest: {
    kind: "item", name: "a police body-armor vest", keywords: ["vest", "kevlar", "body armor", "armor"],
    desc: "A soft ballistic vest from a precinct locker. Stops a pistol round; doesn't stop the bruise.",
    item: { weight: 4, value: 70 }, armor: { soak: 2, kind: "hard", resist: { ballistic: 3, pierce: 1, blunt: -1 }, bulk: 1 },
  },
  pdx_welding_leathers: {
    kind: "item", name: "welding leathers", keywords: ["leathers", "apron", "welding"],
    desc: "A heavy leather welding jacket from the Swan Island yards, scorched black at the cuffs.",
    item: { weight: 3.5, value: 30 }, armor: { soak: 1, kind: "soft", resist: { slash: 2, pierce: 1 } },
  },
  pdx_road_sign_plate: {
    kind: "item", name: "a road-sign breastplate", keywords: ["breastplate", "plate", "sign", "road sign"],
    desc: "Road signs beaten into a breastplate in the Rust Gang style. You can still read ONE WAY across the chest.",
    item: { weight: 7, value: 45 }, armor: { soak: 3, kind: "hard", resist: { slash: 1, blunt: -1 }, bulk: 2 },
  },

  // ---------- Food and drink ----------
  pdx_coffee: {
    kind: "item", name: "a thermos of camp coffee", keywords: ["coffee", "thermos", "brew"],
    desc: "Dark-roasted on a Mississippi Avenue cart from beans nobody will say where they got. Bitter, hot, priceless.",
    item: { weight: 0.6, value: 7 }, food: { nutrition: 2, water: 20, drink: true, energy: 25, caffeine: true },
  },
  pdx_smoked_salmon: {
    kind: "item", name: "a slab of smoked salmon", keywords: ["salmon", "smoked salmon", "fish"],
    desc: "Columbia salmon, alder-smoked on the floating homes' dock. Keeps for weeks.",
    item: { weight: 0.4, value: 9 }, food: { nutrition: 45, water: -5, energy: 15 },
  },
  pdx_marionberries: {
    kind: "item", name: "a handful of marionberries", keywords: ["marionberries", "berries", "marionberry", "blackberries"],
    desc: "Dark, sweet blackberries from Sauvie Island's old u-pick fields. They stain everything.",
    item: { weight: 0.2, value: 3 }, food: { nutrition: 12, water: 8, energy: 6 },
  },
  pdx_marionberry_jam: {
    kind: "item", name: "a jar of marionberry jam", keywords: ["jam", "jar", "preserves"],
    desc: "A mason jar of jam from the Sauvie Island co-op, waxed shut. Summer in a jar.",
    item: { weight: 0.5, value: 8 }, food: { nutrition: 30, water: 0, energy: 18 },
  },
  pdx_honey: {
    kind: "item", name: "a jar of Alberta honey", keywords: ["honey", "jar"],
    desc: "Dark rooftop honey from the Alberta hives, tasting of blackberry and linden. Also good on a wound.",
    item: { weight: 0.5, value: 10 }, food: { nutrition: 25, water: 0, energy: 20 }, attrs: { heals: "1d3", tags: ["medical:1"] },
  },
  pdx_hazelnuts: {
    kind: "item", name: "a bag of hazelnuts", keywords: ["hazelnuts", "nuts", "filberts"],
    desc: "Roasted hazelnuts from the orchards out by the island. Oregon's nut, and filling.",
    item: { weight: 0.3, value: 4 }, food: { nutrition: 30, water: -5, energy: 12 },
  },
  pdx_hard_cider: {
    kind: "item", name: "a growler of hard cider", keywords: ["cider", "growler", "hard cider"],
    desc: "Island apples, pressed and fermented at the Brewery Blocks. Sharp, cloudy and stronger than it tastes.",
    item: { weight: 1.2, value: 8 }, food: { nutrition: 8, water: 25, drink: true, energy: 5, alcohol: 1 },
  },
  pdx_cart_noodles: {
    kind: "item", name: "a bowl of food-cart noodles", keywords: ["noodles", "bowl", "ramen", "soup"],
    desc: "Hand-pulled noodles in bone broth, ladled from a Mississippi Avenue cart. Hot enough to fog your glasses.",
    item: { weight: 0.6, value: 6 }, food: { nutrition: 45, water: 20, energy: 14 },
  },

  // ---------- Medicine ----------
  pdx_salve: {
    kind: "item", name: "a tin of beeswax salve", keywords: ["salve", "tin", "balm", "ointment"],
    desc: "Beeswax, yarrow and plantain in an old mint tin. Rub it into cuts and scrapes.",
    item: { weight: 0.1, value: 8 }, attrs: { heals: "2d4", tags: ["medical:1"] },
  },
  pdx_elderberry_syrup: {
    kind: "item", name: "a bottle of elderberry syrup", keywords: ["syrup", "elderberry", "tonic"],
    desc: "Dark, sweet syrup the Grotto's keeper makes every autumn. Warms you through.",
    item: { weight: 0.3, value: 7 }, food: { nutrition: 5, water: 5, drink: true, energy: 10 }, attrs: { heals: "1d4", tags: ["medical:1"] },
  },

  // ---------- Things the city's people want ----------
  pdx_bike_tube: {
    kind: "item", name: "a bike inner tube", keywords: ["tube", "inner tube", "rubber"],
    desc: "A bicycle inner tube, patched twice. Rubber is hard to come by now: slingshots, straps, seals.",
    item: { weight: 0.2, value: 3 }, attrs: { tags: ["material", "binding"] },
  },
  pdx_vacuum_tube: {
    kind: "item", name: "a radio vacuum tube", keywords: ["tube", "vacuum tube", "valve", "radio tube"],
    desc: "A glass vacuum tube from an old amplifier or transmitter, its filament intact. Radio people would trade a lot for it.",
    item: { weight: 0.1, value: 12 }, attrs: { tags: ["material"] },
  },
  pdx_film_reel: {
    kind: "item", name: "a film reel in a tin can", keywords: ["reel", "film", "film reel", "can", "tin"],
    desc: "A 35mm film reel in a dented tin can. The label, in marker: 'THE GOONIES. REEL 1 OF 2'.",
    item: { weight: 2, value: 15 }, attrs: { tags: ["flammable"] },
  },
  pdx_film_reel_two: {
    kind: "item", name: "a second film reel", keywords: ["reel", "film", "second reel", "reel two"],
    desc: "Another 35mm reel in its tin. The label: 'THE GOONIES. REEL 2 OF 2'.",
    item: { weight: 2, value: 15 }, attrs: { tags: ["flammable"] },
  },
  pdx_seed_packet: {
    kind: "item", name: "a packet of heirloom seeds", keywords: ["seeds", "packet", "seed packet"],
    desc: "A paper packet of heirloom tomato seeds, saved carefully from last year's crop. Next year's food.",
    item: { weight: 0.02, value: 6 }, attrs: { tags: ["material", "flammable"] },
  },
  pdx_record: {
    kind: "item", name: "a vinyl record", keywords: ["record", "vinyl", "lp", "album"],
    desc: "A vinyl LP in a water-stained sleeve: a Portland band from before. Someone, somewhere, still has a turntable.",
    item: { weight: 0.3, value: 6 }, attrs: { tags: ["flammable"] },
  },
  pdx_bigfoot_cast: {
    kind: "item", name: "a plaster Bigfoot print", keywords: ["cast", "print", "bigfoot", "footprint", "plaster"],
    desc: "A plaster cast of an enormous bare footprint, a good eighteen inches long. Almost certainly a prank. Almost.",
    item: { weight: 2, value: 12 }, attrs: { tags: ["material"] },
  },
  pdx_log_slab: {
    kind: "item", name: "a Timbers log slab", keywords: ["slab", "log slab", "log", "trophy"],
    desc: "A round slab sawn from a log, as Timber Joey cut for every goal. Branded with a T and a date. The arena gives one to each champion.",
    item: { weight: 2, value: 20 }, attrs: { tags: ["flammable"] },
  },
  pdx_spark_plugs: {
    kind: "item", name: "a box of spark plugs", keywords: ["spark plugs", "plugs", "box"],
    desc: "A dusty box of new spark plugs from the raceway's parts room. Engines need them; engines are coming back.",
    item: { weight: 0.3, value: 10 }, attrs: { tags: ["material"] },
  },
  pdx_transit_map: {
    kind: "item", name: "a TriMet system map", keywords: ["map", "trimet", "transit map"],
    desc: "A folded transit map of the whole city, the MAX lines in bright colours. The lines don't run, but the streets are the same.",
    item: { weight: 0.05, value: 3 }, attrs: { tags: ["flammable"] },
  },
};

/** Recipes that use Portland's things. Craft with 'craft <keyword>'. */
export const PORTLAND_RECIPES: Recipe[] = [
  {
    id: "pdx_slingshot", keywords: ["slingshot", "catapult"], makes: "pdx_slingshot", uses: ["pdx_bike_tube", "firewood"], tools: ["blade"],
    desc: "Cut a forked stick from firewood and tie on a strip of bike inner tube.",
  },
  {
    id: "pdx_steel_shot", keywords: ["shot", "steel shot", "bearings"], makes: "pdx_steel_shot", uses: ["scrap"],
    desc: "Snip and roll scrap, nails or plate into slingshot shot.",
  },
  {
    id: "pdx_arrow", keywords: ["arrow", "arrows"], makes: "pdx_arrow", uses: ["firewood", "scrap"], tools: ["blade"],
    desc: "Whittle a sheaf of shafts from willow, reeds, firewood or a plank, and tip them with whatever takes a point.",
  },
  {
    id: "pdx_rebar_spear", keywords: ["spear", "rebar spear", "pike"], makes: "pdx_rebar_spear", uses: ["pipe", "plank"], tools: ["binding"],
    desc: "Lash a length of pipe or rebar to a plank handle (the binding is kept). Grind the point on a curb.",
  },
  {
    id: "pdx_bike_chain", keywords: ["flail", "chain", "bike chain"], makes: "pdx_bike_chain", uses: ["scrap", "scrap", "rag"], tools: ["hammer"],
    desc: "Hammer scrap links into a chain and wrap a rag handle. A courier's flail.",
  },
  {
    id: "pdx_bolt", keywords: ["bolt", "bolts", "quarrel"], makes: "pdx_bolt", uses: ["firewood", "scrap"], tools: ["blade"],
    desc: "Whittle short, heavy shafts from firewood or a plank and tip them with metal, bone or glass.",
  },
  {
    id: "pdx_throwing_knife", keywords: ["throwing knife", "dart"], makes: "pdx_throwing_knife", uses: ["scrap", "scrap"], tools: ["hammer", "blade"],
    desc: "Hammer and file two pieces of scrap into a flat, balanced throwing knife.",
  },
  {
    id: "pdx_salve", keywords: ["salve", "balm", "ointment"], makes: "pdx_salve", uses: ["pdx_honey", "medicinal_herbs"],
    desc: "Work crushed herbs into honey and beeswax: a healing salve.",
  },
];

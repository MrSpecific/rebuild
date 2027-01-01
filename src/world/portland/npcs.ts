// Portland's people and animals: NPC templates and local quests. Registered into the shared
// catalogs (TEMPLATES, QUESTS) when the world loads, so engine code doesn't change.

import { RECIPES, TEMPLATES, type Template } from "../../engine/content";
import { PLOTS, QUESTS, type QuestDef } from "../../engine/quests";
import { CHARACTERS } from "../../engine/characters";
import { PORTLAND_CHARACTERS } from "./characters";
import { PORTLAND_ITEMS, PORTLAND_RECIPES } from "./items";
import { PORTLAND_PLOTS, RUST_GANG_STAGES, STORY_QUESTS } from "./storylines";

const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });

export const PORTLAND_TEMPLATES: Record<string, Template> = {
  // ---------- Animals ----------
  coyote: {
    kind: "npc", name: "a coyote", keywords: ["coyote", "coyotes"],
    desc: "Rangy and grey-gold, all legs and ears. Coyotes moved into the city long before the end and never left.",
    stats: stats(7, 9, 15, 10, 7),
    npc: { temper: "defensive", role: "predator", skittish: true, attack: { damage: "1d4", verb: "snaps at", styles: ["stab"] } },
    needs: { hunger: 20, thirst: 10 },
    attrs: { yields: { raw_meat: 1, hide: 1, bone: 1 } },
  },
  elk: {
    kind: "npc", name: "a Roosevelt elk", keywords: ["elk", "cow", "bull"],
    desc: "Huge, dark-maned and wary, come down out of the Coast Range into the city's forests. A good hunt would feed a camp for a week.",
    stats: stats(18, 14, 12, 14, 5),
    npc: { temper: "passive", role: "prey", skittish: true, attack: { damage: "1d6", verb: "lowers its head and rams", styles: ["bash"] } },
    attrs: { yields: { raw_meat: 5, hide: 3, bone: 3 }, weight: 120 },
  },
  raccoon: {
    kind: "npc", name: "a raccoon", keywords: ["raccoon", "coon", "raccoons"],
    desc: "A fat, masked raccoon with clever little hands, going through somebody's things. Portland's raccoons never noticed the world ended.",
    stats: stats(4, 6, 14, 8, 9),
    npc: { temper: "defensive", role: "prey", skittish: true, attack: { damage: "1d3", verb: "claws at", styles: ["slash"] } },
    attrs: { yields: { raw_meat: 1, hide: 1 } },
  },
  beaver: {
    kind: "npc", name: "a beaver", keywords: ["beaver", "beavers"],
    desc: "A big brown beaver, wet and busy, dragging a branch twice its length. Their dams are turning the sloughs back into wetland.",
    stats: stats(6, 8, 8, 12, 5),
    npc: { temper: "passive", role: "prey", skittish: true, attack: { damage: "1d4", verb: "bites", styles: ["stab"] } },
    attrs: { yields: { raw_meat: 2, hide: 2 } },
  },
  black_bear: {
    kind: "npc", name: "a black bear", keywords: ["bear", "black bear"],
    desc: "A black bear, glossy and heavy, nosing through the ferns. Bears came back down out of the Coast Range once the city went quiet. Leave it be, or bring friends.",
    stats: stats(30, 18, 10, 16, 6),
    npc: { temper: "defensive", role: "predator", attack: { damage: "1d10", verb: "swats", styles: ["slash", "bash"] } },
    needs: { hunger: 20, thirst: 10 },
    attrs: { yields: { raw_meat: 6, hide: 4, bone: 3 }, weight: 150 },
  },
  heron: {
    kind: "npc", name: "a great blue heron", keywords: ["heron", "bird", "crane"],
    desc: "Tall, grey-blue and patient, standing on one leg in the shallows. Portland's city bird.",
    stats: stats(3, 4, 14, 6, 6),
    npc: { temper: "passive", role: "prey", skittish: true },
    attrs: { yields: { raw_meat: 1, feather: 3 } },
  },

  // ---------- People: the hubs' organisers, who give Portland's quests ----------
  pdx_medic: {
    kind: "npc", name: "the street medic", keywords: ["medic", "doctor", "nurse"],
    desc: "Scrubs under a wool coat, a stethoscope gone green at the earpieces, tired kind eyes. They run the clinic and sell what they can spare. Try 'talk medic' or 'list'.",
    stats: stats(12, 9, 11, 11, 16),
    npc: {
      temper: "defensive", role: "trader", attack: { damage: "1d4", verb: "jabs a scalpel at", styles: ["stab"] },
      talk: [
        "\"Wash the wound, then bandage it. Every time. Infection kills more people than raiders do.\"",
        "\"Yarrow and plantain grow in every vacant lot. Bring me herbs and I'll pay in bandages.\"",
        "\"Forest Park's above us. Bears are back. Don't run, make yourself big.\"",
      ],
    },
    attrs: { sells: ["bandage", "medicinal_herbs", "pdx_salve", "rag", "water_bottle"], quests: ["pdx_herbs_for_the_clinic"] },
  },
  pdx_skipper: {
    kind: "npc", name: "the moorage skipper", keywords: ["skipper", "captain", "boatman", "fisherman", "fisher"],
    desc: "Salt-white beard, a cap that was navy once, hands like rope. They run the floating homes and the skiffs on the Columbia. Try 'talk skipper' or 'list'.",
    stats: stats(15, 13, 11, 13, 12),
    npc: {
      temper: "defensive", role: "trader", attack: { damage: "1d6", verb: "swings a boathook at", styles: ["bash"] },
      talk: [
        "\"The river feeds us. Salmon in the fall, sturgeon if you're patient, and the floating homes never flood.\"",
        "\"Skiff runs down to Kelley Point, two scrap. Up to the bridge, you walk, and you talk nice to the militia.\"",
        "\"The airport? East along the slough. Big carpet, they say. Big ghosts.\"",
        "\"Vanport was a whole city on this floodplain once, before the war ended the first time. The river took it in a day in '48. The river remembers.\"",
      ],
    },
    attrs: { sells: ["fish", "pdx_smoked_salmon", "fishing_line", "pdx_harpoon", "rope", "tarp"], quests: ["pdx_fish_for_the_moorage", "pdx_diesel_for_the_tug"] },
  },
  pdx_radio_operator: {
    kind: "npc", name: "the radio operator", keywords: ["operator", "radio", "radioman", "controller"],
    desc: "Headphones around their neck, a pencil in their teeth, surrounded by radios wired to car batteries. They listen to everything. Try 'talk operator'.",
    stats: stats(11, 9, 10, 10, 17),
    npc: {
      temper: "defensive", role: "survivor", attack: { damage: "1d4", verb: "swings a handset at", styles: ["bash"] },
      talk: [
        "\"There are voices out there. Seattle, sometimes. Boise. A ship off Astoria. Nobody's coming, but nobody's gone, either.\"",
        "\"The tallest towers are up on the West Hills, by Council Crest. Get a relay up there and I could hear the whole valley.\"",
        "\"The militia on the bridge listen in too. Mind what you say on channel nine.\"",
      ],
    },
    attrs: { quests: ["pdx_voices_on_the_hill", "pdx_tubes_for_the_tower"] },
  },
  pdx_beekeeper: {
    kind: "npc", name: "the beekeeper", keywords: ["beekeeper", "keeper", "apiarist"],
    desc: "A veil pushed back on a wide hat, smoker in one hand, a bee walking calmly across their knuckles. Try 'talk beekeeper' or 'list'.",
    stats: stats(11, 9, 12, 11, 14),
    npc: {
      temper: "passive", role: "trader",
      talk: [
        "\"Every rooftop on Alberta has a hive now. The city's all flowers and weeds. The bees think it's paradise.\"",
        "\"Beeswax for candles, propolis for cuts. And the honey, of course. Not for sale today.\"",
        "\"Smoke calms them. Fire doesn't. Know the difference.\"",
      ],
    },
    attrs: { sells: ["pdx_honey", "pdx_salve", "medicinal_herbs", "matches"], quests: ["pdx_swarm_on_the_roof"] },
  },
  pdx_militia: {
    kind: "npc", name: "a Washington militia sentry", keywords: ["militia", "sentry", "guard", "soldier"],
    desc: "Camouflage poncho, a rifle held across the chest, a Washington flag patch. The bridge is theirs and they want you to know it.",
    stats: stats(16, 13, 12, 13, 11),
    npc: {
      temper: "defensive", role: "guard", attack: { damage: "1d8", verb: "drives a rifle butt into", styles: ["bash"] },
      talk: [
        "\"Bridge is closed. Vancouver's full. Turn around.\"",
        "\"We trade at the barricade on the first of the month. Fish, scrap, medicine. No weapons.\"",
        "\"Rust Gang tried the bridge once. Once.\"",
      ],
    },
    sidearm: { chance: 0.8, guns: ["winchester_94", "ruger_american", "ruger_mini14"], rounds: [5, 12] },
    attrs: { faction: "vancouver", weight: 75 },
  },
  pdx_rust_boss: {
    kind: "npc", name: "Kingpin Rook of the Rust Gang", keywords: ["rook", "kingpin", "boss", "raider", "rust", "gang"],
    desc: "Huge, in plate armor beaten from road signs, a crown of welded bolts on a shaved head. The Rust Gang's boss holds court from a scrap-metal throne. You'll want friends for this.",
    stats: stats(40, 17, 11, 16, 12),
    npc: {
      temper: "aggressive", role: "raider", attack: { damage: "1d10", verb: "brings a sign-post maul down on", styles: ["bash"] },
      talk: ["\"You're standing in my hall. That's a toll.\"", "\"Rust never sleeps. Neither do I.\""],
      loot: ["remington_870", "ammo_12g", "ammo_12g", "ammo_12g", "ammo_12g", "pdx_road_sign_plate"],
    },
    needs: { hunger: 30, thirst: 20 },
    wield: "pipe", wear: "riot_vest", inventory: ["pistol", "ammo_9mm", "ammo_9mm", "scrap", "scrap", "scrap", "scrap", "dollars"],
    attrs: { faction: "rust_gang", weight: 110 },
  },
  pdx_steward: {
    kind: "npc", name: "the Square's steward", keywords: ["steward", "organiser", "organizer", "clipboard"],
    desc: "A wiry figure in a rain shell gone white at the seams, clipboard under one arm, whistle on a lanyard. They know every tent on the square. Try 'talk steward'.",
    stats: stats(14, 11, 11, 12, 14),
    npc: {
      temper: "defensive", role: "guard", attack: { damage: "1d6", verb: "swings a clipboard at", styles: ["bash"] },
      talk: [
        "\"Welcome to the Square. No fighting on the bricks, cook where it's marked, and sign the list if you're staying.\"",
        "\"Old Town's north-east, past the gate. The market under the Burnside Bridge runs every day now.\"",
        "\"Powell's is north-west. The books are still there. Nobody could carry them all.\"",
        "\"Heading for the hills? Go by the Park Blocks and the Vista Bridge. Not the MAX tunnel.\"",
        "\"Rain? This is Portland. It rained before the end and it'll rain after us.\"",
      ],
    },
    attrs: { quests: ["pdx_fountain_run", "pdx_tunnel_rats", "pdx_rook"] },
  },
  pdx_curator: {
    kind: "npc", name: "the curator", keywords: ["curator", "tinkerer", "engineer"],
    desc: "Safety goggles pushed up into grey hair, a tool belt over a museum volunteer's vest, a soldering iron never far away. Try 'talk curator'.",
    stats: stats(13, 10, 10, 11, 16),
    npc: {
      temper: "defensive", role: "survivor", attack: { damage: "1d4", verb: "jabs a soldering iron at", styles: ["stab"] },
      talk: [
        "\"We fix things. Bring us copper wire, batteries, anything with a motor, and we'll trade fair.\"",
        "\"The sub's the USS Blueback, last diesel boat the Navy built. Driest bunk on the river.\"",
        "\"The Springwater runs south to Oaks Bottom. Herons, a mausoleum with a mural, and people living in a roller rink.\"",
        "\"Mount Tabor's east, past Hawthorne. A volcano with reservoirs on it. Best water in the city.\"",
      ],
    },
    attrs: { quests: ["pdx_copper_for_the_hall", "pdx_go_by_train", "pdx_raceway_parts"] },
  },
  pdx_rosarian: {
    kind: "npc", name: "the head Rosarian", keywords: ["rosarian", "elder", "gardener"],
    desc: "Straw hat, white coat gone grey, secateurs in a holster. They speak softly, and everybody listens. Try 'talk rosarian'.",
    stats: stats(12, 9, 10, 12, 15),
    npc: {
      temper: "defensive", role: "survivor", attack: { damage: "1d4", verb: "slashes with secateurs at", styles: ["slash"] },
      talk: [
        "\"The roses were here first. We just weed around them.\"",
        "\"Rose hips make good tea in winter. Pick from the wild beds, not the test beds.\"",
        "\"There's a station under the zoo, the deepest in the country. Don't go down without a light.\"",
        "\"Pittock Mansion's up the trail. Someone's holding it, and they don't like visitors.\"",
      ],
    },
    attrs: { quests: ["pdx_dogs_at_the_zoo", "pdx_elk_sign"] },
  },

  // ---------- More people: the second wave ----------
  pdx_projectionist: {
    kind: "npc", name: "the projectionist", keywords: ["projectionist", "film", "cinephile"],
    desc: "Cardigan, thick glasses, film cement on their fingers, a splicing loupe on a cord. They run movie night at the Bagdad. Try 'talk projectionist'.",
    stats: stats(10, 8, 11, 10, 15),
    npc: {
      temper: "passive", role: "survivor",
      talk: ["\"Friday's movie night. Bring legs, we need pedallers.\"", "\"'Hey you guys!' Sorry. Every day, I say it every day.\"", "\"Films are how we remember who we were.\""],
    },
    attrs: { quests: ["pdx_last_picture_show"] },
  },
  pdx_caretaker: {
    kind: "npc", name: "the cemetery caretaker", keywords: ["caretaker", "gravedigger", "historian", "sexton"],
    desc: "A tall, stooped figure in a black coat with a shovel and a fat leather ledger. They know every name in Lone Fir. Try 'talk caretaker'.",
    stats: stats(13, 11, 9, 12, 15),
    npc: {
      temper: "defensive", role: "survivor", attack: { damage: "1d6", verb: "swings a shovel at", styles: ["bash"] },
      talk: ["\"Mind the roots. And the residents.\"", "\"Every name goes in the ledger. Every one.\"", "\"The robbers come at night. The lantern keeps most away.\""],
    },
    attrs: { quests: ["pdx_lone_fir_lantern"] },
  },
  pdx_smith: {
    kind: "npc", name: "the Kenton smith", keywords: ["smith", "blacksmith", "welder", "armorer"],
    desc: "Leather apron, forearms like hams, burn scars up to the elbow. They forge blades in an old Kenton machine shop. Try 'talk smith' or 'list'.",
    stats: stats(18, 15, 10, 14, 11),
    npc: {
      temper: "defensive", role: "trader", attack: { damage: "1d8", verb: "swings a forge hammer at", styles: ["bash"] },
      talk: ["\"Buying or selling.\"", "\"Steel's steel. Heat it, hit it.\"", "\"Don't bring the Rust Gang's scrap here. I'll know.\""],
    },
    wield: "pdx_rivet_hammer", wear: "pdx_welding_leathers",
    attrs: { sells: ["pdx_machete", "pdx_hatchet", "pdx_rebar_spear", "pdx_bike_chain", "pdx_fire_axe", "pdx_slingshot", "pdx_steel_shot", "pdx_arrow", "pdx_welding_leathers"], quests: ["pdx_steel_for_the_forge", "pdx_road_captain"] },
  },
  pdx_farmer: {
    kind: "npc", name: "the Sauvie Island farmer", keywords: ["farmer", "grower", "co-op"],
    desc: "Muddy boots, a straw hat, a hoe used as a walking stick, and a sunburn that never fades. They run the island's farm co-op. Try 'talk farmer' or 'list'.",
    stats: stats(15, 13, 11, 14, 12),
    npc: {
      temper: "defensive", role: "trader", attack: { damage: "1d6", verb: "swings a hoe at", styles: ["slash"] },
      talk: ["\"Help or harvest? Both, ideally.\"", "\"Raccoons in the corn again.\"", "\"Rain's coming. Rain's always coming.\""],
    },
    attrs: { sells: ["pdx_marionberries", "pdx_marionberry_jam", "pdx_hazelnuts", "pdx_seed_packet", "potato", "egg", "grain"], quests: ["pdx_sauvie_raccoons", "pdx_hides_for_winter"] },
  },
  pdx_grotto_keeper: {
    kind: "npc", name: "the Grotto's keeper", keywords: ["keeper", "friar", "brother", "monk"],
    desc: "A short, round, smiling figure in a patched brown habit and gardening gloves. They keep the Grotto and its cliff garden. Try 'talk keeper' or 'list'.",
    stats: stats(11, 9, 9, 11, 15),
    npc: {
      temper: "passive", role: "trader",
      talk: ["\"Peace. Sit, if you like.\"", "\"No weapons drawn in the garden.\"", "\"The view from the top is worth the cranking.\""],
    },
    attrs: { sells: ["pdx_elderberry_syrup", "pdx_salve", "medicinal_herbs"], quests: ["pdx_grotto_syrup"] },
  },
  pdx_brewer: {
    kind: "npc", name: "the brewer", keywords: ["brewer", "bartender", "barkeep", "tapster"],
    desc: "A big laugh, a bigger beard, a leather apron stained with ten years of cider. They brew in the old brewery tanks. Try 'talk brewer' or 'list'.",
    stats: stats(15, 13, 10, 13, 12),
    npc: {
      temper: "defensive", role: "trader", attack: { damage: "1d6", verb: "swings a mash paddle at", styles: ["bash"] },
      talk: ["\"Thirsty? Course you are.\"", "\"Cider from island apples. The good stuff.\"", "\"Grain! Anyone got grain?\""],
    },
    attrs: { sells: ["pdx_hard_cider", "pdx_coffee", "water_bottle"], quests: ["pdx_grain_for_the_tanks"] },
  },
  pdx_cart_cook: {
    kind: "npc", name: "the food-cart cook", keywords: ["cook", "chef", "cart"],
    desc: "Bandana, burn-scarred forearms, a ladle in constant motion. They run the busiest noodle cart on Mississippi. Try 'talk cook' or 'list'.",
    stats: stats(12, 10, 13, 12, 12),
    npc: {
      temper: "defensive", role: "trader", attack: { damage: "1d4+1", verb: "cracks a ladle across", styles: ["bash"] },
      talk: ["\"Noodles, two scrap. Next!\"", "\"Bring me fish and I'll feed you for a week.\"", "\"Nobody goes hungry on my street.\""],
    },
    attrs: { sells: ["pdx_cart_noodles", "pdx_coffee", "canned_food"], quests: ["pdx_fish_for_the_broth"] },
  },

  // ---------- Round three: the Rust Gang's outposts, the arena, the edges ----------
  pdx_otter: {
    kind: "npc", name: "a river otter", keywords: ["otter", "otters", "river otter"],
    desc: "Sleek, brown and wet, with a white-whiskered face. It watches you from the water, unbothered.",
    stats: stats(6, 6, 15, 9, 8),
    npc: { temper: "passive", role: "prey", skittish: true, attack: { damage: "1d3", verb: "bites", styles: ["stab"] } },
    attrs: { yields: { raw_meat: 1, hide: 1 } },
  },
  pdx_rust_gunner: {
    kind: "npc", name: "a Rust Gang rifleman", keywords: ["rifleman", "gunner", "raider", "rust", "gang", "sniper"],
    desc: "Road-sign armor, goggles, a scoped .22 rifle held steady. They'd rather shoot you from behind something than meet you face to face.",
    stats: stats(13, 10, 13, 11, 11),
    npc: { temper: "aggressive", role: "raider", attack: { damage: "1d4", verb: "jabs", styles: ["bash"] }, talk: ["\"Toll's your boots. And your water.\"", "\"Rust never sleeps.\""], loot: ["ammo_22lr", "ammo_22lr", "ammo_22lr", "bandage"] },
    wield: "ruger_1022", inventory: ["ammo_22lr", "ammo_22lr", "ammo_22lr", "ammo_22lr", "ammo_22lr", "ammo_22lr", "ammo_22lr", "ammo_22lr", "scrap", "scrap"],
    attrs: { faction: "rust_gang", weight: 70 },
  },
  pdx_rust_archer: {
    kind: "npc", name: "a Rust Gang crossbowman", keywords: ["crossbowman", "archer", "poacher", "raider", "rust", "gang"],
    desc: "Camouflage stitched from tarps, a crossbow on a sling, a string of otter pelts on the belt. A poacher who found a gang.",
    stats: stats(13, 11, 13, 12, 11),
    npc: { temper: "aggressive", role: "raider", attack: { damage: "1d4", verb: "kicks", styles: ["bash"] }, talk: ["\"Pelts sell. So would yours.\""], loot: ["pdx_bolt", "pdx_bolt", "hide"] },
    wield: "pdx_crossbow", inventory: ["pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "scrap"],
    attrs: { faction: "rust_gang", weight: 70 },
  },
  pdx_road_captain: {
    kind: "npc", name: "Road Captain Vee", keywords: ["vee", "captain", "road captain", "raider", "rust", "gang", "boss"],
    desc: "Lean, scarred, in a racing suit cut off at the sleeves and hockey pads over it, a shotgun in both hands. Vee runs the Rust Gang's raceway, and the racing.",
    stats: stats(28, 13, 14, 13, 13),
    npc: { temper: "aggressive", role: "raider", attack: { damage: "1d6", verb: "slams a stock into", styles: ["bash"] }, talk: ["\"Nobody walks off my track.\"", "\"You want a race? You're in one.\""], loot: ["pdx_spark_plugs", "pdx_tire_iron", "ammo_12g", "ammo_12g"] },
    needs: { hunger: 30, thirst: 20 },
    wield: "mossberg_500", wear: "pdx_hockey_pads", inventory: ["ammo_12g", "ammo_12g", "ammo_12g", "ammo_12g", "ammo_12g", "ammo_12g", "ammo_12g", "ammo_12g", "scrap", "scrap", "scrap", "dollars"],
    attrs: { faction: "rust_gang", weight: 72 },
  },
  pdx_pit_fighter: {
    kind: "npc", name: "a pit fighter", keywords: ["fighter", "brawler", "challenger", "pit fighter"],
    desc: "Bare-chested, taped knuckles, a green-and-gold scarf tied on one arm. Waiting for a challenger, and grinning.",
    stats: stats(15, 13, 12, 13, 9),
    npc: { temper: "defensive", role: "survivor", attack: { damage: "1d6", verb: "punches", styles: ["unarmed"] }, talk: ["\"Fight's a fight. Win or lose, we drink after.\"", "\"Step on the pitch if you're serious.\""] },
    attrs: { weight: 80 },
  },
  pdx_arena_master: {
    kind: "npc", name: "the arena master", keywords: ["master", "captain", "arena master", "referee", "ref"],
    desc: "A huge figure in a faded green scarf and a referee's whistle, a chainsaw-scarred log slab for a seat. They run the fights at Providence Park. Try 'talk master' or 'list'.",
    stats: stats(18, 14, 11, 14, 12),
    npc: { temper: "defensive", role: "trader", attack: { damage: "1d8", verb: "hammers a fist into", styles: ["unarmed"] }, talk: ["\"Fair fights only. Nobody dies on my pitch.\"", "\"Rose City till I die!\"", "\"Win three and you get a slab.\""] },
    attrs: { sells: ["pdx_throwing_knife", "pdx_hockey_stick", "bandage", "pdx_hard_cider"], quests: ["pdx_arena_champion"] },
  },
  pdx_fence: {
    kind: "npc", name: "the lamp-keeper", keywords: ["lamp-keeper", "keeper", "fence", "lampkeeper", "dealer"],
    desc: "Small and neat, in fingerless gloves and a cardigan with one good elbow, with a jeweller's glass on a cord. They look at your hands first, then your pack, then your face.",
    stats: stats(13, 9, 13, 11, 17),
    npc: { temper: "passive", role: "trader", moralCode: "pragmatic", threatResponse: "flee", roams: false, talk: ["\"I don't ask where. I ask how much.\"", "\"Everything belonged to somebody once. That's what makes it worth having.\"", "\"Mind the lamps.\""] },
    attrs: { fence: true, sells: ["lockpick", "belt_pouch", "oil_lantern", "lamp_oil", "matches", "zippo_lighter", "paracord"], quests: ["pdx_light_fingers", "pdx_set_a_thief", "pdx_rust_pockets"] },
  },
  pdx_curio_keeper: {
    kind: "npc", name: "the curio keeper", keywords: ["collector", "curio", "keeper", "proprietor"],
    desc: "Tall, pale, in a velvet coat covered in pins, with a monocle that's just a lens on a string. They run the Peculiarium and collect the strange. Try 'talk collector' or 'list'.",
    stats: stats(11, 8, 11, 10, 16),
    npc: { temper: "passive", role: "trader", talk: ["\"Everything here is real. Everything here is fake. Both!\"", "\"Bring me something strange and I'll pay strangely.\"", "\"Have you seen the footprints on the Wildwood?\""] },
    attrs: { sells: ["pdx_throwing_knife", "pdx_record", "pdx_transit_map", "spray_paint", "pdx_film_reel_two"], quests: ["pdx_bigfoot"] },
  },
  pdx_warden: {
    kind: "npc", name: "the wetland warden", keywords: ["warden", "ranger", "naturalist"],
    desc: "Waders, a canvas vest full of notebooks, binoculars on a strap and a crossbow on their back. They count every bird and beast on the lakes. Try 'talk warden'.",
    stats: stats(14, 11, 13, 13, 14),
    npc: { temper: "defensive", role: "survivor", attack: { damage: "1d10", verb: "looses a bolt at", styles: ["stab"] }, talk: ["\"Shh. Turtles.\"", "\"The otters came back three years ago. Somebody's killing them for pelts.\"", "\"Everything's coming back, if we let it.\""] },
    attrs: { quests: ["pdx_wetland_census", "pdx_otter_poachers"] },
  },
};

export const PORTLAND_QUESTS: Record<string, QuestDef> = {
  pdx_fountain_run: {
    id: "pdx_fountain_run", title: "The Fountain Run", giver: "pdx_steward",
    returnTo: "Talk to the steward at Pioneer Courthouse Square ('talk steward').",
    offer: "The steward taps the clipboard. \"The Square drinks from Skidmore Fountain, down under the Burnside Bridge. Our runner's laid up. Go down to the market, see the fountain for yourself, and bring back two bottles of clean water.\"",
    reminder: "\"Two bottles. Skidmore Fountain, under the bridge, north-east past Old Town.\"",
    complete: "The steward passes the bottles to a line of kids with cups. \"You're on the list now. That means something here.\"",
    objectives: [
      { type: "visit", area: "pdx_skidmore", label: "Visit Skidmore Fountain market" },
      { type: "collect", template: "water_bottle", count: 2, label: "Bring the steward two bottles of water" },
    ],
    rewards: { xp: 40, scrap: 10, items: ["tarp"] },
  },
  pdx_tunnel_rats: {
    id: "pdx_tunnel_rats", title: "Rats in the Shanghai Tunnels", giver: "pdx_steward", requires: ["pdx_fountain_run"],
    returnTo: "Talk to the steward at Pioneer Courthouse Square ('talk steward').",
    offer: "\"Something's coming up out of the old tunnels under Old Town and getting into our stores. There's a trapdoor behind one of the bars if you look hard. Clear out the rats down there. Bring a light.\"",
    reminder: "\"Still hearing them under the street. The trapdoor's in Old Town, behind a bar. Search for it.\"",
    complete: "\"Quiet nights again. Here: it's not much, but it's dry.\"",
    objectives: [
      { type: "visit", area: "pdx_tunnels", label: "Find the Shanghai tunnels under Old Town" },
      { type: "kill", template: "rat_swarm", count: 3, label: "Clear rat swarms" },
    ],
    rewards: { xp: 70, scrap: 12, items: ["flashlight"] },
  },
  pdx_light_fingers: {
    id: "pdx_light_fingers", title: "Light Fingers", giver: "pdx_fence",
    returnTo: "Talk to the lamp-keeper in the Lamp Room, off the Shanghai Tunnels.",
    offer: "The lamp-keeper turns your hands over and looks at the palms. \"They might do. Show me. Two things that weren't yours this morning, and nobody shouting after you. I don't want them. I want to know you can.\"",
    reminder: "\"Two. Quietly. If they're shouting, it doesn't count.\"",
    complete: "\"I heard nothing about it. That's the best thing I could have heard.\"",
    objectives: [{ type: "steal", count: 2, label: "Steal two things without being caught" }],
    rewards: { xp: 40, items: ["lockpick", "lockpick"] },
  },
  pdx_set_a_thief: {
    id: "pdx_set_a_thief", title: "Set a Thief", giver: "pdx_fence", requires: ["pdx_light_fingers"],
    returnTo: "Talk to the lamp-keeper in the Lamp Room, off the Shanghai Tunnels.",
    offer: "\"There's a sort of traveller works Old Town. All smiles. They've been taking from people who had one of a thing and needed it, and that's my rule broken. Pick a pocket of theirs. Let them know what it feels like.\"",
    reminder: "\"A friendly sort, with too many pockets. Old Town, usually. They'll find you if you don't find them.\"",
    complete: "The lamp-keeper laughs until they have to take the glass out of their eye. \"They'll be patting that coat for a week.\"",
    objectives: [{ type: "steal", from: ["pickpocket"], count: 1, label: "Pick a pickpocket's pocket" }],
    rewards: { xp: 60, scrap: 10, items: ["belt_pouch"] },
  },
  pdx_rust_pockets: {
    id: "pdx_rust_pockets", title: "What the Rust Gang Carries", giver: "pdx_fence", requires: ["pdx_set_a_thief"],
    returnTo: "Talk to the lamp-keeper in the Lamp Room, off the Shanghai Tunnels.",
    offer: "\"The Rust Gang takes a toll from everyone who walks past. I'd like them to pay one. Two pockets, and I don't care what's in them. Take a friend who can keep one of them talking. And don't be brave; brave is loud.\"",
    reminder: "\"Two of theirs. In the dark, if you've any sense, and not on your own.\"",
    complete: "\"They're blaming each other. Oh, that's lovely. That's worth more than whatever you got.\"",
    objectives: [{ type: "steal", from: ["raider", "rust_scout", "rust_enforcer", "pdx_rust_gunner", "pdx_rust_archer", "pdx_road_captain"], count: 2, label: "Pick two Rust Gang pockets" }],
    rewards: { xp: 120, scrap: 25, items: ["oil_lantern"] },
  },
  pdx_copper_for_the_hall: {
    id: "pdx_copper_for_the_hall", title: "Copper for the Turbine Hall", giver: "pdx_curator",
    returnTo: "Talk to the curator at OMSI ('talk curator').",
    offer: "The curator holds up a dead radio. \"Everything we build needs copper. Bring me three lengths of wire. The warehouses, the rail yards and the old towers are full of it, if you know where to look.\"",
    reminder: "\"Three lengths of wire. Try 'search for wire' anywhere with old machinery.\"",
    complete: "\"Lovely. That's a working radio by tonight. Take this, you'll want it in the dark places.\"",
    objectives: [{ type: "collect", template: "wire", count: 3, label: "Bring the curator three lengths of wire" }],
    rewards: { xp: 50, items: ["flashlight"] },
  },
  pdx_go_by_train: {
    id: "pdx_go_by_train", title: "Go By Train", giver: "pdx_curator", requires: ["pdx_copper_for_the_hall"],
    returnTo: "Talk to the curator at OMSI ('talk curator').",
    offer: "\"Across the river, on the Union Station clock tower, there's a sign that says GO BY TRAIN. Get up there, splice its wiring and light it, and every camp in the city will see we can still make things work. Bring wire.\"",
    reminder: "\"The clock tower at Union Station. Climb up, 'repair sign'. You'll need wire.\"",
    complete: "\"We saw it from the roof! The whole hall cheered. You've earned a place at our benches, any time.\"",
    objectives: [
      { type: "visit", area: "pdx_clock_tower", label: "Climb Union Station's clock tower" },
      { type: "world_flag", flag: "pdx_go_by_train_lit", label: "Light the GO BY TRAIN sign ('repair sign' with wire)" },
    ],
    rewards: { xp: 90, scrap: 15, items: ["backpack"], flags: ["omsi_friend"] },
  },
  pdx_dogs_at_the_zoo: {
    id: "pdx_dogs_at_the_zoo", title: "Dogs at the Zoo", giver: "pdx_rosarian",
    returnTo: "Talk to the head Rosarian at the Rose Test Garden ('talk rosarian').",
    offer: "\"A pack has moved into the old zoo and they've started coming up Kingston Drive at night after our chickens. Go south-west to the zoo and drive them off. Three of them, at least. Take friends.\"",
    reminder: "\"The dogs are still at the zoo. South-west down Kingston Drive.\"",
    complete: "\"The beds slept quiet last night. Take these, from the herb terraces.\"",
    objectives: [
      { type: "visit", area: "pdx_zoo", label: "Go to the Oregon Zoo" },
      { type: "kill", template: "feral_dog", count: 3, label: "Drive off feral dogs" },
    ],
    rewards: { xp: 60, items: ["medicinal_herbs", "medicinal_herbs", "snare_kit"] },
  },
  pdx_elk_sign: {
    id: "pdx_elk_sign", title: "Elk in Forest Park", giver: "pdx_rosarian", requires: ["pdx_dogs_at_the_zoo"],
    returnTo: "Talk to the head Rosarian at the Rose Test Garden ('talk rosarian').",
    offer: "\"Elk have been seen on the Wildwood Trail again, the first in years. If they're back, the forest is healing. Walk the trail past Pittock Mansion and down to the Witch's Castle, and tell me what you see. Hunt one if you must, but just one.\"",
    reminder: "\"The Wildwood Trail, north past Pittock Mansion, then down to Balch Creek.\"",
    complete: "\"Elk on the Wildwood. Well, well. The forest is coming back, and so are we.\"",
    objectives: [
      { type: "visit", area: "pdx_wildwood", label: "Walk the Wildwood Trail" },
      { type: "visit", area: "pdx_witch_castle", label: "Reach the Witch's Castle" },
    ],
    rewards: { xp: 70, scrap: 10, items: ["hide_vest"] },
  },
  pdx_herbs_for_the_clinic: {
    id: "pdx_herbs_for_the_clinic", title: "Herbs for the Clinic", giver: "pdx_medic",
    offer: "The medic shows you an empty jar. \"I'm out of yarrow, out of everything. Bring me three bundles of medicinal herbs. Forest Park's full of them, and so are the old gardens. 'search for medicine' where things grow.\"",
    reminder: "\"Three bundles of herbs. Forest Park, Hoyt Arboretum, the gardens.\"",
    complete: "\"Bless you. That's a week of poultices. Take these, you'll need them more than you think.\"",
    objectives: [{ type: "collect", template: "medicinal_herbs", count: 3, label: "Bring the medic three bundles of medicinal herbs" }],
    rewards: { xp: 50, items: ["bandage", "bandage", "bandage"] },
  },
  pdx_fish_for_the_moorage: {
    id: "pdx_fish_for_the_moorage", title: "Fish for the Moorage", giver: "pdx_skipper",
    offer: "\"Nets came up torn and the smokehouse is empty. Catch me three fish, any kind. You'll want line and patience; the slough and the Columbia shore are best.\"",
    reminder: "\"Three fish. 'fish' where there's water. Line helps.\"",
    complete: "\"Now that's supper for six families. You're welcome on the moorage any time.\"",
    objectives: [{ type: "collect", template: "fish", count: 3, label: "Bring the skipper three fish" }],
    rewards: { xp: 50, scrap: 12, items: ["fishing_line"] },
  },
  pdx_voices_on_the_hill: {
    id: "pdx_voices_on_the_hill", title: "Voices on the Hill", giver: "pdx_radio_operator",
    offer: "\"I need ears up high. Go to Council Crest, the highest point in the city, and find the old relay shack under the towers. Then climb Mount Tabor too: from both, I can triangulate whoever keeps broadcasting at midnight.\"",
    reminder: "\"Council Crest, and the top of Mount Tabor. The high places.\"",
    complete: "\"Got a fix. Whoever it is, they're east, past Gresham, up toward the mountain. Someone's alive out there with a big transmitter. Good work.\"",
    objectives: [
      { type: "visit", area: "pdx_council_crest", label: "Reach the towers on Council Crest" },
      { type: "visit", area: "pdx_tabor_summit", label: "Reach the summit of Mount Tabor" },
    ],
    rewards: { xp: 80, items: ["flashlight", "backpack"], flags: ["heard_the_broadcast"] },
  },
  pdx_rook: {
    id: "pdx_rook", title: "The Kingpin of the Coliseum", giver: "pdx_steward", requires: ["pdx_tunnel_rats"],
    offer: "The steward lowers their voice. \"The Rust Gang answers to one boss, Rook, who sits in the Coliseum at the Rose Quarter. Take Rook down and the gang falls apart for a while. Don't you dare go alone.\"",
    reminder: "\"Rook's in the Coliseum, at the Rose Quarter. Bring a group.\"",
    complete: "The steward stares, then laughs out loud. \"Rook? Really? The whole Square eats well tonight. This is yours, from all of us.\"",
    objectives: [{ type: "kill", template: "pdx_rust_boss", count: 1, label: "Defeat Kingpin Rook in the Coliseum" }],
    rewards: { xp: 200, scrap: 40, items: ["riot_vest"], flags: ["rook_defeated"] },
  },
  pdx_tubes_for_the_tower: {
    id: "pdx_tubes_for_the_tower", title: "Tubes for the Tower", giver: "pdx_radio_operator", requires: ["pdx_voices_on_the_hill"],
    returnTo: "Talk to the radio operator in the airport control tower ('talk operator').",
    offer: "\"My big transmitter eats vacuum tubes. Two more and I can answer that broadcast. Old amps, old transmitters: try the music hall on Mississippi, and the relay shack on Council Crest.\"",
    reminder: "\"Two vacuum tubes. The music hall's amps, the relay shack, old radios anywhere.\"",
    complete: "\"Warming up... there. Carrier's up. For the first time in ten years, Portland's talking back. Take these, you've earned them.\"",
    objectives: [{ type: "collect", template: "pdx_vacuum_tube", count: 2, label: "Bring the operator two vacuum tubes" }],
    rewards: { xp: 90, scrap: 15, items: ["pdx_rain_shell", "pdx_transit_map"], flags: ["portland_on_the_air"] },
  },
  pdx_swarm_on_the_roof: {
    id: "pdx_swarm_on_the_roof", title: "A Swarm on the Roof", giver: "pdx_beekeeper",
    returnTo: "Talk to the beekeeper on Alberta Street ('talk beekeeper').",
    offer: "\"A swarm left my hives and settled on the roof garden of Montgomery Park, in Northwest. Climb up and coax it into the empty hive box there. Slowly. Gently. They're only scared.\"",
    reminder: "\"The roof of Montgomery Park. 'use swarm' to coax them into the box. Slowly.\"",
    complete: "\"The queen's safe. The girls will settle. Here: the best of last summer's honey, and a salve for any stings.\"",
    objectives: [
      { type: "visit", area: "pdx_montgomery_roof", label: "Climb to the roof of Montgomery Park" },
      { type: "world_flag", flag: "pdx_swarm_boxed", label: "Coax the swarm into the hive box ('use swarm')" },
    ],
    rewards: { xp: 60, items: ["pdx_honey", "pdx_honey", "pdx_salve"] },
  },
  pdx_last_picture_show: {
    id: "pdx_last_picture_show", title: "The Last Picture Show", giver: "pdx_projectionist",
    returnTo: "Talk to the projectionist at the Bagdad Theater ('talk projectionist').",
    offer: "\"I have the middle of The Goonies but not the start or the end! One reel was in the projection booth of the Hollywood Theatre, up Sandy. The other went to the old cinema in Lloyd Center. Bring me both and Friday we show the whole film.\"",
    reminder: "\"Two reels: the Hollywood Theatre's booth, and the cinema at Lloyd Center. 'search' them.\"",
    complete: "\"The whole film! Friday night, the entire boulevard is coming. You're in the front row, forever. Here, for your trouble.\"",
    objectives: [
      { type: "collect", template: "pdx_film_reel", count: 1, label: "Find the first Goonies reel (Hollywood Theatre)" },
      { type: "collect", template: "pdx_film_reel_two", count: 1, label: "Find the second Goonies reel (Lloyd Center)" },
    ],
    rewards: { xp: 90, scrap: 20, items: ["pdx_coffee", "pdx_coffee", "pdx_hatchet"], flags: ["bagdad_front_row"] },
  },
  pdx_lone_fir_lantern: {
    id: "pdx_lone_fir_lantern", title: "The Lantern at Lone Fir", giver: "pdx_caretaker",
    returnTo: "Talk to the caretaker at Lone Fir Cemetery ('talk caretaker').",
    offer: "\"Grave robbers dig here at night, for rings and gold teeth. Drive two of them off, and light the lantern at the gate, so the rest know someone is watching.\"",
    reminder: "\"Drive off two robbers, and 'light lantern' at the gate. You'll need fire.\"",
    complete: "\"The dead thank you, in their way. So do I. This was buried with a man who'd want it used: take it.\"",
    objectives: [
      { type: "kill", template: "raider", count: 2, label: "Drive off two grave robbers" },
      { type: "world_flag", flag: "pdx_lone_fir_lit", label: "Light the lantern at Lone Fir's gate ('light lantern')" },
    ],
    rewards: { xp: 80, scrap: 10, items: ["pdx_machete"] },
  },
  pdx_steel_for_the_forge: {
    id: "pdx_steel_for_the_forge", title: "Steel for the Forge", giver: "pdx_smith",
    returnTo: "Talk to the smith in Kenton ('talk smith').",
    offer: "\"Two lengths of pipe and one of wire. Good steel's scarce. Bring it, and I'll make you something worth carrying.\"",
    reminder: "\"Two pipe. One wire.\"",
    complete: "The smith works the steel all afternoon and hands you a red-headed fire axe, still warm. \"Doors, wood, skulls. In that order, I hope.\"",
    objectives: [
      { type: "collect", template: "pipe", count: 2, label: "Bring the smith two lengths of pipe" },
      { type: "collect", template: "wire", count: 1, label: "Bring the smith a length of wire" },
    ],
    rewards: { xp: 60, items: ["pdx_fire_axe"] },
  },
  pdx_sauvie_raccoons: {
    id: "pdx_sauvie_raccoons", title: "Raccoons in the Corn", giver: "pdx_farmer",
    returnTo: "Talk to the farmer on Sauvie Island ('talk farmer').",
    offer: "\"Raccoons. In the corn, the hen house, my kitchen. Deal with three of them and the rest will get the message.\"",
    reminder: "\"Three raccoons. They're bold at dusk.\"",
    complete: "\"Ha! Quiet hen house. Here, take some of the summer with you.\"",
    objectives: [{ type: "kill", template: "raccoon", count: 3, label: "Deal with three raccoons" }],
    rewards: { xp: 50, items: ["pdx_marionberry_jam", "pdx_marionberry_jam", "pdx_hazelnuts"] },
  },
  pdx_hides_for_winter: {
    id: "pdx_hides_for_winter", title: "Hides for Winter", giver: "pdx_farmer", requires: ["pdx_sauvie_raccoons"],
    returnTo: "Talk to the farmer on Sauvie Island ('talk farmer').",
    offer: "\"Winter's coming and we need hides for coats and boots. Go up to Sturgeon Lake where the elk graze, and bring me two hides. Take only what you need from the herd.\"",
    reminder: "\"Two hides. Sturgeon Lake. Hunt, then 'skin'.\"",
    complete: "\"Good, clean work. This was my father's: he'd want it hunting again.\"",
    objectives: [
      { type: "visit", area: "pdx_sauvie_lake", label: "Go to Sturgeon Lake" },
      { type: "collect", template: "hide", count: 2, label: "Bring the farmer two hides" },
    ],
    rewards: { xp: 90, items: ["pdx_compound_bow", "pdx_arrow", "pdx_arrow", "pdx_arrow", "pdx_arrow", "pdx_arrow", "pdx_arrow"] },
  },
  pdx_grotto_syrup: {
    id: "pdx_grotto_syrup", title: "Syrup for the Winter Coughs", giver: "pdx_grotto_keeper",
    returnTo: "Talk to the keeper at the Grotto ('talk keeper').",
    offer: "\"Every winter I make elderberry syrup for the camps' coughs. I need a jar of honey from the beekeeper on Alberta, and two bundles of herbs.\"",
    reminder: "\"A jar of Alberta honey, and two bundles of herbs.\"",
    complete: "\"Bless you. The camps will cough a little less this winter. Take the first bottles.\"",
    objectives: [
      { type: "collect", template: "pdx_honey", count: 1, label: "Bring the keeper a jar of honey" },
      { type: "collect", template: "medicinal_herbs", count: 2, label: "Bring the keeper two bundles of herbs" },
    ],
    rewards: { xp: 60, items: ["pdx_elderberry_syrup", "pdx_elderberry_syrup", "pdx_salve"] },
  },
  pdx_grain_for_the_tanks: {
    id: "pdx_grain_for_the_tanks", title: "Grain for the Tanks", giver: "pdx_brewer",
    returnTo: "Talk to the brewer at the Brewery Blocks ('talk brewer').",
    offer: "\"Three sacks of grain and I can fill the tanks again. Barley, wheat, anything. The Sauvie farmers grow it; the warehouses hide it.\"",
    reminder: "\"Three sacks of grain! Farms, warehouses, old bakeries.\"",
    complete: "\"Ha! The tanks will sing by Sunday. Your first growler's on me. Every growler's on me.\"",
    objectives: [{ type: "collect", template: "grain", count: 3, label: "Bring the brewer three sacks of grain" }],
    rewards: { xp: 50, items: ["pdx_hard_cider", "pdx_hard_cider", "pdx_coffee"], flags: ["brewery_regular"] },
  },
  pdx_fish_for_the_broth: {
    id: "pdx_fish_for_the_broth", title: "Fish for the Broth", giver: "pdx_cart_cook",
    returnTo: "Talk to the cook on Mississippi Avenue ('talk cook').",
    offer: "\"Two fish. The broth wants fish. River's south-west, the slough's up north.\"",
    reminder: "\"Two fish. Not carp.\"",
    complete: "\"Smell that? That's the best broth on the street. Eat. Eat!\"",
    objectives: [{ type: "collect", template: "fish", count: 2, label: "Bring the cook two fish" }],
    rewards: { xp: 40, scrap: 6, items: ["pdx_cart_noodles", "pdx_cart_noodles"] },
  },
  pdx_road_captain: {
    id: "pdx_road_captain", title: "The Road Captain", giver: "pdx_smith", requires: ["pdx_steel_for_the_forge"],
    returnTo: "Talk to the smith in Kenton ('talk smith').",
    offer: "\"Rust Gang's road captain, Vee, runs the old raceway west of Vanport. Races scrap cars, takes travellers' boots. Shoots from behind the barriers. Bring friends and take cover. End it.\"",
    reminder: "\"Vee. The raceway west of Vanport. Shotgun. Use the cars for cover.\"",
    complete: "The smith nods, once. \"Good. I made something for this. For you.\"",
    objectives: [{ type: "kill", template: "pdx_road_captain", count: 1, label: "Defeat Road Captain Vee at the raceway" }],
    rewards: { xp: 150, scrap: 30, items: ["pdx_welding_leathers", "pdx_throwing_knife", "pdx_throwing_knife"], flags: ["raceway_freed"] },
  },
  pdx_raceway_parts: {
    id: "pdx_raceway_parts", title: "Spark Plugs from the Pits", giver: "pdx_curator", requires: ["pdx_copper_for_the_hall"],
    returnTo: "Talk to the curator at OMSI ('talk curator').",
    offer: "\"An engine! We have a truck engine that would run on the turbine's spare current, if only I had spark plugs. The raceway's parts room will have boxes of them, but the Rust Gang holds it.\"",
    reminder: "\"Spark plugs, from the raceway's pit garage, west of Vanport.\"",
    complete: "\"New plugs! Oh, she'll turn over now. Here, from the workshop: you'll want a light and a fat purse.\"",
    objectives: [
      { type: "visit", area: "pdx_pit_garage", label: "Get into the raceway's pit garage" },
      { type: "collect", template: "pdx_spark_plugs", count: 1, label: "Bring the curator a box of spark plugs" },
    ],
    rewards: { xp: 80, scrap: 25, items: ["flashlight"] },
  },
  pdx_arena_champion: {
    id: "pdx_arena_champion", title: "Champion of the Pitch", giver: "pdx_arena_master",
    returnTo: "Talk to the arena master at Providence Park ('talk master').",
    offer: "\"Three bouts on the pitch. Fair fights, no blades, no guns. Win three and I'll cut you a log slab, like Timber Joey did for every goal.\"",
    reminder: "\"Three wins. Go down onto the pitch and pick a fighter.\"",
    complete: "The arena master fires up a hand saw, cuts a slab from a log, and brands it while the stands roar. \"Champion!\"",
    objectives: [{ type: "kill", template: "pdx_pit_fighter", count: 3, label: "Beat three pit fighters on the pitch" }],
    rewards: { xp: 100, scrap: 30, items: ["pdx_log_slab"], flags: ["arena_champion"] },
  },
  pdx_diesel_for_the_tug: {
    id: "pdx_diesel_for_the_tug", title: "Diesel for the Tug", giver: "pdx_skipper", requires: ["pdx_fish_for_the_moorage"],
    returnTo: "Talk to the skipper at the floating homes ('talk skipper').",
    offer: "\"The tug's tanks are dry. There's still fuel in the tank farm past Linnton, under the hills, but the Rust Gang has riflemen up on the tanks. Climb a tank, get the lie of the place, and bring me two cans.\"",
    reminder: "\"Two cans of fuel. The tank farm south of Linnton. Riflemen on the tanks: keep your head down.\"",
    complete: "The skipper pours the diesel in, cranks, and the old tug coughs and roars. \"Ha! She lives! You ride free on my skiffs, forever.\"",
    objectives: [
      { type: "visit", area: "pdx_tank_top", label: "Climb a tank at the tank farm" },
      { type: "collect", template: "fuel_can", count: 2, label: "Bring the skipper two cans of fuel" },
    ],
    rewards: { xp: 110, scrap: 20, items: ["pdx_smoked_salmon", "pdx_smoked_salmon"], flags: ["free_skiff"] },
  },
  pdx_bigfoot: {
    id: "pdx_bigfoot", title: "Footprints on the Wildwood", giver: "pdx_curio_keeper",
    returnTo: "Talk to the curio keeper at the Peculiarium ('talk collector').",
    offer: "\"Footprints! Enormous ones, on the Wildwood Trail, in the mud by the creek. Take plaster, or just take the cast someone's already made, and bring it to me. Proof, at last. Or a very good joke. Either is priceless.\"",
    reminder: "\"The footprints on the Wildwood Trail. A cast, please. Plaster, mud, proof!\"",
    complete: "The keeper holds the cast up to the light, tears in their eyes. \"Eighteen inches. EIGHTEEN. Take these, and tell no one. Tell everyone!\"",
    objectives: [{ type: "collect", template: "pdx_bigfoot_cast", count: 1, label: "Bring the keeper a cast of the Wildwood footprints" }],
    rewards: { xp: 60, scrap: 15, items: ["pdx_throwing_knife", "pdx_throwing_knife", "pdx_record"], flags: ["believer"] },
  },
  pdx_wetland_census: {
    id: "pdx_wetland_census", title: "The Wetland Census", giver: "pdx_warden",
    returnTo: "Talk to the warden at Smith and Bybee Wetlands ('talk warden').",
    offer: "\"I count everything that lives on the wetlands, every year. I can't get to them all. Walk to Kelley Point, the Columbia Slough, Oaks Bottom and Sturgeon Lake on Sauvie Island, and tell me what you saw.\"",
    reminder: "\"Kelley Point, the Columbia Slough, Oaks Bottom, Sturgeon Lake. Look, listen, come back.\"",
    complete: "The warden writes fast as you talk. \"Herons up. Beavers up. Elk on the island. It's working. It's all coming back.\"",
    objectives: [
      { type: "visit", area: "pdx_kelley_point", label: "Survey Kelley Point" },
      { type: "visit", area: "pdx_columbia_slough", label: "Survey the Columbia Slough" },
      { type: "visit", area: "pdx_oaks_bottom", label: "Survey Oaks Bottom" },
      { type: "visit", area: "pdx_sauvie_lake", label: "Survey Sturgeon Lake" },
    ],
    rewards: { xp: 120, scrap: 15, items: ["pdx_rain_shell", "medicinal_herbs", "medicinal_herbs"] },
  },
  pdx_otter_poachers: {
    id: "pdx_otter_poachers", title: "The Otter Poachers", giver: "pdx_warden", requires: ["pdx_wetland_census"],
    returnTo: "Talk to the warden at Smith and Bybee Wetlands ('talk warden').",
    offer: "\"Someone's killing the otters for pelts. Rust Gang crossbowmen, working the lakes and the tank farm. They shoot from the reeds. Stop two of them.\"",
    reminder: "\"Two of the crossbowmen. They're in the reeds and at the tank farm. They shoot first.\"",
    complete: "The warden takes the otter pelts from you without a word, and buries them under a cottonwood. Then: \"Take my spare. You've earned it.\"",
    objectives: [{ type: "kill", template: "pdx_rust_archer", count: 2, label: "Stop two Rust Gang crossbowmen" }],
    rewards: { xp: 120, items: ["pdx_crossbow", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt", "pdx_bolt"] },
  },
};

/** Add Portland's templates and quests to the shared catalogs (idempotent). */
export function registerPortlandContent(): void {
  for (const [id, t] of Object.entries(PORTLAND_TEMPLATES)) if (!TEMPLATES[id]) TEMPLATES[id] = t;
  for (const [id, q] of Object.entries({ ...PORTLAND_QUESTS, ...STORY_QUESTS })) if (!QUESTS[id]) QUESTS[id] = q;
  for (const [id, p] of Object.entries(PORTLAND_PLOTS)) if (!PLOTS[id]) PLOTS[id] = p;
  // Whatever the gang is up to, killing its boss changes everything.
  const gang = PLOTS.rust_gang!;
  if (!gang.stages.leaderless) {
    for (const st of Object.values(gang.stages)) st.next.push({ to: "leaderless", when: { type: "count", event: "death", template: "pdx_rust_boss", count: 1 } });
    Object.assign(gang.stages, RUST_GANG_STAGES);
  }
  for (const [id, t] of Object.entries(PORTLAND_ITEMS)) if (!TEMPLATES[id]) TEMPLATES[id] = t;
  for (const r of PORTLAND_RECIPES) if (!RECIPES.some((x) => x.id === r.id)) RECIPES.push(r);
  for (const [id, c] of Object.entries(PORTLAND_CHARACTERS)) if (!CHARACTERS[id]) CHARACTERS[id] = c;
}

// Portland's people and animals: NPC templates and local quests. Registered into the shared
// catalogs (TEMPLATES, QUESTS) when the world loads, so engine code doesn't change.

import { TEMPLATES, type Template } from "../../engine/content";
import { QUESTS, type QuestDef } from "../../engine/quests";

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
    attrs: { sells: ["bandage", "medicinal_herbs", "rag", "water_bottle"], quests: ["pdx_herbs_for_the_clinic"] },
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
    attrs: { sells: ["fish", "fishing_line", "rope", "tarp"], quests: ["pdx_fish_for_the_moorage"] },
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
    attrs: { quests: ["pdx_voices_on_the_hill"] },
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
    attrs: { sells: ["wild_greens", "medicinal_herbs", "matches", "rag"] },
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
    attrs: { weight: 75 },
  },
  pdx_rust_boss: {
    kind: "npc", name: "Kingpin Rook of the Rust Gang", keywords: ["rook", "kingpin", "boss", "raider", "rust", "gang"],
    desc: "Huge, in plate armor beaten from road signs, a crown of welded bolts on a shaved head. The Rust Gang's boss holds court from a scrap-metal throne. You'll want friends for this.",
    stats: stats(40, 17, 11, 16, 12),
    npc: {
      temper: "aggressive", role: "raider", attack: { damage: "1d10", verb: "brings a sign-post maul down on", styles: ["bash"] },
      talk: ["\"You're standing in my hall. That's a toll.\"", "\"Rust never sleeps. Neither do I.\""],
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
    attrs: { quests: ["pdx_copper_for_the_hall", "pdx_go_by_train"] },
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
    rewards: { xp: 40, scrap: 8, items: ["tarp"] },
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
    rewards: { xp: 50, scrap: 10, items: ["fishing_line"] },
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
};

/** Add Portland's templates and quests to the shared catalogs (idempotent). */
export function registerPortlandContent(): void {
  for (const [id, t] of Object.entries(PORTLAND_TEMPLATES)) if (!TEMPLATES[id]) TEMPLATES[id] = t;
  for (const [id, q] of Object.entries(PORTLAND_QUESTS)) if (!QUESTS[id]) QUESTS[id] = q;
}

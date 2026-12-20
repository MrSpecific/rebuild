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
  heron: {
    kind: "npc", name: "a great blue heron", keywords: ["heron", "bird", "crane"],
    desc: "Tall, grey-blue and patient, standing on one leg in the shallows. Portland's city bird.",
    stats: stats(3, 4, 14, 6, 6),
    npc: { temper: "passive", role: "prey", skittish: true },
    attrs: { yields: { raw_meat: 1, feather: 3 } },
  },

  // ---------- People: the hubs' organisers, who give Portland's quests ----------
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
    attrs: { quests: ["pdx_fountain_run", "pdx_tunnel_rats"] },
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
};

/** Add Portland's templates and quests to the shared catalogs (idempotent). */
export function registerPortlandContent(): void {
  for (const [id, t] of Object.entries(PORTLAND_TEMPLATES)) if (!TEMPLATES[id]) TEMPLATES[id] = t;
  for (const [id, q] of Object.entries(PORTLAND_QUESTS)) if (!QUESTS[id]) QUESTS[id] = q;
}

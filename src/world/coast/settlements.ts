import type { AreaDef } from "../../engine/types";
import type { Template } from "../../engine/content";
import { PRONOUNS } from "../../engine/pronouns";
import { person } from "../portland/characters";
import type { NorthWay } from "../north/ways";
import { COAST_AREAS } from "./rooms";
import { SOUTH_AREAS } from "./south";

/** Fictional post-collapse communities beside real landmarks, not real inhabited sea stacks. */
export const ROCK_SETTLEMENTS = [
  { id: "or_needle_roost", shore: "or_cannon_beach", name: "Needle Roost", station: "9437540", threshold: 0.65,
    desc: "Six cabins crowd a raised shelf near Cannon Beach, their roofs tied down with fishing cable. Nets dry on a rail facing Haystack Rock. Every bit of flat ground has a purpose: even the gap under the stairs holds boxes of seedlings.",
    npc: "or_roost_mara", person: "Mara Chen", pronouns: "she/her", look: "A woman with wind-reddened cheeks, black hair pinned under a wool cap, and a sailmaker's palm strapped over one hand.",
    voice: "Practical and gently teasing; notices how things are made.", job: "mending sails and keeping the Roost's roofs tied down",
    past: "I made theatre scenery in Portland. Then I learned what wind does to a wall that only looks solid. These cabins are my second attempt.",
    want: "replace the fraying roof lashings before another gale", fear: "a roof coming loose while people sleep",
    secret: "I kept one painted theatre door. It's on my cabin. Makes this place feel less temporary.",
    ask: "Why put gardens under the stairs?", answer: "Wind protection. And nobody steps on them there. If we get six onions out of those boxes, I'll call it a harvest.",
    place: "the beach at Cannon Beach", hello: "Hold this corner a moment. Thanks. Now, what did you need?", warm: "Mara sets the sail aside. \"I've time for you. Sit where the canvas blocks the wind.\"", cold: "Keep clear of the lines, please.",
    goods: ["rope", "rag", "jerky"] },
  { id: "or_proposal_steps", shore: "or_neskowin", name: "Proposal Steps", station: "9437540", threshold: 0.55,
    desc: "A stairway of mismatched boards climbs an outcrop near Proposal Rock. Three households share its upper shelf, with driftwood screens around their doors. Children's boots hang upside down beside a communal stove; a slate records whose turn it is to carry water.",
    npc: "or_steps_ellis", person: "Ellis Reed", pronouns: "they/them", look: "A broad-shouldered person in a patched green coat, with close-cropped curls and a pencil tucked behind one ear.",
    voice: "Patient, thoughtful, with the occasional schoolteacher's dry aside.", job: "teaching the settlement's children and keeping its water rota",
    past: "I taught primary school in Lincoln City. We started classes here because the children needed something predictable. So did I.",
    want: "collect paper for lessons", fear: "someone crossing alone without checking the water",
    secret: "I still mark the holidays on the slate. Nobody knows what day it is, but they like having something to look forward to.",
    ask: "What do you teach out here?", answer: "Reading first. Knots second. Arithmetic when we divide the food. The children have very strong opinions about fractions.",
    place: "the creek mouth at Neskowin", hello: "Come up. Mind the third step; it always wants the last word.", warm: "Ellis pulls a stool into the shelter. \"You've arrived between lessons. Good timing.\"", cold: "We can talk down by the steps.",
    goods: ["paper", "rag", "canned_food"] },
  { id: "or_seal_shelf", shore: "or_seal_rock", name: "Seal Shelf", station: "9435380", threshold: 0.6,
    desc: "Smoke escapes through the lid of a converted fish smoker on this rocky shelf. The houses are small and set behind a wall of salvaged stone, with a shared kitchen in the lee. Strips of cloth on a line mark repairs waiting for a dry afternoon.",
    npc: "or_shelf_jo", person: "Jo Alvarez", pronouns: "she/her", look: "A stocky woman with brown skin, a silver braid and an apron rubbed shiny where she wipes her hands.",
    voice: "Warm but direct; food is work, hospitality and memory.", job: "smoking fish and running Seal Shelf's shared kitchen",
    past: "My sister and I had a lunch counter in Newport. She went inland. I stayed with the boats. We send letters whenever a trader is going her way.",
    want: "keep enough salt for the next catch", fear: "losing a batch of food to damp",
    secret: "Her last letter was two winters ago. I keep cooking enough for one more person. Silly, I know.",
    ask: "Can I use the kitchen?", answer: "Of course. The stove's for everyone. Bring your ingredients, cook what you need, and leave the surface clean. Salt's worth bringing if you find some.",
    place: "the sheltered beach at Seal Rock", hello: "If you're hungry, say so. If you're just curious, keep your fingers off the drying racks.", warm: "Jo wipes a bench. \"Here. You're out of the draught on this side.\"", cold: "We don't waste food here. Or time.",
    goods: ["sea_salt", "fish", "canned_food"] },
  { id: "or_coquille_perch", shore: "or_coquille_point", name: "Coquille Perch", station: "9432780", threshold: 0.7,
    desc: "Timber houses stand on pilings bolted into an inshore rock shelf. A narrow work deck holds a half-repaired skiff and a forest of clamps. Farther out, the seabird rocks are left alone; the settlement's windows face back toward Bandon and the river mouth.",
    npc: "or_perch_daniel", person: "Daniel Okafor", pronouns: "he/him", look: "A lean Black man with grey at his temples, a leather tool roll and wood shavings caught in his sweater.",
    voice: "Quiet, precise, amused by grand plans that ignore small repairs.", job: "repairing skiffs and maintaining the Perch's landing",
    past: "Cabinetmaker, originally. Boats were supposed to be my retirement. Turns out they leak more than wardrobes and pay less.",
    want: "find sound planks for the skiff", fear: "a rotten board mistaken for a sound one",
    secret: "I built that skiff for my son. He prefers walking. I tell everyone it's a commission.",
    ask: "How do you keep the landing open?", answer: "Repair the little failures before they join up. The communal boat stays on the landing line. You can use it when the foot crossing's under water; leave it secured at the other end.",
    place: "the boardwalk in Bandon", hello: "There's a dry place to sit, if you move those clamps first.", warm: "Daniel puts down his plane. \"Good to see a familiar face.\"", cold: "Watch your hands. Those tools are sharp.",
    goods: ["plank", "rope", "scrap"] },
  { id: "or_battle_roost", shore: "or_port_orford", name: "Battle Rock roost", station: "9431647", threshold: 0.6,
    desc: "A group of shingled huts occupies an inshore outcrop beside Battle Rock. Residents haul supplies up a rebuilt stair and lower boats into a narrow landing channel. Inside a windbreak, a radio aerial rises over a kitchen roof patched with flattened tins.",
    npc: "or_roost_samir", person: "Samir Haddad", pronouns: "he/him", look: "A man with olive skin and a greying beard, wearing an old headset around his neck and a knitted vest over his oilskins.",
    voice: "Careful listener, conversational rather than military; likes knowing where people are headed.", job: "repairing radios and relaying messages along the coast",
    past: "I installed telephone exchanges. People remember the wires. I remember how relieved they sounded when a call finally went through.",
    want: "keep contact with the southern landings", fear: "a missing traveller with nobody expecting them",
    secret: "Sometimes I listen after everyone's gone to bed. No message to send. I just like hearing that somebody else is awake.",
    ask: "Where would you send a traveller south?", answer: "Humbug first, then Ophir and Gold Beach. Whaleshead has another rock settlement beyond that. Tell someone where you're headed before you leave.",
    place: "the boat-hauling dock at Port Orford", hello: "Come in out of the wind. I can hear you better here.", warm: "Samir takes off the headset. \"This can wait a minute. How have you been?\"", cold: "Keep it brief. I'm listening for a call.",
    goods: ["scrap", "rope", "canned_food"] },
  { id: "or_whaleshead_nook", shore: "or_whaleshead", name: "Whaleshead Nook", station: "9431647", threshold: 0.55,
    desc: "Four small homes huddle behind an inshore rock ridge, with nets suspended over barrels and a weathered bench facing the trees. A bell hangs above the landing. Someone has made a little greenhouse from mismatched windows and carefully labelled every seed tray.",
    npc: "or_nook_ren", person: "Ren Baptiste", pronouns: "they/them", look: "A slight person with dark brown skin, long locs tied in a scarf and soil worked into the cuffs of a yellow raincoat.",
    voice: "Easygoing until plants are threatened; specific, observant, fond of small successes.", job: "raising seedlings and trading them with Brookings gardeners",
    past: "I worked in a nursery outside Brookings. Everyone wanted tropical plants. Now everyone wants potatoes. I like this version of the job better.",
    want: "get more sound glass for the greenhouse", fear: "salt spray getting into the seed trays",
    secret: "There's one completely useless flower in the greenhouse. I've kept it alive through three winters. Don't tell me to plant something edible there.",
    ask: "Where can I go from here?", answer: "Harris Beach is south along the road, then Brookings and the Chetco harbour. If you're staying here, the kitchen stove is shared. Close the greenhouse door behind you.",
    place: "the campground above Harris Beach", hello: "Wipe the salt off your boots before you come near the seedlings. Then you're welcome.", warm: "Ren shifts a seed tray off the bench. \"Saved you the dry seat.\"", cold: "Stay this side of the greenhouse, please.",
    goods: ["wild_greens", "potato", "rag"] },
] as const;

/** What the landing on the mainland side looks like, by settlement. */
const LANDINGS: Record<(typeof ROCK_SETTLEMENTS)[number]["id"], string> = {
  or_needle_roost: "Fishing cable as thick as a thumb runs from a post on the beach out to Needle Roost, with a skiff clipped to it. The post has been wrapped in old sailcloth where the cable rubs. You haul yourself over, hand by hand.",
  or_proposal_steps: "The creek has cut a little harbor behind the beach, and the skiff to Proposal Steps sits in it on a guide line. Somebody has painted MIND THE GAP on the plank you board by. People pull it across from either end.",
  or_seal_shelf: "You can smell Seal Shelf's smokehouse from here, across the channel. The boat landing is a flat rock with an iron ring in it, and a skiff on a guide line that people haul over from either side.",
  or_coquille_perch: "Everything about this landing has been planed, pegged and oiled. A skiff rides on a guide line between two square posts, and the line goes out across the channel to Coquille Perch. You pull yourself over.",
  or_battle_roost: "The channel to Battle Rock roost is only a few boat lengths wide, and it runs fast. The skiff's guide line has been doubled, and there are loops to hang on to. People haul it across from either end.",
  or_whaleshead_nook: "A gap in the shore pines comes down to a scrap of beach, a skiff and a guide line. Across the channel is the rock ridge that hides Whaleshead Nook. You haul the skiff over, and somebody hauls it back.",
};

export const ROCK_AREAS: AreaDef[] = ROCK_SETTLEMENTS.flatMap(r => {
  const mainland = [...COAST_AREAS, ...SOUTH_AREAS].find(a => a.id === r.shore)!;
  const base = { outdoor: true, region: "coast", zone: mainland.zone, source: "hand:coast", exits: [], tide: { station: r.station } };
  return [{ ...base, id: r.id, name: r.name, desc: r.desc, coords: { lat: mainland.coords!.lat, lon: mainland.coords!.lon - 0.003 },
    tide: { station: r.station, isolated: true }, environment: { terrain: "coast", elevationM: 12, heightAboveGroundM: 8, treeCover: 0.02, buildingDensity: 0.2 },
    fixtures: ["or_salvage_trunk"],
    spawns: [{ template: r.npc, max: 1, respawnMinutes: 90 }],
    scenery: [
      ...(r.id === "or_battle_roost" ? [{ name: "the radio aerial", keywords: ["radio", "aerial", "antenna"], desc: "A wire aerial runs above the kitchen. Samir carries the field set that connects to it." }] : []),
      ...(r.id === "or_whaleshead_nook" ? [{ name: "the landing bell", keywords: ["bell", "landing bell"], desc: "A brass bell hangs from a bent bracket. Its pull cord reaches the top of the landing steps.", actions: [{ verbs: ["ring"], label: "Ring the landing bell", text: "You pull the cord. The bell's clear note carries across the landing channel.", shout: "The landing bell rings from Whaleshead Nook." }] }] : []),
      { name: "the shared kitchen", keywords: ["kitchen", "stove", "cookhouse"], desc: "A maintained stove stands inside a windproof cookhouse. Residents and visitors share it, taking their own ingredients.", cooking: true },
      { name: "the drinking-water barrel", keywords: ["water", "barrel", "drinking water"], desc: "The covered barrel holds drinking water carried over or treated by the residents. A clean dipper hangs on its lid.", waterSource: { quality: "clean" } },
      { tideBoard: true, name: "the tide board", keywords: ["board", "tide board", "tides"], desc: "A board beside the steps lists the crossing conditions. Check 'tides' before leaving; the boat landing is the other way across." },
    ], finds: { easy: ["rag"], medium: ["rope"], hard: ["fish_hook"] },
  }, { ...base, id: `${r.id}_landing`, name: `${r.name}'s mainland landing`, coords: { lat: mainland.coords!.lat - 0.001, lon: mainland.coords!.lon - 0.001 },
    desc: `${LANDINGS[r.id]} The skiff is anybody's to use, whatever the tide is doing to the foot crossing, and there's no fare.`,
    environment: { terrain: "coast", elevationM: 3, treeCover: 0.02, buildingDensity: 0.02 },
    scenery: [{ name: "the communal skiff", keywords: ["skiff", "boat", "line", "landing"], desc: `The boat passage leads to ${r.name}. The skiff runs along its landing line and is shared by whoever needs to cross.` }],
  } satisfies AreaDef];
});

export const ROCK_WAYS: NorthWay[] = ROCK_SETTLEMENTS.flatMap(r => [
  { a: r.shore, b: r.id, there: `the marked low-tide crossing to ${r.name}`, back: "the low-tide crossing to the mainland", kind: "trail", extra: { tide: { station: r.station, belowM: r.threshold } } },
  { a: r.shore, b: `${r.id}_landing`, there: `down to ${r.name}'s boat landing`, back: "up from the landing to the mainland path", kind: "trail" },
  { a: `${r.id}_landing`, b: r.id, there: `the communal boat to ${r.name}`, back: "the communal boat to the mainland landing", kind: "boat" },
]);

export const ROCK_TEMPLATES: Record<string, Template> = {
  or_salvage_trunk: { kind: "item", name: "a battered salvage trunk", keywords: ["trunk", "salvage trunk"], desc: "A sea-battered trunk hauled above the spray. The residents leave unclaimed salvage here for travellers. What is taken stays taken.", fixed: true, item: { weight: 12, value: 0 }, container: { capacity: 20 }, inventory: ["rope", "rag", "fish_hook"] },
  ...Object.fromEntries(ROCK_SETTLEMENTS.map(r => [r.npc, {
  kind: "npc", name: r.person, keywords: [r.person.split(" ")[0]!.toLowerCase(), r.person.toLowerCase()], desc: r.look,
  pronouns: PRONOUNS[r.pronouns], stats: { hp: 18, maxHp: 18, str: 11, agi: 11, end: 12, wits: 14 },
  npc: { temper: "defensive", role: "survivor", moralCode: "honorable", roams: false, talk: [`"${r.hello}"`] },
  inventory: [...r.goods, ...(r.id === "or_battle_roost" ? ["ham_field_radio"] : [])], attrs: { weight: 70 },
} satisfies Template])),
};

export const ROCK_CHARACTERS = Object.fromEntries(ROCK_SETTLEMENTS.map(r => [r.npc, person({
  id: r.npc, name: r.person, templates: [r.npc], voice: r.voice,
  backstory: { summary: `${r.person} lives at ${r.name}, ${r.job}.`, past: [r.past], wants: [r.want], fears: [r.fear], secrets: [{ text: r.secret, trust: 4 }], ties: [{ who: r.name, how: r.job }] },
  hello: [`"${r.hello}"`], warm: r.warm, cold: `"${r.cold}"`, pastAsk: "What brought you here?", past: `"${r.past}"`,
  secretAsk: "Is there something you miss?", secretTrust: 4, quests: [],
  chat: [[r.ask, `"${r.answer}"`], ["Where do you go for a quiet hour?", `"${r.place[0]!.toUpperCase() + r.place.slice(1)}. I like having a little distance from the work. I check the tide board before going; otherwise it's the boat home."`]],
  topics: [{ keywords: ["tides", "crossing"], says: ["Check the tide board by the steps before crossing."] }, { keywords: ["work", "help"], says: [`"I'm ${r.job}. I'd like to ${r.want}."`] }],
})]));

/** Only the actual coast gets a board, not every inland room in the coast content package. */
export function withCoastalTide(a: AreaDef): AreaDef {
  const station = a.tide?.station ?? ROCK_SETTLEMENTS.find(r => r.shore === a.id)?.station
    ?? (Object.fromEntries([
      ...["or_warrenton", "or_fort_stevens", "or_lightship", "or_tongue_point"].map(id => [id, "9439040"]),
      ...["or_gearhart", "or_seaside", "or_tillamook_head", "or_ecola", "or_haystack_pools", "or_arch_cape", "or_manzanita", "or_wheeler", "or_rockaway", "or_cape_meares", "or_netarts"].map(id => [id, "9437540"]),
      ...["or_lincoln_city", "or_nye_beach", "or_yaquina_bridge"].map(id => [id, "9435380"]),
    ]) as Record<string, string>)[a.id]
    ?? ({ or_astoria_waterfront: "9439040", or_garibaldi: "9437540", or_pacific_city: "9437540", or_depoe_bay: "9435380", or_otter_rock: "9435380", or_yaquina_head: "9435380", or_newport_bayfront: "9435380", or_south_beach: "9435380", or_waldport: "9435380", or_yachats: "9435380", or_cape_perpetua: "9435380", or_heceta_head: "9435380", or_florence: "9432780", or_south_jetty: "9432780", or_dunes: "9432780" } as Record<string, string>)[a.id];
  if (!station) return a;
  const board = { tideBoard: true, name: "the tide board", keywords: ["board", "tide board", "tides"], desc: "The local crossing forecast." };
  return { ...a, tide: { ...a.tide, station }, scenery: a.scenery?.some(sc => sc.tideBoard) ? a.scenery : [...a.scenery ?? [], board] };
}

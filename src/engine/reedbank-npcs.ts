import type { Template } from "./content";
import type { EncounterHabitat } from "./npc-expansion";
import type { Backstory } from "./dialog";
import type { Skill } from "./types";
import { DEFAULT_CONFIG } from "./config";
import { REEDBANK_GEAR, REEDBANK_INGREDIENTS, REEDBANK_MEALS } from "./reedbank-catalog";

const stats = (hp: number, str: number, agi: number, end: number, wits: number) => ({ hp, maxHp: hp, str, agi, end, wits });
const skills = (levels: Partial<Record<Skill, number>>): Template["skills"] => Object.fromEntries(Object.entries(levels).map(([key, level]) => [key, { xp: DEFAULT_CONFIG.progression.skillXpStep * level * (level + 1) / 2 }]));
const history = (summary: string, past: string, want: string, fear: string): Backstory => ({ summary, past: [past], wants: [want], fears: [fear] });

export const REEDBANK_NPCS: Record<string, Template> = {
  reedbank_chandler: {
    kind: "npc", name: "a Reedbank chandler", keywords: ["reedbank chandler", "chandler", "quay trader"],
    desc: "A stock ledger hangs from a cord around their wrist. They sell the small, ordinary things that make a day beside the river possible.",
    stats: stats(19, 11, 12, 12, 15), skills: skills({ crafting: 4, survival: 5, perception: 3 }),
    npc: { role: "trader", temper: "defensive", moralCode: "honorable", threatResponse: "guard", roams: false, baseOpinion: 15, personality: { bravery: 0.6, greed: 0.4, sociability: 0.8 },
      talk: ['"List has line, lights, baskets, and warm layers. A creel leaves both hands free."', '"Umatilla is west along the causeway. The levee path southwest reaches the stilt village."', '"The cookhouse is open. Drink treated water; the river only looks clean."'],
      idle: ["checks a float against a pencilled inventory", "shields a ledger page from the wind", "straightens a row of lanterns"] },
    inventory: ["bank_handline", "marlinspike", "water_bottle"],
    attrs: { faction: "riverfolk", sells: [...Object.keys(REEDBANK_GEAR), "paracord", "fish_hook", "lamp_oil", "matches", "water_bottle"],
      backstory: history("A former ferry stores clerk supplying a working quay.", "I counted supplies for a ferry company. People noticed my work only when something was missing.", "I want no boat or walker turned back for want of a small fitting.", "Promising a supply delivery and seeing the empty road all evening.") },
  },
  net_mender: {
    kind: "npc", name: "a net mender", keywords: ["net mender", "mender", "net worker"],
    desc: "Their fingers work through knotted cord without looking. Folded smocks and stitched caps wait beside a shelf of compact repair rolls.",
    stats: stats(16, 9, 15, 11, 14), skills: skills({ crafting: 7, perception: 4 }),
    npc: { role: "trader", temper: "passive", moralCode: "peaceful", threatResponse: "flee", roams: false, baseOpinion: 20, personality: { bravery: 0.25, greed: 0.25, sociability: 0.75 },
      talk: ['"Services repair handles worn clothing. Services reinforce adds padding once."', '"A net-mending roll carries twelve uses. Repair your own equipment when you are away from town."', '"The reed cutter leaves a marked bed south of the causeway. Use a blade and leave the unmarked stand alone."'],
      idle: ["draws a knot tight with a practiced twist", "checks a seam against the light", "folds a finished cap into a neat square"] },
    inventory: ["sewing_kit", "net_mending_roll", "wool_watchcap"],
    attrs: { faction: "riverfolk", services: ["repair", "reinforce"], serviceRepairs: "apparel", sells: ["oilskin_smock", "wool_watchcap", "fishing_creel", "reed_sleeping_mat", "net_mending_roll", "sewing_kit", "sewing_thread", "fabric_patch", "paracord"],
      backstory: history("A garment worker who learned to repair the river's equipment.", "I used to hem uniforms. Nets were harder at first: every hole looked like it belonged there.", "I want an apprentice who mends their own mistakes before hiding them.", "Cold hands that stop being able to feel the thread.") },
  },
  river_cook: {
    kind: "npc", name: "a river cook", keywords: ["river cook", "quay cook", "cook"],
    desc: "Steam beads on an apron patched with sailcloth. They turn fish, dry peas, and greens into meals substantial enough for a working day.",
    stats: stats(20, 12, 11, 13, 14), skills: skills({ cooking: 7, survival: 4 }),
    npc: { role: "trader", temper: "defensive", moralCode: "honorable", threatResponse: "guard", roams: false, baseOpinion: 20, personality: { bravery: 0.6, greed: 0.2, sociability: 0.9 },
      talk: ['"Cook recipes has chowder, pea soup, and barley cakes. Services cook uses the ingredients you bring."', '"Barley and peas come in four-portion packets. A pot uses only the portion it needs."', '"The beds are above us. A warm meal and a dry night do more than most arguments."'],
      idle: ["scrapes a spoon along the pot's edge", "counts covered bowls before filling them", "sets a cloth over a cooling tray of fish cakes"] },
    inventory: ["cooking_pot", "barley_grits", "river_chowder"],
    attrs: { faction: "riverfolk", services: ["cook"], sells: [...Object.keys(REEDBANK_INGREDIENTS), ...Object.keys(REEDBANK_MEALS), "fish", "potato", "canned_corn", "onion", "carrot", "egg", "cooking_fat", "water_bottle"],
      backstory: history("A riverboat galley worker keeping the quay fed.", "My old galley rolled under my feet. This floor stays still, but I still catch every bowl before it moves.", "I want enough dry stores to feed the quay through a week of high water.", "An empty pot and a line of people pretending they are not hungry.") },
  },
  pump_keeper: {
    kind: "npc", name: "a pump keeper", keywords: ["pump keeper", "pump mechanic", "keeper"],
    desc: "A canvas tool bag rests beside polished pump fittings. Their hands are scarred, their labels meticulous, and their patience reserved for people who listen.",
    stats: stats(22, 13, 11, 14, 15), skills: skills({ crafting: 7, perception: 5, hearing: 4 }),
    npc: { role: "trader", temper: "defensive", moralCode: "pragmatic", threatResponse: "retaliate", roams: false, baseOpinion: 10, personality: { bravery: 0.65, greed: 0.35, sociability: 0.5 },
      talk: ['"Services repair fixes equipment. Services recharge fills a battery light or a radio."', '"The cellar hatch needs leverage. Bring a light down there; the return ladder is clear."', '"Two fastener packets and a coil of wire will repair the boatyard hoist. The stores sling is still hanging from it."'],
      idle: ["listens to a bearing through the end of a tool", "marks a fitting with a short pencil line", "wipes a thin film of oil from a gauge face"] },
    wield: "pipe", inventory: ["repair_kit", "wire", "flashlight"],
    attrs: { faction: "riverfolk", services: ["repair", "recharge"], sells: ["marlinspike", "river_lantern", "repair_kit", "lamp_oil", "fasteners", "wire", "rubber_sheet", "flashlight", "battery_cells", "cooking_fat"],
      backstory: history("A maintenance technician keeping the low ground livable.", "I maintained drainage pumps before anyone knew the names of the people who did it.", "I want the next flood to meet a working pump and someone trained to watch it.", "A quiet machine that should be making noise.") },
  },
  muskrat: {
    kind: "npc", name: "a bank muskrat", keywords: ["muskrat", "bank muskrat"],
    desc: "A small brown swimmer noses among the reed roots, its narrow tail drawing a line through the mud.",
    stats: stats(6, 5, 13, 7, 7), skills: skills({ hearing: 5, perception: 4, stealth: 5 }),
    npc: { role: "prey", temper: "passive", moralCode: "feral", threatResponse: "flee", skittish: true, personality: { bravery: 0.1, wanderlust: 0.6 },
      attack: { damage: "1d2", verb: "bites", styles: ["stab"] }, idle: ["turns a cut stem between its forepaws", "sniffs the bank with its whiskers twitching", "pauses with only its nose above the water"] },
    attrs: { yields: { raw_meat: 1, hide: 1 }, weight: 1.2 },
  },
  belted_kingfisher: {
    kind: "npc", name: "a belted kingfisher", keywords: ["belted kingfisher", "kingfisher"],
    desc: "A compact blue-gray bird watches the shallows from a low branch. Its crest lifts whenever something moves beneath the surface.",
    stats: stats(4, 4, 17, 6, 9), skills: skills({ hearing: 5, perception: 7, stealth: 4 }),
    npc: { role: "predator", temper: "defensive", moralCode: "feral", threatResponse: "flee", skittish: true, personality: { bravery: 0.1, wanderlust: 0.7 },
      attack: { damage: "1d2", verb: "pecks", styles: ["stab"] }, idle: ["tilts its bill toward the shallows", "shakes water from its crest", "shifts along a low branch and watches"] },
    attrs: { yields: { feather: 2, raw_meat: 1 }, weight: 0.2 },
  },
};
export const REEDBANK_HOMES: Record<string, { area: string; habitats: EncounterHabitat[]; wildlife?: number }> = {
  reedbank_chandler: { area: "rb_quay", habitats: ["settlement", "water"] },
  net_mender: { area: "rb_netshop", habitats: ["settlement", "water"] },
  river_cook: { area: "rb_cookhouse", habitats: ["settlement", "water"] },
  pump_keeper: { area: "rb_pump_house", habitats: ["industrial", "water"] },
  muskrat: { area: "rb_reedbeds", habitats: ["water", "wild"], wildlife: 4 },
  belted_kingfisher: { area: "rb_fishbank", habitats: ["water"], wildlife: 3 },
};

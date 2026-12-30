/** Authored encounters use ordinary scenery state, exits, tools, skills, and the loot picker.
 * Append to existing areas so saved spawner and scenery-action indices stay stable. */
import type { AreaDef, Exit, Scenery } from "../engine/types";

const ENCOUNTERS: Record<string, Scenery[]> = {
  fields: [{
    name: "the washed-out footbridge", keywords: ["footbridge", "bridge", "washout"], entrance: "east",
    desc: "A narrow ditch cuts off an orchard east of the fields. The footbridge is missing two boards. Repair it with planks and nails, or climb down and wrestle a fallen beam across; slipping will hurt.",
    states: [
      { when: "enc_bridge=open", desc: "A usable crossing spans the ditch. The orchard is accessible to the east.", note: "The footbridge crossing now leads east into the orchard." },
      { when: "!enc_bridge=open", desc: "Two missing boards leave a gap over the ditch. A fallen beam below offers a risky alternative to repairs.", note: "A washed-out footbridge blocks an orchard to the east. 'inspect footbridge' shows ways across." },
    ],
    actions: [
      { verbs: ["repair", "fix"], label: "Replace the missing boards", when: "!enc_bridge=open", needs: { item: "hammer" },
        materials: [{ template: "plank", qty: 2 }, { template: "nails", qty: 2 }], energy: 4, light: true,
        set: { enc_bridge: "open" }, text: "You nail two planks into place. The repaired crossing holds your weight; the orchard is reachable to the east." },
      { verbs: ["climb"], label: "Climb down and position the fallen beam", when: "!enc_bridge=open", energy: 8, light: true,
        check: { stat: "agi", skill: "athletics", dc: 13, damage: 4, retryMinutes: 5, fail: "Your footing gives way. You scramble back with scraped shins; the beam hasn't moved." },
        set: { enc_bridge: "open" }, text: "You climb into the ditch and maneuver the fallen beam into the gap. There is now a solid crossing east for everyone." },
    ],
  }],
  mall_atrium: [{
    name: "the flooded service passage", keywords: ["sluice", "service passage", "passage", "drain"], entrance: "down",
    desc: "Water covers the steps into a service alcove. A seized sluice wheel holds it back. Lubricating the mechanism is safer than forcing it.",
    states: [
      { when: "enc_sluice=open", desc: "The sluice is open. The service steps are drained and passable.", note: "Water has drained from the service steps; the alcove below is accessible." },
      { when: "!enc_sluice=open", desc: "The sluice wheel has seized. Oil or grease would free it; a prying tool could force it at the risk of a bruised hand.", note: "A flooded service passage descends beside a seized sluice. 'inspect sluice' shows the options." },
    ],
    actions: [
      { verbs: ["oil", "grease"], label: "Lubricate and open the sluice", when: "!enc_sluice=open", needs: { item: "lubricant", consume: true },
        energy: 3, light: true, set: { enc_sluice: "open" }, text: "You work lubricant into the spindle and turn the wheel. Water rushes out of the service passage, leaving the steps down clear." },
      { verbs: ["pry", "force"], label: "Force the seized wheel", when: "!enc_sluice=open", needs: { item: "pry" }, energy: 7, light: true,
        check: { stat: "str", skill: "crafting", dc: 15, damage: 3, retryMinutes: 5, fail: "The tool slips and catches your knuckles. The wheel stays stuck." },
        set: { enc_sluice: "open" }, text: "The wheel breaks free under your tool. Water drains away, exposing the service steps down." },
    ],
  }],
  under_bridge: [{
    name: "the suspicious cache", keywords: ["cache", "suspicious cache", "tin", "cord"],
    desc: "A metal tin sits in a niche, with a taut cord disappearing beneath loose masonry. Study it before reaching in, or risk pulling it free.",
    states: [
      { when: "enc_cache=done", desc: "The niche is empty and the loose masonry has settled. Nothing remains to salvage.", note: "The cache beneath the bridge has been emptied." },
      { when: "enc_cache_survey=done", desc: "You can see how the cord holds a loose brick above the tin. It can be cut safely with a blade.", note: "The suspicious cache has been examined; its snagged cord can be cut safely." },
      { when: "!enc_cache=done", desc: "A taut cord runs from a metal tin into loose masonry. Pulling blindly risks dropping a brick onto your hand.", note: "A suspicious cache is tucked into the bridge masonry. 'inspect cache' offers cautious and risky approaches." },
    ],
    actions: [
      { verbs: ["survey"], label: "Trace the cord without disturbing it", when: "!enc_cache=done,!enc_cache_survey=done", energy: 2, light: true,
        check: { stat: "wits", skill: "perception", dc: 10, retryMinutes: 5, fail: "You can't follow the cord through the rubble yet. You withdraw without touching it." },
        set: { enc_cache_survey: "done" }, text: "The cord is caught under a loose brick above the tin. Cutting it from the side will let you lift the supplies clear." },
      { verbs: ["cut", "disarm"], label: "Cut the snagged cord and recover the cache", when: "!enc_cache=done,enc_cache_survey=done", notYet: "Trace the cord first: 'survey cache'.",
        needs: { item: "blade" }, energy: 3, light: true, set: { enc_cache: "done" }, once: "area",
        give: [{ template: "bandage", qty: 2 }, { template: "radio_battery" }, { template: "canned_peaches" }],
        text: "You cut the cord from the side and lift the tin clear. The bandages, battery pack, and peaches are intact." },
      { verbs: ["pull", "open"], label: "Pull the tin free without tracing the cord", when: "!enc_cache=done", energy: 5, light: true,
        check: { stat: "agi", skill: "survival", dc: 15, damage: 5, retryMinutes: 5, fail: "A brick drops onto your hand. You pull back, leaving the tin caught in the niche." },
        set: { enc_cache: "done" }, once: "area", give: [{ template: "bandage" }, { template: "canned_peaches" }],
        text: "You snatch the tin clear as masonry falls. A battery pack and some dressings are crushed, but a bandage and a tin of peaches survive." },
    ],
  }],
  i_motel: [{
    name: "the abandoned camp", keywords: ["abandoned camp", "camp", "bedroll", "hearth"],
    desc: "A bedroll and cold hearth occupy one stripped room. An old chalk arrow points beneath the bed frame. There may be more here than the obvious scraps.",
    states: [
      { when: "enc_camp=done,enc_camp_stash=done", desc: "Both the bedroll and the hiding place beneath the hearth have been searched. No usable supplies remain.", note: "The abandoned camp and its hidden stash have been cleared." },
      { when: "enc_camp_stash=done", desc: "The hearth hiding place is empty. The bedroll still needs searching.", note: "The hidden camp stash has been recovered; the bedroll remains to be searched." },
      { when: "enc_camp_clue=done", desc: "A trail of chalk marks leads beneath the cold hearth. The loose earth can be dug out.", note: "Chalk marks in the abandoned camp reveal a hiding place beneath its cold hearth." },
      { when: "enc_camp=done", desc: "The bedroll has been emptied. Faint chalk marks still continue beneath the bed frame.", note: "The camp bedroll has been searched, but faint chalk marks suggest another hiding place." },
      { when: "!enc_camp_clue=done", desc: "A bedroll lies beside a cold hearth. Faint chalk marks continue beneath the bed frame.", note: "An abandoned camp fills a stripped motel room. 'inspect camp' shows what can be investigated." },
    ],
    actions: [
      { verbs: ["search"], label: "Search the bedroll", when: "!enc_camp=done", energy: 2, light: true, once: "area", set: { enc_camp: "done" },
        give: [{ template: "trail_mix" }, { template: "wool_scarf" }], text: "You shake out the bedroll and find trail mix and a folded wool scarf. The rest is damp stuffing." },
      { verbs: ["survey"], label: "Follow the chalk marks", when: "!enc_camp_clue=done", energy: 3, light: true,
        check: { stat: "wits", skill: "survival", dc: 11, retryMinutes: 5, fail: "The faded marks lose you among the scuffs. You need another careful look." },
        set: { enc_camp_clue: "done" }, text: "The marks loop under the bed and end at the hearth. The earth below it has been disturbed: 'dig camp'." },
      { verbs: ["dig"], label: "Uncover the hidden supplies", when: "enc_camp_clue=done,!enc_camp_stash=done", notYet: "Follow the chalk marks first: 'survey camp'.",
        needs: { item: "dig" }, energy: 4, light: true, once: "area", set: { enc_camp_stash: "done" },
        give: [{ template: "paracord" }, { template: "canned_soup" }, { template: "fish_hook", qty: 3 }],
        text: "You uncover a wrapped bundle under the hearth: paracord, soup, and fishing hooks. The hiding place is now empty." },
    ],
  }],
  warehouse: [{
    name: "the leaning shelving", keywords: ["shelving", "shelf", "rack", "leaning shelving"],
    desc: "A tall rack leans under a load of boxed hardware. It could be braced with a plank and cord, or unloaded carefully at the risk of a collapse.",
    states: [
      { when: "enc_shelf=done", desc: "The rack has been unloaded. Its remaining contents are waterlogged cardboard and broken fittings.", note: "The leaning shelving has been unloaded; no useful hardware remains." },
      { when: "!enc_shelf=done", desc: "Boxed hardware weighs down a leaning rack. Bracing it would protect both you and the contents; unloading it unsupported risks injury and broken supplies.", note: "Leaning shelving holds boxed hardware. 'inspect shelving' shows ways to recover it." },
    ],
    actions: [
      { verbs: ["brace", "repair"], label: "Brace the rack and recover the hardware", when: "!enc_shelf=done", energy: 4, light: true,
        materials: [{ template: "plank", qty: 1 }, { template: "paracord", qty: 1 }], set: { enc_shelf: "done" }, once: "area",
        give: [{ template: "scrap", qty: 8 }, { template: "wire", qty: 3 }, { template: "duct_tape", qty: 2 }],
        text: "You brace the rack and lash it steady. The boxes come down intact: scrap, wire, and two rolls of tape." },
      { verbs: ["salvage", "search"], label: "Unload the rack without bracing it", when: "!enc_shelf=done", energy: 7, light: true,
        check: { stat: "agi", skill: "crafting", dc: 14, damage: 5, retryMinutes: 5, fail: "The rack lurches and clips your shoulder. You step back before it comes down; the hardware is still out of reach." },
        set: { enc_shelf: "done" }, once: "area", give: [{ template: "scrap", qty: 5 }, { template: "wire", qty: 2 }],
        text: "You bring down the boxes just before the rack slumps. Some fittings are crushed, but you recover scrap and wire." },
    ],
  }],
};

const ROUTES: Record<string, Exit[]> = {
  fields: [{ dir: "east", to: "ditch_orchard", kind: "trail", opensWhen: "enc_bridge=open", closedMsg: "The washed-out footbridge blocks the orchard. 'inspect footbridge' for ways across." }],
  mall_atrium: [{ dir: "down", to: "mall_service_alcove", kind: "door", opensWhen: "enc_sluice=open", closedMsg: "Water blocks the service steps. 'inspect sluice' for ways to drain them." }],
};

export const ENCOUNTER_AREAS: AreaDef[] = [
  { id: "ditch_orchard", name: "Ditchside Orchard", region: "oldtown", zone: "oldtown", outdoor: true,
    desc: "Old fruit trees lean over a patch of sheltered grass, their trunks grown round the wire that once held them. A battered harvest basket lies among the roots. Nobody has pruned here in years, and the best of the fruit is out of reach.",
    environment: { terrain: "plains", treeCover: 0.5 }, tags: ["wild"], exits: [{ dir: "west", to: "fields", kind: "trail" }],
    scenery: [{ name: "the harvest basket", keywords: ["basket", "harvest basket"], desc: "Waxed packets of dried apples are tucked beneath a plastic cover.",
      states: [{ when: "enc_basket=done", desc: "The basket has been emptied." }],
      actions: [{ verbs: ["search", "open"], label: "Recover the preserved harvest", when: "!enc_basket=done", once: "area", light: true,
        set: { enc_basket: "done" }, give: [{ template: "dried_apples", qty: 3 }, { template: "tarp" }], text: "You recover three packets of dried apples and the plastic cover. Nothing remains in the basket." }] }],
  },
  { id: "mall_service_alcove", name: "Mall Service Alcove", region: "riverside", zone: "marsh", outdoor: false,
    desc: "A raised equipment case sits just above the old high-water mark, which is why anything's left of it. Below the line the paint has come off the walls in sheets. The steps go down into the dark and up to the atrium.", tags: ["shelter"],
    environment: { terrain: "urban" }, exits: [{ dir: "up", to: "mall_atrium", kind: "door" }],
    scenery: [{ name: "the equipment case", keywords: ["equipment case", "case"], desc: "A watertight case left on a high shelf. Its simple catches still work.",
      states: [{ when: "enc_case=done", desc: "The equipment case is open and empty." }],
      actions: [{ verbs: ["open", "search"], label: "Open the equipment case", when: "!enc_case=done", once: "area", light: true,
        set: { enc_case: "done" }, give: [{ template: "flashlight" }, { template: "radio_battery", qty: 2 }, { template: "wool_gloves" }],
        text: "The catches lift easily. Inside are a wind-up flashlight, two battery packs, and wool gloves." }] }],
  },
];

export function withEnvironmentalEncounters(area: AreaDef): AreaDef {
  const scenery = ENCOUNTERS[area.id], exits = ROUTES[area.id];
  return { ...area, ...(scenery ? { scenery: [...area.scenery ?? [], ...scenery] } : {}), ...(exits ? { exits: [...area.exits, ...exits] } : {}) };
}

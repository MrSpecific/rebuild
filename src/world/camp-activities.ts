/** Append-only scenery: saved action indices on existing landmarks remain unchanged. */
import type { AreaDef, Scenery } from "../engine/types";

type Part = { verb: string; label: string; tool: string; give: { template: string; qty?: number }[]; text: string };
function salvage(name: string, keywords: string[], desc: string, key: string, first: Part, second: Part): Scenery {
  return {
    name, keywords, desc: `${desc} Recover the parts separately, or strip the whole thing for scrap. Inspect it to choose.`,
    states: [
      { when: `${key}_a=taken,${key}_b=taken`, desc: "Only a stripped frame remains. The useful parts are gone.", note: `${name} has been stripped of its usable parts.` },
      { when: `${key}_a=taken`, desc: `Some parts have been removed. Inspect the remaining fittings to see what can still be recovered.` },
      { when: `${key}_b=taken`, desc: `Some parts have been removed. Inspect the remaining fittings to see what can still be recovered.` },
    ],
    actions: [first, second].map((part, i) => ({
      verbs: [part.verb], label: part.label, when: `!${key}_${i ? "b" : "a"}=taken`, needs: { item: part.tool },
      energy: 4, light: true, once: "area" as const, give: part.give, set: { [`${key}_${i ? "b" : "a"}`]: "taken" },
      text: part.text, repeatText: "Those parts have already been removed.",
      check: { stat: "wits" as const, skill: "mechanics" as const, dc: 9, fail: "The fitting won't come loose cleanly yet. You leave the part in place and adjust your grip." },
    })).concat([{
      verbs: ["strip", "salvage", "scrap", "dismantle", "break", "smash", "pry"], label: "Strip the remaining frame for scrap", when: `!${key}_scrap=taken`,
      needs: { item: "pry" }, energy: 4, light: true, once: "area", give: [{ template: "scrap", qty: 2 }],
      set: { [`${key}_a`]: "taken", [`${key}_b`]: "taken", [`${key}_scrap`]: "taken" },
      text: "You tear down the remaining frame and set two pieces of scrap aside. Any delicate parts left inside are ruined.", repeatText: "There is nothing left to strip.",
      check: { stat: "wits", skill: "mechanics", dc: 5, fail: "The frame holds. You shift the tool to another seam." },
    }]),
  };
}

export const CAMP_ACTIVITIES: Record<string, Scenery[]> = {
  rail_yard: [salvage("the discarded signal cabinet", ["signal cabinet", "discarded cabinet", "cabinet"], "A disconnected signal cabinet lies beside the track. The relay assembly and wire loom are still intact.", "salv_signal",
    { verb: "unbolt", label: "Unbolt the relay assembly", tool: "repair", give: [{ template: "copper_coil" }, { template: "fasteners" }], text: "You loosen the mounting bolts and lift out an intact copper coil. You keep the fasteners with it." },
    { verb: "cut", label: "Free the wire loom", tool: "blade", give: [{ template: "wire", qty: 3 }], text: "You cut the retaining ties and ease three usable lengths of wire out of the cabinet." })],
  mall_service_alcove: [salvage("the abandoned vending unit", ["vending unit", "abandoned vending unit", "unit"], "An empty vending unit has been dragged clear of the passage. Its panel and drive assembly could be recovered.", "salv_vending",
    { verb: "unbolt", label: "Remove the drive assembly", tool: "repair", give: [{ template: "copper_coil" }, { template: "wire" }], text: "You work the drive assembly free and separate its usable coil and wiring." },
    { verb: "detach", label: "Save the side panel", tool: "pry", give: [{ template: "metal_plate", qty: 2 }], text: "You ease the side panel away at its seams. Two flat sections are sound enough to keep." })],
  i_motel: [salvage("the collapsed linen cupboard", ["linen cupboard", "cupboard"], "A cupboard has fallen away from the wall. Its back boards are dry, and an old canvas liner is caught under a hinge.", "salv_linen",
    { verb: "unbolt", label: "Remove the back boards", tool: "hammer", give: [{ template: "plank", qty: 2 }, { template: "nails" }], text: "You work the nails out and lift two boards clear without splitting them." },
    { verb: "cut", label: "Recover the canvas liner", tool: "blade", give: [{ template: "fabric_patch", qty: 2 }], text: "You cut around the rotten edge and fold two sound canvas patches for carrying." })],
  rb_pump_cellar: [salvage("the retired transfer pump", ["transfer pump", "retired pump"], "A pump marked RETIRED has been left beneath the shelves. Its seals and pipe fittings are useful; it no longer connects to the water system.", "salv_transfer",
    { verb: "unbolt", label: "Recover the pipe fittings", tool: "repair", give: [{ template: "pipe" }, { template: "fasteners", qty: 2 }], text: "You loosen the couplings and keep a short pipe with its fasteners." },
    { verb: "cut", label: "Trim out the rubber seals", tool: "blade", give: [{ template: "rubber_sheet" }], text: "You trim around the cracked seal edges. The broad center is still flexible enough to cut replacements from." })],
  feed_store: [{
    name: "the cistern tap", keywords: ["cistern tap", "cistern", "tap"],
    desc: "The store's sealed drinking-water cistern has a leaking outlet. Replace the seal, then fit and tighten a new pipe. Inspect the tap for the work needed.",
    waterSource: { when: "works_tap=ready", quality: "clean" },
    states: [
      { when: "works_tap=ready", desc: "The outlet is dry around its seal. The public tap supplies clean cistern water.", note: "The repaired cistern tap supplies drinking water." },
      { when: "works_tap=sealed", desc: "The replacement seal is fitted. A pipe and fasteners will finish the outlet." },
    ],
    actions: [
      { verbs: ["repair", "fix"], label: "Fit a replacement seal", when: "!works_tap=sealed,!works_tap=ready", needs: { item: "blade" }, materials: [{ template: "rubber_sheet", qty: 1 }], energy: 3, light: true, set: { works_tap: "sealed" }, text: "You cut a fresh seal and seat it in the outlet. The tap still needs a sound pipe and fasteners." },
      { verbs: ["repair", "fix"], label: "Fit and tighten the outlet pipe", when: "works_tap=sealed", needs: { item: "repair" }, materials: [{ template: "pipe", qty: 1 }, { template: "fasteners", qty: 1 }], energy: 4, light: true, set: { works_tap: "ready" }, standing: { commons: 2 }, text: "You fit the pipe and tighten the coupling. Clean water runs from the tap, with no leak around the seal." },
      { verbs: ["drink", "sip"], label: "Drink from the repaired tap", when: "works_tap=ready", notYet: "The tap needs repairing before it will supply drinking water.", thirst: 35, text: "You drink from the repaired tap, then close it firmly." },
    ],
  }],
  school_courtyard: [{
    name: "the school cookstove", keywords: ["school cookstove", "cookstove", "stove"],
    desc: "A shared wood stove stands under the courtyard awning. Its firebox needs a patch and its grate needs replacing before anyone can cook on it.",
    cookingWhen: "works_stove=ready",
    states: [
      { when: "works_stove=ready", desc: "The patched stove draws cleanly. The school keeps a small cooking fire going here.", note: "The repaired school cookstove is available for cooking and brewing." },
      { when: "works_stove=patched", desc: "The firebox is patched. Wire, fasteners and a first load of firewood will put the stove back in service." },
    ],
    actions: [
      { verbs: ["repair", "fix"], label: "Patch the firebox", when: "!works_stove=patched,!works_stove=ready", needs: { item: "hammer" }, materials: [{ template: "metal_plate", qty: 1 }], energy: 4, light: true, set: { works_stove: "patched" }, text: "You shape a metal patch over the hole and work its edges tight. The old grate still needs replacing." },
      { verbs: ["repair", "fix"], label: "Fit a grate and light the stove", when: "works_stove=patched", needs: { item: "ignite" }, materials: [{ template: "wire", qty: 2 }, { template: "fasteners", qty: 1 }, { template: "firewood", qty: 2 }], energy: 4, light: true, set: { works_stove: "ready" }, standing: { commons: 2 }, text: "You fasten the new grate in place and light the first load of wood. The school has a working cookstove again." },
      { verbs: ["light", "ignite", "use"], label: "Check the cooking fire", when: "works_stove=ready", notYet: "Patch the firebox and replace the grate first.", text: "The shared fire is already burning. You can cook or brew here." },
    ],
  }],
  warehouse: [{
    name: "the broken loading walkway", keywords: ["loading walkway", "walkway", "plankwalk"], entrance: "east",
    desc: "A broken wooden walkway crosses a drainage channel to a covered loading platform east of the warehouse. Its support and decking both need replacing.",
    states: [
      { when: "works_walk=ready", desc: "The repaired walkway is firm underfoot. It leads east to the covered loading platform.", note: "The loading walkway is repaired; the platform is accessible to the east." },
      { when: "works_walk=braced", desc: "The support is braced. Two more planks and some nails will finish the decking." },
    ],
    actions: [
      { verbs: ["repair", "fix"], label: "Brace the walkway support", when: "!works_walk=braced,!works_walk=ready", needs: { item: "hammer" }, materials: [{ template: "plank", qty: 1 }, { template: "fasteners", qty: 1 }], energy: 5, light: true, set: { works_walk: "braced" }, text: "You brace the broken support and secure it to the sound timber. The gap still needs decking." },
      { verbs: ["repair", "fix"], label: "Replace the missing decking", when: "works_walk=braced", needs: { item: "hammer" }, materials: [{ template: "plank", qty: 2 }, { template: "nails", qty: 2 }], energy: 5, light: true, set: { works_walk: "ready" }, text: "You nail the decking down and test each board. The loading platform to the east is accessible now." },
    ],
  }],
};

export const ACTIVITY_AREAS: AreaDef[] = [{
  id: "loading_platform", name: "Covered Loading Platform", region: "oldtown", zone: "oldtown", outdoor: false,
  desc: "Worn timber rails run between the warehouse and the drainage channel, polished by years of freight. A broad roof covers it to the edge. A discarded packing bench sits by the wall, too heavy for anyone to have stolen.",
  tags: ["shelter", "loot:tools"], exits: [{ dir: "west", to: "warehouse" }],
  scenery: [salvage("the discarded packing bench", ["packing bench", "bench"], "The bench has sagged in the middle, but its planks and iron brackets are sound.", "salv_bench",
    { verb: "unbolt", label: "Remove the iron brackets", tool: "repair", give: [{ template: "metal_plate" }, { template: "fasteners", qty: 2 }], text: "You unbolt the brackets and flatten the soundest one into a usable plate." },
    { verb: "detach", label: "Lift the bench planks", tool: "hammer", give: [{ template: "plank", qty: 3 }], text: "You pull the old nails and stack three sound planks beside the wall." })],
}];

export function withCampActivities(area: AreaDef): AreaDef {
  const extra = CAMP_ACTIVITIES[area.id];
  return { ...area, ...(extra ? { scenery: [...area.scenery ?? [], ...extra] } : {}),
    ...(area.id === "warehouse" ? { exits: [...area.exits, { dir: "east" as const, to: "loading_platform", opensWhen: "works_walk=ready", closedMsg: "The broken loading walkway won't carry you. Inspect the walkway to see what it needs." }] } : {}),
  };
}

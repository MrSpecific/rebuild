import type { AreaDef, Scenery } from "../../engine/types";
import type { NorthWay } from "../north/ways";

/** Historic remains and explicitly fictional war wrecks. Access geometry is a game abstraction. */
export const COAST_WRECKS = [
  { id: "or_iredale_ribs", name: "The lower ribs of the Peter Iredale", shore: "or_fort_stevens", zone: "or_lower_columbia", station: "9439040", lat: 46.178, lon: -123.981, threshold: 0.45,
    desc: "The Peter Iredale's rusted bow stands above a line of broken ribs in the sand. From this lower part of the beach, you can see where the frames disappear beneath the water. There is no intact ship to enter, only fragments and the narrow spaces between them.",
    detail: "The steel frames have been scoured thin. Strands of modern fishing line catch on the lower ribs, well below the bow that visitors can see from the upper beach.",
    record: "A salvager's marker", recordKeys: ["marker", "plaque", "history"],
    writing: "Peter Iredale — stranded in 1906. The upper beach overlooks the wreck; this marked route goes to the lower ribs. Don't mistake the height of the bow for the height of the crossing.",
    salvage: "a tangle under the ribs", salvageKeys: ["tangle", "ribs", "salvage"], tool: false,
    cacheDesc: "New fishing debris has caught between pieces of old steel. Most is useless, but a few loops of line and loose scraps can be worked free.",
    empty: "The useful loose pieces have already been collected. Only fixed ribs and torn net fibres remain.",
    goods: [{ template: "scrap", qty: 3 }, { template: "fishing_line" }], hostile: false },
  { id: "or_breakwater_cutter", name: "The breakwater cutter wreck", shore: "or_south_beach", zone: "or_central_coast", station: "9435380", lat: 44.616, lon: -124.063, threshold: 0.35,
    desc: "A small wartime escort lies canted on a shelf south of the Yaquina entrance. Its upper deck is clear of the water, but the shoreward approach disappears beneath each rising tide. The wheelhouse is burned out; a cargo locker survives behind a folded section of plating.",
    detail: "A cut-through gun mounting and scorched plates mark the last fighting. Later salvage cuts are cleaner. A lifeboat cradle is empty, its falls neatly released.",
    record: "the wheelhouse log plate", recordKeys: ["log", "plate", "wheelhouse", "gun", "mounting"],
    writing: "A grease-pencil note survives under a screwed-down transparent cover: 'Convoy dispersed. Put ashore whoever you can. Equipment can wait.' A later hand has scratched a route to South Beach's salvage landing below it.",
    salvage: "the cargo locker", salvageKeys: ["locker", "cargo", "salvage"], tool: true,
    cacheDesc: "A steel locker has jammed behind bent plating. Its inner seal looks better than the outside. A pry bar could make a gap.",
    empty: "The locker stands open. Its dry contents are gone; the empty packing is still wedged inside.",
    goods: [{ template: "bandage", qty: 2 }, { template: "ammo_556", qty: 12 }, { template: "radio_battery" }], hostile: true },
  { id: "or_sujameco_frames", name: "The Sujameco's exposed frames", shore: "or_north_bend", zone: "or_south_coast", station: "9432780", lat: 43.465, lon: -124.287, threshold: 0.4,
    desc: "Dark steel curves out of the sand on Horsfall Beach, the exposed remains of the Sujameco. Much of the ship is still buried. Someone has marked a path along the recently scoured side, where shallow hollows hold pebbles, driftwood and debris from newer boats.",
    detail: "The freighter's surviving steel disappears into banks of compacted sand. This is an exposed fragment, not an intact hold waiting to be explored.",
    record: "the wreck notice", recordKeys: ["notice", "sign", "history"],
    writing: "Sujameco — grounded at Horsfall Beach in 1929. Sand hides and reveals the remains. The present salvage path reaches only the exposed frames; the rest stays buried.",
    salvage: "the debris pocket", salvageKeys: ["pocket", "debris", "salvage"], tool: false,
    cacheDesc: "Loose driftwood and recent cordage lie in a pocket between the frames. A few pieces are sound enough to keep.",
    empty: "The pocket has been picked over. Sand and splinters remain between the old frames.",
    goods: [{ template: "plank", qty: 2 }, { template: "rope" }, { template: "scrap", qty: 2 }], hostile: false },
  { id: "or_rogue_lighter", name: "The Rogue evacuation lighter", shore: "or_gold_beach", zone: "or_south_coast", station: "9431647", lat: 42.423, lon: -124.431, threshold: 0.5,
    desc: "A shallow-draft landing craft rests against an inshore bank near the Rogue mouth. Its loading ramp is twisted shut, and grass has taken root in silt along the raised deck. During the war it carried people as well as cargo; chalk marks still number the places along its benches.",
    detail: "The lighter's wheel is gone. Wooden benches were bolted along both sides of the cargo well, leaving a narrow aisle between them. A salvagers' skiff uses the surviving boarding ladder.",
    record: "the evacuation tally", recordKeys: ["tally", "chalk", "benches", "wheel", "ladder"],
    writing: "Beside the last row of numbered places: 'All ashore. Blankets to the harbour shed. Look for family names there.' The line underneath has been rubbed away by salt and hands.",
    salvage: "the deck stores chest", salvageKeys: ["chest", "stores", "salvage"], tool: true,
    cacheDesc: "The deck chest is wedged above the old waterline. Its fastenings have rusted, but a pry bar could lift the lid.",
    empty: "The chest is empty apart from a layer of rust flakes and folded packing cloth.",
    goods: [{ template: "wool_blanket" }, { template: "rope" }, { template: "canned_food", qty: 2 }], hostile: false },
] as const;

/** What the salvagers' landing on the mainland looks like, by wreck. */
const LANDINGS: Record<(typeof COAST_WRECKS)[number]["id"], string> = {
  or_iredale_ribs: "A path through the dune grass ends at a skiff on a mooring line, with the ribs of the Peter Iredale straight ahead over the water. Salvagers pull it across and pull it back.",
  or_breakwater_cutter: "Salvagers have built a landing here out of the cutter's own deck plates, bolted to the rock. A skiff on a line at each end goes over to the wreck.",
  or_sujameco_frames: "Two old ship's timbers have been sunk in the sand at the top of the beach, and a skiff is moored between them. It goes by line to the Sujameco's frames and back.",
  or_rogue_lighter: "The path comes down the bank to a willow with a mooring line round it, and the line goes out to the evacuation lighter. A skiff runs along it, hauled by hand.",
};

export const WRECK_AREAS: AreaDef[] = COAST_WRECKS.flatMap(w => {
  const base = { outdoor: true, region: "coast", zone: w.zone, source: "hand:coast", exits: [], tide: { station: w.station } };
  const salvage: Scenery = { name: w.salvage, keywords: [...w.salvageKeys], desc: w.cacheDesc,
    states: [{ when: "wreck_salvage=taken", desc: w.empty }, ...(!w.tool ? [{ when: "!tide:exposed", desc: "Water washes through the loose debris. The boat reaches the upper wreck, but gathering here must wait for the low-tide window." }] : [])],
    actions: [{ verbs: w.tool ? ["pry", "force"] : ["collect", "gather"], label: w.tool ? `Pry open ${w.salvage}` : `Collect loose salvage from ${w.salvage}`,
      ...(w.tool ? { needs: { item: "pry" } } : { when: "tide:exposed", notYet: "The loose salvage is under water, or the tide is returning too soon. Use the boat to leave or wait for the next low-tide window." }), energy: w.tool ? 4 : 2, once: "area", set: { wreck_salvage: "taken" },
      text: "You work the usable pieces free and set them within reach. Choose what to take; what remains in the wreck is broken or spoiled.", repeatText: w.empty, give: w.goods.map(g => ({ ...g })) }] };
  return [{ ...base, id: w.id, name: w.name, desc: w.desc, coords: { lat: w.lat, lon: w.lon }, tide: { station: w.station, isolated: true },
    environment: { terrain: "coast", treeCover: 0, buildingDensity: 0, elevationM: 2 },
    scenery: [
      { name: "the wreck", keywords: ["wreck", "hull", "ship", "frames", "deck", "bow", "ramp", "cradle"], desc: w.detail },
      { name: w.record, keywords: [...w.recordKeys], desc: w.writing, read: w.writing }, salvage,
    ], spawns: w.hostile ? [{ template: "or_wrecker", max: 1, respawnMinutes: 120 }] : [],
  }, { ...base, id: `${w.id}_landing`, name: `${w.name} — salvage landing`, coords: { lat: w.lat + 0.0007, lon: w.lon + 0.001 },
    environment: { terrain: "coast", treeCover: 0.05, buildingDensity: 0, elevationM: 5 },
    desc: `${LANDINGS[w.id]} It's left here for whoever gets caught out when the foot crossing goes under, and there's no fare.`,
    scenery: [{ name: "the salvage skiff", keywords: ["skiff", "boat", "landing", "mooring"], desc: `The shared boat passage reaches ${w.name}. Use the boat exit to cross; you do not need a personal vessel.` }],
  } satisfies AreaDef];
});

export const WRECK_WAYS: NorthWay[] = COAST_WRECKS.flatMap(w => [
  { a: w.shore, b: w.id, ...(w.shore === "or_south_beach" ? { dir: "down" as const } : {}), there: `the low-tide approach to ${w.name}`, back: "the low-tide path back to the mainland", kind: "trail", extra: { tide: { station: w.station, belowM: w.threshold } } },
  { a: w.shore, b: `${w.id}_landing`, ...(w.shore === "or_south_beach" ? { dir: "out" as const } : w.shore === "or_north_bend" ? { dir: "down" as const } : {}), there: "the mainland path to the salvage landing", back: "the mainland path back from the salvage landing", kind: "trail" },
  { a: `${w.id}_landing`, b: w.id, there: "the salvagers' boat passage to the wreck", back: "the salvagers' boat passage to the mainland", kind: "boat" },
]);
export const WRECK_WATERS = COAST_WRECKS.map(w => ({ water: `${w.name} approach`, stops: [w.shore, `${w.id}_landing`, w.id] }));

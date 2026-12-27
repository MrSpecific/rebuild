/** Carrying equipment: price, empty weight, storage and worn support are separate tradeoffs. */
import type { Recipe, Template } from "./content";
import type { Wearable } from "./types";

const bag = (name: string, keywords: string[], desc: string, weight: number, value: number, capacity: number, wearable: Wearable): Template =>
  ({ kind: "item", name, keywords, desc, item: { weight, value }, container: { capacity }, wearable });

export const PACK_ITEMS: Record<string, Template> = {
  patched_daypack: bag("a patched daypack", ["patched daypack", "daypack", "repaired pack"],
    "A faded school bag rescued with broad cloth patches. The narrow straps limit what you can comfortably haul, but the price is hard to argue with.", 0.45, 5, 12, { slot: "back", carry: 8 }),
  commuter_pack: bag("a commuter backpack", ["commuter backpack", "commuter pack"],
    "A sturdy city backpack with a padded back and a scuffed document sleeve. Roomier than the old canvas bags, without a heavy frame.", 0.85, 22, 22, { slot: "back", carry: 16 }),
  wicker_pack: bag("a wicker pack basket", ["wicker pack", "pack basket", "wicker backpack"],
    "A tall willow basket on broad cloth shoulder straps. Bulky for its capacity, but inexpensive to make and easy to load with gathered supplies.", 1.8, 14, 26, { slot: "back", carry: 18 }),
  ultralight_pack: bag("an ultralight trail pack", ["ultralight pack", "ultralight trail pack", "lightweight backpack"],
    "Careful stitching and thin, closely woven fabric save weight. A light frame transfers the load to a broad hip belt; that workmanship costs more than its size suggests.", 0.6, 85, 30, { slot: "back", carry: 24 }),
  portage_pack: bag("a canvas portage pack", ["portage pack", "canvas portage pack", "hauling pack"],
    "A broad canvas sack with reinforced corners and thick shoulder straps. Made for hauling camp supplies between landings; heavy even before you fill it.", 2.6, 68, 44, { slot: "back", carry: 32 }),
  expedition_framepack: bag("an expedition frame pack", ["expedition frame pack", "expedition pack", "framepack"],
    "A tall external frame, padded hip belt, and carefully repaired load straps. It supports an expedition's supplies, at the cost of considerable weight and money.", 3.6, 115, 50, { slot: "back", carry: 38 }),
  courier_bag: bag("a courier's shoulder bag", ["courier bag", "courier shoulder bag", "messenger bag"],
    "A wide shoulder strap and a stiff back panel keep this messenger's bag from folding around its load. The flap has a little pocket worn smooth by years of route slips.", 0.85, 28, 14, { slot: "shoulder", carry: 10 }),
  canvas_duffel: bag("a canvas shoulder duffel", ["canvas duffel", "shoulder duffel", "duffel bag"],
    "A roomy canvas duffel with a broad carrying strap and doubled seams. Cheaper than a good framed pack, though the empty bag is no featherweight.", 1.5, 32, 24, { slot: "shoulder", carry: 16 }),
  medical_haversack: bag("a medical haversack", ["medical haversack", "medic bag", "medical shoulder bag"],
    "A well-sewn shoulder bag divided into dressing and medicine pockets. Its quick-opening flap keeps medical supplies within reach; the dividers leave no room for general cargo.", 0.7, 36, 12, { slot: "shoulder", carry: 8, quick: true, holds: ["medical", "medicine"], holdsLabel: "medical supplies and medicines" }),
  zip_hip_pouch: bag("a zippered hip pouch", ["zippered hip pouch", "zip hip pouch", "hip pouch"],
    "A small nylon pouch on an adjustable waist belt. The zipper still runs smoothly, keeping small necessities together and ready to hand.", 0.2, 10, 4, { slot: "waist", carry: 3, quick: true, holds: ["small"], holdsLabel: "small things (weight 1 or less)" }),
  lumbar_pack: bag("a padded lumbar pack", ["lumbar pack", "waist pack", "padded waist pack"],
    "A broad padded belt supports a pair of roomy side pockets and a central pouch. A useful middle ground between a belt pouch and another shoulder bag.", 0.6, 30, 9, { slot: "waist", carry: 7, quick: true, holds: ["small"], holdsLabel: "small things (weight 1 or less)" }),
  salvagers_vest: bag("a salvager's pocket vest", ["salvagers vest", "salvager vest", "pocket vest"],
    "Rows of reinforced pockets hang from a canvas chest panel. No armor, just a practical place for small finds and tools you want to reach without taking off your pack.", 0.75, 24, 7, { slot: "chest", carry: 5, quick: true, holds: ["small"], holdsLabel: "small things (weight 1 or less)" }),
};

export const PACK_STOCK = Object.keys(PACK_ITEMS);
export const PACK_STARTER_STOCK = ["patched_daypack", "commuter_pack", "zip_hip_pouch"];
export const PACK_SPECIALIST_STOCK: Record<string, string[]> = {
  itinerant_tailor: ["patched_daypack", "commuter_pack", "courier_bag", "zip_hip_pouch", "salvagers_vest"],
  river_outfitter: ["wicker_pack", "ultralight_pack", "portage_pack", "canvas_duffel", "lumbar_pack"],
  toolsmith: ["wicker_pack", "canvas_duffel", "salvagers_vest"],
  pdx_fence: ["commuter_pack", "courier_bag", "ultralight_pack", "zip_hip_pouch"],
  cont_quartermaster: ["expedition_framepack", "medical_haversack", "lumbar_pack"],
  redoubt_storekeeper: ["expedition_framepack", "portage_pack", "canvas_duffel", "medical_haversack"],
  who_emmett_loomis: ["wicker_pack", "courier_bag", "portage_pack"],
};

/** Also run after named world merchants are registered. */
export function registerPackShops(templates: Record<string, Template>): void {
  for (const [id, wares] of Object.entries({ scavenger: PACK_STOCK, ...PACK_SPECIALIST_STOCK })) {
    const trader = templates[id];
    if (!trader?.attrs || !Array.isArray(trader.attrs.sells)) continue;
    trader.attrs.sells = [...new Set([...trader.attrs.sells, ...wares])];
  }
}

export const PACK_RECIPES: Recipe[] = [
  { id: "patched_daypack", keywords: ["patched daypack", "repaired pack"], makes: "patched_daypack", uses: ["fabric_patch", "fabric_patch", "fabric_patch", "paracord", "sewing_thread"], tools: ["sewing_kit"], desc: "Stitch a small daypack from three fabric patches and cord straps; sewing kit kept." },
  { id: "wicker_pack", keywords: ["wicker pack", "pack basket"], makes: "wicker_pack", uses: ["willow_rods", "willow_rods", "willow_rods", "willow_rods", "fabric_patch", "paracord"], tools: ["blade"], desc: "Weave a tall pack basket and bind on broad cloth straps; blade kept." },
  { id: "salvagers_vest", keywords: ["salvagers vest", "pocket vest"], makes: "salvagers_vest", uses: ["fabric_patch", "fabric_patch", "fabric_patch", "leather_strip", "sewing_thread", "sewing_thread"], tools: ["sewing_kit"], desc: "Sew a canvas chest panel with reinforced small-item pockets; sewing kit kept." },
];

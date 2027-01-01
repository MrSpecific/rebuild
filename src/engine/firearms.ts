import type { Template } from "./content";
import type { Weapon } from "./types";

function ammunition(name: string, keywords: string[], weight: number, value: number): Template {
  return { kind: "item", name, keywords: [...new Set([...keywords, name.toLowerCase().replace(/^\./, ""), "ammo"])], desc: `Salvaged ${name}, counted individually.`,
    item: { weight, value, qty: 1 }, attrs: { tags: ["ammo"] } };
}

export const AMMUNITION: Record<string, Template> = {
  ammo_22lr: ammunition(".22 LR rounds", [".22 lr rounds", "22 lr", ".22 lr", "22lr", "rimfire rounds"], 0.01, 1),
  ammo_45acp: ammunition(".45 ACP rounds", [".45 acp rounds", "45 acp", ".45 acp", "45acp"], 0.02, 4),
  ammo_357: ammunition(".357 Magnum rounds", [".357 magnum rounds", "357 magnum", ".357 magnum", "357"], 0.02, 4),
  ammo_12g: ammunition("12-gauge shells", ["12-gauge shells", "12 gauge shells", "12 gauge", "12-gauge", "shotgun shells", "shells"], 0.04, 5),
  ammo_3030: ammunition(".30-30 Winchester rounds", [".30-30 rounds", ".30-30 winchester rounds", "30-30", ".30-30", "30 30"], 0.03, 5),
  ammo_308: ammunition(".308 Winchester rounds", [".308 rounds", ".308 winchester rounds", "308", ".308", "308 winchester"], 0.03, 6),
  ammo_556: ammunition("5.56 NATO rounds", ["5.56 rounds", "5.56 nato rounds", "5.56", "556", "5.56 nato"], 0.02, 4),
  ammo_380: ammunition(".380 ACP rounds", [".380 acp rounds", "380 acp rounds", ".380 acp", "380 acp", "380"], 0.01, 3),
  ammo_38special: ammunition(".38 Special rounds", [".38 special rounds", "38 special rounds", ".38 special", "38 special"], 0.02, 3),
  ammo_10mm: ammunition("10mm Auto rounds", ["10mm auto rounds", "10mm rounds", "10mm auto", "10mm"], 0.02, 5),
  ammo_44mag: ammunition(".44 Magnum rounds", [".44 magnum rounds", "44 magnum rounds", ".44 magnum", "44 magnum", "44 mag"], 0.03, 6),
  ammo_20g: ammunition("20-gauge shells", ["20-gauge shells", "20 gauge shells", "20 gauge", "20-gauge"], 0.03, 4),
  ammo_3006: ammunition(".30-06 Springfield rounds", [".30-06 rounds", "30-06 rounds", ".30-06 springfield", "30-06 springfield", "30-06"], 0.03, 6),
  ammo_76239: ammunition("7.62×39mm rounds", ["7.62x39 rounds", "7.62x39mm rounds", "7.62x39", "7.62×39", "7.62×39mm", "762x39"], 0.02, 4),
};

function firearm(name: string, keywords: string[], desc: string, ammo: string, damage: string, accuracy: number, weight: number, value: number, mounts?: Weapon["mounts"]): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value },
    weapon: { damage, accuracy, ranged: true, ammo, styles: ["shoot", "bash"], ...(mounts ? { mounts } : {}) } };
}

/** What you'd call one in a hurry (item-names.ts). The rest are short enough once the calibre's off. */
export const FIREARM_SHORT: Record<string, string> = {
  glock_19: "Glock", beretta_92fs: "Beretta", sig_p226: "SIG Sauer", colt_1911: "1911", sw_686: "Smith & Wesson", ruger_mark_iv: "Ruger pistol", ruger_1022: "Ruger 10/22",
  mossberg_500: "Mossberg", remington_870: "Remington", winchester_94: "Winchester", ruger_american: "Ruger rifle", ruger_mini14: "Mini-14", compact_380: "compact pistol",
};

/** Named models and unbranded salvaged weapons; all numbers are fictional game balance. */
export const FIREARMS: Record<string, Template> = {
  glock_19: firearm("a Glock 19 pistol", ["glock 19", "g19", "glock", "pistol", "handgun"],
    "A compact polymer-framed pistol with a faded rack number on its slide. Light enough to keep close on a long walk.", "ammo_9mm", "2d6", 1, 0.8, 80),
  beretta_92fs: firearm("a Beretta 92FS pistol", ["beretta 92fs", "92fs", "beretta", "pistol", "handgun"],
    "A full-size pistol with worn grip panels and an old security-company stamp.", "ammo_9mm", "2d6", 2, 1.1, 100),
  sig_p226: firearm("a SIG Sauer P226 pistol", ["sig p226", "sig sauer p226", "p226", "sig", "pistol", "handgun"],
    "A hefty service pistol, its finish polished away where a holster rubbed it for years.", "ammo_9mm", "2d6+1", 1, 1.2, 110),
  colt_1911: firearm("a Colt Government Model 1911 pistol", ["colt 1911", "1911", "colt government", "colt government model 1911", "colt", "pistol", "handgun"],
    "An old steel-framed Government Model with mismatched grip screws. Heavy, but somebody cared for it.", "ammo_45acp", "2d6+2", 0, 1.2, 105),
  sw_686: firearm("a Smith & Wesson 686 revolver", ["smith and wesson 686", "smith & wesson 686", "s&w 686", "sw 686", "686", "revolver"],
    "A stainless revolver with tiny scratches all over its frame and a carefully repaired grip.", "ammo_357", "2d6+3", 1, 1.4, 120),
  ruger_mark_iv: firearm("a Ruger Mark IV pistol", ["ruger mark iv", "mark iv", "ruger mark 4", "mark 4", "pistol", "handgun"],
    "A slender rimfire target pistol in a worn finish. A modest, precise option when supplies are scarce.", "ammo_22lr", "1d6+1", 3, 1, 55),
  ruger_1022: firearm("a Ruger 10/22 rifle", ["ruger 10/22", "10/22", "ruger 1022", "1022", "rimfire rifle", "rifle"],
    "A familiar rimfire carbine with a scratched wooden stock. Someone has tied a scrap of orange cloth to the sling.", "ammo_22lr", "1d8+1", 3, 2.3, 70),
  mossberg_500: firearm("a Mossberg 500 shotgun", ["mossberg 500", "mossberg", "500 shotgun", "shotgun"],
    "A pump-action shotgun with a weathered stock and an old hunting permit tucked beneath its sling.", "ammo_12g", "3d6", 0, 3.2, 115),
  remington_870: firearm("a Remington 870 shotgun", ["remington 870", "remington", "870", "shotgun"],
    "A battered pump-action shotgun with a faded inventory tag from a rural sheriff's office.", "ammo_12g", "2d8+2", 1, 3.5, 130),
  winchester_94: firearm("a Winchester Model 94 rifle", ["winchester 94", "winchester model 94", "model 94", "lever action", "rifle"],
    "A lever-action deer rifle with a dark walnut stock. Its previous owner's initials are carved near the butt.", "ammo_3030", "2d8+1", 2, 3, 140),
  ruger_american: firearm("a Ruger American rifle", ["ruger american", "american rifle", "bolt action", "rifle"],
    "A bolt-action hunting rifle with a scuffed synthetic stock and conventional scope mounts. A heavier choice for a survivor who can spare the carrying weight.", "ammo_308", "2d8+3", 3, 3.4, 180, { top: "scope" }),
  ruger_mini14: firearm("a Ruger Mini-14 Ranch Rifle", ["ruger mini-14", "mini-14", "mini 14", "ruger mini 14", "ranch rifle", "rifle"],
    "A ranch rifle with a patched sling and dust worked deep into the wood grain. This one has an aftermarket Picatinny top rail, but no rail beneath the fore-end.", "ammo_556", "2d8", 2, 3.1, 150, { top: "picatinny" }),
  compact_380: firearm("a compact .380 pistol", ["compact 380", "compact .380 pistol", "compact pistol", "380 pistol", "pistol", "handgun"],
    "A small pistol in a cracked leather pouch. The maker's name has worn away; a paper tag on the pouch reads .380 ACP in careful block letters.", "ammo_380", "1d8+2", 0, 0.65, 58),
  service_revolver: firearm("a .38 service revolver", ["service revolver", "38 service revolver", ".38 service revolver", "38 revolver", "revolver"],
    "An old service revolver with a numbered grip and a square of adhesive where an inventory sticker used to be. The counter label specifies .38 Special.", "ammo_38special", "2d4+2", 2, 1, 78),
  trail_pistol: firearm("a 10mm trail pistol", ["trail pistol", "10mm trail pistol", "10mm pistol", "pistol", "handgun"],
    "A heavy pistol with a lanyard loop and a faded trail permit tucked into its case. The case has been relabeled twice; both labels agree on 10mm Auto.", "ammo_10mm", "2d6+2", 1, 1.3, 128),
  hunting_revolver: firearm("a .44 hunting revolver", ["hunting revolver", "44 hunting revolver", ".44 hunting revolver", "44 revolver", "revolver"],
    "A broad-framed revolver with smooth walnut grips and an owner's initials under the base. A heavy sidearm with a .44 Magnum label tied to its case.", "ammo_44mag", "2d6+3", 0, 1.65, 148),
  field_shotgun: firearm("a 20-gauge field shotgun", ["field shotgun", "20-gauge field shotgun", "20 gauge shotgun", "20-gauge shotgun", "shotgun"],
    "A light field shotgun with a scuffed brown stock. The battered carrying sleeve has a little sewn pocket, just large enough for the owner's folded game permit.", "ammo_20g", "2d6+2", 2, 2.6, 98),
  ridge_rifle: firearm("a .30-06 ridge rifle", ["ridge rifle", "30-06 ridge rifle", ".30-06 ridge rifle", "30-06 rifle", "hunting rifle", "rifle"],
    "A long hunting rifle with a faded mountain scene on its sling. A strip of tape over the old owner's name now records the .30-06 chambering.", "ammo_3006", "2d8+2", 2, 3.8, 172),
  utility_carbine: firearm("a 7.62x39 utility carbine", ["utility carbine", "7.62x39 utility carbine", "7.62x39 carbine", "carbine", "rifle"],
    "A salvaged carbine with a chipped stock and a loop of blue cord around the sling. Its replacement fore-end and top mount carry Picatinny rails. Somebody has scratched a count of winter journeys into the wood.", "ammo_76239", "2d8", 1, 3.2, 138, { top: "picatinny", underbarrel: "picatinny" }),
  lever_carbine: firearm("a .357 lever carbine", ["lever carbine", "357 lever carbine", ".357 lever carbine", "357 carbine", "carbine", "rifle"],
    "A short wooden-stocked carbine with a crescent-shaped patch of missing varnish. Its handwritten .357 Magnum tag is tucked under a brass luggage clip.", "ammo_357", "2d6+2", 3, 2.7, 142),
};

export const FIREARM_IDS = Object.keys(FIREARMS);
export const AMMO_IDS = ["ammo_9mm", ...Object.keys(AMMUNITION)];
export const FIREARM_STOCK = [...FIREARM_IDS, ...AMMO_IDS];

/** A useful local selection without turning the first shop into the full armory. */
export const FIREARM_STARTER_STOCK = ["ruger_1022", "service_revolver", "field_shotgun",
  "ammo_9mm", "ammo_22lr", "ammo_38special", "ammo_380", "ammo_357", "ammo_12g", "ammo_20g"];

/** Stable specialisms give players reasons to visit different counters. */
export const FIREARM_SPECIALIST_STOCK: Record<string, string[]> = {
  river_outfitter: ["field_shotgun", "lever_carbine", "trail_pistol", "ammo_22lr", "ammo_12g", "ammo_20g", "ammo_357", "ammo_10mm"],
  toolsmith: ["service_revolver", "hunting_revolver", "lever_carbine", "ammo_38special", "ammo_357", "ammo_44mag", "ammo_9mm"],
  salvage_mechanic: ["compact_380", "utility_carbine", "ammo_380", "ammo_9mm", "ammo_45acp", "ammo_76239"],
  pdx_fence: ["compact_380", "trail_pistol", "ammo_380", "ammo_9mm", "ammo_10mm", "ammo_45acp", "ammo_76239"],
  cont_quartermaster: ["sig_p226", "ruger_mini14", "utility_carbine", "ammo_9mm", "ammo_556", "ammo_308", "ammo_45acp", "ammo_76239", "ammo_10mm"],
  redoubt_storekeeper: ["ridge_rifle", "field_shotgun", "hunting_revolver", "ammo_22lr", "ammo_12g", "ammo_20g", "ammo_3030", "ammo_308", "ammo_3006", "ammo_44mag"],
  who_emmett_loomis: ["ruger_1022", "service_revolver", "ridge_rifle", "ammo_22lr", "ammo_38special", "ammo_12g", "ammo_20g", "ammo_3030", "ammo_3006"],
};

/** Called again after the world's named people register; safe before those templates exist. */
export function registerFirearmShops(templates: Record<string, Template>): void {
  for (const [id, wares] of Object.entries(FIREARM_SPECIALIST_STOCK)) {
    const trader = templates[id];
    if (!trader?.attrs || !Array.isArray(trader.attrs.sells)) continue;
    trader.attrs.sells = [...new Set([...trader.attrs.sells, ...wares])];
  }
}

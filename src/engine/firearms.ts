import type { Template } from "./content";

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
};

function firearm(name: string, keywords: string[], desc: string, ammo: string, damage: string, accuracy: number, weight: number, value: number): Template {
  return { kind: "item", name, keywords, desc, item: { weight, value },
    weapon: { damage, accuracy, ranged: true, ammo, styles: ["shoot", "bash"] } };
}

/** Real model names/chamberings; all numbers are game balance, not real performance. */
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
    "A bolt-action hunting rifle with a scuffed synthetic stock. A heavier choice for a survivor who can spare the carrying weight.", "ammo_308", "2d8+3", 3, 3.4, 180),
  ruger_mini14: firearm("a Ruger Mini-14 Ranch Rifle", ["ruger mini-14", "mini-14", "mini 14", "ruger mini 14", "ranch rifle", "rifle"],
    "A ranch rifle with a patched sling and dust worked deep into the wood grain.", "ammo_556", "2d8", 2, 3.1, 150),
};

export const FIREARM_IDS = Object.keys(FIREARMS);
export const AMMO_IDS = ["ammo_9mm", ...Object.keys(AMMUNITION)];
export const FIREARM_STOCK = [...FIREARM_IDS, ...AMMO_IDS];

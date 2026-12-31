import type { Entity } from "./types";

/** Saved template IDs stay stable; names and command vocabulary describe real supplies. */
export const GROUNDED_MATERIALS: Record<string, { label: string; name: string; desc: string; aliases: string[]; oldName: string; oldDesc: string }> = {
  dawnleaf: {
    label: "lemon balm", name: "a packet of lemon balm", aliases: ["lemon balm leaves", "dawnleaf"],
    desc: "Dried, crinkled lemon balm leaves in a paper packet. Rubbing a leaf releases a faint lemon scent. An ingredient for camp preparations.",
    oldName: "a packet of dawnleaf",
    oldDesc: "A fictional golden herb used in camp tonics. Find it among wild plants or buy it from an herbalist.",
  },
  duskroot: {
    label: "licorice root", name: "a packet of licorice root", aliases: ["liquorice root", "dried licorice root", "duskroot"],
    desc: "Thin chips of dried licorice root, yellow inside their brown bark. Their woody sweetness gives camp root beer its flavor.",
    oldName: "a packet of duskroot",
    oldDesc: "A fictional purple root with a sharply earthy scent. Used in calming preparations.",
  },
  silvermoss: {
    label: "dried peppermint", name: "a packet of dried peppermint", aliases: ["peppermint", "peppermint leaves", "silvermoss"],
    desc: "Brittle peppermint leaves folded into a paper packet. A cool mint smell clings to the paper; keep the leaves dry until needed.",
    oldName: "a packet of silvermoss",
    oldDesc: "A fictional pale moss kept dry in a paper packet. Used in salves and clearing draughts.",
  },
  herbal_essence: {
    label: "herbal hydrosol", name: "a vial of herbal hydrosol", aliases: ["hydrosol", "herbal distillate", "herbal essence"],
    desc: "A small vial of aromatic water distilled from lemon balm and peppermint. A faint herbal scent lingers at the stopper. Reserved for crafting, not drinking.",
    oldName: "a vial of herbal essence",
    oldDesc: "A fictional concentrated crafting ingredient for focus draughts and trail tonics. Not a drink.",
  },
};

/** Upgrade saved presentation only: never replace quantities, ownership, effects, or custom names. */
export function refreshGroundedMaterial(e: Entity): boolean {
  if (e.kind !== "item" || !e.template || !Object.hasOwn(GROUNDED_MATERIALS, e.template)) return false;
  const material = GROUNDED_MATERIALS[e.template]!;
  let changed = false;
  const oldBare = material.oldName.replace(/^an? /, "");
  if (new RegExp(`^an? (?:(?:fine|superior|exceptional|superb|legendary) )?${oldBare}$`).test(e.name)) {
    e.name = e.name.replace(oldBare, material.name.replace(/^an? /, ""));
    changed = true;
  }
  if (e.desc === material.oldDesc) { e.desc = material.desc; changed = true; }
  const keywords = [...new Set([material.label, ...e.keywords, ...material.aliases])];
  if (keywords.join("\n") !== e.keywords.join("\n")) { e.keywords = keywords; changed = true; }
  return changed;
}

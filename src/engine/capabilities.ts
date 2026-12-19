/**
 * What items can do. Actions ask "does the player have something that can cut?" rather than
 * "do they have a knife?", so any item with the capability works, and messages can say exactly
 * what's missing and which items would do.
 *
 * Capabilities are read from the item's template every time (plus anything on the item itself),
 * so items created before a template gained a tag still work.
 */
import { TEMPLATES, type Template } from "./content";
import type { Entity } from "./types";

export type Capability =
  | "blade" | "pry" | "binding" | "medical" | "food" | "drink" | "fuel" | "fire"
  | "container" | "fishing" | "weapon" | "ranged" | "armor" | "ammo" | "hide" | "material" | "power" | "currency";

export const CAPABILITIES: Record<Capability, { label: string; doesWhat: string }> = {
  blade: { label: "a blade", doesWhat: "cuts: skin and butcher carcasses, slash and stab" },
  pry: { label: "a prying tool", doesWhat: "pries things open" },
  binding: { label: "something to tie with", doesWhat: "ties people up, lashes things together in crafting" },
  medical: { label: "medical supplies", doesWhat: "bandages wounds and stops bleeding" },
  food: { label: "food", doesWhat: "can be eaten" },
  drink: { label: "something to drink", doesWhat: "quenches thirst" },
  fuel: { label: "fuel", doesWhat: "feeds a fire ('build fire')" },
  fire: { label: "a fire", doesWhat: "cooks raw food" },
  container: { label: "a container", doesWhat: "holds other things ('put X in Y')" },
  fishing: { label: "fishing gear", doesWhat: "catches fish at water ('fish')" },
  weapon: { label: "a weapon", doesWhat: "can be wielded to fight" },
  ranged: { label: "a ranged weapon", doesWhat: "shoots from a distance" },
  armor: { label: "armor", doesWhat: "can be worn to soak up damage" },
  ammo: { label: "ammunition", doesWhat: "feeds a gun" },
  hide: { label: "animal hide", doesWhat: "crafting material, sells well" },
  material: { label: "crafting material", doesWhat: "used in recipes ('recipes')" },
  power: { label: "a power source", doesWhat: "makes electricity (for a base, later)" },
  currency: { label: "money", doesWhat: "spends as money where it's taken ('wallet')" },
};

/** Tags templates declare beyond what their components imply. */
function declared(t: Template | Entity | undefined): string[] {
  return ((t?.attrs?.tags as string[] | undefined) ?? []);
}

function implied(t: Template | Entity | undefined): Capability[] {
  if (!t) return [];
  const caps: Capability[] = [];
  if (t.attrs?.blade) caps.push("blade");
  if (t.attrs?.binds) caps.push("binding");
  if (t.attrs?.fire) caps.push("fire");
  if (t.attrs?.heals) caps.push("medical");
  if (t.weapon) caps.push("weapon");
  if (t.weapon?.ranged) caps.push("ranged");
  if (t.armor) caps.push("armor");
  if (t.container) caps.push("container");
  if (t.attrs?.pries) caps.push("pry");
  if (t.food) caps.push(t.food.water > t.food.nutrition ? "drink" : "food");
  return caps;
}

/** Every capability an item has (template first, then the item's own data). */
export function capsOf(e: Entity): Set<Capability> {
  const t = e.template ? TEMPLATES[e.template] : undefined;
  return new Set([...implied(t), ...declared(t), ...implied(e), ...declared(e)] as Capability[]);
}

export function can(e: Entity, cap: Capability): boolean {
  return capsOf(e).has(cap);
}

/** The first item in a list with a capability, preferring one that's wielded. */
export function findWith(items: Entity[], cap: Capability, wielded?: string): Entity | undefined {
  const hits = items.filter((i) => can(i, cap));
  return hits.find((i) => i.id === wielded) ?? hits[0];
}

/** Template ids of items that have a capability (for "you need X, e.g. ..." messages). */
export function templatesWith(cap: Capability): string[] {
  return Object.entries(TEMPLATES)
    .filter(([, t]) => t.kind === "item" && !t.fixed && new Set([...implied(t), ...declared(t)]).has(cap))
    .map(([id]) => id);
}

/** "You need a blade to skin anything (a kitchen knife, a bone knife or a spear would do)." */
export function needMessage(cap: Capability, toDo: string): string {
  const names = templatesWith(cap).map((id) => TEMPLATES[id]!.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0];
  return `You need ${CAPABILITIES[cap].label} to ${toDo}${list ? ` (${list} would do)` : ""}.`;
}

/** One line on what an item can do, for 'look' and inventory. */
export function usesLine(e: Entity): string {
  const caps = [...capsOf(e)];
  if (!caps.length) return "";
  return `Can be used as: ${caps.map((c) => CAPABILITIES[c]?.label.replace(/^(a|an|some|something) /, "") ?? c).join(", ")}.`;
}

export function isCapability(x: string): x is Capability {
  return x in CAPABILITIES;
}

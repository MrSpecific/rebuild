// Which things you carry count as the same thing, and the order a pack is laid out in.

import { weaponDamage } from "./ballistics";
import { modsOf } from "./gear-mods";
import { itemHandling } from "./item-handling";
import { TEMPLATES } from "./content";
import { WARE_KINDS, wareKind } from "./listing";
import { portionText } from "./portions";
import { averageRoll, QUALITY, qualityRank } from "./quality";
import type { Entity, GearSlot } from "./types";
import { conditionWord } from "./upkeep";

const SLOTS: GearSlot[] = ["head", "ears", "neck", "outer", "torso", "chest", "back", "shoulder", "waist", "hip", "hands", "wrist", "shield", "elbows", "legs", "knees", "feet"];
const bare = (name: string) => name.replace(/^(a|an|the|some) /i, "").toLowerCase();

/** Gear you'd choose between: a fine knife is worth telling from a plain one. A fine can of beans is beans. */
const isGear = (i: Entity) => !!(i.weapon || i.armor || i.wearable || i.lamp || i.radio);

/** What copies of this are called together: the plain name, unless the grade sets it apart. */
export function stackName(i: Entity): string {
  if (i.attrs?.plasticBottle || i.attrs?.cookedFish || i.attrs?.catch) return i.name;
  return i.quality && !isGear(i) ? (i.template && TEMPLATES[i.template]?.name) || i.name : i.name;
}

/** Things with the same key are stacked. How full, how worn and where they are don't matter; a bag is always its own. */
export function stackKey(i: Entity): string {
  if (i.container || i.template === "fermentation_crock") return i.id;
  if (i.attrs?.text !== undefined) return i.id; // two notes that say different things
  const handling = itemHandling(i);
  return [i.template ?? "", stackName(i), i.lamp?.on || i.attrs?.lit ? "lit" : "", ...(handling ? [handling.label] : []), ...modsOf(i).map((m) => m.look)].join("|");
}

/** What sets this copy apart from the others in its stack: "Fine", "half full; 2/4 servings", "12/20 uses left". */
export function copyNote(i: Entity): string {
  const max = i.durability, worn = Number(i.attrs?.worn ?? 0);
  return [
    qualityRank(i) && !isGear(i) ? QUALITY[i.quality!.tier].label : "",
    portionText(i),
    modsOf(i).filter((m) => !m.adj && m.slot !== "trim").map((m) => m.id).join(", "),
    i.lamp ? `${Math.ceil(i.lamp.charge)}% ${i.lamp.flame ? "fuel" : "battery"}` : "",
    conditionWord(i),
    max && worn ? `${max - worn}/${max} uses left` : "",
  ].filter(Boolean).join(" · ");
}

/** The more useful of a kind come first: the hardest hitting, the best protection, the most filling. */
function worth(i: Entity): number {
  if (i.weapon) return averageRoll(weaponDamage(i.weapon)) + (i.weapon.ranged ? 100 : 0);
  if (i.armor) return i.armor.soak;
  if (i.container) return i.container.capacity;
  if (i.wearable) return -SLOTS.indexOf(i.wearable.slot);
  const like = (i.template && TEMPLATES[i.template]) || i; // the same for every copy, whatever its grade or what's left of it
  if (like.food) return like.food.nutrition || like.food.water;
  if (like.attrs?.heals) return 100 + averageRoll(String(like.attrs.heals));
  return 0;
}

/** Within a stack, the copy to use next comes first: what's already open, then the plainest; for gear, the least worn. */
function useNext(i: Entity): number {
  if (i.portions) return i.portions.remaining === 0 ? 1000 : i.portions.remaining < i.portions.total ? i.portions.remaining / i.portions.total - 100 : qualityRank(i);
  return isGear(i) ? Number(i.attrs?.worn ?? 0) - (i.lamp?.charge ?? 0) : qualityRank(i) - Number(i.attrs?.worn ?? 0) / 1000;
}

const KIND_ORDER = new Map<string, number>(WARE_KINDS.map((k, n) => [k.id, n]));

/** Things in the order a pack is laid out: by kind, the most useful first, copies together. */
export function packOrder(items: Entity[]): Entity[] {
  return items
    .map((i) => ({ i, kind: KIND_ORDER.get(wareKind(i.template, i))!, worth: worth(i), name: bare(stackName(i)), key: stackKey(i), next: useNext(i) }))
    .sort((a, b) => a.kind - b.kind || b.worth - a.worth || a.name.localeCompare(b.name) || a.key.localeCompare(b.key) || a.next - b.next)
    .map((x) => x.i);
}

/** The names of things for a line of text, copies counted: "a can of beans (x3)". The suffix says where or how ("(worn)"). */
export function stackedNames(items: Entity[], single: (i: Entity) => string, suffix: (i: Entity) => string = () => ""): string[] {
  const stacks = new Map<string, Entity[]>();
  for (const i of packOrder(items)) {
    const key = `${stackKey(i)}|${suffix(i)}`;
    stacks.set(key, [...(stacks.get(key) ?? []), i]);
  }
  const inUse = (of: Entity[]) => Number(/^ \((wielded|off hand|worn)/.test(suffix(of[0]!)));
  const kindOf = (of: Entity[]) => KIND_ORDER.get(wareKind(of[0]!.template, of[0]))!;
  return [...stacks.values()].sort((a, b) => kindOf(a) - kindOf(b) || inUse(b) - inUse(a)).map((of) => {
    const first = of[0]!;
    if (of.length === 1) return single(first) + suffix(first);
    const count = of.reduce((n, i) => n + (i.item?.qty ?? 1), 0);
    const open = of.filter((i) => i.portions && i.portions.remaining < i.portions.total).length;
    if (first.item?.qty !== undefined) return `${count} ${stackName(first)}${suffix(first)}`;
    return `${stackName(first)} (x${count}${open ? `, ${open} opened` : ""})${suffix(first)}`;
  });
}

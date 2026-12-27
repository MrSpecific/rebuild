/**
 * Weapon upkeep. Weapons have two kinds of wear:
 *  - damage (attrs.worn, see interact.ts): it breaks when that runs out; 'repair' fixes it.
 *  - grime (attrs.grime): a blade goes dull, a gun fouls, a bowstring frays. It never breaks
 *    anything, but it makes the weapon worse until you look after it.
 * Looking after a weapon ('sharpen knife', 'clean pistol', 'wax bow') clears the grime, mends a
 * little of the damage, and leaves it at its best for a while (attrs.keen).
 */
import { allWith, qualityOf, type Capability } from "./capabilities";
import { atHand } from "./carry";
import { TEMPLATES } from "./content";
import { maxDurability, shortName, wear, wearText } from "./interact";
import { t as mk } from "./markup";
import { practice, skillEdge } from "./progression";
import { AreaState, Out, capitalize } from "./state";
import { rangedKind } from "./tactics";
import type { Entity, Weapon } from "./types";

export type CareKind = "blade" | "gun" | "bow";

export const UPKEEP = {
  /** Grime at which each kind gets worse, and worse again. */
  dullAt: 25, veryDullAt: 50,
  fouledAt: 30, jamPerGrime: 0.01, maxJam: 0.25,
  frayedAt: 40,
  /** Uses at their best after looking after it, per tool quality. */
  keenPerQuality: 5,
  /** Share of the damage that looking after it mends, per tool quality. */
  mendPerQuality: 0.08,
};

const CARE: Record<CareKind, { cap: Capability; verb: string; did: string; fallback?: Capability }> = {
  blade: { cap: "sharpen", verb: "sharpen", did: "sharpen" },
  gun: { cap: "gun_care", verb: "clean", did: "strip, clean and oil", fallback: "lubricant" },
  bow: { cap: "bow_care", verb: "wax", did: "wax the string of", fallback: "lubricant" },
};

function weaponOfItem(item: Entity): Weapon | undefined {
  return item.weapon ?? TEMPLATES[item.template ?? ""]?.weapon;
}

/** What kind of looking-after this weapon needs, if any. Clubs and hammers just need 'repair'. */
export function careKind(item: Entity): CareKind | undefined {
  const w = weaponOfItem(item);
  if (!w) return undefined;
  if (w.ranged) {
    const k = rangedKind(w, item);
    if (k === "bow" || k === "sling") return k === "bow" ? "bow" : undefined;
    return w.ammo ? "gun" : undefined;
  }
  const t = TEMPLATES[item.template ?? ""];
  if (item.attrs?.blade || t?.attrs?.blade || (w.styles ?? []).some((st) => st === "slash" || st === "stab")) return "blade";
  return undefined;
}

const grimeOf = (item: Entity) => (item.attrs?.grime as number | undefined) ?? 0;
const keenOf = (item: Entity) => (item.attrs?.keen as number | undefined) ?? 0;

/** A use: a blow landed with a blade, a shot fired. Fresh upkeep wears off first. */
export function soil(s: AreaState, item: Entity, uses = 1): void {
  if (!careKind(item)) return;
  const a = (item.attrs ??= {});
  if (keenOf(item) > 0) a.keen = Math.max(0, keenOf(item) - uses);
  else a.grime = grimeOf(item) + uses;
  s.touch(item);
}

/** Damage bonus (blades): +1 freshly sharpened, -1 dull, -2 very dull. */
export function upkeepDamage(item: Entity | undefined): number {
  if (!item || careKind(item) !== "blade") return 0;
  if (keenOf(item) > 0) return 1;
  const g = grimeOf(item);
  return g >= UPKEEP.veryDullAt ? -2 : g >= UPKEEP.dullAt ? -1 : 0;
}

/** Accuracy bonus (guns, bows): +1 freshly cleaned or waxed, -1 for a frayed string. */
export function upkeepAccuracy(item: Entity | undefined): number {
  const k = item && careKind(item);
  if (!item || (k !== "gun" && k !== "bow")) return 0;
  if (keenOf(item) > 0) return 1;
  return k === "bow" && grimeOf(item) >= UPKEEP.frayedAt ? -1 : 0;
}

/** Chance a fouled gun jams on this shot. */
export function jamChance(item: Entity | undefined): number {
  if (!item || careKind(item) !== "gun" || keenOf(item) > 0) return 0;
  const over = grimeOf(item) - UPKEEP.fouledAt;
  return over > 0 ? Math.min(UPKEEP.maxJam, over * UPKEEP.jamPerGrime) : 0;
}

/** "sharp", "dull", "fouled"... for inventory tags and 'inspect'; empty when unremarkable. */
export function conditionWord(item: Entity): string {
  const k = careKind(item);
  if (!k) return "";
  if (keenOf(item) > 0) return k === "blade" ? "razor sharp" : k === "gun" ? "freshly cleaned" : "freshly waxed";
  const g = grimeOf(item);
  if (k === "blade") return g >= UPKEEP.veryDullAt ? "very dull" : g >= UPKEEP.dullAt ? "dull" : "";
  if (k === "gun") return g >= UPKEEP.fouledAt ? "fouled" : g >= UPKEEP.fouledAt / 2 ? "dirty" : "";
  return g >= UPKEEP.frayedAt ? "frayed string" : "";
}

/** A line for 'inspect': how it's kept, and what to do about it. */
export function upkeepLine(item: Entity): string {
  const k = careKind(item);
  if (!k) return "";
  const word = conditionWord(item);
  const verb = CARE[k].verb;
  if (keenOf(item) > 0) return `Condition: ${word} (${keenOf(item)} more ${k === "blade" ? "blows" : "shots"} at its best).`;
  if (!word) return `Condition: well kept.`;
  const why = k === "blade" ? "hits for less" : k === "gun" ? `may jam (${Math.round(jamChance(item) * 100)}% a shot)` : "shoots less true";
  return `Condition: ${mk("warn", word)}, so it ${why}.`;
}

/** The best thing you carry for looking after this kind of weapon, and how good it is. */
function careTool(s: AreaState, me: Entity, kind: CareKind, weapon: Entity): { tool: Entity; q: number } | undefined {
  const items = atHand(s, me).filter((e) => e.id !== weapon.id && e.kind === "item");
  const c = CARE[kind];
  const best = allWith(items, c.cap)[0];
  if (best) return { tool: best, q: qualityOf(best, c.cap) };
  const poor = c.fallback ? allWith(items, c.fallback)[0] : undefined;
  return poor ? { tool: poor, q: 1 } : undefined;
}

/** Whether looking after it would do any good, and they have something to do it with. */
export function needsCare(s: AreaState, me: Entity, item: Entity): boolean {
  const kind = careKind(item);
  return !!kind && (grimeOf(item) > 0 || keenOf(item) === 0 || Number(item.attrs?.worn ?? 0) > 0) && !!careTool(s, me, kind, item);
}

/**
 * 'sharpen knife', 'clean pistol', 'wax bow', 'maintain rifle': with no weapon named, whatever you
 * wield (or the first carried weapon that needs it). Not in the middle of a fight.
 */
export function maintain(s: AreaState, me: Entity, args: string, verb: string, inFight: boolean, now = s.now): Out {
  const out = new Out();
  const q = args.trim().replace(/^(?:my|the|your)\s+/i, "").split(/\s+(?:with|using)\s+/i)[0]!.trim();
  const mine = atHand(s, me).filter((e) => e.kind === "item" && careKind(e));
  const wanted: CareKind | undefined = verb === "sharpen" || verb === "hone" || verb === "whet" ? "blade" : verb === "wax" ? "bow" : verb === "clean" ? "gun" : undefined;
  let item = q ? s.find(q, mine) : undefined;
  if (q && !item) {
    const any = s.find(q, atHand(s, me));
    return out.to(me.id, any ? `${capitalize(shortName(any))} doesn't need that kind of care.${any.weapon ? " ('repair' fixes damage.)" : ""}` : `You aren't carrying "${q}".`);
  }
  if (!item) {
    const wielded = mine.find((e) => e.id === me.equipment?.weapon && (!wanted || careKind(e) === wanted));
    item = wielded ?? mine.filter((e) => !wanted || careKind(e) === wanted).sort((a, b) => grimeOf(b) - grimeOf(a))[0];
  }
  if (!item) return out.to(me.id, wanted === "blade" ? "You have no blade to sharpen." : wanted === "gun" ? "You have no gun to clean." : wanted === "bow" ? "You have no bow to wax." : "You carry nothing that needs looking after.");
  const kind = careKind(item)!;
  if (wanted && wanted !== kind) {
    return out.to(me.id, `You can't ${verb} ${shortName(item)}. Try '${CARE[kind].verb} ${item.keywords[0]}'.`);
  }
  if (inFight) return out.to(me.id, `Not with a fight on. Get clear first, then ${CARE[kind].verb} ${shortName(item)}.`);
  const max = maxDurability(item) ?? 0;
  const worn = (item.attrs?.worn as number | undefined) ?? 0;
  if (grimeOf(item) === 0 && keenOf(item) > 0 && worn === 0) return out.to(me.id, `${capitalize(shortName(item))} is already in fine shape.`);
  const found = careTool(s, me, kind, item);
  if (!found) {
    const c = CARE[kind];
    const ideas = Object.keys(TEMPLATES).filter((id) => ((TEMPLATES[id]!.attrs?.tags as string[] | undefined) ?? []).some((tg) => tg.startsWith(`${c.cap}:`))).slice(0, 3).map((id) => TEMPLATES[id]!.name);
    return out.to(me.id, `You need ${c.cap === "sharpen" ? "a whetstone or something to hone an edge on" : c.cap === "gun_care" ? "a gun cleaning kit, or at least some oil" : "bowstring wax, or some oil or grease"} to ${c.verb} ${shortName(item)}.${ideas.length ? ` (${ideas.join(", ")} would do.)` : ""}`);
  }
  const { tool, q: quality } = found;
  const a = (item.attrs ??= {});
  a.grime = 0;
  a.keen = Math.round(UPKEEP.keenPerQuality * quality * (1 + skillEdge(s, me, "mechanics") * 0.05));
  const mended = Math.min(worn, Math.ceil(max * UPKEEP.mendPerQuality * quality));
  if (mended) a.worn = worn - mended;
  s.touch(item);
  wear(s, me, tool, out);
  practice(s, me, "mechanics", now, out);
  const how = kind === "blade" ? `You work ${shortName(item)} over ${shortName(tool)} until the edge bites again`
    : kind === "gun" ? `You ${CARE.gun.did} ${shortName(item)} with ${shortName(tool)}`
    : `You ${CARE.bow.did} ${shortName(item)} with ${shortName(tool)}`;
  out.to(me.id, `${how}. ${capitalize(conditionWord(item))}${mended ? `, and a few nicks are smoothed out (${wearText(item)})` : ""}.`);
  out.room(`${capitalize(me.name)} ${kind === "blade" ? "sharpens" : kind === "gun" ? "cleans" : "waxes"} ${item.name}.`, me.id);
  return out;
}

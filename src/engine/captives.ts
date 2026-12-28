/**
 * Captives: people left tied up. The engine keeps them honest (they hunger, they thirst, and in the
 * end they die), food and water given to them count, and whoever left them there answers for it.
 * What else becomes of them (friends come looking, they work a hand loose) is the game master's call.
 */
import { witnessesOf } from "./witnesses";
import { HOUR } from "./config";
import { isAnimal } from "./world-actions";
import { consumePortions, portionCount } from "./portions";
import { plainly } from "./naming";
import { recordDeed } from "./reputation";
import { AreaState, Out, capitalize } from "./state";
import type { Entity } from "./types";

/** Hours before the game master is asked about the same captive again. */
const ASK_AGAIN_HOURS = 12;

/** Tie someone up. Everyone tied up has needs from here on, whatever they're made from. */
export function tieUp(s: AreaState, who: Entity, by: string, now: number, post?: string): void {
  who.conditions = { ...who.conditions, bound: true, boundBy: by, boundAt: now, ...(post ? { boundTo: post } : {}) };
  const actor = s.playerByName(by);
  (who.attrs ??= {}).bindingWitnessed = !!actor && witnessesOf(s, actor, now, who).length > 0;
  who.needs ??= { hunger: Math.min(60, Math.round(who.npc?.mind?.hunger ?? 20)), thirst: 20 };
  s.touch(who);
}

export function untie(s: AreaState, who: Entity): void {
  if (!who.conditions) return;
  delete who.conditions.bound;
  delete who.conditions.boundBy;
  delete who.conditions.boundAt;
  delete who.conditions.boundTo;
  s.touch(who);
}

/** "the raider to a tree" as who, and what they're tied to. */
export function tiedTo(args: string): [who: string, post?: string] {
  const m = /^(?:up\s+)?(.+?)(?:\s+up)?(?:\s+to\s+((?:a|an|the)\s+[a-z' -]{2,40}))?$/i.exec(args.trim());
  return m ? [m[1]!, m[2]?.trim().toLowerCase()] : [args.trim()];
}

/** "feed the raider some beans" as what giving it to them would be; only for people. */
export function feedingWords(s: AreaState, me: Entity, args: string): string | undefined {
  const to = /^(.+?)\s+to\s+(.+)$/i.exec(args.trim());
  const people = s.here().filter((e) => e.kind !== "item" && e.id !== me.id && !isAnimal(e));
  if (to) return s.find(to[2]!, people) ? args.trim() : undefined;
  const words = args.trim().split(/\s+/);
  // The longest start that names someone here, with something left to feed them.
  for (let n = words.length - 1; n > 0; n--) {
    const who = s.find(words.slice(0, n).join(" "), people);
    if (who) return `${words.slice(n).join(" ").replace(/^(some|a|an|the)\s+/i, "")} to #${who.id}`;
  }
  return undefined;
}

/** Held to a captive's mouth: it goes toward what would otherwise kill them. */
export function feedCaptive(s: AreaState, who: Entity, given: Entity, by: Entity): Out {
  const out = new Out();
  // Part of a stack arrives as a fresh item.
  const item = given.loc.in === who.id ? given : s.contents(who.id).find((e) => e.template === given.template);
  const f = item?.food;
  if (!who.conditions?.bound || !item || !f || !who.needs) return out;
  let eaten = 0;
  const wants = () => (f.nutrition > 0 && who.needs!.hunger > 0) || (f.water > 0 && who.needs!.thirst > 0);
  for (let left = portionCount(item); left > 0 && (wants() || !eaten); left--) {
    who.needs.hunger = Math.max(0, who.needs.hunger - f.nutrition);
    who.needs.thirst = Math.max(0, who.needs.thirst - f.water);
    eaten++;
  }
  s.touch(who);
  consumePortions(s, item, eaten);
  return out.to(by.id, `You hold it for them. ${capitalize(who.name)} ${f.nutrition > f.water ? "eats" : "drinks"} like it might be taken away.`)
    .room(`${by.name} feeds ${who.name}.`, by.id, who.id);
}

/** For the game master: how long they've been tied, by whom, and how they're holding up. */
export function captiveWords(e: Entity, now: number): string {
  const c = e.conditions;
  if (!c?.bound) return "";
  const hours = c.boundAt !== undefined ? ` ${Math.max(0, Math.round((now - c.boundAt) / HOUR))}h` : "";
  const need = Math.max(e.needs?.hunger ?? 0, e.needs?.thirst ?? 0);
  return `bound${hours}${c.boundTo ? ` to ${c.boundTo}` : ""}${c.boundBy ? ` by ${c.boundBy}` : ""}${need >= 100 ? " (dying of hunger or thirst)" : need >= 60 ? " (hungry and parched)" : ""}`;
}

/** Someone has just been tied up: ask the game master, quietly, whether anything will come of it. */
export function askFate(s: AreaState, who: Entity, by: Entity, now: number, out: Out): void {
  if (!s.config.gm.enabled || who.kind !== "npc" || isAnimal(who)) return;
  const last = who.attrs?.fateAt;
  if (typeof last === "number" && now - last < ASK_AGAIN_HOURS * HOUR) return;
  (who.attrs ??= {}).fateAt = now;
  s.touch(who);
  out.host.push({ type: "gm", player: by.name, text: `(left bound) ${by.name} has just tied up ${who.name} (${who.id}). Decide whether anything comes of it if they are left here.`, beat: true });
}

/** Returning to a captive corpse records private history unless the binding was witnessed. */
export function reckon(s: AreaState, p: Entity, now: number): Out {
  const out = new Out();
  for (const c of s.here()) {
    if (c.attrs?.leftToDieBy !== p.name) continue;
    delete c.attrs.leftToDieBy;
    s.touch(c);
    const was = String(c.attrs.wasName ?? "someone");
    recordDeed(s, p, "violence", `left ${plainly(was)} tied up to die`, -12, now, !c.attrs.bindingWitnessed);
    out.to(p.id, `${capitalize(was)} is where you left them. The rope is still tight.`);
    out.event({ type: "gm", at: now, actor: p.id, target: c.id, text: `${p.name} came back to find ${was} dead, still tied up` });
  }
  return out;
}

/** Starved in their ropes: the body remembers who tied them. */
export function blame(s: AreaState, dead: Entity, corpse: Entity): void {
  if (!dead.conditions?.bound || !dead.conditions.boundBy || isAnimal(dead)) return;
  (corpse.attrs ??= {}).leftToDieBy = dead.conditions.boundBy;
  corpse.attrs.bindingWitnessed = dead.attrs?.bindingWitnessed === true;
  s.touch(corpse);
}

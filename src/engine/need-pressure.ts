/** Persistent, paced reminders and bounded strain from leaving basic needs unanswered. */
import { MINUTE } from "./config";
import { can } from "./capabilities";
import { around, commandLink, t } from "./markup";
import { isAlive, isAwake, type AreaState, type Out } from "./state";
import type { Entity, NeedPressure, Needs } from "./types";

type Need = "hunger" | "thirst" | "energy";
const KEYS: Need[] = ["hunger", "thirst", "energy"];
const clockKey = (key: Need) => `${key}Minutes` as const;
const value = (n: Needs, key: Need) => n[key] ?? 100;
const burden = (s: AreaState, n: Needs, key: Need) => key === "energy" ? s.config.energy.warnAt - value(n, key) : value(n, key) - s.config.needs.warnAt;
const bad = (s: AreaState, n: Needs, key: Need) => key === "energy" ? burden(s, n, key) > 0 : burden(s, n, key) >= 0;

function stage(s: AreaState, n: Needs, memory: NeedPressure | undefined, key: Need): number {
  if (!bad(s, n, key)) return 0;
  const minutes = memory?.[clockKey(key)] ?? 0, cfg = s.config.needs;
  const critical = key === "energy" ? value(n, key) < s.config.energy.minToMove : value(n, key) >= cfg.criticalAt;
  const speed = critical ? 2 : 1;
  return minutes * speed >= cfg.restrictAfterMinutes ? 3 : minutes * speed >= cfg.slowAfterMinutes ? 2 : 1;
}

/** Current needs are authoritative: eating/drinking can relieve penalties immediately. */
export function needStrain(s: AreaState, e: Entity): 0 | 1 | 2 {
  if (!e.player || !e.needs) return 0;
  return Math.max(0, stage(s, e.needs, e.needPressure, "hunger") - 1, stage(s, e.needs, e.needPressure, "thirst") - 1) as 0 | 1 | 2;
}
export const needMoveMultiplier = (s: AreaState, e: Entity): number => [1, 1.25, 1.75][needStrain(s, e)]!;
export const needAttackMultiplier = (s: AreaState, e: Entity): number => [1, 1.15, 1.35][needStrain(s, e)]!;

export function needStrainNote(s: AreaState, e: Entity): string {
  const tier = needStrain(s, e);
  if (!tier) return "";
  return `Unanswered hunger or thirst: movement takes ${tier === 2 ? 75 : 25}% longer and attack recovery takes ${tier === 2 ? 35 : 15}% longer.${tier === 2 ? " Rushing, new work shifts and heavy crafting must wait." : ""} Walking, escaping, searching, trading, cooking and basic handcrafts remain available. Eat or drink to ease the strain.`;
}
export function strenuousNeedProblem(s: AreaState, e: Entity): string | undefined {
  if (needStrain(s, e) < 2) return;
  const hungry = stage(s, e.needs!, e.needPressure, "hunger") === 3;
  const thirsty = stage(s, e.needs!, e.needPressure, "thirst") === 3;
  return `You're too ${hungry && thirsty ? "hungry and thirsty" : hungry ? "weak from hunger" : "parched"} for that strenuous effort. ${hungry && thirsty ? "Eat and drink" : hungry ? "Eat something" : "Drink something"} first. You can still walk, search, trade, cook, make basic supplies, or defend yourself.`;
}

const WORDS: Record<Need, string[][]> = {
  hunger: [[], ["Your stomach growls. You should eat something soon.", "The hollow feeling in your stomach hasn't gone away."],
    ["Hunger is making your legs feel heavy. Find something to eat.", "You feel shaky on your feet; you've gone hungry too long."],
    ["You're running on empty. Every effort feels harder; food needs to come first.", "The weakness won't pass on its own. You need a meal before taking on heavy work."]],
  thirst: [[], ["Your mouth is dry. You need water.", "Your throat still feels dry. Make time for a drink."],
    ["Your thirst is wearing you down. Even walking takes more effort.", "Your mouth feels parched and your steps are getting heavier. Find a drink."],
    ["You're badly parched. Slow down and find something to drink before taking on heavy work.", "You can't keep ignoring your thirst. Your body needs water."]],
  energy: [[], ["You're getting tired. Find somewhere to rest soon.", "Your limbs still feel tired. A quiet rest would help."],
    ["Fatigue is catching up with you. Put your feet up for a while.", "Your legs feel leaden. Find a quiet moment to rest."],
    ["You're worn out. Rest or sleep before pushing yourself further.", "You keep having to gather your strength. Give yourself time to recover."]],
};

function recoveryHint(s: AreaState, e: Entity, needs: Need[]): string {
  const held = s.held(e.id), actions: string[] = [];
  const ready = (i: Entity) => !i.medicine && (!i.portions || i.portions.remaining > 0) && !i.food?.alcohol
    && !(i.attrs?.effects as { status: string }[] | undefined)?.some(effect => ["sick", "poisoned"].includes(effect.status));
  if (needs.includes("thirst")) {
    const drink = held.find(i => can(i, "drink") && (i.food?.water ?? 0) > 0 && ready(i));
    if (drink) actions.push(commandLink(`drink #${drink.id}`, `drink ${drink.name}`));
  }
  if (needs.includes("hunger")) {
    const food = held.find(i => i.food && i.food.nutrition > 0 && !can(i, "drink") && ready(i));
    if (food) actions.push(commandLink(`eat #${food.id}`, `eat ${food.name}`));
  }
  if (needs.includes("energy")) actions.push(t("cmd", "rest"));
  return actions.length ? `You can ${actions.join(" or ")}.` : `Check your ${commandLink("inventory", "pack")}, ${commandLink("search", "search for supplies")}, ${commandLink("trade", "trade")}, or keep walking to somewhere you can get help.`;
}

/** Freeze the exposure clock across logout/login and offline simulation; preserve existing strain. */
export function pauseNeedPressure(s: AreaState, e: Entity, now: number): void {
  if (!e.needPressure || !e.needs) return;
  e.needPressure.at = now;
  e.needPressure.levels = { ...e.needs };
  s.touch(e);
}

/** Called after simulation and after actions. A late tick emits one current reminder, never a backlog. */
export function updateNeedPressure(s: AreaState, e: Entity, now: number, out: Out, since = now, before = e.needs): void {
  if (!e.player || !e.needs || !isAlive(e)) return;
  if (!e.player.online) { pauseNeedPressure(s, e, now); return; }
  const memory = e.needPressure ??= { at: since, levels: { ...before! }, hungerMinutes: 0, thirstMinutes: 0, energyMinutes: 0, noticed: {}, notices: 0 };
  const oldStrain = Math.max(0, stage(s, memory.levels, memory, "hunger") - 1, stage(s, memory.levels, memory, "thirst") - 1);
  const minutes = Math.max(0, now - memory.at) / MINUTE;
  for (const key of KEYS) {
    if (!bad(s, e.needs, key)) {
      memory[clockKey(key)] = 0;
      delete memory.noticed[key];
    } else {
      // Count only the part after crossing the warning threshold, not the whole catch-up interval.
      const from = burden(s, memory.levels, key), to = burden(s, e.needs, key);
      const share = from >= 0 ? 1 : to > from ? Math.max(0, Math.min(1, to / (to - from))) : 0;
      memory[clockKey(key)] = Math.min(s.config.needs.restrictAfterMinutes, memory[clockKey(key)] + minutes * share);
    }
  }
  memory.at = now; memory.levels = { ...e.needs }; s.touch(e);
  if (!isAwake(e, now) || e.conditions?.resting === "sleep") return;
  const tier = needStrain(s, e);
  if (oldStrain > tier) {
    out.to(e.id, tier ? "You feel steadier, though hunger or thirst is still slowing you down." : "You feel steadier. Hunger and thirst are no longer slowing you down.");
    memory.lastNoticeAt = now;
  }
  const cfg = s.config.needs, gap = now - (memory.lastNoticeAt ?? -Infinity);
  if (gap < cfg.noticeGapMinutes * MINUTE) return;
  const pending = KEYS.filter(key => {
    const next = stage(s, e.needs!, memory, key);
    return next && (next > (memory.noticed[key] ?? 0) || gap >= cfg.remindEveryMinutes * MINUTE);
  });
  if (!pending.length) return;
  const lines = pending.map(key => {
    const next = stage(s, e.needs!, memory, key); memory.noticed[key] = next;
    const choices = WORDS[key][next]!;
    return choices[memory.notices % choices.length]!;
  });
  memory.lastNoticeAt = now; memory.notices++;
  out.to(e.id, around("warn", `${lines.join(" ")} ${tier ? `${needStrainNote(s, e)} ` : ""}${recoveryHint(s, e, pending)}`));
}

/** Food routines use actual belongings, cooking heat and the same shared pools as players. */
import { consumeSupplies, countSupplies, planSupplies, supplyUnits } from "./supplies";
import { findWith, qualityOf } from "./capabilities";
import { conditions } from "./conditions";
import { MINUTE } from "./config";
import { COOKS, TEMPLATES } from "./content";
import { createCampfire, wetHere } from "./fire";
import { catchFor, fishingBlocked, fishingPressure, giveCaughtFish, noteFishTaken } from "./fishing";
import { tackleKind } from "./tackle";
import { fishOrigins, nameFishMeal } from "./fish-cooking";
import { cookingFireHere, lightHere, wear } from "./interact";
import { protectedPickup } from "./loot";
import { ambientAction } from "./narration";
import { consumePortions, portionCount } from "./portions";
import { practice, skillBonus } from "./progression";
import { applyQuality } from "./quality";
import { mod } from "./rng";
import { DC, left, resourceFinds, resourcesOf, takeFromPool } from "./scavenge";
import { AreaState, Out } from "./state";
import { canSee } from "./stealth";
import type { Entity } from "./types";

type Resource = "food" | "wood" | "plants";
type Plan = { kind: "cook"; item: string } | { kind: "pickup"; item: string } | { kind: "fire" } | { kind: "gather"; resource: Resource } | { kind: "fish"; item: string };
type Work = Plan & { area: string; readyAt: number };
const RETRY = 10 * MINUTE;
const harmful = (e: Pick<Entity, "attrs">) => (e.attrs?.effects as { status: string }[] | undefined)?.some(x => ["sick", "poisoned", "bleeding"].includes(x.status));
const food = (e: Pick<Entity, "food" | "medicine">) => !!e.food && e.food.nutrition > 0 && !e.food.drink && !e.food.alcohol && !e.medicine;
const raw = (e: Entity) => !!COOKS[e.template ?? ""] && portionCount(e) > 0;
export const readyNpcFood = (e: Entity): boolean => food(e) && portionCount(e) > 0 && !raw(e) && !harmful(e);
const usableFood = (e: Entity) => readyNpcFood(e) || raw(e);
const fuel = (s: AreaState, n: Entity) => countSupplies(s.held(n.id), "firewood");
const canBuild = (s: AreaState) => s.area.outdoor && !wetHere(s) && !s.fire;
const loose = (s: AreaState, n: Entity, now: number, fits: (e: Entity) => boolean) => s.here().find(e => e.kind === "item" && !e.fixed && !e.container && (e.item?.weight ?? 1) <= 10 && fits(e) && canSee(s, n, e, now) && !protectedPickup(s, e, now));

/** Read-only evidence for conversation and inspection; stale work must not become a story. */
export function activeNpcFoodWork(s: AreaState, n: Entity, now: number): Work | undefined {
  const work = n.attrs?.npcFoodWork as Work | undefined;
  if (!work || work.area !== s.area.id || n.loc.area !== s.area.id || n.npc?.mind?.goal?.kind !== "eat") return;
  const item = "item" in work ? s.held(n.id).find(e => e.id === work.item) : undefined;
  if (work.kind === "cook") return item && raw(item) && cookingFireHere(s) ? work : undefined;
  if (work.kind === "fish") return item && findWith([item], "fishing") && !fishingBlocked(s, n, now) ? work : undefined;
  if (work.kind === "gather") return lightHere(s, now) && finds(s, work.resource, now).length ? work : undefined;
}

function finds(s: AreaState, resource: Resource, now: number, onlyReady = false) {
  if (!resourcesOf(s.area).includes(resource)) return [];
  return resourceFinds(s.area, resource).filter(f => {
    const t = TEMPLATES[f.template];
    if (!t) return false;
    const suitable = resource === "wood" ? ["firewood", "plank"].includes(f.template)
      : food(t) && (COOKS[f.template] ? !onlyReady : !harmful(t));
    return suitable && left(s, resource === "food" ? `tier:${f.tier}` : `res:${resource}`, now) >= 1;
  });
}

export function npcFoodPlan(s: AreaState, n: Entity, now: number): Plan | undefined {
  const held = s.held(n.id);
  if (held.some(readyNpcFood)) return;
  const work = n.attrs?.npcFoodWork as Work | undefined;
  if (work?.area === s.area.id) return work;
  if (Number(n.attrs?.npcFoodRetryAt ?? 0) > now) return;
  const ingredient = held.find(raw), heat = cookingFireHere(s);
  if (ingredient && heat) return { kind: "cook", item: ingredient.id };
  const lying = loose(s, n, now, e => readyNpcFood(e) || !ingredient && usableFood(e) && (heat || canBuild(s)));
  if (lying) return { kind: "pickup", item: lying.id };
  if (ingredient && canBuild(s)) {
    if (fuel(s, n) >= 2) return { kind: "fire" };
    const wood = loose(s, n, now, e => supplyUnits("firewood", e) > 0);
    if (wood) return { kind: "pickup", item: wood.id };
    if (lightHere(s, now) && finds(s, "wood", now).length) return { kind: "gather", resource: "wood" };
  }
  const gear = !ingredient && findWith(held, "fishing");
  if (gear && !fishingBlocked(s, n, now)) return { kind: "fish", item: gear.id };
  if (lightHere(s, now)) {
    const onlyReady = !!ingredient || !heat && !canBuild(s);
    if (s.area.outdoor && finds(s, "plants", now, onlyReady).length) return { kind: "gather", resource: "plants" };
    if (finds(s, "food", now, onlyReady).length) return { kind: "gather", resource: "food" };
  }
}

/** Interruptions discard the task, never its ingredients. */
export function cancelNpcFood(s: AreaState, n: Entity): void {
  if (n.attrs?.npcFoodWork) { delete n.attrs.npcFoodWork; s.touch(n); }
}

export function provisionNpc(s: AreaState, n: Entity, plan: Plan, now: number, realNow: number): Out {
  const out = new Out(), attrs = n.attrs ??= {};
  const say = (actions: string[]) => { const line = ambientAction(s, n, actions, realNow); if (line) out.room(line); };
  const record = (type: "craft" | "take" | "use", text: string, target?: string) => out.event({ type, at: now, actor: n.id, target, text: `${n.name} ${text}` });
  const held = s.held(n.id);
  if (plan.kind === "pickup") {
    const item = s.get(plan.item);
    if (!item || item.loc.area !== s.area.id || item.fixed || protectedPickup(s, item, now) || !canSee(s, n, item, now)) return out;
    item.loc = { in: n.id }; s.touch(item);
    say([`picks up ${item.name} and puts it aside for a meal`]);
    record("take", `picked up ${item.name} for a meal`, item.id);
    return out;
  }
  if (plan.kind === "fire") {
    if (cookingFireHere(s) || !canBuild(s) || fuel(s, n) < 2) return out;
    const plan = planSupplies(s.held(n.id), new Map([["firewood", 2]]));
    consumeSupplies(s, [n], plan.takes);
    const fire = createCampfire(s, now);
    say(["arranges wood in a small fire ring and gets a cooking fire going"]);
    record("craft", "built a cooking fire", fire.id);
    return out;
  }
  const ingredient = "item" in plan ? held.find(e => e.id === plan.item) : undefined;
  if (plan.kind === "cook" && (!ingredient || !raw(ingredient) || !cookingFireHere(s)) ||
    plan.kind === "fish" && (!ingredient || !findWith([ingredient], "fishing") || fishingBlocked(s, n, now)) ||
    plan.kind === "gather" && !lightHere(s, now)) { cancelNpcFood(s, n); return out; }
  const work = attrs.npcFoodWork as Work | undefined;
  if (!work || work.area !== s.area.id) {
    attrs.npcFoodWork = { ...plan, area: s.area.id, readyAt: now + (plan.kind === "cook" ? 5 : 10) * MINUTE };
    s.touch(n);
    say(plan.kind === "cook" ? [`sets ${ingredient!.name} over the heat and watches it cook`]
      : plan.kind === "fish" ? [tackleKind(ingredient!) === "spear" ? "wades into the shallows with a spear and stands still" : "casts a line and settles down to watch the water"]
      : plan.resource === "wood" ? ["looks for dry fallen wood for a cooking fire"]
      : s.area.outdoor && !s.area.tags?.includes("loot:food") ? ["checks the nearby plants for something edible"] : ["searches the shelves and storage corners for food"]);
    return out;
  }
  if (now < work.readyAt) return out;
  cancelNpcFood(s, n);
  attrs.npcFoodRetryAt = now + RETRY; s.touch(n);
  if (plan.kind === "cook") {
    const result = COOKS[ingredient!.template!]!, quality = ingredient!.quality;
    const sourceFish = fishOrigins([ingredient!]);
    if (!consumePortions(s, ingredient!)) return out;
    const meal = s.give(n, result, now);
    if (quality) applyQuality(meal, quality.tier, quality.level, "cooking");
    nameFishMeal(s, meal, sourceFish);
    practice(s, n, "cooking", now, out);
    say([`takes ${meal.name} off the heat and lets it cool`]);
    record("craft", `cooked ${meal.name}`, meal.id);
  } else if (plan.kind === "fish") {
    const roll = s.rng.die(20) + mod(n.stats?.wits ?? 10) + skillBonus(s, n, "survival")
      + (qualityOf(ingredient!, "fishing") >= 3 ? 8 : 5) + conditions(s, now).fish - Math.floor(fishingPressure(s, now));
    if (roll < s.config.fishing.dc) { say([tackleKind(ingredient!) === "spear" ? "wades out again without a fish" : "draws in the line without a fish and packs the tackle away"]); return out; }
    const caught = catchFor(s, "near"), fish = giveCaughtFish(s, n, caught, now);
    noteFishTaken(s, now); wear(s, n, ingredient!, out);
    practice(s, n, "survival", now, out);
    say([`lands ${fish.name} and packs it away to cook`]);
    out.event({ type: "take", at: now, actor: n.id, target: fish.id, text: `${n.name} caught ${fish.name}`, data: { action: "fish", lengthCm: caught.lengthCm } });
  } else {
    const candidates = finds(s, plan.resource, now, plan.resource !== "wood" && (held.some(raw) || !cookingFireHere(s) && !canBuild(s)));
    const roll = s.rng.die(20) + mod(n.stats?.wits ?? 10) + skillBonus(s, n, "survival") + conditions(s, now).search;
    const found = s.rng.pick(candidates.filter(f => roll >= DC[f.tier]));
    if (!found) { say(["finishes searching without finding anything useful for a meal"]); return out; }
    takeFromPool(s, plan.resource === "food" ? `tier:${found.tier}` : `res:${plan.resource}`, now);
    const item = s.give(n, found.template, now);
    practice(s, n, "survival", now, out);
    say([`finds ${item.name} and keeps it for the meal`]);
    record("take", `gathered ${item.name}`, item.id);
  }
  return out;
}

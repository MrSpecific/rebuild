import { cookingYield } from "./cooking-yield";
/** Paid NPC work. Every selection is revalidated before money or materials change hands. */
import { addStatus } from "./statuses";
import { COOKING_RECIPES, TEMPLATES, type CookingRecipe } from "./content";
import { accepted, amountFor, balance, choosePayment, fmt, paidText, pay, priceText, splitCurrency } from "./currencies";
import { dealFactor } from "./economy";
import { changePurse } from "./trader-tastes";
import { maxDurability, wearText } from "./interact";
import { showMenu, type MenuOption } from "./menus";
import { consumePortions, portionCount } from "./portions";
import { improveMade, skillBonus } from "./progression";
import { qualityRank } from "./quality";
import { attitudeOf, heldAgainst, opinionOf, refusingGifts, relationship, remember } from "./relationships";
import { canSee } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake, matchTier, newId } from "./state";
import type { Entity } from "./types";

export const SERVICES = {
  repair: { name: "Repair equipment", description: "Restore worn equipment to full durability. Supplies included." },
  reinforce: { name: "Pad clothing or armor", description: "Add +1 insulation, and +1 damage absorption to body armor. Once per item; supplies included." },
  cook: { name: "Prepare a meal", description: "Cook a batch from your carried ingredients. The cook supplies the fire and their cooking skill." },
  treat: { name: "Treat wounds", description: "Restore HP and stop bleeding. Dressings included; does not cure poison or sickness." },
  recharge: { name: "Recharge a battery", description: "Fully recharge a radio or battery-powered light. Supplies included." },
} as const;
export type Service = keyof typeof SERVICES;
type Context = { now: number; realNow: number };
interface Request { provider: string; service: Service; target: string }
interface Plan extends Request { description: string; value: number; item?: Entity; recipe?: CookingRecipe; needs?: { id: string; qty: number }[]; healing?: number }
interface Quote extends Request { id: string; area: string; until: number; terms: string }

/** Template fallback makes services available on NPCs already stored in saved worlds. */
export function servicesOf(npc: Entity): Service[] {
  const values = npc.attrs?.services ?? TEMPLATES[npc.template ?? ""]?.attrs?.services;
  return Array.isArray(values) ? values.filter((v): v is Service => typeof v === "string" && Object.hasOwn(SERVICES, v)) : [];
}

function fighting(s: AreaState, actor: Entity, now: number): boolean {
  const active = (e: Entity) => isAlive(e) && isAwake(e, now) && !e.conditions?.bound;
  const target = typeof actor.attrs?.target === "string" ? s.get(actor.attrs.target) : undefined;
  return !!target && target.loc.area === s.area.id && active(target)
    || s.here().some(e => e.id !== actor.id && e.attrs?.target === actor.id && active(e));
}
function providerProblem(s: AreaState, me: Entity, npc: Entity, now: number): string | undefined {
  if (!s.here().includes(npc) || !canSee(s, me, npc, now)) return "That specialist is no longer available here.";
  if (!isAlive(npc) || (npc.stats?.hp ?? 1) <= 0 || !isAwake(npc, now) || npc.conditions?.bound || npc.conditions?.resting === "sleep"
    || (npc.conditions?.stunnedUntil ?? 0) > now) return `${capitalize(npc.name)} can't work right now.`;
  if (attitudeOf(npc, me, now) === "hostile" || refusingGifts(npc, me, now) || heldAgainst(npc, me, now) !== undefined) return `${capitalize(npc.name)} refuses to work for you.`;
  if (fighting(s, me, now) || fighting(s, npc, now)) return "Finish the fighting before asking for services.";
}
export function serviceProviders(s: AreaState, me: Entity, now: number): Entity[] {
  return s.here().filter(e => e.npc && servicesOf(e).length && !providerProblem(s, me, e, now));
}
export function serviceHint(npc: Entity): string {
  return servicesOf(npc).length ? `Services: ${servicesOf(npc).map(id => SERVICES[id].name.toLowerCase()).join(", ")}. Type 'services ${npc.keywords[0]}'.` : "";
}

const apparel = (item: Entity) => !!item.armor || !!item.wearable && !item.container;
function eligible(npc: Entity, service: Service, item: Entity): boolean {
  if (!item.item || item.fixed || (item.item.qty ?? 1) !== 1) return false;
  if (service === "repair") {
    const clothingOnly = (npc.attrs?.serviceRepairs ?? TEMPLATES[npc.template ?? ""]?.attrs?.serviceRepairs) === "apparel";
    // Durability on fuel, tape, medicines and other supplies counts contents, not repairable damage.
    const equipment = apparel(item) || !!item.weapon && !item.attrs?.improvised;
    return equipment && !!maxDurability(item) && Number(item.attrs?.worn ?? 0) > 0 && !item.portions && !item.attrs?.refillWith
      && (!clothingOnly || apparel(item));
  }
  if (service === "reinforce") return apparel(item) && !item.attrs?.serviceReinforced;
  if (service === "recharge") return !!item.radio && item.radio.charge < 100 || !!item.lamp && !item.lamp.flame && item.lamp.charge < 100;
  return false;
}

function ingredients(recipe: CookingRecipe): { id: string; qty: number }[] {
  const counts = new Map<string, number>();
  for (const id of recipe.uses) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].map(([id, qty]) => ({ id, qty }));
}
const ingredientName = ({ id, qty }: { id: string; qty: number }) => `${qty} × ${TEMPLATES[id]!.name.replace(/^(a|an|the) /, "")}`;
const heldCount = (s: AreaState, me: Entity, id: string) => s.held(me.id).filter(e => e.template === id && !e.fixed).reduce((n, e) => n + portionCount(e), 0);

/** No mutation: used for both quotes and final validation. */
function plan(s: AreaState, me: Entity, npc: Entity, request: Request, now: number): Plan | string {
  if (!servicesOf(npc).includes(request.service)) return `${capitalize(npc.name)} doesn't offer that service.`;
  const blocked = providerProblem(s, me, npc, now);
  if (blocked) return blocked;
  const { service, target } = request;
  let description: string, base: number;
  const result: Partial<Plan> = {};
  if (service === "treat") {
    if (!me.stats) return "You don't need wound treatment.";
    const healing = Math.min(me.stats.maxHp - me.stats.hp, 12 + 2 * skillBonus(s, npc, "medicine"));
    const bleeding = !!me.conditions?.bleeding && me.conditions.bleeding.until > now;
    if (healing <= 0 && !bleeding) return "You have no wounds that need treatment.";
    result.healing = Math.max(0, healing);
    description = `Restore ${Math.max(0, healing)} HP${bleeding ? " and stop bleeding" : ""}`;
    base = 3 + Math.max(0, healing) * 0.2 + (bleeding ? 2 : 0);
  } else if (service === "cook") {
    const recipe = COOKING_RECIPES.find(r => r.id === target);
    if (!recipe) return "That meal is no longer available.";
    const needs = ingredients(recipe), missing = needs.filter(i => heldCount(s, me, i.id) < i.qty);
    if (missing.length) return `Bring the missing ingredients in your inventory or worn bags: ${missing.map(i => ingredientName({ ...i, qty: i.qty - heldCount(s, me, i.id) })).join(", ")}. Nothing spent.`;
    result.recipe = recipe; result.needs = needs;
    description = `Prepare ${cookingYield(recipe)} of ${recipe.keywords[0]}, using ${needs.map(ingredientName).join(" + ")}`;
    base = 2 + recipe.servings;
  } else {
    const item = s.held(me.id).find(e => e.id === target);
    if (!item) return "The selected item is no longer in your inventory or worn bags.";
    if (!eligible(npc, service, item)) return `${capitalize(item.name)} doesn't need or support that service.${service === "reinforce" && item.attrs?.serviceReinforced ? " It has already been reinforced." : ""}`;
    result.item = item;
    if (service === "repair") {
      description = `Repair ${item.name} to full durability`;
      base = 2 + (item.item?.value ?? 0) * 0.3 * Math.min(1, Number(item.attrs!.worn) / maxDurability(item)!);
    } else if (service === "reinforce") {
      description = `Pad ${item.name}: +1 insulation${item.armor ? ", +1 damage absorption" : ""} (once per item)`;
      base = 6 + (item.item?.value ?? 0) * 0.1;
    } else {
      description = `Recharge ${item.name} to 100%`;
      base = 2 + (100 - (item.radio?.charge ?? item.lamp!.charge)) * 0.05;
    }
  }
  // Personal opinion, rather than a shared mood: trusted customers pay up to 25% less.
  const multiplier = (1 - Math.max(-50, Math.min(50, opinionOf(npc, me, now))) * 0.005) * dealFactor(s, npc, me, "buy", now, false);
  return { ...request, ...result, description, value: Math.round(base * multiplier * 100) / 100 };
}

function menu(s: AreaState, me: Entity, title: string, options: MenuOption[], page: number, command: string, hint?: string): Out {
  const last = Math.max(0, Math.ceil(options.length / 6) - 1), p = Math.min(last, Math.max(0, page));
  const shown = options.slice(p * 6, p * 6 + 6);
  const paging = splitCurrency(command, "with"), pageCommand = (n: number) => `${paging.rest} page ${n}${paging.currency ? ` with ${paging.currency}` : ""}`;
  if (p > 0) shown.push({ label: "Previous page", cmd: pageCommand(p) });
  if (p < last) shown.push({ label: "Next page", cmd: pageCommand(p + 2) });
  shown.push({ label: "Cancel", cmd: "cancel" });
  const text = showMenu(me, { title: title + (last ? ` (page ${p + 1}/${last + 1})` : ""), options: shown, hint });
  s.touch(me); return new Out().to(me.id, text);
}

function choices(s: AreaState, me: Entity, npc: Entity, service: Service, now: number): { label: string; target: string; words: string }[] {
  if (service === "treat") return typeof plan(s, me, npc, { provider: npc.id, service, target: "" }, now) === "string" ? [] : [{ label: "Your wounds", target: "", words: "" }];
  if (service === "cook") return COOKING_RECIPES.map(r => ({ label: `${r.keywords[0]} (${cookingYield(r)}; ${ingredients(r).map(i => `${ingredientName(i)} [${heldCount(s, me, i.id)}/${i.qty}]`).join(", ")})`, target: r.id, words: r.keywords[0]! }));
  return s.held(me.id).filter(e => eligible(npc, service, e)).map(e => ({ label: e.name + (service === "repair" ? ` (${wearText(e)})` : ""), target: e.id, words: e.name.replace(/^(a|an|the) /, "") }));
}

export function serviceCompletions(s: AreaState, me: Entity, now: number): { label: string; fill: string }[] {
  return serviceProviders(s, me, now).flatMap(npc => servicesOf(npc).flatMap(service => choices(s, me, npc, service, now)
    .filter(c => typeof plan(s, me, npc, { provider: npc.id, service, target: c.target }, now) !== "string")
    .map(c => ({ label: `${SERVICES[service].name}${c.words ? `: ${c.label}` : ""} — ${npc.name}`, fill: `${service}${c.words ? ` ${c.words}` : ""} at ${npc.name}` }))));
}

/** Conversation offers only work the provider can currently do with this player's belongings. */
export function hasServiceWork(s: AreaState, me: Entity, npc: Entity, service: Service, now: number): boolean {
  return servicesOf(npc).includes(service) && !providerProblem(s, me, npc, now)
    && choices(s, me, npc, service, now).some(c => typeof plan(s, me, npc, { provider: npc.id, service, target: c.target }, now) !== "string");
}

function terms(s: AreaState, npc: Entity, p: Plan, now: number): string {
  return JSON.stringify([p.description, p.value, accepted(s, npc).map(([id]) => [id, amountFor(s, p.value, id, now, "pay", npc)])]);
}
function quote(s: AreaState, me: Entity, npc: Entity, p: Plan, ctx: Context): Out {
  const q: Quote = { id: newId("service"), provider: npc.id, service: p.service, target: p.target, area: s.area.id, until: ctx.realNow + 120_000, terms: terms(s, npc, p, ctx.now) };
  (me.attrs ??= {}).serviceQuote = q;
  const options = accepted(s, npc).map(([id]) => {
    const cost = amountFor(s, p.value, id, ctx.now, "pay", npc), have = balance(s, me, id);
    return { label: `Pay ${fmt(id, cost)} (you have ${fmt(id, have)}${cost > have ? "; not enough" : ""})`, cmd: `service confirm ${q.id} with ${id}` };
  });
  options.push({ label: "Automatic payment (may combine currencies)", cmd: `service confirm ${q.id} with auto` });
  return menu(s, me, `${capitalize(npc.name)}: ${p.description}. Choose payment; nothing spent yet.`, options, 0, "services", "Tap a payment or type its number. Cancel leaves everything unchanged.");
}

function finish(s: AreaState, me: Entity, npc: Entity, p: Plan, currency: string, now: number): Out {
  const payment = choosePayment(s, me, p.value, now, npc, currency);
  if ("error" in payment) return new Out().to(me.id, payment.error);
  // plan() checked every need before entering this synchronous transaction. Never use ground or NPC supplies as ingredients.
  for (const need of p.needs ?? []) {
    let left = need.qty;
    for (const item of s.held(me.id).filter(e => e.template === need.id && !e.fixed).sort((a, b) => qualityRank(a) - qualityRank(b))) {
      const n = Math.min(left, portionCount(item));
      if (n) consumePortions(s, item, n);
      left -= n; if (!left) break;
    }
  }
  pay(s, me, payment);
  changePurse(s, npc, p.value, now);
  delete (me.attrs ??= {}).serviceQuote;
  if (p.service === "repair") (p.item!.attrs ??= {}).worn = 0;
  if (p.service === "reinforce") {
    const item = p.item!;
    (item.attrs ??= {}).serviceReinforced = true;
    item.attrs.insulation = Number(item.attrs.insulation ?? 0) + 1;
    if (item.armor) item.armor.soak++;
  }
  if (p.service === "recharge") {
    if (p.item!.radio) p.item!.radio.charge = 100;
    else { p.item!.lamp!.charge = 100; p.item!.lamp!.updatedAt = now; }
  }
  if (p.service === "treat") {
    me.stats!.hp = Math.min(me.stats!.maxHp, me.stats!.hp + p.healing!);
    if (me.stats!.hp < me.stats!.maxHp) addStatus(s, me, "dressed", now, undefined, { quiet: true });
    delete (me.conditions ??= {}).bleeding;
  }
  if (p.recipe) for (let n = 0; n < p.recipe.servings; n++) improveMade(s, npc, s.give(me, p.recipe.makes, now), "cooking");
  if (p.item) s.touch(p.item);
  const rel = relationship(npc, me) ?? remember(s, npc, me, now, "conversation", `Completed ${p.service} for ${me.name}.`, 0);
  const receipts = rel.services ??= {};
  receipts[p.service] = { count: (receipts[p.service]?.count ?? 0) + 1, at: now,
    item: p.item?.name ?? (p.recipe ? TEMPLATES[p.recipe.makes]!.name : "your wounds") };
  s.touch(npc);
  s.touch(me);
  return new Out().to(me.id, `${capitalize(npc.name)} completes the work: ${p.description}. You pay ${paidText(payment.parts)}.`)
    .room(`${me.name} pays ${npc.name} for ${SERVICES[p.service].name.toLowerCase()}.`, me.id)
    .event({ type: "use", at: now, actor: me.id, target: npc.id, text: `${me.name} paid for ${p.service}`, data: { service: p.service, item: p.item?.id, recipe: p.recipe?.id, spent: payment.parts } });
}

export function npcServiceCommand(s: AreaState, me: Entity, args: string, ctx: Context, listing = false): Out {
  const say = (text: string) => new Out().to(me.id, text);
  if (!isAlive(me) || !isAwake(me, ctx.now) || me.conditions?.bound || me.conditions?.resting === "sleep"
    || (me.conditions?.stunnedUntil ?? 0) > ctx.now) return say("You need to be awake and free to arrange services.");
  const { rest, currency } = splitCurrency(args, "with");
  const confirmation = /^confirm\s+(\S+)$/.exec(rest);
  if (!listing && confirmation) {
    const q = me.attrs?.serviceQuote as Quote | undefined;
    if (!q || q.id !== confirmation[1] || q.area !== s.area.id || ctx.realNow > q.until) return say("That service quote is no longer available. Ask for the service again.");
    const npc = s.get(q.provider);
    if (!npc) return say("That specialist is no longer available here.");
    const p = plan(s, me, npc, q, ctx.now);
    if (typeof p === "string") return say(p);
    if (!currency || q.terms !== terms(s, npc, p, ctx.now)) return quote(s, me, npc, p, ctx);
    return finish(s, me, npc, p, currency, ctx.now);
  }
  const pageMatch = /(?:^|\s+)page\s+(\d+)$/i.exec(rest), page = pageMatch ? Math.max(0, Number(pageMatch[1]) - 1) : 0;
  const query = (pageMatch ? rest.slice(0, pageMatch.index) : rest).trim();
  const named = listing ? undefined : /^(\S+)(?:\s+([\s\S]*))?$/.exec(query);
  const service = named?.[1]?.toLowerCase() as Service | undefined;
  if (service && !Object.hasOwn(SERVICES, service)) return say("Choose 'service repair', 'service reinforce', 'service cook', 'service treat', or 'service recharge'. 'services' shows local specialists.");
  const tail = listing ? query : named?.[2]?.trim() ?? "";
  const at = listing ? undefined : /^(.*?)\bat\s+(.+)$/i.exec(tail);
  const providerQuery = listing ? tail : at?.[2]?.trim();
  const targetQuery = listing ? "" : (at ? at[1]! : tail).trim().replace(/^(my|the)\s+/i, "");
  const present = s.here().filter(e => e.npc && servicesOf(e).length && canSee(s, me, e, ctx.now));
  const providers = providerQuery ? present.filter(e => providerQuery.startsWith("#") ? e.id === providerQuery.slice(1) : matchTier(e, providerQuery) >= 3)
    : serviceProviders(s, me, ctx.now).filter(e => !service || servicesOf(e).includes(service));
  if (!providers.length) return say(providerQuery ? "That specialist isn't available here. Try 'services'." : "Nobody available here offers that service. Look for a mechanic, tailor, cook, medic, herbalist, or radio tinker.");
  if (providers.length > 1) return menu(s, me, "Choose a specialist:", providers.map(npc => ({ label: npc.name, cmd: service ? `service ${service}${targetQuery ? ` ${targetQuery}` : ""} at #${npc.id}${currency ? ` with ${currency}` : ""}` : `services #${npc.id}` })), page,
    listing || !service ? `services${providerQuery ? ` ${providerQuery}` : ""}` : `service ${service}${targetQuery ? ` ${targetQuery}` : ""}${providerQuery ? ` at ${providerQuery}` : ""}${currency ? ` with ${currency}` : ""}`);
  const npc = providers[0]!, blocked = providerProblem(s, me, npc, ctx.now);
  if (blocked) return say(blocked);
  if (!service) return menu(s, me, `${capitalize(npc.name)} offers services. Fees include supplies; meals use your ingredients. Your relationship affects prices.`, servicesOf(npc).map(id => ({ label: `${SERVICES[id].name} — ${SERVICES[id].description}`, cmd: `service ${id} at #${npc.id}` })), page, `services #${npc.id}`);
  if (!servicesOf(npc).includes(service)) return say(`${capitalize(npc.name)} doesn't offer that service.`);
  let target = "";
  if (service === "treat") {
    if (targetQuery && !/^(me|myself|self|wounds)$/i.test(targetQuery)) return say("Wound treatment is for you. Use 'service treat'.");
  } else {
    const options = choices(s, me, npc, service, ctx.now);
    if (targetQuery.startsWith("#")) target = targetQuery.slice(1);
    else if (targetQuery) {
      const hits = options.map(o => ({ ...o, tier: service === "cook" ? matchTier({ name: o.words, keywords: COOKING_RECIPES.find(r => r.id === o.target)!.keywords }, targetQuery) : matchTier(s.get(o.target)!, targetQuery) })).filter(o => o.tier >= 3).sort((a, b) => b.tier - a.tier);
      if (hits.length === 1 || hits.length > 1 && hits[0]!.tier > hits[1]!.tier) target = hits[0]!.target;
      else if (!hits.length) return say(`No eligible match for "${targetQuery}". Try 'service ${service}' to see what can be done.`);
      else return menu(s, me, "Which one?", hits.map(o => ({ label: o.label, cmd: `service ${service} #${o.target} at #${npc.id}${currency ? ` with ${currency}` : ""}` })), page, `service ${service} ${targetQuery} at #${npc.id}${currency ? ` with ${currency}` : ""}`);
    }
    if (!target) {
      if (!options.length) return say(`Nothing you carry needs or supports ${SERVICES[service].name.toLowerCase()}.`);
      return menu(s, me, `${capitalize(npc.name)}: ${SERVICES[service].description}`, options.map(o => {
        const p = plan(s, me, npc, { provider: npc.id, service, target: o.target }, ctx.now);
        return { label: `${o.label}${typeof p === "string" ? " — ingredients missing" : ` — ${priceText(s, p.value, ctx.now, npc)}`}`, cmd: `service ${service} #${o.target} at #${npc.id}${currency ? ` with ${currency}` : ""}` };
      }), page, `service ${service} at #${npc.id}${currency ? ` with ${currency}` : ""}`);
    }
  }
  const p = plan(s, me, npc, { provider: npc.id, service, target }, ctx.now);
  if (typeof p === "string") return say(p);
  return currency ? finish(s, me, npc, p, currency, ctx.now) : quote(s, me, npc, p, ctx);
}

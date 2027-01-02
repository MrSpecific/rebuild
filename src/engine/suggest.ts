import { canMeditate } from "./meditation";
import { roofed } from "./shelter";
import { jobsView } from "./journal-view";
import { tradeMissionReplies } from "./trade-missions";
import { freshCorpse } from "./corpse-weather";
import { DIGGING, diggingProblem, earthSites } from "./earthworks";
import { burnCorpseProblem, disposalWater } from "./corpse-disposal";
import { BUILDING_PLANS } from "./construction-catalog";
import { CONSTRUCTION, buildingSupplyAvailable, buildingWorkProblem, constructionPlaceProblem, constructionSites, managesBuilding } from "./construction";
import { searchableNpc } from "./loot";
/**
 * What the command line suggests: for each command, only what it would really work on, here and now.
 *
 * Every command has a kind of target (KIND_OF), and every kind has a rule (KINDS) that asks what the
 * command itself asks: who'd trade, what's locked, what you have the tools for. A new command with a
 * target needs a line in KIND_OF and, if no kind fits, a rule in KINDS. test/suggest.test.ts runs
 * what's offered and fails if the game says no.
 *
 * Suggestions run on every status, so they never change anything or roll dice. They never give away
 * what the player hasn't noticed: everything starts from what they can see (`apparent`). Things worth
 * finding out by trying (what scenery does, a secret use for an item) aren't offered.
 */
import { combatTargets } from "./actions";
import { affordanceTools } from "./affordances";
import { catchmentsHere } from "./rain-catchments";
import { hasFlag } from "./dialog";
import { PRONOUNS } from "./pronouns";
import { DISTILLATIONS, FERMENTATIONS } from "./apothecary-catalog";
import { baseHere, breakInProblem, claimProblem, stashLock } from "./bases";
import { autoOn } from "./auto-travel";
import { bookmarksOf, lookupArea } from "./bookmarks";
import { barrierOn, isStructure, mayPass, structureProblem } from "./building";
import { hiding } from "./bystanders";
import { can, findWith, isCapability } from "./capabilities";
import { gearFor, gearHolding, gearRefuses, isWorn, shieldOf } from "./carry";
import { CALM, COERCION } from "./coercion";
import {
  COMMANDS, apparent, canAct, carriedBy, findRecipe, followersOf, hasFire, inFight, isPerson, isRemains, itemLabel, journeyProblem, knownExits, mealIngredients, missingFor, WRITING_WORDS, findScenery, roadHours, stepEnergy, travelBlock, wayEnergy,
  repeatApplicable, sellable, traderHere, visible, cookingHeat, lightMeal, travelCraftAllowed, strenuousCraft, carvingTargets, campWood,
} from "./commands";
import { staysPut, ownTrip, tripOf, travelWork } from "./trips";
import { canJourneyStop, restOf, turnBackProblem } from "./journeys";
import { comparer } from "./compare";
import { HOUR, MINUTE } from "./config";
import { COOKING_RECIPES, COOKS, RECIPES, TEMPLATES } from "./content";
import { cookingYield } from "./cooking-yield";
import { holderOf } from "./grappling";
import { CURRENCIES, accepted, balance, choosePayment, currencyOfTemplate, priceText, worthHere } from "./currencies";
import { dealFactor, priceFor, restock, stockOf } from "./economy";
import { campfireHere, fireFuelRoom, flammable, igniter } from "./fire";
import { supplyBundle } from "./supplies";
import { fishingView, fishingWater } from "./fishing";
import { floodShut } from "./ground";
import { HELP_TOPICS } from "./help";
import { strenuousNeedProblem } from "./need-pressure";
import { BARTER } from "./haggle";
import { exitOpen, lightHere, maxDurability, toolsFor } from "./interact";
import { offeredItem } from "./loot";
import { serviceCompletions, serviceProviders } from "./npc-services";
import { ingredientCount, portionCount } from "./portions";
import { PRESERVATION_RECIPES, PRESERVATION_STATIONS } from "./preservation-catalog";
import { radioStatus, radiosHeld, selectedRadio } from "./radio";
import { attitudeOf, heldAgainst, refusingGifts, relationship } from "./relationships";
import { isGone } from "./ruins";
import { isCargo } from "./runs";
import { RESOURCES, resourcesOf } from "./scavenge";
import { shiftOf, workAt } from "./shifts";
import { NO_TARGET, SOCIALS } from "./socials";
import { stackKey } from "./stacks";
import { capitalize, isAlive, isAwake, isBody, parseQuery, AreaState } from "./state";
import { blockedBy, curesOf, hasStatus } from "./statuses";
import { sneaking, stealthReady } from "./stealth";
import { PHRASES, STYLE_VERBS, VERBS } from "./synonyms";
import { cannotPair, coverHere, loadedIn, offhandOf, opponents, rangeBetween, weaponTraits } from "./tactics";
import { canTrade } from "./trade-access";
import { mindedPerson, playerProblem } from "./theft";
import { BREWS } from "./refreshments";
import { covers, purseOf } from "./trader-tastes";
import { tradeOf } from "./trade";
import { RIDE_VERBS, canBoard, rideOf, ridesHere } from "./transport";
import { listName } from "./variety";
import { careKind, needsCare, type CareKind } from "./upkeep";
import { wildlifeTrackOptions } from "./wildlife";
import { isAnimal } from "./world-actions";
import type { Entity, Exit, Scenery } from "./types";

export interface PickOption {
  /** What the list shows. */
  label: string;
  /** What gets typed after the verb. */
  fill: string;
  /** The kind to pick from next, when there's a second half: "give beans to ", then who. */
  then?: string;
}
export type TargetKind = string;

// ---------- Naming things ----------

const ORDINAL_WORDS = ["", "", "second ", "third ", "fourth ", "fifth ", "sixth ", "seventh ", "eighth ", "ninth ", "tenth "];

const nth = (n: number) => `${n}${[11, 12, 13].includes(n % 100) ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

interface Handle { fill: string; /** Which of those with its name it is. */ n: number }

/** A list of things and how to type each so that it's found again among them all ("tall scarred raider", "second rag"). */
class Pool {
  private counted = new Map<Entity, { base: string; n: number }>();
  private known = new Map<Entity, Handle | undefined>();
  /** Everything here by each of its exact names, in the order `find` counts them. */
  private named?: Map<string, Entity[]>;
  constructor(private s: AreaState, readonly list: Entity[]) {
    const seen = new Map<string, number>();
    for (const e of list) {
      if (this.counted.has(e)) continue;
      const base = e.kind === "player" ? e.name : e.name.toLowerCase().replace(/^(a|an|the|some)\s+/, "").replace(/,/g, "");
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      this.counted.set(e, { base, n });
    }
  }
  /** What `find` would come to on the exact name alone, which it tries first: looking each thing up in turn takes seconds in a full pack. */
  private exactly(words: string): Entity | undefined {
    if (!this.named) {
      this.named = new Map();
      const players = this.list.some((e) => e.kind === "player");
      for (const e of players ? [...this.list].sort((a, b) => Number(b.kind === "player") - Number(a.kind === "player")) : this.list) {
        const name = e.name.toLowerCase();
        for (const k of new Set([name, name.replace(/^(a|an|the|some)\s+/, ""), ...(e.kind === "npc" ? [listName(e).toLowerCase()] : [])])) {
          const all = this.named.get(k);
          if (all) all.push(e); else this.named.set(k, [e]);
        }
      }
    }
    const { raw, nth } = parseQuery(words);
    return this.named.get(raw)?.[nth - 1];
  }
  /** Undefined when nothing typed would lead to it. Checked with the same `find` the commands use. */
  handle(e: Entity): Handle | undefined {
    if (this.known.has(e)) return this.known.get(e);
    const { base, n } = this.counted.get(e)!;
    const ways = [`${ORDINAL_WORDS[n] ?? (/^\d/.test(base) ? `${nth(n)} ` : `${n}.`)}${base}`, ...(n > 1 ? [] : [e.name.toLowerCase(), listName(e).toLowerCase()])];
    const fill = ways.find((w) => (this.exactly(w) ?? this.s.find(w, this.list)) === e) ?? byKeyword(this.s, this.list, e), out = fill ? { fill, n } : undefined;
    this.known.set(e, out);
    return out;
  }
}
/** Its name leads to something else (a "fish" in a "fish crate"): the plainest word for it, counted. */
function byKeyword(s: AreaState, pool: Entity[], e: Entity): string | undefined {
  for (const k of e.keywords) for (let n = 1; n <= 4; n++) {
    const w = `${ORDINAL_WORDS[n]}${k}`;
    if (s.find(w, pool) === e) return w;
  }
  return undefined;
}

/** The same state with its lists worked out once, and nothing marked as changed: for a pass that only looks. */
export function still(s: AreaState): AreaState {
  const out = Object.create(s) as AreaState, here = s.here(), held = new Map<string, Entity[]>(), inside = new Map<string, Entity[]>();
  const weights = new Map<string, number>(), counts = new Map<string, Map<string, number>>();
  const kept = (map: Map<string, Entity[]>, id: string, make: () => Entity[]) => { let list = map.get(id); if (!list) map.set(id, (list = make())); return [...list]; };
  out.touch = () => {};
  out.here = () => [...here];
  out.contents = (id) => kept(inside, id, () => s.contents(id));
  out.held = (id) => kept(held, id, () => s.held(id));
  // Hundreds of recipes and tool checks ask the same questions during one render.
  // These caches live only for this pass: the next status sees all mutations and time changes.
  out.countOf = (id, template) => {
    let byKind = counts.get(id);
    if (!byKind) counts.set(id, byKind = new Map());
    if (!byKind.has(template)) byKind.set(template, AreaState.prototype.countOf.call(out, id, template));
    return byKind.get(template)!;
  };
  out.carried = (id) => {
    if (!weights.has(id)) weights.set(id, AreaState.prototype.carried.call(out, id));
    return weights.get(id)!;
  };
  return out;
}

/** What there is to choose from, worked out once however many commands ask. */
class View {
  private memo = new Map<string, unknown>();
  readonly s: AreaState;
  constructor(live: AreaState, readonly me: Entity, readonly now: number) {
    this.s = still(live);
  }

  once<T>(key: string, make: () => T): T {
    if (!this.memo.has(key)) this.memo.set(key, make());
    return this.memo.get(key) as T;
  }
  /** Named in the order the commands look: the numbering has to match theirs. */
  private pool = (key: string, make: () => Entity[]) => this.once(key, () => new Pool(this.s, make()));

  /** All they could name, and all they hold. */
  get seen() { return this.once("seen", () => apparent(this.s, this.me)); }
  get missions() { return this.once("missions", () => jobsView(this.s, this.me, this.now).jobs); }
  get held() { return this.once("held", () => carriedBy(this.s, this.me)); }
  get all() { return this.once("all", () => visible(this.s, this.me)); }
  get people() { return this.once("people", () => this.all.filter((e) => e.kind !== "item")); }
  get fighting() { return this.once("fighting", () => inFight(this.s, this.me, this.now)); }
  get light() { return this.once("light", () => lightHere(this.s, this.now)); }
  get foes() { return this.once("foes", () => combatTargets(this.s, this.me, this.now)); }
  get near() { return this.once("near", () => this.s.onlinePlayers().filter((p) => p.id !== this.me.id && this.seen.includes(p) && isAlive(p))); }
  get trader() {
    return this.once("trader", () => traderHere(this.s, this.me, false));
  }
  /** The trader as they'd be once their shelves are filled for the time that's passed, without touching them. */
  get stall() {
    return this.once("stall", () => {
      const t = this.trader;
      if (!t) return undefined;
      const copy = { ...t, attrs: { ...t.attrs, stock: { ...(t.attrs?.stock as Record<string, number> | undefined) } } } as Entity;
      restock(this.s, copy, this.now);
      return copy;
    });
  }
  /** What they'd pay for each thing on the stall that's in stock. */
  get wares() {
    return this.once("wares", () => {
      const t = this.stall;
      if (!t) return [];
      const deal = dealFactor(this.s, t, this.me, "buy");
      return (t.attrs!.sells as string[]).filter((id) => TEMPLATES[id] && stockOf(this.s, t, id) >= 1)
        .map((id) => {
          const price = priceFor(this.s, t, id, "buy", undefined, this.me, deal);
          return { price, afford: !("error" in choosePayment(this.s, this.me, price, this.now, t)), option: { label: `${TEMPLATES[id]!.name} (${priceText(this.s, price, this.now, t)})`, fill: plain(id).toLowerCase() } };
        });
    });
  }

  private options(p: Pool, ok: (e: Entity) => boolean, label: (e: Entity) => string, more?: (e: Entity) => { join: string; then: string } | undefined): PickOption[] {
    const out: PickOption[] = [], had = new Set<string>();
    for (const e of p.list) {
      if (!ok(e)) continue;
      // Ten rags are one choice; two coats may not be.
      const alike = e.kind === "item" && !e.weapon && !e.armor && !e.wearable && !e.container && !e.lamp && !e.radio && !e.trap ? `${stackKey(e)}|${e.loc.in ?? ""}` : undefined;
      if (alike && had.has(alike)) continue;
      const h = p.handle(e);
      if (!h) continue;
      if (alike) had.add(alike);
      const next = more?.(e);
      out.push({ label: label(e) + (h.n > 1 && !alike ? ` (#${h.n})` : ""), fill: next ? `${h.fill} ${next.join} ` : h.fill, ...(next ? { then: next.then } : {}) });
    }
    return out;
  }
  private name = (e: Entity) => (e.kind === "item" ? itemLabel(e) + (inUse(this.me, e) ? " (equipped)" : "") : capitalize(e.kind === "npc" ? listName(e) : e.name));

  /** Of the people and animals here. */
  who(ok: (e: Entity) => boolean, more?: (e: Entity) => { join: string; then: string } | undefined) {
    return this.options(this.pool("p:who", () => this.people), (e) => this.seen.includes(e) && ok(e), this.name, more);
  }
  /** Of what they carry. */
  carried(ok: (e: Entity) => boolean, more?: (e: Entity) => { join: string; then: string } | undefined) {
    return this.options(this.pool("p:held", () => this.held), ok, this.name, more);
  }
  /** Of the things lying or standing here. */
  lying(ok: (e: Entity) => boolean) {
    return this.options(this.pool("p:lying", () => this.all.filter((e) => e.kind === "item")), (e) => this.seen.includes(e) && ok(e), this.name);
  }
  /** Of everything here, then what they carry; or the other way about. */
  about(ok: (e: Entity) => boolean, heldFirst = false) {
    return this.options(this.pool(heldFirst ? "p:held+all" : "p:all+held", () => (heldFirst ? [...this.held, ...this.all] : [...this.all, ...this.held])), (e) => (this.held.includes(e) || this.seen.includes(e)) && ok(e), this.name);
  }
  /** Of any list, in the order the command has it. */
  of(list: Entity[], ok: (e: Entity) => boolean = () => true, label = this.name) {
    return this.options(new Pool(this.s, list), ok, label);
  }
  /** Open boxes and people past minding, with something in them. What's in the bags they wear is at hand already. */
  get sources() {
    return this.once("sources", () => {
      const pool = this.pool("p:all+held", () => [...this.all, ...this.held]);
      return pool.list.filter((e) => (this.seen.includes(e) || this.held.includes(e)) && !isWorn(this.me, e) && (reachable(this, e) || helpless(this, e)) && this.s.contents(e.id).length > 0 && !!pool.handle(e))
        .map((e) => ({ e, label: this.name(e), fill: pool.handle(e)!.fill }));
    });
  }
  up = (e: Entity) => isAlive(e) && isAwake(e, this.now);
  tool = (need: string) => toolsFor(this.s, this.me, need).length > 0;
}

const inUse = (me: Entity, e: Entity) => me.equipment?.weapon === e.id || me.equipment?.offhand === e.id || me.equipment?.armor === e.id || isWorn(me, e);
const plain = (id: string) => (TEMPLATES[id]?.name ?? id).replace(/^(a|an|the|some)\s+/i, "");
const words = (...list: string[]): PickOption[] => list.map((w) => ({ label: capitalize(w.trim()), fill: w }));
const weightOf = (s: AreaState, e: Entity) => (e.item?.weight ?? 0) * (e.item?.qty ?? 1) + s.carried(e.id);

// ---------- The rules ----------

/** Open, and theirs to reach into. */
const reachable = (v: View, e: Entity) => !!e.container && !e.container.closed && !stashLock(e, v.me);
const helpless = (v: View, e: Entity) => e.kind === "npc" && (!isAwake(e, v.now) || !!e.conditions?.bound);
const canLift = (v: View, e: Entity) => e.kind === "item" && !e.fixed && (e.item?.liftPeople ?? 1) <= v.s.groupmatesHere(v.me).length + 1;
/** They'd stand and listen: not hiding, not asleep, not done with this player. */
const hears = (v: View, e: Entity) => !!e.npc && isPerson(e) && v.up(e) && e.conditions?.resting !== "sleep" && !hiding(e);
const hostile = (v: View, e: Entity) => e.attrs?.target === v.me.id || e.npc?.temper === "aggressive";
const wearable = (v: View, e: Entity): boolean => {
  if (!e.wearable) return !!e.armor && v.me.equipment?.armor !== e.id;
  const current = v.s.get(v.me.equipment?.gear?.[e.wearable.slot]);
  return !isWorn(v.me, e) && (!current || current.loc.in !== v.me.id);
};
const wieldable = (v: View, e: Entity) => !!e.weapon && v.me.equipment?.weapon !== e.id && !(weaponTraits(e.weapon, e).twoHanded && shieldOf(v.s, v.me));
/** The open containers this could go into. */
const stores = (v: View, item?: Entity) => [...v.held, ...v.seen].filter((c) => reachable(v, c) && c.kind === "item" && !(c.loc.in && c.loc.in !== v.me.id && gearHolding(v.s, v.me, c))
  && (!item || c.id !== item.id && item.loc.in !== c.id && !gearRefuses(c, item) && v.s.carried(c.id) + weightOf(v.s, item) <= c.container!.capacity));
/** Stashes here they could add to without naming one. */
const cache = (v: View) => v.seen.filter((e) => (e.attrs?.cache || e.template === "lockbox") && !stashLock(e, v.me));
/** Things in the scenery, by the plainest word that leads to each. */
const scenes = (v: View, ok: (x: Scenery) => boolean = () => true, find: (w: string) => Scenery | undefined = (w) => findScenery(v.s, w)): PickOption[] => (v.s.area.scenery ?? []).filter(ok).flatMap((x) => {
  const fill = [...x.keywords, x.name.toLowerCase().replace(/^(a|an|the|some) /, "")].find((w) => find(w) === x);
  return fill ? [{ label: capitalize(x.name), fill }] : [];
});
/** The strength to walk it, however they mean to (`extra` is what hurrying or creeping costs on top), and what the ferryman wants. */
const upTo = (v: View, x: Exit, extra: number): boolean => {
  const fare = x.fare && !(x.fare.waivedBy && hasFlag(v.me, x.fare.waivedBy)) ? x.fare : undefined, money = fare && currencyOfTemplate(fare.template);
  if (fare && (money ? "error" in choosePayment(v.s, v.me, fare.qty * money.rate, v.now) : v.s.countOf(v.me.id, fare.template) < fare.qty)) return false;
  if (rideOf(v.s, v.me)) return true;
  if (travelBlock(v.s, v.me, !!x.overland && !extra)) return false;
  // Ordinary overland journeys can include recovery stops, once clear of a fight.
  if (!extra) return !x.overland || !v.fighting || (v.me.needs?.energy ?? 100) >= wayEnergy(v.s, v.me, x) + v.s.config.energy.minToMove;
  const needs = extra + (extra ? stepEnergy(v.s, v.me, x) : 0) + roadHours(v.s, v.me, x) * v.s.config.overland.energyPerHour;
  return (v.me.needs?.energy ?? 100) >= needs + v.s.config.energy.minToMove;
};
const exits = (v: View, extra = 0): PickOption[] => knownExits(v.s, v.me)
  .filter((x) => upTo(v, x, extra) && exitOpen(v.s, x, v.me) && !floodShut(v.s, x) && (x.needsPeople ?? 1) <= v.s.groupmatesHere(v.me).length + 1
    && (!x.requires || (isCapability(x.requires) ? v.tool(x.requires) : v.s.countOf(v.me.id, x.requires) > 0)))
  .flatMap((x) => [{ label: `${x.dir}${v.s.neighbourNames[x.to] ? ` (${v.s.neighbourNames[x.to]})` : ""}`, fill: x.dir },
    ...(x.forks ?? []).map((f) => ({ label: `${x.dir} to ${f.name}`, fill: `${x.dir} to ${f.name}` }))]);
const barred = (v: View) => v.s.area.exits.flatMap((x) => { const b = barrierOn(v.s, x); return b ? [{ x, b }] : []; });
const funds = (v: View) => accepted(v.s, v.stall).reduce((n, [id]) => n + balance(v.s, v.me, id) * worthHere(v.s, id, v.now, v.stall), 0);
const offerFor = (v: View, i: Entity) => priceFor(v.s, v.stall, i.template ?? "", "sell", i, v.me);
const waresOf = (v: View, ok: (w: View["wares"][number]) => boolean): PickOption[] => v.wares.filter(ok) .map((w) => w.option);
const hurt = (e: Entity) => !!e.stats && isAlive(e) && (e.stats.hp < e.stats.maxHp || !!e.conditions?.bleeding);
const care = (v: View, kind?: CareKind) => (v.fighting || travelling(v) && travelWork(v.s, v.me) !== "riding" ? [] : v.carried((e) => !!careKind(e) && (!kind || careKind(e) === kind) && needsCare(v.s, v.me, e)));
const invitable = (v: View) => v.of(v.near.filter((p) => !v.me.player?.group || p.player?.group !== v.me.player.group));
const joinedParty = (v: View) => !!v.me.player?.group;
/** Something in hand that shoots, with something to put in it. */
const gunReady = (v: View) => [v.me.equipment?.weapon, v.me.equipment?.offhand].some((id) => { const w = v.s.get(id)?.weapon; return !!w?.ranged && (!w.ammo || v.s.countOf(v.me.id, w.ammo) > 0); });
/** The recipes that could be made this minute. */
const travelling = (v: View) => { const trip = tripOf(v.s, v.me); return !!trip && !staysPut(trip); };
const makeable = (v: View) => v.once("makeable", () => RECIPES.filter((r) => travelCraftAllowed(v.s, v.me, r) && (!strenuousNeedProblem(v.s, v.me) || !strenuousCraft(r)) && !missingFor(v.s, v.me, r, true).length));
const crafts = (v: View, building: boolean): PickOption[] => makeable(v).filter((r) => !building || r.place).flatMap((r) => {
  // Two recipes can make one thing: the words have to lead to this one.
  const fill = [plain(r.makes).toLowerCase(), ...r.keywords, r.id].find((w) => findRecipe(w) === r), label = TEMPLATES[r.makes]?.name ?? r.id;
  if (!fill) return [];
  if (r.makes !== "barricade" && r.makes !== "door") return structureProblem(v.s, r.makes, undefined, v.me) ? [] : [{ label, fill }];
  return v.s.area.exits.filter((x) => !x.overland && !structureProblem(v.s, r.makes, x.dir, v.me)).map((x) => ({ label: `${label} ${x.dir}`, fill: `${r.makes} ${x.dir}` }));
});
const has = (v: View, uses: { id: string; qty: number }[]) => uses.every((n) => ingredientCount(v.s, v.me, n.id) >= n.qty);
const tally = (uses: string[]) => [...new Set(uses)].map((id) => ({ id, qty: uses.filter((x) => x === id).length }));
const loose = (v: View, template: string) => [...v.held, ...v.s.here()].filter((e) => e.template === template && e.kind === "item" && !e.fixed);
const places = (v: View): PickOption[] => {
  const marks = bookmarksOf(v.me).filter((b) => b.area !== v.s.area.id && !isGone(v.s.worldFlags, b.area)), had = new Set(marks.map((b) => b.area));
  const been = [...((v.me.attrs?.visited as string[] | undefined) ?? [])].reverse().filter((id) => id !== v.s.area.id && !had.has(id) && !isGone(v.s.worldFlags, id)).slice(0, 25);
  const rows = [...marks.map((b) => ({ label: b.name === b.label ? b.name : `${b.name} (${b.label})`, fill: b.name.toLowerCase() })),
    ...been.flatMap((id) => { const a = lookupArea(id); return a ? [{ label: a.name, fill: a.name.toLowerCase().replace(/^the /, "") }] : []; })];
  return rows.filter((r, i) => rows.findIndex((x) => x.fill === r.fill) === i);
};

type Rule = (v: View, add: (name: string, list: PickOption[]) => string) => PickOption[];

/** What each kind offers. A rule with a second half puts that list in with `add` and names it in `then`. */
const KINDS = {
  digging: (v: View) => {
    if (v.fighting || !v.light || travelling(v) || diggingProblem(v.s, v.me)) return [];
    const sites = earthSites(v.s, v.me);
    return [...(v.s.here().filter(e => e.excavation).length < DIGGING.maxSites ? words("hole", "grave") : []),
      ...sites.filter(e => !e.excavation!.sealed && e.excavation!.work < e.excavation!.required).map(e => ({ label: e.name, fill: `#${e.id}` })),
      ...sites.filter(e => e.excavation!.sealed).map(e => ({ label: `Uncover ${e.name}`, fill: `up #${e.id}` }))];
  },
  graves: (v: View) => v.fighting || !v.light || travelling(v) || diggingProblem(v.s, v.me) ? [] : v.of(earthSites(v.s, v.me).filter(e => e.excavation!.sealed)),
  burying: (v: View) => {
    if (v.fighting || !v.light || travelling(v) || diggingProblem(v.s, v.me)) return [];
    const holes = earthSites(v.s, v.me).filter(e => !e.excavation!.sealed && e.excavation!.work >= e.excavation!.required && !v.s.contents(e.id).length);
    return v.about(e => e.kind === "item" && !e.fixed && !e.disposal && !inUse(v.me, e) && holes.some(h => (!isBody(e) || h.excavation!.size === "grave") && (e.item?.weight ?? 0) * (e.item?.qty ?? 1) + v.s.carried(e.id) <= h.container!.capacity));
  },
  dumping: (v: View) => v.fighting || !v.light || travelling(v) || !disposalWater(v.s) || strenuousNeedProblem(v.s, v.me) || (v.me.needs?.energy ?? 100) < 6 ? [] : v.about(e => isBody(e) && !e.fixed && !e.disposal),
  tradingOrders: (v: View) => v.seen.filter(e => e.npc && v.up(e) && !e.conditions?.bound && e.conditions?.resting !== "sleep")
    .flatMap(npc => tradeMissionReplies(v.s, npc, v.me, v.now).map(r => ({ label: r.text, fill: r.intent.slice("cmd:tradejob ".length) }))),
  missions: (v: View) => v.missions.filter(j => !j.starred).map(j => ({ label: j.title, fill: j.id })),
  starredMissions: (v: View) => v.missions.filter(j => j.starred).map(j => ({ label: j.title, fill: j.id })),
  abandonable: (v: View) => v.missions.filter(j => j.abandon).map(j => ({ label: j.title, fill: j.id })),
  fishing: (v) => {
    // Real-clock deadlines are enforced by commands; suggestions never advance the cast.
    const view = fishingView(v.s, v.me, v.now, 0);
    if (!view) return [];
    return [...words("spot"), ...view.actions.filter(a => a.enabled).map(a => ({ label: a.label, fill: ["near", "deep"].includes(a.id) ? `cast ${a.id}` : a.id })),
      ...(view.session && view.stage !== "done" ? [] : [...view.kit.gear.filter(g => !g.on).map(g => ({ label: `Fish with the ${g.name}`, fill: `with #${g.id}` })),
        ...view.kit.bait.filter(b => !b.on).map(b => ({ label: `Bait: ${b.name}`, fill: `bait ${b.name}` })), ...(view.kit.bait.some(b => b.on) ? [{ label: "No bait", fill: "bait none" }] : [])]),
      ...(view.open ? words("stop") : [])];
  },
  pronouns: () => Object.entries(PRONOUNS).map(([fill, p]) => ({ label: p.label, fill })),
  // --- People and animals
  talkers: (v) => [...v.who((e) => hears(v, e) && (!refusingGifts(e, v.me, v.now) || e.npc!.temper === "aggressive" && relationship(e, v.me)?.lastAttackedAt === undefined)),
    ...scenes(v, (x) => !!x.talk?.length, (w) => findScenery(v.s, w, true))],
  traders: (v) => {
    const busy = tradeOf(v.s, v.me);
    return v.who((e) => (e.kind === "player" ? isAwake(e, v.now) && (!tradeOf(v.s, e) && !busy || !!busy && tradeOf(v.s, e) === busy) : !busy && canTrade(v.s, e, v.me, v.now) && !hiding(e)));
  },
  pockets: (v) => (v.fighting ? [] : v.who((e) => searchableNpc(e, v.now) || v.up(e) && !e.conditions?.bound && (e.kind === "player" ? !playerProblem(v.s, v.me, e, v.now) : mindedPerson(e) && !e.npc!.owner))),
  accusable: (v) => v.who((e) => hears(v, e)),
  distractible: (v) => v.who((e) => !!e.npc && mindedPerson(e) && v.up(e) && e.conditions?.resting !== "sleep" && !e.attrs?.target && !heldAgainst(e, v.me, v.now)),
  coercible: (v) => v.who((e) => hears(v, e) && (hostile(v, e) || !v.fighting && v.now - (relationship(e, v.me)?.leanedAt ?? -Infinity) >= COERCION.every * HOUR)),
  calmable: (v) => v.who((e) => !!e.npc && v.up(e) && (isAnimal(e) ? e.template !== "rat_swarm" && !e.conditions?.bound : isPerson(e)
    && (hostile(v, e) || (e.npc.mind?.mood ?? 0) < 0 && v.now - (relationship(e, v.me)?.calmedAt ?? -Infinity) >= CALM.everyHours * HOUR))),
  foes: (v) => v.who((e) => v.foes.includes(e)),
  aimable: (v) => (!v.me.equipment?.weapon || !v.s.get(v.me.equipment.weapon)?.weapon?.ranged || gunReady(v) ? v.who((e) => v.foes.includes(e)) : []),
  grabbable: (v) => (blockedBy(v.me, "move", v.now) ? [] : v.who((e) => v.foes.includes(e) && !e.conditions?.bound && e.template !== "rat_swarm")),
  shootable: (v) => (gunReady(v) ? v.who((e) => v.foes.includes(e)) : []),
  trippable: (v) => (hasStatus(v.me, "knocked_down", v.now) ? [] : v.who((e) => v.foes.includes(e) && !hasStatus(e, "knocked_down", v.now))),
  distant: (v) => { const against = opponents(v.s, v.me, v.now); return v.who((e) => against.includes(e) && rangeBetween(v.s, v.me, e, v.now) !== "close"); },
  rushable: (v) => strenuousNeedProblem(v.s, v.me) ? [] : [...exits(v, v.s.config.stealth.rushEnergy), ...v.who((e) => v.foes.includes(e))],
  animals: (v) => v.who((e) => isAnimal(e) && e.template !== "rat_swarm" && v.up(e) && !e.conditions?.bound && e.conditions?.resting !== "sleep"),
  tameable: (v) => v.who((e) => !!e.npc?.tameWith && isAlive(e) && !e.npc.owner && v.s.countOf(v.me.id, e.npc.tameWith) > 0),
  mine: (v) => v.of(v.s.here().filter((e) => e.kind === "npc" && e.npc?.owner === v.me.name && isAlive(e))),
  followable: (v) => {
    const max = v.s.config.follow.maxFollowers;
    return v.who((e) => v.up(e) && e.name !== v.me.player?.following && (e.kind === "player"
      ? !(e.player!.noFollow && (!v.me.player?.group || v.me.player.group !== e.player!.group)) && followersOf(v.s, e).length < max && !leads(v.s, v.me, e)
      : e.npc!.owner !== v.me.name && !e.conditions?.bound && !hostile(v, e) && !["prey", "livestock"].includes(e.npc!.role ?? "") && (e.npc!.mind?.mood ?? 0) > -25));
  },
  following: (v) => v.of(followersOf(v.s, v.me).filter((e) => v.seen.includes(e))),
  players: (v) => v.s.onlinePlayers().filter((p) => p.id !== v.me.id).map((p) => ({ label: p.name, fill: p.name })),
  /** Somebody here to say something to: the words come next. */
  hearers: (v) => v.s.onlinePlayers().filter((p) => p.id !== v.me.id).map((p) => ({ label: p.name, fill: `${p.name} ` })),
  company: (v) => v.who((e) => v.up(e) && !hiding(e)),
  cheerable: (v) => {
    const last = v.me.attrs?.encouragedAt as number | undefined;
    return last !== undefined && v.now - last < v.s.config.statusRules.encourageCooldownMinutes * MINUTE ? [] : v.of(v.near);
  },
  patients: (v) => [{ label: "Yourself", fill: "me" }, ...(v.light ? v.who((e) => isAlive(e)) : [])],
  wounded: (v) => {
    if (![...v.held, ...v.seen.filter((e) => !e.fixed)].some((e) => e.kind === "item" && can(e, "medical"))) return [];
    return [...(hurt(v.me) ? [{ label: "Yourself", fill: "me" }] : []), ...v.who((e) => hurt(e) && !(e.npc && e.attrs?.target === v.me.id && v.up(e) && !e.conditions?.bound))];
  },
  bindable: (v) => (findWith(v.held, "binding") ? v.who((e) => isAlive(e) && (!isAwake(e, v.now) || holderOf(v.s, e, v.now)?.id === v.me.id) && !e.conditions?.bound && (e.kind !== "player" || !!v.me.player?.pvp)) : []),
  captives: (v) => v.who((e) => !!e.conditions?.bound || holderOf(v.s, e, v.now)?.id === v.me.id),
  fallen: (v) => v.who((e) => !!e.stats && isAlive(e) && !isAwake(e, v.now)),
  wakeable: (v) => [
    ...(v.me.conditions?.resting || hasStatus(v.me, "knocked_down", v.now) ? [{ label: "Yourself", fill: "me" }] : []),
    ...v.who(e => !!e.stats && isAlive(e) && (!isAwake(e, v.now) || !!e.conditions?.resting || hasStatus(e, "knocked_down", v.now)) &&
      !(e.npc && e.attrs?.target === v.me.id && v.up(e) && !e.conditions?.bound) &&
      (!v.up(e) || e.conditions?.resting === "sleep" || !e.conditions?.bound && !hasStatus(e, "held", v.now)))],
  helpers: (v) => v.who(e => !!e.stats && isAlive(e)),
  invitable: (v) => invitable(v),
  wildlifeSigns: (v) => wildlifeTrackOptions(v.s, v.now),
  serviceProviders: (v) => v.of(serviceProviders(v.s, v.me, v.now), undefined, (e) => capitalize(e.name)),
  serviceOptions: (v) => serviceCompletions(v.s, v.me, v.now),

  // --- Looking
  things: (v) => [
    ...(v.light && !travelling(v) ? [...v.about((e) => !v.held.includes(e)), ...scenes(v), ...knownExits(v.s, v.me).map((x) => ({ label: capitalize(x.dir), fill: x.dir }))] : []),
    ...v.about((e) => v.held.includes(e))],
  containers: (v) => v.about(e => !!e.container && !e.container.closed && !stashLock(e, v.me) && (!travelling(v) || v.held.includes(e)), true),
  helpTopics: () => HELP_TOPICS.map(t => ({ label: t.title, fill: t.id })),
  helpOptions: (v) => [...HELP_TOPICS.map(t => ({ label: t.title, fill: t.id })),
    ...(!canAct(v.s, v.me, v.now) ? v.who(e => !!e.stats && isAlive(e)) : [])],
  comparable: (v) => { const against = comparer(v.s, v.me); return [...v.lying((e) => !!against(e)), ...v.carried((e) => !!against(e))]; },
  readable: (v) => [...v.about((e) => !!e.attrs?.text, true), ...(v.light ? scenes(v, (x) => !!x.read, (w) => (WRITING_WORDS.test(w) ? undefined : findScenery(v.s, w))) : []),
    ...(v.s.writings.length ? [{ label: "What's written here", fill: "writing" }] : [])],
  scrubbable: (v) => v.s.writings.flatMap((w, i) => (w.kind !== "carving" && (w.by === v.me.name || toolsFor(v.s, v.me, "write").some((x) => x.template === "spray_paint")) ? [{ label: `"${w.text}"`, fill: String(i + 1) }] : [])),

  // --- Picking up, putting away, handing over
  takeable: (v) => {
    const here = v.lying((e) => canLift(v, e)), many = v.seen.filter((e) => e.kind === "item" && !isRemains(e) && canLift(v, e)).length;
    const from: PickOption[] = [];
    for (const src of v.sources) {
      const inside = v.of(v.s.contents(src.e.id), (i) => canLift(v, i));
      if (inside.length > 1) from.push({ label: `Everything from ${src.label}`, fill: `all from ${src.fill}` });
      from.push(...inside.map((o) => ({ label: `${o.label} (${src.label})`, fill: `${o.fill} from ${src.fill}` })));
    }
    return [...here, ...(many > 1 ? [{ label: "Everything", fill: "all" }] : []), ...from.slice(0, 40)];
  },
  offered: (v) => {
    const o = v.me.player?.lootOffer;
    const pickup = !o || o.area !== v.s.area.id ? [] : [...o.choices.flatMap((c, i) => { const e = offeredItem(v.s, v.me, c); return e ? [{ label: `${i + 1}. ${itemLabel(e)}`, fill: String(i + 1) }] : []; }), ...words("all", "none")];
    return [...pickup, ...weatherWaterOptions(v, false)];
  },
  carried: (v) => v.carried(() => true),
  givable: (v, add) => {
    const takes = (e: Entity) => v.up(e) && !e.conditions?.bound && !hiding(e) && (e.kind === "player" || !refusingGifts(e, v.me, v.now));
    const people = v.who((e) => takes(e) && (e.kind === "player" || isPerson(e))), hungry = v.who((e) => takes(e) && (e.kind === "player" || isPerson(e) || isAnimal(e) && !hostile(v, e)) || isAlive(e) && isAwake(e, v.now) && !!e.conditions?.bound);
    const to = people.length ? add("takers", people) : "", feed = hungry.length ? add("eaters", hungry) : "";
    return v.carried((e) => !isCargo(e) && !!(e.food ? feed : to), (e) => ({ join: "to", then: e.food ? feed : to }));
  },
  puttable: (v, add) => {
    const lists = new Map<string, string>();
    const next = (e: Entity) => {
      const fit = stores(v, e), key = fit.map((c) => c.id).join();
      if (!lists.has(key)) lists.set(key, fit.length ? add(lists.size ? `stores${lists.size + 1}` : "stores", v.about((c) => fit.includes(c), true)) : "");
      return lists.get(key)!;
    };
    return v.carried((e) => !isWorn(v.me, e) && !!next(e), (e) => ({ join: "in", then: next(e) }));
  },
  stashable: (v) => { const c = cache(v); return c.length === 1 ? v.carried((e) => !isWorn(v.me, e) && stores(v, e).includes(c[0]!)) : []; },
  fullBags: (v) => v.carried((e) => reachable(v, e) && v.s.contents(e.id).length > 0),
  stowable: (v) => v.carried((e) => e.loc.in === v.me.id && !inUse(v.me, e) && !!gearFor(v.s, v.me, e)),
  throwable: (v, add) => {
    const at = v.who((e) => v.foes.includes(e)), then = at.length ? add("targets", at) : undefined;
    return v.carried((e) => (e.item?.weight ?? 0) <= v.s.capacity(v.me) / 3, then ? () => ({ join: "at", then }) : undefined);
  },
  lootable: (v) => v.about((e) => (e.container ? reachable(v, e) : helpless(v, e)) && v.s.contents(e.id).some((i) => i.kind === "item" && !i.fixed)),
  closed: (v) => v.about((e) => !!e.container?.closed && !stashLock(e, v.me) && !isCargo(e)),
  opened: (v) => v.about((e) => !!e.container && !e.container.closed && !stashLock(e, v.me) && !isRemains(e) && !e.wearable && (!e.excavation || !v.fighting && v.light && !travelling(v) && !diggingProblem(v.s, v.me))),
  draggable: (v, add) => {
    const ways = exits(v), limit = v.s.capacity(v.me) * 2 * (1 + v.s.groupmatesHere(v.me).length);
    if (!ways.length) return [];
    const then = add("ways", ways);
    return v.about((e) => !e.fixed && !v.held.includes(e) && (e.kind === "item" || (e.kind === "player" ? !isAwake(e, v.now) : helpless(v, e)) || !isAlive(e))
      && (e.kind === "player" ? 0 : e.item?.weight ?? Number(e.attrs?.weight ?? (e.stats?.maxHp ?? 10) * 3)) + v.s.carried(e.id) <= limit).map((o) => ({ ...o, fill: `${o.fill} `, then }));
  },
  claimable: (v) => [...v.lying((e) => !!e.container && !!e.fixed && !e.excavation && !e.container.owner && !e.container.group), ...(claimProblem(v.s, v.me, false) ? [] : [{ label: "This place, as your base", fill: "base" }])],
  claimed: (v) => v.lying((e) => !!e.container && !!e.fixed && !!(e.container.owner || e.container.group) && !stashLock(e, v.me)),
  forceable: (v) => (v.fighting || !v.tool("pry") ? [] : v.lying((e) => !e.excavation && !!stashLock(e, v.me) && !breakInProblem(v.s, v.me, e))),

  // --- Using what you have
  wearable: (v) => v.carried((e) => wearable(v, e)),
  equippable: (v) => v.carried((e) => (e.wearable ? wearable(v, e) : e.weapon ? wieldable(v, e) : wearable(v, e))),
  weapons: (v) => v.carried((e) => wieldable(v, e)),
  offhand: (v) => (shieldOf(v.s, v.me) ? [] : v.of(v.held.filter((e) => e.weapon && e.id !== v.me.equipment?.weapon), (e) => !inUse(v.me, e) && !cannotPair(v.s, v.held.find((x) => x.id === v.me.equipment?.weapon), e))),
  equipped: (v) => v.carried((e) => inUse(v.me, e)),
  reloadable: (v) => v.carried((e) => loadable(v, e)),
  edible: (v) => v.carried((e) => portionCount(e) > 0 && (!!e.medicine || (!!e.food && !can(e, "drink")) || (!e.food && curesOf(e, v.me, v.now).length > 0))),
  drinkable: (v) => v.carried((e) => portionCount(e) > 0 && !e.medicine && !!e.food && can(e, "drink")),
  usable: (v) => v.carried((e) => repeatApplicable(v.s, v.me, { line: `use #${e.id}`, label: "", area: v.s.area.id }, v.now)),
  fillable: (v) => [...waterFillTargets(v), ...(v.fighting || !v.light || travelling(v) || diggingProblem(v.s, v.me) ? [] : v.of(earthSites(v.s, v.me).filter(e => !e.excavation!.sealed)))],
  snowWater: (v) => weatherWaterOptions(v, true),
  refillable: (v) => [...waterFillTargets(v), ...v.carried((e) => (e.lamp ? e.lamp.charge < 100 && !(e.lamp.flame && e.lamp.on) && v.s.countOf(v.me.id, e.lamp.refill) > 0
    : !!e.attrs?.refillWith && Number(e.attrs.worn ?? 0) > 0 && v.s.countOf(v.me.id, String(e.attrs.refillWith)) > 0))],
  lamps: (v) => v.about((e) => (e.lamp ? !e.lamp.on && e.lamp.charge > 0 && (!e.lamp.flame || !!igniter(v.s, v.me, e)) : !!e.attrs?.torch && !e.attrs.lit && !!igniter(v.s, v.me, e)), true),
  litLamps: (v) => v.about((e) => !!(e.lamp?.on || e.attrs?.lit || e.attrs?.fire), true),
  traps: (v) => ((v.me.needs?.energy ?? 100) < 5 ? [] : v.carried((e) => (e.template === "snare_kit" ? !!v.s.area.outdoor && !v.s.here().some((i) => i.template === "snare" && i.attrs?.by === v.me.name)
    : !!e.trap && !v.s.area.safe && !v.s.here().some((i) => i.trap?.armed && i.trap.owner === v.me.id)))),
  armedTraps: (v) => v.of(v.s.here().filter((e) => e.trap?.armed), (e) => e.trap!.owner === v.me.id),
  burnable: (v) => v.about((e) => e.kind === "item" && !e.excavation && !e.disposal && (isBody(e) ? !v.fighting && v.light && !travelling(v) && !burnCorpseProblem(v.s, v.me, e) : flammable(e) && !e.attrs?.lit && !breakInProblem(v.s, v.me, e) && (!!campfireHere(v.s) || !!igniter(v.s, v.me, e))), true),
  bundleWood: (v) => campWoodOptions(v, false),
  stokeWood: (v) => campWoodOptions(v, true),
  stokeFires: (v) => campWoodOptions(v, true).length ? words("fire") : [],
  worn: (v) => v.carried((e) => Number(e.attrs?.worn ?? 0) > 0 && !!maxDurability(e) && toolsFor(v.s, v.me, "repair").some((x) => x !== e)),
  dull: (v) => care(v, "blade"),
  fouled: (v) => care(v, "gun"),
  frayed: (v) => care(v, "bow"),
  neglected: (v) => care(v),
  carcasses: (v) => carcasses(v, () => true),
  skins: (v) => carcasses(v, (k) => k === "hide" || k === "feather"),
  radios: (v) => {
    const held = radiosHeld(v.s, v.me), r = selectedRadio(v.s, v.me)?.radio;
    const does = r ? ["status", "tune channel ", ...(r.on ? ["off"] : r.charge > 0 ? ["on"] : []),
      ...(r.on && r.charge > 0 ? ["listen", "scan", ...(r.maxPowerW > 0 && r.charge >= Math.max(1, Math.ceil(r.powerW / 2)) ? ["say "] : [])] : []),
      ...(r.maxPowerW > 0 ? ["power low", "power high"] : []), ...(r.charge < 100 && v.s.countOf(v.me.id, "radio_battery") > 0 ? ["battery"] : [])] : [];
    return held.length ? [...v.of(held, undefined, radioStatus), ...does.map((fill) => ({ label: fill.trim(), fill }))] : [];
  },
  radioChannels: (v) => { const r = selectedRadio(v.s, v.me)?.radio; return r ? Array.from({ length: r.channels }, (_, i) => ({ label: `Channel ${i + 1}${r.channel === i + 1 ? " (current)" : ""}`, fill: String(i + 1) })) : []; },
  radioPower: (v) => (selectedRadio(v.s, v.me)?.radio?.maxPowerW ? ["low", "high"].map((fill) => ({ label: `${fill} power`, fill })) : []),
  /** Whatever they want to say: nothing to pick, and nothing to guess at. */
  radioMessages: () => [],

  // --- Making things
  crafts: (v) => crafts(v, false),
  buildings: (v) => [
    { label: "Building plans and materials", fill: "plans" },
    ...crafts(v, true),
    ...(v.fighting || !v.light || travelling(v) ? [] : [
      ...(!constructionPlaceProblem(v.s, v.me) ? Object.entries(BUILDING_PLANS).map(([id, plan]) => ({ label: `Start a ${plan.name}`, fill: id })) : []),
      ...constructionSites(v.s).flatMap(site => [
        { label: `Progress: ${site.name}`, fill: `status #${site.id}` },
        ...(buildingSupplyAvailable(v.s, v.me, site) ? [{ label: `Supply ${site.name}`, fill: `supply #${site.id}` }] : []),
        ...(!buildingWorkProblem(v.s, v.me, site) ? [{ label: `Work on ${site.name}`, fill: `work #${site.id}` }] : []),
        ...(!site.construction!.phase && site.construction!.rooms < CONSTRUCTION.maxRooms && managesBuilding(v.me, site) ? [{ label: `Expand ${site.name}`, fill: `expand #${site.id}` }] : []),
      ]),
    ]),
  ],
  recipeBooks: () => words("cooking", "brewing", "distillation", "medicine", "all"),
  cooking: (v) => [{ label: "Cooking recipes and ingredients", fill: "recipes" }, ...(cookingHeat(v.s, v.me) ? [
    ...COOKING_RECIPES.filter((r) => (!travelling(v) || lightMeal(r)) && mealIngredients(v.s, v.me, r).every((i) => i.have >= i.qty)).map((r) => ({ label: `${r.keywords[0]} (${cookingYield(r)})`, fill: r.keywords[0]! })),
    ...v.of([...v.held, ...(travelling(v) ? [] : v.s.here())].filter((e) => e.kind === "item" && !e.fixed && !!COOKS[e.template ?? ""]))] : [])],
  brewing: (v) => {
    const crocks = loose(v, "fermentation_crock");
    return [{ label: "Brewing recipes", fill: "recipes" }, ...(crocks.length ? [{ label: "Batch status", fill: "status" }] : []),
      ...(crocks.some((e) => e.fermentation && e.fermentation.readyAt <= v.now) ? [{ label: "Collect a finished batch", fill: "collect" }] : []),
      ...(hasFire(v.s) ? teas(v) : []), ...(crocks.some((e) => !e.fermentation) ? FERMENTATIONS.filter((r) => has(v, tally(r.uses))) : []).map((r) => ({ label: r.id, fill: r.id }))];
  },
  distilling: (v) => [{ label: "Distillation recipes", fill: "recipes" }, ...(hasFire(v.s) && loose(v, "camp_still").length ? DISTILLATIONS.filter((r) => has(v, tally(r.uses))) : []).map((r) => ({ label: r.id, fill: r.id }))],
  preserving: (v) => {
    const mine = v.s.here().filter((e) => PRESERVATION_STATIONS[e.template ?? ""] && (!e.attrs?.by || e.attrs.by === v.me.name || !!e.attrs.group && e.attrs.group === v.me.player?.group));
    return [{ label: "Preserving recipes", fill: "recipes" }, ...(mine.some((e) => e.preservation) ? [{ label: "Batch status", fill: "status" }] : []),
      ...(mine.some((e) => e.preservation && e.preservation.readyAt <= v.now) ? [{ label: "Collect a finished batch", fill: "collect" }] : []),
      ...PRESERVATION_RECIPES.filter((r) => mine.some((e) => e.template === r.station && !e.preservation) && has(v, r.uses) && (!r.smoke || !!igniter(v.s, v.me))).map((r) => ({ label: r.id, fill: r.id }))];
  },
  ownBuilt: (v) => v.of(v.seen.filter(isStructure), (e) => e.construction ? managesBuilding(v.me, e) && !v.fighting && v.light && !travelling(v) && (!e.construction.rooms || !baseHere(v.s)) : (e.attrs?.by === v.me.name || !!e.attrs?.group && e.attrs.group === v.me.player?.group) && !e.preservation),
  breakable: (v) => barred(v).map(({ x, b }) => ({ label: `The ${b.b.door ? "door" : "barricade"} ${x.dir}`, fill: `barricade ${x.dir}` })),
  propped: (v) => (v.fighting || !v.tool("hammer") || !v.s.countOf(v.me.id, "plank") && !v.seen.some((e) => e.template === "plank" && !e.fixed) ? []
    : barred(v).filter(({ b }) => b.side !== "there" && mayPass(v.s, v.me, b.b) && b.b.hp < b.b.max).map(({ x, b }) => ({ label: `The ${b.b.door ? "door" : "barricade"} ${x.dir}`, fill: `barricade ${x.dir}` }))),

  // --- Money
  wares: (v) => waresOf(v, (w) => w.afford),
  sellable: (v) => { const t = v.stall, mine = new Set(t ? sellable(v.s, v.me) : []); return v.carried((e) => mine.has(e) && (!!v.me.attrs?.cart || covers(v.s, t!, offerFor(v, e), v.now))); },
  valuable: (v) => v.carried((e) => { const c = currencyOfTemplate(e.template); return !!e.item && !isCargo(e) && (!c || worthHere(v.s, c.id, v.now) > 0); }),
  /** Only swaps that settle whichever way the difference falls. */
  barterable: (v, add) => {
    const t = v.stall;
    if (!t) return [];
    const mine = new Set(sellable(v.s, v.me).filter((e) => !inUse(v.me, e) && offerFor(v, e) <= purseOf(v.s, t, v.now)));
    if (!mine.size) return [];
    const least = Math.min(...[...mine].map((e) => offerFor(v, e))), money = funds(v), swaps = waresOf(v, (w) => w.price - least <= money);
    if (!swaps.length) return [];
    // Mostly it's just what they could buy anyway, and a stall can be long: that list is there already.
    const then = swaps.length === v.wares.filter((w) => w.afford).length ? "wares" : add("swaps", swaps);
    return v.carried((e) => mine.has(e), () => ({ join: "for", then }));
  },
  haggling: (v) => {
    const last = v.trader && relationship(v.trader, v.me)?.haggle;
    return !v.trader || v.fighting || last && (last.until > v.now && last.off > 0 || v.now - last.at < BARTER.retryHours * HOUR) ? [] : words("nicely", "hard");
  },
  exchangeable: (v) => {
    const t = v.stall;
    if (!t) return [];
    const ok = accepted(v.s, t).map(([id]) => CURRENCIES[id]!);
    return ok.flatMap((a) => ok.filter((b) => {
      const n = balance(v.s, v.me, a.id), to = worthHere(v.s, b.id, v.now, t), got = Math.floor(n * worthHere(v.s, a.id, v.now, t) * (1 - v.s.config.money.exchangeSpread) / to);
      return a !== b && n > 0 && to > 0 && got >= 1 && covers(v.s, t, got * to, v.now);
    }).map((b) => ({ label: `All your ${a.plural} for ${b.plural}`, fill: `all ${a.words.find((w) => w === a.id || w === a.plural) ?? a.id} for ${b.words.find((w) => w === b.id || w === b.plural) ?? b.id}` })));
  },
  jobs: (v) => {
    if (shiftOf(v.me)) return words("done");
    if (strenuousNeedProblem(v.s, v.me)) return [];
    const last = v.me.attrs?.workedAt as number | undefined, here = (v.me.attrs?.worked as Record<string, { at: number }> | undefined)?.[v.s.area.id], cfg = v.s.config.work;
    if (v.fighting || last !== undefined && v.now - last < cfg.restHours * HOUR || here && v.now - here.at < cfg.cooldownHours * HOUR || (v.me.needs?.energy ?? 100) < cfg.energy + v.s.config.energy.minToMove) return [];
    return workAt(v.s.area).map((k) => ({ label: capitalize(k.name), fill: k.words[0]! }));
  },

  // --- Getting about
  journeys: (v) => {
    const trip = ownTrip(v.s, v.me), saved = restOf(v.me), realNow = Date.now();
    if (saved && saved.stop === v.s.area.id) return words("status", ...(!v.fighting ? ["resume", ...(!turnBackProblem(v.s, v.me, realNow) ? ["back"] : [])] : []));
    if (!tripOf(v.s, v.me)) return [];
    const boat = trip?.goal.kind === "way" && v.s.area.exits.some(x => x.dir === (trip.goal as { dir: string }).dir && x.kind === "boat");
    const ridersReady = !v.s.here().some(e => tripOf(v.s, e) === trip && e.attrs?.riding && v.s.here().some(other => other.attrs?.riding === e.attrs!.riding && tripOf(v.s, other) !== trip));
    return words("status", ...(!turnBackProblem(v.s, v.me, realNow) ? ["back"] : []), ...(trip && trip.until > realNow && canJourneyStop(trip) && !boat && ridersReady ? ["stop"] : []),
      ...(trip?.journey?.offer && trip.journey.offer.expires > realNow ? ["pass"] : []));
  },
  exits: (v) => exits(v),
  sneakable: (v) => (v.fighting || !sneaking(v.me) && !stealthReady(v.s, v.me, v.now) ? [] : exits(v, v.s.config.stealth.sneakEnergy)),
  destinations: (v) => [...exits(v), ...places(v)],
  places,
  bookmarks: (v) => bookmarksOf(v.me).map((b) => ({ label: b.name, fill: b.name.toLowerCase() })),
  regions: (v) => (journeyProblem(v.s, v.me, v.now, Date.now()) ? [] : v.s.zones.filter((z) => z.id !== v.s.area.zone).map((z) => ({ label: z.name, fill: z.name.toLowerCase() }))),
  drivable: (v) => rides(v, "drive"),
  rowable: (v) => rides(v, "row"),
  rideable: (v) => rides(v, "ride"),
  boardable: (v) => rides(v, "board"),
  searches: (v) => [...v.who(e => searchableNpc(e, v.now)), { label: "A quick look around", fill: "around" }, { label: "A careful search", fill: "carefully" }, ...resourcesOf(v.s.area).map((r) => ({ label: `For ${RESOURCES[r]!.label}`, fill: `for ${r}` }))],
  resources: (v) => resourcesOf(v.s.area).map((r) => ({ label: capitalize(RESOURCES[r]!.label), fill: r })),

  // --- Yourself and your company
  stances: (v) => words(...Object.keys(v.s.config.combat.stances).filter((n) => n !== (v.me.attrs?.stance ?? "normal"))),
  pvp: (v) => words(v.me.player?.pvp ? "off" : "on").filter(() => !v.me.player?.pvp || (v.me.player.hostileUntil ?? 0) <= v.now),
  nofollow: (v) => words(v.me.player?.noFollow ? "off" : "on"),
  party: (v, add) => {
    const guests = invitable(v);
    return [...(joinedParty(v) ? words("say ", "leave") : words("create")), ...(guests.length ? [{ label: "Invite", fill: "invite ", then: add("invitable", guests) }] : [])];
  },
  base: (v, add) => {
    const b = baseHere(v.s), mine = b && (b.owner === v.me.name || !!b.group && b.group === v.me.player?.group);
    if (!mine) return claimProblem(v.s, v.me, false) ? [] : words("claim");
    const guests = v.of(v.near.filter((p) => !b.allow.includes(p.name.toLowerCase()))), let_in = b.allow.map((n) => ({ label: v.s.playerByName(n)?.name ?? capitalize(n), fill: n }));
    return [...words(b.open ? "lock" : "open", "name "), ...(guests.length ? [{ label: "Let someone in", fill: "allow ", then: add("guests", guests) }] : []),
      ...(let_in.length ? [{ label: "Stop letting someone in", fill: "deny ", then: add("letIn", let_in) }] : []), ...words("abandon")];
  },
} satisfies Record<string, Rule>;

/** Whether following them would have somebody following themselves. */
function leads(s: AreaState, me: Entity, to: Entity): boolean {
  for (let cur: Entity | undefined = to, i = 0; cur && i < 20; i++) {
    const next: string | undefined = cur.player?.following;
    if (!next) return false;
    if (next === me.name) return true;
    cur = s.playerByName(next);
  }
  return false;
}
function loadable(v: View, e: Entity): boolean {
  const mag = e.weapon && weaponTraits(e.weapon, e).magazine;
  return !!mag && e.loc.in === v.me.id && !!e.weapon!.ammo && loadedIn(v.s, v.me, e, e.weapon!) < Math.min(mag, v.s.countOf(v.me.id, e.weapon!.ammo));
}
function carcasses(v: View, keep: (part: string) => boolean): PickOption[] {
  if (travelling(v) || !findWith(v.held, "blade", v.me.equipment?.weapon)) return [];
  const pool = carvingTargets(v.s, v.me);
  return v.of(pool, (e) => {
    const fresh = !v.s.config.hunting.meatOnlyWhenFresh || freshCorpse(v.s, e, v.now);
    return v.seen.includes(e) && Object.entries(e.attrs!.yields as Record<string, number>).some(([k, n]) => !!TEMPLATES[k] && n > 0 && keep(k) && (k !== "raw_meat" || fresh));
  });
}
function rides(v: View, verb: keyof typeof RIDE_VERBS): PickOption[] {
  return v.fighting || rideOf(v.s, v.me) ? [] : v.of(ridesHere(v.s).filter((r) => v.seen.includes(r)), (r) => RIDE_VERBS[verb](r) && canBoard(v.s, v.me, r));
}
const teas = (v: View): PickOption[] => (ingredientCount(v.s, v.me, "water_bottle") < 1 ? [] : BREWS.filter((r) => ingredientCount(v.s, v.me, r.ingredient) > 0).map((r) => ({ label: r.id, fill: r.id })));

// ---------- Which command picks from what ----------

function weatherWaterOptions(v: View, snow: boolean): PickOption[] {
  if (v.fighting || travelling(v) || canAct(v.s, v.me, v.now) || roofed(v.s)) return [];
  if (!v.held.some(e => (e.template === "canteen" || e.attrs?.plasticBottle) && portionCount(e) < (e.portions?.total ?? 0))) return [];
  const since = v.me.attrs?.[snow ? "snowWaterAt" : "rainWaterAt"];
  if (typeof since === "number" && v.now - since < (snow ? 5 : 10) * MINUTE) return [];
  if (snow) return (v.s.ground?.snowCm ?? 0) >= 1 && hasFire(v.s) && [...v.held, ...v.s.here()].some(e => e.template === "cooking_pot" || e.attrs?.boilsWater === true) ? words("snow") : [];
  return (v.s.weather?.tempC ?? 0) > 0 && ["rain", "drizzle", "storm"].includes(v.s.weather?.condition ?? "") ? words("rainwater") : [];
}

function waterFillTargets(v: View): PickOption[] {
  if (v.fighting || travelling(v) || canAct(v.s, v.me, v.now) ||
    !(affordanceTools.waterHere(v.s) || catchmentsHere(v.s).some(b => Number(b.attrs?.water ?? 0) >= 1))) return [];
  const empty = v.held.filter(e => e.attrs?.plasticBottle && !portionCount(e));
  return [...v.carried(e => !!e.attrs?.plasticBottle && !portionCount(e) || e.template === "canteen" && portionCount(e) < (e.portions?.total ?? 0)),
    ...(empty.length > 1 ? [{ label: "All empty water bottles", fill: "water bottles" }] : [])];
}

function campWoodOptions(v: View, stoke: boolean): PickOption[] {
  if (v.fighting || travelling(v)) return [];
  const wood = campWood(v.s, v.me), fire = campfireHere(v.s);
  if (stoke && (!fire || !fire.decay)) return [];
  return ["firewood", "plank", "wood_shaft"].flatMap(template => {
    if (!stoke && template === "firewood") return [];
    const count = wood.filter(e => e.template === template).reduce((n, e) => n + (e.item?.qty ?? 1), 0);
    const qty = supplyBundle("firewood", template);
    if (count < qty || stoke && fireFuelRoom(v.s, fire!, v.now) < (template === "plank" ? 2 : 1) * v.s.config.fire.fuelHours) return [];
    const fill = template === "plank" ? "planks" : template === "wood_shaft" ? "sticks" : "firewood";
    return [{ label: template === "wood_shaft" ? "Ten small sticks" : template === "plank" ? "A plank" : "An armful of firewood", fill }];
  });
}

/** By command. Its aliases and synonyms (synonyms.ts) follow unless they have a line of their own. */
const KIND_OF: Record<string, string> = {
  focus: "missions", unfocus: "starredMissions", abandon: "abandonable", tradejob: "tradingOrders",
  fish: "fishing",
  pronouns: "pronouns",
  talk: "talkers", trade: "traders", steal: "pockets", accuse: "accusable", distract: "distractible", threaten: "coercible", calm: "calmable",
  attack: "foes", target: "foes", aim: "aimable", grapple: "grabbable", trip: "trippable", advance: "distant", rush: "rushable", shoot: "shootable", fire: "shootable", snipe: "shootable",
  pet: "animals", tame: "tameable", heel: "mine", follow: "followable", lose: "following", tell: "hearers", whisper: "hearers", encourage: "cheerable",
  diagnose: "patients", bandage: "wounded", tie: "bindable", free: "captives", revive: "fallen", wake: "wakeable", aid: "helpers", tracks: "wildlifeSigns",
  services: "serviceProviders", service: "serviceOptions",
  look: "things", inspect: "things", compare: "comparable", read: "readable", scrub: "scrubbable", help: "helpOptions", journey: "journeys",
  take: "takeable", collect: "offered", melt: "snowWater", drop: "carried", give: "givable", put: "puttable", stash: "stashable", stow: "stowable", empty: "fullBags", unpack: "fullBags", throw: "throwable",
  loot: "lootable", open: "closed", close: "opened", shut: "opened", drag: "draggable", claim: "claimable", unclaim: "claimed", force: "forceable",
  wear: "wearable", equip: "equippable", wield: "weapons", hold: "weapons", switch: "weapons", dual: "offhand", remove: "equipped", reload: "reloadable",
  eat: "edible", drink: "drinkable", use: "usable", fill: "fillable", refill: "refillable", light: "lamps", ignite: "lamps", kindle: "lamps", douse: "litLamps",
  set: "traps", disarm: "armedTraps", burn: "burnable", repair: "worn", sharpen: "dull", hone: "dull", whet: "dull", clean: "fouled", wax: "frayed", maintain: "neglected",
  stoke: "stokeFires", bundle: "bundleWood",
  dig: "digging", exhume: "graves", bury: "burying", dump: "dumping",
  carve: "carcasses", butcher: "carcasses", gut: "carcasses", dress: "carcasses", skin: "skins", radio: "radios",
  craft: "crafts", build: "buildings", recipes: "recipeBooks", cook: "cooking", brew: "brewing", distill: "distilling", preserve: "preserving",
  dismantle: "ownBuilt", break: "breakable", reinforce: "propped",
  buy: "wares", sell: "sellable", value: "valuable", barter: "barterable", haggle: "haggling", exchange: "exchangeable", work: "jobs",
  go: "exits", sneak: "sneakable", goto: "places", navigate: "places", route: "places", auto: "places", unbookmark: "bookmarks", travel: "regions",
  search: "searches", find: "resources", stance: "stances", pvp: "pvp", nofollow: "nofollow", party: "party", base: "base",
  drive: "drivable", row: "rowable", paddle: "rowable", ride: "rideable", mount: "rideable", board: "boardable",
};
/** Openings of more than one word that mean something of their own. */
const PHRASE_KINDS: Record<string, string> = {
  "stoke fire with": "stokeWood", "stoke the fire with": "stokeWood", "stoke campfire with": "stokeWood",
  "stoke fire using": "stokeWood", "feed fire with": "stokeWood", "feed the fire with": "stokeWood",
  "steal from": "pockets", "go to": "destinations", "trade with": "traders", "search for": "resources", "look for": "resources", "listen to": "talkers",
  "look in": "containers", "look inside": "containers", "look into": "containers", "l in": "containers", "l inside": "containers", "l into": "containers",
  "help on": "helpTopics", "help for": "helpTopics", "help with": "helpTopics", "help about": "helpTopics",
  "party invite": "invitable", "group invite": "invitable", "base allow": "guests", "base deny": "letIn", "throw away": "carried", "climb into": "boardable", "get into": "boardable",
  "radio power": "radioPower", "radio say": "radioMessages", "radio transmit": "radioMessages", transmit: "radioMessages",
  ...Object.fromEntries(["", " to", " channel", " to channel", " the channel", " to the channel", " ch", " ch."].map((x) => [`radio tune${x}`, "radioChannels"])),
};
/** Words with a command's handler, or a synonym's, that don't take a target from its list. */
const NOTHING_TO_PICK = new Set(["flee", "unhide", "outside", "inside", "back", "return", "ascend", "descend", "exit", "leave", "bases", "watch", "observe"]);

let verbsNow: Record<string, TargetKind> | undefined;
/** Verb (or phrase) → the kind of thing it picks from: commands, their aliases, synonyms and phrases. */
export function verbTargets(): Record<string, TargetKind> {
  if (verbsNow) return verbsNow;
  const out: Record<string, TargetKind> = {}, byHandler = new Map<unknown, string>();
  for (const [verb, kind] of Object.entries(KIND_OF)) if (COMMANDS[verb] && !byHandler.has(COMMANDS[verb])) byHandler.set(COMMANDS[verb], kind);
  for (const [verb, h] of Object.entries(COMMANDS)) {
    const kind = KIND_OF[verb] ?? byHandler.get(h);
    if (kind && verb.length > 1 && !NOTHING_TO_PICK.has(verb)) out[verb] = kind;
  }
  for (const [verb, kind] of Object.entries(KIND_OF)) out[verb] ??= kind;
  for (const verb of Object.keys(STYLE_VERBS)) out[verb] ??= "foes";
  for (const verb of Object.keys(SOCIALS)) if (!NO_TARGET.has(verb) && !COMMANDS[verb]) out[verb] ??= "company";
  for (const [word, means] of [...Object.entries(VERBS), ...Object.entries(PHRASES)]) if (!COMMANDS[word] && !NOTHING_TO_PICK.has(word) && out[means]) out[word] ??= out[means]!;
  return (verbsNow = Object.assign(out, PHRASE_KINDS));
}

/** Kinds that say nothing about whether the command is any use without a target: it does something by itself. */
const FINE_ALONE = new Set(["searches", "regions", "party", "base", "exits", "sneakable", "places", "destinations", "jobs", "bookmarks", "journeys"]);

/** Commands with nothing to work on just now, so the start of a line isn't completed to them. */
function idle(v: View, kinds: Record<string, PickOption[]>): PickOption[] {
  const verbs = verbTargets(), n = v.me.attrs;
  const none = Object.entries(verbs).filter(([verb, kind]) => !verb.includes(" ") && !FINE_ALONE.has(kind) && !(kinds[kind]?.length) && kind !== "radioMessages" && !(kind === "shootable" && gunReady(v))).map(([verb]) => verb);
  const no = (when: boolean, ...verbs: string[]) => { if (when) none.push(...verbs); };
  no(!v.trader, "list", "wares", "shop");
  no(!kinds.jobs?.length, "work", "job", "jobs");
  no(!shiftOf(v.me), "shift");
  no(!canMeditate(v.me), "meditate");
  no(!fishingWater(v.s.area), "fish", "angle");
  no(!!v.s.area.safe && !v.foes.some(e => isAnimal(e) && !e.npc?.owner), "hunt", "stalk");
  no(!hasFire(v.s), "warm");
  no(!v.me.player?.following, "unfollow");
  no(!followersOf(v.s, v.me).length, "followers");
  no(!opponents(v.s, v.me, v.now).length, "retreat", "fallback", "advance", "charge");
  no(!v.fighting, "flee");
  no(!autoOn(v.me), "pause");
  no(!hasStatus(v.me, "held", v.now), "struggle");
  no(!coverHere(v.s), "cover", "duck");
  no(!sneaking(v.me), "unsneak");
  no(!v.me.concealment, "unhide");
  no(!kinds.wakeable?.length, "wake", "stand", "get_up");
  no(!joinedParty(v), "psay");
  no(!rideOf(v.s, v.me), "dismount");
  no(!bookmarksOf(v.me).length, "unbookmark");
  no(!n?.offered && !joinedParty(v) && !v.near.length, "accept", "decline", "refuse");
  no(!selectedRadio(v.s, v.me)?.radio?.on, "transmit");
  no(!v.s.here().some((e) => e.template === "sign" || isStructure(e)), "takedown");
  no(!v.near.length, "sharemap");
  const alone = v.me.equipment?.weapon, off = offhandOf(v.s, v.me);
  no(!!alone && !kinds.reloadable?.length && !off, "reload");
  return [...new Set(none)].map((w) => ({ label: w, fill: w }));
}

/** What they can still do flat on their back or tied up. */
const ANY_STATE = new Set(["pronouns", "things", "containers", "helpTopics", "helpOptions", "hearers", "players", "radioChannels", "radioMessages", "pvp", "nofollow", "bookmarks", "recipeBooks", "missions", "starredMissions", "abandonable"]);

export type Suggestions = Record<keyof typeof KINDS | "idle", PickOption[]> & Record<string, PickOption[]>;

/** Everything there is to suggest to this player right now, by kind. */
export function pickerTargets(s: AreaState, me: Entity, now: number): Suggestions {
  const v = new View(s, me, now), stuck = canAct(s, me, now), out: Record<TargetKind, PickOption[]> = {};
  const add = (name: string, list: PickOption[]) => { out[name] = list; return name; };
  for (const [kind, rule] of Object.entries<Rule>(KINDS)) out[kind] = stuck && !ANY_STATE.has(kind) ? [] : rule(v, add);
  out.idle = idle(v, out);
  return out as Suggestions;
}

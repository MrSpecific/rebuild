import { commandLink } from "./markup";
import { preserve, preservationNote } from "./preservation";
import { respectPlayerItem } from "./loot";
/**
 * What the things in useful-gear.ts do. Called before ordinary scenery and commands, and only
 * claims a line when the thing it names is really in your pack (or standing here). Nothing in
 * here is listed for players: a refusal says what's in the way, never what to type.
 *
 * - Water: canteens hold several drinks, clean or not; tablets, or a pot and a fire, make it safe.
 *   A rain barrel fills while it rains.
 * - Growing: a planter box takes one crop at a time. Rain or a bottle of water hurries it along.
 * - Camping: a tent is a roof you carry; a camp stove is a fire you can light anywhere, in any weather.
 * - Trouble: smoke hides your party, firecrackers scatter animals, pepper spray stops one attacker,
 *   a flare lights the dark and lights other things.
 */
import { CATCHMENTS, catchmentsHere, catchmentWords, isCatchment, rainHours } from "./rain-catchments";
import { woodcutting } from "./woodcutting";
import { isAnimal } from "./world-actions";
import { recordExtraDrink } from "./urination";
import { canLookOut, hasGlass, heightOf, lookAbroad } from "./vantage";
import { affordanceTools, type Hooks } from "./affordances";
import { dismantle, placeStructure } from "./building";
import { isStunned, queueNext } from "./combat";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { roofed } from "./shelter";
import { sceneryCookingHere, fireHere, lightHere, shortName, toolsFor, wear } from "./interact";
import { fleeThreat, onHurt } from "./minds";
import { playInstrument, PLAYABLE_INSTRUMENTS, PLAYABLE_INSTRUMENT_IDS } from "./music";
import { consumePortions, portionCount } from "./portions";
import { fillPlasticBottle } from "./plastic-bottles";
import { advanceLamp } from "./portable-gear";
import { practice } from "./progression";
import { onAssault } from "./relationships";
import { AreaState, Out, capitalize, isAlive, isAwake, matchTier } from "./state";
import { beginConcealment, canSee } from "./stealth";
import { addStatus, hasStatus, removeStatus } from "./statuses";
import { rangeBetween } from "./tactics";
import type { Entity } from "./types";
import { CROPS, CROP_DETAILS } from "./useful-gear";
import { dayCycle } from "./daylight";
import { TIMEPIECE_STOCK } from "./timepieces";
import { clockTime, readingOf, unreadable } from "./telling-time";
import { scatterWildlife, wildlifeProfile } from "./wildlife";

export const GEAR = {
  /** Drinks in a full rain barrel, and how many it gains per game hour of rain. */
  barrelHolds: 12, barrelPerHour: 1.5,
  /** One quiet stretch only counts for so much rain: the weather an hour ago isn't known. */
  maxRainHours: 12,
  murkySickChance: 0.3, murkyPoisonChance: 0.15, boilsAtOnce: 4,
  /** Game hours for a crop to ripen; watered soil counts double, for this long. */
  growHours: 60, wateredHours: 12, harvest: 3, tendedBonus: 2, seedBackChance: 0.75,
  /** After this long ripe, whoever planted it isn't coming back. */
  abandonedHours: 7 * 24,
  stoveHours: 2, flareHours: 2,
  fishHours: 4, fishChance: 0.5, fishMax: 4, trapsPerRoom: 3,
  /** A solar charger soaks up this much charge per game hour, up to 100. */
  solarPerHour: 8, solarNew: 50,
  smokeScore: 26, sprayMinutes: 3, tuneHours: 3,
};

const WET = new Set(["drizzle", "rain", "storm", "snow"]);
const STOVE_FUEL = ["lighter_fluid", "lamp_oil"];

interface Try { s: AreaState; me: Entity; now: number; realNow: number; hooks: Hooks; line: string }
type Attempt = (t: Try) => Out | undefined;

export function useGear(s: AreaState, me: Entity, line: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const t: Try = { s, me, now, realNow, hooks, line: line.trim().toLowerCase().replace(/[.!?]+$/, "") };
  const batch = preserve(s, me, t.line, now, hooks);
  if (batch) return batch;
  const timber = woodcutting(s, me, t.line, now, hooks);
  if (timber) return timber;
  for (const attempt of [readClock, weatherWater, bottleUse, fillCanteen, drinkBarrel, purify, boil, plant, waterCrops, harvest, pitch, strike, stove, antidote, look, charge, call, setFishTrap, smoke, crackers, spray, flare, play]) {
    const out = attempt(t);
    if (out) return out;
  }
  return undefined;
}

/** Looking at a watch or a clock, on them or in the room. */
function readClock(t: Try): Out | undefined {
  const m = /^(?:use|read|check|consult|look at)\s+(.+)$/.exec(t.line);
  const piece = m && named(t, m[1]!, TIMEPIECE_STOCK, [...held(t), ...t.s.here()]);
  if (!piece) return undefined;
  const no = unreadable(t.s, t.me, piece, t.now), look = /^look/.test(t.line) ? `${piece.desc} ` : "";
  if (no) return say(t, `${look}${no}`);
  const { hour } = dayCycle(t.now);
  return say(t, `${look}It says ${readingOf(piece) === "sun" ? `about ${clockTime(Math.round(hour * 4) / 4)}` : clockTime(hour)}.`);
}

// ---------- Shared ----------

const say = (t: Try, text: string) => new Out().to(t.me.id, text);
const held = (t: Try) => t.s.held(t.me.id);
const placed = (s: AreaState, template: string) => s.here().filter((e) => e.template === template);
const article = (q: string) => q.replace(/^(?:the|my|a|an|some|that|this|up)\s+/, "").trim();

/** Something of one of these kinds that the player means by name (not by a lucky prefix). */
function named(t: Try, q: string, templates: string[], pool: Entity[] = held(t)): Entity | undefined {
  const want = article(q);
  if (!want) return undefined;
  if (want.startsWith("#")) return pool.find((e) => e.id === want.slice(1) && templates.includes(e.template ?? ""));
  // Whatever the words fit best has to be one of these, or it's some other thing's business.
  const best = t.s.find(want, pool);
  if (best && templates.includes(best.template ?? "") && matchTier(best, want) >= 3) return best;
  const exact = pool.find((e) => templates.includes(e.template ?? "") && e.keywords.includes(want));
  return exact && !(best && matchTier(best, want) > matchTier(exact, want)) ? exact : undefined;
}
const own = (t: Try, template: string) => held(t).find((e) => e.template === template);

/** Tied up or out cold; or, for things that take a while, in a fight. */
function busy(t: Try, calm = true): Out | undefined {
  const no = t.hooks.blocked() ?? (calm && t.hooks.fighting() ? "Not now!" : undefined);
  return no ? say(t, no) : undefined;
}
function did(t: Try, out: Out, what: string, target?: Entity): Out {
  return out.event({ type: "use", at: t.now, actor: t.me.id, target: target?.id, text: `${t.me.name} ${what}` });
}
const cookingFire = (s: AreaState) => sceneryCookingHere(s) || !!s.area.tags?.includes("fire") || s.here().some((e) => e.attrs?.fire);
const theirs = (me: Entity, e: Entity) => e.attrs?.by === me.name || (!!e.attrs?.group && e.attrs.group === me.player?.group);

/** Something to strike a light with, used once. */
function strikeLight(t: Try, out: Out): boolean {
  const src = toolsFor(t.s, t.me, "ignite")[0];
  if (src) wear(t.s, t.me, src, out);
  return !!src || fireHere(t.s);
}

// ---------- Water ----------

export function setCanteen(s: AreaState, c: Entity, drinks: number, raw: boolean): void {
  const p = c.portions!;
  const full = TEMPLATES[c.template!]!;
  p.remaining = Math.min(p.total, drinks);
  c.item!.weight = Math.round((p.emptyWeight + (full.item!.weight - p.emptyWeight) * p.remaining / p.total) * 1000) / 1000;
  c.name = raw ? `${full.name} of cloudy water` : full.name;
  const attrs = (c.attrs ??= {});
  if (raw) attrs.effects = [{ status: "sick", chance: GEAR.murkySickChance }, { status: "poisoned", chance: GEAR.murkyPoisonChance }];
  else delete attrs.effects;
  s.touch(c);
}
const isRaw = (c: Entity) => portionCount(c) > 0 && !!c.attrs?.effects;

function barrelWith(s: AreaState): Entity | undefined {
  return catchmentsHere(s).find((b) => Number(b.attrs?.water ?? 0) >= 1);
}
function drawFrom(s: AreaState, barrel: Entity, n: number): number {
  const got = Math.min(n, Math.floor(Number(barrel.attrs?.water ?? 0)));
  barrel.attrs!.water = Number(barrel.attrs!.water) - got;
  s.touch(barrel);
  return got;
}

/** A small hand-gathered drink; larger unattended supplies belong in catchments. */
function weatherWater(t: Try): Out | undefined {
  const rain = /^(?:collect|catch|gather) (?:some |the )?rain(?:water| water)?(?: (?:in|into|with) (.+))?$/.exec(t.line);
  const snow = /^(?:melt|boil) (?:some |the )?snow(?: (?:in|into|with) (.+))?$/.exec(t.line);
  const fill = /^fill (.+?) (?:from|with) (rain(?:water| water)?|snow)$/.exec(t.line);
  if (!rain && !snow && !fill) return;
  const melting = !!snow || fill?.[2] === "snow";
  const no = busy(t);
  if (no) return no;
  if (roofed(t.s)) return say(t, "You need to be outside where the rain or snow can reach you.");
  if (melting) {
    if ((t.s.ground?.snowCm ?? 0) < 1) return say(t, "There's not enough settled snow here to gather for water.");
    if (!boilingVessel(t)) return say(t, "You need a cooking pot or another heat-safe vessel to melt snow.");
    if (!cookingFire(t.s)) return say(t, "You need a fire or a working stove to melt the snow.");
  } else if (!(t.s.weather && t.s.weather.tempC > 0 && ["rain", "drizzle", "storm"].includes(t.s.weather.condition))) {
    return say(t, "There's no liquid rain to collect here just now.");
  }
  const key = rain?.[1] ?? snow?.[1] ?? fill?.[1];
  const containers = held(t).filter(e => e.template === "canteen" || e.attrs?.plasticBottle);
  const target = key ? t.s.find(article(key), containers) : containers.find(e => portionCount(e) < (e.portions?.total ?? 0));
  if (!target) return say(t, "Carry an empty bottle or a canteen with room for another drink.");
  if (portionCount(target) >= (target.portions?.total ?? 0)) return say(t, "That container is already full.");
  const attr = melting ? "snowWaterAt" : "rainWaterAt";
  const previous = t.me.attrs?.[attr];
  const interval = (melting ? 5 : 10) * MINUTE;
  if (typeof previous === "number" && t.now - previous < interval) return say(t, melting
    ? "Give yourself a little time to gather and melt another batch."
    : "It takes a while to catch another drink. A tarp catchment or rain barrel collects water while you do other things.");
  const boiled = melting && t.line.startsWith("boil ");
  const raw = !boiled || isRaw(target);
  if (target.template === "canteen") setCanteen(t.s, target, portionCount(target) + 1, raw);
  else {
    const template = raw ? "murky_water" : "water_bottle";
    fillPlasticBottle(target, { ...TEMPLATES[template]!, template }); t.s.touch(target);
  }
  (t.me.attrs ??= {})[attr] = t.now;
  t.s.touch(t.me);
  const text = melting ? `You gather snow in the pot and ${boiled ? "bring it to a boil" : "melt it over the heat"}, then pour a drink into your container.`
    : "You take a little time to catch a drink of rainwater in your container.";
  return did(t, say(t, `${text} ${raw ? `The water is untreated; ${commandLink("boil water", "boil")} or ${commandLink(`purify #${target.id}`, "purify it")} before drinking.` : "The boiled water is safe to drink."}`), melting ? "melted snow for water" : "collected rainwater", target);
}

function bottleUse(t: Try): Out | undefined {
  const pour = /^bottle(?:\s+(.+?))?(?:\s+(?:in|into)\s+(.+))?$/.exec(t.line);
  const fill = /^(?:re)?fill\s+(.+?)(?:\s+up)?(?:\s+(?:from|at|in|with|out of)\s+(.+))?$/.exec(t.line);
  if (!pour && !fill) return undefined;
  const bottles = held(t).filter(e => e.attrs?.plasticBottle).sort((a, b) => portionCount(a) - portionCount(b));
  const key = pour ? pour[2] : fill![1];
  const bottleWords = /^(?:(?:empty|plastic|water)\s+)*bottle$/;
  if (fill && /^(?:all(?: (?:my|the))? )?(?:(?:empty|plastic|water)\s+)*bottles$/.test(article(key!))) {
    const no = busy(t);
    if (no) return no;
    const empty = bottles.filter(b => !portionCount(b));
    if (!empty.length) return say(t, bottles.length ? "Your bottles are already full. Nothing filled." : "You need an empty plastic bottle. You can often keep one after finishing bottled water.");
    // Keep drawing from the same finite source; don't silently switch to river water when it runs dry.
    const barrel = !fill[2] ? barrelWith(t.s) : undefined;
    const source = fill[2] ?? (barrel ? `#${barrel.id}` : undefined);
    const out = new Out();
    let filled = 0;
    for (const bottle of empty) {
      const result = bottleUse({ ...t, line: `fill #${bottle.id}${source ? ` from ${source}` : ""}` })!;
      if (!portionCount(bottle)) { out.merge(result); break; }
      if (!filled) out.messages.push(...result.messages);
      out.events.push(...result.events);
      filled++;
    }
    if (filled) out.prepend(t.me.id, `You fill ${filled} of ${empty.length} empty ${empty.length === 1 ? "bottle" : "bottles"}.`);
    return out;
  }
  const bottle = key && !bottleWords.test(article(key)) ? t.s.find(article(key), bottles) : bottles[0];
  if (!bottle && !pour && !bottleWords.test(article(key!))) return undefined;
  const no = busy(t);
  if (no) return no;
  if (!bottle) return say(t, "You need an empty plastic bottle. You can often keep one after finishing bottled water.");
  if (portionCount(bottle)) return say(t, "That bottle is full already. Drink its contents before refilling it.");
  const sourceKey = pour ? pour[1] : fill![2];
  if (pour && !sourceKey) return say(t, "Bottle which drink? Try 'bottle brewed coffee' or 'fill bottle with brewed tea'.");
  const available = [...held(t), ...t.s.here().filter(e => e.kind === "item" && (!e.fixed || isCatchment(e)))].filter(e => e.id !== bottle.id);
  const source = sourceKey ? t.s.find(article(sourceKey), available) : undefined;
  if (source && !isCatchment(source)) {
    if (!source.food || source.medicine || !(source.food.drink || !source.food.nutrition) || !portionCount(source))
      return say(t, "That doesn't contain a drink you can bottle. Nothing used.");
    const name = source.name;
    fillPlasticBottle(bottle, source);
    consumePortions(t.s, source);
    t.s.touch(bottle);
    return did(t, say(t, `You pour one serving from ${name} into the plastic bottle and cap it for later.`), "bottled a drink", bottle);
  }
  if (pour) return say(t, "You don't have that drink here to bottle. Nothing used.");
  const barrel = source && isCatchment(source) ? source : !sourceKey ? barrelWith(t.s) : undefined;
  if (barrel && Number(barrel.attrs?.water ?? 0) < 1) return say(t, "That rain catchment is dry. Nothing filled.");
  const water = barrel ? "clean" : affordanceTools.waterHere(t.s, sourceKey);
  if (!water) return say(t, sourceKey ? "There's no water or drink by that name here. Nothing filled." : "There's no water here to fill the bottle. You can also fill it with a drink you're carrying.");
  const id = water === "raw" ? "murky_water" : "water_bottle";
  fillPlasticBottle(bottle, { ...TEMPLATES[id]!, template: id });
  if (barrel) drawFrom(t.s, barrel, 1);
  t.s.touch(bottle);
  return did(t, say(t, water === "raw" ? `You fill the plastic bottle and screw on the cap. The water is untreated; ${commandLink(`purify #${bottle.id}`, "purify")} or ${commandLink("boil water", "boil it")} before drinking.` : "You fill the plastic bottle with clean water and screw on the cap."), "filled a plastic bottle", bottle);
}

function fillCanteen(t: Try): Out | undefined {
  const m = /^(?:re)?fill\s+(.+?)(?:\s+up)?(?:\s+(?:from|at|in|with|out of)\s+(.+))?$/.exec(t.line);
  if (!m) return undefined;
  const c = named(t, m[1]!, ["canteen"]);
  const sourceKey = m[2] ? article(m[2]) : undefined;
  const barrel = sourceKey ? t.s.find(sourceKey, catchmentsHere(t.s)) : barrelWith(t.s);
  if (!c) return undefined;
  const no = busy(t);
  if (no) return no;
  const room = c.portions!.total - portionCount(c);
  if (!room) return say(t, "It's full already.");
  if (barrel) {
    if (Number(barrel.attrs?.water ?? 0) < 1) return say(t, "That rain catchment is dry. Nothing filled.");
    const raw = isRaw(c);
    setCanteen(t.s, c, portionCount(c) + drawFrom(t.s, barrel, room), raw);
    return did(t, say(t, "You fill the canteen from the collected rainwater."), "filled a canteen from collected rainwater", c);
  }
  const water = affordanceTools.waterHere(t.s, sourceKey);
  if (!water) return say(t, sourceKey ? "There is no water source by that name here. Nothing filled." : catchmentsHere(t.s).length ? "The rain catchments are dry. Wait for rain or find another water source." : "There's no water here.");
  setCanteen(t.s, c, c.portions!.total, water === "raw" || isRaw(c));
  const out = say(t, water === "raw" ? "You push the canteen under and watch the bubbles. What goes in is the colour of weak tea." : "You fill the canteen to the neck. Clear as anything.");
  out.room(`${t.me.name} fills a canteen.`, t.me.id);
  return did(t, out, "filled a canteen", c);
}

function drinkBarrel(t: Try): Out | undefined {
  const m = /^(?:drink|sip)\s+(?:water\s+)?(?:(?:from|at|out of)\s+)?(.+)$/.exec(t.line);
  if (!m) return undefined;
  const key = article(m[1]!);
  const barrel = t.s.find(key, catchmentsHere(t.s));
  if (!barrel && !catchmentWords.test(key)) return undefined;
  const no = busy(t);
  if (no) return no;
  if (!barrel) return affordanceTools.waterHere(t.s, key) ? undefined : say(t, "There is no rain catchment by that name here.");
  if (Number(barrel.attrs?.water ?? 0) < 1) return say(t, "There's not enough water collected for a drink yet.");
  drawFrom(t.s, barrel, 1);
  const before = t.me.needs?.thirst ?? 0;
  if (t.me.needs) t.me.needs.thirst = Math.max(0, before - 40);
  recordExtraDrink(t.s, t.me, before, t.now);
  t.s.touch(t.me);
  const out = say(t, "You scoop up a drink of the collected rainwater.").room(`${t.me.name} drinks from ${barrel.name}.`, t.me.id);
  return out.event({ type: "drink", at: t.now, actor: t.me.id, text: `${t.me.name} drank collected rainwater` });
}

function purify(t: Try): Out | undefined {
  const m = /^(?:purify|treat|disinfect|sterili[sz]e|clean)\s+(.+?)(?:\s+(?:with|using)\s+(.+))?$/.exec(t.line);
  const u = m ? undefined : /^(?:use|put|drop|add)\s+(.+?)(?:\s+(?:in|into|on|to|with)\s+(.+))?$/.exec(t.line);
  let what: string | undefined;
  if (m) {
    if (!/\bwater\b|canteen|^#/.test(m[1]!)) return undefined;
    what = m[1];
  } else {
    if (!u || !named(t, u[1]!.replace(/^(?:one|a) tablet$/, "purification tablets"), ["purification_tablets"])) return undefined;
    if (/^(?:put|drop|add)\b/.test(t.line) && !u[2]) return undefined;
    what = u[2];
  }
  const no = busy(t);
  if (no) return no;
  const raw = held(t).filter((e) => e.template === "murky_water" || (e.template === "canteen" && isRaw(e)));
  const target = what && !/^(?:the |my |some |murky |dirty |cloudy )*water$/.test(what) ? named(t, what, ["murky_water", "canteen"]) : raw[0];
  if (what && !target && raw.length) return say(t, "That isn't something you'd want to do that to.");
  if (!target || !raw.includes(target)) return say(t, raw.length || target ? "That water's clean already." : "You've no dirty water to treat.");
  const tablets = own(t, "purification_tablets");
  if (!tablets) return cookingFire(t.s) && boilingVessel(t) ? boilUp(t) : say(t, "You've nothing to treat it with.");
  consumePortions(t.s, tablets);
  if (target.template === "canteen") setCanteen(t.s, target, portionCount(target), false);
  else if (target.attrs?.plasticBottle) { fillPlasticBottle(target, { ...TEMPLATES.water_bottle!, template: "water_bottle" }); t.s.touch(target); }
  else { t.s.consumeItem(t.me.id, target); t.s.give(t.me, "water_bottle", t.now); }
  return did(t, say(t, "The tablet fizzes and sinks. You count to a hundred, twice, and the cloud goes out of the water."), "purified some water");
}

function boil(t: Try): Out | undefined {
  if (!/^(?:boil|cook|heat)\s+(?:(?:the|my|some|up|murky|dirty|cloudy)\s+)*(?:water|canteen)$/.test(t.line)) return undefined;
  return busy(t) ?? boilUp(t);
}
function boilingVessel(t: Try): boolean {
  return [...held(t), ...t.s.here()].some(e => e.template === "cooking_pot" || e.attrs?.boilsWater === true);
}
function boilUp(t: Try): Out {
  if (!boilingVessel(t)) return say(t, "You've nothing to boil it in.");
  if (!cookingFire(t.s)) return say(t, "You've no fire to boil it over.");
  let n = 0;
  for (const e of held(t)) {
    if (n >= GEAR.boilsAtOnce) break;
    if (e.template === "canteen" && isRaw(e)) { setCanteen(t.s, e, portionCount(e), false); n++; }
  }
  while (n < GEAR.boilsAtOnce) {
    const e = own(t, "murky_water");
    if (!e) break;
    if (e.attrs?.plasticBottle) { fillPlasticBottle(e, { ...TEMPLATES.water_bottle!, template: "water_bottle" }); t.s.touch(e); }
    else { t.s.consumeItem(t.me.id, e); t.s.give(t.me, "water_bottle", t.now); }
    n++;
  }
  if (!n) return say(t, "You've no dirty water to boil.");
  const out = say(t, "You bring it to a rolling boil, skim off what floats, and pour it back clean.").room(`${t.me.name} boils a pot of water.`, t.me.id);
  practice(t.s, t.me, "cooking", t.now, out);
  return did(t, out, "boiled water");
}

// ---------- Growing ----------

interface Crop { seed: string; grown: number; wateredUntil?: number; tended?: number; by: string; group?: string; ripeAt?: number }
const cropIn = (box: Entity) => box.attrs?.crop as Crop | undefined;

function describePlanter(s: AreaState, box: Entity, now: number): void {
  const c = cropIn(box);
  const base = TEMPLATES.planter!.desc;
  if (!c) box.desc = `${base} Nothing's planted in it.`;
  else {
    const plant = CROPS[c.seed]!.plant, f = c.grown / GEAR.growHours;
    const stage = f >= 1 ? `The ${plant} ${plant === "corn" || plant === "yarrow" ? "is" : "are"} ready to pick.` : f > 0.6 ? `The ${plant} ${plant === "corn" || plant === "yarrow" ? "is" : "are"} coming on well.`
      : f > 0.2 ? "Green shoots stand in a crooked row." : "The earth has been turned and patted down. Nothing shows yet.";
    const detail = f > 0.2 ? CROP_DETAILS[c.seed]?.[f >= 1 ? "ripe" : f > 0.6 ? "growing" : "sprouting"] : undefined;
    box.desc = `${base} ${stage}${detail ? ` ${detail}` : ""}${f < 1 ? ((c.wateredUntil ?? 0) > now ? " The soil is dark and damp." : " The soil is dry.") : ""}`;
  }
  s.touch(box);
}

function plant(t: Try): Out | undefined {
  const m = /^(?:plant|sow)\s+(.+?)(?:\s+(?:in|into)\s+(.+))?$/.exec(t.line) ?? /^(?:use|put)\s+(.+?seed.*?)(?:\s+(?:in|into)\s+(.+))?$/.exec(t.line);
  const byId = m ? undefined : /^plant$/.test(t.line);
  if (!m && !byId) return undefined;
  const destination = m?.[2] ? t.s.find(article(m[2]), [...held(t), ...t.s.here()]) : undefined;
  // Putting seeds in a bag is storage, not planting in the nearest empty bed.
  if (m?.[2] && /^(?:use|put)\b/.test(t.line) && destination?.template !== "planter") return undefined;
  const pool = held(t).filter((e) => CROPS[e.template ?? ""]);
  const q = m ? article(m[1]!) : "";
  const seed = !m || q === "seeds" || q === "seed" ? pool[0]
    : named(t, q, Object.keys(CROPS)) ?? pool.find((e) => CROPS[e.template!]!.words.includes(q.replace(/ seeds?$/, "")));
  if (!seed) return pool.length || placed(t.s, "planter").length ? say(t, "You've no seeds like that.") : undefined;
  const no = busy(t);
  if (no) return no;
  const boxes = placed(t.s, "planter").filter(b => !m?.[2] || b.id === destination?.id);
  if (!boxes.length) return say(t, "The ground here is all rubble and roots. They'd need a proper bed of earth.");
  const box = boxes.find((b) => !cropIn(b));
  if (!box) return say(t, "Something's growing there already.");
  const crop: Crop = { seed: seed.template!, grown: 0, by: t.me.name, group: t.me.player?.group };
  t.s.consumeItem(t.me.id, seed);
  Object.assign((box.attrs ??= {}), { crop, grewAt: t.now });
  describePlanter(t.s, box, t.now);
  const out = say(t, "You press them into the earth, one knuckle deep, and cover them over.").room(`${t.me.name} plants something in the planter box.`, t.me.id);
  practice(t.s, t.me, "survival", t.now, out);
  return did(t, out, `planted ${CROPS[crop.seed]!.plant}`, box);
}

function waterCrops(t: Try): Out | undefined {
  const m = /^water\s+(?:the |my )?(.+?)(?:\s+(?:with|from)\s+.+)?$/.exec(t.line);
  const boxes = placed(t.s, "planter");
  if (!m || !boxes.length) return undefined;
  const mine = boxes.filter((b) => cropIn(b) && (/planter|crops?|plants?|garden|seeds|soil|box|bed|^#/.test(m[1]!) || CROPS[cropIn(b)!.seed]!.words.includes(m[1]!)));
  if (!mine.length) return say(t, "Nothing's planted there to water.");
  const no = busy(t);
  if (no) return no;
  const box = mine.find((b) => (cropIn(b)!.wateredUntil ?? 0) <= t.now && cropIn(b)!.grown < GEAR.growHours);
  if (!box) return say(t, "It has all the water it can use for now.");
  // The dirtiest water first: plants aren't fussy.
  const canteens = held(t).filter((e) => e.template === "canteen" && portionCount(e));
  const barrel = barrelWith(t.s);
  const src = own(t, "murky_water") ?? canteens.find(isRaw) ?? (barrel ? undefined : canteens[0] ?? own(t, "water_bottle"));
  if (src) consumePortions(t.s, src);
  else if (barrel) drawFrom(t.s, barrel, 1);
  else if (!affordanceTools.waterHere(t.s)) return say(t, "You've no water to give it.");
  const crop = cropIn(box)!;
  crop.wateredUntil = t.now + GEAR.wateredHours * HOUR;
  crop.tended = (crop.tended ?? 0) + 1;
  describePlanter(t.s, box, t.now);
  return did(t, say(t, "The earth drinks it down and goes dark.").room(`${t.me.name} waters the planter box.`, t.me.id), "watered the plants", box);
}

function harvest(t: Try): Out | undefined {
  const m = /^(?:harvest|pick|gather|reap)(?:\s+(?:the |my |some |a )?(.+?))?(?:\s+(?:from|in|out of)\s+(?:the |my )?planter(?: box)?)?$/.exec(t.line);
  if (!m) return undefined;
  const boxes = placed(t.s, "planter").filter((b) => cropIn(b));
  const q = m[1];
  if (!q && !/^harvest$/.test(t.line) && !/planter/.test(t.line)) return undefined;
  const mine = boxes.filter((b) => !q || /^(?:planter(?: box)?|crops?|plants|vegetables|#.*)$/.test(q) || CROPS[cropIn(b)!.seed]!.words.includes(q));
  if (!mine.length) return undefined;
  const no = busy(t);
  if (no) return no;
  const ripe = mine.filter((b) => cropIn(b)!.grown >= GEAR.growHours);
  if (!ripe.length) return say(t, "It isn't ready. Pulling at it won't help.");
  const box = ripe.find((b) => mayPick(t, cropIn(b)!));
  if (!box) return say(t, `${cropIn(ripe[0]!)!.by} planted that, and it's their supper.`);
  const crop = cropIn(box)!, kind = CROPS[crop.seed]!;
  const n = GEAR.harvest + ((crop.tended ?? 0) >= 2 ? GEAR.tendedBonus : 0);
  t.s.give(t.me, kind.template, t.now, n);
  const seedBack = t.s.rng.next() < GEAR.seedBackChance;
  if (seedBack) t.s.give(t.me, crop.seed, t.now);
  delete box.attrs!.crop;
  describePlanter(t.s, box, t.now);
  const out = say(t, `You bring in the ${kind.plant}: ${n} good ones${seedBack ? ", and enough seed put by to do it again" : ""}.`).room(`${t.me.name} brings in the ${kind.plant}.`, t.me.id);
  practice(t.s, t.me, "survival", t.now, out);
  return did(t, out, `harvested ${kind.plant}`, box);
}
function mayPick(t: Try, c: Crop): boolean {
  return c.by === t.me.name || (!!c.group && c.group === t.me.player?.group) || (c.ripeAt !== undefined && t.now - c.ripeAt > GEAR.abandonedHours * HOUR);
}

// ---------- Camping ----------

function pitch(t: Try): Out | undefined {
  const m = /^(?:pitch|set up|put up|raise|use|set|build|make)\s+(.+)$/.exec(t.line);
  const tent = m ? named(t, m[1]!.replace(/^camp$/, "tent"), ["tent"]) : undefined;
  if (!tent) return undefined;
  const no = busy(t);
  if (no) return no;
  if (!t.s.area.outdoor) return say(t, "There's a roof here already.");
  if (placed(t.s, "pitched_tent").some((e) => theirs(t.me, e))) return say(t, "Your camp's already made.");
  t.s.consumeItem(t.me.id, tent);
  const out = new Out();
  placeStructure(t.s, t.me, "pitched_tent", undefined, t.now, out);
  out.to(t.me.id, "Poles, pegs, a short argument with the wind, and then you have a house.").room(`${t.me.name} pitches a tent.`, t.me.id);
  return did(t, out, "pitched a tent");
}
function strike(t: Try): Out | undefined {
  if (!/^(?:strike|pack up|pack|fold up|fold|take down|get|take)\s+(?:the |my )?(?:pitched )?(?:tent|camp)$/.test(t.line)) return undefined;
  const tents = placed(t.s, "pitched_tent");
  if (!tents.length) return undefined;
  const mine = tents.find((e) => theirs(t.me, e));
  if (!mine) return say(t, `That's ${tents[0]!.attrs?.by ?? "someone"}'s.`);
  return busy(t) ?? dismantle(t.s, t.me, `#${mine.id}`, t.now);
}

function stove(t: Try): Out | undefined {
  const m = /^(light|ignite|kindle|turn on|use|douse|extinguish|snuff|put out|turn off|snuff out|refill|fill)\s+(.+)$/.exec(t.line);
  if (!m) return undefined;
  const st = named(t, m[2]!, ["camp_stove"], [...held(t), ...t.s.here().filter((e) => e.kind === "item")]);
  if (!st) return undefined;
  const lit = !!st.attrs?.fire;
  if (/douse|exting|snuff|put out|turn off/.test(m[1]!) || (lit && m[1] === "use")) {
    if (!lit) return say(t, "It isn't lit.");
    putOut(t.s, st);
    return say(t, "You shut the valve and the flame pops out.").room(`${t.me.name} turns off a camp stove.`, t.me.id);
  }
  if (lit) return say(t, "It's burning nicely.");
  const no = busy(t);
  if (no) return no;
  const out = new Out();
  // What was left in the burner from last time goes first.
  if (Number(st.attrs?.fuel ?? 0) <= 0 && !STOVE_FUEL.some((id) => t.s.countOf(t.me.id, id))) return say(t, "The burner's dry, and you've nothing to put in it.");
  if (!strikeLight(t, out)) return say(t, "You've nothing to light it with.");
  const a = (st.attrs ??= {});
  if (Number(a.fuel ?? 0) <= 0) {
    t.s.consume(t.me.id, STOVE_FUEL.find((id) => t.s.countOf(t.me.id, id))!, 1);
    a.fuel = GEAR.stoveHours;
  }
  Object.assign(a, { fire: true, burnsAt: t.now });
  st.loc = { area: t.s.area.id };
  respectPlayerItem(t.s, t.me, st);
  st.name = "a lit camp stove";
  t.s.touch(st);
  out.to(t.me.id, "You set the stove down, and it catches with a soft blue whump.").room(`${t.me.name} lights a camp stove.`, t.me.id);
  return did(t, out, "lit a camp stove", st);
}
function putOut(s: AreaState, st: Entity): void {
  delete st.attrs!.fire;
  delete st.attrs!.burnsAt;
  st.name = TEMPLATES.camp_stove!.name;
  s.touch(st);
}

// ---------- Medicine ----------

function antidote(t: Try): Out | undefined {
  const m = /^(?:use|eat|take|swallow|chew)\s+(.+)$/.exec(t.line);
  const tin = m ? named(t, m[1]!, ["charcoal_tablets"]) : undefined;
  if (!tin) return undefined;
  const no = busy(t, false);
  if (no) return no;
  if (!hasStatus(t.me, "poisoned", t.now)) return say(t, "You're not that ill. You put the lid back on.");
  consumePortions(t.s, tin);
  const out = say(t, "You crunch down a black tablet, and then another. Slowly, your insides call a truce.");
  removeStatus(t.s, t.me, "poisoned", out);
  return did(t, out, "took activated charcoal");
}

// ---------- Tools ----------

function look(t: Try): Out | undefined {
  const m = /^(?:use|(?:look|peer|gaze|watch|scan)\s+(?:around\s+)?(?:through|with))\s+(.+)$/.exec(t.line);
  // The scope on whatever they're holding does as well.
  const scoped = m && /^(?:my |the )?(?:\w+ )?(?:scope|sights?)$/i.test(m[1]!.trim()) ? [t.s.get(t.me.equipment?.weapon)].find((e) => e && hasGlass(t.s, t.me) && e.keywords.includes("scoped")) : undefined;
  const glasses = m ? scoped ?? named(t, m[1]!, ["binoculars"]) : undefined;
  if (!glasses) return undefined;
  const no = busy(t);
  if (no) return no;
  if (!canLookOut(t.s.area)) return say(t, "You examine the far wall in tremendous detail.");
  if (t.s.weather?.condition === "fog") return say(t, "Fog, but closer.");
  if (!lightHere(t.s, t.now) && heightOf(t.s.area) < 1) return say(t, "Darkness, but closer.");
  const out = say(t, "You put the good lens to your eye and work your way around the horizon.").room(`${t.me.name} studies the distance through ${scoped ? "a rifle scope" : "binoculars"}.`, t.me.id);
  out.merge(lookAbroad(t.s, t.me, t.now));
  practice(t.s, t.me, "perception", t.now, out);
  return did(t, out, `looked around through ${scoped ? "a scope" : "binoculars"}`);
}

function charge(t: Try): Out | undefined {
  const m = /^(?:charge|recharge)(?:\s+(?:up\s+)?(.+?))?(?:\s+(?:with|from|using)\s+(.+))?$/.exec(t.line);
  const u = m ? undefined : /^use\s+(.+?)(?:\s+(?:on|with|to charge)\s+(.+))?$/.exec(t.line);
  const panel = own(t, "solar_charger");
  if (!panel || (!m && !(u && named(t, u[1]!, ["solar_charger"])))) return undefined;
  const q = m ? m[1] : u![2];
  const takes = held(t).filter((e) => e.radio || (e.lamp && !e.lamp.flame));
  const level = (e: Entity) => (e.radio ? e.radio.charge : e.lamp!.charge);
  const device = q ? t.s.find(article(q), takes) : [...takes].sort((a, b) => level(a) - level(b))[0];
  if (!device) return m && q && t.s.find(article(q), t.s.here().filter((e) => e.kind !== "item")) ? undefined : say(t, "You've nothing the leads will fit.");
  const no = busy(t);
  if (no) return no;
  advanceLamp(t.s, device, t.now);
  if (level(device) >= 100) return say(t, `${capitalize(shortName(device))} is fully charged.`);
  const a = (panel.attrs ??= {});
  const stored = a.storedAt === undefined ? GEAR.solarNew : Math.min(100, Number(a.stored ?? 0) + (t.now - Number(a.storedAt)) / HOUR * GEAR.solarPerHour);
  if (stored < 5) return say(t, "The charger has nothing left to give. It wants daylight and time.");
  const given = Math.min(stored, 100 - level(device));
  if (device.radio) device.radio.charge = Math.min(100, device.radio.charge + given);
  else device.lamp!.charge = Math.min(100, device.lamp!.charge + given);
  Object.assign(a, { stored: stored - given, storedAt: t.now });
  t.s.touch(panel); t.s.touch(device);
  return did(t, say(t, `You clip the leads on and wait for the little light. ${capitalize(shortName(device))}: ${Math.round(level(device))}%.`), "charged something from a solar panel", device);
}

function call(t: Try): Out | undefined {
  const m = /^(?:use|blow|sound)\s+(?:on\s+)?(.+)$/.exec(t.line);
  return m && named(t, m[1]!, ["game_call"]) ? busy(t) ?? t.hooks.run("hunt") : undefined;
}

function setFishTrap(t: Try): Out | undefined {
  const m = /^(?:use|set|sink|deploy|place|lower|drop)\s+(.+?)(?:\s+(?:in|into)\s+.+)?$/.exec(t.line);
  const trap = m ? named(t, m[1]!, ["fish_trap"]) : undefined;
  if (!trap || (/^drop/.test(t.line) && !/\s(?:in|into)\s/.test(t.line))) return undefined;
  const no = busy(t);
  if (no) return no;
  if (!t.s.area.tags?.includes("water")) return say(t, "There's nothing here for a fish to swim in.");
  const set = placed(t.s, "fish_basket");
  if (set.some((e) => e.attrs?.by === t.me.name)) return say(t, "You've one down here already.");
  if (set.length >= GEAR.trapsPerRoom) return say(t, "There are so many lines down here the fish must be queueing.");
  t.s.consumeItem(t.me.id, trap);
  const out = new Out();
  placeStructure(t.s, t.me, "fish_basket", undefined, t.now, out).attrs!.setAt = t.now;
  out.to(t.me.id, "You lower the basket on its line until it's only a shadow, and tie off the end.").room(`${t.me.name} sinks a fish trap.`, t.me.id);
  return did(t, out, "set a fish trap");
}

// ---------- Trouble ----------

const VERB = "use|throw|toss|pop|light|ignite|set off|let off|pull|deploy|drop|lob";
const ANIMALS = ["prey", "predator", "livestock"];

function smoke(t: Try): Out | undefined {
  const m = new RegExp(`^(?:${VERB})\\s+(.+?)(?:\\s+(?:at|on|near)\\s+.+)?$`).exec(t.line);
  const can = m && !/^drop/.test(t.line) ? named(t, m[1]!, ["smoke_canister"]) : undefined;
  if (!can) return undefined;
  const no = busy(t, false);
  if (no) return no;
  if (t.s.area.safe) return say(t, "People live here. You'd never hear the end of it.");
  t.s.consumeItem(t.me.id, can);
  const hidden = [t.me, ...t.s.groupmatesHere(t.me).filter((p) => isAwake(p, t.now))];
  const out = say(t, "The ring comes away, the canister coughs, and the world goes white.").room(`${t.me.name} drops a hissing canister. Smoke swallows everything.`, t.me.id);
  for (const p of hidden) {
    beginConcealment(t.s, p, "hiding", t.now);
    p.concealment!.score = Math.max(p.concealment!.score, GEAR.smokeScore);
    if (p.player?.combatTarget) delete p.player.combatTarget;
  }
  const ids = new Set(hidden.map((p) => p.id));
  for (const e of t.s.here()) {
    if (!e.npc || !isAlive(e) || !ids.has(e.attrs?.target as string)) continue;
    delete e.attrs!.target;
    e.attrs!.lastAttackAt = t.realNow;
    addStatus(t.s, e, "smoke", t.now, out);
    t.s.touch(e);
  }
  return did(t, out, "set off a smoke canister");
}

function crackers(t: Try): Out | undefined {
  const m = new RegExp(`^(?:${VERB})\\s+(.+?)(?:\\s+(?:at|on|near)\\s+.+)?$`).exec(t.line);
  const string = m && !/^drop/.test(t.line) ? named(t, m[1]!, ["firecrackers"]) : undefined;
  if (!string) return undefined;
  const no = busy(t, false);
  if (no) return no;
  if (t.s.area.safe) return say(t, "People here have heard enough things that sound like that.");
  const out = new Out();
  if (!strikeLight(t, out)) return say(t, "You've nothing to light them with.");
  t.s.consumeItem(t.me.id, string);
  out.to(t.me.id, "The fuse spits. You throw them, and the air comes apart in rags of red paper.").room(`${t.me.name} throws a string of firecrackers. BANG-BANG-BANG-BANG!`, t.me.id);
  for (const e of t.s.here()) {
    if (!e.npc || !ANIMALS.includes(e.npc.role ?? "") || e.npc.owner || !isAlive(e) || !isAwake(e, t.now) || e.conditions?.bound) continue;
    if (out.transfers.some((x) => x.entity === e.id)) continue;
    out.merge(wildlifeProfile(e) ? scatterWildlife(t.s, e, t.now, t.realNow, t.me) : fleeThreat(t.s, e, t.now, t.realNow));
    if (e.attrs?.target) delete e.attrs.target;
    t.s.touch(e);
  }
  const areas = [...new Set(t.s.area.exits.map((x) => x.to))];
  if (areas.length) out.host.push({ type: "noise", kind: "crash", from: t.s.area.id, areas });
  return did(t, out, "let off firecrackers");
}

function spray(t: Try): Out | undefined {
  const can = own(t, "pepper_spray");
  const m = /^(?:use|spray)\s+(.+)$/.exec(t.line) ?? /^(mace)\s+(.+)$/.exec(t.line);
  if (!can || !m) return undefined;
  const rest = m[2] ?? m[1]!;
  // "spray raider", "spray raider with pepper spray", "use pepper spray on raider".
  const on = /^(.+?)\s+(?:on|at)\s+(.+)$/.exec(rest), wth = /^(.+?)\s+with\s+(.+)$/.exec(rest);
  const foes = t.s.here().filter((e) => e.kind !== "item" && e.id !== t.me.id && (e.kind !== "player" || e.player?.online) && canSee(t.s, t.me, e, t.now));
  let who: string | undefined;
  if (on && named(t, on[1]!, ["pepper_spray"])) who = on[2];
  else if (wth && named(t, wth[2]!, ["pepper_spray"])) who = wth[1];
  else if (named(t, rest, ["pepper_spray"])) who = "";
  else if (!on && !wth && !t.line.startsWith("use") && t.s.find(article(rest), foes)) who = rest;
  if (who === undefined) return undefined;
  const no = busy(t, false);
  if (no) return no;
  const foe = who ? t.s.find(article(who), foes) : foes.find((e) => e.attrs?.target === t.me.id);
  if (!foe) return say(t, who ? "They aren't here." : "At whom?");
  if (t.s.area.safe && !isAnimal(foe)) return say(t, "This is a safe place. No fighting here.");
  if (!isAlive(foe) || !isAwake(foe, t.now)) return say(t, "They're past noticing.");
  if (foe.npc?.owner === t.me.name) return say(t, "That's your own animal!");
  if (foe.kind === "player" && (!t.me.player?.pvp || !foe.player?.pvp || (!!t.me.player.group && t.me.player.group === foe.player.group))) return say(t, `You think better of it. ${foe.name} hasn't agreed to a fight.`);
  if (isStunned(t.me, t.now)) return say(t, "You're still reeling.");
  if (rangeBetween(t.s, t.me, foe, t.now) !== "close") return say(t, "They're too far off. It would only blow back at you.");
  const early = queueNext(t.s, t.me, t.realNow, `use #${can.id} on #${foe.id}`, `spray ${foe.name}`, foe);
  if (early) return early;
  (t.me.attrs ??= {}).lastAttackAt = t.realNow;
  consumePortions(t.s, can);
  foe.conditions = { ...foe.conditions, stunnedUntil: t.now + GEAR.sprayMinutes * MINUTE };
  t.s.touch(foe); t.s.touch(t.me);
  const out = say(t, `You hold it out at arm's length and press. ${capitalize(foe.name)} reels away, clawing at streaming eyes.`)
    .to(foe.id, `${t.me.name} sprays something in your face. Everything is burning.`)
    .room(`${t.me.name} sprays ${foe.name} full in the face.`, t.me.id, foe.id);
  if (foe.npc) {
    out.merge(onAssault(t.s, foe, t.me, t.now));
    onHurt(t.s, foe, t.me, t.now);
  } else t.me.player!.hostileUntil = t.now + t.s.config.pvp.hostileMinutes * MINUTE;
  return did(t, out, `pepper-sprayed ${foe.name}`, foe);
}

function flare(t: Try): Out | undefined {
  const m = /^(?:use|light|ignite|strike|pop|burn)\s+(.+)$/.exec(t.line);
  const f = m ? named(t, m[1]!, ["road_flare"]) : undefined;
  if (!f) return undefined;
  const no = busy(t, false);
  if (no) return no;
  if (f.attrs?.lit) return say(t, "It's already burning.");
  const name = "a burning road flare", desc = "Spitting red light, too bright to look at.";
  Object.assign((f.attrs ??= {}), { lit: true });
  f.name = name;
  f.desc = desc;
  f.item!.value = 0;
  f.decay = { startedAt: t.now, stages: [{ name, desc, hours: GEAR.flareHours }] };
  t.s.touch(f);
  const out = say(t, "You strike the cap. It catches with a snarl, and everything turns red.").room(`${t.me.name} strikes a road flare. Red light leaps up the walls of the dark.`, t.me.id);
  return did(t, out, "lit a road flare", f);
}

// ---------- Company ----------

function play(t: Try): Out | undefined {
  const m = /^(play|use|blow|strum|pluck|bow|squeeze|shake|tap|beat)\s+(?:(?:(?:a|some) )?(?:tune|song|rhythm|something|music)\s+on\s+)?(.+)$/.exec(t.line);
  const item = m ? named(t, m[2]!, PLAYABLE_INSTRUMENT_IDS) : undefined;
  if (!item) return undefined;
  const instrument = PLAYABLE_INSTRUMENTS[item.template!]!;
  if (!["play", "use", ...instrument.verbs].includes(m![1]!)) return say(t, `Try 'play ${instrument.label}'.`);
  const no = busy(t);
  if (no) return no;
  const { s, me, now } = t;
  const out = playInstrument(s, me, item.template!, now, GEAR.tuneHours);
  return did(t, out, `played the ${instrument.label}`, item);
}

// ---------- Time passing ----------

/** Barrels fill, crops grow, stoves burn down, fish swim into things. */
export function advanceGear(s: AreaState, now: number, out: Out): void {
  const raining = !roofed(s) && !!s.weather && WET.has(s.weather.condition);
  for (const e of [...s.entities.values()]) {
    if (isCatchment(e)) {
      const a = (e.attrs ??= {});
      const hours = (now - Number(a.filledAt ?? now)) / HOUR;
      if (a.filledAt !== undefined && hours < 0.1) continue;
      a.filledAt = now;
      const capacity = CATCHMENTS[e.template!]!;
      if (e.loc.area === s.area.id) a.water = Math.min(capacity.holds, Number(a.water ?? 0) + rainHours(s, now - hours * HOUR, now) * capacity.perHour);
      s.touch(e);
    } else if (e.template === "planter" && cropIn(e)) growCrop(s, e, now, raining, out);
    else if (e.template === "camp_stove" && e.attrs?.fire) burnStove(s, e, now, out);
    else if (e.template === "fish_basket") catchFish(s, e, now, out);
  }
}

function growCrop(s: AreaState, box: Entity, now: number, raining: boolean, out: Out): void {
  const c = cropIn(box)!;
  const last = Number(box.attrs!.grewAt ?? now);
  const hours = (now - last) / HOUR;
  if (hours < 0.1 || c.grown >= GEAR.growHours) return;
  if (raining) c.wateredUntil = Math.max(c.wateredUntil ?? 0, now);
  const damp = raining ? Math.min(hours, GEAR.maxRainHours) : Math.max(0, Math.min(now, c.wateredUntil ?? 0) - last) / HOUR;
  const before = c.grown;
  c.grown = before + hours + damp;
  box.attrs!.grewAt = now;
  if (c.grown >= GEAR.growHours) {
    // When it ripened, near enough, so a crop left for a month counts as left.
    c.ripeAt = Math.round(now - (c.grown - GEAR.growHours) / ((hours + damp) / hours) * HOUR);
    out.room(`The ${CROPS[c.seed]!.plant} in the planter box ${/s$/.test(CROPS[c.seed]!.plant) ? "are" : "is"} ready to pick.`);
  }
  describePlanter(s, box, now);
}

function burnStove(s: AreaState, st: Entity, now: number, out: Out): void {
  const a = st.attrs!;
  a.fuel = Number(a.fuel ?? 0) - (now - Number(a.burnsAt ?? now)) / HOUR;
  a.burnsAt = now;
  s.touch(st);
  const here = st.loc.area === s.area.id;
  if (here && Number(a.fuel) > 0) return;
  if (here) out.room("The camp stove sputters and goes out.");
  putOut(s, st);
}

function catchFish(s: AreaState, trap: Entity, now: number, out: Out): void {
  const a = (trap.attrs ??= {});
  const tries = Math.floor((now - Number(a.setAt ?? now)) / (GEAR.fishHours * HOUR));
  if (tries < 1) return;
  a.setAt = Number(a.setAt) + tries * GEAR.fishHours * HOUR;
  s.touch(trap);
  let room = GEAR.fishMax - s.contents(trap.id).length, got = 0;
  for (let i = 0; i < Math.min(tries, 24) && room > 0; i++) if (s.rng.next() < GEAR.fishChance) { s.spawn("fish", { in: trap.id }, now); room--; got++; }
  if (got) out.room("The line on the fish trap twitches.");
}

// ---------- What it looks like ----------

/** How a placed thing reads in the room description, if it has something of its own to say. */
export function gearNote(s: AreaState, e: Entity): string | undefined {
  const batch = preservationNote(e, s.now);
  if (batch) return batch;
  const by = e.attrs?.by ? ` (${e.attrs.by}'s)` : "";
  if (isCatchment(e)) {
    const water = Math.floor(Number(e.attrs?.water ?? 0));
    return `${capitalize(e.name)}${by} stands here, ${water < 1 ? "dry" : `holding ${water} of ${CATCHMENTS[e.template!]!.holds} drinks of rainwater`}.`;
  }
  if (e.template === "planter") {
    const c = cropIn(e);
    if (!c) return `A planter box${by} stands here, bare earth.`;
    const plant = CROPS[c.seed]!.plant;
    return `A planter box${by} stands here${c.grown >= GEAR.growHours ? `, heavy with ${plant}` : c.grown > GEAR.growHours * 0.2 ? ", green with young shoots" : ", freshly planted"}.`;
  }
  if (e.template === "fish_basket") return `A line${by} runs down into the water${s.contents(e.id).length ? ", twitching" : ""}.`;
  return undefined;
}

/** Buttons for the pack panel. */
export function gearActions(i: Entity, key: string): { label: string; cmd: string }[] {
  if (preservationNote(i, 0)) return i.preservation ? [{ label: "Batch status", cmd: "preserve status" }, { label: "Collect batch", cmd: `preserve collect ${key}` }] : [{ label: "Preservation recipes", cmd: "preserve recipes" }];
  if (i.attrs?.plasticBottle && !portionCount(i)) return [{ label: "Fill", cmd: `fill ${key}` }];
  if (PLAYABLE_INSTRUMENTS[i.template ?? ""]) return [{ label: "Play", cmd: `play ${key}` }];
  switch (i.template) {
    case "timber_log": return [{ label: "Split", cmd: `split ${key}` }, { label: "Saw", cmd: `saw ${key}` }];
    case "canteen": return portionCount(i) < i.portions!.total ? [{ label: "Fill", cmd: `fill ${key}` }] : [];
    case "pocket_watch": case "alarm_clock": case "pocket_sundial": return [{ label: "Read", cmd: `read ${key}` }];
    case "tent": return [{ label: "Pitch", cmd: `pitch ${key}` }];
    case "camp_stove": return [{ label: "Light", cmd: `light ${key}` }];
    case "fish_trap": return [{ label: "Set", cmd: `set ${key}` }];
    case "road_flare": return i.attrs?.lit ? [] : [{ label: "Light", cmd: `light ${key}` }];
    case "purification_tablets": case "charcoal_tablets": case "binoculars": case "solar_charger": case "game_call":
    case "smoke_canister": case "firecrackers": case "pepper_spray": return [{ label: "Use", cmd: `use ${key}` }];
    default: return CROPS[i.template ?? ""] ? [{ label: "Plant", cmd: `plant ${key}` }] : [];
  }
}


/**
 * Things to find out by trying: riding bikes, leaving books and letters for whoever comes next,
 * what's at the bottom of the shaft, and what the pigeons think of you. Like affordances.ts
 * (which calls this first), nothing here is listed anywhere for players.
 */
import { affordanceTools, type Hooks } from "./affordances";
import { bikeOf, BIKES, isFlat, setFlat } from "./bikes";
import { HOUR } from "./config";
import { jot } from "./journal";
import { lightHere, sceneKey, shortName, toolsFor, wear } from "./interact";
import { offerLoot } from "./loot";
import { varyLine } from "./narration";
import { practice, skillBonus } from "./progression";
import { recordDeed } from "./reputation";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, matchTier } from "./state";
import { concealed, reveal } from "./stealth";
import { leaveTrace, traceKey, traceOf } from "./traces";
import type { Entity, HostRequest, Scenery, Skill } from "./types";
import { cleanText } from "./writing";

export const DISCOVERIES = {
  keptDays: 60, boxSize: 8, openWeight: 1, hiddenWeight: 2,
  /** Books a shelf gives up before it wants some back. */
  borrow: 3, borrowDays: 3, margins: 6, readHours: 24,
  plunderDays: 10, flockHours: 2, feedHours: 6, feedsForGift: 3,
};

/** Every book there is: the item's name, what it practises, and what's in it. */
export const BOOKS: { name: string; words: string[]; skill: Skill; text: string }[] = [
  { name: "a field guide", words: ["guide", "field guide"], skill: "survival", text: "Half the plates are cut out. Somebody has pencilled ATE THIS. FINE. beside a mushroom, and beside another, in different handwriting, HE WAS NOT." },
  { name: "a scouting manual", words: ["manual", "scouting"], skill: "survival", text: "How to find north by a tree. How to find a tree." },
  { name: "a car repair manual", words: ["manual", "repair manual"], skill: "mechanics", text: "For a car nobody makes. The chapter on patience turns out to be about gaskets." },
  { name: "a book of knots", words: ["knots"], skill: "crafting", text: "There's a bit of string still tied through the spine, for practice." },
  { name: "a detective novel", words: ["novel", "detective"], skill: "perception", text: "The last page is torn out. You go back over the clues, and this time you see it." },
  { name: "a birdwatcher's diary", words: ["diary", "birdwatcher"], skill: "perception", text: "Fourteen years of the same window. The entries get better and better." },
  { name: "a climber's memoir", words: ["memoir", "climber"], skill: "athletics", text: "The author falls off something in every chapter and describes precisely why." },
  { name: "a yoga book", words: ["yoga"], skill: "athletics", text: "It has a water stain shaped like Ohio. You try one of them. Something clicks." },
];

const BIRDS = "pigeons?|birds|crows?|gulls?|seagulls?|geese|goose|herons?|ducks|falcons?|flock";
const BIRDS_HERE = /\b(pigeons|crows|gulls|geese|herons|ducks)\b/i;
const BIRD_FOOD = ["grain", "crackers", "corn", "trail_mix"];
const SHAFT = /\b(elevator shafts?|elevators?|shafts?|grate|well)\b/;
const OPEN_BOX = /little library|mail ?box|mail slots|letter ?box|pillar of books|noticeboard/;
const TAKE = "take|get|grab|pick|collect|fish out|pull";

interface Try { s: AreaState; me: Entity; now: number; realNow: number; hooks: Hooks; line: string }
type Attempt = (t: Try) => Out | undefined;

export function discover(s: AreaState, me: Entity, line: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const t: Try = { s, me, now, realNow, hooks, line: line.trim().replace(/[.!?]+$/, "") };
  for (const attempt of [bikes, margins, readBook, throwDown, climbDown, fishOut, listenDown, birds, leaveThing, takeThing, readLeft, searchFor]) {
    const out = attempt(t);
    if (out) return out;
  }
  return undefined;
}

// ---------- Shared ----------

const say = (t: Try, text: string) => new Out().to(t.me.id, text);
const held = (t: Try) => t.s.held(t.me.id);
const things = (t: Try) => t.s.here().filter((e) => e.kind === "item");
const theName = (sc: Scenery) => sc.name.replace(/^(a|an) /, "the ");
const busy = (t: Try) => { const no = t.hooks.blocked() ?? (t.hooks.fighting() ? "Not now!" : undefined); return no ? say(t, no) : undefined; };

/** Something this player means by name, not by a lucky prefix. */
function named(t: Try, what: string, pool: Entity[]): Entity | undefined {
  const e = t.s.find(what.replace(/^\d+\s+/, ""), pool);
  return e && matchTier(e, what.replace(/^\d+\s+/, "")) >= 3 ? e : undefined;
}

function sceneryFor(t: Try, q: string): Scenery | undefined {
  return affordanceTools.bestScenery(t.s, t.me, q.replace(/^(?:the|a|an|that|this)\s+/, "")) ?? undefined;
}

/** Written by hand (with its own actions, or a way through): not ours. */
const handmade = (sc: Scenery) => !!sc.actions?.length || !!sc.entrance;

function check(t: Try, out: Out, stat: "agi" | "wits" | "str", skill: Skill, dc: number): boolean {
  const ok = t.s.rng.die(20) + mod(t.me.stats?.[stat] ?? 10) + skillBonus(t.s, t.me, skill) + t.s.groupmatesHere(t.me).length >= dc;
  practice(t.s, t.me, skill, t.now, out, ok);
  return ok;
}

function hurt(t: Try, out: Out, n: number): void {
  if (!t.me.stats) return;
  const lost = Math.min(n, Math.max(0, t.me.stats.hp - 1));
  t.me.stats.hp -= lost;
  t.s.touch(t.me);
  if (lost) out.to(t.me.id, `HP -${lost}.`);
}

function tire(t: Try, n: number): Out | undefined {
  if ((t.me.needs?.energy ?? 100) < n) return say(t, "You haven't the strength for that right now.");
  if (t.me.needs) t.me.needs.energy = Math.max(0, (t.me.needs.energy ?? 100) - n);
  t.s.touch(t.me);
  return undefined;
}

function log(t: Try, out: Out, text: string, scenery?: string): Out {
  return out.event({ type: "use", at: t.now, actor: t.me.id, text: `${t.me.name} ${text}`, data: { scenery, affordance: "discovery" } }) ?? out;
}

function spawnHere(t: Try, id: string, qty = 1): Entity {
  const e = t.s.spawn(id, { area: t.s.area.id }, t.now);
  if (e.item?.qty !== undefined) e.item.qty = qty;
  return e;
}

function tell(t: Try, kind: Extract<HostRequest, { type: "noise" }>["kind"], out: Out): void {
  const areas = [...new Set(t.s.area.exits.map((x) => x.to))];
  if (areas.length) out.host.push({ type: "noise", kind, from: t.s.area.id, areas });
}

// ---------- Bikes ----------

const DIR = /^(?:n|s|e|w|ne|nw|se|sw|north|south|east|west|northeast|northwest|southeast|southwest|out)$/i;

function bikes(t: Try): Out | undefined {
  const { s, me } = t;
  const mine = bikeOf(s, me);
  const here = things(t).find((e) => e.template === "bicycle");
  const l = t.line.toLowerCase();
  const ride = /^(?:ride|cycle|pedal|bike)(?:\s+(?:the |my |a )?(?:bike|bicycle))?(?:\s+(?:to\s+(?:the\s+)?)?(\S+))?$/.exec(l) ?? /^(?:get|hop|climb|jump) on(?:to)? (?:the |my |a )?(?:bike|bicycle)$/.exec(l);
  if (ride) {
    const dir = ride[1];
    if (dir && /^(?:in|up|down|u|d)$/.test(dir) && (mine || here)) return say(t, "Not on a bike.");
    if (dir && !DIR.test(dir)) return undefined;
    if (!mine && !here) {
      const shop = (s.area.scenery ?? []).find((x) => affordanceTools.isBikes(x));
      return shop ? takeBike(t, shop) : say(t, "You'd need a bike.");
    }
    const no = busy(t);
    if (no) return no;
    const bike = mine ?? here!;
    const out = new Out();
    if (!mine) {
      if (s.carried(me.id) + (bike.item?.weight ?? 0) > s.capacity(me)) return say(t, "You're loaded down so badly you'd only fall off.");
      bike.loc = { in: me.id };
      s.touch(bike);
      if (me.conditions?.resting) delete me.conditions.resting;
      out.to(me.id, isFlat(bike) ? "You take the handlebars. It goes flub, flub, flub beside you." : "You swing a leg over. It wobbles, and then it doesn't.").room(`${me.name} takes ${isFlat(bike) ? "a bike by the handlebars" : "a bike"}.`, me.id);
      log(t, out, "took a bike");
    } else if (!dir) return say(t, isFlat(bike) ? "Not on that tyre." : "You're on it. The road's all yours.");
    return dir ? out.merge(t.hooks.run(dir)) : out;
  }
  if (/^(?:dismount|(?:get|hop) off(?: (?:the |my )?(?:bike|bicycle))?|(?:park|leave|lean) (?:the |my )?(?:bike|bicycle)(?: here)?)$/.test(l)) {
    if (!mine) return undefined;
    mine.loc = { area: s.area.id };
    mine.updatedAt = t.now;
    s.touch(mine);
    return new Out().to(me.id, "You lean the bike where you'll find it again. Where anyone would.").room(`${me.name} parks a bike.`, me.id);
  }
  if (/^(?:fix|repair|mend|patch|change|replace)\s+(?:the |my |a )?(?:bike|bicycle|tyre|tire|flat|puncture|flat tyre|flat tire|inner tube|tube)(?:\s+with\s+.+)?$/.test(l)) {
    const bike = [mine, here].find((b) => b && isFlat(b));
    if (!bike) return mine ?? here ? say(t, "Nothing wrong with it.") : undefined;
    const no = busy(t);
    if (no) return no;
    if (!s.consume(me.id, "pdx_bike_tube", 1)) return say(t, "The tube's more hole than rubber. It wants a new one.");
    setFlat(s, bike, false);
    const out = new Out().to(me.id, "Tyre off, old tube out, new tube in, and one skinned knuckle. It holds air.").room(`${me.name} gets a bike back on the road.`, me.id);
    practice(s, me, "crafting", t.now, out);
    return log(t, out, "mended a bike");
  }
  if (mine && /^(?:ring|ding)(?:\s+(?:the |my )?(?:bike )?bell)?$/.test(l) && !sceneryFor(t, "bell")) return new Out().to(me.id, "Ding ding.").room(`${me.name}'s bike goes ding ding.`, me.id);
  const buy = /^buy (?:a |the )?(?:bike|bicycle)$/.test(l);
  if (buy || new RegExp(`^(?:${TAKE}|steal|borrow) (?:a |the )?(?:bike|bicycle)$`).test(l)) {
    if (here || mine) return undefined;
    const shop = (s.area.scenery ?? []).find((x) => affordanceTools.isBikes(x));
    if (!shop || handmade(shop)) return undefined;
    return buy ? buyBike(t, shop) : takeBike(t, shop);
  }
  return undefined;
}

function shopEmpty(t: Try, sc: Scenery): Out | undefined {
  if (/rust/i.test(sc.desc) || /display/.test(sc.keywords.join())) return say(t, "Nothing here will ever roll again.");
  return traceOf(t.s, sceneKey(sc), "bike", t.now) ? say(t, "The ones that are left are missing a wheel, or both.") : undefined;
}

function buyBike(t: Try, sc: Scenery): Out {
  const no = busy(t) ?? shopEmpty(t, sc);
  if (no) return no;
  if (!t.s.consume(t.me.id, "dollars", BIKES.price)) return say(t, `A card on the handlebars says $${BIKES.price}. You don't have it.`);
  leaveTrace(t.s, sceneKey(sc), "bike", { at: t.now, until: t.now + BIKES.restockDays * 24 * HOUR, by: t.me.name });
  const bike = spawnHere(t, "bicycle");
  bike.loc = { in: t.me.id };
  const out = new Out().to(t.me.id, `You count out $${BIKES.price}, spin a few back wheels, and pick the one that ticks nicest.`).room(`${t.me.name} buys a bike.`, t.me.id);
  return log(t, out, "bought a bike", sceneKey(sc));
}

/** The good ones are at the front, where people can see them. What you can quietly lift has a flat. */
function takeBike(t: Try, sc: Scenery): Out | undefined {
  if (handmade(sc)) return undefined;
  const no = busy(t) ?? shopEmpty(t, sc) ?? (t.s.area.safe ? say(t, `There's a card on the handlebars: $${BIKES.price}. People are watching you read it.`) : undefined) ?? tire(t, 3);
  if (no) return no;
  leaveTrace(t.s, sceneKey(sc), "bike", { at: t.now, until: t.now + BIKES.restockDays * 24 * HOUR, by: t.me.name });
  const bike = spawnHere(t, "bicycle");
  setFlat(t.s, bike, true);
  const out = new Out().to(t.me.id, "The good ones are chained. You lift down one from the back, and find out why nobody chained it: the tyre's flat.").room(`${t.me.name} lifts down a bike.`, t.me.id);
  practice(t.s, t.me, "sleight", t.now, out);
  if (affordanceTools.minded(t.s, t.me, out, "take a bike", t.now)) recordDeed(t.s, t.me, "theft", "walked off with a bike", -5, t.now);
  return log(t, out, "took a bike from the shop", sceneKey(sc));
}

// ---------- Books ----------

export function makeBook(s: AreaState, me: Entity, now: number, n: number): Entity {
  const b = BOOKS[n % BOOKS.length]!;
  const e = s.spawn("book", { in: me.id }, now);
  e.name = b.name;
  e.keywords = ["book", ...b.words];
  (e.attrs ??= {}).book = n % BOOKS.length;
  s.touch(e);
  return e;
}

const marginsOf = (b: Entity) => (b.attrs?.margins as { by: string; text: string }[] | undefined) ?? [];

function readText(t: Try, b: Entity): Out {
  const { s, me, now } = t;
  if (!lightHere(s, now)) return say(t, "You can't make out the words in the dark.");
  const book = BOOKS[Number(b.attrs?.book ?? 0)] ?? BOOKS[0]!;
  const out = new Out().to(me.id, `${capitalize(b.name)}. ${book.text}`);
  const notes = marginsOf(b);
  if (notes.length) out.to(me.id, `In the margins:\n${notes.map((m) => `  "${m.text}" (${m.by})`).join("\n")}`);
  out.room(`${me.name} reads ${b.name}.`, me.id);
  if (jot(me, { at: now, kind: "read", text: `Read ${b.name}`, more: book.text, area: s.area.id, ref: `book:${book.name}` })) s.touch(me);
  const last = me.attrs?.readAt as number | undefined;
  if (last === undefined || now - last >= DISCOVERIES.readHours * HOUR) {
    (me.attrs ??= {}).readAt = now;
    s.touch(me);
    practice(s, me, book.skill, now, out);
  }
  return out;
}

function readBook(t: Try): Out | undefined {
  const m = /^(?:read|open|browse|study)\s+(?:the |my |a |an )?(.+)$/i.exec(t.line);
  const b = m && named(t, m[1]!, [...held(t), ...things(t)]);
  return b && b.template === "book" ? readText(t, b) : undefined;
}

function margins(t: Try): Out | undefined {
  const m = /^(?:write|scribble|scrawl|inscribe)\s+(.+?)\s+(?:in|inside|into)\s+(?:the |my |a |an )?([\w' ]+)$/i.exec(t.line);
  const b = m && named(t, m[2]!, [...held(t), ...things(t)]);
  if (!m || !b || b.template !== "book") return undefined;
  const no = t.hooks.blocked();
  if (no) return say(t, no);
  const pen = toolsFor(t.s, t.me, "write")[0];
  if (!pen) return say(t, "You've nothing to write with.");
  const text = cleanText(m[1]!, 140);
  if (!text) return undefined;
  const all = marginsOf(b);
  if (all.length >= DISCOVERIES.margins) return say(t, "There's no white left on the page.");
  (b.attrs ??= {}).margins = [...all, { by: t.me.name, text }];
  t.s.touch(b);
  const out = new Out().to(t.me.id, `You write it small, in the margin: "${text}"`).room(`${t.me.name} writes in a book.`, t.me.id);
  wear(t.s, t.me, pen, out);
  return out;
}

/** "take a book" from any shelf: called by affordances.ts, which knows a shelf when it sees one. */
export function borrowBook(s: AreaState, me: Entity, sc: Scenery, now: number): Out {
  const key = sceneKey(sc);
  const n = traceOf(s, key, "borrowed", now)?.n ?? 0;
  if (n >= DISCOVERIES.borrow) return new Out().to(me.id, "What's left is swollen shut with damp. It could do with somebody putting one back.");
  leaveTrace(s, key, "borrowed", { at: now, until: now + DISCOVERIES.borrowDays * 24 * HOUR, n: n + 1 });
  const b = makeBook(s, me, now, affordanceTools.hash(`${s.area.id}:${key}`) + n + Math.floor(now / (24 * HOUR)));
  return new Out().to(me.id, `You run a finger along the spines and stop at ${b.name}.`).room(`${me.name} takes a book.`, me.id);
}

// ---------- Leaving things ----------

function leaveThing(t: Try): Out | undefined {
  const m = /^(?:put|leave|tuck|hide|slip|slide|stick|place|stash|post|return|donate|drop|wedge)\s+(.+?)\s+(in|into|inside|under|underneath|beneath|behind|between|on|back in)\s+(?:the |a |that )?(.+)$/i.exec(t.line);
  if (!m) return undefined;
  const { s, me, now } = t;
  const item = named(t, m[1]!, held(t));
  if (!item || item.fixed || item.kind !== "item") return undefined;
  const sc = sceneryFor(t, m[3]!);
  if (!sc || sc.talk?.length) return undefined;
  // Oil meant for the levers is not a present for the levers.
  if (sc.actions?.some((a) => a.needs && toolsFor(s, me, a.needs.item).includes(item))) return undefined;
  if (affordanceTools.isWater(sc, m[3]!)) return undefined;
  if (SHAFT.test(`${sc.name} ${m[3]}`) && !/freight/.test(sc.name) && /^drop/i.test(t.line)) return undefined;
  const no = busy(t);
  if (no) return no;
  const open = OPEN_BOX.test(sc.name.toLowerCase()) && !/under|beneath|behind/i.test(m[2]!);
  const count = /^(\d+)\s/.exec(m[1]!);
  const have = item.item?.qty ?? 1;
  const qty = count && item.item?.qty !== undefined ? Math.max(1, Math.min(have, Number(count[1]))) : have;
  if (s.contents(item.id).length || (item.item?.weight ?? 0) * qty > (open ? DISCOVERIES.openWeight : DISCOVERIES.hiddenWeight)) return say(t, "It won't fit.");
  const key = sceneKey(sc), what = open ? "left" : "tucked";
  const there = traceOf(s, key, what, now)?.items ?? [];
  if (there.length >= DISCOVERIES.boxSize) return say(t, "There's no room for anything more.");
  const label = `${qty > 1 ? `${qty} ` : ""}${item.name}`;
  let kept: Entity;
  if (qty < have) {
    kept = { ...structuredClone(item), id: `${item.id}-${now.toString(36)}${there.length}` };
    kept.item!.qty = qty;
    item.item!.qty = have - qty;
    s.touch(item);
  } else {
    s.unequipIfNeeded(me.id, item.id);
    kept = structuredClone(item);
    s.remove(item.id);
  }
  (kept.attrs ??= {}).leftBy = me.name;
  store(t, key, what, [...there, kept]);
  const out = new Out();
  if (open) out.to(me.id, `You leave ${label} there for whoever comes next.`).room(`${me.name} leaves something in ${theName(sc)}.`, me.id);
  else out.to(me.id, `You tuck ${label} out of sight.`).room(`${me.name} crouches by ${theName(sc)} for a moment.`, me.id, ...(concealed(s, me, now) ? s.onlinePlayers().map((p) => p.id) : []));
  return log(t, out, `left ${label} ${m[2]!.toLowerCase()} ${theName(sc)}`, key);
}

function store(t: Try, key: string, what: string, items: Entity[]): void {
  if (!items.length) { delete t.s.traces[traceKey(key, what)]; return; }
  leaveTrace(t.s, key, what, {
    at: t.now, until: t.now + DISCOVERIES.keptDays * 24 * HOUR, items,
    look: what === "left" ? `Somebody has left ${list(items.map((i) => `${(i.item?.qty ?? 1) > 1 ? `${i.item!.qty} ` : ""}${i.name}`))}.` : undefined,
  });
}

function list(names: string[]): string {
  return names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** Scenery holding things in plain view, with what they are. */
function boxes(t: Try): [Scenery, Entity[]][] {
  return (t.s.area.scenery ?? []).flatMap((sc) => {
    const items = traceOf(t.s, sceneKey(sc), "left", t.now)?.items;
    return items?.length ? [[sc, items] as [Scenery, Entity[]]] : [];
  });
}

function takeThing(t: Try): Out | undefined {
  const m = new RegExp(`^(?:${TAKE})(?: up)?\\s+(?:the |a |an |some )?(.+?)(?:\\s+(?:from|out of|in|inside)\\s+(?:the |a )?(.+))?$`, "i").exec(t.line);
  if (!m) return undefined;
  if (!m[2] && named(t, m[1]!, things(t))) return undefined;
  const target = m[2] ? sceneryFor(t, m[2]) : undefined;
  for (const [sc, items] of boxes(t)) {
    if (m[2] && target !== sc) continue;
    const all = !!m[2] && /^(?:all|everything)$/i.test(m[1]!);
    const got = all ? items : [named(t, m[1]!, items)].filter((x): x is Entity => !!x);
    if (!got.length) continue;
    const no = busy(t);
    if (no) return no;
    store(t, sceneKey(sc), "left", items.filter((i) => !got.includes(i)));
    const out = new Out().room(`${t.me.name} takes something from ${theName(sc)}.`, t.me.id);
    for (const i of got) {
      const qty = i.item?.qty ?? 1, label = `${qty > 1 ? `${qty} ` : ""}${i.name}`;
      const room = t.s.carried(t.me.id) + (i.item?.weight ?? 0) * (i.item?.qty ?? 1) <= t.s.capacity(t.me);
      // Coins and the like join what you have already.
      if (room && i.item?.qty !== undefined && i.template) t.s.give(t.me, i.template, t.now, qty);
      else t.s.add({ ...i, loc: room ? { in: t.me.id } : { area: t.s.area.id }, updatedAt: t.now });
      out.to(t.me.id, room ? `You take ${label}.` : `You can't carry ${label} as well. It ends up on the ground.`);
    }
    return log(t, out, `took ${list(got.map((i) => i.name))} from ${theName(sc)}`, sceneKey(sc));
  }
  // Another off the shelf, even with one already under your arm.
  const shelf = m[2] ? target : (t.s.area.scenery ?? []).find(affordanceTools.isBooks);
  if (!/^(?:another |new |different )?books?$/i.test(m[1]!) || !shelf || handmade(shelf) || !affordanceTools.isBooks(shelf)) return undefined;
  return busy(t) ?? (lightHere(t.s, t.now) ? borrowBook(t.s, t.me, shelf, t.now) : say(t, "You can't make out the words in the dark."));
}

/** Reading what's there without taking it. */
function readLeft(t: Try): Out | undefined {
  const m = /^read\s+(?:the |a |an )?(.+?)(?:\s+(?:in|inside|from|on)\s+(?:the |a )?(.+))?$/i.exec(t.line);
  if (!m || (!m[2] && named(t, m[1]!, [...held(t), ...things(t)]))) return undefined;
  const target = m[2] ? sceneryFor(t, m[2]) : undefined;
  for (const [sc, items] of boxes(t)) {
    if (m[2] && target !== sc) continue;
    const it = named(t, m[1]!, items);
    if (!it) continue;
    if (it.template === "book") return readText(t, it);
    if (!lightHere(t.s, t.now)) return say(t, "You can't make out the words in the dark.");
    if (it.attrs?.text) return say(t, `${capitalize(shortName(it))} reads: "${it.attrs.text}"${it.attrs.by ? ` (${it.attrs.by})` : ""}`);
  }
  return undefined;
}

/** What somebody tucked away turns up when you go through that very thing. */
function searchFor(t: Try): Out | undefined {
  const m = /^(?:search|rummage|check|look|feel|reach)\s+(?:(?:in|inside|under|underneath|beneath|behind|between|through|around)\s+)?(?:the |a )?(.+)$/i.exec(t.line);
  if (!m || (/^look/i.test(t.line) && !/^look\s+(?:under|beneath|behind|between|underneath)/i.test(t.line))) return undefined;
  const sc = sceneryFor(t, m[1]!);
  const items = sc && traceOf(t.s, sceneKey(sc), "tucked", t.now)?.items;
  if (!sc || !items?.length) return undefined;
  const no = busy(t);
  if (no) return no;
  store(t, sceneKey(sc), "tucked", []);
  const found = items.map((i) => t.s.add({ ...i, loc: { area: t.s.area.id }, updatedAt: t.now }));
  const out = new Out().to(t.me.id, "Your fingers find something. It didn't get there by itself.").room(`${t.me.name} finds something by ${theName(sc)}.`, t.me.id);
  offerLoot(t.s, t.me, found, out, `Hidden by ${theName(sc)}`);
  return log(t, out, `found what was hidden by ${theName(sc)}`, sceneKey(sc));
}

// ---------- Down the shaft ----------

type Hole = "shaft" | "grate" | "well";
function hole(t: Try, q: string): { sc: Scenery; kind: Hole } | undefined {
  const sc = sceneryFor(t, q);
  if (!sc || handmade(sc) || !SHAFT.test(sc.name.toLowerCase()) || /freight|crank|pump/.test(sc.name)) return undefined;
  return { sc, kind: /grate/.test(sc.name) ? "grate" : /well/.test(sc.name) ? "well" : "shaft" };
}

function throwDown(t: Try): Out | undefined {
  const m = /^(?:drop|throw|toss|chuck|lob|kick|push|put)\s+(?:the |a |an |my |some )?(.+?)\s+(?:down|into|in|through)\s+(?:the |a )?(.+)$/i.exec(t.line);
  const h = m && hole(t, m[2]!);
  if (!m || !h) return undefined;
  const pebble = /^(?:stone|rock|pebble|brick|something|gravel)$/i.test(m[1]!) && !named(t, m[1]!, held(t));
  const item = pebble ? undefined : named(t, m[1]!, held(t));
  if (!item && !pebble) return undefined;
  const no = busy(t);
  if (no) return no;
  const { s, me, now } = t;
  const key = sceneKey(h.sc);
  if (item && h.kind === "grate" && (item.item?.weight ?? 0) > 0.5) return say(t, "It won't go between the bars.");
  if (item && s.contents(item.id).length) return say(t, "Not with everything in it.");
  const out = new Out().room(`${me.name} drops something into ${theName(h.sc)} and listens.`, me.id);
  out.to(me.id, h.kind === "well" ? "You count. One. Two. A small, cold splash." : h.kind === "grate" ? "Tink, tink. Then, further down than there ought to be anything, tink." : varyLine(s, me, "shaft:drop", [
    "You count. One. Two. Three. CRASH, and the whole shaft hums with it.", "It hits one wall, then the other, then nothing for a long moment, then something hollow."]));
  if (!item) return out;
  const lit = !!item.attrs?.lit || !!item.lamp?.on;
  s.unequipIfNeeded(me.id, item.id);
  s.remove(item.id);
  const fell = traceOf(s, key, "fell", now)?.items ?? [];
  if (lit) {
    out.to(me.id, h.kind !== "shaft" ? "For a second it lights wet brick, all the way down." : fell.length || !traceOf(s, key, "plundered", now)
      ? "It turns over and over, lighting the walls, and lands on the roof of an elevator car. In the last of the light: a shape down there. Several." : "It turns over and over, lighting the walls, and lands on the roof of an elevator car. Bare metal.");
  }
  if (!item.attrs?.lit) leaveTrace(s, key, "fell", { at: now, until: now + DISCOVERIES.keptDays * 24 * HOUR, items: [...fell, structuredClone(item)].slice(-DISCOVERIES.boxSize) });
  return log(t, out, `dropped ${item.name} into ${theName(h.sc)}`, key);
}

function climbDown(t: Try): Out | undefined {
  const m = /^(?:climb|go|descend|abseil|rappel)(?:\s+(?:down|into|in|inside))*\s+(?:the |a )?(.+)$/i.exec(t.line);
  const h = m && hole(t, m[1]!);
  if (!m || !h) return undefined;
  const { s, me, now } = t;
  if (h.kind === "grate") return say(t, "You could get an arm through. Not the rest of you.");
  const no = busy(t);
  if (no) return no;
  const rope = toolsFor(s, me, "climb")[0];
  if (!rope) return say(t, "It's a long way down, with nothing to hold on to.");
  const tired = tire(t, 8);
  if (tired) return tired;
  const out = new Out();
  reveal(s, me);
  wear(s, me, rope, out);
  if (!check(t, out, "agi", "athletics", 11)) {
    out.to(me.id, "The rope burns through your hands, and you come down the last of it the quick way. It's a long, sore climb back up with nothing to show for it.");
    out.room(`${me.name} vanishes down ${theName(h.sc)} with a yell, and climbs out some time later.`, me.id);
    hurt(t, out, 2 + s.rng.die(4));
    return out;
  }
  const key = sceneKey(h.sc);
  const fell = traceOf(s, key, "fell", now)?.items ?? [];
  delete s.traces[traceKey(key, "fell")];
  const found = fell.map((i) => s.add({ ...i, loc: { area: s.area.id }, updatedAt: now }));
  if (h.kind === "shaft" && !traceOf(s, key, "plundered", now)) {
    leaveTrace(s, key, "plundered", { at: now, until: now + DISCOVERIES.plunderDays * 24 * HOUR });
    found.push(spawnHere(t, s.rng.pick(["backpack", "crowbar", "flashlight", "led_flashlight", "tool_belt"])!), spawnHere(t, "dollars", 8 + s.rng.die(10)));
  }
  out.room(`${me.name} climbs down ${theName(h.sc)}, and after a while climbs back out.`, me.id);
  log(t, out, `climbed down ${theName(h.sc)}`, key);
  if (!found.length) return out.to(me.id, h.kind === "well" ? "Mud, cold water, and a disc of sky. You climb back out." : "You stand on the roof of the elevator car, in the dark. Somebody has been here before you. You climb back out.");
  out.to(me.id, h.kind === "well" ? "You feel around in the cold mud, and haul it up behind you." : "You land softly on the roof of the elevator car. Whoever came down here last didn't take their things. You haul it all up behind you.");
  offerLoot(s, me, found, out, "Brought up");
  return out;
}

/** Bent wire and patience. */
function fishOut(t: Try): Out | undefined {
  const m = /^(?:fish|reach|hook|grope)(?:\s+(?:in|into|down|through|under|around in|around|something out of))*\s+(?:the |a )?(.+)$/i.exec(t.line);
  const h = m && hole(t, m[1]!);
  if (!m || !h || h.kind !== "grate") return undefined;
  const no = busy(t);
  if (no) return no;
  const { s, me, now } = t;
  const line = toolsFor(s, me, "fishing")[0] ?? held(t).find((e) => e.template === "wire");
  if (!line) return say(t, "You get your arm in to the shoulder. Something glints, just past your fingertips.");
  const tired = tire(t, 2);
  if (tired) return tired;
  const out = new Out().room(`${me.name} lies on the pavement, fishing down a grate.`, me.id);
  if (!check(t, out, "agi", "perception", 9)) return out.to(me.id, "You have it. You have it. You had it.");
  const key = sceneKey(h.sc);
  const fell = traceOf(s, key, "fell", now)?.items ?? [];
  if (fell.length) {
    const last = fell[fell.length - 1]!;
    const rest = fell.slice(0, -1);
    if (rest.length) s.traces[traceKey(key, "fell")]!.items = rest; else delete s.traces[traceKey(key, "fell")];
    out.to(me.id, "It swings, catches, and comes up through the bars.");
    offerLoot(s, me, [s.add({ ...last, loc: { area: s.area.id }, updatedAt: now })], out, "Fished up");
    return out;
  }
  if (traceOf(s, key, "plundered", now)) return out.to(me.id, "Bottle caps. You've had the best of it.");
  leaveTrace(s, key, "plundered", { at: now, until: now + DISCOVERIES.plunderDays * 24 * HOUR });
  out.to(me.id, "It swings, catches, and comes up through the bars.");
  const id = s.rng.pick(["dollars", "lighter", "dollars", "fish_hook"])!;
  offerLoot(s, me, [spawnHere(t, id, id === "dollars" ? 1 + s.rng.die(4) : 1)], out, "Fished up");
  return out;
}

function listenDown(t: Try): Out | undefined {
  const m = /^(?:listen|shout|yell|call|holler)\s+(?:to|at|in|into|down)\s+(?:the |a )?(.+)$/i.exec(t.line);
  const h = m && hole(t, m[1]!);
  if (!m || !h) return undefined;
  if (/^listen/i.test(t.line)) return say(t, varyLine(t.s, t.me, `listen:${h.kind}`, h.kind === "well" ? ["A drip. A long wait. A drip."] : h.kind === "grate"
    ? ["Water moving. And under the water, very faint, somebody whistling.", "Cold air, breathing in and out."] : ["Dripping, a long way down. The cables tick as they cool.", "Your own heartbeat, coming back to you late."]));
  return new Out().to(t.me.id, 'You shout into it. It thinks about that, and says it back in a voice that isn\'t quite yours.').room(`${t.me.name} shouts into ${theName(h.sc)}.`, t.me.id);
}

// ---------- Birds ----------

/** The birds this place describes: the ones asked for, or else the first. */
function birdsHere(s: AreaState, asked: string): string | undefined {
  const names = (s.area.scenery ?? []).filter((x) => !/mural|decoy/.test(x.name)).map((x) => x.name);
  const all = [...names, s.area.desc].flatMap((t) => [...t.matchAll(new RegExp(BIRDS_HERE, "gi"))].map((m) => m[1]!.toLowerCase()));
  return /^(?:birds|flock)$/.test(asked) ? all[0] : all.find((k) => k.startsWith(asked.replace(/^sea/, "").replace(/s$/, "")));
}

function birds(t: Try): Out | undefined {
  const l = t.line.toLowerCase();
  const scare = new RegExp(`^(?:scare|shoo|startle|chase|spook|frighten|disturb|scatter|clap at|run at|rush|charge)(?: off| away| up)?\\s+(?:the |some |those )?(${BIRDS})(?: off| away| up)?$`).exec(l);
  const feed = new RegExp(`^feed\\s+(?:the |some |those )?(${BIRDS})(?:\\s+(?:with |some |a )?(.+))?$`).exec(l);
  const to = new RegExp(`^(?:feed|give|throw|toss|scatter)\\s+(?:some |the |my )?(.+?)\\s+(?:to|for|at)\\s+(?:the |some )?(${BIRDS})$`).exec(l);
  if (!scare && !feed && !to) return undefined;
  const { s, me, now } = t;
  const asked = (scare?.[1] ?? feed?.[1] ?? to?.[2])!.replace("goose", "geese");
  const kind = birdsHere(s, asked);
  // A living, breathing heron is hunting, not scenery.
  if (!kind || named(t, asked, s.here().filter((e) => e.kind === "npc"))) return undefined;
  const no = busy(t);
  if (no) return no;
  if (traceOf(s, "birds", "gone", now)) return say(t, "They're up on the wires, every one of them watching you.");
  return scare ? scareBirds(t, kind) : feedBirds(t, kind, to?.[1] ?? feed?.[2]);
}

function scareBirds(t: Try, kind: string): Out {
  const { s, me, now } = t;
  const out = new Out();
  reveal(s, me);
  if (kind === "geese") {
    out.to(me.id, "You run at the geese. The geese consider this, lower their necks, and run at you.").room(`${me.name} is chased by geese.`, me.id);
    hurt(t, out, 1);
    return out;
  }
  leaveTrace(s, "birds", "gone", { at: now, until: now + DISCOVERIES.flockHours * HOUR, by: me.name, note: "The birds have gone up onto the wires. A few feathers are still coming down." });
  out.to(me.id, `You run at them, arms out. The ${kind} go up all at once, like a tablecloth being pulled off the street.`).room(`${me.name} runs at the ${kind}, and they go up all at once.`, me.id);
  for (const e of s.here()) {
    if (e.id === me.id || !e.stats || !isAlive(e) || !concealed(s, e, now)) continue;
    reveal(s, e);
    out.room(`They wheel wide around one spot, and there's ${e.name}, trying to look like part of the wall.`, e.id);
    out.to(e.id, "The birds swing wide around you. Everyone can see exactly where you are.");
  }
  if (s.rng.next() < 0.5) spawnHere(t, "feather");
  tell(t, "birds", out);
  return log(t, out, `scared up the ${kind}`);
}

function feedBirds(t: Try, kind: string, what?: string): Out {
  const { s, me, now } = t;
  const food = what ? named(t, what, held(t)) : held(t).find((e) => BIRD_FOOD.includes(e.template ?? ""));
  if (!food) return say(t, what ? "You don't have any." : "They look at your hands, one eye at a time. Nothing.");
  if (!BIRD_FOOD.includes(food.template ?? "")) return say(t, "One of them picks it up, turns it over, and gives it back.");
  s.consume(me.id, food.template!, 1);
  const out = new Out().to(me.id, `You scatter it, and the ground turns into ${kind}.`).room(`${me.name} feeds the ${kind}.`, me.id);
  leaveTrace(s, "birds", "fed", { at: now, until: now + 12 * HOUR, by: me.name, note: `The ${kind} are strutting about underfoot as if they own the place.` });
  const f = me.attrs?.birds as { n: number; at: number } | undefined;
  if (f && now - f.at < DISCOVERIES.feedHours * HOUR) return out;
  const n = (f?.n ?? 0) + 1;
  (me.attrs ??= {}).birds = { n: n % DISCOVERIES.feedsForGift, at: now };
  s.touch(me);
  if (n < DISCOVERIES.feedsForGift) return out;
  out.to(me.id, "One of them doesn't eat. It walks up to your boot, puts something down on it, and looks at you.");
  offerLoot(s, me, [spawnHere(t, s.rng.pick(["lighter", "lockpick", "pdx_spark_plugs", "marker", "fish_hook"])!)], out, "A present");
  return log(t, out, `was given a present by the ${kind}`);
}

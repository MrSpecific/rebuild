/**
 * High places. The higher you are, the further you see: who's about streets away, smoke and
 * firelight, places you've never been (they go on your map, and you can head for them), and now
 * and then a way in that nobody on the ground would notice.
 *
 * The map half happens here, from the world's own layout. Who's about has to be asked of each
 * area (host request "lookout"), so only a handful are asked.
 */
import { lookupArea } from "./bookmarks";
import { HOUR } from "./config";
import { jot } from "./journal";
import { askSights } from "./longshot";
import { dayCycle } from "./daylight";
import { around, t as mk } from "./markup";
import { varyLine } from "./narration";
import { AreaState, Out, isAwake } from "./state";
import type { AreaDef, Direction, Entity, HostRequest } from "./types";

export const VANTAGE = {
  /** Metres seen from one storey up, more for each storey after, and at the very most. */
  base: 160, perStorey: 110, most: 6500, glass: 2,
  /** Metres a step counts for where nobody has surveyed. */
  step: 150,
  /** Above this, you take in the view the first time you arrive. */
  firstLook: 3,
  /** Far areas asked who's there; places named and quietly mapped per look; hours before looking again shows more. */
  ask: 10, people: 1300, name: 3, streets: 12, againHours: 6, maxSpotted: 600,
  /** How many of the places seen we remember where they were seen from. */
  maxFrom: 150,
  /** Hidden ways this hard or easier can be made out from above, this close. */
  hiddenDc: 15, hiddenM: 350, hiddenHeight: 4,
};

type LookoutRequest = Extract<HostRequest, { type: "lookout" }>;
export interface Seen { dir: Direction; far?: string; near?: string; what?: string }

const ORDINALS = ["ground", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth",
  "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fortieth: 40, thirtieth: 30, fiftieth: 50 };

/** Storeys above the street: said outright, or read from the name. */
export function heightOf(a: AreaDef): number {
  if (a.height !== undefined) return a.height;
  const full = a.name.toLowerCase(), name = full.split(",").slice(0, 2).join(",");
  const floor = /\b(?:(\d+)(?:st|nd|rd|th)|(?:(twenty|thirty|forty)-)?([a-z]+)) (?:floor|storey|story)\b/.exec(full);
  // "Roof, above the 29th floor": one more.
  const above = /\babove the\b/.test(full) ? 0 : 1;
  if (floor) {
    if (floor[1]) return Math.max(0, Number(floor[1]) - above);
    const n = ORDINALS.indexOf(floor[3]!);
    const total = (floor[2] ? TENS[floor[2]]! : 0) + (n >= 0 ? n : TENS[floor[3]!] ?? 0);
    if (total) return total - above;
    if (n === 0) return 0;
  }
  if (/^(foot of|under|below|outside|behind)\b|\b(lobby|basement|cellar|entrance)\b/.test(name)) return 0;
  if (/\b(summit|butte|bluff|peak|overlook|viewpoint)\b/.test(name)) return 40;
  if (!a.exits.some((x) => x.dir === "down")) return 0;
  if (/\b(tower|top of|arch|crane|ferris|steeple|spire)\b/.test(name)) return 12;
  if (/\b(roof|rooftop|top deck|upper deck|terrace|on top)\b/.test(name)) return 4;
  return a.id.endsWith("_up") ? 1 : 0;
}

/** Is there anything to look out of? */
export function canLookOut(a: AreaDef): boolean {
  return a.outdoor || heightOf(a) >= 12 || (a.scenery ?? []).some((x) => /\b(windows?|view|balcon(?:y|ies)|skybridge|skylights?|louvres|parapet)\b/i.test(x.name));
}

export function spottedAreas(p: Entity | undefined): string[] {
  return (p?.attrs?.spotted as string[] | undefined) ?? [];
}

const COMPASS: Direction[] = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const STEP: Partial<Record<Direction, [number, number]>> = {
  north: [0, 1], south: [0, -1], east: [1, 0], west: [-1, 0], northeast: [0.7, 0.7], northwest: [-0.7, 0.7], southeast: [0.7, -0.7], southwest: [-0.7, -0.7],
};
const ROAD_M = 4000;

/** Right underneath counts as "down". */
interface Sight { a: AreaDef; m: number; dir: Direction }

/** Everything outdoors within sight, nearest first, by real position or else by the ways between. */
export function inSight(from: AreaDef, range: number): Sight[] {
  const out: Sight[] = [];
  const at = new Map<string, [number, number]>([[from.id, [0, 0]]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    const [x, y] = at.get(cur.id)!;
    for (const e of cur.exits) {
      if (at.has(e.to) || e.hidden) continue;
      const a = lookupArea(e.to);
      if (!a) continue;
      const step = STEP[e.dir] ?? [0, 0], m = e.overland ? ROAD_M * e.overland.hours : VANTAGE.step;
      const p: [number, number] = from.coords && a.coords
        ? [(a.coords.lon - from.coords.lon) * 111_320 * Math.cos((from.coords.lat * Math.PI) / 180), (a.coords.lat - from.coords.lat) * 110_540]
        : [x + step[0] * m, y + step[1] * m];
      const d = Math.hypot(...p);
      // Roads wander: follow them a little past what can be seen, in case they come back.
      if (d > range * 1.5) continue;
      at.set(a.id, p);
      queue.push(a);
      if (d <= range && a.outdoor && !a.dark && !(heightOf(a) > 0 && heightOf(a) < 40) && (d > 25 || from.coords && a.coords)) out.push({ a, m: d, dir: d <= 25 ? "down" : COMPASS[(Math.round((Math.atan2(p[0], p[1]) * 4) / Math.PI) + 8) % 8]! });
    }
  }
  return out.sort((p, q) => p.m - q.m || (p.a.id < q.a.id ? -1 : 1));
}

export function distanceWords(m: number): string {
  return m < 140 ? "a block" : m < 350 ? "a few blocks" : m < 700 ? "a quarter of a mile or so" : m < 1200 ? "half a mile" : m < 2200 ? "a mile" : m < 4000 ? "a couple of miles" : "miles off,";
}

/** A place worth a name, rather than one more street corner or somebody's back yard. */
const landmark = (a: AreaDef) => !/_x_/.test(a.id);
const short = (name: string) => name.replace(/^(The|A|An) /, (x) => x.toLowerCase());

/** How far this player sees from here; `up` is storeys climbed on top of where the room is. */
export function sightRange(s: AreaState, me: Entity, up = 0): number {
  const h = heightOf(s.area) + up;
  const glass = hasGlass(s, me);
  // On the ground there's only the street, unless you've something to look down it with.
  if (h < 1 && !(glass && s.area.outdoor) || s.weather?.condition === "fog") return 0;
  const murk = ["rain", "storm", "snow"].includes(s.weather?.condition ?? "") ? 0.5 : 1;
  return Math.min(VANTAGE.most, (VANTAGE.base + VANTAGE.perStorey * Math.max(0, h - 1)) * murk * (glass ? VANTAGE.glass : 1));
}

export function hasGlass(s: AreaState, me: Entity): boolean {
  return s.held(me.id).some((e) => e.keywords.some((k) => /^(binoculars|telescope|spyglass|monocular|scope|scoped)$/.test(k)));
}

/**
 * Take in the view: maps what can be seen, says what stands out, and asks who's about. `quiet`
 * leaves out the opening line for callers that have their own.
 */
export function lookAbroad(s: AreaState, me: Entity, now: number, up = 0): Out {
  const out = new Out();
  const range = sightRange(s, me, up);
  const height = heightOf(s.area) + up;
  const night = dayCycle(now).dark;
  const known = (me.attrs?.foundExits as string[] | undefined) ?? [];
  const next = s.area.exits.filter((x) => !["in", "up", "down"].includes(x.dir) && (!x.hidden || known.includes(`${s.area.id}:${x.dir}`)));
  out.merge(askSights(s, me));
  const ask: LookoutRequest["areas"] = next.map((x) => ({ id: x.to, dir: x.dir }));
  if (!range) {
    if (ask.length) out.host.push({ type: "lookout", player: me.name, areas: ask });
    return out;
  }
  const sights = inSight(s.area, range).filter((x) => !ask.some((n) => n.id === x.a.id));
  let mapped = false;

  // Places go on the map by day. At night, only the ones with their lights on.
  const attrs = (me.attrs ??= {});
  const looks = ((attrs.lookedFrom as Record<string, number> | undefined) ??= {});
  const last = looks[s.area.id];
  if (height >= 1 && (last === undefined || now - last >= VANTAGE.againHours * HOUR)) {
    looks[s.area.id] = now;
    for (const k of Object.keys(looks)) if (now - looks[k]! >= VANTAGE.againHours * HOUR) delete looks[k];
    const been = new Set([...((attrs.visited as string[] | undefined) ?? []), ...spottedAreas(me), s.area.id]);
    const fresh = sights.filter((x) => x.dir !== "down" && !been.has(x.a.id) && (!night || x.a.safe || x.a.tags?.includes("lit")));
    const named = fresh.filter((x) => landmark(x.a)).slice(0, VANTAGE.name);
    const streets = fresh.filter((x) => !landmark(x.a) && x.a.exits.length > 2).slice(0, VANTAGE.streets);
    if (named.length + streets.length) {
      attrs.spotted = [...spottedAreas(me), ...[...named, ...streets].map((x) => x.a.id)].slice(-VANTAGE.maxSpotted);
      const from = Object.entries({ ...(attrs.seenFrom as Record<string, string> | undefined), ...Object.fromEntries(named.map((x) => [x.a.id, s.area.id])) });
      attrs.seenFrom = Object.fromEntries(from.filter(([id]) => !been.has(id) || spottedAreas(me).includes(id)).slice(-VANTAGE.maxFrom));
      mapped = true;
    }
    if (named.length) out.to(me.id, night ? "There are lights out there." : varyLine(s, me, "vantage:named", ["You start putting names to shapes.", "From up here, places you've only heard of have somewhere to be.", "You match the skyline to what you know."]));
    for (const x of named) out.to(me.id, around("good", `${distanceWords(x.m).replace(/^./, (c) => c.toUpperCase())} ${x.dir}: ${mk("item", short(x.a.name))}.`));
    if (!named.length && streets.length) out.to(me.id, "You trace the streets below until they join up in your head.");

    const hidden = height >= VANTAGE.hiddenHeight && !night
      ? [{ a: s.area, m: 0, dir: "north" as Direction }, ...sights].filter((x) => x.m <= VANTAGE.hiddenM)
        .flatMap((x) => x.a.exits.filter((e) => e.hidden && !["in", "up", "down"].includes(e.dir) && e.hidden.dc <= VANTAGE.hiddenDc && !known.includes(`${x.a.id}:${e.dir}`)).map((e) => ({ ...x, e })))[0] : undefined;
    if (hidden) {
      attrs.foundExits = [...known, `${hidden.a.id}:${hidden.e.dir}`];
      out.to(me.id, around("good", `And at ${mk("item", short(hidden.a.name))}, plain as anything from up here, ${hidden.e.desc ?? "a way through"}. Nobody at street level would ever see it.`));
    }
    s.touch(me);
  }

  // Ask where trouble tends to be first, then wherever's nearest.
  const below = sights.filter((x) => x.dir === "down").slice(0, 1);
  const spots = [...below, ...sights.filter((x) => x.dir !== "down" && !/_(?:ne|nw|se|sw)(?:_back)?$/.test(x.a.id))].sort((p, q) => Number(q.dir === "down") - Number(p.dir === "down") || Number(!!q.a.spawns?.length) - Number(!!p.a.spawns?.length) || p.m - q.m);
  // Past half a mile or so, bare eyes only make out smoke and fire.
  const clear = (x: Sight) => x.m <= VANTAGE.people || hasGlass(s, me);
  const asked = [...spots.filter(clear).slice(0, VANTAGE.ask - 3), ...spots.filter((x) => !clear(x)).slice(0, 3)];
  for (const x of asked) ask.push({ id: x.a.id, dir: x.dir, far: distanceWords(x.m), near: short(x.a.name), ...(clear(x) ? {} : { faint: true }) });
  if (ask.length || mapped) out.host.push({ type: "lookout", player: me.name, areas: ask, ...(hasGlass(s, me) ? { glass: true } : {}), ...(mapped ? { mapped: true } : {}) });
  return out;
}

/** The first time up a building, and the first time on its roof, you can't not look. */
export function firstView(s: AreaState, me: Entity, now: number): Out {
  const out = new Out();
  if (!me.player || !isAwake(me, now) || heightOf(s.area) < VANTAGE.firstLook || !canLookOut(s.area)) return out;
  const seen = ((me.attrs ??= {}).highPlaces as string[] | undefined) ?? [];
  // One floor of a building looks much like the next. The roof is another matter.
  const spot = s.area.place ? `${s.area.place}${s.area.outdoor ? ":top" : ""}` : s.area.id;
  if (seen.includes(spot) || !sightRange(s, me)) return out;
  me.attrs.highPlaces = [...seen, spot].slice(-200);
  s.touch(me);
  out.merge(lookAbroad(s, me, now));
  const from = (me.attrs.seenFrom as Record<string, string> | undefined) ?? {};
  const names = Object.keys(from).filter((id) => from[id] === s.area.id).flatMap((id) => lookupArea(id)?.name ?? []);
  jot(me, { at: now, kind: "sight", text: `Looked out from ${s.area.name.replace(/^The\b/, "the")}`, more: names.length ? `You could see ${names.join(", ")}.` : undefined, area: s.area.id });
  return out;
}

/** What the neighbours answered, worst news first. */
export function lookoutReport(seen: Seen[], how?: "listen"): string {
  const trouble = (x: Seen) => Number(/raiders|weapons|flame/.test(x.what ?? ""));
  const lines = seen.filter((x) => x.what).sort((a, b) => trouble(b) - trouble(a) || Number(!!a.far) - Number(!!b.far)).slice(0, 7)
    .map((x) => (x.dir === "down" ? `Straight down: ${x.what}.` : x.far ? `${x.far.replace(/^./, (c) => c.toUpperCase())} ${x.dir}, by ${x.near}: ${x.what}.` : `To the ${mk("dir", x.dir)}: ${x.what}.`));
  if (lines.length) return lines.join("\n");
  return how === "listen" ? "Nothing. Your own blood." : "Nothing moves out there. Not that you can see.";
}

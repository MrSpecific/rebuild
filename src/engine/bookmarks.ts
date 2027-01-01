import { goWords, withForks } from "./forks";
import { tideShut } from "./tides";
/**
 * Bookmarks: remember a place, and find the way back to it.
 *
 * - 'bookmark' or 'bookmark here [as <name>]' saves where you are (named after the place unless you name it).
 * - 'bookmarks' lists them with how far each is; 'unbookmark <name>' forgets one.
 * - 'route <name>' shows the way there; 'goto <name>' (or 'go to <name>') takes the next step.
 *   Keep typing it to keep walking. No teleporting: every step is a normal move, with its costs,
 *   fares, locked doors and fights, so fast-travel limits still matter.
 *
 * - 'bookmark <label> at <room>' marks somewhere you've been or can see on your map (the map's
 *   "Mark" button sends this), so you can label places without walking back to them.
 * - 'navigate <name>' (or 'navigate to <room>') sets a heading: every time you arrive anywhere, the
 *   next step is shown, until you get there or 'navigate stop'. 'goto' sets the heading too. The
 *   direction buttons keep it marked meanwhile (guide.ts).
 *
 * Bookmarks live on the player (attrs.bookmarks), so they travel with them between areas.
 * Routes need the whole world's map; the host supplies it with setWorldLookup (the engine never
 * imports world data directly).
 */
import { isGone } from "./ruins";
import { floodShut } from "./ground";
import { around, t as mk } from "./markup";
import { AreaState, Out } from "./state";
import { ownTrip, returning, staysPut, tripOf } from "./trips";
import type { Auto } from "./auto-travel";
import type { AreaDef, Direction, Entity, Exit } from "./types";

export interface Bookmark {
  name: string;
  area: string;
  /** The place's name when it was saved. */
  label: string;
  zone?: string;
}

export const MAX_BOOKMARKS = 20;

let lookup: ((id: string) => AreaDef | undefined) | undefined;

/** The host (or a test) tells the engine how to find any area, for routes. */
export function setWorldLookup(fn: (id: string) => AreaDef | undefined): void {
  lookup = fn;
}

/** Any area by id, when the host has supplied the world map. */
export function lookupArea(id: string): AreaDef | undefined {
  return lookup?.(id);
}

export function bookmarksOf(me: Entity | undefined): Bookmark[] {
  return (me?.attrs?.bookmarks as Bookmark[] | undefined) ?? [];
}

/** Area ids the player has bookmarked, with their names (for the map). */
export function bookmarkedAreas(me: Entity | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const b of bookmarksOf(me)) out[b.area] = out[b.area] ? `${out[b.area]}, ${b.name}` : b.name;
  return out;
}

/** Where the player is heading (set by 'navigate' and 'goto'), shown at every arrival. */
export interface Heading { area: string; label: string }

export function headingOf(me: Entity | undefined): Heading | undefined {
  return me?.attrs?.heading as Heading | undefined;
}

/** Route changes start at the end of the leg already in progress, never back at its departure. */
export function navigationFrom(s: AreaState, me: Entity): string {
  const trip = tripOf(s, me);
  return trip?.destination && !staysPut(trip) && trip.goal.kind !== "flee" ? returning(trip) ? trip.area : trip.destination : s.area.id;
}

export function changingCourse(s: AreaState, me: Entity): boolean {
  const trip = tripOf(s, me);
  return !!trip?.destination && !staysPut(trip) && trip.goal.kind !== "flee";
}

/**
 * The next step toward the heading, for the host to show after an arrival. Clears the heading
 * when you're there. Undefined when there's no heading.
 */
export function headingHint(s: AreaState, me: Entity): string | undefined {
  const h = headingOf(me);
  if (!h) return undefined;
  if (changingCourse(s, me)) {
    const from = navigationFrom(s, me), next = lookupArea(from)?.name ?? "the next stop";
    return mk("sys", from === h.area ? `You'll reach ${h.label} at the end of this leg.` : `Continue to ${next}, then follow the route to ${h.label}.`);
  }
  if (h.area === s.area.id) {
    delete me.attrs!.heading;
    delete me.attrs!.auto;
    s.touch(me);
    return mk("good", `You've arrived at ${h.label}.`);
  }
  // The next step takes itself (auto-travel.ts), and a roadside stop is on the way already.
  if (s.area.journeyStop || (me.attrs?.auto as { on?: boolean } | undefined)?.on) return undefined;
  return stepLine(s, me, h) ?? mk("sys", `You've lost the way to ${h.label} from here.`);
}

/** "→ Main Street: next, east to Mill Road (3 steps left).", when there's a way. `who`: whose destination it is, if not theirs. */
export function stepLine(s: AreaState, me: Entity, h: Heading, who?: string): string | undefined {
  const r = routeNow(s, me, h.area);
  if (!r?.length) return undefined;
  const step = r[0]!;
  const to = lookupArea(step.to)?.name ?? step.to;
  return around("sys", `→ ${h.label}${who ? `, with ${who}` : ""}: next, ${mk("dir", step.go)}${step.go === step.dir ? ` to ${to}` : ""}${r.length > 1 ? ` (${r.length} steps left)` : " (last step)"}.`);
}

/** Find a bookmark by number, name, name prefix, or the place's name. */
export function findBookmark(me: Entity, q: string): Bookmark | undefined {
  const list = bookmarksOf(me);
  const want = q.trim().toLowerCase().replace(/^(to|the|my)\s+/, "").trim();
  if (!want) return undefined;
  const n = Number(want);
  if (Number.isInteger(n) && n >= 1 && n <= list.length) return list[n - 1];
  return list.find((b) => b.name.toLowerCase() === want)
    ?? list.find((b) => b.name.toLowerCase().startsWith(want))
    ?? list.find((b) => b.label.toLowerCase() === want || b.label.toLowerCase().replace(/^the /, "") === want)
    ?? list.find((b) => b.label.toLowerCase().includes(want));
}

/** Rooms that open off the ones a player has been in, by ways they could see: they've read the name on every exit. */
export function passedRooms(me: Entity, find: (id: string) => AreaDef | undefined = lookupArea): string[] {
  const been = new Set((me.attrs?.visited as string[] | undefined) ?? []), found = knownHidden(me);
  const out = new Set<string>();
  for (const id of been) for (const x of find(id)?.exits ?? []) {
    if (x.hidden && !found.has(`${id}:${x.dir}`)) continue;
    // A fork on the way is signed for wherever it turns off to.
    for (const to of [x.to, ...(x.forks ?? []).flatMap((f) => [f.to, ...(find(f.to)?.exits ?? []).filter((y) => !y.hidden).map((y) => y.to)])]) if (!been.has(to)) out.add(to);
  }
  return [...out];
}

/** Rooms a player has been in, seen from up high, been told of or gone past, in that order. */
function knownRooms(me: Entity): string[] {
  return [...((me.attrs?.visited as string[] | undefined) ?? []), ...((me.attrs?.spotted as string[] | undefined) ?? []), ...Object.keys((me.attrs?.heard as Record<string, string> | undefined) ?? {}), ...passedRooms(me)];
}

/** Somewhere to head for by name: a bookmark first, else a place they know. */
export function findPlace(me: Entity, q: string): Bookmark | undefined {
  const mark = findBookmark(me, q);
  if (mark) return mark;
  const want = q.trim().toLowerCase().replace(/^(to|the|my)\s+/, "").trim();
  if (want.length < 3) return undefined;
  const rooms = knownRooms(me).flatMap((id) => lookupArea(id) ?? []);
  const name = (r: AreaDef) => r.name.toLowerCase().replace(/^the /, "");
  const words = want.split(/\s+/);
  const room = rooms.find((r) => name(r) === want)
    ?? rooms.find((r) => name(r).startsWith(want))
    ?? rooms.find((r) => { const n = name(r).split(/[^a-z0-9']+/); return words.every((w) => n.includes(w)); });
  return room && { name: room.name, area: room.id, label: room.name, zone: room.zone };
}

export interface RouteStep {
  dir: Direction;
  to: string;
  exit: Exit;
  /** What to type for it: the direction, unless it's only as far as a fork. */
  go: string;
}

/** How much a step "costs" when choosing a route: long roads and fares count extra. */
export function stepCost(x: Exit): number {
  return 1 + (x.overland ? x.overland.hours * 3 : 0) + (x.fare ? 1 : 0) + (x.requires ? 2 : 0);
}

/**
 * The cheapest way from one area to another, as a list of steps. Skips hidden ways (unless the
 * player found them: `known`), exits that need a crowd, and exits closed by a puzzle.
 */
export function findRoute(from: string, to: string, known: Set<string> = new Set(), shut?: (x: Exit) => boolean): RouteStep[] | undefined {
  if (!lookup) return undefined;
  if (from === to) return [];
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, { from: string; step: RouteStep }>();
  const open = new Set([from]);
  const done = new Set<string>();
  while (open.size) {
    let cur = "";
    let best = Infinity;
    for (const id of open) {
      const d = dist.get(id)!;
      if (d < best || (d === best && id < cur)) { best = d; cur = id; }
    }
    open.delete(cur);
    if (cur === to) break;
    done.add(cur);
    const a = lookup(cur);
    if (!a) continue;
    for (const x of withForks(a.exits)) {
      if (x.needsPeople || x.opensWhen || shut?.(x)) continue;
      if (x.hidden && !known.has(`${cur}:${x.dir}`)) continue;
      if (!lookup(x.to) || done.has(x.to)) continue;
      const d = best + stepCost(x);
      if (d < (dist.get(x.to) ?? Infinity)) {
        dist.set(x.to, d);
        prev.set(x.to, { from: cur, step: { dir: x.dir, to: x.to, exit: x, go: goWords(a, x) } });
        open.add(x.to);
      }
    }
  }
  if (!prev.has(to)) return undefined;
  const steps: RouteStep[] = [];
  for (let id = to; id !== from; ) {
    const p = prev.get(id)!;
    steps.unshift(p.step);
    id = p.from;
  }
  return steps;
}

/** The way there from here as things stand: round a flood if there's a way round, else the usual way, to wait at the water. */
export function routeNow(s: AreaState, me: Entity, to: string, from = s.area.id): RouteStep[] | undefined {
  return findRoute(from, to, knownHidden(me), (x) => tideShut(s, x) || floodShut(s, x) || isGone(s.worldFlags, x.to)) ?? findRoute(from, to, knownHidden(me), (x) => isGone(s.worldFlags, x.to));
}

/** Hidden exits this player has found (search reveals them per player). */
function knownHidden(me: Entity): Set<string> {
  const found = (me.attrs?.foundExits as string[] | undefined) ?? [];
  return new Set(found);
}

/** A short description of a route: "4 steps: north, east, up (then the ferry)". */
export function describeRoute(steps: RouteStep[]): string {
  if (!steps.length) return "You're there.";
  const dirs = steps.map((x) => x.go);
  const notes: string[] = [];
  const hours = steps.reduce((h, x) => h + (x.exit.overland?.hours ?? 0), 0);
  if (steps.some(x => x.exit.tide)) notes.push("check tides before the foot crossing");
  if (hours) notes.push(`about ${Math.round(hours * 2) / 2} hour${hours === 1 ? "" : "s"} on the road`);
  if (steps.some((x) => x.exit.fare)) notes.push("a fare to pay");
  const needs = [...new Set(steps.flatMap((x) => (x.exit.requires ? [x.exit.requires] : [])))];
  if (needs.length) notes.push(`you'll need: ${needs.join(", ")}`);
  // The first step is a button; the rest are for later.
  const list = [mk("dir", dirs[0]!), ...dirs.slice(1, 12)];
  const shown = dirs.length > 12 ? [...list, `... ${dirs.length - 12} more`] : list;
  return `${steps.length} step${steps.length === 1 ? "" : "s"}: ${shown.join(", ")}${notes.length ? ` (${notes.join("; ")})` : ""}.`;
}

type Handler = (s: AreaState, me: Entity, args: string, ctx: { now: number; realNow: number }, verb: string) => Out;

function say(text: string, me: Entity): Out {
  return new Out().to(me.id, text);
}

function list(me: Entity): string {
  const marks = bookmarksOf(me);
  if (!marks.length) return "You haven't bookmarked anywhere. Type 'bookmark' to remember where you are, or 'bookmark here as home'.";
  const here = me.loc.area;
  const rows = marks.map((b, i) => {
    const r = here ? findRoute(here, b.area, knownHidden(me)) : undefined;
    const how = b.area === here ? "you're here" : r ? `${r.length} step${r.length === 1 ? "" : "s"} away, ${mk("dir", r[0]!.go)}` : "no known way from here";
    return `  ${i + 1}. ${mk("item", b.name)}${b.name !== b.label ? `: ${b.label}` : ""} (${how})`;
  });
  return `${mk("title", "Your bookmarks")}\n${rows.join("\n")}`;
}

/** The bookmark commands. `move` is the normal move handler: every step goes through it. */
export function bookmarkCommands(move: Handler, resolveExit: (s: AreaState, me: Entity, args: string, verb: string) => Exit | string): Record<string, Handler> {
  const bookmark: Handler = (s, me, args) => {
    let a = args.trim();
    if (!a) return say(`${saveHere(s, me, "")}`, me);
    const m = a.match(/^(remove|delete|forget|clear|drop|rm)\s+(.+)$/i);
    if (m) return unbookmark(s, me, m[2]!, { now: 0, realNow: 0 }, "unbookmark");
    if (/^(list|all|show)$/i.test(a)) return say(list(me), me);
    const at = a.match(/^(.*?)\s+at\s+(\S+)$/i);
    if (at) return say(saveAt(s, me, at[1]!.replace(/^(as|named|called)\s+/i, "").trim(), at[2]!), me);
    a = a.replace(/^here\b\s*/i, "").replace(/^(as|named|called)\s+/i, "").trim();
    return say(saveHere(s, me, a), me);
  };

  /** Mark a room you've been to, or one in the area you're in (picked on the map). */
  const saveAt = (s: AreaState, me: Entity, name: string, roomId: string): string => {
    const room = lookupArea(roomId);
    if (!room || (!knownRooms(me).includes(roomId) && room.zone !== s.area.zone && roomId !== s.area.id)) return "You can only mark places on your map.";
    return saveRoom(s, me, name, room);
  };

  const saveHere = (s: AreaState, me: Entity, name: string): string => saveRoom(s, me, name, s.area);

  const saveRoom = (s: AreaState, me: Entity, name: string, room: AreaDef): string => {
    const marks = [...bookmarksOf(me)];
    const label = room.name;
    const nm = (name || label).replace(/[⟦⟧\n]/g, "").slice(0, 40).trim() || label;
    const same = marks.findIndex((b) => b.name.toLowerCase() === nm.toLowerCase());
    if (same >= 0) marks.splice(same, 1);
    if (marks.length >= MAX_BOOKMARKS) return `You can keep ${MAX_BOOKMARKS} bookmarks. Forget one first ('unbookmark <name>').`;
    marks.push({ name: nm, area: room.id, label, zone: room.zone });
    (me.attrs ??= {}).bookmarks = marks;
    s.touch(me);
    return mk("good", `Bookmarked ${label}${nm !== label ? ` as "${nm}"` : ""}.`);
  };

  const bookmarks: Handler = (_s, me) => say(list(me), me);

  const unbookmark: Handler = (s, me, args) => {
    const b = findBookmark(me, args);
    if (!b) return say(args.trim() ? `You have no bookmark "${args.trim()}". ${bookmarksOf(me).length ? "Type 'bookmarks' to see them." : ""}`.trim() : "Forget which bookmark? ('unbookmark <name>')", me);
    (me.attrs ??= {}).bookmarks = bookmarksOf(me).filter((x) => x !== b);
    s.touch(me);
    return say(`Forgot the bookmark "${b.name}".`, me);
  };

  const route: Handler = (s, me, args) => {
    if (!args.trim()) return say(list(me), me);
    const b = findPlace(me, args);
    if (!b) return say(`You don't know anywhere called "${args.trim()}".`, me);
    if (b.area === s.area.id && !changingCourse(s, me)) return say(`You're at ${b.label} now.`, me);
    const from = navigationFrom(s, me), r = routeNow(s, me, b.area, from);
    if (!r) return say(`You don't know a way from here to ${b.label}.`, me);
    if (!r.length) return say(`You'll reach ${b.label} at the end of this leg.`, me);
    return say(`To ${mk("item", b.label)}${changingCourse(s, me) ? ` after ${lookupArea(from)?.name ?? "the next stop"}` : ""}: ${describeRoute(r)}`, me);
  };

  const goto: Handler = (s, me, args, ctx) => {
    if (changingCourse(s, me)) return travel(s, me, args, ctx, "navigate");
    if (!args.trim()) return say(list(me), me);
    const b = findPlace(me, args);
    if (!b) return say(`You don't know anywhere called "${args.trim()}".`, me);
    if (b.area === s.area.id) return say(`You're already at ${b.label}.`, me);
    const r = routeNow(s, me, b.area);
    if (!r?.length) return say(`You don't know a way from here to ${b.label}.`, me);
    const next = r[0]!;
    const left = r.length - 1;
    if (left) {
      (me.attrs ??= {}).heading = { area: b.area, label: b.label } satisfies Heading;
      delete me.attrs.auto;
      s.touch(me);
    }
    const out = new Out().to(me.id, mk("sys", `Heading for ${b.label}: ${next.go}${left ? ` (${left} more after this)` : " (last step)"}.`));
    out.merge(move(s, me, next.go, ctx, "go"));
    return out;
  };

  /** 'navigate <bookmark>' or 'travel to <room id>': set a heading, shown at every arrival. 'navigate stop' clears it. */
  const travel: Handler = (s, me, args) => {
    const a = args.trim().replace(/^(to|towards?)\s+/i, "");
    if (!a) {
      const h = headingOf(me);
      const theirs = me.player?.guide?.heading;
      const hint = h ? headingHint(s, me) : theirs && stepLine(s, me, theirs, me.player!.following);
      return say(h ? `You're heading for ${h.label}. ${hint ?? ""}` : hint ?? "Travel where? 'navigate <bookmark>', or pick a place on the map.", me);
    }
    if (/^(stop|off|cancel|none|clear)$/i.test(a)) {
      if (me.attrs?.heading) { delete me.attrs.heading; delete me.attrs.auto; s.touch(me); }
      return say(`You stop following a route.${changingCourse(s, me) ? " You finish the current leg; use 'stop' to pause the journey itself." : ""}`, me);
    }
    if (s.area.journeyStop) return say("Resume your paused journey before changing destination.", me);
    const underway = changingCourse(s, me);
    if (underway && ownTrip(s, me) !== tripOf(s, me)) return say("Ask whoever is leading or driving this journey to change destination.", me);
    const b = findPlace(me, a);
    const room = b ? lookupArea(b.area) : lookupArea(a);
    if (!room) return say(`You don't know anywhere called "${a}".`, me);
    if (!underway && room.id === s.area.id) return say(`You're at ${room.name} now.`, me);
    const from = navigationFrom(s, me), r = routeNow(s, me, room.id, from);
    if (!r || !underway && !r.length) return say(`You don't know a way from ${underway ? lookupArea(from)?.name ?? "the next stop" : "here"} to ${room.name}.`, me);
    const auto = me.attrs?.auto as Auto | undefined;
    const keepAuto = auto && auto.area === headingOf(me)?.area;
    (me.attrs ??= {}).heading = { area: room.id, label: b?.label ?? room.name } satisfies Heading;
    if (keepAuto) me.attrs.auto = { area: room.id, on: auto.on, hp: me.stats?.hp, wait: s.config.trips.auto.startMs, left: r.length + (underway ? 1 : 0) } satisfies Auto;
    else delete me.attrs.auto;
    s.touch(me);
    if (underway) return say(`Destination changed to ${mk("item", room.name)}. ${headingHint(s, me)}${keepAuto && auto.on ? " Automatic travel stays on." : ""}`, me);
    return say(`Heading for ${mk("item", room.name)}: ${describeRoute(r)}`, me);
  };

  /** 'go to <bookmark>' when no exit here matches: walk toward the bookmark. */
  const go: Handler = (s, me, args, ctx, verb) => {
    const want = args.trim().replace(/^(to|towards?|back to)\s+/i, "");
    if (changingCourse(s, me) && /^(?:to|towards?)\s+/i.test(args.trim())) {
      const exit = resolveExit(s, me, args, verb);
      return travel(s, me, typeof exit === "string" ? want : exit.to, ctx, "navigate");
    }
    if (want && typeof resolveExit(s, me, args, verb) === "string" && findPlace(me, want)) return goto(s, me, want, ctx, "goto");
    return move(s, me, args, ctx, verb);
  };

  /** Bookmarks and headings are drawn on the map, so a change means sending it again. */
  const drawn = (h: Handler): Handler => (s, me, args, ctx, verb) => {
    const was = JSON.stringify([me.attrs?.bookmarks, me.attrs?.heading]), bound = headingOf(me)?.area;
    const out = h(s, me, args, ctx, verb);
    if (!out.transfers.length && JSON.stringify([me.attrs?.bookmarks, me.attrs?.heading]) !== was) out.host.push({ type: "map", player: me.name });
    // Friends following them see it too. (After a move, the next room passes it on.)
    if (!out.transfers.length && headingOf(me)?.area !== bound) out.host.push({ type: "heading", player: me.id });
    return out;
  };
  const marking = drawn(bookmark), forgetting = drawn(unbookmark), going = drawn(goto), heading = drawn(travel);

  return {
    bookmark: marking, mark: marking, bm: marking, remember: marking,
    bookmarks, marks: bookmarks,
    unbookmark: forgetting, unmark: forgetting, forget: forgetting,
    route, directions: route, way: route, path: route,
    goto: going, headto: going,
    navigate: heading, nav: heading, heading,
    go: drawn(go),
  };
}

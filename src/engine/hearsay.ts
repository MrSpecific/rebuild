/**
 * Places you've only heard about. When somebody names a place within earshot (a trader giving
 * directions, a quest, another player talking, a friend showing you their map) it goes on your
 * map with who told you, until you've been there or seen it for yourself.
 *
 * Nothing has to be authored for this: any line spoken aloud, in quotes, by someone in the room is
 * read for the names of real places (the gazetteer, supplied by the host from the world's atlas).
 * Other players can only pass on places they know themselves.
 */
import { passedRooms } from "./bookmarks";
import { onJourney } from "./trips";
import { plainName } from "./character-names";
import { t as mk } from "./markup";
import { AreaState, Out, isAlive, isAwake } from "./state";
import type { Entity } from "./types";

export interface NamedPlace {
  /** The room a visitor arrives in, and every room it has. */
  id: string;
  rooms: string[];
  name: string;
  /** Only places in the same part of the world are meant when a name is used. */
  region: string;
  /** Everything it's called, nicknames too. */
  names: string[];
  /** One more street corner: worth a mark, not a mention. */
  minor?: boolean;
}

export const HEARSAY = {
  /** Most places remembered by hearsay, and most passed on by showing someone your map. */
  max: 300, shared: 120,
  /** Up to this many are named when they go on your map. */
  named: 2,
};

// ---------- Which places a line names ----------

interface Phrase { words: string[]; place: NamedPlace }
interface Index { first: Map<string, Phrase[]>; byRoom: Map<string, NamedPlace> }

let source: () => NamedPlace[] = () => [];
let version: () => unknown = () => 0;
let built: { v: unknown; index: Index } | undefined;

/** The host (or a test) supplies every place there is; `v` changes when the world is added to. */
export function setGazetteer(places: () => NamedPlace[], v: () => unknown = () => 0): void {
  source = places;
  version = v;
  built = undefined;
}

const wordsOf = (text: string) => text.replace(/’/g, "'").match(/[\p{L}\p{N}'&]+/gu) ?? [];

function index(): Index {
  const v = version();
  if (built?.v === v) return built!.index;
  const first = new Map<string, Phrase[]>();
  const byRoom = new Map<string, NamedPlace>();
  for (const place of source()) {
    for (const r of place.rooms) byRoom.set(r, place);
    for (const n of new Set(place.names)) {
      const words = wordsOf(n.replace(/^(the|an?) /i, ""));
      if (!words.length) continue;
      const k = words[0]!.toLowerCase();
      first.set(k, [...(first.get(k) ?? []), { words, place }]);
    }
  }
  for (const list of first.values()) list.sort((a, b) => b.words.length - a.words.length);
  built = { v, index: { first, byRoom } };
  return built.index;
}

/**
 * The places a line names. Capitals have to match, so "the main street" isn't Main Street, unless
 * `loose` (players type how they like). A name shared by two places in the region means neither.
 */
export function placesNamed(text: string, region: string, loose = false): NamedPlace[] {
  const { first } = index();
  const words = wordsOf(text);
  const same = (a: string, b: string) => a === b || (loose && a.toLowerCase() === b.toLowerCase());
  const out = new Set<NamedPlace>();
  for (let i = 0; i < words.length; ) {
    const hits = (first.get(words[i]!.toLowerCase()) ?? []).filter((p) => p.place.region === region && p.words.every((w, k) => words[i + k] !== undefined && same(w, words[i + k]!)));
    const longest = hits.filter((h) => h.words.length === hits[0]!.words.length);
    if (longest.length && longest.every((h) => h.place === longest[0]!.place)) out.add(longest[0]!.place);
    i += longest[0]?.words.length ?? 1;
  }
  return [...out];
}

export function placeAt(room: string): NamedPlace | undefined {
  return index().byRoom.get(room);
}

/** Every named place in one part of the world. */
export const regionPlaces = (region: string): NamedPlace[] => [...new Set(index().byRoom.values())].filter((p) => p.region === region);

// ---------- What a player knows ----------

const list = (p: Entity | undefined, key: string) => (p?.attrs?.[key] as string[] | undefined) ?? [];

/** Places by hearsay: the room it's entered by, and who said so. */
export function heardOf(p: Entity | undefined): Record<string, string> {
  return (p?.attrs?.heard as Record<string, string> | undefined) ?? {};
}

/** Does this player know the place at all, however they came to? */
export function knowsOf(p: Entity, place: NamedPlace): boolean {
  if (heardOf(p)[place.id] !== undefined) return true;
  const seen = new Set([...list(p, "visited"), ...list(p, "spotted")]);
  return place.rooms.some((r) => seen.has(r));
}

/** Have they only gone past it, and read the name on the way in? Enough to talk about, but not to know. */
function passedBy(p: Entity, place: NamedPlace): boolean {
  return passedRooms(p).some((r) => place.rooms.includes(r));
}

/** Put places on a player's map by hearsay. Says so when any of them is new and worth a name. */
export function learnPlaces(s: AreaState, p: Entity, places: NamedPlace[], by: string): Out {
  const out = new Out();
  const fresh = [...new Set(places)].filter((x) => !knowsOf(p, x));
  if (!fresh.length) return out;
  const all = Object.entries({ ...heardOf(p), ...Object.fromEntries(fresh.map((x) => [x.id, by])) });
  // Somewhere they've since been doesn't need hearsay any more.
  const been = new Set(list(p, "visited"));
  (p.attrs ??= {}).heard = Object.fromEntries(all.filter(([id]) => !been.has(id)).slice(-HEARSAY.max));
  s.touch(p);
  const names = fresh.filter((x) => !x.minor && !passedBy(p, x)).map((x) => mk("item", x.name));
  if (names.length) out.to(p.id, `You mark ${names.length <= HEARSAY.named ? names.join(" and ") : `${names.length} places`} on your map.`);
  out.host.push({ type: "map", player: p.name });
  return out;
}

// ---------- Listening ----------

const TAGS = /⟦[a-z]+(?:#[^|⟦⟧]*)?\|([^⟦⟧]*)⟧/g;

/** Everyone who hears a place named marks it on their map. Call with whatever is about to be said. */
export function overhear(s: AreaState, out: Out): Out {
  const players = s.onlinePlayers().filter((p) => isAwake(p, s.now) && !onJourney(s, p));
  const region = players.length ? placeAt(s.area.id)?.region : undefined;
  if (!region) return out;
  const speakers: { name: string; player?: Entity }[] = [
    ...s.here().filter((e) => (e.kind === "npc" || e.kind === "player") && isAlive(e)).map((e) => ({ name: e.name, player: e.player ? e : undefined })),
    ...(s.area.scenery ?? []).filter((x) => x.talk?.length).map((x) => ({ name: x.name })),
  ].sort((a, b) => b.name.length - a.name.length);
  const told = new Map<string, Map<NamedPlace, string>>();
  /** Where in the telling each player first heard something. */
  const heardAt = new Map<string, Out["messages"][number]>();
  for (const m of out.messages) {
    if (!m.text.includes('"')) continue;
    const to = m.to === "room" ? players.filter((p) => !m.except?.includes(p.id)) : players.filter((p) => m.to.includes(p.id));
    if (!to.length) continue;
    let speaker: (typeof speakers)[number] | undefined;
    for (const line of m.text.replace(TAGS, "$1").split("\n")) {
      const said = [...line.matchAll(/"([^"]+)"?/g)].map((x) => x[1]!).join(" ");
      const head = line.replace(/"[^"]*"?/g, " ").toLowerCase();
      if (!said) { if (head.trim()) speaker = undefined; continue; }
      if (/^\s*you (say|whisper|shout|tell)\b/.test(head)) { speaker = undefined; continue; }
      // A line that is nothing but speech carries on from the one before.
      if (head.trim()) speaker = speakers.find((x) => head.includes(x.name.toLowerCase()));
      if (!speaker) continue;
      const by = speaker.player;
      const places = placesNamed(said, region, !!by).filter((x) => !x.rooms.includes(s.area.id) && (!by || knowsOf(by, x) || passedBy(by, x)));
      for (const p of to) if (p !== by) for (const x of places) {
        const mine = told.get(p.id) ?? new Map<NamedPlace, string>();
        if (!mine.has(x)) mine.set(x, speaker.name);
        told.set(p.id, mine);
        if (!heardAt.has(p.id)) heardAt.set(p.id, m);
      }
    }
  }
  for (const [id, places] of told) {
    const p = s.get(id)!;
    const by = new Map<string, NamedPlace[]>();
    for (const [x, who] of places) by.set(who, [...(by.get(who) ?? []), x]);
    const notes = new Out();
    for (const [who, xs] of by) notes.merge(learnPlaces(s, p, xs, who));
    // Noted as it's said, ahead of any menu of replies.
    out.messages.splice(out.messages.indexOf(heardAt.get(id)!) + 1, 0, ...notes.messages);
    out.host.push(...notes.host);
  }
  return out;
}

/** What a player can pass on in a message to somebody far away: the places in it they know of. */
export function placesToTell(s: AreaState, me: Entity, text: string): string[] {
  const region = placeAt(s.area.id)?.region;
  return region ? placesNamed(text, region, true).filter((x) => knowsOf(me, x) || passedBy(me, x)).map((x) => x.id) : [];
}

/** Someone far away told them about these. */
export function toldFromAfar(s: AreaState, p: Entity, rooms: string[], by: string): Out {
  return learnPlaces(s, p, rooms.flatMap((r) => placeAt(r) ?? []), by);
}

// ---------- Showing someone your map ----------

/** 'share map [with <player>]': they get the places you've been or seen round here. 'at <room>' shows just the one. */
export function shareMap(s: AreaState, me: Entity, args: string): Out {
  const out = new Out();
  const others = s.onlinePlayers().filter((p) => p.id !== me.id && isAwake(p, s.now));
  const at = /^at\s+(\S+)$/i.exec(args.trim())?.[1];
  const who = at ? "" : args.trim().toLowerCase().replace(/^(with|to)\s+/, "").replace(/^(everyone|everybody|all)$/, "");
  const to = who ? others.filter((p) => plainName(p.name) === plainName(who)) : others;
  if (!to.length) return out.to(me.id, who ? "They aren't here." : "There's nobody here to show it to.");
  const region = placeAt(s.area.id)?.region;
  const known = at
    ? [placeAt(at)].filter((x): x is NamedPlace => !!x && knowsOf(me, x))
    : [...new Set([...list(me, "visited"), ...list(me, "spotted")].flatMap((r) => placeAt(r) ?? []))].filter((x) => x.region === region && !x.minor).slice(-HEARSAY.shared);
  if (!known.length) return out.to(me.id, "There's nothing on your map to show.");
  const what = at ? mk("item", known[0]!.name) : "your map";
  const names = to.map((p) => mk("player", p.name)).join(", ");
  out.to(me.id, `You show ${names} ${at ? `where ${what} is` : what}.`);
  for (const p of to) {
    out.to(p.id, `${mk("player", me.name)} shows you ${at ? `where ${what} is` : "their map"}.`);
    out.merge(learnPlaces(s, p, known, me.name));
  }
  return out;
}

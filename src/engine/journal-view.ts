/**
 * What a player has on, and what they've seen and done, for the client's Journal panel and the
 * 'journal' command. Everything here is worked out from what's already kept: quests and party jobs
 * (quests.ts), promises and debts to people (deals.ts), deeds (reputation.ts), the notes in
 * journal.ts, and world plots, whose state the World object holds (storyView).
 */
import { headingOf, lookupArea, passedRooms } from "./bookmarks";
import { HOUR } from "./config";
import { countSupplies } from "./supplies";
import { dayCycle } from "./daylight";
import { hoursText, openPromises, qtyName } from "./deals";
import { openScores } from "./scores";
import { heardOf, placeAt } from "./hearsay";
import { notesOf, type Note, type NoteKind } from "./journal";
import { t as mk } from "./markup";
import { questHeld } from "./missions";
import { runTimes } from "./runs";
import { balance, helpersOn, inSight, isOnce, objectivesMet, questLog, type PlotDef, type PlotState } from "./quests";
import { deedsOf, type Deed } from "./reputation";
import { capitalize, type AreaState } from "./state";
import type { Entity } from "./types";
import { retell } from "./word";

export interface JobView {
  id: string;
  kind: "job" | "promise" | "debt";
  title: string;
  /** What they said when they asked, or what to do next. */
  about?: string;
  goals: { label: string; have: number; need: number }[];
  /** Everything's done: go back and say so. */
  ready?: true;
  /** Who to go back to, and where. */
  back?: string;
  /** Party members here who are on it too. */
  with?: string[];
  due?: string;
  late?: true;
  starred?: true;
  /** Server-authorized command for deliberately closing this mission. */
  abandon?: string;
  /** Somewhere they know that's the next place to go. */
  go?: { room: string; name: string; heading?: true };
}

export interface JobsView {
  jobs: JobView[];
  /** Changes whenever the journal would read differently. */
  pages: string;
}

/** Can this player find their way to a room: have they been, seen it, heard of it or gone past it? */
function knows(p: Entity, room: string): boolean {
  const list = (key: string) => (p.attrs?.[key] as string[] | undefined) ?? [];
  const rooms = placeAt(room)?.rooms ?? [room];
  return rooms.some((r) => list("visited").includes(r) || list("spotted").includes(r) || heardOf(p)[r] !== undefined) || passedRooms(p).some((r) => rooms.includes(r));
}

/** "Talk to Mara at the Pump House Yard ('talk mara')." without the command. */
const plainly = (line: string) => line.replace(/\s*\('[^']*'\)/g, "");

export function jobsView(s: AreaState, p: Entity, now: number): JobsView {
  const jobs: JobView[] = [];
  const goTo = (rooms: (string | undefined)[]): JobView["go"] => {
    const room = rooms.find((r) => r && r !== s.area.id && lookupArea(r) && knows(p, r));
    return room ? { room, name: lookupArea(room)!.name, ...(headingOf(p)?.area === room ? { heading: true as const } : {}) } : undefined;
  };
  for (const [id, prog] of Object.entries(questLog(p))) {
    const def = s.quests[id];
    if (!def || prog.done) continue;
    const held = questHeld(s, p, def);
    const goals = def.objectives.map((o, i) => {
      const need = isOnce(o) ? 1 : o.count;
      return { label: o.label, have: Math.min(need, o.type === "collect" ? held(o.template) : prog.counts[i] ?? 0), need };
    });
    const ready = objectivesMet(def, prog, held);
    const mates = s.groupmatesHere(p).filter((m) => { const q = questLog(m)[id]; return q && !q.done; }).map((m) => m.name);
    const seen = inSight(def, (i) => goals[i]!.have >= goals[i]!.need);
    const go = goTo(def.trade ? [def.trade.at] : def.run ? [ready ? def.run.at : prog.from] : ready ? [prog.from] : seen.map((i) => { const o = def.objectives[i]!; return goals[i]!.have >= 1 ? undefined : o.type === "visit" ? o.area : o.type === "learn" ? o.at : o.type === "escort" ? o.to : undefined; }));
    jobs.push({
      id, kind: "job", title: def.title, about: def.trade ? `${def.offer}\nPaid $${def.trade.buy}; sale price $${def.trade.sell}; potential profit $${def.trade.sell - def.trade.buy}. You can abandon and keep your goods, without a refund.` : def.offer, goals: seen.map((i) => goals[i]!), abandon: `abandon ${id}`,
      ...(def.returnTo ? { back: plainly(def.returnTo) } : {}),
      // Carrying something isn't finished until it's there.
      ...(ready && (!def.run || def.run.at === s.area.id) && (!def.trade || def.trade.at === s.area.id) ? { ready: true as const } : {}), ...runTimes(prog, now), ...(!def.trade && mates.length ? { with: mates } : {}), ...(go ? { go } : {}),
    });
  }
  for (const n of openPromises(p, now)) {
    const have = Math.min(n.left, countSupplies(s.held(p.id), n.template));
    const late = n.due !== undefined && now > n.due, go = goTo([n.area]);
    jobs.push({
      id: n.id, kind: n.kind === "debt" ? "debt" : "promise",
      title: `${capitalize(qtyName(n.template, n.left))} for ${n.name}`,
      goals: [{ label: `${n.kind === "debt" ? "Pay back" : "Bring"} ${qtyName(n.template, n.left)}`, have, need: n.left }],
      back: `${capitalize(n.name)} is at ${n.place.replace(/^The\b/, "the")}.`,
      ...(have >= n.left ? { ready: true as const } : {}),
      ...(late ? { late: true as const } : n.due !== undefined ? { due: hoursText(n.due - now) } : {}), ...(go ? { go } : {}),
    });
  }
  for (const x of openScores(p, now)) {
    const go = goTo([x.ready ? x.from : x.area]);
    jobs.push({ id: x.id, kind: "job", title: x.title, about: x.about, goals: [], back: x.back, ...(x.ready ? { ready: true as const } : {}), ...(go ? { go } : {}) });
  }
  const focused = new Set((p.attrs?.focusedJobs as string[] | undefined) ?? []);
  for (const job of jobs) if (focused.has(job.id)) job.starred = true;
  // Stars take precedence over readiness; ties retain the original order.
  jobs.sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || Number(!!b.ready) - Number(!!a.ready));
  const deeds = deedsOf(p), notes = notesOf(p);
  return { jobs, pages: [notes.length, notes.at(-1)?.at ?? 0, deeds.length, deeds.reduce((n, d) => n + (d.count ?? 1), 0), Math.max(0, ...deeds.map((d) => d.at))].join(".") };
}

// ---------- World plots ----------

export interface StoryView {
  id: string;
  title: string;
  text: string;
  /** How a shared effort is going, 0 to 1. */
  share?: number;
  /** This player has done something about it. */
  helped?: true;
  /** Two sides after the same thing: how far it's gone each way (-1 the first has it, 1 the second), and who's working for whom. */
  contest?: { at: number; sides: { name: string; who: string[]; yours?: true }[] };
}

/** One world plot as a player sees it: how things stand, and whether they've had a hand in it. */
export function storyView(def: PlotDef, st: PlotState, names: string[]): StoryView | undefined {
  const stage = def.stages[st.stage];
  if (!stage?.text) return undefined;
  const mine = (track: string) => names.some((n) => (st.helpers?.[track]?.[n] ?? 0) > 0 || !!st.stood?.[track]?.includes(n));
  if (def.contest) {
    const sides = def.contest.map(({ track, name }) => ({ name: capitalize(name), who: helpersOn(st, track).slice(0, 5), ...(mine(track) ? { yours: true as const } : {}) }));
    return { id: def.id, title: def.title, text: stage.text, contest: { at: Math.round(balance(def, st) * 100) / 100, sides }, ...(sides.some((x) => x.yours) ? { helped: true as const } : {}) };
  }
  if (stage.quiet && !mine("power")) return undefined;
  const track = stage.measure?.track;
  const shares = stage.next.flatMap(({ when }, i) =>
    when.type === "aid" && when.track === track ? [(st.aid?.[when.track] ?? 0) / when.need]
      : when.type === "power" && "atLeast" in when && mine("power") ? [(st.power?.n ?? 0) / when.atLeast]
      : when.type === "count" && !track ? [(st.counts[i] ?? 0) / when.count] : []);
  const share = shares.length ? Math.min(1, Math.max(...shares)) : undefined;
  const line = stage.measure && share !== undefined ? ` ${stage.measure.lines[Math.floor(Math.min(0.999, share) * stage.measure.lines.length)]}` : "";
  return {
    id: def.id, title: def.title, text: stage.text + line, ...(share === undefined ? {} : { share: Math.round(share * 100) / 100 }),
    ...(Object.values(st.helpers ?? {}).some((h) => names.some((n) => (h[n] ?? 0) > 0)) ? { helped: true as const } : {}),
  };
}

// ---------- The journal ----------

export interface JournalEntry {
  kind: NoteKind;
  text: string;
  more?: string;
  /** Where it happened, for people and deeds. */
  where?: string;
  /** "morning", "night"... */
  part?: string;
  /** Places: the room to look for on the map. */
  room?: string;
}

export interface JournalView {
  /** Newest first. The last, without a day, is from before they kept a journal. */
  days: { day?: string; entries: JournalEntry[] }[];
}

const dayOf = (at: number) => Math.floor(at / (24 * HOUR));

function deedEntry(d: Pick<Deed, "text" | "count" | "unseen" | "area" | "at">): JournalEntry {
  return { kind: "deed", text: capitalize(retell(d as Deed, true)), ...(d.unseen ? { more: "Nobody saw." } : {}) };
}

function entryOf(n: Note): JournalEntry {
  const base = n.kind === "deed" ? deedEntry({ at: n.at, text: n.text, count: n.count, unseen: n.unseen, area: n.area ?? "" }) : { kind: n.kind, text: n.player ?? n.text };
  return { ...base, ...(n.more ? { more: n.more } : {}) };
}

export function journalView(p: Entity): JournalView {
  const notes = notesOf(p);
  // A deed that a note already tells of isn't told twice.
  const told = new Set(notes.flatMap((n) => (n.deed ? [n.deed] : [])));
  const all = [
    ...notes.map((n, i) => ({ at: n.at, i, area: n.area, entry: entryOf(n) })),
    ...deedsOf(p).filter((d) => !told.has(d.text)).map((d, i) => ({ at: d.at, i: 1000 + i, area: d.area, entry: deedEntry(d) })),
  ].sort((a, b) => b.at - a.at || b.i - a.i);
  const days: JournalView["days"] = [];
  let last: number | undefined;
  for (const { at, area, entry } of all) {
    if (dayOf(at) !== last) days.push({ day: `Day ${dayOf(at) % 1000}`, entries: [] });
    last = dayOf(at);
    const name = area && lookupArea(area)?.name;
    days.at(-1)!.entries.push({
      ...entry, part: dayCycle(at).part,
      ...(entry.kind === "place" && area ? { room: placeAt(area)?.id ?? area } : {}),
      ...(name && !["place", "sight", "news"].includes(entry.kind) && !entry.text.includes(name) ? { where: name } : {}),
    });
  }

  // From before any of this was written down: places and finished jobs, without a date.
  const placed = new Set(notes.flatMap((n) => (n.kind === "place" && n.ref ? [n.ref] : [])));
  const before: JournalEntry[] = [];
  for (const id of (p.attrs?.visited as string[] | undefined) ?? []) {
    const place = placeAt(id), ref = place?.id ?? id, name = place?.name ?? lookupArea(id)?.name;
    if (place?.minor || !name || placed.has(ref)) continue;
    placed.add(ref);
    before.push({ kind: "place", text: name, room: ref });
  }
  return before.length ? { days: [...days, { entries: before.reverse() }] } : { days };
}

/** Jobs finished before the journal noted how they ended. */
export function oldJobs(s: AreaState, p: Entity): JournalEntry[] {
  const noted = new Set(notesOf(p).flatMap((n) => (n.kind === "job" ? [n.text] : [])));
  return Object.entries(questLog(p)).flatMap(([id, prog]) => {
    const def = s.quests[id];
    return def && prog.done && !noted.has(def.title) ? [{ kind: "job" as const, text: def.title }] : [];
  });
}

/** The whole journal as the client shows it. */
export function fullJournal(s: AreaState, p: Entity): JournalView {
  const view = journalView(p), old = oldJobs(s, p);
  if (!old.length) return view;
  const tail = view.days.at(-1);
  if (tail && tail.day === undefined) tail.entries.unshift(...old);
  else view.days.push({ entries: old });
  return view;
}

const SAID: Partial<Record<NoteKind, (e: JournalEntry) => string>> = {
  place: (e) => `Came to ${e.text.replace(/^The\b/, "the")}`,
  person: (e) => `Met ${e.text.replace(/^The\b/, "the")}`,
  job: (e) => `Job: ${e.text}`,
};

/** The last few pages in words, for the 'journal' command. */
export function journalText(s: AreaState, p: Entity, lines = 15): string {
  const out: string[] = [];
  let left = lines;
  for (const { day, entries } of fullJournal(s, p).days) {
    if (left <= 0) break;
    out.push(mk("head", day ?? "Before that"));
    for (const e of entries.slice(0, left)) out.push(`  ${(SAID[e.kind] ?? ((x) => x.text))(e)}${e.where ? ` (${e.where})` : ""}`);
    left -= entries.length;
  }
  return out.length ? out.join("\n") : "The first page is still blank.";
}

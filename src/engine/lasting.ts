/**
 * What the game master's decisions leave behind, beyond the moment:
 * - notes on people and things (a disguise, a marked door), which it sees again later and which
 *   others can notice when they look;
 * - changes to a place (a painted wall, a filled-in trench), kept as ordinary traces;
 * - ways blocked with whatever was to hand, which are ordinary (weak) barricades;
 * - efforts: work too big for one go (digging out a cellar), that anyone here can add to.
 * Everything here is capped by config and wears off or can be undone in play.
 */
import { HOUR, MINUTE } from "./config";
import { placeStructure, structureProblem } from "./building";
import { sceneKey } from "./interact";
import { t } from "./markup";
import { leaveTrace } from "./traces";
import { AreaState, Out, isAlive, isAwake, matchTier } from "./state";
import type { Direction, Entity } from "./types";
import type { GmSimpleEffect } from "./gm";

const DAY = 24 * HOUR;

// ---------- Notes on people and things ----------

/** gm_ attributes the engine itself uses: the game master can't write these. */
const RESERVED = new Set(["gm_", "gm_spawned", "gm_note", "gm_tunable", "gm_seen"]);
const MAX_NOTES = 6;

export function noteKey(raw: string): string | undefined {
  const key = `gm_${raw.toLowerCase().replace(/[^a-z0-9_]/g, "").replace(/^gm_/, "").slice(0, 30)}`;
  return RESERVED.has(key) ? undefined : key;
}

const noteKeys = (e: Entity) => Object.keys(e.attrs ?? {}).filter((k) => k.startsWith("gm_") && !RESERVED.has(k));

/** Set (or, with an empty or false value, clear) a note. `seen` is what anyone notices when they look. */
export function setNote(s: AreaState, e: Entity, key: string, value: string | number | boolean, seen = ""): void {
  const a = (e.attrs ??= {});
  const looks = { ...(a.gm_seen as Record<string, string> | undefined) };
  delete a[key];
  delete looks[key];
  if (value !== "" && value !== false) {
    a[key] = value;
    if (seen) looks[key] = seen;
    // The oldest go first.
    for (const old of noteKeys(e).slice(0, -MAX_NOTES)) { delete a[old]; delete looks[old]; }
  }
  if (Object.keys(looks).length) a.gm_seen = looks;
  else delete a.gm_seen;
  s.touch(e);
}

/** For the game master: everything noted about someone or something. */
export function notesOf(e: Entity): Record<string, unknown> | undefined {
  const out: Record<string, unknown> = {};
  for (const k of noteKeys(e)) out[k.slice(3)] = e.attrs![k];
  if (e.attrs?.gm_note) out.arrived = e.attrs.gm_note;
  return Object.keys(out).length ? out : undefined;
}

/** For anyone looking. */
export function seenNotes(e: Entity): string[] {
  return Object.values((e.attrs?.gm_seen as Record<string, string> | undefined) ?? {});
}

// ---------- Changes to the place ----------

const PLACE = "gm";

const slug = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30);

/** Change how a place looks for everyone. The same key again replaces it; an empty text undoes it. */
export function changePlace(s: AreaState, fx: { key: string; text: string; scenery?: string; days?: number }, now: number, by?: string): string | undefined {
  const key = slug(fx.key);
  if (!key) return "a change needs a key";
  const what = `${PLACE}_${key}`;
  const mine = Object.keys(s.traces).filter((k) => k.split(":")[1]?.startsWith(`${PLACE}_`));
  const before = mine.filter((k) => k.endsWith(`:${what}`));
  if (!fx.text) {
    if (!before.length) return "nothing like that to undo";
    for (const k of before) delete s.traces[k];
    return undefined;
  }
  let scenery = PLACE;
  if (fx.scenery) {
    const best = (s.area.scenery ?? []).map((sc) => ({ sc, tier: matchTier(sc, fx.scenery!) })).sort((a, b) => b.tier - a.tier)[0];
    if (best?.tier) scenery = sceneKey(best.sc);
  }
  for (const k of before) delete s.traces[k];
  const live = mine.filter((k) => !before.includes(k) && s.traces[k]!.until > now).sort((a, b) => s.traces[a]!.at - s.traces[b]!.at);
  while (live.length >= s.config.gm.maxPlaceChanges) delete s.traces[live.shift()!];
  const days = Math.max(0.1, Math.min(s.config.gm.maxChangeDays, fx.days || 7));
  const attached = scenery !== PLACE;
  leaveTrace(s, scenery, what, { at: now, until: now + days * DAY, by, note: fx.text, ...(attached ? { look: fx.text } : {}) });
  return undefined;
}

// ---------- Blocking a way ----------

/** Heap something across a way out: a barricade at half strength, with nothing worth salvaging. */
export function blockWay(s: AreaState, me: Entity, dir: Direction, what: string, now: number, out: Out): string | undefined {
  if (!dir) return "block which way?";
  const why = structureProblem(s, "barricade", dir, me);
  if (why) return why;
  const made = placeStructure(s, me, "barricade", dir, now, out, s.config.gm.blockHp);
  made.attrs!.improvised = true;
  if (what) made.name = `${what} blocking the way ${dir}`;
  s.touch(made);
  return undefined;
}

// ---------- Efforts ----------

export interface Effort {
  name: string;
  /** How much work it takes, and how much is done. */
  total: number;
  done: number;
  at: number;
  /** Who has put work in, and when they last did (game time). */
  by: Record<string, number>;
  /** What happens when it's finished. Fixed when the work starts. */
  effects: GmSimpleEffect[];
}

const EFFORT_DAYS = 21;

export function openEfforts(s: AreaState, now: number): [string, Effort][] {
  for (const [k, e] of Object.entries(s.efforts)) if (now - e.at > EFFORT_DAYS * DAY) delete s.efforts[k];
  return Object.entries(s.efforts);
}

/** For the game master. */
export function effortsFor(s: AreaState, me: Entity, now: number): Record<string, unknown>[] | undefined {
  const list = openEfforts(s, now).map(([, e]) => ({
    name: e.name, done: e.done, total: e.total, helped: Object.keys(e.by),
    actor_must_rest: now - (e.by[me.name] ?? -Infinity) < s.config.gm.effortRestMinutes * MINUTE || undefined,
  }));
  return list.length ? list : undefined;
}

/**
 * Put work into an effort, starting it if it's new. Returns why not, or the effects to apply when
 * this finishes it. Groupmates here lend a hand.
 */
export function work(s: AreaState, me: Entity, fx: { name: string; total: number; progress: number; look?: string; effects: GmSimpleEffect[] }, now: number, out: Out): { why?: string; finished?: GmSimpleEffect[] } {
  const cfg = s.config.gm;
  const key = slug(fx.name);
  if (!key) return { why: "an effort needs a name" };
  openEfforts(s, now);
  let e = s.efforts[key];
  if (!e && Object.keys(s.efforts).length >= cfg.maxEfforts) return { why: "too much half-finished here already" };
  if (e && now - (e.by[me.name] ?? -Infinity) < cfg.effortRestMinutes * MINUTE) {
    out.to(me.id, "Your arms need a while before you go at it again.");
    return { why: "worked on it too recently" };
  }
  if ((me.needs?.energy ?? 100) < cfg.effortEnergy) {
    out.to(me.id, "You're too worn out to get anywhere with it.");
    return { why: "too tired" };
  }
  if (!e) {
    // They've already read that they got somewhere, so work with no result given still leaves one.
    const effects = fx.effects.length ? fx.effects : [{ type: "change_place" as const, key: `done ${key}`, text: `Someone has seen a job through here: ${fx.name}.`, days: EFFORT_DAYS }];
    e = s.efforts[key] = { name: fx.name, total: Math.max(2, Math.min(cfg.maxEffort, Math.round(fx.total) || 4)), done: 0, at: now, by: {}, effects };
  }
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - cfg.effortEnergy);
  s.touch(me);
  const step = Math.max(0, Math.min(2, Math.round(fx.progress) || 0));
  e.done = Math.min(e.total, e.done + step + (step && s.groupmatesHere(me).length ? 1 : 0));
  e.at = now;
  e.by[me.name] = now;
  if (e.done >= e.total) {
    delete s.efforts[key];
    changePlace(s, { key: `effort ${key}`, text: "" }, now);
    out.event({ type: "gm", at: now, actor: me.id, text: `${Object.keys(e.by).join(", ")} finished: ${e.name}` });
    return { finished: e.effects };
  }
  if (fx.look) changePlace(s, { key: `effort ${key}`, text: fx.look, days: EFFORT_DAYS }, now, me.name);
  out.to(me.id, t("sys", `(${e.name}: ${e.done} of ${e.total})`));
  return {};
}

// ---------- Consequences that only happen if things still stand ----------

export type GuardState = "bound" | "alive" | "free" | "unconscious" | "here";
export const GUARDS: GuardState[] = ["bound", "alive", "free", "unconscious", "here"];
export interface Guard { target: string; state: GuardState }

export function guardHolds(s: AreaState, g: Guard | undefined, now: number): boolean {
  if (!g) return true;
  const e = s.get(g.target);
  if (!e || s.rootArea(e) !== s.area.id) return false;
  if (g.state === "here") return true;
  if (!isAlive(e)) return false;
  switch (g.state) {
    case "alive": return true;
    case "bound": return !!e.conditions?.bound;
    case "unconscious": return !isAwake(e, now);
    case "free": return !e.conditions?.bound && isAwake(e, now);
  }
}

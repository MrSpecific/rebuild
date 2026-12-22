// The Game Master contract. Anything the rules engine doesn't understand goes
// here. A GameMaster (offline stub, or the LLM in src/worker/gm-claude.ts)
// proposes structured effects; this file validates them against the rules and
// applies the valid ones as ordinary events. The LLM never writes state directly.

import { traceNotes } from "./traces";
import type { AreaState } from "./state";
import { Out, capitalize, isAlive } from "./state";
import type { Ability, Entity, GameEvent, GoalKind, Skill } from "./types";
import { GOALS, describeMind, feel, setGoal } from "./minds";
import { knockOut } from "./combat";
import { TEMPLATES } from "./content";
import { CHARACTERS } from "./characters";
import { characterFor, logTalk, type DialogState } from "./dialog";
import { voiceOf } from "./voices";
import { dealsForGm, makeDeal } from "./deals";
import { tuneItem } from "./freecraft";
import { HOUR, MINUTE } from "./config";
import { mod } from "./rng";
import { practice, skillBonus } from "./progression";
import { t } from "./markup";

export const ABILITIES: Ability[] = ["str", "agi", "end", "wits"];
export const SKILLS: Skill[] = ["melee", "marksmanship", "athletics", "survival", "crafting", "cooking", "medicine", "stealth", "perception", "hearing"];

/** Effects that can stand alone or sit inside a roll's outcome. */
export type GmSimpleEffect =
  | { type: "narrate"; to: "actor" | "room"; text: string }
  | { type: "set_condition"; target: string; condition: "bound" | "unconscious"; value: boolean; minutes?: number }
  | { type: "damage"; target: string; amount: number; why?: string }
  | { type: "move_item"; item: string; to: string }
  | { type: "create_item"; template: string; to: string }
  | { type: "destroy_item"; item: string }
  /** Free-form memory on an NPC, item or the actor. Keys always get a "gm_" prefix so they never touch engine state. */
  | { type: "set_attr"; target: string; key: string; value: string | number | boolean }
  | { type: "advance_plot"; plot: string; to: string }
  /** Steer an NPC: give it a goal for a while (it acts on it through the normal engine). */
  | { type: "npc_goal"; npc: string; goal: GoalKind; hours?: number; target?: string; note?: string }
  /** Shift an NPC's mood, with a reason it remembers. Clamped to ±30 per effect. */
  | { type: "npc_mood"; npc: string; delta: number; why: string }
  /** A promise or debt the actor agreed to with an NPC, or a favour the NPC now owes the actor. The engine tracks and follows up. */
  | { type: "deal"; npc: string; kind: "promise" | "debt" | "favour"; text: string; item?: string; qty?: number; hours?: number }
  /** Name, describe and nudge the stats of something the actor just crafted (freecraft.ts checks it). */
  | { type: "tune_item"; item: string; name: string; desc: string; steps?: Partial<Record<"damage" | "accuracy" | "soak" | "warmth" | "capacity" | "weight", number>> }
  /** Bring someone in: only allowed templates, a few at a time. Hostile ones go for the actor. */
  | { type: "spawn_npc"; template: string; hostile?: boolean; note?: string }
  /** Add a place (beside this room) or a room (inside this place) to the world, for everyone. */
  | { type: "build"; op: "place" | "room"; dir: string; kind?: string; name: string; desc: string };

/** Effects that happen later (game hours), like a raider's friends coming looking. */
export interface GmSchedule {
  type: "schedule";
  hours: number;
  note: string;
  effects: GmSimpleEffect[];
}

/** A consequence waiting to happen in this area. */
export interface GmPending {
  at: number;
  /** The player whose action caused it (they're the "actor" when it lands, if they're here). */
  by: string;
  note: string;
  effects: GmSimpleEffect[];
}

/** The GM sets the odds; the engine rolls the dice and applies one branch. */
export interface GmRoll {
  type: "roll";
  ability: Ability;
  skill?: Skill;
  /** Difficulty: 5 easy, 10 fair, 15 hard, 20 very hard. Clamped to 5-25. */
  dc: number;
  success: GmSimpleEffect[];
  failure: GmSimpleEffect[];
}

export type GmEffect = GmSimpleEffect | GmRoll | GmSchedule;

export interface GmRequest {
  actor: Entity;
  text: string;
  /** Compact context: the area, who and what is here, recent events. */
  context: {
    area: { id: string; name: string; desc: string; tags: string[]; ways?: string[]; /** What people have done to the place lately. */ changes?: string[] };
    actor: { id: string; name: string; hp: string; stats: Record<string, number>; needs?: Record<string, number>; conditions: string; carried: { id: string; name: string; qty?: number }[]; known_for?: string[]; conversation?: string[] };
    entities: { id: string; name: string; kind: string; state: string; holds?: string[]; mind?: Record<string, unknown> }[];
    recent: GameEvent[];
    weather?: string;
    time?: string;
  };
}

export interface GmUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export interface GmResponse {
  effects: GmEffect[];
  /** Set when a model was called, so the host can charge the budget. */
  usage?: GmUsage;
  /** Why the GM fell back to a canned answer (no key, over budget, error). */
  fallback?: string;
}

export interface GameMaster {
  decide(req: GmRequest): Promise<GmResponse>;
}

const CANNED = [
  "You give it a try, but nothing much comes of it.",
  "You consider it for a moment, then think better of it.",
  "Nothing happens that you can see.",
];

/** Offline fallback: says nothing happens, and points at help. */
export class NullGameMaster implements GameMaster {
  constructor(private why?: string) {}
  async decide(req: GmRequest): Promise<GmResponse> {
    const line = CANNED[req.text.length % CANNED.length]!;
    return {
      effects: [{ type: "narrate", to: "actor", text: `${line}` }],
      fallback: this.why,
    };
  }
}

/** Short state words for the context bundle. */
function stateWords(e: Entity, now: number): string {
  const w: string[] = [];
  if (e.conditions?.dead || (e.kind !== "item" && e.stats && e.stats.hp <= 0 && !e.conditions?.unconsciousUntil)) w.push("dead");
  if (e.conditions?.bound) w.push("bound");
  if ((e.conditions?.unconsciousUntil ?? 0) > now) w.push("unconscious");
  if (e.conditions?.resting) w.push(e.conditions.resting === "sleep" ? "asleep" : "resting");
  if (e.attrs?.target) w.push("hostile");
  if (e.stats && e.kind !== "item") w.push(`hp ${Math.round(e.stats.hp)}/${e.stats.maxHp}`);
  if (e.fixed) w.push("fixed");
  return w.join(",") || "ok";
}

const MAX_ENTITIES = 40;

/** Their history and how they speak: written by hand for some, generated for the rest. */
function whoTheyAre(e: Entity, actor: Entity): { backstory: unknown; voice?: string } {
  const c = characterFor(CHARACTERS, e);
  if (!c) return { backstory: e.attrs?.backstory, voice: ["raider", "survivor", "trader", "guard"].includes(e.npc?.role ?? "") ? voiceOf(e).note : undefined };
  // Secrets stay out until this player has earned them.
  const trust = ((actor.attrs?.trust as Record<string, number> | undefined) ?? {})[c.id] ?? 0;
  return { backstory: { ...c.backstory, secrets: c.backstory.secrets?.filter((x) => trust >= x.trust).map((x) => x.text) }, voice: c.voice };
}

export function gmContext(state: AreaState, actor: Entity, text: string, recent: GameEvent[], now = actor.updatedAt): GmRequest {
  const carried = state.contents(actor.id).slice(0, 30).map((e) => ({ id: e.id, name: e.name, qty: e.item?.qty }));
  const others = state.here().filter((e) => e.id !== actor.id && (e.kind !== "player" || e.player?.online)).slice(0, MAX_ENTITIES);
  const stats = actor.stats ?? { str: 10, agi: 10, end: 10, wits: 10, hp: 0, maxHp: 0 };
  const changes = traceNotes(state, now).slice(0, 8);
  return {
    actor,
    text,
    context: {
      area: { id: state.area.id, name: state.area.name, desc: state.area.desc, tags: state.area.tags ?? [], ways: state.area.exits.map((x) => x.dir), changes: changes.length ? changes : undefined },
      actor: {
        id: actor.id,
        name: actor.name,
        hp: `${Math.round(stats.hp)}/${stats.maxHp}`,
        stats: { str: stats.str, agi: stats.agi, end: stats.end, wits: stats.wits },
        needs: actor.needs ? { hunger: Math.round(actor.needs.hunger), thirst: Math.round(actor.needs.thirst), energy: Math.round(actor.needs.energy ?? 100) } : undefined,
        conditions: stateWords(actor, now),
        carried,
        known_for: actor.player?.deeds?.length ? [...actor.player.deeds].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 4).map((d) => d.text) : undefined,
        conversation: (actor.attrs?.dialog as DialogState | undefined)?.log,
      },
      entities: others.map((e) => {
        const holds = e.kind === "item" ? undefined : state.contents(e.id).slice(0, 8).map((c) => `${c.id}:${c.name}`);
        return {
          id: e.id,
          name: e.name,
          kind: e.kind,
          state: stateWords(e, now),
          holds: holds?.length ? holds : undefined,
          mind: e.kind === "npc" && e.npc ? { ...describeMind(state, e, now), ...whoTheyAre(e, actor), deals_with_actor: dealsForGm(e, actor, now) } : undefined,
        };
      }),
      recent: recent.slice(-20),
      weather: state.weather?.condition,
    },
  };
}

/**
 * Validate and apply an NPC effect from the game master. Returns an error string if refused.
 * The GM can steer NPCs, but only through the same goals and moods the engine uses.
 */
export function applyNpcEffect(state: AreaState, fx: GmEffect, now: number): string | undefined {
  if (fx.type !== "npc_goal" && fx.type !== "npc_mood") return "not an NPC effect";
  const npc = state.get(fx.npc);
  if (!npc || npc.kind !== "npc" || npc.loc.area !== state.area.id) return "no such NPC here";
  if (fx.type === "npc_goal") {
    if (!GOALS.includes(fx.goal)) return `unknown goal ${fx.goal}`;
    const hours = Math.min(24, Math.max(0.1, fx.hours ?? 2));
    setGoal(state, npc, fx.goal, now, { hours, target: fx.target, by: "gm", note: fx.note?.slice(0, 120) });
    return undefined;
  }
  const delta = Math.max(-30, Math.min(30, Math.round(fx.delta)));
  feel(state, npc, delta, String(fx.why ?? "").slice(0, 80) || "the game master", now);
  return undefined;
}

// ---------- Validation and application ----------

export interface GmApplied {
  out: Out;
  applied: string[];
  refused: { type: string; why: string }[];
}

/** The entity that ultimately holds this one (a person, or the ground). */
function holderChain(s: AreaState, e: Entity): Entity[] {
  const chain: Entity[] = [];
  let cur: Entity | undefined = e;
  for (let i = 0; i < 10 && cur?.loc.in; i++) {
    cur = s.get(cur.loc.in);
    if (cur) chain.push(cur);
  }
  return chain;
}

/** Can the GM touch this item for this actor? Never another player's things or a fixed locker's contents. */
function itemProblem(s: AreaState, actor: Entity | undefined, id: string): [Entity | undefined, string | undefined] {
  const item = s.get(id);
  if (!item || item.kind !== "item") return [undefined, "no such item"];
  const chain = holderChain(s, item);
  const root = chain.at(-1) ?? item;
  if (root.loc.area !== s.area.id) return [undefined, "item isn't here"];
  if (item.fixed) return [undefined, "item is fixed in place"];
  for (const h of chain) {
    if (h.kind === "player" && h.id !== actor?.id) return [undefined, "belongs to another player"];
    if (h.fixed && h.kind === "item") return [undefined, "inside a locked fixture"];
    if (h.kind === "npc" && isAlive(h) && !h.conditions?.bound && !((h.conditions?.unconsciousUntil ?? 0) > 0)) {
      return [undefined, "an awake NPC is holding it"];
    }
  }
  return [item, undefined];
}

/** A living person here the GM may affect: any NPC, or the actor (never other players: PvP stays in the rules). */
function personProblem(s: AreaState, actor: Entity | undefined, id: string): [Entity | undefined, string | undefined] {
  const e = s.get(id);
  if (!e || e.loc.area !== s.area.id || e.kind === "item") return [undefined, "nobody like that here"];
  if (e.kind === "player" && e.id !== actor?.id) return [undefined, "can't affect another player"];
  if (!isAlive(e)) return [undefined, "they're dead"];
  return [e, undefined];
}

/** Where an item may go: the actor, the ground here, or an NPC here. */
function destination(s: AreaState, actor: Entity | undefined, to: string): Entity["loc"] | undefined {
  if (actor && (to === "actor" || to === actor.id)) return { in: actor.id };
  if (to === "area" || to === "ground" || to === "here" || to === s.area.id) return { area: s.area.id };
  const e = s.get(to);
  if (e && e.kind === "npc" && e.loc.area === s.area.id) return { in: e.id };
  return undefined;
}

function cleanText(x: unknown, max: number): string {
  return String(x ?? "").replace(/[⟦⟧]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}

function rollEffect(s: AreaState, actor: Entity, fx: GmRoll, now: number, out: Out): { ok: boolean; line: string } {
  const ability = ABILITIES.includes(fx.ability) ? fx.ability : "wits";
  const skill = fx.skill && SKILLS.includes(fx.skill) ? fx.skill : undefined;
  const dc = Math.max(5, Math.min(25, Math.round(Number(fx.dc) || 10)));
  const die = s.rng.die(20);
  const bonus = mod(actor.stats?.[ability] ?? 10) + (skill ? skillBonus(s, actor, skill) : 0);
  const total = die + bonus;
  const ok = die === 20 || (die !== 1 && total >= dc);
  if (skill) practice(s, actor, skill, now, out, ok);
  const sign = bonus >= 0 ? `+${bonus}` : String(bonus);
  const line = `(${skill ?? ability} check: ${die}${sign} = ${total} vs ${dc}: ${ok ? "success" : "failure"})`;
  return { ok, line };
}

/**
 * Check every proposed effect against the rules and the config caps, apply the
 * valid ones, and drop the rest. Returns what happened, as an ordinary Out.
 */
export function applyGmEffects(s: AreaState, actor: Entity | undefined, request: string, effects: GmEffect[], now: number, opts: { quiet?: boolean; by?: string } = {}): GmApplied {
  const cfg = s.config.gm;
  let spawns = 0;
  let builds = 0;
  let schedules = 0;
  const out = new Out();
  const applied: string[] = [];
  const refused: GmApplied["refused"] = [];
  let creates = 0;
  let count = 0;
  let narrated = false;

  const one = (fx: GmSimpleEffect): string | undefined => {
    if (!fx || typeof fx !== "object") return "not an effect";
    switch (fx.type) {
      case "narrate": {
        const text = cleanText(fx.text, 700);
        if (!text) return "empty narration";
        if (fx.to === "room" || !actor) out.room(text);
        else { out.to(actor.id, text); logTalk(actor, text); }
        narrated = true;
        return undefined;
      }
      case "set_condition": {
        const [e, why] = personProblem(s, actor, fx.target);
        if (!e) return why;
        const capMin = cfg.maxConditionMinutes;
        if (fx.condition === "bound") {
          if (fx.value) {
            if (e.kind === "player") return "the GM can't tie up players";
            e.conditions = { ...e.conditions, bound: true, boundBy: actor?.name ?? "someone" };
            out.event({ type: "bind", at: now, actor: actor?.id, target: e.id, text: `${e.name} was left bound (gm)` });
          } else if (e.conditions?.bound) {
            delete e.conditions.bound;
            delete e.conditions.boundBy;
            out.event({ type: "free", at: now, actor: actor?.id, target: e.id, text: `${e.name} was freed (gm)` });
          }
          s.touch(e);
          return undefined;
        }
        if (fx.condition === "unconscious") {
          if (fx.value) {
            out.merge(knockOut(s, e, now, actor));
            const minutes = Math.round(Number(fx.minutes) || 0);
            if (minutes > 0 && capMin > 0) {
              e.conditions = { ...e.conditions, unconsciousUntil: now + Math.min(minutes, capMin) * MINUTE };
              s.touch(e);
            }
          } else if (e.conditions?.unconsciousUntil) {
            delete e.conditions.unconsciousUntil;
            if (e.stats && e.stats.hp <= 0) e.stats.hp = 1;
            s.touch(e);
            out.event({ type: "wake", at: now, target: e.id, text: `${e.name} came round (gm)` });
          }
          return undefined;
        }
        return "unknown condition";
      }
      case "damage": {
        const [e, why] = personProblem(s, actor, fx.target);
        if (!e) return why;
        if (!e.stats) return "can't be hurt";
        const amount = Math.max(1, Math.min(cfg.maxDamage, Math.round(Number(fx.amount) || 0)));
        e.stats.hp = Math.round(e.stats.hp - amount);
        s.touch(e);
        out.event({ type: "attack", at: now, actor: actor?.id, target: e.id, text: `${e.name} took ${amount} damage (gm: ${cleanText(fx.why, 60) || "mishap"})`, data: { gm: true, amount } });
        if (e.stats.hp <= 0 && !(e.conditions?.unconsciousUntil)) out.merge(knockOut(s, e, now, actor));
        return undefined;
      }
      case "move_item": {
        const [item, why] = itemProblem(s, actor, fx.item);
        if (!item) return why;
        const to = destination(s, actor, fx.to);
        if (!to) return "nowhere to put it";
        if ("in" in to && to.in === item.id) return "can't put a thing in itself";
        if (item.loc.in) s.unequipIfNeeded(item.loc.in, item.id);
        item.loc = to;
        s.touch(item);
        const dest = to.in ? s.get(to.in)?.name ?? "someone" : "the ground";
        out.event({ type: actor && to.in === actor.id ? "take" : "drop", at: now, actor: actor?.id, target: item.id, text: `${item.name} went to ${dest} (gm)` });
        return undefined;
      }
      case "create_item": {
        if (creates >= cfg.maxCreates) return "too many new items";
        if (!cfg.createTemplates.includes(fx.template) || TEMPLATES[fx.template]?.kind !== "item") return `template ${fx.template} not allowed`;
        const to = destination(s, actor, fx.to);
        if (!to) return "nowhere to put it";
        const holder = to.in ? s.get(to.in) : undefined;
        const made = holder ? s.give(holder, fx.template, now) : s.spawn(fx.template, { area: s.area.id }, now);
        creates++;
        out.event({ type: "spawn", at: now, actor: actor?.id, target: made.id, text: `${made.name} turned up (gm)` });
        return undefined;
      }
      case "destroy_item": {
        const [item, why] = itemProblem(s, actor, fx.item);
        if (!item) return why;
        if (s.contents(item.id).length) return "it has things inside";
        if (item.loc.in) s.unequipIfNeeded(item.loc.in, item.id);
        s.remove(item.id);
        out.event({ type: "despawn", at: now, actor: actor?.id, target: item.id, text: `${item.name} was used up or destroyed (gm)` });
        return undefined;
      }
      case "set_attr": {
        const e = s.get(fx.target);
        if (!e) return "no such thing";
        if (e.kind === "player" && e.id !== actor?.id) return "can't mark another player";
        if (e.kind === "item") {
          const [, why] = itemProblem(s, actor, e.id);
          if (why && !(e.loc.area === s.area.id && e.fixed)) return why;
        } else if (e.loc.area !== s.area.id) return "not here";
        const key = `gm_${String(fx.key).toLowerCase().replace(/[^a-z0-9_]/g, "").replace(/^gm_/, "").slice(0, 30)}`;
        if (key === "gm_") return "bad key";
        const v = fx.value;
        const value = typeof v === "string" ? cleanText(v, 120) : typeof v === "number" ? (Number.isFinite(v) ? v : 0) : !!v;
        (e.attrs ??= {})[key] = value;
        s.touch(e);
        return undefined;
      }
      case "npc_goal":
      case "npc_mood":
        return applyNpcEffect(s, fx, now);
      case "advance_plot":
        return "plots move only through their own triggers";
      case "tune_item":
        if (!actor) return "tuning needs the actor";
        return tuneItem(s, actor, fx);
      case "deal": {
        if (!actor) return "a deal needs the actor";
        const npc = s.get(fx.npc);
        if (!npc?.npc || npc.loc.area !== s.area.id) return "no such person here";
        const made = makeDeal(s, npc, actor, { kind: fx.kind, text: cleanText(fx.text ?? "", 100), template: fx.item, qty: fx.qty, hours: fx.hours }, now);
        if (typeof made === "string") return made;
        out.event({ type: "deal", at: now, actor: actor.id, target: npc.id, text: `${actor.name} and ${npc.name}: ${made.kind}, ${made.text}` });
        return undefined;
      }
      case "spawn_npc": {
        if (spawns >= cfg.maxSpawns) return "too many arrivals";
        if (!cfg.spawnTemplates.includes(fx.template) || TEMPLATES[fx.template]?.kind !== "npc") return `template ${fx.template} not allowed`;
        const already = s.here().filter((e) => e.kind === "npc" && e.attrs?.gm_spawned && isAlive(e)).length;
        if (already >= cfg.maxSpawnedHere) return "this place is crowded enough";
        const npc = s.spawn(fx.template, { area: s.area.id }, now);
        (npc.attrs ??= {}).gm_spawned = true;
        if (fx.note) npc.attrs.gm_note = cleanText(fx.note, 120);
        if (fx.hostile && actor && actor.loc.area === s.area.id) npc.attrs.target = actor.id;
        spawns++;
        s.touch(npc);
        out.event({ type: "spawn", at: now, actor: actor?.id, target: npc.id, text: `${npc.name} arrived (gm${fx.note ? `: ${cleanText(fx.note, 60)}` : ""})` });
        return undefined;
      }
      case "build": {
        if (builds >= cfg.maxBuilds) return "no more building this answer";
        if (opts.quiet) return "no building in world moments";
        if (fx.op !== "place" && fx.op !== "room") return "build a place or a room";
        if (s.area.exits.some((x) => x.dir === fx.dir)) return `there's already a way ${fx.dir}`;
        const name = cleanText(fx.name, 60), desc = cleanText(fx.desc, 600);
        if (!name || desc.length < 20) return "a build needs a name and a description";
        out.host.push({ type: "build", by: "gm", player: actor?.name ?? "", op: { op: fx.op, from: s.area.id, dir: fx.dir, kind: fx.kind, name, desc } });
        builds++;
        out.event({ type: "gm", at: now, actor: actor?.id, text: `the game master proposed ${fx.op} ${name} to the ${fx.dir}` });
        return undefined;
      }
      default:
        return `unknown effect ${(fx as { type?: string }).type}`;
    }
  };

  const run = (fx: GmSimpleEffect) => {
    if (count >= cfg.maxEffects) {
      refused.push({ type: fx?.type ?? "?", why: "too many effects" });
      return;
    }
    count++;
    let why: string | undefined;
    try {
      why = one(fx);
    } catch (err) {
      why = `error: ${(err as Error).message}`;
    }
    if (why) refused.push({ type: fx?.type ?? "?", why });
    else applied.push(fx.type);
  };

  if (actor && (actor.loc.area !== s.area.id || !s.get(actor.id))) return { out, applied, refused: [{ type: "all", why: "actor left" }] };

  const schedule = (fx: GmSchedule) => {
    if (schedules >= 1) return refused.push({ type: "schedule", why: "one consequence per answer" });
    if (s.gmPending.length >= cfg.maxPending) return refused.push({ type: "schedule", why: "too much already pending here" });
    const list = (Array.isArray(fx.effects) ? fx.effects : []).filter((e) => e && typeof e === "object" && !["roll", "schedule"].includes((e as GmEffect).type)).slice(0, cfg.maxEffects);
    if (!list.length) return refused.push({ type: "schedule", why: "nothing to schedule" });
    const hours = Math.max(0.25, Math.min(48, Number(fx.hours) || 1));
    s.gmPending.push({ at: now + hours * HOUR, by: opts.by ?? actor?.name ?? "", note: cleanText(fx.note, 120), effects: list });
    schedules++;
    applied.push("schedule");
  };

  for (const fx of Array.isArray(effects) ? effects : []) {
    if (fx && fx.type === "schedule") {
      if (count >= cfg.maxEffects) refused.push({ type: "schedule", why: "too many effects" });
      else { count++; schedule(fx); }
    } else if (fx && fx.type === "roll" && !actor) {
      refused.push({ type: "roll", why: "nobody to roll for" });
    } else if (fx && fx.type === "roll" && actor) {
      if (count >= cfg.maxEffects) {
        refused.push({ type: "roll", why: "too many effects" });
        continue;
      }
      count++;
      const r = rollEffect(s, actor, fx, now, out);
      out.to(actor.id, t("note", r.line));
      applied.push(`roll:${r.ok ? "success" : "failure"}`);
      for (const sub of (r.ok ? fx.success : fx.failure) ?? []) {
        if (sub && (sub as GmEffect).type === "roll") refused.push({ type: "roll", why: "nested roll" });
        else if (sub && (sub as GmEffect).type === "schedule") { count++; schedule(sub as unknown as GmSchedule); }
        else run(sub);
      }
    } else run(fx as GmSimpleEffect);
  }

  if (!narrated && actor && !opts.quiet) {
    out.to(actor.id, applied.length ? "Something changes." : "You try, but nothing comes of it.");
  }
  out.event({
    type: "gm",
    at: now,
    actor: actor?.id,
    text: actor ? `${capitalize(actor.name)} tried: ${cleanText(request, 120)}` : `The world: ${cleanText(request, 120)}`,
    data: { request: cleanText(request, 300), applied, refused },
  });
  return { out, applied, refused };
}

/** Run consequences whose time has come. The player who caused one is its actor if they're here. */
export function runGmPending(s: AreaState, now: number): Out {
  const out = new Out();
  if (!s.gmPending.length) return out;
  const due = s.gmPending.filter((x) => x.at <= now);
  if (!due.length) return out;
  s.gmPending = s.gmPending.filter((x) => x.at > now);
  for (const x of due) {
    const actor = x.by ? s.playerByName(x.by) : undefined;
    const here = actor && actor.loc.area === s.area.id && actor.player?.online ? actor : undefined;
    out.merge(applyGmEffects(s, here, `later: ${x.note}`, x.effects, now, { quiet: true, by: x.by }).out);
  }
  return out;
}

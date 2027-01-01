import { weatherTexture } from "./weather-details";
import { toldThem } from "./talk-back";
import { witnessesOf } from "./witnesses";
import { describePersona } from "./npc-personalities";
import { personalHistoryOpen } from "./personal-dialog";
// The Game Master contract. Anything the rules engine doesn't understand goes
// here. A GameMaster (offline stub, or the LLM in src/worker/gm-claude.ts)
// proposes structured effects; this file validates them against the rules and
// applies the valid ones as ordinary events. The LLM never writes state directly.

import { lightNow } from "./light";
import { nookOf, placeOf } from "./shelter";
import { groundWords } from "./ground";
import { aftermathOnly, markNotes } from "./scenes";
import { traceNotes } from "./traces";
import type { AreaState } from "./state";
import { Out, capitalize, isAlive, isAwake } from "./state";
import type { Ability, Direction, Entity, GameEvent, GoalKind, Skill } from "./types";
import { GOALS, describeMind, feel, profileOf, sendAway, setGoal } from "./minds";
import { knockOut } from "./combat";
import { TEMPLATES } from "./content";
import { CHARACTERS } from "./characters";
import { characterFor, logTalk, type DialogState } from "./dialog";
import { voiceOf } from "./voices";
import { dealsForGm, makeDeal } from "./deals";
import { inventItem, tuneItem } from "./freecraft";
import { changeable, modifyItem } from "./gear-mods";
import { giveName, inFull, introduce } from "./item-names";
import { HOUR, MINUTE } from "./config";
import { mod } from "./rng";
import { practice, skillBonus } from "./progression";
import { t } from "./markup";
import { captiveWords, tieUp, untie } from "./captives";
import { dayCycle } from "./daylight";
import { advance } from "./sim";
import { isAnimal } from "./world-actions";
import { factionBrief } from "./factions";
import { aid, localTracks, storyBrief } from "./story";
import { GUARDS, blockWay, changePlace, effortsFor, guardHolds, noteKey, notesOf, setNote, work, type Guard } from "./lasting";
import { kinBrief } from "./kin";
import { regard } from "./relationships";
import { recordDeed } from "./reputation";
import { retell } from "./word";
import { addStatus } from "./statuses";
import { carryOut, find, gainStanding, hand, makeNoise, npcGive, npcStance, part, passWay, putUp, relieve, tally, vitals, waysFor, worth, writeDown, type GmAct, type RunLine } from "./gm-acts";
import { plainName } from "./character-names";
import { balance, currencyOfTemplate } from "./currencies";
import { gearHolding, isWorn } from "./carry";
import { activityContext } from "./gm-history";
import { contactOf, introduceContact, jobSupply, offerPersonalJob, type OpportunityEffect } from "./gm-opportunities";
import { onJourney } from "./trips";
import { pronounsOf, type Pronouns } from "./pronouns";

export const ABILITIES: Ability[] = ["str", "agi", "end", "wits"];
export const SKILLS: Skill[] = ["melee", "marksmanship", "athletics", "survival", "crafting", "cooking", "medicine", "stealth", "sleight", "lockpicking", "perception", "hearing",
  "archery", "building", "mechanics", "animals", "hacking", "bartering", "persuasion", "coercion", "meditation"];

/** Effects that can stand alone or sit inside a roll's outcome. */
export type GmSimpleEffect =
  | GmAct
  | OpportunityEffect
  /** Discover a real hidden exit after a successful perception/investigation roll. */
  | { type: "reveal_way"; dir: Direction }
  | { type: "narrate"; to: "actor" | "room"; text: string }
  | { type: "set_condition"; target: string; condition: "bound" | "unconscious"; value: boolean; minutes?: number }
  | { type: "damage"; target: string; amount: number; why?: string }
  | { type: "move_item"; item: string; to: string; /** Part of a stack; all of it if left out. */ qty?: number }
  | { type: "create_item"; template: string; to: string }
  | { type: "destroy_item"; item: string; qty?: number }
  /** Free-form memory on an NPC, item or the actor. Keys always get a "gm_" prefix so they never touch engine state. */
  | { type: "set_attr"; target: string; key: string; value: string | number | boolean; /** What anyone notices when they look at it. */ seen?: string }
  /** Change how this place looks, for everyone, for some days. An empty text undoes an earlier change with that key. */
  | { type: "change_place"; key: string; text: string; scenery?: string; days?: number }
  /** Heap something across a way out. It holds like a weak barricade until someone breaks through. */
  | { type: "block_way"; dir: Direction; what: string }
  /** A passing state (dazed, sick, heartened): only the ones in config.gm.statuses. */
  | { type: "status"; target: string; status: string }
  /** Change what an NPC thinks of the actor, for good (mood passes; this doesn't). Clamped to ±20. */
  | { type: "npc_opinion"; npc: string; delta: number; why: string }
  /** An NPC leaves by an ordinary way, taking what they carry and what they remember. */
  | { type: "npc_leave"; npc: string; dir?: string }
  /** Something the actor did that people will talk about. */
  | { type: "aid"; track: string }
  | { type: "deed"; kind: "kindness" | "violence"; text: string; size?: number }
  | { type: "advance_plot"; plot: string; to: string }
  /** Steer an NPC: give it a goal for a while (it acts on it through the normal engine). */
  | { type: "npc_goal"; npc: string; goal: GoalKind; hours?: number; target?: string; note?: string }
  /** Shift an NPC's mood, with a reason it remembers. Clamped to ±30 per effect. */
  | { type: "npc_mood"; npc: string; delta: number; why: string }
  /** A promise or debt the actor agreed to with an NPC, or a favour the NPC now owes the actor. The engine tracks and follows up. */
  | { type: "deal"; npc: string; kind: "promise" | "debt" | "favour"; text: string; item?: string; qty?: number; hours?: number }
  /** Name, describe and nudge the stats of something the actor just crafted (freecraft.ts checks it). */
  | { type: "tune_item"; item: string; name: string; desc: string; steps?: Partial<Record<"damage" | "accuracy" | "soak" | "warmth" | "capacity" | "weight", number>> }
  /** Change something the actor has, using up other things (gear-mods.ts). */
  | { type: "modify_item"; item: string; name?: string; desc?: string; uses?: string[]; steps?: Partial<Record<"damage" | "accuracy" | "soak" | "warmth" | "capacity" | "weight", number>> }
  /** Give one thing a name of its own, changing nothing else about it (item-names.ts). */
  | { type: "name_item"; item: string; name: string }
  /** Make something no recipe covers, out of the things named (freecraft.ts). */
  | { type: "invent_item"; name: string; desc: string; uses: string[]; tags?: string[]; steps?: Partial<Record<"damage" | "accuracy" | "soak" | "warmth" | "capacity" | "weight", number>> }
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
  /** Only happens if this still holds when the time comes. */
  only_if?: Guard;
  /** What someone who wasn't there finds afterwards. */
  aftermath?: string;
}

/** Work that takes more than one go, which others can add to (lasting.ts). */
export interface GmEffort {
  type: "effort";
  name: string;
  total: number;
  /** Steps gained this time: 0 to 2. */
  progress: number;
  /** How the half-done work looks. */
  look?: string;
  /** What happens when it's finished. */
  effects: GmSimpleEffect[];
}

/** A consequence waiting to happen in this area. */
export interface GmPending {
  at: number;
  /** The player whose action caused it (they're the "actor" when it lands, if they're here). */
  by: string;
  note: string;
  effects: GmSimpleEffect[];
  only_if?: Guard;
  aftermath?: string;
}

/** The GM sets the odds; the engine rolls the dice and applies one branch. */
export interface GmRoll {
  type: "roll";
  ability: Ability;
  skill?: Skill;
  /** Difficulty: 5 easy, 10 fair, 15 hard, 20 very hard. Clamped to 5-25. */
  dc: number;
  success: (GmSimpleEffect | GmSchedule | GmEffort)[];
  failure: (GmSimpleEffect | GmSchedule | GmEffort)[];
}

export type GmEffect = GmSimpleEffect | GmRoll | GmSchedule | GmEffort;

/** One thing the actor has on them. */
export interface GmCarried { id: string; name: string; qty?: number; /** The bag it's in, if it isn't loose. */ in?: string; /** In hand or worn. */ use?: string; notes?: Record<string, unknown> }

export interface GmRequest {
  actor: Entity;
  text: string;
  /** Compact context: the area, who and what is here, recent events. */
  context: {
    area: { id: string; name: string; desc: string; tags: string[]; /** Who holds sway here, what drives them, and what they make of the actor. */ factions?: { name: string; wants: string; because: string; player: string }[]; ways?: string[]; /** What people have done to the place lately. */ changes?: string[]; /** Named things here that can be acted on. */ scenery?: string[]; /** Work under way that takes several goes. */ efforts?: Record<string, unknown>[]; /** What is already set to happen. */ coming?: string[]; /** What everyone around here is caught up in. */ going_on?: string[]; /** Shared efforts an act of help can count toward. */ tracks?: string[] };
    actor: { id: string; name: string; hp: string; stats: Record<string, number>; needs?: Record<string, number>; conditions: string; carried: GmCarried[]; /** Names of what didn't fit in `carried`. */ also_carried?: string; notes?: Record<string, unknown>; known_for?: string[]; families?: string[]; conversation?: string[] };
    entities: { id: string; name: string; kind: string; state: string; pronouns?: Pronouns; holds?: string[]; notes?: Record<string, unknown>; mind?: Record<string, unknown> }[];
    recent: GameEvent[];
    /** Older things that mattered here, oldest first. */
    history?: string[];
    weather?: string;
    time?: string;
    actor_is?: string;
    light?: string;
    /** Private factual context, not knowledge automatically shared by every NPC. */
    activity?: ReturnType<typeof activityContext>;
    personal_jobs?: import("./gm-opportunities").PersonalJob[];
    discoverable_ways?: { dir: Direction; dc: number; desc?: string }[];
    job_supplies?: string[];
    actor_pronouns?: Pronouns;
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

/** A real way out named in a telling ("tracks lead north.") is a button, as it is everywhere else. */
function waysOut(s: AreaState, text: string): string {
  const dirs = s.area.exits.filter((x) => !x.hidden).map((x) => x.dir).filter((d) => d !== "in" && d !== "out").sort((a, b) => b.length - a.length);
  if (!dirs.length) return text;
  return text.replace(new RegExp(`\\b(to the|leads?|leading|heads?|headed|goes|going|runs?|off|away)( )(${dirs.join("|")})(?=[.,;:!?]|$| (?:and|where|into|toward|towards|through|past)\\b)`, "gi"),
    (_, lead: string, gap: string, dir: string) => `${lead}${gap}${t("dir", dir)}`);
}

/** World plots as they stand around here, if any. */
function storyContext(s: AreaState, p: Entity, now: number): { going_on?: string[]; tracks?: string[]; factions?: ReturnType<typeof factionBrief> } {
  const going = storyBrief(s), tracks = localTracks(s), factions = factionBrief(s, p, now);
  return { ...(going.length ? { going_on: going } : {}), ...(tracks.length ? { tracks } : {}), ...(factions.length ? { factions } : {}) };
}

/** Inside or out, in a few words, so nobody asleep in a trailer is told about the stars. */
export function placeWords(s: AreaState, who: Entity): string {
  const p = placeOf(s, who);
  return `${p.cover === "inside" ? "inside" : p.cover === "covered" ? "under cover, open at the sides" : "outside"}: ${p.where}`;
}
export function lightWords(s: AreaState, now: number): string {
  const l = lightNow(s, now);
  return l.pitch ? "pitch dark; nobody can see anything" : l.level === "dark" ? "dark; shapes only" : `${l.level === "dim" ? "dim, " : ""}${{ lightning: "a brief flash of lightning", sun: "daylight", moon: "moonlight", fire: "firelight", lamp: "lamplight", carried: "a light someone is carrying" }[l.from!]}`;
}

/** Short state words for the context bundle. */
function stateWords(e: Entity, now: number): string {
  const w: string[] = [];
  if (e.conditions?.dead || (e.kind !== "item" && e.stats && e.stats.hp <= 0 && !e.conditions?.unconsciousUntil)) w.push("dead");
  if (e.conditions?.bound) w.push(captiveWords(e, now));
  if ((e.conditions?.unconsciousUntil ?? 0) > now) w.push("unconscious");
  if (e.conditions?.resting) w.push(`${e.conditions.resting === "sleep" ? "asleep" : e.conditions.resting === "meditate" ? "meditating" : "resting"}${nookOf(e) ? ` ${nookOf(e)!.where}` : ""}`);
  if (e.attrs?.target) w.push("hostile");
  if (e.stats && e.kind !== "item") w.push(`hp ${Math.round(e.stats.hp)}/${e.stats.maxHp}`);
  if (e.fixed) w.push("fixed");
  return w.join(",") || "ok";
}

const ago = (ms: number) => (ms < 48 * HOUR ? `${Math.max(0, Math.round(ms / HOUR))}h ago` : `${Math.round(ms / (24 * HOUR))} days ago`);

const MAX_ENTITIES = 40;

/** Their history and how they speak: written by hand for some, generated for the rest. */
function whoTheyAre(e: Entity, actor: Entity, now: number): { backstory: unknown; voice?: string; personal?: unknown; told_by_actor?: string[]; relationships?: unknown } {
  const relationships = Object.fromEntries(Object.entries(e.npc?.mind?.relationships ?? {}).map(([id, rel]) =>
    [id, id === actor.id ? rel : { ...rel, personalTalk: undefined }]));
  const profile = describePersona(e, actor);
  const personal = profile ? { ...profile, speech: e.npc?.persona?.speech,
    history: personalHistoryOpen(e, actor, now) ? profile.history : undefined } : undefined;
  // What the player has said about themselves, so an answer can take it into account.
  const said = toldThem(e, actor), told_by_actor = said.length ? said : undefined;
  const c = characterFor(CHARACTERS, e);
  if (!c) return { told_by_actor, personal, relationships, backstory: e.attrs?.backstory, voice: ["raider", "survivor", "trader", "guard"].includes(e.npc?.role ?? "") ? voiceOf(e).note : undefined };
  // Secrets stay out until this player has earned them.
  const trust = ((actor.attrs?.trust as Record<string, number> | undefined) ?? {})[c.id] ?? 0;
  return { told_by_actor, personal, relationships, backstory: { ...c.backstory, secrets: c.backstory.secrets?.filter((x) => trust >= x.trust).map((x) => x.text) }, voice: c.voice };
}

const MAX_CARRIED = 60;

/**
 * Everything the actor has on them, in bags or out. With too much to list in full, what they're using
 * and what their words mention come first, and the rest is at least named.
 */
function carriedFor(s: AreaState, actor: Entity, text: string): { carried: GmCarried[]; also_carried?: string } {
  const eq = actor.equipment ?? {};
  const use = (e: Entity) => (e.id === eq.weapon ? "in hand" : e.id === eq.offhand ? "in off hand" : e.id === eq.armor || isWorn(actor, e) ? "worn" : undefined);
  const words = new Set(text.toLowerCase().split(/[^a-z0-9']+/).flatMap((w) => (w.length > 2 ? [w, w.replace(/s$/, "")] : [])));
  const matters = (e: Entity) => Number(!!use(e)) + 2 * Number(e.keywords.some((k) => k.toLowerCase().split(" ").some((w) => words.has(w))));
  const all = s.held(actor.id);
  const listed = all.length > MAX_CARRIED ? [...all].sort((a, b) => matters(b) - matters(a)) : all;
  const rest = new Map<string, number>();
  for (const e of listed.slice(MAX_CARRIED)) rest.set(e.name, (rest.get(e.name) ?? 0) + (e.item?.qty ?? 1));
  return {
    carried: listed.slice(0, MAX_CARRIED).map((e) => ({ id: e.id, name: inFull(e), qty: e.item?.qty, in: gearHolding(s, actor, e)?.name, use: use(e), notes: notesOf(e) })),
    also_carried: rest.size ? [...rest].map(([name, n]) => (n > 1 ? `${name} x${n}` : name)).join(", ") : undefined,
  };
}

export function gmContext(state: AreaState, actor: Entity, text: string, recent: GameEvent[], now = actor.updatedAt, history: GameEvent[] = []): GmRequest {
  const { carried, also_carried } = carriedFor(state, actor, text);
  const others = state.here().filter((e) => e.id !== actor.id && (e.kind !== "player" || e.player?.online)).slice(0, MAX_ENTITIES);
  const stats = actor.stats ?? { str: 10, agi: 10, end: 10, wits: 10, hp: 0, maxHp: 0 };
  const changes = [...traceNotes(state, now), ...markNotes(state, now)].slice(0, 8);
  return {
    actor,
    text,
    context: {
      area: { id: state.area.id, name: state.area.name, desc: state.area.desc, tags: state.area.tags ?? [], ways: waysFor(state, actor, now), changes: changes.length ? changes : undefined,
        scenery: state.area.scenery?.length ? state.area.scenery.slice(0, 15).map((x) => x.name) : undefined,
        efforts: effortsFor(state, actor, now),
        ...storyContext(state, actor, now),
        coming: state.gmPending.length ? state.gmPending.map((x) => `in ${Math.max(0, Math.round((x.at - now) / HOUR))}h: ${x.note}`) : undefined },
      actor: {
        id: actor.id,
        name: actor.name,
        hp: `${Math.round(stats.hp)}/${stats.maxHp}`,
        stats: { str: stats.str, agi: stats.agi, end: stats.end, wits: stats.wits },
        needs: actor.needs ? { hunger: Math.round(actor.needs.hunger), thirst: Math.round(actor.needs.thirst), energy: Math.round(actor.needs.energy ?? 100) } : undefined,
        conditions: stateWords(actor, now),
        carried,
        also_carried,
        notes: notesOf(actor),
        families: kinBrief(actor).length ? kinBrief(actor) : undefined,
        known_for: actor.player?.deeds?.length ? actor.player.deeds.filter(d => !d.unseen).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 4).map((d) => retell(d)) : undefined,
        conversation: (actor.attrs?.dialog as DialogState | undefined)?.log,
      },
      entities: others.map((e) => {
        const holds = e.kind === "item" ? undefined : state.contents(e.id).slice(0, 8).map((c) => `${c.id}:${introduce(c)}`);
        return {
          id: e.id,
          name: e.name,
          kind: e.kind,
          pronouns: e.kind !== "item" ? pronounsOf(e) : undefined,
          state: stateWords(e, now),
          holds: holds?.length ? holds : undefined,
          notes: notesOf(e),
          mind: e.kind === "npc" && e.npc && !isAnimal(e) ? { ...describeMind(state, e, now), ...whoTheyAre(e, actor, now), identity: e.npc.identity, deals_with_actor: dealsForGm(e, actor, now), story_contact: contactOf(e), job_funds_dollars: balance(state, e, "usd") } : undefined,
        };
      }),
      recent: recent.slice(-20),
      history: history.length ? history.map((e) => `${ago(now - e.at)}: ${e.text}`) : undefined,
      weather: [state.weather && (weatherTexture(state.weather) ?? state.weather.condition), state.weather?.stale ? "last available weather report; refresh unavailable" : undefined, ...groundWords(state.ground)].filter(Boolean).join(", ") || undefined,
      time: dayCycle(now).phase,
      actor_is: placeWords(state, actor),
      light: lightWords(state, now),
      activity: activityContext(actor, now),
      actor_pronouns: pronounsOf(actor),
      personal_jobs: actor.player?.personalJobs?.filter(j => j.expires > now && ["offered", "accepted"].includes(j.state)),
      discoverable_ways: state.area.exits.filter(x => x.hidden).map(x => ({ dir: x.dir, dc: x.hidden!.dc, desc: x.desc })),
      job_supplies: ["firewood", "raw_meat", "scrap", "rag", "plank", "wild_greens", ...state.held(actor.id).map(e => e.template ?? "")]
        .filter((id, i, all) => all.indexOf(id) === i && jobSupply(id)).slice(0, 20),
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
  // Friends lending a hand count, as they do for scenery.
  const help = Math.min(2, s.groupmatesHere(actor).length);
  const bonus = mod(actor.stats?.[ability] ?? 10) + (skill ? skillBonus(s, actor, skill) : 0) + help;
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
export function applyGmEffects(s: AreaState, actor: Entity | undefined, request: string, effects: GmEffect[], now: number, opts: { quiet?: boolean; by?: string; /** Nobody was here when it happened: no telling, only what it leaves. */ unseen?: boolean; /** Runs a line as the actor. Without it, effects that need their commands are refused. */ run?: RunLine } = {}): GmApplied {
  const cfg = s.config.gm;
  const personalMoment = opts.quiet && request.startsWith("(personal moment)");
  effects = aftermathOnly(s, request, effects);
  let spawns = 0;
  let builds = 0;
  let schedules = 0;
  let efforts = 0;
  const out = new Out();
  const applied: string[] = [];
  const refused: GmApplied["refused"] = [];
  let creates = 0;
  let count = 0;
  let narrated = false;
  let told = "";
  let deeds = 0;
  let aids = 0;
  const got = tally();
  /** The player whose doing it is, even when they are not here. */
  const author = actor ?? (opts.by ? ({ id: `p:${plainName(opts.by)}`, name: opts.by, kind: "player" } as Entity) : undefined);

  const one = (fx: GmSimpleEffect): string | undefined => {
    if (!fx || typeof fx !== "object") return "not an effect";
    switch (fx.type) {
      case "narrate": {
        if (personalMoment && refused.some(fx => ["introduce_contact", "offer_job"].includes(fx.type))) return "the personal hook did not happen as proposed";
        const text = cleanText(fx.text, 700);
        if (!text) return "empty narration";
        if (opts.unseen) return "nobody was there to see";
        if (request.startsWith("(left bound)")) return "nothing to see yet";
        told ||= text;
        if (fx.to === "room" || !actor) out.room(waysOut(s, text));
        else { out.to(actor.id, waysOut(s, text)); logTalk(actor, text); }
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
            tieUp(s, e, author?.name ?? "someone", now);
            out.event({ type: "bind", at: now, actor: actor?.id, target: e.id, text: `${e.name} was left bound (gm)` });
          } else if (e.conditions?.bound) {
            untie(s, e);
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
        if (currencyOfTemplate(item.template) && !(Number(fx.qty) > 0)) return "say how much money";
        if (Number(fx.qty) > (item.item?.qty ?? 1)) return "there isn't that much of it";
        const from = holderChain(s, item).at(-1)?.id;
        const moved = part(s, item, fx.qty), value = worth(moved);
        hand(s, moved, to);
        const dest = to.in ? s.get(to.in)?.name ?? "someone" : "the ground";
        if (to.in && to.in !== actor?.id && from === actor?.id) got.paid[to.in] = (got.paid[to.in] ?? 0) + value;
        out.event({ type: actor && to.in === actor.id ? "take" : "drop", at: now, actor: actor?.id, target: moved.id, text: `${moved.name} went to ${dest} (gm)` });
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
        if (currencyOfTemplate(item.template) && !(Number(fx.qty) > 0)) return "say how much money";
        if (Number(fx.qty) > (item.item?.qty ?? 1)) return "there isn't that much of it";
        const used = part(s, item, fx.qty);
        got.spent += used.item?.qty ?? 1;
        if (used.loc.in) s.unequipIfNeeded(used.loc.in, used.id);
        s.remove(used.id);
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
        const key = noteKey(String(fx.key ?? ""));
        if (!key) return "bad key";
        const v = fx.value;
        const value = typeof v === "string" ? cleanText(v, 120) : typeof v === "number" ? (Number.isFinite(v) ? v : 0) : !!v;
        setNote(s, e, key, value, cleanText(fx.seen, 120));
        return undefined;
      }
      case "change_place":
        return changePlace(s, { key: String(fx.key ?? ""), text: cleanText(fx.text, 180), scenery: fx.scenery ? cleanText(fx.scenery, 40) : undefined, days: Number(fx.days) || undefined }, now, author?.name);
      case "block_way":
        if (!actor) return "nobody to block it";
        return blockWay(s, actor, fx.dir, cleanText(fx.what, 60), now, out);
      case "status": {
        const [e, why] = personProblem(s, actor, fx.target);
        if (!e) return why;
        if (!cfg.statuses.includes(fx.status)) return `status ${fx.status} not allowed`;
        return addStatus(s, e, fx.status, now, out) ? undefined : "no such status";
      }
      case "npc_opinion": {
        const npc = s.get(fx.npc);
        if (!npc?.npc || npc.loc.area !== s.area.id || !isAlive(npc)) return "no such NPC here";
        if (!author) return "nobody for them to think of";
        const delta = Math.max(-20, Math.min(20, Math.round(Number(fx.delta) || 0)));
        if (!delta) return "no change";
        regard(s, npc, author, cleanText(fx.why, 100) || `something ${author.name} did`, delta, now);
        return undefined;
      }
      case "npc_leave": {
        const npc = s.get(fx.npc);
        if (!npc?.npc || npc.loc.area !== s.area.id || !isAlive(npc)) return "no such NPC here";
        if (npc.npc.owner) return "that one belongs to someone";
        if (!profileOf(npc).roams && npc.npc.role !== "raider" && !npc.attrs?.gm_spawned) return "they have a post to keep";
        if (npc.conditions?.bound || !isAwake(npc, now)) return "they can't walk";
        const o = sendAway(s, npc, now, fx.dir);
        if (!o.transfers.length) return "they have no way out";
        out.merge(o);
        return undefined;
      }
      case "aid": {
        if (!actor?.player) return "nobody to credit";
        if (aids++) return "one act of help per answer";
        if (!localTracks(s).includes(fx.track)) return `nobody here needs help with '${fx.track}'`;
        const last = actor.attrs?.aidAt;
        if (typeof last === "number" && now - last < s.config.gm.aidHours * HOUR) return "helped too recently";
        if (!aid(s, actor, fx.track, 1, out, now, true)) return "nobody needs that help now";
        (actor.attrs ??= {}).aidAt = now;
        s.touch(actor);
        return undefined;
      }
      case "deed": {
        if (!actor?.player) return "nobody to credit";
        if (deeds++) return "one deed per answer";
        const text = cleanText(fx.text, 80).replace(/^(you|they|he|she)\s+/i, "").replace(/[.!]+$/, "");
        if (!text) return "an empty deed";
        const last = actor.attrs?.deedAt;
        if (typeof last === "number" && now - last < 6 * HOUR) return "people are still talking about the last thing";
        const size = Math.max(1, Math.min(6, Math.round(Number(fx.size) || 3)));
        recordDeed(s, actor, fx.kind === "violence" ? "violence" : "kindness", text, fx.kind === "violence" ? -size : size, now, !witnessesOf(s, actor, now).length);
        (actor.attrs ??= {}).deedAt = now;
        return undefined;
      }
      case "npc_goal":
      case "npc_mood":
        return applyNpcEffect(s, fx, now);
      case "do":
        return actor ? carryOut(s, actor, cleanText(fx.command, 100), opts.quiet ? undefined : opts.run, got, out) : "nobody to do it";
      case "pass_way":
        return actor ? passWay(s, actor, fx.dir, now, opts.quiet ? undefined : opts.run, got, out) : "nobody to go";
      case "vitals": {
        const [e, why] = personProblem(s, actor, fx.target === "actor" && actor ? actor.id : fx.target);
        return e ? vitals(s, e, fx, now, out) : why;
      }
      case "relieve": {
        const [e, why] = personProblem(s, actor, fx.target === "actor" && actor ? actor.id : fx.target);
        return e ? relieve(s, e, fx.status, got, out) : why;
      }
      case "npc_give":
        return actor ? npcGive(s, actor, fx, now, got, out) : "nobody to give it to";
      case "npc_stance":
        return npcStance(s, actor, fx, now, got, out);
      case "put_up":
        return actor ? putUp(s, actor, { template: fx.template, name: cleanText(fx.name, 50), desc: cleanText(fx.desc, 240) }, now, got, out) : "nobody to build it";
      case "find":
        return actor ? find(s, actor, cleanText(fx.what, 40), now, got, out) : "nobody to find it";
      case "noise":
        return makeNoise(s, fx.kind, now, out);
      case "standing":
        return actor ? gainStanding(s, actor, fx, now, got, out) : "nobody to think of";
      case "journal":
        return actor ? writeDown(s, actor, cleanText(fx.text, 200), now, got) : "nobody to write it";
      case "reveal_way": {
        if (!actor || opts.quiet) return "needs an actor investigating";
        const exit = s.area.exits.find(x => x.dir === fx.dir && x.hidden);
        if (!exit) return "no hidden way there";
        if (got.won < exit.hidden!.dc) return "needs a successful roll at the exit's difficulty";
        const found = ((actor.attrs ??= {}).foundExits as string[] | undefined) ?? [];
        const key = `${s.area.id}:${exit.dir}`;
        if (found.includes(key)) return "already discovered";
        actor.attrs.foundExits = [...found, key];
        s.touch(actor);
        out.to(actor.id, `You find a hidden way ${t("dir", exit.dir)}${exit.desc ? `: ${exit.desc}` : ""}.`);
        got.spoke = true;
        return undefined;
      }
      case "offer_job": {
        if (!actor) return "a job needs the actor";
        const why = offerPersonalJob(s, actor, fx, now, out);
        if (!why) got.spoke = true;
        return why;
      }
      case "introduce_contact": {
        if (!actor) return "a contact needs the actor";
        if (spawns >= cfg.maxSpawns) return "too many arrivals";
        if (s.here().filter(e => e.npc && e.attrs?.gm_spawned && isAlive(e)).length >= cfg.maxSpawnedHere) return "this place is crowded enough";
        const why = introduceContact(s, actor, fx, now, out);
        if (!why) { spawns++; got.spoke = true; }
        return why;
      }
      case "advance_plot":
        return "plots move only through their own triggers";
      case "tune_item":
        if (!actor) return "tuning needs the actor";
        return tuneItem(s, actor, fx);
      case "name_item": {
        const item = s.get(fx.item), parent = s.get(item?.loc.in), holder = s.get(parent?.loc.in) ?? parent;
        if (item?.kind !== "item" || !changeable(item)) return "that can't have a name of its own";
        if (holder?.player && holder.id !== actor?.id) return "that's another player's to name";
        const was = item.name, called = giveName(item, cleanText(fx.name, 60));
        if (!called) return "it needs a name";
        s.touch(item);
        if (actor && holder?.id === actor.id && !opts.quiet) out.to(actor.id, t("sys", `(${capitalize(was)} is called ${called} now.)`));
        return undefined;
      }
      case "modify_item":
      case "invent_item": {
        if (!actor || opts.quiet) return "only while the actor is acting";
        const uses = [...new Set((Array.isArray(fx.uses) ? fx.uses : []).filter((x) => typeof x === "string" && x))].slice(0, 8);
        const about = { name: cleanText(fx.name, 60), desc: cleanText(fx.desc, 240), uses, steps: fx.steps };
        return fx.type === "modify_item" ? modifyItem(s, actor, { ...about, item: fx.item }, now, out)
          : inventItem(s, actor, { ...about, tags: Array.isArray(fx.tags) ? fx.tags.map(String).slice(0, 6) : undefined }, now, out);
      }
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
    // Something before this didn't come off, or they've left: what was to follow didn't happen.
    if (got.stopped) return void refused.push({ type: fx?.type ?? "?", why: "an earlier step ended it" });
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
  if (personalMoment) {
    if (!actor?.player?.online || !isAlive(actor) || !isAwake(actor, now) || actor.conditions?.bound || actor.conditions?.resting || onJourney(s, actor)
      || actor.attrs?.target || s.here().some(e => isAlive(e) && e.attrs?.target === actor.id)) return { out, applied, refused: [{ type: "all", why: "not a good moment anymore" }] };
    let hooks = 0;
    effects = effects.filter(fx => {
      if (fx?.type === "narrate") return true;
      if (["introduce_contact", "offer_job"].includes(fx?.type) && hooks++ === 0) return true;
      refused.push({ type: fx?.type ?? "?", why: "personal moments only introduce people or optional opportunities" });
      return false;
    }).sort((a, b) => Number(a.type === "narrate") - Number(b.type === "narrate"));
  }

  const schedule = (fx: GmSchedule) => {
    if (schedules >= 1) return refused.push({ type: "schedule", why: "one consequence per answer" });
    if (s.gmPending.length >= cfg.maxPending) return refused.push({ type: "schedule", why: "too much already pending here" });
    const list = (Array.isArray(fx.effects) ? fx.effects : []).filter((e) => e && typeof e === "object" && !["roll", "schedule", "effort"].includes((e as GmEffect).type)).slice(0, cfg.maxEffects);
    const aftermath = cleanText(fx.aftermath, 180) || undefined;
    if (!list.length && !aftermath) return refused.push({ type: "schedule", why: "nothing to schedule" });
    const guard = fx.only_if?.target && GUARDS.includes(fx.only_if.state) ? { target: String(fx.only_if.target), state: fx.only_if.state } : undefined;
    if (guard && !s.get(guard.target)) return refused.push({ type: "schedule", why: "it depends on something that isn't here" });
    const hours = Math.max(0.25, Math.min(48, Number(fx.hours) || 1));
    s.gmPending.push({ at: now + hours * HOUR, by: opts.by ?? actor?.name ?? "", note: cleanText(fx.note, 120), effects: list, ...(guard ? { only_if: guard } : {}), ...(aftermath ? { aftermath } : {}) });
    schedules++;
    applied.push("schedule");
  };

  const effort = (fx: GmEffort) => {
    if (!actor) return refused.push({ type: "effort", why: "nobody to do the work" });
    if (efforts++) return refused.push({ type: "effort", why: "one effort per answer" });
    const list = (Array.isArray(fx.effects) ? fx.effects : []).filter((e) => e && typeof e === "object" && !["roll", "schedule", "effort"].includes((e as GmEffect).type)).slice(0, 4);
    const r = work(s, actor, { name: cleanText(fx.name, 50), total: Number(fx.total), progress: Number(fx.progress), look: cleanText(fx.look, 180), effects: list }, now, out);
    if (r.why) return refused.push({ type: "effort", why: r.why });
    applied.push("effort");
    got.finishing = true;
    for (const done of r.finished ?? []) run(done);
    got.finishing = false;
  };

  /** Anything but a roll. */
  const step = (fx: GmSimpleEffect | GmSchedule | GmEffort) => {
    if (got.stopped) return refused.push({ type: fx?.type ?? "?", why: "an earlier step ended it" });
    if (fx?.type !== "schedule" && fx?.type !== "effort") return run(fx);
    if (count >= cfg.maxEffects) return refused.push({ type: fx.type, why: "too many effects" });
    count++;
    return fx.type === "schedule" ? schedule(fx) : effort(fx);
  };

  for (const fx of Array.isArray(effects) ? effects : []) {
    if (fx && (fx.type === "schedule" || fx.type === "effort")) {
      step(fx);
    } else if (fx && fx.type === "roll" && !actor) {
      refused.push({ type: "roll", why: "nobody to roll for" });
    } else if (fx && fx.type === "roll" && actor) {
      if (got.stopped) {
        refused.push({ type: "roll", why: "an earlier step ended it" });
        continue;
      }
      if (count >= cfg.maxEffects) {
        refused.push({ type: "roll", why: "too many effects" });
        continue;
      }
      count++;
      const r = rollEffect(s, actor, fx, now, out);
      out.to(actor.id, t("note", r.line));
      applied.push(`roll:${r.ok ? "success" : "failure"}`);
      got.won = r.ok ? Math.max(5, Math.min(25, Math.round(Number(fx.dc) || 10))) : 0;
      for (const sub of (r.ok ? fx.success : fx.failure) ?? []) {
        if (sub && (sub as GmEffect).type === "roll") refused.push({ type: "roll", why: "nested roll" });
        else step(sub);
      }
      got.won = 0;
    } else step(fx as GmSimpleEffect);
  }

  if (!narrated && !got.spoke && actor && !opts.quiet) {
    out.to(actor.id, applied.length ? "Something changes." : "You try, but nothing comes of it.");
  }
  out.event({
    type: "gm",
    at: now,
    actor: actor?.id,
    text: actor ? `${capitalize(actor.name)} tried: ${cleanText(request, 120)}${told ? ` -> ${told.slice(0, 140)}` : ""}` : `The world: ${cleanText(request, 120)}`,
    data: { request: cleanText(request, 300), applied, refused },
  });
  return { out, applied, refused };
}

/** Consequences this overdue (game time) happened while nobody was watching. */
const UNSEEN_AFTER = 10 * MINUTE;

/**
 * Run consequences whose time has come. The player who caused one is its actor if they're here.
 * `now` is the moment being played out; `seenAt` is the real present when catching up on time that
 * passed with nobody around, so what happened then is found, not watched.
 */
export function runGmPending(s: AreaState, now: number, seenAt = now): Out {
  const out = new Out();
  if (!s.gmPending.length) return out;
  const due = s.gmPending.filter((x) => x.at <= now);
  if (!due.length) return out;
  s.gmPending = s.gmPending.filter((x) => x.at > now);
  const unseen = seenAt - now > UNSEEN_AFTER;
  for (const x of due) {
    if (!guardHolds(s, x.only_if, now)) continue;
    const actor = x.by && !unseen ? s.playerByName(x.by) : undefined;
    const here = actor && actor.loc.area === s.area.id && actor.player?.online ? actor : undefined;
    out.merge(applyGmEffects(s, here, `later: ${x.note}`, x.effects, now, { quiet: true, by: x.by, unseen }).out);
    if (x.aftermath) changePlace(s, { key: `after ${x.note}`, text: x.aftermath, days: 3 }, now, x.by);
  }
  return out;
}

/**
 * Bring the area up to `now`, letting anything the game master set in motion happen at its own time
 * on the way: a captive freed on the first night is free before hunger can kill them on the fourth.
 */
export function catchUp(state: AreaState, now: number): Out {
  const out = new Out();
  for (const at of [...new Set(state.gmPending.map((x) => x.at))].filter((x) => x <= now).sort((a, b) => a - b)) {
    // Never step back before what has already been played out.
    const then = Math.min(now, Math.max(at, state.wildlifeAt ?? at));
    const step = advance(state, then);
    step.merge(runGmPending(state, then, now));
    // Whoever is here now wasn't watching then.
    if (now - then > 10 * MINUTE) step.messages = [];
    out.merge(step);
  }
  return out.merge(advance(state, now));
}

// A mission, in one place: who asks, the steps, what's to be found and who knows something, and every way
// it can end. register() turns a list of them into quests, people, and replies for people who were here
// already; withMissions() puts their things and people in their rooms. How to write one: docs/MISSIONS.md.

import { CHARACTERS } from "../../engine/characters";
import { TEMPLATES, type Template } from "../../engine/content";
import type { Condition, DialogEffect, DialogNode, DialogOption } from "../../engine/dialog";
import { QUESTS, type Objective, type QuestDef } from "../../engine/quests";
import type { AreaDef, Scenery, SceneryAction } from "../../engine/types";
import { soul, type Soul } from "../people/soul";

type Rewards = QuestDef["rewards"];

/** Something somebody can tell you while you're on the job, or afterwards. */
export interface Word {
  /** A character id. */
  who: string;
  ask: string;
  says: string;
  /** The clue it gives you, by its short name. It isn't offered again. */
  clue?: string;
  /** Only once you have this clue. */
  after?: string;
  /** Said back, on the way out of it. More than one is a choice that changes nothing but what they think of you. */
  replies?: [text: string, trust: number, answer: string][];
  /** Whoever you're to walk somewhere joins you. */
  joins?: true;
  /** Not once you have this clue. */
  before?: string;
}

/** A way to finish it. The one with no `ending` is the plain one. */
export interface End {
  ending?: string;
  /** Who you say it to. Unset: whoever asked. */
  who?: string;
  text: string;
  answer: string;
  complete: string;
  rewards: Rewards;
  /** Only if you have this clue, are carrying this, or are thought well enough of. */
  when?: Condition;
}

export interface Mission {
  id: string;
  title: string;
  /** The character who asks, who's also the NPC template. */
  giver: string;
  /** "Vic Amato is at the bunks in the Pendleton Underground." */
  back: string;
  requires?: string[];
  ask: string;
  pitch: string;
  /** More to ask before saying yes. */
  first?: [ask: string, says: string][];
  yes: string;
  no?: string;
  offer: string;
  status: string;
  /** Each step, and what they'd say if you asked where to start. */
  steps: [Objective, hint: string][];
  lost?: string;
  ends: [End, ...End[]];
  words?: Word[];
  /** What people say about it once it's over, if it went that way ("" is the plain ending). */
  since?: { who: string; ending: string | string[]; ask: string; says: string }[];
  things?: Record<string, Scenery[]>;
  /** Things to do to scenery that's already there, by room and first keyword. */
  adds?: Record<string, Record<string, { actions?: SceneryAction[]; states?: Scenery["states"] }>>;
  /** New people it needs, written as in src/world/people/soul.ts. */
  people?: Soul[];
  /** People and animals who only turn up to be walked somewhere, by template id. */
  walkers?: Record<string, Template>;
}

/** The player flag behind a clue. */
export const clue = (mission: string, name: string) => `m:${mission}:${name}`;
/** What a player remembers of how they ended it. */
export const ended = (mission: string, ending = "") => `m:${mission}:end:${ending || "plain"}`;
/** The world's memory of it. */
export const outcome = (mission: string) => `mission_${mission}`;

export const learn = (mission: string, name: string, at: string, label: string): Objective => ({ type: "learn", flag: clue(mission, name), at, label });

/** Something to do only while you're on the job, once: it gives you a clue. */
export const find = (mission: string, name: string, a: Omit<SceneryAction, "when" | "flag"> & { after?: string }): SceneryAction => {
  const { after, ...rest } = a;
  return { once: "player", xp: 8, ...rest, when: [`job:${mission}`, ...(after ? [`flag:${clue(mission, after)}`] : [])].join(","), flag: clue(mission, name) };
};

const TOLD: DialogEffect[] = [{ trust: 2 }, { mood: 10 }];

function toQuest(m: Mission): QuestDef {
  const [plain, ...others] = m.ends;
  const rewards = (e: End): Rewards => ({ ...e.rewards, flags: [...(e.rewards.flags ?? []), ended(m.id, e.ending)] });
  return {
    id: m.id, title: m.title, giver: m.giver, givenBy: m.giver, returnTo: m.back, offer: m.offer, reminder: m.status,
    ...(m.requires ? { requires: m.requires } : {}), ...(m.lost ? { lost: m.lost } : {}),
    objectives: m.steps.map(([o]) => o), steps: m.steps.map(([, hint]) => hint),
    complete: plain.complete, rewards: rewards(plain),
    ...(others.length ? { endings: Object.fromEntries(others.map((e) => [e.ending!, { complete: e.complete, rewards: rewards(e) }])) } : {}),
  };
}

/** Everything one character gains from a mission: replies for the top of the conversation, and where they lead. */
function talkOf(m: Mission, who: string): { options: DialogOption[]; nodes: Record<string, DialogNode> } {
  const options: DialogOption[] = [], nodes: Record<string, DialogNode> = {};
  for (const e of m.ends.filter((x) => (x.who ?? m.giver) === who)) {
    options.push({
      text: e.text, answer: e.answer, to: "hello", when: { ...e.when, quest_ready: m.id },
      do: [{ turn_in: m.id, ...(e.ending ? { ending: e.ending } : {}) }, ...TOLD],
    });
  }
  (m.words ?? []).forEach((w, i) => {
    if (w.who !== who) return;
    const node = `${m.id}_word${i}`;
    const got: DialogEffect[] = [...(w.clue ? [{ flag: clue(m.id, w.clue) }] : []), ...(w.joins ? [{ joins: m.id }] : [])];
    options.push({ text: w.ask, to: node, when: { quest_active: m.id, ...(w.clue ?? w.before ? { not_flag: clue(m.id, (w.clue ?? w.before)!) } : {}), ...(w.after ? { flag: clue(m.id, w.after) } : {}) }, ...(got.length ? { do: got } : {}) });
    nodes[node] = { says: [w.says], options: (w.replies ?? [["Thanks for telling me.", 0, ""] as const]).map(([text, trust, answer]) => ({ text, to: "hello", ...(answer ? { answer } : {}), ...(trust ? { do: [{ trust }] } : {}) })) };
  });
  if (who === m.giver) {
    const offer = `${m.id}_offer`;
    options.push({ text: m.ask, to: offer, when: { quest_available: m.id } }, { text: "About that job...", to: `${m.id}_status`, when: { quest_incomplete: m.id } });
    const yes: DialogOption = { text: m.yes, do: [{ offer_quest: m.id }, { mood: 5 }] };
    const no: DialogOption = { text: m.no ?? "Not right now.", to: "hello" };
    nodes[offer] = { says: [m.pitch], options: [yes, ...(m.first ?? []).map(([text], i) => ({ text, to: `${offer}${i}` })), no] };
    (m.first ?? []).forEach(([, says], i) => { nodes[`${offer}${i}`] = { says: [says], options: [yes, ...(m.first ?? []).flatMap(([text], j) => (j === i ? [] : [{ text, to: `${offer}${j}` }])), no] }; });
    nodes[`${m.id}_status`] = { says: [m.status], options: [{ text: "I'm on it.", to: "hello" }] };
  }
  for (const x of m.since ?? []) if (x.who === who) for (const e of [x.ending].flat()) {
    options.push({ text: x.ask, answer: x.says, to: "hello", when: { flag: ended(m.id, e) } });
  }
  return { options, nodes };
}

/** Put them in the shared catalogs. After everybody they mention. Returns anyone who isn't there. */
export function register(missions: Mission[]): string[] {
  const lost: string[] = [];
  for (const m of missions) {
    for (const { template, character } of (m.people ?? []).map(soul)) {
      TEMPLATES[character.id] ??= template;
      CHARACTERS[character.id] ??= character;
    }
    for (const [id, t] of Object.entries(m.walkers ?? {})) TEMPLATES[id] ??= t;
  }
  for (const m of missions) {
    QUESTS[m.id] ??= toQuest(m);
    const who = new Set([m.giver, ...m.ends.flatMap((e) => e.who ?? []), ...(m.words ?? []).map((w) => w.who), ...(m.since ?? []).map((x) => x.who)]);
    for (const id of who) {
      const c = CHARACTERS[id];
      if (!c?.nodes.hello) { lost.push(`${m.id}: ${id}`); continue; }
      const { options, nodes } = talkOf(m, id);
      // The same object, changed: other catalogs hold on to it too.
      c.nodes = { ...c.nodes, ...nodes, hello: { ...c.nodes.hello, options: [...options, ...c.nodes.hello.options] } };
    }
  }
  return lost;
}

/** Put their things and people in their rooms. Returns what couldn't be. */
export function withMissions(missions: Mission[], areas: Map<string, AreaDef>): string[] {
  const lost: string[] = [];
  const change = (id: string, f: (a: AreaDef) => AreaDef) => { const a = areas.get(id); if (a) areas.set(id, f(a)); else lost.push(id); };
  for (const m of missions) {
    for (const [id, scenery] of Object.entries(m.things ?? {})) change(id, (a) => ({ ...a, scenery: [...(a.scenery ?? []), ...scenery] }));
    for (const [id, more] of Object.entries(m.adds ?? {})) for (const [key, extra] of Object.entries(more)) change(id, (a) => {
      if (!a.scenery?.some((x) => x.keywords[0] === key)) lost.push(`${id}: ${key}`);
      return { ...a, scenery: a.scenery?.map((x) => (x.keywords[0] !== key ? x : { ...x, actions: [...(x.actions ?? []), ...(extra.actions ?? [])], ...(extra.states ? { states: [...extra.states, ...(x.states ?? [])] } : {}) })) };
    });
    // People come after everyone who was there already: a saved room knows them by their place in the list.
    for (const { at, id } of m.people ?? []) change(at, (a) => ({ ...a, spawns: [...(a.spawns ?? []), { template: id, max: 1, respawnMinutes: 240 }] }));
  }
  return lost;
}

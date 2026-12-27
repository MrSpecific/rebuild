// One hand-written person, in one place: who they are, how they talk, what their day looks like, and
// (for some) something they'd like done. soul() turns that into what the engine wants: a template, a
// character with a conversation, and a quest.
//
// Writing one:
// - `hello`, `warm`, `cold`, `past`, `chat` and `topics` are said aloud, so they carry their quotes.
//   A line that starts with something they do should start with their full name.
// - `day` finishes "Edith Varga is here, ...". Cover all 24 hours. Nobody is ever fast asleep in it,
//   because the player can always talk to them.
// - Everybody wants something, is afraid of something, and has one thing they only tell a friend.
// - Coming from somewhere else in the world, they mention real places by name: that puts the place
//   on the listener's map.

import type { Template } from "../../engine/content";
import type { CharacterDef, DialogOption } from "../../engine/dialog";
import type { Objective, QuestDef } from "../../engine/quests";
import type { MoralCode, NpcPersona, RoutinePart, ThreatResponse } from "../../engine/types";
import type { PersonalTopic } from "../../engine/npc-personalities";
import { person, type QuestLines } from "../portland/characters";

export interface Errand extends QuestLines {
  id: string;
  title: string;
  /** Said as they take it on. */
  offer: string;
  complete: string;
  objectives: Objective[];
  rewards: QuestDef["rewards"];
}

export interface Soul {
  id: string;
  /** The room they live in. */
  at: string;
  /** Where that is, as somebody would say it: "in Powell's". */
  where: string;
  name: string;
  /** What else they answer to. Their first and last names are added. */
  words: string[];
  desc: string;
  /** hp, str, agi, end, wits */
  stats: [number, number, number, number, number];
  role?: "survivor" | "trader" | "guard";
  temper?: "passive" | "defensive";
  morals?: MoralCode;
  threat?: ThreatResponse;
  personality?: NonNullable<Template["npc"]>["personality"];
  persona?: NpcPersona;
  /** Personal branches only this person can tell, including optional private memories. */
  personal?: readonly PersonalTopic[];
  faction?: string;
  sells?: string[];
  services?: string[];
  carries?: string[];
  attack?: NonNullable<Template["npc"]>["attack"];
  idle: string[];
  day: [from: number, to: number, ...doing: string[]][];
  voice: string;
  summary: string;
  past: string[];
  wants: string[];
  fears: string[];
  hello: string[];
  warm: string;
  cold: string;
  /** What you ask to hear their story, and the story. */
  story: [ask: string, says: string];
  /** What you ask to hear the thing they don't tell people, and that. */
  secret: [ask: string, says: string, trust?: number];
  chat: [string, string, DialogOption[]?][];
  topics: [keywords: string[], says: string][];
  ties?: { who: string; how: string }[];
  errand?: Errand;
}

export function soul(p: Soul): { template: Template; character: CharacterDef; quest?: QuestDef; at: string; personal?: readonly PersonalTopic[] } {
  const [hp, str, agi, end, wits] = p.stats;
  const names = p.name.toLowerCase().split(" ").filter((w) => !["the", "of"].includes(w));
  const day: RoutinePart[] = p.day.map(([from, to, ...doing]) => ({ from, to, doing }));
  const template: Template = {
    kind: "npc", name: p.name, keywords: [...new Set([p.name.toLowerCase(), ...names, ...p.words])], desc: p.desc,
    stats: { hp, maxHp: hp, str, agi, end, wits },
    npc: {
      temper: p.temper ?? "passive", role: p.role ?? "survivor", roams: false, moralCode: p.morals ?? "peaceful",
      ...(p.threat ? { threatResponse: p.threat } : {}), ...(p.personality ? { personality: p.personality } : {}), ...(p.attack ? { attack: p.attack } : {}),
      talk: [...p.chat.map(([, says]) => says), ...p.topics.map(([, says]) => says)],
      ...(p.persona ? { persona: structuredClone(p.persona) } : {}),
      idle: p.idle, day,
    },
    ...(p.carries ? { inventory: p.carries } : {}),
    attrs: {
      weight: 70, ...(p.faction ? { faction: p.faction } : {}), ...(p.sells ? { sells: p.sells } : {}), ...(p.services ? { services: p.services } : {}),
      ...(p.errand ? { quests: [p.errand.id] } : {}),
    },
  };
  const [ask, says, trust = 4] = p.secret;
  const e = p.errand;
  const character = person({
    id: p.id, name: p.name, templates: [p.id], voice: p.voice,
    backstory: { summary: p.summary, past: p.past, wants: p.wants, fears: p.fears, secrets: [{ text: says, trust }], ...(p.ties ? { ties: p.ties } : {}) },
    hello: p.hello, warm: p.warm, cold: p.cold,
    pastAsk: p.story[0], past: p.story[1], secretAsk: ask, secretTrust: trust,
    chat: p.chat, topics: p.topics.map(([keywords, line]) => ({ keywords, says: [line] })),
    quests: e ? [[e.id, { ask: e.ask, pitch: e.pitch, status: e.status, ready: e.ready, handIn: e.handIn }]] : [],
  });
  const quest: QuestDef | undefined = e && {
    id: e.id, title: e.title, giver: p.id, returnTo: `${p.name} is ${p.where}.`,
    offer: e.offer, reminder: e.status, complete: e.complete, objectives: e.objectives, rewards: e.rewards,
  };
  return { template, character, quest, at: p.at, personal: p.personal };
}

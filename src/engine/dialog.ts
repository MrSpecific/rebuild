import { tideLine } from "./tides";
import { tipOffer } from "./tip-offs";
import { noteQuestion, recalled, theirQuestion, yourChoices } from "./talk-back";
import { socialFriction } from "./social-friction";
import { personalConversation, personalOptions } from "./personal-dialog";
import { followUps, howTheyKnow, reportQuestion } from "./sightings";
import { hasWord, reportToTell, territoryAnswer } from "./territory-talk";
import { reportsOf } from "./territory";
import { encounterPoint, noteEncounterHeard } from "./encounters";
import { isPronounQuestion, pronounsOf, voicePronouns } from "./pronouns";
/**
 * Characters: back-stories and dialogue trees.
 *
 * A CharacterDef is authored data (see characters.ts): who someone is (backstory, voice), and a
 * dialogue tree of nodes. Each node says something (with mood variants) and offers numbered
 * options; options can have conditions (mood, trust, quests, items, flags) and effects (trust,
 * mood, give/take items, pay, flags, offer or turn in a quest).
 *
 * NPCs without an authored character get a generated backstory from tables at spawn, so every
 * person has a history the game master can read later (describeMind / gmContext include it).
 *
 * Authoring: `npm run dialog -- list | show <id> | check | play <id>` (scripts/dialog.ts), and
 * `@story <npc>` in game. validateCharacters() runs in tests.
 */
import { grantXp } from "./combat";
import { TEMPLATES, wouldDo } from "./content";
import { varyLine } from "./narration";
import { canOffer, objectivesMet, questLog, questStatus, type QuestDef } from "./quests";
import { FACTIONS, regionHere, shiftAll, standingOf } from "./factions";
import { finishQuest, questHeld, takeQuest } from "./missions";
import { giveCargoKind, runReplies } from "./runs";
import { tradeMissionReplies } from "./trade-missions";
import { bringAlong, learn } from "./escorts";
import { learnMeditation } from "./meditation";
import { storyAsk } from "./story";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { reply as replyTag, t as mk } from "./markup";
import { toneOf, toneOfOption, type Tone } from "./tones";
import { showMenu } from "./menus";
import { feel, moodWord } from "./minds";
import { attitudeOf, onHelped, opinionOf, relationship } from "./relationships";
import { fits, moment } from "./scenes";
import { askLoan, describeDeals } from "./deals";
import { CURRENCIES, payoutCurrency } from "./currencies";
import { GOSSIP_LABELS, gossipAnswer, isTalker } from "./gossip";
import { answer, askedOf, code, fresh, momentPoints, noteAsked, ownPoints, repeatable, TALK_POOL, tradeOffer } from "./talk";
import { MINUTE } from "./config";
import { firstPerson, voiceOf } from "./voices";
import type { Entity, Scenery } from "./types";
import { CHARACTERS } from "./characters";
import { backgroundFor } from "./npc-backgrounds";

export interface Backstory {
  /** Provenance for generated facts; authored and player-edited histories are preserved. */
  generated?: { version: number; profile: string };
  /** One or two sentences: who they are now. */
  summary: string;
  /** Explicit biographical answers. A current home is not evidence of birthplace. */
  origin?: string;
  family?: string;
  occupation?: string;
  /** Things that happened to them. */
  past: string[];
  wants: string[];
  fears: string[];
  /** Told only to players they trust this much (trust runs -10..10). */
  secrets?: { text: string; trust: number }[];
  /**
   * People and groups they have feelings about. With an `id`, it's somebody in the world, and the tie is
   * recorded on both of them (src/world/people/bonds.ts).
   */
  ties?: Tie[];
}

/** What somebody else is to you. */
export type Kin = "brother" | "sister" | "sibling" | "twin" | "mother" | "father" | "son" | "daughter" | "child" | "wife" | "husband" | "ex" | "cousin"
  | "aunt" | "uncle" | "niece" | "nephew" | "grandmother" | "grandfather" | "grandson" | "granddaughter";
/** Close if it isn't said. Strained is family who've fallen out, and people with something unforgiven between them. */
export type Feeling = "close" | "strained" | "rival";
export interface Tie { who: string; how: string; /** Their character id. */ id?: string; kin?: Kin; feel?: Feeling }

export type Condition = {
  mood_at_least?: number;
  mood_below?: number;
  trust_at_least?: number;
  quest_done?: string;
  quest_active?: string;
  quest_incomplete?: string;
  quest_ready?: string;
  quest_available?: string;
  has_item?: string;
  flag?: string;
  not_flag?: string;
  /** A shared change in the world, such as a repaired pump or bell. */
  world_flag?: string;
  /** Standing with these factions at least this good, or below this (factions.ts). */
  standing?: Record<string, number>;
  standing_below?: Record<string, number>;
  /** The hour, weather and place, in the words of moment() (scenes.ts): "night clear", "rain|storm out". */
  now?: string;
  /** How they feel about you. "cool" is anyone who's gone off you, hostile or not. */
  feels?: "friendly" | "cool";
};

export type DialogEffect =
  | { trust: number }
  | { mood: number }
  | { give: string; qty?: number }
  | { take: string; qty?: number }
  | { pay: number }
  | { charge: number }
  | { flag: string }
  | { offer_quest: string }
  | { turn_in: string; ending?: string }
  | { standing: Record<string, number> }
  /** Whoever this job (a quest id) has you walk somewhere comes along (escorts.ts). */
  | { joins: string }
  /** They show you how to do something (meditation.ts). */
  | { teaches: "meditation" }
  | { reveal: number };

export interface DialogOption {
  text: string;
  /** What they say or do on hearing it, before anything changes hands. */
  answer?: string;
  /** Next node; omit to end the conversation. */
  to?: string;
  when?: Condition;
  do?: DialogEffect[];
  /** What the mark beside it says it is, if what it does doesn't say so already (tones.ts). */
  tone?: Tone;
}

export interface DialogNode {
  says: string[];
  /** Said instead when the speaker's mood is in range (first match wins). */
  moods?: { below?: number; atLeast?: number; says: string[] }[];
  options: DialogOption[];
}

export interface CharacterDef {
  id: string;
  name: string;
  /** What somebody known by their trade is really called, for players who've asked them (src/world/people/called.ts). */
  called?: string;
  /** NPC templates this character is, or the first keyword of an area's scenery person. */
  appliesTo: { templates?: string[]; scenery?: string };
  /** How they speak, for writers and the game master. */
  voice: string;
  backstory: Backstory;
  start: string;
  nodes: Record<string, DialogNode>;
  /** Direct questions, e.g. 'ask mara about water'. First matching available topic wins. */
  topics?: { keywords: string[]; says: string[]; when?: Condition }[];
}

export interface DialogState {
  char: string;
  node: string;
  /** NPC entity id, or "scenery:<keyword>". */
  with: string;
  area: string;
  /** Game time of the last exchange, and of the first. */
  at: number;
  since?: number;
  /** Original option indexes in the order actually shown, so changing conditions cannot renumber a reply. */
  options?: number[];
  /** Things anyone could be asked just now, numbered after the written replies (talk.ts). */
  extras?: { text: string; intent: string; tone?: Tone }[];
  /** The place a written character has just told them about, and what they've asked about it since. */
  word?: { area: string; asked: string[] };
  /** Replies on offer when talking to someone without an authored tree (conversation.ts). */
  choices?: { text: string; intent: string; asked?: boolean; tone?: Tone }[];
  /** The last few lines spoken, so the game master can follow the conversation. */
  log?: string[];
}

/** This long after the last word (game time), it's a new conversation. */
const TALK_ON = 45 * MINUTE;

/** Note a line of the conversation the player is in. */
export function logTalk(p: Entity, line: string): void {
  const st = p.attrs?.dialog as DialogState | undefined;
  if (st) st.log = [...(st.log ?? []), line.slice(0, 200)].slice(-6);
}

// ---------------------------------------------------------------------------
// Running conversations

export function characterFor(chars: Record<string, CharacterDef>, who: Entity | Scenery): CharacterDef | undefined {
  const isEntity = "kind" in who;
  return Object.values(chars).find((c) =>
    isEntity ? !!(who as Entity).template && c.appliesTo.templates?.includes((who as Entity).template!) : c.appliesTo.scenery === (who as Scenery).keywords[0]);
}

function trustOf(p: Entity, char: string): number {
  return ((p.attrs?.trust as Record<string, number> | undefined) ?? {})[char] ?? 0;
}

function flagsOf(p: Entity): string[] {
  return ((p.attrs ??= {}).flags as string[] | undefined) ?? [];
}

export function hasFlag(p: Entity, f: string): boolean {
  return flagsOf(p).includes(f);
}

export function check(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, cond: Condition | undefined): boolean {
  if (!cond) return true;
  const mood = npc?.npc?.mind?.mood ?? 0;
  const log = questLog(p);
  const q = (id: string) => s.quests[id];
  if (cond.mood_at_least !== undefined && mood < cond.mood_at_least) return false;
  if (cond.mood_below !== undefined && mood >= cond.mood_below) return false;
  if (cond.trust_at_least !== undefined && trustOf(p, c.id) < cond.trust_at_least) return false;
  if (cond.quest_done && (!log[cond.quest_done]?.done || log[cond.quest_done]!.failed)) return false;
  if (cond.quest_active && (!log[cond.quest_active] || log[cond.quest_active]!.done)) return false;
  if (cond.quest_incomplete) {
    const def = q(cond.quest_incomplete), prog = log[cond.quest_incomplete];
    if (!def || !prog || prog.done || objectivesMet(def, prog, questHeld(s, p, def))) return false;
  }
  if (cond.quest_ready) {
    const def = q(cond.quest_ready);
    const prog = log[cond.quest_ready];
    if (!def || !prog || prog.done || !objectivesMet(def, prog, questHeld(s, p, def))) return false;
  }
  if (cond.quest_available) {
    const def = q(cond.quest_available);
    if (!def || !canOffer(def, p, s.worldFlags)) return false;
  }
  if (cond.has_item && s.countOf(p.id, cond.has_item) < 1) return false;
  if (cond.flag && !hasFlag(p, cond.flag)) return false;
  if (cond.not_flag && hasFlag(p, cond.not_flag)) return false;
  if (cond.world_flag && !s.worldFlags[cond.world_flag]) return false;
  if (Object.entries(cond.standing ?? {}).some(([id, n]) => standingOf(p, id, s.now) < n)) return false;
  if (Object.entries(cond.standing_below ?? {}).some(([id, n]) => standingOf(p, id, s.now) >= n)) return false;
  if (cond.now && !fits(moment(s, s.now), cond.now)) return false;
  if (cond.feels === "friendly" && !(npc && attitudeOf(npc, p, s.now) === "friendly")) return false;
  if (cond.feels === "cool" && !(npc && opinionOf(npc, p, s.now) <= TALK_POOL.cool)) return false;
  return true;
}

/** Answer a direct question without exposing private backstory or executing dialogue effects. */
export function discuss(s: AreaState, p: Entity, who: Entity | Scenery, topic: string, c?: CharacterDef, now = p.updatedAt): Out {
  const pronouns = "kind" in who ? pronounsOf(who) : c && voicePronouns(c.voice);
  if (pronouns && isPronounQuestion(topic)) return new Out().to(p.id, `${who.name}: "${pronouns.label}. Thanks for asking."`);
  if ("kind" in who && /^(?:(?:(?:that|the|recent)\s+)?(?:fight|hunt|killing|butchering|skinning|encounter)|what happened)$/i.test(topic.trim())) {
    const kind = /\b(fight|hunt|killing)\b/i.test(topic) ? "combat" : /butchering/i.test(topic) ? "butcher" : /skinning/i.test(topic) ? "skin" : undefined;
    const point = encounterPoint(s, who, p, now, kind);
    if (point) {
      noteEncounterHeard(s, who, p, point.intent);
      return new Out().to(p.id, `${who.name}: "${point.says[0]}"`);
    }
    return new Out().to(p.id, `${who.name}: "I didn't see enough to tell you what happened."`);
  }
  if ("kind" in who && /^(?:patrols?|scouts?|raiders?|hostile activity|field reports?|rumou?rs?|territory|danger)$/i.test(topic.trim()) && (!/^danger$/i.test(topic.trim()) || hasWord(who, p, now))) return territoryAnswer(s, p, who, now);
  const npc = "kind" in who ? who : undefined;
  if (npc && /\b(tides?|crossings?)\b/i.test(topic) && s.area.tide) return new Out().to(p.id, `${who.name}: "${tideLine(s)}"`);
  if (npc && ensureBackstory(npc)) s.touch(npc);
  const story = c?.backstory ?? npc?.attrs?.backstory as Backstory | undefined;
  const topics = [...(c?.topics ?? []).filter((t) => check(s, p, c!, npc, t.when))];
  if (story) {
    // Authored characters tell their own in characters.ts; this is the fallback.
    topics.push({ keywords: ["history", "past", "yourself", "story"], says: [c ? story.past.join(" ") || story.summary : `"${story.past.map(firstPerson).join(" ")}"`] });
    topics.push({ keywords: ["needs", "plans"], says: [c ? `What matters to ${c.name}: ${story.wants.join("; ")}.` : `"${story.wants.map(firstPerson).join(" ")}"`] });
  }
  const words = (text: string) => text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !["the", "a", "an", "your"].includes(w));
  const query = words(topic);
  const matches = topics.flatMap((t, i) => t.keywords.map((k) => ({ t, i, words: words(k) })))
    .filter((x) => x.words.length && x.words.every((w) => query.includes(w)))
    .sort((a, b) => b.words.length - a.words.length || a.i - b.i);
  const answer = matches[0]?.t;
  const labels = [...new Set(topics.map((t) => t.keywords[0]!))];
  const name = capitalize(nameTo(p, c, c?.name ?? who.name));
  const out = new Out();
  // Asking someone else ends the conversation you were in; asking the same person carries it on.
  const talking = (p.attrs ??= {}).dialog as DialogState | undefined;
  if (talking && talking.with !== (npc?.id ?? `scenery:${who.keywords[0]}`)) delete p.attrs.dialog;
  s.touch(p);
  const local = npc && isTalker(npc);
  if (local) labels.push(...GOSSIP_LABELS.filter((l) => !labels.includes(l)));
  const hint = labels.length ? `You can ask about: ${labels.join(", ")}. 'Talk ${who.keywords[0]}' for a conversation or work.` : `${name} has no particular topics to discuss. Try 'talk ${who.keywords[0]}'.`;
  const asked = topic.trim() && !/^(topics|help)$/i.test(topic.trim());
  if (answer) out.to(p.id, `${mk("friendly", name)}: ${varyLine(s, p, `topic:${c?.id ?? npc?.id ?? who.name}:${answer.keywords[0]}`, answer.says).replace(/\{name\}/g, p.name)}`);
  else if (asked && npc && local && query.some((w) => DEAL_WORDS.includes(w))) {
    return out.merge(describeDeals(s, npc, p, now));
  } else if (asked && npc && local && query.some((w) => LOAN_WORDS.includes(w))) {
    const cur = payoutCurrency(s, npc);
    return out.merge(askLoan(s, npc, p, attitudeOf(npc, p, now) === "friendly", CURRENCIES[cur]?.template, now));
  } else if (asked && npc && local) {
    // Local knowledge from the map first; anything else, the game master answers in character.
    const known = gossipAnswer(s, npc, p, topic, now);
    if (known) return out.merge(known);
    out.host.push({ type: "gm", player: p.name, text: `ask ${npc.name} (${npc.id}) about ${topic}`, fallback: `${name} shrugs. "Couldn't tell you."` });
    return out;
  } else if (asked) out.to(p.id, `${name} has nothing to add about "${topic}".`);
  // The list of topics is only for those who ask for it.
  if (!asked) out.to(p.id, hint);
  return out;
}

const DEAL_WORDS = ["deal", "deals", "promise", "promises", "debt", "debts", "favour", "favours", "favor", "favors", "owe", "owed", "agreement"];
const LOAN_WORDS = ["loan", "credit", "borrow", "lend", "lending"];

/** Loans, debts and the list of topics are handled by discuss() for everyone. */
export function topicIsBusiness(topic: string): boolean {
  return !topic.trim() || /^(topics|help)$/i.test(topic.trim()) || topic.toLowerCase().split(/[^a-z]+/).some((w) => DEAL_WORDS.includes(w) || LOAN_WORDS.includes(w));
}

function apply(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, fx: DialogEffect, now: number, out: Out): void {
  const attrs = (p.attrs ??= {});
  if ("trust" in fx) {
    const trust = ((attrs.trust as Record<string, number> | undefined) ??= {});
    trust[c.id] = Math.max(-10, Math.min(10, (trust[c.id] ?? 0) + fx.trust));
  } else if ("mood" in fx) {
    if (npc) feel(s, npc, fx.mood, `talking with ${p.name}`, now);
  } else if ("give" in fx) {
    const i = s.give(p, fx.give, now, fx.qty ?? 1);
    out.to(p.id, `${capitalize(c.name)} gives you ${fx.qty && fx.qty > 1 ? `${fx.qty} x ` : ""}${i.name}.`);
  } else if ("take" in fx) {
    s.consume(p.id, fx.take, fx.qty ?? 1);
    out.to(p.id, `You hand over ${TEMPLATES[fx.take]?.name ?? fx.take}.`);
  } else if ("pay" in fx) {
    s.give(p, "scrap", now, fx.pay);
    out.to(p.id, `${capitalize(c.name)} pays you ${fx.pay} scrap.`);
  } else if ("charge" in fx) {
    s.consume(p.id, "scrap", fx.charge);
    out.to(p.id, `You pay ${fx.charge} scrap.`);
  } else if ("flag" in fx) {
    learn(s, p, fx.flag);
  } else if ("teaches" in fx) {
    learnMeditation(s, p, c.name, now, out);
  } else if ("joins" in fx) {
    out.merge(bringAlong(s, p, fx.joins, now));
  } else if ("offer_quest" in fx) {
    const def = s.quests[fx.offer_quest];
    if (def && canOffer(def, p, s.worldFlags)) {
      // Their own words said yes already: no asking twice.
      if (attrs.offered === def.id) delete attrs.offered;
      out.to(p.id, def.offer).merge(takeQuest(s, p, def));
    }
  } else if ("turn_in" in fx) {
    const def = s.quests[fx.turn_in];
    const prog = questLog(p)[fx.turn_in];
    if (def && prog && !prog.done && objectivesMet(def, prog, questHeld(s, p, def))) {
      out.merge(finishQuest(s, p, def, now, fx.ending));
    }
  } else if ("standing" in fx) {
    shiftAll(s, p, fx.standing, now);
  } else if ("reveal" in fx) {
    const sec = c.backstory.secrets?.[fx.reveal];
    if (sec) out.to(p.id, mk("say", sec.text));
  }
  s.touch(p);
}

/** A numbered reply. One that's been used before with this person is ticked, and one that's a lie, a kindness, a threat... is marked. */
export function optionLine(n: number, text: string, asked = false, tone?: Tone): string {
  return asked ? replyTag("asked", `${n}) ${text} ✓`, tone) : replyTag("opt", `${n}) ${text}`, tone);
}

/** Only alternatives within the current thread, not topic lists or ways out. */
export function responseCue(count: number): string {
  return count >= 2 ? mk("branch", `${count} ways to respond`) : "";
}

const pickedOf = (p: Entity, c: CharacterDef): string[] => (p.attrs?.picked as Record<string, string[]> | undefined)?.[c.id] ?? [];
/** Going back to where the conversation started isn't a thing to have asked. */
const goesBack = (c: CharacterDef, o: DialogOption) => o.to === c.start && !o.answer && !o.do?.some((fx) => !("trust" in fx) && !("mood" in fx));
/** Agreeing, handing over, taking on: something done, which can come up again. */
const isDeed = (o: DialogOption) => !!o.do?.some((fx) => !("trust" in fx) && !("mood" in fx) && !("reveal" in fx) && !("flag" in fx));
/** Only things you'd find out by asking are ever used up: not manners, deeds, or ways out and back. */
const canUseUp = (c: CharacterDef, o: DialogOption) => !repeatable(o.text) && !goesBack(c, o) && !isDeed(o) && !!(o.to || o.answer);

function notePicked(p: Entity, c: CharacterDef, o: DialogOption): void {
  if (!canUseUp(c, o)) return;
  const all = ((p.attrs ??= {}).picked as Record<string, string[]> | undefined) ?? {};
  p.attrs.picked = { ...all, [c.id]: [...pickedOf(p, c).filter((x) => x !== code(o.text)), code(o.text)] };
}

/** Asked already, and there's nothing new to say on the other side of it. */
function usedUp(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, o: DialogOption): boolean {
  const picked = pickedOf(p, c);
  if (!canUseUp(c, o) || !picked.includes(code(o.text))) return false;
  if (!o.to || o.to === c.start) return true;
  return (c.nodes[o.to]?.options ?? []).every((x) => (!isDeed(x) && !canUseUp(c, x)) || picked.includes(code(x.text)) || !check(s, p, c, npc, x.when));
}

/** What else you could say to a written character, because of the hour, the weather, or how things are between you. */
function extrasFor(s: AreaState, p: Entity, npc: Entity | undefined, now: number, word?: DialogState["word"]): { text: string; intent: string; tone?: Tone }[] {
  if (!npc) return [];
  const told = word && reportsOf(npc)[word.area];
  const next = told ? followUps(npc, told, regionHere(s)).filter((x) => !word.asked.includes(x.intent)) : [];
  const trade = tradeOffer(npc, p, now, s), runs = [...tradeMissionReplies(s, npc, p, now), ...runReplies(s, npc, p, now)];
  const report = reportToTell(npc, p, now);
  // Grievances have a concrete cause. Generic weather and friendship prompts used to
  // crowd out the written person's own questions at every encounter.
  const tip = tipOffer(s, p, npc, now);
  const about = momentPoints(s, p, npc, now).filter(x => (["pt:now:wrong", "pt:startover"].includes(x.intent) || x.intent.startsWith("pt:kin:")) && !askedOf(npc, p, x.intent, now));
  return [...next, ...runs, ...(trade ? [trade] : []), ...about, ...(tip ? [tip] : []), ...(report ? [{ text: reportQuestion(npc, report), intent: "ask:field reports" }] : personalOptions(s, p, npc, now).sort((a, b) => b.weight - a.weight).slice(0, 1))];
}

/** Their name to this player: the dispatcher's own, once they've told you it. */
export const nameTo = (p: Entity, c: CharacterDef | undefined, name: string): string => c?.called && hasFlag(p, `name:${c.id}`) ? c.called : name;

/** A line of theirs under their name, unless it already says who's doing what ("The medic looks up. ..."). */
function spoken(name: string, line: string, mood: string, known = name): string {
  const who = mk("friendly", capitalize(name)), label = mk("friendly", capitalize(known));
  // Speech with its own narration ("Shoes," whispers Gus Pappas.) needs no name in front.
  if (line.startsWith('"') && line.replace(/"[^"]*"/g, "").toLowerCase().includes(name.toLowerCase())) return line;
  if (line.startsWith('"')) return `${label}${mood}: ${line}`;
  if (line.toLowerCase().startsWith(name.toLowerCase())) return who + line.slice(name.length);
  const short = name.split(" ").at(-1)!;
  if (/^(?:He|She) /.test(line)) return who + line.replace(/^(?:He|She)/, "");
  return line.toLowerCase().includes(short.toLowerCase()) ? line : `${label}${mood}: ${line}`;
}

/**
 * Show a node: what they say (mood-aware) and the numbered options this player can pick. `quiet` lists only the options.
 * Coming back round to the start in the middle of a talk isn't meeting them again: `back` is what they say
 * instead of their greeting, or "" for nothing.
 */
export function showNode(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, nodeId: string, quiet = false, back?: string): Out {
  const out = new Out();
  const node = c.nodes[nodeId];
  if (!node) return out.to(p.id, `${capitalize(c.name)} has nothing more to say.`);
  const mood = npc?.npc?.mind?.mood ?? 0;
  const variant = node.moods?.find((m) => (m.below === undefined || mood < m.below) && (m.atLeast === undefined || mood >= m.atLeast));
  const partner = npc?.id ?? `scenery:${c.appliesTo.scenery}`;
  const before = p.attrs?.dialog as DialogState | undefined;
  const returning = !quiet && nodeId === c.start && (back !== undefined || (!!npc && before?.with === partner && s.now - before.at < TALK_ON));
  const line = quiet ? "" : returning ? back ?? (npc ? `"${fresh(s, p, npc, voiceOf(npc).more)}"` : "") : varyLine(s, p, `dialog:${c.id}:${nodeId}`, variant?.says ?? node.says).replace(/\{name\}/g, p.name);
  const indexes = node.options.map((_, i) => i).filter(i => check(s, p, c, npc, node.options[i]!.when)
    && (nodeId !== c.start || !usedUp(s, p, c, npc, node.options[i]!)));
  const opts = indexes.map((i) => node.options[i]!);
  const lines = quiet || (returning && !line) ? [] : [spoken(c.name, line, npc?.npc?.mind ? ` (${moodWord(mood)})` : "", nameTo(p, c, c.name))];
  if (nodeId === c.start && !quiet) {
    // What's weighing on them, once, as the conversation opens.
    const ask = before?.with === partner ? undefined : storyAsk(s, p, npc);
    if (ask) lines.push(ask);
    const memory = !ask && npc && before?.with !== partner ? recalled(s, p, npc, s.now) : undefined;
    if (memory) lines[0] = spoken(c.name, `"${memory}"`, npc?.npc?.mind ? ` (${moodWord(mood)})` : "", nameTo(p, c, c.name));
    for (const [id, prog] of returning ? [] : Object.entries(questLog(p))) {
      const def = s.quests[id];
      if (def && !prog.done && (def.givenBy === c.id || c.appliesTo.templates?.includes(def.giver))) {
        lines.push(...questStatus(def, prog, questHeld(s, p, def)));
      }
    }
  }
  // Nothing to say but thanks: straight back to what else there is to talk about.
  if (!quiet && nodeId !== c.start && opts.length && opts.every((o) => goesBack(c, o) && MANNERS.test(o.text))) return roundAgain(s, p, c, npc, nodeId, opts, lines.join("\n"), line);
  const cue = nodeId !== c.start ? responseCue(opts.filter(o => !goesBack(c, o) && (o.answer || o.to || o.do?.length)).length) : "";
  if (cue) lines.push(cue);
  opts.forEach((o, i) => lines.push(`  ${optionLine(i + 1, o.text, usedUp(s, p, c, npc, o), toneOfOption(o))}`));
  const word = before?.with === partner ? before.word : undefined;
  const extras = nodeId === c.start ? extrasFor(s, p, npc, s.now, word) : [];
  extras.forEach((x, i) => lines.push(`  ${optionLine(opts.length + i + 1, x.text, false, x.tone ?? toneOf(x.intent))}`));
  lines.push(`  ${mk("opt", "0) Goodbye.")}`);
  (p.attrs ??= {}).dialog = { char: c.id, node: nodeId, with: partner, area: s.area.id, at: s.now, since: before?.with === partner ? before.since : s.now, options: indexes, ...(extras.length ? { extras } : {}), ...(word ? { word } : {}), log: before?.with === partner ? before.log : undefined } satisfies DialogState;
  if (line) logTalk(p, `${c.name}: ${line}`);
  s.touch(p);
  return out.to(p.id, lines.join("\n"));
}

/** The ways of saying "I heard you": nobody should have to pick one to go on talking. */
const MANNERS = /^(?:thanks|thank you|cheers|right|impressive|(?:i'm )?(?:working )?on it|let's talk about something|back to business|i should let you|(?:maybe )?later|another time|not (?:now|right now|today|yet)|i'll come back)\b/i;

/** Their answer, and then the start of the conversation again. Hearing them out counts for what thanking them did, once. */
function roundAgain(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, nodeId: string, opts: DialogOption[], said: string, line: string): Out {
  const out = new Out().to(p.id, said), st = p.attrs?.dialog as DialogState | undefined;
  const thanks = opts.find((o) => o.do?.length), heard = code(`node:${nodeId}`);
  if (thanks && !pickedOf(p, c).includes(heard)) {
    for (const fx of thanks.do!) apply(s, p, c, npc, fx, s.now, out);
    p.attrs!.picked = { ...(p.attrs!.picked as Record<string, string[]> | undefined), [c.id]: [...pickedOf(p, c), heard] };
  }
  if (st && st.with === npc?.id) logTalk(p, `${c.name}: ${line}`);
  const asks = st && st.with === npc?.id ? wonders(s, p, c, npc, s.now) : undefined;
  if (asks) return out.merge(asks);
  out.merge(showNode(s, p, c, npc, c.start, true));
  if (!st) logTalk(p, `${c.name}: ${line}`);
  return out;
}

/** What they've seen or heard of who's out there, and then the usual replies, with how they know among them. */
export function reportFrom(s: AreaState, p: Entity, c: CharacterDef, npc: Entity, now: number): Out {
  const report = reportToTell(npc, p, now), out = territoryAnswer(s, p, npc, now), st = p.attrs?.dialog as DialogState | undefined;
  if (st && report) st.word = { area: report.area, asked: [] };
  return out.merge(showNode(s, p, c, npc, st?.node ?? c.start, true));
}

/** How they know, or who those people are. */
export function moreAbout(s: AreaState, p: Entity, c: CharacterDef, npc: Entity, word: NonNullable<DialogState["word"]>, asked: { text: string; intent: string }, now: number): Out {
  const out = new Out().to(p.id, mk("say", `You: "${asked.text}"`)), report = reportsOf(npc)[word.area];
  const known = asked.intent.startsWith("ask:") ? gossipAnswer(s, npc, p, asked.intent.slice(4), now) : undefined;
  const line = known ? "" : `"${report && asked.intent.startsWith("sure:") ? howTheyKnow(s, npc, p, report, now) : fresh(s, p, npc, voiceOf(npc).shrug)}"`;
  word.asked.push(asked.intent);
  logTalk(p, `${p.name}: "${asked.text}"`);
  if (known) out.merge(known);
  else {
    out.to(p.id, spoken(c.name, line, "", nameTo(p, c, c.name)));
    logTalk(p, `${c.name}: ${line}`);
  }
  return out.merge(showNode(s, p, c, npc, c.start, true));
}

/**
 * Hand a job's things to whoever asked for them, however the player put it: the same as picking
 * the reply that turns it in. Undefined if they aren't waiting for this from the player.
 */
export function handIn(s: AreaState, p: Entity, chars: Record<string, CharacterDef>, who: Entity | Scenery, template: string, now: number): Out | undefined {
  const run = "kind" in who ? giveCargoKind(s, p, who, template, now) : undefined;
  if (run) return run;
  const c = characterFor(chars, who);
  if (!c) return undefined;
  const npc = "kind" in who ? who : undefined;
  let waiting: Out | undefined;
  for (const [node, { options }] of Object.entries(c.nodes)) for (const [index, o] of options.entries()) {
    const id = o.do?.flatMap((fx) => ("turn_in" in fx ? [fx.turn_in] : []))[0];
    const def = id ? s.quests[id] : undefined;
    const prog = id ? questLog(p)[id] : undefined;
    if (!def || !prog || prog.done || !def.objectives.some((x) => x.type === "collect" && wouldDo(x.template).includes(template))) continue;
    const have = questHeld(s, p, def);
    if (!objectivesMet(def, prog, have)) {
      waiting ??= new Out().to(p.id, [`${capitalize(c.name)} has you hold on to it until you have everything.`, ...questStatus(def, prog, have)].join("\n"));
      continue;
    }
    const partner = npc?.id ?? `scenery:${c.appliesTo.scenery}`;
    (p.attrs ??= {}).dialog = { char: c.id, node, with: partner, area: s.area.id, at: 0, options: [index] } satisfies DialogState;
    return choose(s, p, chars, 1, now);
  }
  return waiting;
}

/** Round to the start again: a word for your thanks, "What else?", or nothing on top of an answer or a secret. */
function backTo(s: AreaState, p: Entity, npc: Entity, o: DialogOption): string {
  if (o.answer || isDeed(o) || o.do?.some((fx) => "reveal" in fx)) return "";
  const says = /^(?:thanks|thank you|cheers|much obliged)\b/i.test(o.text) ? ["You're welcome.", "Of course.", "No trouble.", "Any time."]
    : /^(?:not (?:now|right now|today|yet)|maybe later|later|another time|no)\b/i.test(o.text) ? ["All right.", "That's fine.", "Another time, then."]
    : /^(?:i(?:'m| am) )?(?:on it|working on it)\b/i.test(o.text) ? ["Good.", "I appreciate it.", "Thank you."]
    : /\bsorry\b|must have been/i.test(o.text) ? ["Thank you.", "It's all right.", "Kind of you to say."]
    : /^(?:back to|let's talk about something)/i.test(o.text) ? voiceOf(npc).more : [];
  return !says.length ? "" : `"${fresh(s, p, npc, says)}"`;
}

/** A written character with a question of their own, asked where the talk comes back round to the start. */
function wonders(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, now: number): Out | undefined {
  const st = p.attrs?.dialog as DialogState | undefined;
  const rel = npc && relationship(npc, p);
  if (!npc || !st || !rel || (st.log?.length ?? 0) < 5) return undefined;
  rel.talk ??= { times: 1, last: now, told: [] };
  const back = theirQuestion(s, p, npc, undefined, now);
  if (!back) return undefined;
  noteQuestion(s, p, npc, back.q.id, now);
  const choices = yourChoices(s, npc, p, back.q.id, now);
  p.attrs!.dialog = { char: "", node: "", with: npc.id, area: s.area.id, at: now, since: st.since, log: st.log, choices } satisfies DialogState;
  logTalk(p, `${c.name}: ${back.line}`);
  return new Out().to(p.id, [spoken(c.name, `"${back.line}"`, "", nameTo(p, c, c.name)), ...choices.map((x, i) => `  ${optionLine(i + 1, x.text, false, toneOf(x.intent))}`), `  ${mk("opt", "0) Goodbye.")}`].join("\n"));
}

/** The player picked option n (1-based; 0 ends). */
export function choose(s: AreaState, p: Entity, chars: Record<string, CharacterDef>, n: number, now: number): Out {
  const st = p.attrs?.dialog as DialogState | undefined;
  const out = new Out();
  if (!st) return out.to(p.id, "You aren't talking to anyone.");
  const c = chars[st.char];
  const npc = st.with.startsWith("scenery:") ? undefined : s.get(st.with);
  const scenery = st.with.startsWith("scenery:") ? s.area.scenery?.find((sc) => sc.keywords[0] === st.with.slice(8) && sc.talk?.length) : undefined;
  if (!c || st.area !== s.area.id || (st.with.startsWith("scenery:") ? !scenery : !npc || npc.loc.area !== s.area.id)) {
    delete p.attrs!.dialog;
    s.touch(p);
    return out.to(p.id, "The conversation is over.");
  }
  if (n === 0) {
    delete p.attrs!.dialog;
    s.touch(p);
    return out.to(p.id, `You say goodbye to ${c.name}.`);
  }
  if (!isAlive(p) || !isAwake(p, now) || (npc && (!isAlive(npc) || !isAwake(npc, now)))) {
    delete p.attrs!.dialog;
    s.touch(p);
    return out.to(p.id, "The conversation stops; one of you isn't in a state to talk.");
  }
  const node = c.nodes[st.node];
  if (!st.options) return out.to(p.id, "Let's pick up the conversation again.").merge(showNode(s, p, c, npc, st.node));
  const extra = npc && st.extras?.[n - 1 - st.options.length];
  if (extra) {
    if (extra.intent === "ask:field reports") return reportFrom(s, p, c, npc, now);
    if (st.word && /^(?:sure|ask):/.test(extra.intent)) return moreAbout(s, p, c, npc, st.word, extra, now);
    if (extra.intent.startsWith("personal:")) return personalConversation(s, p, npc, extra.intent, now);
    const point = [...momentPoints(s, p, npc, now), ...ownPoints(npc, p)].find((x) => x.intent === extra.intent);
    const line = point ? `"${answer(s, p, npc, point)}"` : `"Hm. Never mind."`;
    noteAsked(s, npc, p, extra.intent, now);
    out.to(p.id, mk("say", `You: "${extra.text}"`)).to(p.id, spoken(c.name, line, "", nameTo(p, c, c.name)));
    logTalk(p, `${p.name}: "${extra.text}"`);
    logTalk(p, `${c.name}: ${line}`);
    return out.merge(showNode(s, p, c, npc, st.node, true));
  }
  const index = st.options[n - 1];
  const o = index === undefined ? undefined : node?.options[index];
  if (!o) return out.to(p.id, `Pick a number from 0 to ${st.options.length + (st.extras?.length ?? 0)}.`);
  if (!check(s, p, c, npc, o.when)) return out.to(p.id, "That answer is no longer available. Here's where things stand:").merge(showNode(s, p, c, npc, st.node));
  // Check the whole exchange before applying any effect, including trust or mood rewards.
  const needed = new Map<string, number>();
  let held = (template: string) => s.countOf(p.id, template);
  for (const fx of o.do ?? []) {
    if ("take" in fx) needed.set(fx.take, (needed.get(fx.take) ?? 0) + (fx.qty ?? 1));
    if ("charge" in fx) needed.set("scrap", (needed.get("scrap") ?? 0) + fx.charge);
    if ("turn_in" in fx) {
      const def = s.quests[fx.turn_in];
      const prog = questLog(p)[fx.turn_in];
      if (!def || !prog || prog.done || !objectivesMet(def, prog, questHeld(s, p, def))) {
        return out.to(p.id, "That job isn't ready to turn in. Let's talk again.").merge(showNode(s, p, c, npc, c.start));
      }
      held = questHeld(s, p, def);
      for (const objective of def.objectives) if (objective.type === "collect") needed.set(objective.template, (needed.get(objective.template) ?? 0) + objective.count);
    }
  }
  for (const [template, qty] of needed) if (held(template) < qty) {
    return out.to(p.id, `You need ${qty} × ${TEMPLATES[template]?.name ?? template} to do that.`);
  }
  notePicked(p, c, o);
  out.to(p.id, mk("say", `You: "${o.text}"`));
  logTalk(p, `${p.name}: "${o.text}"`);
  if (o.answer) {
    out.to(p.id, spoken(c.name, o.answer, "", nameTo(p, c, c.name)));
    logTalk(p, `${c.name}: ${o.answer}`);
  }
  for (const fx of o.do ?? []) apply(s, p, c, npc, fx, now, out);
  const offence = (o.do ?? []).reduce((n, fx) => n + ("trust" in fx ? Math.min(0, fx.trust) : 0), 0);
  if (npc && offence < 0) {
    const reaction = socialFriction(s, p, npc, now, { key: `authored:${c.id}:${st.node}:${index}`, text: o.text,
      severity: Math.min(3, Math.ceil(-offence / 2)), delta: Math.max(-8, offence) });
    out.merge(reaction.out);
    if (reaction.ended) return out;
  }
  if (o.to) out.merge((o.to === c.start && !o.do?.length ? wonders(s, p, c, npc, now) : undefined) ?? showNode(s, p, c, npc, o.to, false, o.to === c.start && npc ? backTo(s, p, npc, o) : undefined));
  else {
    delete p.attrs!.dialog;
    s.touch(p);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Generated backstories for everyone without an authored character

export const ORIGINS = ["a bus driver", "a nurse", "a schoolteacher", "a line cook", "a roofer", "a bank teller", "a college student",
  "a long-haul trucker", "a vet tech", "an electrician", "a preacher's kid", "a mall security guard", "a farmhand", "a librarian",
  "a postal carrier", "a park ranger", "a seamstress", "a water plant operator", "a night janitor", "a bicycle mechanic"];
export const LOSSES = ["lost their family in the first winter", "walked out of a burning city with nothing", "spent two years alone in a cabin",
  "was with a convoy that the Rust Gang took apart", "buried their partner by the river", "has never talked about the first year",
  "kept a neighborhood kitchen running through the shortages", "crossed the mountains with a broken bicycle",
  "spent a winter keeping watch at a makeshift clinic", "lost their home to the spring floods"];
export const WANTS = ["a safe place to sleep", "to find a sibling who went north", "enough scrap to buy a rifle", "to see the sea again",
  "a real bed", "to rebuild a radio and hear another voice", "revenge on the Rust Gang", "to be left alone",
  "to plant an orchard", "to open a repair shop", "to carry a letter to an old friend", "to teach someone their trade"];
export const FEARS = ["dogs", "the dark", "being alone", "fever", "deep water", "the Rust Gang", "going hungry again", "strangers who smile too much",
  "smoke on the horizon", "forgetting familiar faces", "having to leave in a hurry", "bridges that creak"];
export const RAIDER_ORIGINS = ["a debt collector", "a bouncer", "a prison guard", "a car thief", "a soldier who stopped taking orders", "nobody in particular"];
export const RAIDER_WANTS = ["a bigger share", "to be the one giving orders", "to get out before it gets them", "fuel, guns and a fast car"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A short history for a person, picked from tables and seeded by their id (so it never changes). */
function legacyBackstory(e: Entity): Backstory | undefined {
  const role = e.npc?.role;
  if (!role || !["survivor", "trader", "raider", "guard"].includes(role)) return undefined;
  let h = hash(e.id);
  const pick = <T>(xs: T[]): T => {
    h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0;
    return xs[h % xs.length]!;
  };
  const raider = role === "raider";
  const origin = pick(raider ? RAIDER_ORIGINS : ORIGINS);
  const loss = pick(LOSSES);
  const want = pick(raider ? RAIDER_WANTS : WANTS);
  const fear = pick(FEARS);
  return {
    summary: `${capitalize(e.name)}: once ${origin}, now a ${role}.`,
    past: [`Was ${origin} before the Collapse.`, `${capitalize(loss)}.`],
    wants: [want],
    fears: [fear],
  };
}

/** Prefer a written character, then a coherent occupational background, then a generic life. */
export function generateBackstory(e: Entity): Backstory | undefined {
  const authored = characterFor(CHARACTERS, e)?.backstory;
  if (authored) {
    const { secrets: _secrets, ...publicStory } = authored;
    return structuredClone(publicStory);
  }
  const legacy = legacyBackstory(e);
  if (!legacy) return undefined;
  const profile = backgroundFor(e, TEMPLATES[e.template ?? ""]);
  if (!profile) return { ...legacy, generated: { version: 2, profile: "general" } };
  const pick = (key: string, lines: string[]) => lines[hash(`${e.id}:${profile.id}:${key}`) % lines.length]!;
  return { generated: { version: 2, profile: profile.id }, summary: pick("identity", profile.identity),
    past: [pick("past", profile.past), pick("history", profile.history)], wants: [pick("want", profile.wants)], fears: [pick("fear", profile.fears)] };
}

/** Repair only recognizably generated legacy records, without erasing custom histories or memories. */
export function ensureBackstory(e: Entity): boolean {
  if (e.kind !== "npc") return false;
  const old = e.attrs?.backstory as Backstory | undefined;
  if (old && !old.generated) {
    const legacy = legacyBackstory(e);
    const same = legacy && ["past", "wants", "fears"].every(key => JSON.stringify(old[key as "past"]) === JSON.stringify(legacy[key as "past"]));
    const suffix = legacy?.summary.slice(legacy.summary.indexOf(": once "));
    if (!same || !suffix || !old.summary.endsWith(suffix) || Object.keys(old).some(k => !["summary", "past", "wants", "fears"].includes(k))) return false;
  }
  const authored = characterFor(CHARACTERS, e);
  const profile = backgroundFor(e, TEMPLATES[e.template ?? ""]);
  if (old && !authored && old.generated?.version === 2 && old.generated.profile === (profile?.id ?? "general")) return false;
  const next = generateBackstory(e);
  if (!next || JSON.stringify(next) === JSON.stringify(old)) return false;
  (e.attrs ??= {}).backstory = next;
  // Old origin replies belong to the discarded generated life. Other conversation memory stays.
  if (old && e.attrs.answers) e.attrs.answers = Object.fromEntries(Object.entries(e.attrs.answers as Record<string, string>).filter(([key]) => !/^(?:origin:|loss:|want:|fear:|told:|role$)/.test(key)));
  return true;
}

// ---------------------------------------------------------------------------
// Validation (tests and `npm run dialog -- check`)

export function validateCharacters(chars: Record<string, CharacterDef>, quests: Record<string, QuestDef>, sceneryKeys: string[] = []): string[] {
  const issues: string[] = [];
  const conds = (c: CharacterDef, where: string, cond?: Condition) => {
    if (!cond) return;
    for (const k of ["quest_done", "quest_active", "quest_incomplete", "quest_ready", "quest_available"] as const) {
      const id = cond[k];
      if (id && !quests[id]) issues.push(`${c.id}/${where}: condition ${k} names unknown quest ${id}`);
    }
    for (const id of Object.keys({ ...cond.standing, ...cond.standing_below })) if (!FACTIONS[id]) issues.push(`${c.id}/${where}: condition names unknown faction ${id}`);
    if (cond.has_item && !TEMPLATES[cond.has_item]) issues.push(`${c.id}/${where}: has_item names unknown template ${cond.has_item}`);
  };
  for (const [key, c] of Object.entries(chars)) {
    if (key !== c.id) issues.push(`${key}: id is "${c.id}"`);
    if (!c.nodes[c.start]) issues.push(`${c.id}: start node "${c.start}" is missing`);
    if (!c.backstory.summary) issues.push(`${c.id}: backstory needs a summary`);
    if (!c.voice) issues.push(`${c.id}: no voice notes`);
    for (const [i, topic] of (c.topics ?? []).entries()) {
      if (!topic.keywords.length || topic.keywords.some((k) => !k.trim())) issues.push(`${c.id}/topic${i}: needs keywords`);
      if (!topic.says.length) issues.push(`${c.id}/topic${i}: says nothing`);
      conds(c, `topic${i}`, topic.when);
    }
    for (const t of c.appliesTo.templates ?? []) if (!TEMPLATES[t]) issues.push(`${c.id}: applies to unknown template ${t}`);
    if (c.appliesTo.scenery && sceneryKeys.length && !sceneryKeys.includes(c.appliesTo.scenery)) issues.push(`${c.id}: no scenery "${c.appliesTo.scenery}" in any area`);
    if (!c.appliesTo.templates?.length && !c.appliesTo.scenery) issues.push(`${c.id}: applies to nobody`);
    const reached = new Set([c.start]);
    const queue = [c.start];
    while (queue.length) {
      const n = c.nodes[queue.shift()!];
      for (const o of n?.options ?? []) if (o.to && !reached.has(o.to)) { reached.add(o.to); queue.push(o.to); }
    }
    const effects = [...reached].flatMap((id) => (c.nodes[id]?.options ?? []).flatMap((o) => o.do ?? []));
    const offered = new Set(effects.flatMap((fx) => "offer_quest" in fx ? [fx.offer_quest] : []));
    const handedIn = new Set(effects.flatMap((fx) => "turn_in" in fx ? [fx.turn_in] : []));
    for (const id of offered) if (!handedIn.has(id)) issues.push(`${c.id}: offers quest ${id} but has no reachable turn-in response`);
    for (const [nid, n] of Object.entries(c.nodes)) {
      if (!reached.has(nid)) issues.push(`${c.id}/${nid}: unreachable node`);
      if (!n.says.length) issues.push(`${c.id}/${nid}: says nothing`);
      n.options.forEach((o, i) => {
        const where = `${nid}#${i + 1}`;
        if (o.to && !c.nodes[o.to]) issues.push(`${c.id}/${where}: goes to missing node "${o.to}"`);
        conds(c, where, o.when);
        for (const fx of o.do ?? []) {
          if ("give" in fx && !TEMPLATES[fx.give]) issues.push(`${c.id}/${where}: gives unknown ${fx.give}`);
          if ("take" in fx && !TEMPLATES[fx.take]) issues.push(`${c.id}/${where}: takes unknown ${fx.take}`);
          if ("take" in fx && o.when?.has_item !== fx.take) issues.push(`${c.id}/${where}: takes ${fx.take} without checking has_item`);
          if ("offer_quest" in fx && !quests[fx.offer_quest]) issues.push(`${c.id}/${where}: offers unknown quest ${fx.offer_quest}`);
          if ("turn_in" in fx && !quests[fx.turn_in]) issues.push(`${c.id}/${where}: turns in unknown quest ${fx.turn_in}`);
          if ("turn_in" in fx && fx.ending && !quests[fx.turn_in]?.endings?.[fx.ending]) issues.push(`${c.id}/${where}: unknown ending ${fx.ending} for ${fx.turn_in}`);
          if ("standing" in fx) for (const id of Object.keys(fx.standing)) if (!FACTIONS[id]) issues.push(`${c.id}/${where}: unknown faction ${id}`);
          if ("reveal" in fx && !c.backstory.secrets?.[fx.reveal]) issues.push(`${c.id}/${where}: reveals missing secret ${fx.reveal}`);
          if ("charge" in fx && !o.when?.has_item) issues.push(`${c.id}/${where}: charges scrap without checking has_item: "scrap"`);
        }
      });
    }
    for (const [i, sec] of (c.backstory.secrets ?? []).entries()) {
      if (sec.trust < -10 || sec.trust > 10) issues.push(`${c.id}: secret ${i} trust must be -10..10`);
    }
  }
  return issues;
}

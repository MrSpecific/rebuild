/**
 * What there is to talk about with this person, just now.
 *
 * conversation.ts runs the exchange; this decides what's on offer. Everyone has a pool of things to
 * be asked about (their history, trade, faction, a few small things of their own), and the moment adds
 * more: the hour, the weather, how they feel about you. A handful are offered at a time, picked and
 * worded by who they are, so two people standing side by side don't get the same list.
 *
 * Three rules keep people from sounding alike:
 * - fresh(): a player hears a line again only when everything else that would do has been said, by anyone.
 * - theirs(): what somebody says about themselves is settled the first time, and doesn't change.
 * - askedOf() and noteAsked(): what this player has already asked this person, so it can be shown.
 */
import { HOUR } from "./config";
import { localOpportunityPoint } from "./local-opportunities";
import { TEMPLATES } from "./content";
import type { Backstory } from "./dialog";
import { backgroundFor } from "./npc-backgrounds";
import { WORK_MOMENTS } from "./npc-working-lives";
import { FACTIONS, STANDING, factionOf, regionHere, standingOf } from "./factions";
import { attitudeOf, heldAgainst, moralsOf, opinionOf, relationship } from "./relationships";
import { grieves, kinPoints } from "./kin";
import { fits, moment } from "./scenes";
import { AreaState } from "./state";
import { FEAR_TALK, LOSS_TALK, MEMBER_TALK, ORIGIN_TALK, ROLE_TALK, SMALL_TALK, TRADE_TALK, WANT_TALK, type QA } from "./talk-lives";
import { COOL, CORE_ASKS, FRIENDLY, MOMENTS, NOTICES, OPENERS, type Moment } from "./talk-moments";
import { suits } from "./manner";
import { ANSWERS } from "./tellings";
import type { Entity } from "./types";
import { knows } from "./word";
import { isShopkeeper, canTrade } from "./trade-access";
import { encounterPoint, encounterOpening, noteEncounterHeard } from "./encounters";
export { willTrade } from "./trade-access";

export const TALK_POOL = {
  /** Small talk each person has answers to. */
  small: 4,
  /** Lines a player is remembered to have heard, from anyone. */
  heard: 160,
  /** Questions a person remembers being asked by one player. */
  asked: 60,
  /** Asked again after this long, something about right now is new again. */
  renews: 6 * HOUR,
  /** Below this they're civil and no more. */
  cool: -10,
  /** Owning up to it is worth this much, once. */
  startOver: 4,
};

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}
export const code = (line: string) => (hash(line) % 46656).toString(36).padStart(3, "0");

/** The same list in an order of this person's own. */
export function shuffled<T>(xs: readonly T[], seed: string, key: (x: T) => string): T[] {
  return [...xs].sort((a, b) => hash(`${seed}:${key(a)}`) - hash(`${seed}:${key(b)}`));
}

function heardBy(p: Entity): string[] {
  return ((p.attrs?.heardLines as string | undefined) ?? "").match(/.{3}/g) ?? [];
}

/** A line this player hasn't heard from anyone, if there is one, and the way this person would say it; otherwise the one heard longest ago. */
export function fresh(s: AreaState, p: Entity, npc: Entity | undefined, options: readonly string[]): string {
  const lines = shuffled([...new Set(options)], npc?.id ?? p.id, (x) => x);
  if (!lines.length) return "";
  const heard = heardBy(p);
  const left = lines.filter((x) => !heard.includes(code(x))), fitting = npc ? suits(npc, lines).filter((x) => left.includes(x)) : left;
  const pick = fitting[0] ?? left[0] ?? lines.reduce((best, x) => (heard.lastIndexOf(code(x)) < heard.lastIndexOf(code(best)) ? x : best));
  if (pick) {
    (p.attrs ??= {}).heardLines = [...heard.filter((c) => c !== code(pick)), code(pick)].slice(-TALK_POOL.heard).join("");
    s.touch(p);
  }
  return pick;
}

export function unheard(p: Entity, options: readonly string[]): string[] {
  const heard = new Set(heardBy(p));
  return options.filter((x) => !heard.has(code(x)));
}

/** What this person says about themselves: picked once, and the same for everybody after. */
export function theirs(s: AreaState, p: Entity, npc: Entity, id: string, options: readonly string[]): string {
  const said = (npc.attrs?.answers as Record<string, string> | undefined) ?? {};
  const settled = options.find((x) => code(x) === said[id]);
  const line = settled ?? fresh(s, p, npc, options);
  // An established answer is still new to this listener; include it in their repetition memory.
  if (settled) fresh(s, p, npc, [settled]);
  if (!settled && line) {
    (npc.attrs ??= {}).answers = { ...said, [id]: code(line) };
    s.touch(npc);
  }
  return line;
}

/** How the player would put it to this person. The wording belongs to the person, and doesn't change. */
export function wording(npc: Entity, id: string, asks: readonly string[]): string {
  return asks[hash(`${npc.id}:${id}`) % asks.length]!;
}
export function core(npc: Entity, id: keyof typeof CORE_ASKS, who = ""): string {
  const story = npc.attrs?.backstory as Backstory | undefined;
  if (story?.generated && story.generated.profile !== "general") {
    // These histories describe learning a trade and a remembered day, not necessarily loss or arrival here.
    if (id === "story") return wording(npc, id, ["How did you learn your trade?", "How did you get started with that work?", "What was it like when you were learning?"]);
    if (id === "loss") return wording(npc, id, ["Is there a day from that work you still remember?", "Any particular memory that stays with you?", "What's a story from those days you don't mind telling?"]);
  }
  // You don't ask somebody's name when you can see you've been told it.
  const asks = id === "who" && !/^(?:a|an|the|some)\b/i.test(npc.name) ? CORE_ASKS.who.slice(0, 4) : CORE_ASKS[id];
  return wording(npc, id, asks).replace("{who}", who);
}

/** The way into trading with this person, the same for everyone who trades. */
export function tradeOffer(npc: Entity, p: Entity, now: number, s: AreaState): { text: string; intent: `cmd:${string}` } | undefined {
  return canTrade(s, npc, p, now) ? { text: isShopkeeper(npc) ? core(npc, "sells") : wording(npc, "personal-trade", [
    "Anything in your pack you'd be willing to trade?", "Want to see if we have anything we could trade?", "Could you spare anything for a fair trade?",
  ]), intent: `cmd:trade #${npc.id}` } : undefined;
}

// ---------- What's been asked ----------

/** Things you'd say to somebody any number of times: manners, leave-taking, getting down to business. */
const MANNERS = /^(?:thanks|thank you|many thanks|cheers|much obliged|(?:i'm |i am )?(?:so |very )?sorry\b|(?:good)?bye|goodbye|farewell|see you|take care|good luck|be well|hello|hi\b|good (?:morning|evening|day|night)|never mind|(?:all right|ok|okay|yes|no)\b|not (?:now|today|yet)|maybe (?:later|another)|just (?:looking|passing)|i(?:'ll| will| should| have to| need to| must)\b|i want to\b|leave it\b|put me down\b|here\b|about (?:that|the|your) \w+\W*$|back to\b|let's (?:trade|go|get)|something else|anything else)/i;
export const repeatable = (text: string) => MANNERS.test(text.trim());

/** Things that can be asked again later, because the answer moves on. */
const RENEWS = /^(?:news|need|doing|how|me|pt:now:.*)$/;

/** Has this player already asked this person this? */
export function askedOf(npc: Entity, p: Entity, intent: string, now: number): boolean {
  const talk = relationship(npc, p)?.talk, at = talk?.asked?.[intent];
  if (at === undefined && talk?.told.includes(intent)) return true;
  return at !== undefined && (!RENEWS.test(intent) || now - at < TALK_POOL.renews);
}

export function noteAsked(s: AreaState, npc: Entity, p: Entity, intent: string, now: number): void {
  const rel = relationship(npc, p);
  if (!rel) return;
  const talk = (rel.talk ??= { times: 0, last: now, told: [] });
  talk.asked = Object.fromEntries([...Object.entries(talk.asked ?? {}).filter(([k]) => k !== intent), [intent, now] as const].slice(-TALK_POOL.asked));
  s.touch(npc);
}

// ---------- The pool ----------

export interface Point {
  /** "pt:origin:0". */
  intent: string;
  text: string;
  says: string[];
  /** About right now, not about them: said fresh each time. */
  now?: boolean;
  /** Compatible practical answers can vary without changing the speaker's biography. */
  rotates?: boolean;
  /** Bigger comes up sooner. */
  weight: number;
}

const of = (id: string, qa: QA, weight: number): Point => ({ intent: `pt:${id}`, text: qa[0], says: qa.slice(1), weight });

function chapter(id: string, table: Record<string, QA[]>, key: string | undefined, weight: number): Point[] {
  return (key ? table[key] ?? [] : []).map((qa, i) => of(`${id}:${i}`, [...qa, ...ANSWERS[qa[0]] ?? []] as QA, weight - i));
}

const lower = (x: string | undefined) => (x ? x.charAt(0).toLowerCase() + x.slice(1).replace(/\.$/, "") : undefined);

/** What they've got against you, in a sentence. */
export function grievance(npc: Entity, p: Entity, now: number): string[] {
  const rel = relationship(npc, p);
  if (rel?.lastAttackedAt !== undefined) return ["You came at me. You were there. Don't make me describe it.", "You're asking me that? You swung first.", "I've still got the bruise. Do you want to see it?"];
  if (heldAgainst(npc, p, now) !== undefined || rel?.memories.some((m) => m.kind === "theft" && m.delta < 0)) return ["You had your hand in my things. I'd say that covers it.", "I'm missing something, and you know what it is.", "Turn out your pockets and we'll talk about what you've done."];
  if (rel?.memories.some((m) => m.kind === "deal" && m.delta < 0)) return ["You gave me your word, and then I waited.", "You said you'd come back. I believed it. That's the part I'm sore about."];
  if (rel?.memories.some((m) => m.kind === "saw" && m.delta < 0)) return ["I was there. I saw what you did.", "I've got eyes. That's all I'll say."];
  const side = factionOf(npc);
  if (side && standingOf(p, side.id, now) <= -STANDING.liked) return [`Not to me. To ${side.name}. It comes to the same thing.`, `Ask around ${side.name}. Anyone can tell you. In detail.`];
  return ["Not to me. But I hear things, and I'd rather hear better ones.", "It's nothing you've done to me. It's what they say you've done to other people."];
}

/** Things to ask because of now. Safe for people with a written character of their own. */
export function momentPoints(s: AreaState, p: Entity, npc: Entity, now: number): Point[] {
  const m = moment(s, now), out: Point[] = [];
  const opportunity = localOpportunityPoint(s, now);
  if (opportunity) out.push(opportunity);
  // Nobody asks a father what he made of the fight his son died in.
  const encounter = grieves(p, npc) ? undefined : encounterPoint(s, npc, p, now);
  if (encounter) out.push(encounter);
  out.push(...kinPoints(s, npc, p, now));
  const add = (x: Moment, id: string, weight: number, says = x.says) => out.push({ intent: `pt:now:${id}`, text: wording(npc, x.id, x.ask), says, now: true, weight });
  const profile = backgroundFor(npc, TEMPLATES[npc.template ?? ""]);
  const work = profile && WORK_MOMENTS[profile.id]?.find(x => fits(m, x.when));
  if (work) add(work, `work:${profile!.id}:${work.id}`, 68);
  // One or two about the hour and the weather, not the whole almanac.
  shuffled(MOMENTS.filter((x) => fits(m, x.when)), `${npc.id}:${Math.floor(now / TALK_POOL.renews)}`, (x) => x.id).slice(0, work ? 1 : 2).forEach((x, i) => add(x, x.id, 58 - i * 24));
  const attitude = attitudeOf(npc, p, now), o = opinionOf(npc, p, now);
  if (attitude === "friendly") shuffled(FRIENDLY, npc.id, (x) => x.id).slice(0, 4).forEach((x, i) => out.push({ intent: `pt:friend:${x.id}`, text: wording(npc, x.id, x.ask), says: x.says, weight: 62 - i * 9 }));
  else if (o <= TALK_POOL.cool) {
    add(COOL[0]!, "wrong", 90, grievance(npc, p, now));
    if (attitude !== "hostile") out.push({ intent: "pt:startover", text: wording(npc, "startover", COOL[1]!.ask), says: COOL[1]!.says, weight: 80 });
  }
  return out;
}

/** The factions around here somebody might have a view on, theirs first. */
export function factionPoint(s: AreaState, npc: Entity): { text: string; intent: string } | undefined {
  const own = factionOf(npc);
  if (own) return { text: core(npc, "own", own.name), intent: `ask:${own.name}` };
  const region = regionHere(s);
  const near = Object.values(FACTIONS).filter((f) => region && f.regions.includes(region));
  const f = shuffled(near, npc.id, (x) => x.id)[0];
  return f && { text: core(npc, "faction", f.name), intent: `ask:${f.name}` };
}

/** Everything of their own this player could ask them about, given what they've told so far. */
export function ownPoints(npc: Entity, p: Entity): Point[] {
  const told = relationship(npc, p)?.talk?.told ?? [];
  const story = npc.attrs?.backstory as Backstory | undefined;
  const role = npc.npc?.role ?? "";
  const own = factionOf(npc);
  const out: Point[] = [];
  if (story) {
    // Where a conversation has got to comes before anywhere else it could go.
    if (told.includes("story")) out.push(...chapter("origin", ORIGIN_TALK, /^was (.+) before the Collapse$/i.exec(story.past[0]?.replace(/\.$/, "") ?? "")?.[1], 72));
    if (told.includes("loss")) out.push(...chapter("loss", LOSS_TALK, lower(story.past[1]), 76));
    if (told.includes("want")) out.push(...chapter("want", WANT_TALK, story.wants[0], 71));
    if (told.includes("fear")) out.push(...chapter("fear", FEAR_TALK, story.fears[0], 74));
  }
  const profile = backgroundFor(npc, TEMPLATES[npc.template ?? ""]);
  const trade = TEMPLATES[npc.template ?? ""]?.asks ?? TRADE_TALK[npc.template ?? ""] ?? (profile ? [] : ROLE_TALK[role] ?? []);
  shuffled(trade.map((qa, i) => ({ qa, i })), npc.id, (x) => x.qa[0]).forEach(({ qa, i }, n) => out.push(of(`trade:${i}`, qa, 66 - n * 13)));
  if (profile) shuffled(profile.topics.map((qa, i) => ({ qa, i })), npc.id, x => x.qa[0]).forEach(({ qa, i }, n) => out.push({ ...of(`work:${profile.id}:${i}`, qa, 73 - n * 8), rotates: true }));
  if (profile && told.includes("loss")) {
    for (const [index, memory] of (profile.recollections ?? []).entries()) {
      if (memory.event !== story?.past[1]) continue;
      for (const [i, qa] of memory.followups.entries()) out.push(of(`memory:${profile.id}:${index}:${i}`, qa, 84 - i * 8));
    }
  }
  if (own) shuffled((MEMBER_TALK[own.id] ?? []).map((qa, i) => ({ qa, i })), npc.id, (x) => x.qa[0]).forEach(({ qa, i }, n) => out.push(of(`member:${i}`, qa, 60 - n * 14)));
  if (moralsOf(npc) !== "ruthless") shuffled(SMALL_TALK, npc.id, (x) => x.id).slice(0, TALK_POOL.small).forEach(({ id, qa }, n) => out.push(of(`small:${id}`, qa, 54 - n * 8)));
  return out;
}

/** Their answer to one of these. */
export function answer(s: AreaState, p: Entity, npc: Entity, point: Point): string {
  if (point.intent.startsWith("pt:encounter:")) noteEncounterHeard(s, npc, p, point.intent);
  if (point.rotates) return fresh(s, p, npc, point.says);
  if (point.intent === "pt:startover" || point.intent.startsWith("pt:friend:") || !point.now) {
    const rel = relationship(npc, p);
    const first = rel && !rel.talk?.asked?.[point.intent];
    if (rel && first && point.intent === "pt:startover") rel.opinion += TALK_POOL.startOver;
    return theirs(s, p, npc, point.intent.slice(3), point.says);
  }
  return fresh(s, p, npc, point.says);
}

/** How they open, when it isn't business: something about you, about now, or a line of their own. */
export function opening(s: AreaState, p: Entity, npc: Entity, own: readonly string[], now: number): string {
  const m = moment(s, now);
  const seen: string[] = [];
  const needs = p.needs;
  if (p.stats && p.stats.hp < p.stats.maxHp * 0.5) seen.push(...NOTICES.hurt);
  if (needs && needs.hunger >= 65) seen.push(...NOTICES.hungry);
  if (needs && needs.thirst >= 65) seen.push(...NOTICES.thirsty);
  if (needs && (needs.energy ?? 100) <= 25) seen.push(...NOTICES.tired);
  if (s.groupmatesHere(p).length >= 2) seen.push(...NOTICES.party);
  if (s.here().some((e) => e.npc?.owner === p.name)) seen.push(...NOTICES.beast);
  // What they can see is wrong with you comes first, once.
  const urgent = unheard(p, seen);
  if (urgent.length && !knows(npc, p)) return fresh(s, p, npc, urgent);
  const recent = encounterOpening(s, npc, p, now);
  if (recent) return recent;
  const about = OPENERS.filter((x) => fits(m, x.when)).flatMap((x) => x.says);
  // Something of their own to start with. After that, whatever the moment brings.
  const mine = unheard(p, own), left = [...mine, ...unheard(p, about)];
  if (mine.length && !knows(npc, p)) return fresh(s, p, npc, mine);
  return fresh(s, p, npc, left.length ? left : [...own, ...about]);
}

import { tideLine } from "./tides";
import { socialFriction } from "./social-friction";
import { currentConversationLines } from "./npc-context";
import { readyNpcFood } from "./npc-provisions";
import { CEASEFIRE, answerBattle, battleHere, battleWords, callTruce, fighting } from "./battles";
import { followUps, howTheyKnow, reportQuestion } from "./sightings";
import { hasWord, reportToTell, territoryAnswer, wordOf } from "./territory-talk";
import { reportsOf } from "./territory";
import { regionHere } from "./factions";
import { encounterLines, encountersOf } from "./encounters";
import { personalConversation, personalOptions } from "./personal-dialog";
import { ensureBackstory } from "./dialog";
import { backgroundFor } from "./npc-backgrounds";
/**
 * Conversations with anyone, and understanding what a player says in plain words.
 *
 * Authored characters (characters.ts) have hand-written trees, run by dialog.ts. Everyone else
 * gets a conversation built here from what is true about them: their history, what they need right
 * now, what they've seen, who else is in the room, and what the player looks like they need. The
 * replies on offer change as you talk, and people remember what they've told you.
 *
 * A player can always type instead of picking a number: "who are you?", "where can I find food?",
 * "I'll bring you some", with or without 'say'. hear() works out what was meant. Questions nothing
 * here can answer go to the game master, with an in-character shrug when it's offline.
 *
 * Aggressive people can be talked down: explain yourself, pay, or stare them out (PARLEY).
 */
import { ruinsNear } from "./ruins";
import { HOUR, MINUTE } from "./config";
import { CHARACTERS } from "./characters";
import { countSupplies, supplyBundle, supplyItems } from "./supplies";
import { TEMPLATES, wouldDo } from "./content";
import { CURRENCIES, balance, fmt, payoutCurrency } from "./currencies";
import { DEALS, dealsWith, makeDeal, owedNow, promiseFromSay, qtyName, templateFromWords } from "./deals";
import { NPC_NEEDS } from "./npc-needs";
import { characterFor, check, choose, discuss, handIn, logTalk, moreAbout, nameTo, optionLine, reportFrom, responseCue, showNode, type Backstory, type CharacterDef, type DialogState } from "./dialog";
import { aboutYou, gossipAnswer, isTalker, troubleNear } from "./gossip";
import { plainly } from "./naming";
import { partWith, type Parting } from "./leaving";
import { hearsay, remark } from "./word";
import { lookupArea } from "./bookmarks";
import { plain, t as mk } from "./markup";
import { doingLine, feel, moodWord, profileOf } from "./minds";
import { npcActivity } from "./npc-activity";
import { varyLine } from "./narration";
import { isPronounQuestion } from "./pronouns";
import { servicesOf } from "./npc-services";
import { practice, skillPower } from "./progression";
import { canSee } from "./stealth";
import { canOffer, objectivesMet, questLog, questStatus } from "./quests";
import { finishQuest, questHeld } from "./missions";
import { factionOf } from "./factions";
import { accused, answerKin, kinMeaning, rememberedGood } from "./kin";
import { answerScore, scoreOffer } from "./scores";
import { rumours, storyAsk } from "./story";
import { SOCIAL_RULES, attitudeOf, moralsOf, opinionOf, relationship, rememberConversation } from "./relationships";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import type { Entity, Relationship } from "./types";
import { hearTip, tipChoices, tipFrom, tipOffer, tipsFor } from "./tip-offs";
import { TALK_BACK, answerFrom, hearAnswer, noteQuestion, noticeOf, recalled, theirQuestion, waitingOn, yourChoices } from "./talk-back";
import { ASK_ABOUT } from "./talk-moments";
import { runReplies } from "./runs";
import { toneOf, type Tone } from "./tones";
import { tradeMissionReplies } from "./trade-missions";
import { opportunityReplies } from "./gm-opportunities";
import { answer, askedOf, core, factionPoint, fresh, momentPoints, noteAsked, opening, ownPoints, repeatable, shuffled, theirs, unheard, wording, hash, TALK_POOL, tradeOffer } from "./talk";
import { listName } from "./variety";
import { MANY, beatFor, farewell, reactionOf, reactionsTo } from "./manner";
import { tellings, voiceOf, type Voice } from "./voices";

export const TALK_RULES = {
  /** Most replies offered at once (besides goodbye), and how many of those can be new ones. */
  maxOptions: 5,
  fresh: 3,
  /** With somebody who's gone cool on you. */
  freshCool: 3,
  /** Game time before someone greets you afresh instead of carrying on. */
  freshAfter: 45 * MINUTE,
  /** Goodwill for showing an interest, and the most that talk alone can earn. */
  interest: 2,
  interestCap: 12,
  /** How well they must know you to share the hard parts. */
  closeTimes: 3,
  maxTold: 24,
  /** What they'd ask for when hungry enough (0-100). */
  hungryAt: 35,
};

/** Talking an aggressive person out of a fight. */
export const PARLEY = {
  /** How long they leave you be. */
  truce: HOUR,
  /** One attempt each this often. */
  retry: 20 * MINUTE,
  talkDc: 9,
  threatDc: 8,
  /** What a toll costs, in value units, times their greed. */
  toll: 14,
};

/** What a reply means. "ask:x" is a question about x; "cmd:x" is the same as typing x. */
type Intent = "who" | "home" | "family" | "occupation" | "story" | "loss" | "want" | "fear" | "news" | "need" | "how" | "doing" | "me" | "found" | "notfound"
  | "hello" | "thanks" | "sorry" | "yes" | "no" | "passing" | "threat" | "pay" | "bye" | `recollect:${string}` | `yours:${string}` | `tell:${string}` | `sure:${string}` | `kin:${string}` | `score:${string}` | `personal:${string}` | `bring:${string}` | `pt:${string}` | `ask:${string}` | `cmd:${string}` | `react:${string}` | `leave:${Parting}` | `battle:${string}`;

export interface Choice {
  text: string;
  intent: string;
  /** This player has asked this person that already. */
  asked?: boolean;
  /** What the mark beside it says, if its intent doesn't (tones.ts). */
  tone?: Tone;
}

const COMMAND = /^cmd:/;
const bareWords = (text: string) => text.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();

function record(npc: Entity, p: Entity): NonNullable<Relationship["talk"]> | undefined {
  const rel = relationship(npc, p);
  return rel ? (rel.talk ??= { times: 0, last: 0, told: [] }) : undefined;
}

/** "Harper (calm)", colored by how they feel about you. */
function speaker(npc: Entity, p: Entity, feeling = true): string {
  const mind = npc.npc?.mind;
  return `${mk(attitudeOf(npc, p) === "hostile" ? "hostile" : "friendly", capitalize(nameTo(p, characterFor(CHARACTERS, npc), npc.name)))}${mind && feeling ? ` (${moodWord(mind.mood)})` : ""}`;
}

/** Join spoken pieces into one quotation. Authored lines come with their own quotes, or with narration around them. */
function speech(...parts: (string | undefined)[]): string {
  const spoken: string[] = [];
  let tail = "";
  for (const part of parts) {
    const x = part?.trim();
    if (!x) continue;
    const whole = /^"([^"]*)"$/.exec(x);
    if (whole) spoken.push(whole[1]!);
    else if (x.includes("\"")) tail = x;
    else spoken.push(x);
  }
  const text = spoken.join(" ");
  return [text ? `"${text}"` : "", tail].filter(Boolean).join(" ");
}

// ---------- What they know and need ----------

/** Urgent needs take priority; other requests stay stable for the game day, including after reload. */
export function needOf(npc: Entity, now: number): { template: string; why: string };
export function needOf(npc: Entity, now: number, s: AreaState): { template: string; why: string } | undefined;
export function needOf(npc: Entity, now: number, s?: AreaState): { template: string; why: string } | undefined {
  const held = s?.held(npc.id);
  const missing = (template: string) => !held || countSupplies(held, template) < 1;
  if ((npc.npc?.mind?.hunger ?? 0) >= TALK_RULES.hungryAt && missing("canned_food") && !held?.some(readyNpcFood)) return { template: "canned_food", why: "I could use something ready to eat. I'm hungry." };
  if (npc.stats && npc.stats.hp < npc.stats.maxHp * 0.8 && missing("bandage")) return { template: "bandage", why: "I'm hurt. A clean dressing would help." };
  const needs = NPC_NEEDS.filter(need => missing(need.template) && (need.template !== "canned_food" || !held?.some(readyNpcFood)));
  if (!needs.length) return;
  const day = Math.floor(now / (24 * HOUR));
  let roll = hash(`${npc.id}:need:${day}`) % needs.reduce((total, need) => total + need.weight, 0);
  const need = needs.find(need => (roll -= need.weight) < 0)!;
  return { template: need.template, why: need.why[hash(`${npc.id}:${need.template}:why:${day}`) % need.why.length]! };
}

/** News, all of it true: what they've been through, who crossed them, and the state of the place. */
function news(s: AreaState, npc: Entity, p: Entity, now: number): string[] {
  const out: string[] = [];
  // Fights and hunts they saw that this player wasn't part of.
  const seen = encountersOf(npc, now).filter((m) => !m.players.includes(p.id));
  for (const m of seen.slice(-2).reverse()) out.push(encounterLines(npc, m, p, now)[1]!);
  for (const m of npc.npc?.mind?.memories ?? []) {
    const died = /^saw (.+) die$/.exec(m.text);
    const hurt = /^hurt by (.+)$/.exec(m.text);
    if (died && !seen.some((x) => plainly(x.subject.name) === plainly(died[1]!))) out.push(`I watched ${plainly(died[1]!)} die. It doesn't leave you.`);
    if (hurt && hurt[1] !== p.name) out.push(`${capitalize(plainly(hurt[1]!))} went for me. I haven't forgotten it.`);
  }
  for (const [id, rel] of Object.entries(npc.npc?.mind?.relationships ?? {})) {
    if (id === p.id) continue;
    const m = [...rel.memories].reverse().find((x) => x.kind === "attack" || x.kind === "gift" || x.kind === "saw");
    if (m?.kind === "attack") out.push(`If you run into ${rel.name}, watch yourself. They came at me.`);
    if (m?.kind === "gift") out.push(`${capitalize(rel.name)} did me a good turn the other day. There's still some decent people.`);
    if (m?.kind === "saw") out.push(`I ${plainly(m.text)}. With my own eyes.`);
  }
  // Who else is about, and what's said of them.
  for (const o of s.onlinePlayers()) {
    const said = o.id !== p.id && hearsay(npc, o, false, now, s);
    if (said) out.push(`${o.name}, over there? ${said}`);
  }
  if (s.fire && s.fire.until > now) out.push("Have you not noticed? The place is on fire.");
  else if (s.burntAt !== undefined && now - s.burntAt < 7 * 24 * HOUR) out.push("There was a fire through here not long ago. You can still smell it.");
  const lost = ruinsNear(s)[0];
  if (lost) out.push(`${capitalize(lost.b.name)}${lost.b.at ? ` over at ${lost.b.at}` : ""} burned right down. ${lost.ruin.by ? `They're saying it was ${lost.ruin.by}.` : "Nobody knows who left a fire going."}`);
  if (s.worldFlags.camp_pump_oiled) out.push("Word is the pump over at Camp Square has been oiled.");
  if (s.worldFlags.chapel_bell_repaired) out.push("I've heard the chapel bell has been repaired.");
  (s.area.spawns ?? []).forEach((sp, i) => {
    const left = s.populations[i];
    if (TEMPLATES[sp.template]?.npc?.role === "prey" && left !== undefined && left < sp.max * 0.4) out.push("Game's getting thin around here. Somebody's hunting it out.");
  });
  out.push(...rumours(s));
  const trouble = troubleNear(s);
  if (trouble) out.push([`Word is there's trouble at ${trouble}.`, `People have been keeping away from ${trouble}. I'd do the same.`, `I wouldn't go near ${trouble} just now, from what I'm told.`, `If you're heading toward ${trouble}, go carefully.`][hash(npc.id) % 4]!);
  if ((s.ground?.stream ?? 0) >= 1) out.push("The creeks are up. If your way crosses water, find another, or wait.");
  if ((s.ground?.snowCm ?? 0) >= s.config.ground.deepSnowCm) out.push("You feel every mile in this snow. I'm going nowhere till it thaws.");
  if (/storm|thunder|snow/i.test(s.weather?.condition ?? "")) out.push("Only this weather. It'll keep the sensible ones indoors.");
  return out;
}

// ---------- Opening and continuing ----------

function setDialog(s: AreaState, p: Entity, npc: Entity, choices: Choice[]): void {
  const before = p.attrs?.dialog as DialogState | undefined;
  (p.attrs ??= {}).dialog = { char: "", node: "", with: npc.id, area: s.area.id, at: s.now, since: before?.with === npc.id ? before.since : s.now, choices, log: before?.with === npc.id ? before.log : undefined } satisfies DialogState;
  s.touch(p);
}

function endDialog(s: AreaState, p: Entity): void {
  if (p.attrs?.dialog) { delete p.attrs.dialog; s.touch(p); }
}

function listChoices(choices: Choice[]): string {
  const cue = responseCue(choices.filter(c => ["passing", "pay", "threat"].includes(c.intent) || c.intent.startsWith("react:")).length);
  return [...(cue ? [cue] : []), ...choices.map((c, i) => `  ${optionLine(i + 1, c.text, c.asked, c.tone ?? toneOf(c.intent))}`), `  ${mk("opt", "0) Goodbye.")}`].join("\n");
}

/** The replies that make sense now. */
export function choicesFor(s: AreaState, p: Entity, npc: Entity, now: number): Choice[] {
  const kw = npc.keywords[0]!;
  const rel = relationship(npc, p);
  const told = rel?.talk?.told ?? [];
  const attitude = attitudeOf(npc, p, now);
  if (npc.npc?.temper === "aggressive" && attitude === "hostile") {
    if ((rel?.truceUntil ?? 0) > now) {
      return offer(npc, p, now, [
        { text: core(npc, "who", p.name), intent: "who", weight: 90 }, { text: core(npc, "want"), intent: "want", weight: 60 },
        ...ownPoints(npc, p),
      ], 4);
    }
    if (rel?.parleyAt !== undefined && now - rel.parleyAt < PARLEY.retry) return [];
    const toll = tollFor(s, p, npc);
    return [
      { text: "Easy. I'm only passing through.", intent: "passing" },
      ...(toll ? [{ text: `Take ${fmt(toll.currency, toll.amount)} and let me by.`, intent: "pay" }] : []),
      { text: "Walk away, or you'll regret it.", intent: "threat" },
    ];
  }
  // Business between the two of you comes first, whatever else there is.
  const first: Choice[] = [];
  if (rel?.talk?.sentTo && ((p.attrs?.visited as string[] | undefined) ?? []).includes(rel.talk.sentTo.id)) {
    first.push({ text: `I found ${rel.talk.sentTo.name}. Thanks.`, intent: "found" }, { text: `${rel.talk.sentTo.name} was a bust.`, intent: "notfound" });
  }
  // You said you'd bring something, and here it is.
  for (const x of owedNow(s, npc, p)) {
    const what = x.qty > 1 ? qtyName(x.items[0]!.template!, x.qty) : x.items[0]!.name;
    first.push({ text: x.deal.kind === "debt" ? `Here's ${what}. That's what I owe you.` : `Here's ${what}, as promised.`, intent: `cmd:${x.run}` });
  }
  first.push(...opportunityReplies(npc, p, now), ...tradeMissionReplies(s, npc, p, now), ...runReplies(s, npc, p, now));
  const moments = momentPoints(s, p, npc, now);
  // They might not like you, and still like your money.
  const trade = tradeOffer(npc, p, now, s), dealing: Offer[] = trade ? [{ ...trade, weight: 130 }] : [];
  if (attitude === "hostile") {
    // Someone this set against you isn't going to chat.
    return [...first, ...offer(npc, p, now, [
      ...dealing, ...moments.filter((x) => x.intent === "pt:now:wrong"),
      { text: wording(npc, "sorry", ["I'm sorry.", "I was wrong. I'm sorry.", "I shouldn't have done it."]), intent: "sorry", weight: 70 },
      { text: core(npc, "news"), intent: "news", weight: 20 },
    ], TALK_RULES.freshCool)];
  }
  const cool = opinionOf(npc, p, now) <= TALK_POOL.cool;
  const pool: Offer[] = [...dealing, ...moments];
  const report = reportToTell(npc, p, now);
  if (report) pool.push({ text: reportQuestion(npc, report), intent: "ask:field reports", weight: 122 });
  // What the player has seen that this person hasn't heard about.
  const tip = tipOffer(s, p, npc, now);
  if (tip) pool.push({ ...tip, weight: 113 });
  const add = (text: string, intent: Intent, weight: number) => { pool.push({ text, intent, weight }); };
  const score = scoreOffer(s, p, npc, now);
  if (score) pool.push({ ...score, weight: 104 });
  if (servicesOf(npc).length) add(core(npc, "services"), `cmd:services ${kw}`, 112);
  // What the player looks like they need.
  const needs = p.needs;
  if (needs && needs.thirst >= 50) add("Where can I get water?", "ask:water", 118);
  if (needs && needs.hunger >= 50) add("Where can I find food?", "ask:food", 116);
  if (p.stats && p.stats.hp < p.stats.maxHp * 0.6) add("I'm hurt. Is there any medicine around?", "ask:medicine", 119);
  if (needs && (needs.energy ?? 100) <= 30) add("Is there anywhere safe to sleep?", "ask:shelter", 117);
  add(core(npc, "who", p.name), "who", 100);
  add(core(npc, "news"), "news", 58);
  // Which way round people ask about the place depends on who they're asking.
  shuffled(ASK_ABOUT, npc.id, ([topic]) => topic).slice(0, cool ? 1 : 3).forEach(([topic, asks], i) => {
    if (!pool.some((x) => x.intent === `ask:${topic}`)) add(wording(npc, topic, asks), `ask:${topic}`, 56 - i * 14);
  });
  const own = ownPoints(npc, p);
  if (cool) pool.push(...own.filter((x) => x.intent.startsWith("pt:trade:")).slice(0, 1));
  else {
    // Getting to know them, a step at a time.
    const close = attitude === "friendly" || (rel?.talk?.times ?? 0) >= TALK_RULES.closeTimes;
    // Only what they'd have an answer to.
    const story = npc.attrs?.backstory as Backstory | undefined;
    const known = (part: "past" | "wants" | "fears", i: number) => !story || !!story[part]?.[i];
    if (told.includes("who")) {
      if (known("past", 0)) add(core(npc, "story"), "story", 78);
      if (known("wants", 0) && (told.includes("story") || !known("past", 0))) add(core(npc, "want"), "want", 66);
      if (known("past", 1) && close && told.includes("story")) add(core(npc, "loss"), "loss", 75);
      if (known("fears", 0) && close && told.includes("want")) add(core(npc, "fear"), "fear", 64);
    }
    pool.push(...own.filter(x => !x.intent.startsWith("pt:small:")), ...personalOptions(s, p, npc, now)
      .sort((a, b) => Number(a.asked) - Number(b.asked) || b.weight - a.weight).slice(0, 1));
    if (!dealsWith(npc, p).some((d) => d.kind === "promise")) add(core(npc, attitude === "friendly" ? "needfriend" : "need"), "need", 62);
    const side = factionPoint(s, npc);
    if (side) add(side.text, side.intent as Intent, factionOf(npc) ? 68 : 46);
    const activity = npcActivity(s, npc, now);
    if (activity) add(activity.question, "doing", 90);
    else if (npc.npc?.mind?.goal) add(core(npc, "doing"), "doing", 36);
    if (p.player?.deeds?.length) add(core(npc, "me"), "me", 44);
    const other = s.here().find((e) => e.id !== npc.id && e.id !== p.id && isTalker(e) && isAlive(e) && canSee(s, p, e, now));
    if (other) add(core(npc, "other", other.name), `ask:${other.name}`, 48);
  }
  return [...first, ...offer(npc, p, now, pool, cool ? TALK_RULES.freshCool : TALK_RULES.fresh)].slice(0, TALK_RULES.maxOptions);
}

type Offer = Choice & { weight: number };

/** The few that come to mind with this person: what hasn't been asked, then the last things that were. */
function offer(npc: Entity, p: Entity, now: number, pool: Offer[], most: number): Choice[] {
  const seen = new Set<string>();
  const all = pool.filter((x) => !seen.has(x.intent) && !!seen.add(x.intent))
    .map((x) => ({ ...x, asked: x.asked ?? (!COMMAND.test(x.intent) && !repeatable(x.text) && x.intent !== "sorry" && askedOf(npc, p, x.intent, now)), weight: x.weight + hash(`${npc.id}:${x.intent}`) % 16 }));
  // Business doesn't use up the questions.
  const business = all.filter((x) => COMMAND.test(x.intent)).sort((a, b) => b.weight - a.weight);
  const news = [...business, ...all.filter((x) => !x.asked && !COMMAND.test(x.intent)).sort((a, b) => b.weight - a.weight).slice(0, most)];
  const when = relationship(npc, p)?.talk?.asked ?? {};
  const old = all.filter((x) => x.asked).sort((a, b) => (when[b.intent] ?? 0) - (when[a.intent] ?? 0)).slice(0, Math.max(0, TALK_RULES.maxOptions - news.length));
  return [...news, ...old].map(({ text, intent, asked }) => (asked ? { text, intent, asked } : { text, intent }));
}

/** Say something and offer the next replies. */
function reply(s: AreaState, p: Entity, npc: Entity, now: number, line: string | undefined, choices = choicesFor(s, p, npc, now), beat?: string): Out {
  const out = new Out();
  // "Emil looks away. "I had a family..."" in place of "Emil (calm): ..."
  const who = beat ? `${speaker(npc, p, false)} ${beat}` : `${speaker(npc, p)}:`;
  if (!choices.length) {
    endDialog(s, p); // Nothing more to say to each other.
    return line ? out.to(p.id, `${who} ${line}`) : out;
  }
  setDialog(s, p, npc, choices);
  if (line) logTalk(p, `${npc.name}: ${line}`);
  return out.to(p.id, `${line ? `${who} ${line}\n` : ""}${listChoices(choices)}`);
}

/** They ask the player something, with the answers to pick from. Business can still go ahead of it. */
function asks(s: AreaState, p: Entity, npc: Entity, id: string, line: string, now: number, beat?: string): Out {
  noteQuestion(s, p, npc, id, now);
  const rest = choicesFor(s, p, npc, now), mine = yourChoices(s, npc, p, id, now);
  // A remark on how you look needn't be answered before you've asked their name.
  if (id.startsWith("notice-")) {
    const room = mine.some((x) => x.text.endsWith("?")) ? rest.filter((c) => !/^ask:(?:water|food|medicine|shelter)$/.test(c.intent)) : rest;
    return reply(s, p, npc, now, line, [...mine, ...room].slice(0, TALK_RULES.maxOptions + 1), beat);
  }
  return reply(s, p, npc, now, line, [...mine, ...rest.filter((c) => COMMAND.test(c.intent)).slice(0, 2)], beat);
}

/** What they've said, and then, now and again, something they'd like to know in return. */
function sayAndAsk(s: AreaState, p: Entity, npc: Entity, now: number, intent: string, line: string, beat?: string, reactions: Choice[] = []): Out {
  // After something hard it's your turn to say something, not theirs to ask.
  const hard = intent === "loss" || intent === "fear";
  const back = hard && reactions.length ? undefined : theirQuestion(s, p, npc, intent, now);
  if (back) return asks(s, p, npc, back.q.id, speech(line, back.line), now, beat);
  return reply(s, p, npc, now, line, reactions.length ? [...reactions, ...choicesFor(s, p, npc, now)].slice(0, TALK_RULES.maxOptions) : undefined, beat);
}

/** Somebody they hardly know, several questions in. They say so once. */
function manyAsked(s: AreaState, p: Entity, npc: Entity, now: number): string | undefined {
  const rec = record(npc, p), since = (p.attrs?.dialog as DialogState | undefined)?.since ?? now;
  if (!rec || hash(`${npc.id}:many`) % MANY.odds || rec.told.includes("many") || rec.times > 1 || attitudeOf(npc, p, now) !== "neutral") return undefined;
  if (Object.values(rec.asked ?? {}).filter((at) => at >= since).length !== MANY.after) return undefined;
  rec.told = [...rec.told, "many"].slice(-TALK_RULES.maxTold);
  return fresh(s, p, npc, MANY.says);
}

/** 'talk <someone>' for anyone without an authored character. */
export function talkWith(s: AreaState, p: Entity, npc: Entity, now: number): Out {
  const battle = battleWords(s, p, npc, now);
  if (battle) return reply(s, p, npc, now, speech(battle.line), battle.choices);
  if (ensureBackstory(npc)) s.touch(npc);
  const before = relationship(npc, p)?.talk;
  const known = !!before && before.times > 0;
  const lately = !before || now - before.last >= TALK_RULES.freshAfter;
  rememberConversation(s, npc, p, now);
  const rec = record(npc, p)!;
  if (lately) rec.times++;
  rec.last = now;
  if (lately && npc.npc?.mind) feel(s, npc, s.config.minds.moodChat, `talked with ${p.name}`, now);
  s.touch(npc);

  const out = quests(s, p, npc, now);
  if (out) return out;
  const voice = voiceOf(npc);
  const template = TEMPLATES[npc.template ?? ""], base = template?.npc;
  // Opted-in authored catalogs supersede lines copied into old saves. Other NPCs
  // retain their individual dialogue, including custom or generated lines.
  const saved = template?.attrs?.catalogTalk ? [] : npc.npc?.talk ?? [];
  const own = [...new Set([...(base?.talkIn?.[s.area.zone ?? ""] ?? []), ...saved, ...(base?.talk ?? [])])];
  const hostile = attitudeOf(npc, p, now) === "hostile";
  const welcome = known && lately && !hostile ? fresh(s, p, npc, voice.back).replace(/\{name\}/g, p.name) : undefined;
  const asked = rec.sentTo && ((p.attrs?.visited as string[] | undefined) ?? []).includes(rec.sentTo.id) ? `Did you find ${rec.sentTo.name} all right?` : undefined;
  const heard = remark(s, npc, p, now);
  const memory = rec.recollection;
  const callback = lately && !hostile && !heard && !asked && memory?.response && !memory.recalled
    && ownPoints(npc, p).some(point => point.intent === memory.key)
    && !currentConversationLines(s, npc, p, now).length
    ? memory.response === "listen" ? "I appreciated you listening last time. Some things are easier to talk about once you've started."
      : memory.response === "help" ? "You offered to help when we last talked. I appreciated that."
      : "Last time, you didn't want to hear about my past. Let's stick to what you need today."
    : undefined;
  if (callback) { memory!.recalled = true; s.touch(npc); }
  const aboutYou = known && lately && !hostile && !heard && !asked && !callback ? recalled(s, p, npc, now) : undefined;
  // Somebody they know, or a lull in the talk: their turn to ask.
  // With something to follow it, a greeting doesn't also ask "How have you been?" and not wait to hear.
  const hail = (next: string | undefined) => (welcome && next ? welcome.replace(/(?<=[.!]) [^.!?]*\?$/, "") : welcome);
  const wonders = known && !hostile && !heard && !asked && !callback && !aboutYou ? theirQuestion(s, p, npc, undefined, now) : undefined;
  if (wonders) return asks(s, p, npc, wonders.q.id, speech(hail(wonders.line), wonders.line), now);
  const spared = hostile && !heard && (relationship(npc, p)?.truceUntil ?? 0) > now ? rememberedGood(s, p, npc, now) : undefined;
  const line = heard || (asked && lately) ? undefined : spared ? spared : hostile && npc.npc?.temper !== "aggressive"
    ? fresh(s, p, npc, ["Say what you came to say. Keep it brief.", "What do you want from me?", "We can talk. That doesn't mean we're on good terms."])
    : callback ?? aboutYou ?? (lately ? storyAsk(s, p, npc) : undefined) ?? opening(s, p, npc, own, now);
  const more = !line && !asked && !heard ? fresh(s, p, npc, voice.more) : undefined;
  // Someone new gets a look before the first words.
  const intro = !known ? `${firstLook(npc)}\n` : "";
  const next = heard || (asked && lately ? asked : undefined) || line || more;
  const spoken = speech(hail(next), heard, asked && lately ? asked : undefined, welcome ? line?.replace(/^(")?(?:Hello|Hi|Hey)[.!] (?=\S)/, "$1") : line, more);
  const notice = noticeOf(line);
  const res = notice ? asks(s, p, npc, `notice-${notice}`, spoken, now) : reply(s, p, npc, now, spoken);
  if (intro) res.messages[0]!.text = intro + res.messages[0]!.text;
  return res;
}

function firstLook(npc: Entity): string {
  const goal = npc.npc?.mind?.goal?.kind;
  const doing: Partial<Record<string, string>> = {
    rest: "is resting, but looks up", eat: "is halfway through a mouthful", scavenge: "stops picking through the wreckage",
    trade: "looks up from their wares", patrol: "stops and faces you", go_home: "pauses, one eye on the way home", flee: "is looking for a way out",
  };
  return mk("note", `${capitalize(listName(npc))}${npc.attrs?.title ? "," : ""} ${doing[goal ?? ""] ?? (npc.npc?.temper === "aggressive" ? "looks you up and down" : "turns to you")}.`);
}

/** Quest business comes before small talk: turn in, remind, or offer. */
function quests(s: AreaState, p: Entity, npc: Entity, now: number): Out | undefined {
  const ids = (npc.attrs?.quests as string[] | undefined) ?? [];
  const log = questLog(p);
  for (const id of ids) {
    const def = s.quests[id];
    const prog = log[id];
    if (!def || !prog || prog.done) continue;
    const have = questHeld(s, p, def);
    if (!objectivesMet(def, prog, have)) return reply(s, p, npc, now, undefined).prepend(p.id, questStatus(def, prog, have).join("\n"));
    return finishQuest(s, p, def, now).merge(reply(s, p, npc, now, undefined));
  }
  for (const id of ids) {
    const def = s.quests[id];
    if (!def || !canOffer(def, p, s.worldFlags)) continue;
    (p.attrs ??= {}).offered = id;
    const choices: Choice[] = [{ text: "I'll do it.", intent: "cmd:accept" }, ...choicesFor(s, p, npc, now).slice(0, TALK_RULES.maxOptions - 1)];
    return reply(s, p, npc, now, undefined, choices).prepend(p.id, def.offer);
  }
  return undefined;
}

// ---------- Answering ----------

/** Things about themselves worth goodwill the first time you ask. */
const PERSONAL = ["who", "story", "loss", "want", "fear"];

/** Taking an interest in somebody is worth a little, up to a point. */
function interested(npc: Entity, p: Entity, by: number): void {
  const rel = relationship(npc, p);
  if (rel && rel.opinion < TALK_RULES.interestCap) rel.opinion = Math.min(TALK_RULES.interestCap, rel.opinion + by);
}

function tell(s: AreaState, npc: Entity, p: Entity, key: string): boolean {
  const rec = record(npc, p);
  if (!rec) return false;
  const again = rec.told.includes(key);
  rec.told = [...rec.told.filter((x) => x !== key), key].slice(-TALK_RULES.maxTold);
  if (!again && PERSONAL.includes(key)) interested(npc, p, TALK_RULES.interest);
  s.touch(npc);
  return again;
}

function respond(s: AreaState, p: Entity, npc: Entity, intent: Intent, now: number, raw = ""): Out {
  if (ensureBackstory(npc)) s.touch(npc);
  if (fighting(npc) && intent !== "bye") {
    const r = answerBattle(s, p, npc, intent.startsWith("battle:") ? intent : CEASEFIRE.test(raw) ? "battle:stop" : "battle:why", now);
    if (r?.out && !r.talk) endDialog(s, p);
    if (r) return (r.out ?? new Out()).merge(r.talk ? reply(s, p, npc, now, speech(r.talk.line), r.talk.choices) : new Out());
  }
  if (intent.startsWith("battle:")) return reply(s, p, npc, now, undefined);
  if (intent === "news" && reportToTell(npc, p, now) || intent === "ask:field reports" || /^(?:ask:)?(?:patrols?|scouts?|raiders?|hostile activity|field reports?|rumou?rs?|territory)$/.test(intent) || /^(?:ask:)?danger$/.test(intent) && hasWord(npc, p, now)) {
    if (attitudeOf(npc, p, now) === "hostile") return territoryAnswer(s, p, npc, now).merge(reply(s, p, npc, now, undefined));
    const out = new Out(), { line, report } = wordOf(s, p, npc, now, out);
    const rest = choicesFor(s, p, npc, now), next = report ? followUps(npc, report, regionHere(s)).filter((x) => !rest.some((c) => c.intent === x.intent)) : [];
    return reply(s, p, npc, now, speech(line), [...next, ...rest].slice(0, TALK_RULES.maxOptions)).merge(out);
  }
  if (intent.startsWith("sure:")) {
    const report = reportsOf(npc)[intent.slice(5)];
    const rest = choicesFor(s, p, npc, now), next = report ? followUps(npc, report, regionHere(s)).filter((x) => x.intent !== intent && !rest.some((c) => c.intent === x.intent)) : [];
    return reply(s, p, npc, now, report && speech(howTheyKnow(s, npc, p, report, now)), [...next, ...rest].slice(0, TALK_RULES.maxOptions));
  }
  if (intent.startsWith("personal:")) return personalConversation(s, p, npc, intent, now);
  if (intent.startsWith("tell:")) return passOn(s, p, npc, intent, now);
  if (intent.startsWith("kin:") || intent.startsWith("score:")) return aboutFamily(s, p, npc, intent, now);
  const family = kinMeaning(p, intent, raw);
  if (family) return aboutFamily(s, p, npc, family, now);
  if (intent.startsWith("yours:")) return answered(s, p, npc, intent, now);
  const voice = voiceOf(npc);
  const attitude = attitudeOf(npc, p, now);
  const story = npc.attrs?.backstory as Backstory | undefined;
  const say = (...parts: (string | undefined)[]) => {
    const line = speech(...parts);
    const state = p.attrs?.dialog as DialogState | undefined;
    const character = state?.char && CHARACTERS[state.char];
    if (character && state) {
      logTalk(p, `${npc.name}: ${line}`);
      return new Out().to(p.id, `${speaker(npc, p)}: ${line}`).merge(showNode(s, p, character, npc, state.node, true));
    }
    return sayAndAsk(s, p, npc, now, intent, line);
  };
  const first = !askedOf(npc, p, intent, now);
  /** The same, for things about themselves: with a pause before it, sometimes, and room for you to say something back. */
  const confide = (...parts: (string | undefined)[]) => characterFor(CHARACTERS, npc) ? say(...parts) : sayAndAsk(s, p, npc, now, intent, speech(...parts), first ? beatFor(npc, intent, hash) : undefined, first ? reactionsTo(npc, intent, wording) : []);
  const v = (key: keyof Omit<typeof voice, "note">) => fresh(s, p, npc, voice[key]).replace(/\{name\}/g, p.name);
  const aggressive = npc.npc?.temper === "aggressive" && attitude === "hostile";
  const askedAlready = askedOf(npc, p, intent, now);
  if (intent.startsWith("recollect:")) {
    const [, response, key] = /^recollect:(listen|help|dismiss):(.+)$/.exec(intent) ?? [];
    const memory = record(npc, p)?.recollection;
    if (!memory || memory.response || memory.key !== key || !ownPoints(npc, p).some(point => point.intent === key)) return say("Let's leave that where it is.");
    if (attitude === "hostile") return say("I've said enough. Leave it.");
    memory.response = response as "listen" | "help" | "dismiss";
    s.touch(npc);
    if (response === "help") return respond(s, p, npc, "need", now);
    if (response === "dismiss") {
      const reaction = socialFriction(s, p, npc, now, { key: `recollection:${key}`, text: raw || "That doesn't matter to me.", severity: 2, delta: -4 });
      return reaction.ended ? reaction.out : reaction.out.merge(say("All right. I won't go into it again."));
    }
    interested(npc, p, 2);
    return say(fresh(s, p, npc, ["Thanks for hearing me out. I don't always find it easy to explain.", "I'm glad you let me finish. It still matters to me.", "Thanks. It helps to have someone listen."]));
  }
  if (intent.startsWith("react:")) {
    const said = reactionOf(intent);
    if (!said || attitude === "hostile") return say(v("more"));
    const line = fresh(s, p, npc, said.says);
    if (said.worth > 0) interested(npc, p, said.worth);
    else {
      const reaction = socialFriction(s, p, npc, now, { key: intent, text: raw || said.text[0]!, severity: 1, delta: said.worth });
      return reaction.ended ? reaction.out : reaction.out.merge(say(line));
    }
    return say(line);
  }
  const point = intent.startsWith("pt:") ? [...momentPoints(s, p, npc, now), ...ownPoints(npc, p)].find((x) => x.intent === intent) : undefined;
  const line = point && answer(s, p, npc, point);
  if (!intent.startsWith("bring:")) noteAsked(s, npc, p, intent, now);
  if (intent.startsWith("pt:")) {
    if (!line) return say(v("more")); // The moment's gone.
    if (intent.startsWith("pt:memory:") && attitude === "hostile") return say("I've said enough. Leave it.");
    if (!askedAlready && !point!.now) interested(npc, p, 1);
    if (intent.startsWith("pt:memory:")) {
      const rec = record(npc, p)!;
      if (rec.recollection?.key !== intent) rec.recollection = { key: intent };
      s.touch(npc);
      if (!rec.recollection.response) return reply(s, p, npc, now, speech(line), [
        { text: "Thanks for telling me. I'm listening.", intent: `recollect:listen:${intent}` },
        { text: "Is there anything I can help you with now?", intent: `recollect:help:${intent}` },
        { text: "That doesn't matter to me.", intent: `recollect:dismiss:${intent}` },
      ]);
    }
    return confide(askedAlready && !point!.now ? v("repeat") : point!.now ? undefined : manyAsked(s, p, npc, now), line);
  }

  if (intent === "home" || intent === "family" || intent === "occupation") {
    if (attitude === "hostile") return say("I'm not telling you about my life.");
    const close = attitude === "friendly" || (record(npc, p)?.times ?? 0) >= TALK_RULES.closeTimes;
    if (intent !== "occupation" && !close) return say(intent === "family" ? "My family's private. I don't know you well enough for that." : "I'd rather not say where I come from until I know you better.");
    const authored = Object.values(CHARACTERS).find(c => npc.template && c.appliesTo.templates?.includes(npc.template))?.backstory;
    const facts = authored?.summary === story?.summary ? { ...authored, ...story } : story;
    tell(s, npc, p, intent);
    if (intent === "occupation") {
      tell(s, npc, p, "who");
      return say(facts?.occupation ?? whoLine(npc, voice, s, p));
    }
    if (intent === "family") return say(facts?.family ?? "I'd rather keep my family out of this. Some things I keep to myself.");
    if (facts?.origin) return say(facts.origin);
    const home = npc.npc?.mind?.home;
    const place = home === s.area.id ? s.area : home ? lookupArea(home) : undefined;
    return say(place ? `I keep my old home to myself. These days, I'm based at ${place.name}.` : "I'd rather not get into where I grew up. We can talk about how I learned my work, if you like.");
  }

  if (intent === "passing" || intent === "threat" || intent === "pay") {
    if (aggressive) return parley(s, p, npc, intent, now);
    if (intent === "threat") {
      const reaction = socialFriction(s, p, npc, now, { key: "spoken:threat", text: raw || "Walk away, or you'll regret it.", severity: 3, delta: -6, threat: true });
      return reaction.ended ? reaction.out : reaction.out.merge(say("Choose your next words carefully."));
    }
    return say(intent === "pay" ? "Keep it. You'll need it more than me." : "Then pass. Nobody's stopping you.");
  }
  if (intent === "bye") {
    const cold = attitude === "hostile" || accused(p);
    endDialog(s, p);
    return new Out().to(p.id, cold ? `${capitalize(npc.name)} watches you go.` : `${speaker(npc, p)}: ${speech(fresh(s, p, npc, farewell(s, p, npc, now, (t) => TEMPLATES[t]?.name.replace(/^(?:an?|the|some) /, "")) ?? []) || v("bye"))}`);
  }
  if (PERSONAL.includes(intent)) {
    if (attitude === "hostile" && !(aggressive && (relationship(npc, p)?.truceUntil ?? 0) > now)) return say("I've got nothing to say to you.");
    const close = attitude === "friendly" || (relationship(npc, p)?.talk?.times ?? 0) >= TALK_RULES.closeTimes;
    if ((intent === "loss" || intent === "fear") && !close) return say(v("notYet"));
    const text = intent === "who" ? whoLine(npc, voice, s, p)
      : intent === "story" ? story?.past[0] && theirs(s, p, npc, "told:story", tellings(story.past[0]))
      : intent === "loss" ? story?.past[1] && theirs(s, p, npc, "told:loss", tellings(story.past[1]))
      : intent === "want" ? story?.wants[0] && theirs(s, p, npc, "told:want", tellings(story.wants[0]))
      : story?.fears[0] && theirs(s, p, npc, "told:fear", tellings(story.fears[0]));
    if (!text) return say(v("shrug"));
    const again = tell(s, npc, p, intent);
    return confide(again ? v("repeat") : intent === "who" ? undefined : manyAsked(s, p, npc, now), text);
  }
  switch (intent) {
    case "hello": return say(attitude === "hostile" ? "What?" : attitude === "friendly" ? `Hello, ${p.name}.` : "Hello.", v("more"));
    case "how": {
      const current = currentConversationLines(s, npc, p, now);
      if (current.length) return say(fresh(s, p, npc, current));
      const mood = npc.npc?.mind?.mood ?? 0;
      const hungry = (npc.npc?.mind?.hunger ?? 0) >= 60;
      return say(fresh(s, p, npc, hungry ? ["Hungry.", "Hungry, mostly.", "I'll be better once I've eaten.", "Hungry. I keep thinking about food, and then I lose track of what people are saying to me. Sorry. What was it?"]
        : mood < -20 ? ["Not great.", "Bad day. Leave it at that.", "Not very well. I'd rather not get into it.", "I've been better. I don't want to go on about it, but thanks for asking.", "It's been one thing after another, to be honest. I'm trying to just get to the end of today."]
        : mood < 15 ? ["Getting by.", "Not bad.", "All right. Tired.", "I've had better days, but I'm managing.", "I'm doing okay. It's nice to stop and talk.", "Oh, you know. I slept badly, my feet hurt, and I've still got things to do. But I'm all right."]
        : ["Good.", "Good, actually. Thanks.", "I'm in a good mood today. Don't ask me why.", "Pretty well. I keep waiting for something to go wrong, and it hasn't yet.", "Really good, as it happens. I woke up and nothing hurt. I didn't know what to do with myself."]),
        attitude === "friendly" ? "How are you holding up?" : undefined);
    }
    case "doing": return say(doingLine(s, npc, now) ?? "Nothing urgent. I've got time to talk.");
    case "thanks": return say(attitude === "hostile" ? "Hm." : fresh(s, p, npc, ["Sure.", "Any time.", "No trouble.", "You're welcome.", "Oh, it's nothing. I'm happy to help."]));
    case "sorry": {
      socialFriction(s, p, npc, now, { key: "spoken:sorry", text: "I'm sorry.", severity: -2 });
      // Meaning it counts for something, once.
      if (!askedAlready && opinionOf(npc, p, now) < 0) relationship(npc, p)!.opinion += TALK_POOL.startOver;
      return say(attitude === "hostile" ? fresh(s, p, npc, ["It'll take more than an apology.", "I don't want to talk about it right now.", "I've heard you. I still need some distance."])
        : fresh(s, p, npc, ["All right. Thank you for saying so.", "I appreciate the apology.", "Let's leave it there for now."]));
    }
    case "me": return say(aboutYou(s, npc, p, now));
    case "yes":
      if (p.attrs?.offered) return respond(s, p, npc, "cmd:accept", now);
      return say("Good.", v("more"));
    case "no": return say("All right.", v("more"));
    case "found": case "notfound": {
      const rec = record(npc, p);
      const place = rec?.sentTo?.name;
      if (rec) delete rec.sentTo;
      if (!place) return say(v("more"));
      if (intent === "found") {
        feel(s, npc, 5, `${p.name} thanked me for directions`, now);
        const rel = relationship(npc, p)!;
        rel.opinion = Math.min(100, rel.opinion + 3);
        return say(v("thanks"));
      }
      return say(`I'm sorry the directions to ${place} didn't help.`);
    }
    case "news": {
      if (attitude === "hostile") return say("News? You're the news. Move along.");
      const heard = news(s, npc, p, now);
      const left = unheard(p, heard);
      return say(fresh(s, p, npc, left.length ? left : heard.length
        ? ["Nothing new.", "Only what I've told you.", "You know as much as I do.", "That's really all I've got. If I hear anything else, I'll tell you."]
        : ["Nothing.", "It's been quiet.", "No news from me, I'm afraid.", "I haven't heard a thing. You're the first person who's stopped to talk in a while.", "Nothing lately. Which is good, I suppose. I can't remember the last time news was good."]));
    }
    case "need": {
      if (attitude === "hostile") return say("From you? No.");
      const open = dealsWith(npc, p).find((d) => d.kind !== "favour");
      if (open) return say(`You already said you'd ${open.kind === "debt" ? open.text.replace(/^pay me/, "pay me") : open.text}. That'll do for now.`);
      const need = needOf(npc, now, s);
      if (!need) return say("I'm all right for supplies just now. Thanks for offering.");
      const item = TEMPLATES[need.template]!;
      tell(s, npc, p, "need");
      const available = supplyItems(s.held(p.id), need.template)[0];
      const qty = available ? Math.min(available.item?.qty ?? 1, supplyBundle(need.template, available.template!)) : 0;
      const alternatives = need.template === "firewood" ? "A plank works too, or ten small sticks for each armful."
        : wouldDo(need.template).length > 1 ? `I can also use ${wouldDo(need.template).slice(1, 4).map(t => TEMPLATES[t]!.name).join(" or ")}.` : "";
      const rest = choicesFor(s, p, npc, now).filter((c) => c.intent !== "need");
      const offer: Choice[] = [
        ...(available ? [{ text: `Here, take ${qty === 1 ? available.name : qtyName(available.template!, qty)}.`, intent: `cmd:give ${qty} #${available.id} to #${npc.id}` }] : []),
        { text: `I'll bring you ${item.name}.`, intent: `bring:${need.template}` },
      ];
      return reply(s, p, npc, now, speech(need.why, alternatives, fresh(s, p, npc, ["{it} would help.", "Could you bring me {it}?", "I could use {it}, if you find any.", "If you come across {it}, would you think of me?", "So if you ever see {it} and you've got room in your bag, I'd be really grateful."]).replace(/^\{it\}/, capitalize(item.name)).replace("{it}", item.name)), [...offer, ...rest].slice(0, TALK_RULES.maxOptions));
    }
  }
  if (intent.startsWith("bring:")) {
    const template = intent.slice(6);
    const deal = makeDeal(s, npc, p, { kind: "promise", template, qty: 1, hours: DEALS.errandHours }, now);
    if (typeof deal === "string") return say(deal === "already agreed" ? "You already offered. I'll keep an eye out for you." : "Let's finish what we agreed on first.");
    const out = say(v("thanks"), fresh(s, p, npc, ["This week, if you can.", "By the end of the week? I'll look out for you.", "I'll need it within the week, though. Is that all right? I know it's a lot to ask."]));
    return out.event({ type: "deal", at: now, actor: p.id, target: npc.id, text: `${p.name} promised to ${deal.text.replace(/\bme\b/, npc.name)}` });
  }
  // A question about something.
  const topic = intent.startsWith("ask:") ? intent.slice(4) : raw;
  return askAbout(s, p, npc, topic, now, raw || topic);
}

/** What they say next, and back to the replies there were: a written character's own, or the usual ones. */
function carryOn(s: AreaState, p: Entity, npc: Entity, line: string | undefined, now: number): Out {
  const char = characterFor(CHARACTERS, npc);
  if (!char) return reply(s, p, npc, now, line);
  const out = new Out();
  if (line) {
    logTalk(p, `${npc.name}: ${line}`);
    out.to(p.id, `${speaker(npc, p)}: ${line}`);
  }
  return out.merge(showNode(s, p, char, npc, char.start, true));
}

/** The player tells them about somebody they've seen. With more than one thing to tell, it goes on until they're done. */
function passOn(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): Out {
  if (intent === "tell:done") return carryOn(s, p, npc, speech(fresh(s, p, npc, ["Thank you. It helps to know.", "I'm glad you told me.", "All right. Keep your eyes open out there."])), now);
  if (intent === "tell:more") {
    const tips = tipsFor(s, p, npc, now);
    if (!tips.length) return carryOn(s, p, npc, speech("I think I've heard it already. Thank you, though."), now);
    return reply(s, p, npc, now, speech(fresh(s, p, npc, ["Go on. What did you see?", "I'd like to hear it.", "Tell me."])), tipChoices(tips));
  }
  record(npc, p);
  const heard = hearTip(s, p, npc, intent, now);
  if (!heard) return carryOn(s, p, npc, speech("I'd heard. Thank you, though."), now);
  interested(npc, p, TALK_RULES.interest);
  return (heard.more.length ? reply(s, p, npc, now, speech(heard.line), tipChoices(heard.more)) : carryOn(s, p, npc, speech(heard.line), now)).merge(heard.out);
}

/** What the player says to somebody whose family they've hurt, or helped (kin.ts). */
function aboutFamily(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): Out {
  const r = intent.startsWith("score:") ? answerScore(s, p, npc, intent, now) : answerKin(s, p, npc, intent, now);
  if (r.left) {
    endDialog(s, p);
    return (r.line ? new Out().to(p.id, `${speaker(npc, p)}: ${speech(r.line)}`) : new Out()).merge(r.out);
  }
  return new Out().merge(r.out).merge(r.choices?.length ? reply(s, p, npc, now, speech(r.line), r.choices) : carryOn(s, p, npc, r.line && speech(r.line), now));
}

/** The player has answered something they were asked. An answer can be a question of its own ("Where can I find food?"). */
function answered(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): Out {
  const heard = attitudeOf(npc, p, now) === "hostile" ? undefined : hearAnswer(s, p, npc, intent, now);
  if (!heard) return carryOn(s, p, npc, speech(fresh(s, p, npc, voiceOf(npc).more)), now);
  if (heard.warm) interested(npc, p, TALK_BACK.answered);
  const known = heard.then ? gossipAnswer(s, npc, p, heard.then.slice(4), now) : undefined;
  if (!known) return carryOn(s, p, npc, speech(heard.line || fresh(s, p, npc, voiceOf(npc).shrug)), now);
  const rec = record(npc, p);
  if (known.about) tell(s, npc, p, known.about);
  if (known.sentTo && rec) { rec.sentTo = known.sentTo; s.touch(npc); }
  logTalk(p, plain(known.messages[0]!.text));
  return known.merge(carryOn(s, p, npc, undefined, now));
}

function whoLine(npc: Entity, voice: Voice, s: AreaState, p: Entity): string {
  // attrs.title is set only for people with a name of their own ("Harper, a weary survivor").
  const named = npc.attrs?.title ? theirs(s, p, npc, "named", voice.named).replace(/\{me\}/g, npc.name) : /^(a|an|the|some)\b/i.test(npc.name) ? theirs(s, p, npc, "nameless", voice.nameless) : `${npc.name}.`;
  const roles: Record<string, string[]> = {
    trader: ["I buy and sell.", "This is my stall.", "I sell things. It beats looking for them.", "I'm here most days, unless I'm out finding more of this.", "I do a bit of trading. If you don't see it, ask, I might have it underneath.", "I sell what I can find, and I spend the rest of the time looking for it. So if you see anything good out there, I'm interested.", "I keep this going. It's long days, but you do get to meet everybody.", "I trade. I used to say it was just until things picked up."],
    guard: ["I'm on watch.", "I stand here.", "I keep an eye on things.", "I'm the one who stays up so everybody else doesn't have to.", "I do the guarding. It's mostly standing still and wondering what that noise was.", "I watch who comes and goes. Today that's you, so, hello.", "I look after this stretch. Somebody has to, and I was the one who didn't look busy."],
    raider: ["I take what I need. People don't always have a choice about it.", "I live off what other people carry. I'm not going to pretend otherwise.", "I've robbed people. That's probably what you've heard."],
    survivor: ["I get by.", "I'm just passing through.", "I'm not anybody special.", "I do a bit of everything.", "I carry things, I fix things, I move on.", "I don't really do anything, I suppose. I find enough to eat, and then it's tomorrow, and I do it again.", "I was on my way somewhere. That was a while ago now, and I've sort of stopped saying where.", "I help out, if somebody needs a hand. You'd be surprised how often that turns into supper."],
  };
  const trade = backgroundFor(npc, TEMPLATES[npc.template ?? ""])?.identity;
  // Straight after a name, a whole sentence sounds better than "Gardening."
  const whole = trade?.filter((x) => /^I(?:'m)? /.test(x));
  const role = (whole?.length ? whole : trade) ?? roles[npc.npc?.role ?? ""];
  // You've said who you are, so they say hello.
  const greeted = !/meet|good to|happy|glad/i.test(named) && core(npc, "who", p.name).startsWith(`I'm ${p.name}`) && !relationship(npc, p)?.talk?.told.includes("who") ? `${theirs(s, p, npc, "hail", ["{name}.", "Hi, {name}.", "Hello, {name}.", "Nice to meet you, {name}."]).replace("{name}", p.name)} ` : "";
  return `${greeted}${named} ${role ? theirs(s, p, npc, "role", role) : ""}`.trim();
}

/** Local knowledge, then the game master (with an in-character shrug if it can't answer). */
function askAbout(s: AreaState, p: Entity, npc: Entity, topic: string, now: number, raw: string): Out {
  if (isPronounQuestion(topic)) return discuss(s, p, npc, topic, undefined, now).merge(reply(s, p, npc, now, undefined));
  const known = gossipAnswer(s, npc, p, topic, now);
  if (known) {
    const key = known.about;
    const again = key ? tell(s, npc, p, key) : false;
    const rec = record(npc, p);
    if (known.sentTo && rec) { rec.sentTo = known.sentTo; s.touch(npc); }
    if (again) known.messages[0]!.text = known.messages[0]!.text.replace(/: "/, () => `: "${fresh(s, p, npc, voiceOf(npc).repeat)} `);
    logTalk(p, plain(known.messages[0]!.text));
    const back = characterFor(CHARACTERS, npc) ? undefined : theirQuestion(s, p, npc, `ask:${topic}`, now);
    return known.merge(back ? asks(s, p, npc, back.q.id, speech(back.line), now) : reply(s, p, npc, now, undefined));
  }
  const out = new Out();
  setDialog(s, p, npc, currentChoices(p)?.length ? currentChoices(p)! : choicesFor(s, p, npc, now));
  out.host.push({ type: "gm", player: p.name, text: `say to ${npc.name} (${npc.id}): ${raw}`, fallback: `${speaker(npc, p)}: ${speech(fresh(s, p, npc, voiceOf(npc).shrug))}` });
  return out;
}

function currentChoices(p: Entity): Choice[] | undefined {
  return (p.attrs?.dialog as DialogState | undefined)?.choices;
}

// ---------- Talking someone down ----------

function tollFor(s: AreaState, p: Entity, npc: Entity): { currency: string; amount: number } | undefined {
  const greed = profileOf(npc).personality.greed;
  if (greed < 0.3) return undefined; // Some people don't want money.
  const currency = payoutCurrency(s, npc);
  const amount = Math.max(3, Math.round(PARLEY.toll * greed));
  return CURRENCIES[currency] && balance(s, p, currency) >= amount ? { currency, amount } : undefined;
}

export function parley(s: AreaState, p: Entity, npc: Entity, how: "passing" | "threat" | "pay", now: number): Out {
  rememberConversation(s, npc, p, now);
  const rel = relationship(npc, p)!;
  const name = capitalize(npc.name);
  if ((rel.truceUntil ?? 0) > now) return reply(s, p, npc, now, speech("I said I'd leave it. Don't push."));
  if (rel.parleyAt !== undefined && now - rel.parleyAt < PARLEY.retry) {
    endDialog(s, p);
    return new Out().to(p.id, `${name} is done listening.`);
  }
  const out = new Out();
  const nature = profileOf(npc).personality;
  const settle = (line: string) => {
    rel.truceUntil = now + PARLEY.truce;
    if (npc.attrs?.target === p.id) delete npc.attrs.target;
    s.touch(npc);
    out.room(`${name} backs off from ${p.name}.`, p.id);
    return out.merge(reply(s, p, npc, now, line));
  };
  if (how === "pay") {
    const toll = tollFor(s, p, npc);
    if (!toll) return reply(s, p, npc, now, speech("With what? Your pockets are as empty as mine."));
    s.consume(p.id, CURRENCIES[toll.currency]!.template, toll.amount);
    s.give(npc, CURRENCIES[toll.currency]!.template, now, toll.amount);
    out.to(p.id, `You hand over ${fmt(toll.currency, toll.amount)}.`);
    out.event({ type: "give", at: now, actor: p.id, target: npc.id, text: `${p.name} paid ${npc.name} to be left alone` });
    return settle(speech("Smart. Go on, then, before I change my mind."));
  }
  rel.parleyAt = now;
  s.touch(npc);
  const mood = npc.npc?.mind?.mood ?? 0;
  const stats = p.stats!;
  // Words work better on someone in a good mood; threats work better on cowards, and when the odds are bad for them.
  const friends = s.groupmatesHere(p).length;
  const [bonus, dc] = how === "passing"
    ? [mod(stats.wits) + skillPower(s, p, "persuasion"), PARLEY.talkDc + Math.round(nature.aggression * 5) - Math.round(mood / 20)]
    : [mod(stats.str) + skillPower(s, p, "coercion") + friends * 2, PARLEY.threatDc + Math.round(nature.bravery * 9)];
  const ok = s.rng.die(20) + bonus >= dc;
  practice(s, p, how === "passing" ? "persuasion" : "coercion", now, out, ok);
  if (ok) {
    return settle(speech(how === "passing"
      ? varyLine(s, p, "parley-ok", ["Passing through. Fine. Pass.", "You're not worth the bullets. Move.", "Quick, then. And don't come back this way."])
      : varyLine(s, p, "threat-ok", ["All right, all right. No need for that.", "Easy. Plenty of road for everyone.", "...You've got the eyes of someone who means it. Go."])));
  }
  endDialog(s, p);
  if (!s.area.safe) (npc.attrs ??= {}).target = p.id;
  out.to(p.id, `${speaker(npc, p)}: ${speech(how === "passing" ? "Everyone's just passing through. Empty the bag." : "Big words. Let's see the rest.")}`);
  if (!s.area.safe) out.to(p.id, mk("warn", `${name} isn't convinced, and comes at you!`)).room(`${name} goes for ${p.name}!`, p.id);
  return out;
}

// ---------- Picking a reply, and plain speech ----------

/** Something a reply asks the command parser to run. */
export interface Run { run: string }
export type Heard = Out | Run | undefined;

export function partnerOf(s: AreaState, p: Entity, now: number): { npc?: Entity; char?: CharacterDef; state: DialogState } | undefined {
  const state = p.attrs?.dialog as DialogState | undefined;
  if (!state || state.area !== s.area.id) return undefined;
  const npc = state.with.startsWith("scenery:") ? undefined : s.get(state.with);
  const char = state.char ? CHARACTERS[state.char] : undefined;
  if (!state.with.startsWith("scenery:") && (!npc || npc.loc.area !== s.area.id || !isAlive(npc) || !isAwake(npc, now))) return undefined;
  if (!npc && !char) return undefined;
  return { npc, char, state };
}

/** Business picked from the end of a written character's replies ("Let's trade."). */
function dealt(s: AreaState, p: Entity, state: DialogState, n: number): Run | undefined {
  const intent = state.extras?.[n - 1 - (state.options?.length ?? 0)]?.intent;
  if (!intent || !COMMAND.test(intent)) return undefined;
  return getDownTo(s, p, s.get(state.with), intent.slice(4));
}

/** From talk to business. They won't wander off in the middle of it (leaving.ts). */
function getDownTo(s: AreaState, p: Entity, npc: Entity | undefined, run: string): Run {
  endDialog(s, p);
  if (npc && /^(?:trade|list|services|courier)\b/.test(run)) (p.attrs ??= {}).business = { with: npc.id, at: s.now };
  s.touch(p);
  return { run };
}

/** A number in a conversation. */
export function chooseReply(s: AreaState, p: Entity, n: number, now: number): Out | Run {
  const state = p.attrs?.dialog as DialogState | undefined;
  if (state && !state.choices) {
    // Telling them something, from the end of a written character's replies.
    const extra = state.extras?.[n - 1 - (state.options?.length ?? 0)], who = partnerOf(s, p, now)?.npc;
    if (who && extra?.intent.startsWith("tell:")) return act(s, p, who, extra.intent as Intent, now, mk("say", `You: "${extra.text}"`));
  }
  if (!state?.choices) return (state && partnerOf(s, p, now) && dealt(s, p, state, n)) ?? choose(s, p, CHARACTERS, n, now);
  const partner = partnerOf(s, p, now);
  if (!partner?.npc || !isAlive(p) || !isAwake(p, now)) {
    endDialog(s, p);
    return new Out().to(p.id, "The conversation is over.");
  }
  if (n === 0) return partner.npc.npc?.mind?.leaving ? act(s, p, partner.npc, "leave:bye", now, mk("say", `You: "Goodbye."`)) : respond(s, p, partner.npc, "bye", now);
  const pick = state.choices[n - 1];
  if (!pick) return new Out().to(p.id, state.choices.length ? `Pick a number from 0 to ${state.choices.length}.` : "They're waiting for you to leave. (0 to say goodbye.)");
  return act(s, p, partner.npc, pick.intent as Intent, now, mk("say", `You: "${pick.text}"`));
}

const state = (p: Entity) => p.attrs?.dialog as DialogState | undefined;
const RUDE = /\b(get lost|good riddance|piss off|go away|clear off|beat it|bugger off|shove off|screw you|fuck (?:off|you)|don't hurry back)\b/i;

/** They've said they're off (leaving.ts), and this is the answer. Anything that isn't a goodbye asks them to wait. */
function parting(s: AreaState, p: Entity, npc: Entity, intent: Intent, now: number, echo?: string, raw = ""): Out | Run {
  const how = intent.startsWith("leave:") ? intent.slice(6) as Parting : RUDE.test(raw) ? "rude" : ["bye", "thanks", "yes", "no", "hello"].includes(intent) ? "bye" : "wait";
  if (!npc.npc?.mind?.leaving) { // They were, and then something came up.
    if (how === "bye" || how === "rude") return respond(s, p, npc, "bye", now);
    return reply(s, p, npc, now, undefined);
  }
  logTalk(p, `${p.name}: ${raw ? `"${raw}"` : plain(echo ?? "").replace(/^You: /, "")}`);
  const { out, run, stays } = partWith(s, p, npc, how, now);
  if (run) return { run };
  if (out) return echo ? out.prepend(p.id, echo) : out;
  // Staying a bit: back to where the conversation was, and on to whatever was asked.
  const char = Object.values(CHARACTERS).find((c) => npc.template && c.appliesTo.templates?.includes(npc.template));
  const asked = !intent.startsWith("leave:") && raw;
  const then = new Out();
  if (echo) then.to(p.id, echo);
  then.to(p.id, `${speaker(npc, p)}: ${speech(stays)}`);
  if (char) {
    const nodes = showNode(s, p, char, npc, char.start, true);
    if (!asked) return then.merge(nodes);
    const more = toCharacter(s, p, char, npc, state(p)!, raw, now);
    return "run" in more ? more : then.merge(more);
  }
  return then.merge(asked ? respond(s, p, npc, intent, now, raw) : reply(s, p, npc, now, undefined));
}

function act(s: AreaState, p: Entity, npc: Entity, intent: Intent, now: number, echo?: string, raw = ""): Out | Run {
  if (COMMAND.test(intent)) return getDownTo(s, p, npc, intent.slice(4));
  const leaving = npc.npc?.mind?.leaving && state(p)?.choices?.some((c) => c.intent === "leave:bye");
  if (leaving || intent.startsWith("leave:")) return parting(s, p, npc, intent, now, echo, raw);
  rememberConversation(s, npc, p, now);
  if (!p.attrs?.dialog) setDialog(s, p, npc, []);
  logTalk(p, `${p.name}: ${raw ? `"${raw}"` : plain(echo ?? "").replace(/^You: /, "")}`);
  const out = respond(s, p, npc, intent, now, raw);
  if (echo) out.prepend(p.id, echo);
  return out;
}

const QUESTION = /^(?:so,?\s+|and\s+|but\s+|well,?\s+|hey,?\s+)?(?:who|what|whats|what's|where|wheres|where's|when|why|how|is|are|do|does|did|can|could|would|will|have|has|any|which|got|tell me|know)\b/i;
/** Openings that are talk rather than an action, once a conversation is going. */
const SPOKEN = /^(?:i|i'm|im|i'll|ill|i've|i'd|we|we're|we'll|you|you're|your|my|it|it's|its|that|that's|this|there|they|please|yes|yeah|yep|sure|ok|okay|no|nope|nah|thanks|thank|sorry|show me|maybe|because|just|never|not|nice|good|great|hello|hi|hey|howdy|easy|let me)\b/i;

/** Asking after what they've just told you about somewhere. */
const HOW_KNOWN = /^\W*(?:how (?:do|would|did) you (?:know|hear)|who (?:told you|says)|(?:are )?you(?:'re)? (?:sure|certain)|(?:did )?you (?:saw|see) (?:it|that|them) yourself)(?: (?:about )?(?:that|this|it))?\W*$/i;
const MEANINGS: [Intent, RegExp][] = [
  ["threat", /\b(back off|walk away|regret (it|this)|or else|get out of my way)\b/i],
  ["passing", /\b(passing through|no trouble|not looking for (a )?(fight|trouble)|don'?t want (any )?(trouble|a fight)|mean no harm|calm down|take it easy|easy (now|there))\b/i],
  ["pay", /\b(let me (pay|buy my way)|i'?ll pay you|take my money)\b/i],
  ["me", /\b(think|make) of me\b|\b(say|says|saying|said|hear|heard|know|told|talk|talking)\b.*\babout me\b|\bheard of me\b|\bmy reputation\b|\bdo you (like|trust|hate) me\b/i],
  ["who", /\bwho (are|r) (you|u)\b|\b(your|ur) name\b|\bcall you\b|\bintroduce yourself\b/i],
  ["home", /\bwhere (?:are|r|were) you from\b|\bwhere did you (?:grow up|come from)\b|\byour (?:hometown|home town|birthplace)\b/i],
  ["family", /\byour (?:family|husband|wife|partner|kids|children|parents|siblings|brother|sister)\b|\b(?:have|had) (?:any )?(?:family|children|siblings)\b/i],
  ["occupation", /\bwhat do you do(?: for (?:work|a living))?[?.! ]*$|\bwhat(?:'s| is) your (?:job|occupation|trade)[?.! ]*$/i],
  ["loss", /\bwho hurt you\b|\bwhat happened to you\b|\byour people\b|\b(did|have) you (lose|lost) (anyone|someone|anybody)\b|\bhow did you (survive|make it)\b/i],
  ["fear", /\b(afraid|scared|scares you|frightens you|your fears?|you fear)\b/i],
  ["doing", /\bwhat (are|r) you (doing|up to|cooking|making|fishing for)\b|\bam i interrupting\b|^any (?:luck|bites)[?.! ]*$/i],
  ["story", /\b(about|describe) yourself\b|\bwhat did you do\b|\byour (story|past|history|life|background)\b|\bwho were you\b|\bwhat were you\b/i],
  ["need", /\bwhat are you looking for\b|\b(do )?you need\b|\bneed (any |some )?(help|a hand|anything)\b|\b(can|could|may) i help\b|\banything i can (do|help)\b|\b(any|have|got|looking for|need|want) (some )?(work|a job|jobs)\b/i],
  ["want", /\bwhat (do|are) you (want|after|looking for|hoping)\b|\byour (plans?|dreams?|goals?)\b|\blooking for (something|someone|anything|anyone)\b/i],
  ["cmd:list", /\bwhat (are|do) you (sell|selling)\b|\b(have|got) (anything |something )?(for sale|to sell|to trade)\b|\bshow me (your|the) (goods|wares|stock)\b|\bcan i (buy|trade)\b/i],
  ["news", /\b(news|rumou?rs?|gossip)\b|\bheard anything\b|\bwhat'?s (new|happening|going on)\b|\bwhat is (new|happening|going on)\b/i],
  ["how", /\bhow (are|r|have) (you|u|things)\b|\bhow'?s it going\b|\bhow you doing\b|\byou (ok|okay|all right|alright)\b/i],
  ["sorry", /^(?:i'?m |i am )?(?:so |very )?sorry\b/i],
  ["thanks", /\b(thanks|thank you|cheers|much obliged|appreciate it)\b/i],
  ["bye", /^(?:good)?bye\b|^farewell\b|^see (you|ya)\b|^i (?:have to|should|must|gotta) go\b/i],
  ["hello", /^(hi|hello|hey|howdy|greetings|good (morning|evening|afternoon|day))\b/i],
  ["yes", /^(yes|yeah|yep|sure|ok|okay|deal|i'?ll do it|i will)\b[.! ]*$/i],
  ["no", /^(no|nope|nah|not now|no thanks|not today|maybe later)\b[.! ]*$/i],
];

/** What someone meant, when it's something anyone would understand. */
export function meaningOf(text: string): string | undefined {
  if (/^(?:home|hometown|birthplace)[.? ]*$/i.test(text.trim())) return "home";
  if (/^(?:family|parents|siblings|children)[.? ]*$/i.test(text.trim())) return "family";
  if (/^(?:please[ ,]+)?(?:back off|walk away|leave me alone|get out of my way)[.!? ]*$/i.test(text.trim())) return "passing";
  if (/\b(?:seen|heard|any|about|where|news|reports?)\b.*\b(?:patrols?|scouts?|raiders?|hostile activity|field reports?|rumou?rs?)\b/i.test(text)) return "ask:field reports";
  if (/\bwhat (?:do you like|do you enjoy)\b/i.test(text)) return "personal:likes";
  if (/\bwhere\b.*\b(clear your head|go to unwind|get some peace)\b/i.test(text)) return "personal:retreat";
  if (/\bwhat (?:bothers you|gets on your nerves|do you dislike)\b/i.test(text)) return "personal:dislikes";
  if (/\bwhat (?:matters to you|do you value)\b/i.test(text)) return "personal:values";
  return MEANINGS.find(([, re]) => re.test(text))?.[0];
}

export const isQuestion = (text: string) => /\?\s*$/.test(text) || QUESTION.test(text.trim());

const HANDING = /^(?:(?:ok|okay|well|hey|so|yes|yeah),?\s+)?(?:here\b|(?:i|we)(?:'ve|ve)?\s+(?:finally\s+|just\s+)?(?:got|have|found|brought|collected|gathered|picked up)\b|(?:this|that|these|it)(?:'s| is| are)\s+for you\b|(?:you can )?have (?:this|these|it|my|the)\b|take (?:this|these|it)\b)/i;
/** Handing something over without naming it. */
const NAMELESS = /^(?:(?:ok|okay|well|hey|so|yes|yeah),?\s+)?(?:here(?: (?:it is|you go|you are|they are|take (?:it|this|these)))?|here's what you (?:wanted|needed|asked for)|i(?:'ve)? (?:got|have|found|brought) (?:it|them|what you (?:wanted|needed|asked for))|(?:this|these|it)(?:'s| is| are) for you|(?:take|have) (?:this|these|it))[\s.!,]*(?:for you[\s.!]*)?$/i;

/** "Here's the firewood": whatever they're waiting for that the player has and means. */
function handsOver(s: AreaState, p: Entity, said: string, partner: ReturnType<typeof partnerOf>, now: number): Heard {
  if (!HANDING.test(said) || /\?\s*$|\b(?:no|not|never|yet|where|nothing)\b|n't\b/i.test(said)) return undefined;
  const nameless = NAMELESS.test(said);
  if (nameless && !partner) return undefined;
  const words = said.toLowerCase().split(/[^a-z0-9]+/);
  const meant = (template: string) => nameless || (TEMPLATES[template]?.keywords ?? []).some((k) => k.split(" ").every((w) => words.includes(w) || words.includes(`${w}s`)));
  const people = partner ? (partner.npc ? [partner.npc] : [])
    : s.here().filter((e) => isTalker(e) && isAlive(e) && isAwake(e, now) && canSee(s, p, e, now));
  for (const npc of people) {
    const due = owedNow(s, npc, p).find((x) => meant(x.items[0]!.template!));
    if (due) {
      endDialog(s, p);
      return { run: due.run };
    }
  }
  const who = partner ? [partner.npc ?? sceneryOf(s, partner.state)] : people;
  for (const prog of Object.entries(questLog(p))) {
    if (prog[1].done) continue;
    for (const o of s.quests[prog[0]]?.objectives ?? []) {
      const template = o.type === "collect" ? wouldDo(o.template).find((id) => s.countOf(p.id, id) > 0 && meant(id)) : undefined;
      if (!template) continue;
      for (const x of who) {
        const out = x && handIn(s, p, CHARACTERS, x, template, now);
        if (out) return out;
      }
    }
  }
  return undefined;
}

/** Which of these is closest to what was typed, if one is close enough to be sure. */
function closest(text: string, options: (string | undefined)[]): number | undefined {
  const small = new Set(["the", "a", "an", "to", "is", "are", "was", "do", "did", "does", "you", "your", "i", "ill", "im", "me", "my", "of", "and", "it", "that", "this", "with", "what", "whats", "who", "whos", "how", "where", "for", "in", "on", "about", "any", "there", "can", "s"]);
  const content = (x: string) => x.toLowerCase().replace(/'/g, "").replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w && !small.has(w));
  const said = content(text);
  if (!said.length) return undefined;
  const scored = options.map((o, i) => {
    const words = o ? content(o) : [];
    const hits = said.filter((w) => words.includes(w)).length;
    return { i, score: words.length ? hits / Math.max(said.length, Math.min(words.length, 2)) : 0 };
  }).sort((a, b) => b.score - a.score);
  return scored[0] && scored[0].score >= 0.6 && scored[0].score > (scored[1]?.score ?? 0) ? scored[0].i : undefined;
}

/** The authored reply they typed, by its number. */
function matchingOption(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, state: DialogState, text: string, exact = false): number | undefined {
  const options = [...(state.options ?? []).map((index) => {
    const o = c.nodes[state.node]?.options[index];
    return o && check(s, p, c, npc, o.when) ? o.text : undefined;
  }), ...(state.extras ?? []).map((x) => x.text)];
  const n = exact ? options.findIndex(option => option && bareWords(option) === bareWords(text)) : closest(text, options);
  return n === undefined || n < 0 ? undefined : n + 1;
}

/** Authored characters: a reply that matches, then their topics, then local knowledge or the game master. */
function toCharacter(s: AreaState, p: Entity, c: CharacterDef, npc: Entity | undefined, state: DialogState, text: string, now: number): Out | Run {
  if (npc && /\b(tides?|crossings?)\b/i.test(text) && s.area.tide) return new Out().to(p.id, `${npc.name}: "${tideLine(s)}"`);
  const meaning = meaningOf(text);
  if (npc && meaning === "ask:field reports") return reportFrom(s, p, c, npc, now);
  const sure = HOW_KNOWN.test(text) && state.extras?.find((x) => x.intent.startsWith("sure:"));
  if (npc && state.word && sure) return moreAbout(s, p, c, npc, state.word, { text, intent: sure.intent }, now);
  if (npc && meaning?.startsWith("personal:")) return personalConversation(s, p, npc, meaning, now);
  // A short menu needn't make another authored question impossible to type.
  const personal = npc && personalOptions(s, p, npc, now).find(x => x.text.toLowerCase() === text.trim().toLowerCase());
  if (npc && personal) return personalConversation(s, p, npc, personal.intent, now);
  if (meaning === "bye") return choose(s, p, CHARACTERS, 0, now);
  const exact = matchingOption(s, p, c, npc, state, text, true);
  if (exact) return dealt(s, p, state, exact) ?? choose(s, p, CHARACTERS, exact, now);
  if (npc && (meaning === "home" || meaning === "family" || meaning === "occupation")) return respond(s, p, npc, meaning, now, text);
  const n = matchingOption(s, p, c, npc, state, text);
  if (n) return dealt(s, p, state, n) ?? choose(s, p, CHARACTERS, n, now);
  if (npc && meaning === "threat") {
    const reaction = socialFriction(s, p, npc, now, { key: "spoken:threat", text, severity: 3, delta: -6, threat: true });
    return reaction.ended ? reaction.out : reaction.out.merge(showNode(s, p, c, npc, state.node, true));
  }
  if (npc && meaning === "how") {
    const lines = currentConversationLines(s, npc, p, now);
    if (lines.length) return new Out().to(p.id, `${speaker(npc, p)}: ${speech(fresh(s, p, npc, lines))}`).merge(showNode(s, p, c, npc, state.node, true));
  }
  const trade = meaning === "cmd:list" && npc ? tradeOffer(npc, p, now, s) : undefined;
  if (trade) {
    return getDownTo(s, p, npc, trade.intent.slice(4));
  }
  if (state.node !== c.start) {
    // Something from the start of the conversation, asked in the middle of it.
    const was = { ...state };
    showNode(s, p, c, npc, c.start, true);
    const m = matchingOption(s, p, c, npc, p.attrs!.dialog as DialogState, text);
    if (m) return dealt(s, p, p.attrs!.dialog as DialogState, m) ?? choose(s, p, CHARACTERS, m, now);
    p.attrs!.dialog = was;
  }
  const helping = meaning === "need" ? (state.options ?? []).findIndex((i) => /\b(help|need|hand|trouble|problem)\b/i.test(c.nodes[state.node]?.options[i]?.text ?? "")) : -1;
  if (helping >= 0) return choose(s, p, CHARACTERS, helping + 1, now);
  const topic = meaning === "who" || meaning === "story" || meaning === "loss" ? "yourself" : meaning === "want" || meaning === "need" ? "needs" : text;
  const out = discuss(s, p, npc ?? sceneryOf(s, state)!, topic, c, now);
  return out.host.length ? out : out.merge(showNode(s, p, c, npc, state.node, true));
}

function sceneryOf(s: AreaState, state: DialogState) {
  return s.area.scenery?.find((x) => x.keywords[0] === state.with.slice(8));
}

/**
 * Something typed that might be meant for the person you're talking to. `spoken` is true for
 * 'say', which is always speech; otherwise only questions and phrases that aren't commands count.
 */
export function hear(s: AreaState, p: Entity, text: string, now: number, spoken = false): Heard {
  const said = text.trim();
  if (!said || !isAwake(p, now) || !isAlive(p)) return undefined;
  if (CEASEFIRE.test(said) && battleHere(s) && (spoken || !/^\s*stop\s*$/i.test(said))) return callTruce(s, p, now);
  const partner = partnerOf(s, p, now);
  const question = isQuestion(said) && /\s|\?/.test(said);
  const meaning = meaningOf(said);
  const handed = handsOver(s, p, said, partner, now);
  if (handed) return handed;
  if (partner?.npc && question && /\b(tides?|crossings?)\b/i.test(said) && s.area.tide) return new Out().to(p.id, `${partner.npc.name}: "${tideLine(s)}"`);
  if (partner) {
    // Word for word what's on offer, however it's punctuated.
    const available = partner.npc && !partner.char ? [...ownPoints(partner.npc, p), ...momentPoints(s, p, partner.npc, now)] : [];
    const exact = [...(partner.state.choices ?? []), ...(partner.state.extras ?? []), ...available].find((c) => !COMMAND.test(c.intent) && bareWords(c.text) === bareWords(said));
    if (exact && partner.npc && partner.char && exact.intent.startsWith("personal:")) return personalConversation(s, p, partner.npc, exact.intent, now);
    if (exact && partner.npc && (!partner.char || exact.intent.startsWith("tell:"))) return act(s, p, partner.npc, exact.intent as Intent, now, undefined, said);
    // They asked something, and this is the answer.
    const waiting = waitingOn(partner.state);
    const mine = waiting && partner.npc && !question && !["bye", "threat", "passing"].includes(meaning ?? "") && (spoken || SPOKEN.test(said) || said.split(/\s+/).length === 1) ? answerFrom(waiting, said) : undefined;
    if (mine) return act(s, p, partner.npc!, mine as Intent, now, undefined, said);
    const tip = partner.npc && !partner.npc.npc?.mind?.leaving ? tipFrom(s, p, partner.npc, said, now) : undefined;
    if (tip) return act(s, p, partner.npc!, tip as Intent, now, undefined, said);
    if (partner.npc?.npc?.mind?.leaving && RUDE.test(said)) return act(s, p, partner.npc, "leave:rude", now, undefined, said);
    if (!spoken && !question && !(SPOKEN.test(said) && (meaning || said.split(/\s+/).length > 2))) return undefined;
    // 'what is a crowbar' is still the inspect command.
    const thing = /^what(?:'s| is| are)\s+(?:an?\s+|my\s+|this\s+|the\s+)?(.+?)\??$/i.exec(said)?.[1];
    if (!spoken && !meaning && thing && templateFromWords(thing)) return undefined;
    if (partner.char) return toCharacter(s, p, partner.char, partner.npc, partner.state, said, now);
    const promised = promiseFromSay(s, partner.npc!, p, said, now);
    if (promised) return promised.merge(reply(s, p, partner.npc!, now, undefined));
    const sure = HOW_KNOWN.test(said) && partner.state.choices?.find((c) => c.intent.startsWith("sure:"));
    if (sure) return act(s, p, partner.npc!, sure.intent as Intent, now, undefined, said);
    // Close to one of the replies on offer: that one, unless it plainly means something else.
    const offered = closest(said, (partner.state.choices ?? []).map((c) => c.text));
    // "I'm sorry" about what they've just told you isn't an apology.
    const sorry = meaning === "sorry" && partner.state.choices?.find((c) => c.intent === "react:grief:sorry");
    if (sorry) return act(s, p, partner.npc!, sorry.intent as Intent, now, undefined, said);
    if (offered !== undefined && !meaning) return act(s, p, partner.npc!, partner.state.choices![offered]!.intent as Intent, now, undefined, said);
    return act(s, p, partner.npc!, (meaning ?? `ask:${said}`) as Intent, now, undefined, said);
  }
  // Not talking to anyone yet: a clear question is put to the person named, or the only one here.
  const clear = question || (spoken && !!meaning && !["hello", "thanks", "bye", "how", "yes", "no", "sorry"].includes(meaning));
  if (!clear) return undefined;
  const people = s.here().filter((e) => isTalker(e) && isAlive(e) && isAwake(e, now) && canSee(s, p, e, now));
  const lower = ` ${said.toLowerCase().replace(/[^a-z0-9\s'-]/g, " ")} `;
  const named = people.find((e) => e.keywords.some((k) => k.length > 2 && lower.includes(` ${k} `)));
  const company = s.onlinePlayers().some((o) => o.id !== p.id && o.loc.area === s.area.id);
  const npc = spoken && named ? named : people.length === 1 && !company ? people[0] : undefined;
  if (!npc || relationship(npc, p)?.lastAttackedAt !== undefined && attitudeOf(npc, p) === "hostile") return undefined;
  const char = Object.values(CHARACTERS).find((c) => npc.template && c.appliesTo.templates?.includes(npc.template));
  if (!spoken && !meaning && !gossipAnswer(s, npc, p, said, now)) return undefined;
  if (char) {
    showNode(s, p, char, npc, char.start, true); // Opens the conversation; the answer lists the replies.
    return toCharacter(s, p, char, npc, p.attrs!.dialog as DialogState, said, now);
  }
  return act(s, p, npc, (meaning ?? `ask:${said}`) as Intent, now, undefined, said);
}

/** What others in the room hear of a conversation held out loud with 'say': the words, not the replies on offer. */
export function aloud(out: Out, p: Entity): Out {
  for (const m of [...out.messages]) {
    if (m.to === "room" || !m.to.includes(p.id)) continue;
    const heard = m.text.split("\n").find((l) => /^⟦(?:friendly|hostile)\|/.test(l) && l.includes("\""));
    if (heard) out.room(heard.replace(/⟧ \([a-z]+\):/, "⟧:"), p.id);
  }
  return out;
}

/** 'ask <someone> about <topic>' for anyone without an authored tree. */
export function askPerson(s: AreaState, p: Entity, npc: Entity, topic: string, now: number): Out | Run {
  if (/\b(tides?|crossings?)\b/i.test(topic) && s.area.tide) return new Out().to(p.id, `${npc.name}: "${tideLine(s)}"`);
  const t = topic.toLowerCase();
  const meaning = meaningOf(topic) ?? (/^(who|name)\b/.test(t) ? "who" : /\b(history|past|yourself|themsel(f|ves)|himself|herself|story|life|before)\b/.test(t) ? "story"
    : /^(needs?|help|work|jobs?)$/.test(t) ? "need" : /^(plans?|wants?|dreams?)$/.test(t) ? "want" : /^(fears?)$/.test(t) ? "fear"
    : /\b(loss|lost)\b/.test(t) ? "loss" : `ask:${topic}`);
  return act(s, p, npc, meaning as Intent, now, undefined, topic);
}

/**
 * Families: what you do to somebody comes back to you through the people who love them, and so
 * does what you do for them.
 *
 * - Hurt, rob or kill a person, and somebody may come and ask you about it: a brother, a
 *   daughter, a friend. You can explain, apologise, make amends, lie, or tell them where to go.
 *   Which of those works depends on them, on what happened, and on what people say about you.
 *   A lie can come out later. Turn a proud family away and somebody else in it comes looking for
 *   you on the road (a feud), and that one can still be talked to.
 * - Kill somebody unseen and nobody knows it was you, so what you get asked is whether you've
 *   seen them.
 * - Save, patch up, free or help a person, and their family thanks you for it.
 * - Save somebody from an attack and they owe you. Let somebody who came at you live and they
 *   may leave you alone after that.
 *
 * It's all kept on the player (`player.kin`), so it follows them from place to place. People with
 * names have the families their backstories give them (`ties` with an `id`, dialog.ts), always.
 * Everybody else has a family now and then, and it turns out to be somebody you meet later on.
 * What they all say is in kin-words.ts.
 */
import { fighting, inBattle } from "./battles";
import { lookupArea } from "./bookmarks";
import { CHARACTERS } from "./characters";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { balance, CURRENCIES, fmt, pay, payoutCurrency } from "./currencies";
import { makeDeal } from "./deals";
import { characterFor, logTalk, optionLine, type Backstory, type CharacterDef, type DialogState } from "./dialog";
import { toneOf, type Tone } from "./tones";
import { regionHere } from "./factions";
import { jot } from "./journal";
import {
  ACCUSE, AGAIN, ASKING, AVENGED, BELIEVED, BELIEVED_LESS, CAUGHT, COMES, COMES_AT_YOU, COMES_GLAD, CONFESSED, DISMISSED, DOUBTED,
  FORGIVEN, FOUND_DEAD, FOUND_YOU, HOW_THEY_ARE, LATER, LET_LIVE, MERCY, MODEST, NEVER_PAID, NEVER_SEEN, NOT_ENOUGH, OWED, PAID, PAID_LATE,
  REMEMBERS, REPLIES, RESCUED, SEEN, SEEN_AGAIN, SETTLE_NOW, STANDS_DOWN, THANKS, WORTH_IT, type Right, type Temper, type Wrong,
} from "./kin-words";
import { inSpeech } from "./leaving";
import { t as mk } from "./markup";
import { feel, moodWord, profileOf } from "./minds";
import { commonName, plainly } from "./naming";
import { personText, pronounsOf } from "./pronouns";
import { practice, skillPower } from "./progression";
import { attitudeOf, moralsOf, opinionOf, relationship, remember } from "./relationships";
import { deedsOf, recordDeed } from "./reputation";
import { mod } from "./rng";
import { scoreKilled } from "./scores";
import { canSee } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { askedOf, fresh, hash, type Point } from "./talk";
import type { Entity, GameEvent } from "./types";

/** Times are game time: four hours of it to a real one. */
export const KIN = {
  /** How often somebody without a name turns out to have a family: after a death or a rescue, and after less. */
  chance: 0.35,
  minor: 0.15,
  /** At most one new one of those this often, and this many waiting at once. */
  every: 12 * HOUR,
  open: 3,
  max: 12,
  /** Nobody chases something this old. */
  forget: 30 * 24 * HOUR,
  /** How long before their family has heard: around there, in that part of the country, further off. */
  near: 2 * HOUR,
  region: 12 * HOUR,
  far: 24 * HOUR,
  /** At most one person walks up to you about it in this long. */
  gap: 4 * HOUR,
  /** Somebody suitable turns out to be the one this often. */
  match: 0.5,
  /** What making amends costs, in item value (a dollar is 0.2). */
  amends: { killed: 12, named: 16, hurt: 5, robbed: 4 },
  /** What they'd give you if you ask for something, in the same. */
  reward: 3,
  weekHours: 7 * 24,
  /** Persuading them: for the truth, for a lie, and to send home somebody who has come for you. */
  truthDc: 8,
  lieDc: 13,
  homeDc: 13,
  /** How often a lie comes out, and when. */
  caught: 0.35,
  caughtAfter: 36 * HOUR,
  /** How often a raider's family goes straight to looking for you. */
  roughFeud: 0.4,
  /** How often a cold family turns to revenge when it's sent away. The fierce always do. */
  coldFeud: 0.5,
  /** A feud finds you this long after, this often when you're out in the open, and at most this often. */
  feudAfter: 24 * HOUR,
  feudChance: 0.4,
  feudGap: 12 * HOUR,
  /** How many of one family will come, one after another. */
  hunters: 2,
  /** How long they'll stand there waiting for an answer, and how long they stay. */
  patience: 5 * MINUTE,
  stays: 90 * MINUTE,
  /** Goodwill. */
  thanked: 18,
  saved: 30,
  spared: 25,
  settled: 25,
  turned: -30,
  /** Somebody you let live leaves you be: how often, by how hard they are, and for how long. */
  mercy: { ruthless: 0.55, other: 0.85 },
  truce: 48 * HOUR,
  /** The next time they mention what you did for them. */
  mention: 6 * HOUR,
};

export type Act = Wrong | Right;
type State = "open" | "told" | "owes" | "feud" | "done";
type Lie = "defend" | "never" | "found";
export interface Matter {
  id: string;
  at: number;
  area: string;
  zone?: string;
  region?: string;
  act: Act;
  /** What people call whoever it happened to, and how to speak of them. */
  who: string;
  they: { subject: string; object: string; determiner: string; plural: boolean };
  /** The entity it happened to, and the character, if they're somebody. */
  vid: string;
  victim?: string;
  /** They lived by robbing people. */
  rough?: true;
  /** They came at the player first. */
  started?: true;
  /** Nobody knows who did it. */
  unseen?: true;
  /** What they were to the family member: "brother". */
  rel: string;
  /** That family member: a character, or whoever it turned out to be. */
  kin?: string;
  kinId?: string;
  kinName?: string;
  strained?: true;
  state: State;
  /** No use trying these again. */
  tried?: string[];
  lied?: Lie;
  /** When a lie comes out, or the family comes looking. */
  next?: number;
  hunted?: number;
  /** Somebody else has mentioned it. */
  hinted?: true;
}

const WRONGS: readonly Act[] = ["killed", "hurt", "robbed"];
const isWrong = (m: Matter): m is Matter & { act: Wrong } => WRONGS.includes(m.act);
const PEOPLE = ["raider", "survivor", "trader", "guard"];
const talkingNow = (s: AreaState, p: Entity) => (p.attrs?.dialog as DialogState | undefined)?.area === s.area.id;
const person = (e: Entity) => e.kind === "npc" && PEOPLE.includes(e.npc?.role ?? "") && !e.npc?.owner && moralsOf(e) !== "feral";
const chance = (key: string, odds: number) => hash(key) % 1000 < odds * 1000;
export const mattersOf = (p: Entity): Matter[] => p.player?.kin ?? [];
const chars = () => Object.values(CHARACTERS);
const charOf = (e: Entity) => characterFor(CHARACTERS, e);
/** Everybody calls "Mara the pump-keeper" Mara. */
const callOf = (c: CharacterDef) => c.name;

const RELS: Record<string, string[]> = {
  he: ["brother", "brother", "son", "father", "cousin", "husband", "friend"],
  she: ["sister", "sister", "daughter", "mother", "cousin", "wife", "friend"],
  they: ["cousin", "partner", "oldest friend"],
};

function they(e: Entity): Matter["they"] {
  const p = pronounsOf(e);
  return { subject: p.subject, object: p.object, determiner: p.determiner, plural: p.plural };
}

// ---------- Something happened to somebody ----------

/** A player did this to somebody (or for them). Their family hears of it, if they have any. */
export function kinHears(s: AreaState, p: Entity, victim: Entity, act: Act, now: number, how: { started?: boolean; unseen?: boolean } = {}): void {
  if (!p.player || !victim.npc || !person(victim)) return;
  if (act === "killed") scoreKilled(s, p, victim);
  const came = victim.attrs?.kin as string | undefined;
  if (came) { // Somebody who had come about somebody else.
    if (act === "killed") buried(s, p, came, now);
    return;
  }
  const c = charOf(victim);
  // Whoever they had come to you about, they won't be coming about it now.
  if (act === "killed") for (const m of mattersOf(p)) if (m.state !== "done" && (m.kinId === victim.id || (c && m.kin === c.id && !m.kinId))) { m.state = "done"; delete m.next; }
  note(s, p, { vid: victim.id, char: c?.id, who: c ? callOf(c) : commonName(victim), they: they(victim), rough: moralsOf(victim) === "ruthless" || victim.npc.temper === "aggressive" }, act, now, how);
}

/** The same for a character who isn't here: somebody whose job is finished. */
export function kinOfHears(s: AreaState, p: Entity, template: string, act: Act, now: number): void {
  const c = chars().find((x) => x.appliesTo.templates?.includes(template));
  const e = c && s.here().find((x) => x.template === template);
  if (c && e && p.player) note(s, p, { vid: e.id, char: c.id, who: callOf(c), they: they(e), rough: false }, act, now, {});
}

/** Families who don't know about each other, until this player has carried the news (its flag). */
export const SECRETS: { pair: [string, string]; until: string }[] = [{ pair: ["mara", "hl_jonah"], until: "hl_jonah_home" },
  // These three pairs each think the other's lost (src/world/people/bonds.ts).
  { pair: ["who_winnie_achterberg", "who_teddy_achterberg"], until: "news:who_winnie_achterberg>who_teddy_achterberg" },
  { pair: ["who_moth", "who_avery_teal"], until: "news:who_moth>who_avery_teal" },
  { pair: ["who_renata_flores", "who_hector_flores"], until: "news:who_renata_flores>who_hector_flores" }];
const secret = (p: Entity, a: string, b: string) => SECRETS.some((x) => x.pair.includes(a) && x.pair.includes(b) && !((p.attrs?.flags as string[] | undefined) ?? []).includes(x.until));

const RANK: Record<Act, number> = { killed: 3, hurt: 2, robbed: 1, saved: 3, freed: 2, patched: 2, spared: 2, helped: 1 };

function note(s: AreaState, p: Entity, v: { vid: string; char?: string; who: string; they: Matter["they"]; rough: boolean }, act: Act, now: number, how: { started?: boolean; unseen?: boolean }): void {
  const list = (p.player!.kin ??= []);
  const wrong = WRONGS.includes(act);
  /** The same story, worse or better told: one of them is enough. Settled ones start again. */
  const before = list.filter((m) => m.vid === v.vid && WRONGS.includes(m.act) === wrong && m.state !== "done");
  if (before.some((m) => RANK[m.act] >= RANK[act])) return;
  const base = {
    at: now, area: s.area.id, zone: s.area.zone, region: regionHere(s), act, who: v.who, they: v.they, vid: v.vid,
    ...(v.char ? { victim: v.char } : {}), ...(v.rough ? { rough: true as const } : {}), ...(how.started ? { started: true as const } : {}),
    ...(how.unseen && act === "killed" && !v.char ? { unseen: true as const } : {}), state: "open" as const,
  };
  const id = () => `k${hash(`${v.vid}:${act}:${now}:${list.length}`).toString(36)}`;
  let added: Matter[] = [];
  if (v.char) {
    // Somebody with a name has the family they've always had.
    added = chars().flatMap((k) => {
      const tie = k.backstory.ties?.find((x) => x.id === v.char);
      if (!tie || tie.feel === "rival" || (tie.feel === "strained" && !tie.kin) || (tie.feel === "strained" && act === "robbed") || secret(p, k.id, v.char!)) return [];
      return [{ ...base, id: `${id()}${k.id.length}${hash(k.id) % 97}`, rel: tie.kin ?? "friend", kin: k.id, ...(tie.feel === "strained" ? { strained: true as const } : {}) }];
    }).slice(0, 2);
  } else if (before.length) added = [{ ...base, id: id(), rel: before[0]!.rel, ...(before[0]!.kinId ? { kinId: before[0]!.kinId, kinName: before[0]!.kinName } : {}) }];
  else {
    const mine = list.filter((m) => !m.kin && m.state !== "done"), last = Math.max(-Infinity, ...list.filter((m) => !m.kin).map((m) => m.at));
    if (mine.length >= KIN.open || now - last < KIN.every) return;
    if (!chance(`${v.vid}:kin:${act}`, ["killed", "saved", "patched"].includes(act) ? KIN.chance : KIN.minor)) return;
    const rels = RELS[v.they.subject] ?? RELS.they!;
    added = [{ ...base, id: id(), rel: rels[hash(`${v.vid}:rel`) % rels.length]! }];
    // Some raiders' families don't come to talk.
    if (act === "killed" && v.rough && !how.unseen && chance(`${v.vid}:hunt`, KIN.roughFeud)) startFeud(added[0]!, now);
  }
  if (!added.length) return;
  p.player!.kin = [...list.filter((m) => !before.includes(m) && now - m.at < KIN.forget), ...added];
  // The settled go first, then the oldest.
  while (p.player!.kin.length > KIN.max) {
    const i = p.player!.kin.findIndex((m) => m.state === "done");
    p.player!.kin.splice(Math.max(0, i), 1);
  }
  s.touch(p);
}

/** How long ago it has to have been for word to have reached them here. */
function heardBy(s: AreaState, m: Matter, now: number): boolean {
  const wait = s.area.zone === m.zone ? KIN.near : regionHere(s) === m.region ? KIN.region : KIN.far;
  return now - m.at >= wait && now - m.at < KIN.forget;
}

/** How they'd take it. */
export function temperOf(npc: Entity): Temper {
  const code = moralsOf(npc), { aggression, bravery } = profileOf(npc).personality;
  if (code === "ruthless" || (aggression >= 0.55 && bravery >= 0.5)) return "fierce";
  if (code === "peaceful" || bravery < 0.4) return "soft";
  return code === "honorable" ? "cold" : (["soft", "cold", "cold", "fierce"] as const)[hash(`${npc.id}:temper`) % 4]!;
}

/** Their own life already says they have nobody left. */
export const alone = (npc: Entity) => ((npc.attrs?.backstory as Backstory | undefined)?.past ?? []).some((x) => /lost their family/i.test(x));

function mightBe(s: AreaState, npc: Entity, p: Entity, m: Matter, now: number): boolean {
  if (m.kin) return charOf(npc)?.id === m.kin;
  if (m.kinId) return m.kinId === npc.id;
  if (npc.id === m.vid || charOf(npc) || !["survivor", "trader", "guard"].includes(npc.npc?.role ?? "") || alone(npc)) return false;
  if (s.area.zone !== m.zone && regionHere(s) !== m.region) return false;
  if (mattersOf(p).some((x) => x.kinId === npc.id) || attitudeOf(npc, p, now) === "hostile") return false;
  return chance(`${npc.id}:${m.id}`, KIN.match);
}

/** What this person has to take up with the player, if anything. */
function between(s: AreaState, npc: Entity, p: Entity, now: number): Matter | undefined {
  if (!p.player || npc.npc?.temper === "aggressive" || npc.attrs?.kin) return undefined;
  return mattersOf(p).find((m) => {
    if (m.state === "done" && m.lied && m.next !== undefined && now >= m.next) return mightBe(s, npc, p, m, now);
    return (m.state === "open" || m.state === "told") && heardBy(s, m, now) && !(m.unseen && s.area.id === m.area) && !(m.act === "killed" && m.victim && !victimBack(m, now)) && mightBe(s, npc, p, m, now);
  });
}
/** People with names get up again (they were only left for dead), so their families speak once they have. */
const victimBack = (m: Matter, now: number) => now - m.at >= 5 * HOUR;

function free(s: AreaState, npc: Entity, p: Entity, now: number): boolean {
  return isAlive(npc) && isAwake(npc, now) && !npc.conditions?.bound && npc.conditions?.resting !== "sleep" && !npc.attrs?.target && !fighting(npc)
    && !npc.npc?.mind?.leaving && canSee(s, npc, p, now) && canSee(s, p, npc, now);
}

// ---------- In words ----------

function fill(s: AreaState, line: string, m: Matter, npc: Entity, sum = ""): string {
  const t = m.they, thing = m.who.replace(/^an? /i, "");
  const near = m.area === s.area.id, place = near ? "this place" : inSpeech(lookupArea(m.area)?.name ?? "the road");
  const words: Record<string, string> = {
    rel: m.rel, who: m.who, that: /^an? /i.test(m.who) ? `that ${thing}` : m.who, he: t.subject, him: t.object, his: t.determiner,
    was: t.plural ? "were" : "was", place, sum, old: "uncle",
  };
  const spoken = line.replace(/\b(?:over )?at \{place\}/g, near ? "here" : "$&")
    .replace(/\{(v|V):([^{}|]+)\|([^{}|]+)\}/g, (_, __, one: string, many: string) => (t.plural ? many : one))
    .replace(/\{(\w+)\}/g, (token, key: string) => {
      const w = words[key.toLowerCase()];
      return w === undefined ? token : key[0] === key[0]!.toUpperCase() ? capitalize(w) : w;
    });
  return personText(npc, spoken);
}

const name = (npc: Entity) => mk("friendly", capitalize(npc.name));
const named = (npc: Entity, p: Entity) => `${mk(attitudeOf(npc, p) === "hostile" ? "hostile" : "friendly", capitalize(npc.name))}${npc.npc?.mind ? ` (${moodWord(npc.npc.mind.mood)})` : ""}`;

interface Choice { text: string; intent: string; tone?: Tone }

/** Put a line and the replies to it in front of the player. Without replies, that's the end of it. */
export function put(s: AreaState, p: Entity, npc: Entity, line: string, choices: Choice[], now: number, before = ""): Out {
  const was = p.attrs?.dialog as DialogState | undefined;
  const same = was?.with === npc.id;
  const lines = [`${before ? `${name(npc)} ${before}\n` : ""}${named(npc, p)}: "${line}"`];
  if (choices.length) {
    (p.attrs ??= {}).dialog = { char: "", node: "", with: npc.id, area: s.area.id, at: now, since: same ? was!.since : now, choices, log: same ? was!.log : undefined } satisfies DialogState;
    lines.push(...choices.map((c, i) => `  ${optionLine(i + 1, c.text, false, c.tone ?? toneOf(c.intent))}`), `  ${mk("opt", "0) Goodbye.")}`);
  }
  logTalk(p, `${npc.name}: "${line}"`);
  s.touch(p);
  return new Out().to(p.id, lines.join("\n"));
}

export const sumFor = (s: AreaState, npc: Entity, value: number) => {
  const currency = payoutCurrency(s, npc);
  return { currency, amount: Math.max(1, Math.round(value / (TEMPLATES[CURRENCIES[currency]!.template]?.item?.value || 1))) };
};
const amendsFor = (s: AreaState, npc: Entity, m: Matter) => sumFor(s, npc, m.act === "killed" ? (m.victim ? KIN.amends.named : KIN.amends.killed) : m.act === "hurt" ? KIN.amends.hurt : KIN.amends.robbed);
export const canPay = (s: AreaState, p: Entity, x: { currency: string; amount: number }) => balance(s, p, x.currency) >= x.amount;
const dead = (m: Matter) => m.act === "killed" && !m.victim;

export function handOver(s: AreaState, p: Entity, npc: Entity, x: { currency: string; amount: number }, now: number, out: Out): void {
  pay(s, p, { parts: [{ id: x.currency, amount: x.amount }] });
  s.give(npc, CURRENCIES[x.currency]!.template, now, x.amount);
  out.to(p.id, `You hand over ${fmt(x.currency, x.amount)}.`)
    .event({ type: "give", at: now, actor: p.id, target: npc.id, text: `${p.name} paid ${npc.name} ${fmt(x.currency, x.amount)} to make amends` });
}

/** Is this conversation about something they did to somebody's family? */
export const accused = (p: Entity): boolean => !!(p.attrs?.dialog as DialogState | undefined)?.choices?.some((c) => /^kin:\w+:(?:dismiss|never|fight)$/.test(c.intent));

/** What the player can say. Each only once. */
function answers(s: AreaState, p: Entity, npc: Entity, m: Matter, now: number): Choice[] {
  const say = (key: string, lines: string[], sum = "") => ({ text: fill(s, lines[hash(`${npc.id}:${m.id}:${key}`) % lines.length]!, m, npc, sum), intent: `kin:${m.id}:${key}` });
  const act = m.act as Wrong, tried = m.tried ?? [];
  if (!isWrong(m)) {
    return [m.act === "helped" ? undefined : say("how", REPLIES.how.up), say("welcome", REPLIES.welcome), say("worth", REPLIES.worth)].filter((x): x is Choice => !!x);
  }
  if (m.unseen) return [say("never", REPLIES.never), say("found", REPLIES.found), say("confess", m.started ? REPLIES.confessDefence : REPLIES.confess)];
  const x = amendsFor(s, npc, m), sum = fmt(x.currency, x.amount), out: Choice[] = [];
  const hunter = npc.attrs?.kin === m.id;
  if (!tried.includes("defend") && m.lied !== "defend") out.push({ ...say("defend", REPLIES.defend[act]), ...(m.started ? {} : { tone: "lie" as const }) });
  if (!hunter && !tried.includes("sorry")) out.push(say("sorry", REPLIES.sorry));
  if (canPay(s, p, x)) out.push(say("pay", m.victim ? act === "killed" ? REPLIES.pay.named : REPLIES.pay.less : act === "killed" ? REPLIES.pay.killed : REPLIES.pay.less, sum));
  else if (!hunter) out.push(say("owe", REPLIES.owe, sum));
  if (hunter) out.push(...(tried.includes("home") ? [] : [say("home", REPLIES.home)]), say("fight", REPLIES.fight));
  else out.push(say("dismiss", REPLIES.dismiss[act === "killed" && m.rough ? "raider" : act]));
  return out;
}

// ---------- Meeting them ----------

function opens(s: AreaState, p: Entity, npc: Entity, m: Matter, now: number, walkedUp: boolean): Out {
  const temper = temperOf(npc);
  const first = m.state === "open";
  // It has come out.
  const found = m.state === "done" && m.lied;
  if (found) {
    m.state = "open";
    m.tried = [...(m.tried ?? []), "defend"];
    delete m.unseen;
    delete m.next;
    const d = deedsOf(p).find((x) => x.unseen && x.text === `killed ${m.who}` && x.area === m.area);
    if (d) delete d.unseen;
    remember(s, npc, p, now, "heard", `${p.name} lied to me about my ${m.rel}`, -30);
  } else if (first) {
    if (!m.kin) {
      const story = npc.attrs?.backstory as Backstory | undefined;
      if (story && !story.family) story.family = dead(m) ? (m.unseen ? `I'm looking for my ${m.rel}. I haven't heard anything in too long.` : `I had a ${m.rel}. You know what happened.`) : `There's my ${m.rel}. We look after each other.`;
    }
    if (isWrong(m) && !m.unseen) {
      remember(s, npc, p, now, "heard", `${p.name} ${m.act} my ${m.rel}`, m.strained ? -8 : m.act === "killed" ? -22 : -12);
      jot(p, { at: now, kind: "news", text: `${capitalize(commonName(npc))} says ${/^an? /.test(m.who) ? `${m.who} you ${m.act === "hurt" ? "attacked" : m.act}` : m.who} is family`, more: `${capitalize(m.rel)}, they say.`, area: s.area.id, ref: m.id });
    } else if (!isWrong(m)) {
      remember(s, npc, p, now, "care", `${p.name} was good to my ${m.rel}`, KIN.thanked);
      feel(s, npc, 12, `met ${p.name}, who was good to my ${m.rel}`, now);
    }
  }
  if (first || found) m.state = "told";
  m.kinId = npc.id; // Somebody with a name can be a new entity by now.
  m.kinName = npc.name;
  (p.attrs ??= {}).kinAt = now;
  const rel = relationship(npc, p);
  if (rel) rel.lastSeenAt = now;
  s.touch(npc);
  const pool = found ? CAUGHT[found]
    : !isWrong(m) ? (m.rough && m.act !== "saved" && m.act !== "spared" ? THANKS.raider : THANKS[m.act as Right])
    : m.unseen ? first ? SEEN : SEEN_AGAIN
    : !first ? AGAIN[temper]
    : ACCUSE[m.act !== "killed" ? m.act : m.victim ? "named" : m.rough ? "raider" : "killed"][temper];
  const line = fill(s, fresh(s, p, npc, pool), m, npc);
  const manner = walkedUp ? fill(s, fresh(s, p, npc, isWrong(m) ? (m.unseen ? COMES.soft : COMES[temper]) : COMES_GLAD), m, npc) : "";
  return put(s, p, npc, line, answers(s, p, npc, m, now), now, manner);
}

/** A player has walked in: somebody may have been waiting for them. */
export function kinApproach(s: AreaState, p: Entity, now: number): Out {
  const last = p.attrs?.kinAt;
  if (!mattersOf(p).length || talkingNow(s, p) || (typeof last === "number" && now - last < KIN.gap) || s.here().some((e) => e.attrs?.target === p.id)) return new Out();
  for (const npc of s.here()) {
    if (!npc.npc || !person(npc) || !free(s, npc, p, now)) continue;
    const m = between(s, npc, p, now);
    if (m) return opens(s, p, npc, m, now, true);
  }
  return new Out();
}

/** The player has started talking to somebody: this comes before anything else they'd say. */
export function kinTalk(s: AreaState, p: Entity, npc: Entity, now: number): Out | undefined {
  const hunting = npc.attrs?.kin ? mattersOf(p).find((m) => m.id === npc.attrs!.kin && m.kinId === npc.id) : undefined;
  if (hunting && npc.attrs?.kinHold && !npc.attrs.target) return put(s, p, npc, fill(s, fresh(s, p, npc, FOUND_YOU.first), hunting, npc), answers(s, p, npc, hunting, now), now);
  if (!mattersOf(p).length || !person(npc) || !free(s, npc, p, now)) return undefined;
  const m = between(s, npc, p, now);
  return m && opens(s, p, npc, m, now, false);
}

// ---------- The player's answer ----------

/** Something typed instead of picked, taken for the nearest of the replies on offer. */
export function kinMeaning(p: Entity, intent: string, raw: string): string | undefined {
  const on = (p.attrs?.dialog as DialogState | undefined)?.choices?.filter((c) => c.intent.startsWith("kin:"));
  if (!on?.length || intent.startsWith("kin:")) return undefined;
  const pick = (...keys: string[]) => keys.map((k) => on.find((c) => c.intent.endsWith(`:${k}`))?.intent).find(Boolean);
  if (/\b(sorry|apologi[sz]e|forgive)\b/i.test(raw) || intent === "sorry") return pick("sorry", "found", "defend");
  if (/\b(pay|money|make it (?:right|up)|make amends)\b/i.test(raw) || intent === "pay") return pick("pay", "owe", "worth");
  if (/\b(attacked me|came at me|started it|self[- ]defen[cs]e|him or me|her or me|them or me)\b/i.test(raw)) return pick("defend", "confess");
  if (/\b(i (?:killed|did it)|it was me)\b/i.test(raw)) return pick("confess", "sorry");
  if (intent === "threat" || /\b(deserved it|had it coming|get lost|go away|fuck|don't care)\b/i.test(raw)) return pick("dismiss", "home", "fight");
  if (intent === "no") return pick("never", "dismiss");
  if (intent === "thanks" || /\b(welcome|no problem|any ?time|don't mention it)\b/i.test(raw)) return pick("welcome");
  return undefined;
}

/** What talking has to beat: your wits, how you put things, and what's said of you. */
export function convinces(s: AreaState, p: Entity, npc: Entity, dc: number, now: number, out: Out, skill: "persuasion" | "coercion" = "persuasion"): boolean {
  const name = Math.max(-3, Math.min(3, Math.round(opinionOf(npc, p, now) / 12)));
  const ok = s.rng.die(20) + mod((skill === "persuasion" ? p.stats?.wits : p.stats?.str) ?? 10) + skillPower(s, p, skill) + name >= dc;
  practice(s, p, skill, now, out, ok);
  return ok;
}

/** What came of it. `line` is theirs; `more` means there's still something to say. `left` ends the conversation. */
export interface KinAnswer { line?: string; choices?: Choice[]; left?: boolean; out: Out }

export function answerKin(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): KinAnswer {
  const out = new Out();
  const [, id, key = ""] = intent.split(":");
  const m = mattersOf(p).find((x) => x.id === id);
  if (!m || m.kinId !== npc.id || m.state === "done" || !answers(s, p, npc, m, now).some((c) => c.intent === intent)) return { out };
  const temper = m.strained ? "cold" : temperOf(npc);
  const say = (lines: string[]) => fill(s, fresh(s, p, npc, lines), m, npc);
  const warm = (delta: number, why: string) => { remember(s, npc, p, now, delta < 0 ? "heard" : "conversation", why, delta); s.touch(npc); };
  const over = (): void => { m.state = "done"; delete m.next; s.touch(p); };
  const more = (lines: string[]): KinAnswer => { m.tried = [...(m.tried ?? []), key]; s.touch(p); return { line: say(lines), choices: answers(s, p, npc, m, now), out }; };
  /** They leave it there, and think a little better of you than they did. */
  const settle = (lines: string[], delta: number): KinAnswer => { over(); warm(delta, `${p.name} talked to me about my ${m.rel}`); return { line: say(lines), out }; };

  if (npc.attrs?.kin === m.id) return faced(s, p, npc, m, key, now, out);

  switch (key) {
    // Thanks.
    case "how": case "welcome": {
      over();
      makeDeal(s, npc, p, { kind: "favour", text: `looked after my ${m.rel}` }, now);
      return { line: say(key === "how" ? HOW_THEY_ARE : MODEST), out };
    }
    case "worth": {
      over();
      const x = sumFor(s, npc, KIN.reward);
      warm(-10, `${p.name} wanted paying for it`);
      s.give(p, CURRENCIES[x.currency]!.template, now, x.amount);
      return { line: say(WORTH_IT), out: out.to(p.id, `${capitalize(npc.name)} gives you ${fmt(x.currency, x.amount)}.`) };
    }
    // They don't know.
    case "never": case "found": {
      over();
      m.lied = key;
      if (chance(`${m.id}:caught`, KIN.caught)) m.next = now + KIN.caughtAfter;
      if (key === "found") warm(10, `${p.name} told me about my ${m.rel}`);
      return { line: say(key === "found" ? FOUND_DEAD : NEVER_SEEN), out };
    }
    case "confess": {
      delete m.unseen;
      const d = deedsOf(p).find((x) => x.unseen && x.text === `killed ${m.who}` && x.area === m.area);
      if (d) delete d.unseen;
      warm(-18, `${p.name} told me they killed my ${m.rel}`);
      // Saying so straight out is worth something: they'll hear the rest.
      if (m.started && convinces(s, p, npc, KIN.truthDc - 2, now, out)) return settle(BELIEVED[temper], 12);
      m.tried = [...(m.tried ?? []), ...(m.started ? ["defend"] : [])];
      s.touch(p);
      return { line: say(CONFESSED[temper]), choices: answers(s, p, npc, m, now), out };
    }
    // Asked about it.
    case "defend": {
      const lie = !m.started;
      const dc = (lie ? KIN.lieDc : KIN.truthDc) + (temper === "fierce" ? 2 : 0) + (m.rough ? -2 : 0);
      if (!convinces(s, p, npc, dc, now, out)) return more(DOUBTED[temper]);
      if (lie) { m.lied = "defend"; if (chance(`${m.id}:caught`, KIN.caught)) { const r = settle(m.act === "killed" ? BELIEVED[temper] : BELIEVED_LESS[temper], 12); m.next = now + KIN.caughtAfter; return r; } }
      return settle(m.act === "killed" ? BELIEVED[temper] : BELIEVED_LESS[temper], 12);
    }
    case "sorry": {
      const enough = temper === "soft" || (m.act !== "killed" && temper === "cold") || !!m.strained;
      if (enough || convinces(s, p, npc, temper === "fierce" ? 17 : 14, now, out)) return settle(FORGIVEN[dead(m) ? "dead" : "alive"][temper], 10);
      return more(NOT_ENOUGH[temper]);
    }
    case "pay": {
      handOver(s, p, npc, amendsFor(s, npc, m), now, out);
      recordDeed(s, p, "kindness", `made things right with the family of ${m.who}`, 6, now);
      return settle(PAID[dead(m) ? "dead" : "alive"], KIN.settled);
    }
    case "owe": {
      const x = amendsFor(s, npc, m);
      const deal = makeDeal(s, npc, p, { kind: "debt", template: CURRENCIES[x.currency]!.template, qty: x.amount, hours: KIN.weekHours, text: `bring me ${fmt(x.currency, x.amount)} for my ${m.rel}`, amends: m.id }, now);
      if (typeof deal === "string") return more(["You owe me already. Start with that."]);
      m.state = "owes";
      warm(5, `${p.name} means to make amends for my ${m.rel}`);
      return { line: say(OWED), out };
    }
    case "dismiss": {
      warm(KIN.turned, `${p.name} sent me away when I asked about my ${m.rel}`);
      recordDeed(s, p, "violence", `turned away the family of ${m.who}`, -6, now);
      const now_ = temper === "fierce" && m.act === "killed" && !s.area.safe && npc.npc!.temper !== "passive";
      const feud = !m.strained && m.act !== "robbed" && (temper === "fierce" || (temper === "cold" && chance(`${m.id}:feud`, KIN.coldFeud)));
      over();
      if (now_) {
        (npc.attrs ??= {}).target = p.id;
        out.room(`${capitalize(npc.name)} goes for ${p.name}!`, p.id);
        return { line: say(SETTLE_NOW), left: true, out };
      }
      if (feud) startFeud(m, now);
      return { line: say(DISMISSED[feud ? "feud" : "cold"][temper]), left: true, out };
    }
  }
  return { out };
}

/** What a son is to somebody else in the family. */
const OTHER: Record<string, string> = { son: "brother", daughter: "sister", husband: "brother", wife: "sister", partner: "cousin", "oldest friend": "friend" };

function startFeud(m: Matter, now: number): void {
  m.state = "feud";
  m.next = now + KIN.feudAfter;
  m.tried = [];
}

/** A debt for somebody's life, paid or not (deals.ts). */
export function amendsPaid(s: AreaState, p: Entity, npc: Entity, id: string, now: number): string {
  const m = mattersOf(p).find((x) => x.id === id);
  if (!m) return PAID.alive[0]!;
  m.state = "done";
  recordDeed(s, p, "kindness", `made things right with the family of ${m.who}`, 6, now);
  s.touch(p);
  return fill(s, fresh(s, p, npc, PAID_LATE), m, npc);
}
export function amendsBroken(s: AreaState, p: Entity, npc: Entity, id: string, now: number): string {
  const m = mattersOf(p).find((x) => x.id === id);
  if (!m) return NEVER_PAID[0]!;
  if (m.act === "robbed" || m.strained) m.state = "done";
  else startFeud(m, now);
  s.touch(p);
  return fill(s, fresh(s, p, npc, NEVER_PAID), m, npc);
}

// ---------- Somebody comes looking ----------

/** Out in the open, somebody from a family you wronged has found you. They talk first. */
export function kinHunt(s: AreaState, p: Entity, now: number): Out {
  const out = new Out();
  if (!mattersOf(p).length || !p.player?.online || s.area.safe || !s.area.outdoor || talkingNow(s, p) || s.here().some((e) => e.attrs?.target === p.id)) return out;
  const last = p.attrs?.kinHuntAt;
  if (typeof last === "number" && now - last < KIN.feudGap) return out;
  const m = mattersOf(p).find((x) => x.state === "feud" && now >= (x.next ?? 0) && now - x.at < KIN.forget && regionHere(s) === x.region);
  if (!m) return out;
  if (!chance(`${m.id}:${s.area.id}:${Math.floor(now / HOUR)}`, KIN.feudChance)) return out;
  (p.attrs ??= {}).kinHuntAt = now;
  const e = s.spawn("avenger", { area: s.area.id }, now);
  const nth = m.hunted ?? 0, talked = !!m.kinName;
  m.hunted = nth + 1;
  m.kinId = e.id;
  m.kinName = e.name;
  m.tried = [];
  // The one who came to talk was somebody else, so they're something else to each other.
  if (!nth && talked) m.rel = m.victim ? "friend" : OTHER[m.rel] ?? m.rel;
  e.attrs = { ...e.attrs, kin: m.id, kinHold: { p: p.id, until: now + KIN.patience }, leavesAt: now + KIN.stays };
  s.touch(p);
  const line = fill(s, fresh(s, p, e, nth ? FOUND_YOU.last : !dead(m) ? FOUND_YOU.alive : talked ? FOUND_YOU.after : FOUND_YOU.first), m, e);
  out.room(`${capitalize(e.name)} steps out in front of ${p.name}.`, p.id);
  return out.merge(put(s, p, e, line, answers(s, p, e, m, now), now, fill(s, "steps out in front of you, and stops where you can both see what {subject} {verb:has|have} in {their} hand.", m, e)));
}

/** Answering somebody who came for you. */
function faced(s: AreaState, p: Entity, npc: Entity, m: Matter, key: string, now: number, out: Out): KinAnswer {
  const talk = (lines: string[]) => fill(s, fresh(s, p, npc, lines), m, npc);
  const goes = (lines: string[]): KinAnswer => {
    m.state = "done";
    delete m.next;
    out.to(p.id, `${name(npc)}: ${talk(lines)}`);
    walkOff(s, npc, now, out);
    s.touch(p);
    return { left: true, out };
  };
  if (key === "pay") { handOver(s, p, npc, amendsFor(s, npc, m), now, out); return goes(STANDS_DOWN.pay); }
  if (key === "defend" && convinces(s, p, npc, m.started ? KIN.truthDc + 2 : KIN.lieDc + 2, now, out)) return goes(STANDS_DOWN.defend);
  if (key === "home" && convinces(s, p, npc, KIN.homeDc, now, out, "coercion")) return goes(STANDS_DOWN.home);
  if (key === "defend" || key === "home") {
    m.tried = [...(m.tried ?? []), key];
    if (m.tried.length < 2) { s.touch(p); return { line: talk(DOUBTED.fierce), choices: answers(s, p, npc, m, now), out }; }
  }
  out.merge(comesAt(s, p, npc, m, now));
  return { left: true, out };
}

function comesAt(s: AreaState, p: Entity, npc: Entity, m: Matter | undefined, now: number): Out {
  delete npc.attrs!.kinHold;
  npc.attrs!.target = p.id;
  s.touch(npc);
  const out = new Out();
  if (m) out.to(p.id, `${mk("hostile", capitalize(npc.name))}: "${fill(s, fresh(s, p, npc, COMES_AT_YOU), m, npc)}"`);
  return out.to(p.id, mk("warn", `${capitalize(npc.name)} comes at you!`)).room(`${capitalize(npc.name)} goes for ${p.name}!`, p.id);
}

function walkOff(s: AreaState, npc: Entity, now: number, out: Out): void {
  out.room(`${capitalize(npc.name)} turns round and goes back the way ${pronounsOf(npc).subject} came.`);
  out.event({ type: "despawn", at: now, target: npc.id, text: `${npc.name} went home` });
  s.remove(npc.id);
}

/** Those who came for somebody, still waiting for an answer. */
export function kinWaits(s: AreaState, now: number): Out {
  const out = new Out();
  for (const e of s.here()) {
    const hold = e.attrs?.kinHold as { p: string; until: number } | undefined;
    if (!hold || !isAlive(e) || !isAwake(e, now)) continue;
    const p = s.get(hold.p), m = p && mattersOf(p).find((x) => x.id === e.attrs!.kin);
    if (!p || p.loc.area !== s.area.id || e.attrs!.target) { delete e.attrs!.kinHold; s.touch(e); continue; }
    const talking = (p.attrs?.dialog as DialogState | undefined)?.with === e.id;
    if (!isAwake(p, now) || (talking && now < hold.until)) continue;
    if (talking) delete p.attrs!.dialog;
    out.merge(comesAt(s, p, e, m, now));
  }
  return out;
}

/** The player killed one who came. Families only have so many. */
function buried(s: AreaState, p: Entity, id: string, now: number): void {
  const m = mattersOf(p).find((x) => x.id === id);
  if (!m || m.state === "done") return;
  if ((m.hunted ?? 0) < KIN.hunters) { startFeud(m, now); m.next = now + 2 * KIN.feudAfter; } else m.state = "done";
  s.touch(p);
}

// ---------- What you did for them yourself ----------

export interface Owed { what: "saved" | "spared" | "patched" | "freed"; at: number; said?: true }

/** They'll remember this, and mention it another day. */
export function owes(s: AreaState, npc: Entity, p: Entity, what: Owed["what"], now: number): boolean {
  const rel = relationship(npc, p);
  if (!rel || moralsOf(npc) === "feral") return false;
  const again = rel.owed?.some((x) => x.what === what && now - x.at < KIN.every) ?? false;
  if (!again) rel.owed = [...(rel.owed ?? []).filter((x) => x.what !== what), { what, at: now }].slice(-3);
  s.touch(npc);
  return !again;
}

/** Talking again later, they bring it up. Once each. */
export function rememberedGood(s: AreaState, p: Entity, npc: Entity, now: number): string | undefined {
  const x = relationship(npc, p)?.owed?.find((o) => !o.said && now - o.at >= KIN.mention);
  if (!x) return undefined;
  x.said = true;
  s.touch(npc);
  return fresh(s, p, npc, REMEMBERS[x.what]);
}

/** Cut loose by somebody who didn't tie the knots. */
export function freed(s: AreaState, p: Entity, npc: Entity, by: string | undefined, now: number): Out {
  const out = new Out();
  if (!p.player || by === p.name || !person(npc)) return out;
  remember(s, npc, p, now, "care", `${p.name} cut me loose`, 20);
  if (!owes(s, npc, p, "freed", now)) return out;
  if (npc.npc!.temper === "aggressive") relationship(npc, p)!.truceUntil = now + KIN.truce;
  recordDeed(s, p, "kindness", `cut ${commonName(npc)} loose`, 6, now);
  kinHears(s, p, npc, "freed", now);
  return out;
}

/** Look back over what just happened, for anybody who owes somebody something now. */
export function kinEvents(s: AreaState, events: GameEvent[], now: number): Out {
  const out = new Out();
  for (const ev of events) {
    const by = s.get(ev.actor), who = s.get(ev.target);
    if ((ev.type === "knockout" || ev.type === "death") && by?.player && ev.target) out.merge(rescued(s, by, ev, now));
    if (ev.type === "knockout" && by?.player && who?.npc && person(who) && !inBattle(who)) {
      (who.attrs ??= {}).downedBy = { p: by.id, at: now };
      delete who.attrs.leavesAt; // They'll go when they come round.
      s.touch(who);
    }
    // They got what they came for.
    if (ev.type === "knockout" && who?.player && by?.attrs?.kin) {
      const m = mattersOf(who).find((x) => x.id === by.attrs!.kin);
      if (m && m.state !== "done") {
        m.state = "done";
        s.touch(who);
        const text = `${name(by)}: ${fill(s, fresh(s, who, by, AVENGED), m, by)}`;
        out.to(who.id, text).room(text, who.id);
        walkOff(s, by, now, out);
      }
    }
    if (ev.type === "wake" && who?.npc && who.attrs?.downedBy) out.merge(letLive(s, who, now));
  }
  return out;
}

/** Somebody the player just put down had been going for somebody else here. */
function rescued(s: AreaState, p: Entity, ev: GameEvent, now: number): Out {
  const out = new Out();
  for (const w of s.here()) {
    if (!person(w) || w.id === ev.target || w.npc!.temper === "aggressive" || !isAlive(w) || !isAwake(w, now) || inBattle(w) || w.conditions?.bound) continue;
    const foe = w.npc!.mind?.relationships?.[ev.target!];
    if (foe?.lastAttackedAt === undefined || w.npc!.mind?.stand?.as === "join" && w.npc!.mind.stand.with === p.id || now - foe.lastAttackedAt > 20 * MINUTE || now < foe.lastAttackedAt) continue;
    if (attitudeOf(w, p, now) === "hostile" || !canSee(s, w, p, now)) continue;
    // Not if it was this person who went for them.
    if (relationship(w, p)?.lastAttackedAt !== undefined) continue;
    remember(s, w, p, now, "care", `${p.name} saved me from ${plainly(foe.name)}`, KIN.saved);
    if (!owes(s, w, p, "saved", now)) continue;
    feel(s, w, 15, `${p.name} saved me`, now);
    makeDeal(s, w, p, { kind: "favour", text: `got ${plainly(foe.name)} off me` }, now);
    recordDeed(s, p, "kindness", `saved ${commonName(w)}`, 8, now);
    kinHears(s, p, w, "saved", now);
    out.to(p.id, spokenBy(w, personText(w, fresh(s, p, w, RESCUED))));
  }
  return out;
}

/** "X: "..."", or "X gets up. "..."" when it starts with what they do. */
function spokenBy(npc: Entity, line: string): string {
  if (line.startsWith("\"")) return `${name(npc)}: ${line}`;
  return `${name(npc)} ${line.replace(/^(?:he|she|they|xe|ze) /i, "")}`;
}

/** Up again after a beating, when they needn't have been. */
function letLive(s: AreaState, npc: Entity, now: number): Out {
  const out = new Out();
  const down = npc.attrs!.downedBy as { p: string; at: number };
  delete npc.attrs!.downedBy;
  s.touch(npc);
  const p = s.get(down.p);
  if (!p?.player || p.loc.area !== s.area.id || !isAlive(npc)) return out;
  const m = npc.attrs!.kin ? mattersOf(p).find((x) => x.id === npc.attrs!.kin) : undefined;
  if (m) {
    m.state = "done";
    delete m.next;
    s.touch(p);
    out.to(p.id, `${name(npc)}: ${fill(s, fresh(s, p, npc, LET_LIVE), m, npc)}`);
    walkOff(s, npc, now, out);
    return out;
  }
  // Only for somebody who started it: nobody's grateful to be hit and then left.
  const rel = relationship(npc, p);
  if (npc.conditions?.bound || !rel?.theyStarted || heldUp(npc)) return out;
  const odds = moralsOf(npc) === "ruthless" ? KIN.mercy.ruthless : KIN.mercy.other;
  if (!chance(`${npc.id}:mercy:${down.at}`, odds)) return out.to(p.id, spokenBy(npc, personText(npc, fresh(s, p, npc, MERCY.again))));
  remember(s, npc, p, now, "care", `${p.name} had me beaten and let me live`, Math.max(KIN.spared, -opinionOf(npc, p, now)));
  relationship(npc, p)!.truceUntil = now + KIN.truce;
  if (npc.attrs!.target === p.id) delete npc.attrs!.target;
  if (npc.npc!.mind?.reaction?.target === p.id) delete npc.npc!.mind.reaction;
  owes(s, npc, p, "spared", now);
  recordDeed(s, p, "kindness", `let ${commonName(npc)} live`, 4, now);
  kinHears(s, p, npc, "spared", now);
  return out.to(p.id, spokenBy(npc, personText(npc, fresh(s, p, npc, MERCY.leaves))));
}
/** Robbed while they were out. */
const heldUp = (npc: Entity) => !!(npc.attrs?.took as unknown[] | undefined)?.length;

// ---------- Everybody else ----------

/** Blood in a fight: how much more one of them cares about the other (bystanders.ts). */
export function kinBond(w: Entity, x: Entity): number {
  const a = charOf(w), b = a && charOf(x);
  if (!a || !b) return 0;
  const tie = a.backstory.ties?.find((t) => t.id === b.id);
  return !tie ? 0 : tie.feel === "rival" ? -30 : tie.feel === "strained" ? (tie.kin ? 25 : 0) : tie.kin ? 70 : 45;
}

/** Somebody has been asking after this player's victim, and people have noticed. Once per family. */
export function familyTalk(s: AreaState, npc: Entity, p: Entity, now: number): string | undefined {
  const m = mattersOf(p).find((x) => !x.hinted && x.state === "open" && x.act !== "robbed" && s.area.zone === x.zone && now - x.at >= KIN.near && now - x.at < KIN.forget && x.vid !== npc.id && !mightBe(s, npc, p, x, now));
  if (!m || moralsOf(npc) === "ruthless") return undefined;
  if (m.kin && charOf(npc)?.id === m.victim) return undefined;
  m.hinted = true;
  s.touch(p);
  return fill(s, fresh(s, p, npc, !isWrong(m) ? ASKING.good : m.unseen ? ASKING.unknown : dead(m) ? ASKING.dead : ASKING.alive), m, npc);
}

/** They know this player killed somebody of theirs, whatever was settled since. Returns who. */
export const grieves = (p: Entity, npc: Entity): string | undefined =>
  mattersOf(p).find((m) => m.act === "killed" && m.kinId === npc.id && m.lied !== "never" && m.lied !== "found" && !(m.unseen && m.state !== "done"))?.vid;

/** Once it's behind you, you can ask after them. */
export function kinPoints(s: AreaState, npc: Entity, p: Entity, now: number): Point[] {
  const m = mattersOf(p).find((x) => x.state === "done" && x.kinId === npc.id && x.next === undefined && x.lied !== "never");
  if (!m || attitudeOf(npc, p, now) === "hostile" || opinionOf(npc, p, now) < -15) return [];
  const l = dead(m) ? LATER.dead : LATER.alive, intent = `pt:kin:${m.id}`;
  if (askedOf(npc, p, intent, now)) return [];
  return [{ intent, text: fill(s, l.ask[hash(m.id) % l.ask.length]!, m, npc), says: l.says.map((x) => fill(s, x, m, npc)), now: true, weight: 86 }];
}

/** For the game master: who is after this player, or grateful to them, and why. */
export function kinBrief(p: Entity): string[] {
  return mattersOf(p).filter((m) => m.state !== "done").slice(-4).map((m) => {
    const what = m.act === "helped" ? "helped" : m.act;
    const who = m.kinName ? plainly(m.kinName) : m.kin ? CHARACTERS[m.kin]?.name ?? "somebody" : `somebody whose ${m.rel} it was`;
    return `${who}: the actor ${what} ${m.who}, their ${m.rel}${m.unseen ? " (nobody knows it was the actor)" : ""}${m.state === "feud" ? "; the family wants revenge" : m.state === "owes" ? "; amends are owed" : ""}`;
  });
}

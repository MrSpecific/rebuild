/**
 * Scores to settle: somebody you've got to know asks you to get back a thing that was taken from
 * one of their family, by a person who's still about. They have their own idea of what should
 * happen to that person. Whoever has it has a story too, and it isn't always the same one.
 *
 * What you do about it is up to you: ask for it, buy it, frighten it out of them, take it off
 * them, or let them keep it. Then you go back and say what happened, or say something else.
 *
 * It's kept on the player (`player.scores`), so it works across places. The one who has it turns
 * up when the player gets there. If they end up dead they may have a family of their own (kin.ts).
 */
import { HOUR } from "./config";
import { CHARACTERS } from "./characters";
import { fmt } from "./currencies";
import { makeDeal } from "./deals";
import type { Tone } from "./tones";
import { characterFor, type Backstory } from "./dialog";
import { nearbyAreas } from "./gossip";
import { alone, canPay, convinces, handOver, mattersOf, put, sumFor, temperOf, type KinAnswer } from "./kin";
import type { Temper } from "./kin-words";
import { inSpeech } from "./leaving";
import { lookupArea } from "./bookmarks";
import { jot } from "./journal";
import { feel } from "./minds";
import { commonName } from "./naming";
import { personText } from "./pronouns";
import { attitudeOf, relationship, remember } from "./relationships";
import { recordDeed } from "./reputation";
import { AreaState, Out, capitalize, isAlive } from "./state";
import { fresh, hash, wording } from "./talk";
import type { Entity } from "./types";

export const SCORES = {
  /** How many people have something like this on their minds. */
  odds: 0.2,
  /** How often you're told about one, and how long it stays open (game time). */
  every: 48 * HOUR,
  lasts: 14 * 24 * HOUR,
  /** How far away it can be, in steps. */
  steps: 6,
  /** What buying it costs, and what it's worth to them, in item value (a dollar is 0.2). */
  price: 5,
  reward: 8,
  xp: 30,
};

type Truth = "gift" | "need" | "owed" | "spite";
export interface Score {
  id: string;
  at: number;
  giver: string;
  giverName: string;
  temper: Temper;
  from: string;
  /** "sister", and how to speak of them. */
  rel: string;
  she: [string, string, string];
  item: number;
  truth: Truth;
  area: string;
  holder?: string;
  state: "asked" | "open" | "done";
  /** What the player has heard from the one who has it, and how it was left. */
  heard?: true;
  left?: "gave" | "kept" | "dead";
  tried?: string[];
}

const THINGS = [
  { name: "a dented silver lighter", keywords: ["lighter", "silver lighter", "keepsake"], desc: "A silver lighter with a dent in one side. It doesn't light any more. Somebody has scratched two initials into the base." },
  { name: "a child's wristwatch", keywords: ["watch", "wristwatch", "keepsake"], desc: "A small plastic watch, the sort that comes with a cartoon on the face. It stopped at ten past four." },
  { name: "a brass harmonica", keywords: ["harmonica", "keepsake"], desc: "A brass harmonica, worn bright where the thumbs go. Two of the reeds are dead." },
  { name: "a wedding ring on a bootlace", keywords: ["ring", "wedding ring", "bootlace", "keepsake"], desc: "A plain gold ring, threaded on a bootlace that has been knotted and re-knotted." },
  { name: "a folding knife with a bone handle", keywords: ["bone knife", "folding knife", "keepsake"], desc: "A folding knife with a yellowed bone handle. The blade is worn too thin to cut much. Someone has kept it oiled anyway." },
];
const RELS: [string, Score["she"]][] = [["sister", ["she", "her", "her"]], ["brother", ["he", "him", "his"]], ["father", ["he", "him", "his"]], ["mother", ["she", "her", "her"]], ["son", ["he", "him", "his"]], ["daughter", ["she", "her", "her"]]];

const ASIDE = ["You look as though there's something on your mind.", "Is something bothering you?", "You keep looking down the road.", "You've gone quiet. What is it?", "Something's wrong, isn't it?"];
const ASK = ["It's been on my mind, that's all. My {rel} had {thing}. Somebody took it off {him}, the winter {he} died. Now I hear they've been seen at {place}, and they've still got it. I can't go myself. I'd like it back.",
  "You notice things. All right. When my {rel} died, somebody walked off with {thing}. It isn't worth anything, except to me. They say whoever took it is staying around {place}.",
  "Somebody told me something yesterday, and I can't put it down. There's a person at {place} carrying {thing}. That was my {rel}'s. It went missing the week {he} died.",
  "I had a {rel}. {He} had {thing}, and {he} never let go of it. I wasn't there when {he} died, and it was gone when I got there. Now I'm told it's at {place}, in somebody's pocket.",
  "It's a small thing. {Thing}. It was my {rel}'s, and somebody took it while we were burying {him}. They've turned up at {place}. I don't trust myself to go."];
const WHAT_OF_THEM: Record<Temper, string[]> = {
  soft: ["Nothing. I don't want anybody hurt over it. Just ask them for it."],
  cold: ["I want it back. What happens between you and them after that is your business."],
  fierce: ["I want them dead. I'm not going to dress it up. But bring it back, whatever you do."],
};
const TAKEN = ["Thank you. I don't know what you'll find. Come and tell me, either way.", "You will? I'll be here. I'm not going anywhere until I know."];
const REFUSED = ["No. I suppose it isn't. Forget I said anything.", "That's all right. I only said it because you asked."];

/** What they say when you ask for it. */
const TRUTH: Record<Truth, string[]> = {
  gift: ["This? {He} gave it to me. I sat with {him} for two days, at the end, and nobody else came. Did they tell you that? Nobody came."],
  need: ["I took it. My little girl had a fever and I thought somebody would give me medicine for it. Nobody would. She got better on her own, and I still had it. What was I going to do, post it?"],
  owed: ["{He} had my boots off me, and my food, and left me on the road in January. I found {him} in March. {He} didn't look as though it had helped. So I took this. Ask your friend about the boots."],
  spite: ["{He}'s dead. I'm not. That's how it works now, in case nobody told you."],
};
const HANDS_OVER: Record<Truth, string[]> = {
  gift: ["Take it, then. Tell them {he} wasn't frightened. {He} thought I was somebody called Joan. I didn't put {him} right."],
  need: ["Here. I'm sorry. Tell them I'm sorry. Or don't, I don't know which is worse."],
  owed: ["Take it. I never liked looking at it anyway."],
  spite: ["Fine. It's junk. Take it and get out of my sight."],
};
const WONT: Record<Truth, string[]> = {
  gift: ["No. {He} put it in my hand. I'm not giving it to somebody who couldn't be bothered to come."],
  need: ["I can't. She plays with it. She thinks it was mine."],
  owed: ["No. I earned it. Two toes, that cost me."],
  spite: ["No."],
};
const SOLD = ["That's a lot, for something that doesn't do anything. Here.", "All right. I can eat that, and I can't eat this."];
const KEPT = ["You came all this way to say that? Well. Thank you.", "That's decent of you. What will you tell them?"];
const SCARED = ["All right. All right! Take it.", "It isn't worth that. Here. Just go."];
const COME_AND_TAKE = ["Then you'll have to take it.", "I've been threatened by worse than you."];

const BACK = ["You've been. I can see it in your face. What happened?", "You're back. Did you find them?"];
const GOT_IT: Record<Temper, string[]> = {
  soft: ["That's it. That's {his}. Look, there's the mark. Oh. Thank you.", "I'd forgotten how small it was. Thank you."],
  cold: ["That's {his}. I thought it would feel like more than this. Thank you, though. I mean it."],
  fierce: ["You let them walk away? I asked you for one thing. No. No, you brought it back. Give me a minute."],
};
const DEAD: Record<Temper, string[]> = {
  soft: ["Dead? I didn't ask for that. I told you I didn't want that. I don't know if I can keep it now."],
  cold: ["I see. I thought I'd feel something. Thank you for bringing it."],
  fierce: ["Good. Good. I've wanted to hear that for a year. I thought I'd be happier."],
};
const TOLD: Record<Truth, string[]> = {
  gift: ["Two days? They told me {he} was alone. I've hated that person for a year, and they were the only one there. I should have gone. I knew {he} was ill, and I didn't go."],
  need: ["A little girl. Well. {He} would have given it to her, you know. {He} would have given it to her and told me {he} lost it."],
  owed: ["That isn't... no. {He} came home with new boots that winter. {He} said {he} found them. I didn't ask."],
  spite: ["That sounds like the sort of person I thought they'd be. I'm glad I know. I think I'm glad."],
};
const KEEPS: Record<Temper, string[]> = {
  soft: ["Then let them keep it. If you thought so, and you were there. I'm just glad somebody asked."],
  cold: ["You decided that for me, did you? I'd have liked to decide it myself."],
  fierce: ["I sent you for one thing, and you gave it away. Get out of here."],
};
const NOT_FOUND = ["Gone. Well. It was a year ago. Thank you for looking.", "I thought they might be. Thank you for going."];

const holds = (s: AreaState, p: Entity, x: Score) => s.held(p.id).find((e) => e.attrs?.score === x.id);
export const scoresOf = (p: Entity): Score[] => p.player?.scores ?? [];
const open = (p: Entity, now: number) => scoresOf(p).filter((x) => x.state === "open" && now - x.at < SCORES.lasts);
const placeOf = (x: Score) => inSpeech(lookupArea(x.area)?.name ?? "somewhere near here");

function fill(line: string, x: Score, speaker: Entity): string {
  const words: Record<string, string> = { rel: x.rel, he: x.she[0], him: x.she[1], his: x.she[2], thing: THINGS[x.item]!.name, place: placeOf(x) };
  return personText(speaker, line.replace(/\{(\w+)\}/g, (token, key: string) => {
    const w = words[key.toLowerCase()];
    return w === undefined ? token : key[0] === key[0]!.toUpperCase() ? capitalize(w) : w;
  }));
}

/** Somebody you've got to know, with something on their mind. */
export function scoreOffer(s: AreaState, p: Entity, npc: Entity, now: number): { text: string; intent: string } | undefined {
  if (!p.player || !["survivor", "trader", "guard"].includes(npc.npc?.role ?? "") || npc.npc?.temper === "aggressive" || npc.npc?.owner || npc.attrs?.score || npc.attrs?.kin || characterFor(CHARACTERS, npc) || alone(npc)) return undefined;
  if (hash(`${npc.id}:score`) % 1000 >= SCORES.odds * 1000 || attitudeOf(npc, p, now) === "hostile") return undefined;
  const talk = relationship(npc, p)?.talk;
  if (attitudeOf(npc, p, now) !== "friendly" && !talk?.told.includes("story")) return undefined;
  if (mattersOf(p).some((m) => m.kinId === npc.id) || scoresOf(p).some((x) => x.giver === npc.id ? x.state !== "asked" : x.state !== "asked" && now - x.at < SCORES.every)) return undefined;
  if (!scoresOf(p).some((x) => x.giver === npc.id) && !target(s, npc)) return undefined;
  return { text: wording(npc, "score", ASIDE), intent: "score:ask" };
}

/** Somewhere a person could be lying low: a walk away, not somewhere guarded, not a room in the same building. */
function target(s: AreaState, npc: Entity): string | undefined {
  const all = nearbyAreas(s.area.id, SCORES.steps).filter((n) => n.steps.length >= 2 && !n.area.safe && n.area.name !== s.area.name && !n.area.exits.some((x) => x.hidden));
  return all.length ? all[hash(`${npc.id}:where`) % all.length]!.area.id : undefined;
}

type Choice = { text: string; intent: string; tone?: Tone };
const say = (x: Score, key: string, text: string, tone?: Tone): Choice => ({ text, intent: `score:${x.id}:${key}`, ...(tone ? { tone } : {}) });

function withHolder(s: AreaState, p: Entity, npc: Entity, x: Score): Choice[] {
  const price = sumFor(s, npc, SCORES.price), tried = x.tried ?? [];
  return [
    ...(tried.includes("ask") ? [] : [say(x, "ask", x.heard ? "It still ought to go back to them. Please." : "It isn't yours.")]),
    ...(canPay(s, p, price) ? [say(x, "buy", `I'll give you ${fmt(price.currency, price.amount)} for it.`)] : []),
    say(x, "force", "Hand it over, or I'll take it."),
    ...(x.heard ? [say(x, "keep", "Keep it.")] : []),
  ];
}

function withGiver(s: AreaState, p: Entity, x: Score): Choice[] {
  if (holds(s, p, x)) {
    if (x.left === "dead") return [say(x, "dead", "Here it is. They're dead."), say(x, "alive", "Here it is. I didn't see who had it.", "lie")];
    return [say(x, "alive", "Here it is. I let them go."), ...(x.heard ? [say(x, "truth", "Here it is. There's something you should hear, though.")] : []), ...(x.temper === "fierce" ? [say(x, "dead", "Here it is. They're dead.", "lie")] : [])];
  }
  if (x.left === "dead") return [say(x, "dead", "They're dead. I don't have it with me."), say(x, "nothing", "I couldn't find them.")];
  return [...(x.left === "kept" ? [say(x, "kept", "I found them. I let them keep it. Let me tell you why.")] : []), say(x, "nothing", "I couldn't find them.")];
}

/** Talking to either of them, before anything else is said. */
export function scoreTalk(s: AreaState, p: Entity, npc: Entity, now: number): Out | undefined {
  if (!scoresOf(p).length || npc.attrs?.target === p.id) return undefined;
  const has = open(p, now).find((x) => x.id === npc.attrs?.score);
  if (has && !has.left) {
    const thing = THINGS[has.item]!.name.replace(/^an? /, "");
    return put(s, p, npc, fill(fresh(s, p, npc, ["What are you looking at? Oh. This.", "If you want something, say so."]), has, npc), withHolder(s, p, npc, has), now, `sees you looking at the ${thing}, and closes a hand round it.`);
  }
  const x = open(p, now).find((y) => y.giver === npc.id && (y.left || holds(s, p, y)));
  return x && put(s, p, npc, fill(fresh(s, p, npc, BACK), x, npc), withGiver(s, p, x), now);
}

/** The player's answer, or question. */
export function answerScore(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): KinAnswer {
  const out = new Out();
  if (intent === "score:ask") return asked(s, p, npc, now, out);
  const [, id, key = ""] = intent.split(":");
  const x = scoresOf(p).find((y) => y.id === id);
  if (!x || x.state === "done") return { out };
  const line = (lines: string[]) => fill(fresh(s, p, npc, lines), x, npc);
  s.touch(p);
  if (x.state === "asked") {
    if (npc.id !== x.giver) return { out };
    if (key === "what") return { line: line(WHAT_OF_THEM[x.temper]), choices: [say(x, "yes", "I'll go."), say(x, "no", "That's not my fight.")], out };
    if (key === "no") { x.state = "done"; return { line: line(REFUSED), out }; }
    x.state = "open";
    x.at = now;
    npc.npc!.roams = false; // They said they'd be here.
    s.touch(npc);
    jot(p, { at: now, kind: "news", text: `${x.giverName} wants ${THINGS[x.item]!.name} back`, more: `It was their ${x.rel}'s. Whoever took it has been seen at ${placeOf(x)}.`, area: s.area.id, ref: x.id });
    return { line: line(TAKEN), out };
  }
  if (npc.attrs?.score === x.id && !x.left) return holder(s, p, npc, x, key, now, out, line);
  if (npc.id === x.giver && withGiver(s, p, x).some((c) => c.intent === intent)) return told(s, p, npc, x, key, now, out, line);
  return { out };
}

function asked(s: AreaState, p: Entity, npc: Entity, now: number, out: Out): KinAnswer {
  let x = scoresOf(p).find((y) => y.giver === npc.id && y.state === "asked");
  if (!x) {
    const area = target(s, npc);
    if (!area || !scoreOffer(s, p, npc, now)) return { out };
    const [rel, she] = RELS[hash(`${npc.id}:srel`) % RELS.length]!;
    x = { id: `s${hash(`${npc.id}:${now}`).toString(36)}`, at: now, giver: npc.id, giverName: commonName(npc), temper: temperOf(npc), from: s.area.id, rel, she,
      item: hash(`${npc.id}:thing`) % THINGS.length, truth: (["gift", "need", "owed", "spite"] as const)[hash(`${npc.id}:truth`) % 4]!, area, state: "asked" };
    p.player!.scores = [...scoresOf(p).filter((y) => now - y.at < SCORES.lasts), x].slice(-5);
    const story = npc.attrs?.backstory as Backstory | undefined;
    if (story && !story.family) story.family = `There was my ${rel}. Not any more.`;
    s.touch(npc);
    s.touch(p);
  }
  return { line: fill(fresh(s, p, npc, ASK), x, npc), choices: [say(x, "yes", "I'll see what I can do."), say(x, "what", "What do you want to happen to them?"), say(x, "no", "That's not my fight.")], out };
}

function handsOver(s: AreaState, p: Entity, npc: Entity, x: Score): void {
  const it = s.contents(npc.id).find((e) => e.attrs?.score === x.id);
  if (it) { it.loc = { in: p.id }; s.touch(it); }
  x.left = "gave";
}

function holder(s: AreaState, p: Entity, npc: Entity, x: Score, key: string, now: number, out: Out, line: (l: string[]) => string): KinAnswer {
  const thing = THINGS[x.item]!.name;
  const got = () => { handsOver(s, p, npc, x); out.to(p.id, `${capitalize(npc.name)} gives you ${thing}.`); };
  switch (key) {
    case "ask": {
      if (!x.heard) {
        x.heard = true;
        return { line: line(TRUTH[x.truth]), choices: withHolder(s, p, npc, x), out };
      }
      if (convinces(s, p, npc, { need: 9, gift: 11, owed: 12, spite: 17 }[x.truth], now, out)) { got(); return { line: line(HANDS_OVER[x.truth]), left: true, out }; }
      x.tried = [...(x.tried ?? []), "ask"];
      return { line: line(WONT[x.truth]), choices: withHolder(s, p, npc, x), out };
    }
    case "buy": {
      const price = sumFor(s, npc, SCORES.price);
      if (!canPay(s, p, price)) return { out };
      handOver(s, p, npc, price, now, out);
      got();
      return { line: line(SOLD), left: true, out };
    }
    case "force": {
      recordDeed(s, p, "violence", `threatened ${commonName(npc)}`, -4, now);
      if (convinces(s, p, npc, x.truth === "spite" ? 14 : 11, now, out, "coercion")) {
        got();
        remember(s, npc, p, now, "threat", `${p.name} threatened me`, -25);
        return { line: line(SCARED), left: true, out };
      }
      if (!s.area.safe) {
        npc.attrs!.target = p.id;
        s.touch(npc);
        out.room(`${capitalize(npc.name)} goes for ${p.name}!`, p.id);
      }
      return { line: line(COME_AND_TAKE), left: true, out };
    }
    case "keep":
      x.left = "kept";
      remember(s, npc, p, now, "care", `${p.name} let me keep it`, 20);
      return { line: line(KEPT), left: true, out };
  }
  return { out };
}

function told(s: AreaState, p: Entity, npc: Entity, x: Score, key: string, now: number, out: Out, line: (l: string[]) => string): KinAnswer {
  x.state = "done";
  delete npc.npc!.roams;
  const it = holds(s, p, x);
  if (it && key !== "nothing") {
    it.loc = { in: npc.id };
    s.touch(it);
    out.to(p.id, `You hand over ${it.name}.`);
    recordDeed(s, p, "kindness", `got something back for ${commonName(npc)}`, 8, now);
  }
  const good = (n: number, why: string) => { remember(s, npc, p, now, n < 0 ? "heard" : "care", why, n); feel(s, npc, Math.sign(n) * 8, why, now); };
  const thanks = () => { makeDeal(s, npc, p, { kind: "favour", text: `went and got ${THINGS[x.item]!.name.replace(/^an? /, `my ${x.rel}'s `)}` }, now); };
  switch (key) {
    case "nothing": good(3, `${p.name} went looking for me`); return { line: line(NOT_FOUND), out };
    case "kept": good({ soft: 12, cold: -8, fierce: -25 }[x.temper], `${p.name} let them keep it`); return { line: `${line(x.truth === "spite" ? ["{He} would have laughed at that."] : TOLD[x.truth])} ${line(KEEPS[x.temper])}`, out };
    case "truth": good(25, `${p.name} brought it back and told me the truth`); thanks(); return { line: line(TOLD[x.truth]), out };
    case "dead": good({ soft: -10, cold: 15, fierce: 35 }[x.temper], `${p.name} brought it back`); if (x.temper !== "soft") thanks(); return { line: line(DEAD[x.temper]), out };
    default: good({ soft: 25, cold: 20, fierce: 10 }[x.temper], `${p.name} brought it back`); thanks(); return { line: line(x.temper === "fierce" && x.left === "dead" ? ["You didn't see. Right. Well, it's here. Thank you."] : GOT_IT[x.temper]), out };
  }
}

/** The player has got to where somebody was seen: there they are, if it isn't already settled. */
export function scoreArrives(s: AreaState, p: Entity, now: number): Out {
  const out = new Out();
  if (!p.player?.online) return out;
  for (const x of open(p, now)) {
    if (x.area !== s.area.id || x.left || holds(s, p, x)) continue;
    const here = x.holder ? s.get(x.holder) : undefined;
    if (here && isAlive(here) && here.loc.area === s.area.id) continue;
    if (x.holder && s.here().some((e) => e.kind === "item" && s.contents(e.id).some((i) => i.attrs?.score === x.id))) continue; // Still on the body.
    const thing = THINGS[x.item]!;
    const e = s.spawn("keepsake_holder", { area: s.area.id }, now);
    e.attrs = { ...e.attrs, score: x.id, leavesAt: now + 6 * HOUR };
    s.spawn("keepsake", { in: e.id }, now, { name: thing.name, keywords: thing.keywords, desc: thing.desc, attrs: { score: x.id, tags: ["keepsake"] } });
    x.holder = e.id;
    s.touch(p);
    out.to(p.id, `${capitalize(e.name)} is sitting by ${s.area.outdoor ? "the side of the way" : "the wall"}, turning ${thing.name} over and over in one hand.`);
  }
  return out;
}

/** Settled the hard way: noted when it happens, so whoever asked can be told. */
export function scoreKilled(s: AreaState, p: Entity, victim: Entity): void {
  const x = scoresOf(p).find((y) => y.id === victim.attrs?.score && y.state === "open");
  if (!x) return;
  x.left = "dead";
  s.touch(p);
}

/** For the list of jobs. */
export function openScores(p: Entity, now: number): { id: string; title: string; about: string; back: string; area: string; from: string; ready: boolean }[] {
  return open(p, now).map((x) => ({
    id: x.id, title: `${capitalize(THINGS[x.item]!.name)} for ${x.giverName}`, about: `It was their ${x.rel}'s. Whoever has it was seen at ${placeOf(x)}.`,
    back: `${capitalize(x.giverName)} is at ${inSpeech(lookupArea(x.from)?.name ?? "the same place")}.`, area: x.area, from: x.from, ready: !!x.left,
  }));
}

/**
 * What people say about a player, and how it shows. The deeds and the sums are in reputation.ts;
 * this is how they come out.
 *
 * - Walking in: people who've heard of you don't announce it. One of them might move their bag,
 *   go quiet, or give you a nod (noticeStranger).
 * - Talking: once in a while somebody alludes to a story (remark). Chatty people bring up small
 *   things, others only big ones. Once one person has raised it, the rest leave it for a while,
 *   and nobody raises the same story twice.
 * - Asked outright ("what do people say about me?"), they tell you what they've heard (hearsay).
 * - Stories lose detail as they travel: here it's "that raider", across the zone "a raider, over
 *   at the Rail Yard", and a zone away only "someone who looks like you".
 */
import { lookupArea } from "./bookmarks";
import { HOUR } from "./config";
import { factionNotice, factionSays, standingLines } from "./factions";
import { profileOf } from "./minds";
import { commonName, plainly } from "./naming";
import { varyLine } from "./narration";
import { attitudeOf, moralsOf, relationship, remember } from "./relationships";
import { REPUTATION, deedsOf, heardOf, reach, weighs, weightOf, zoneOf, type Deed } from "./reputation";
import { capitalize, type AreaState } from "./state";
import type { Entity, MoralCode } from "./types";

export const WORD = {
  /** After someone brings a story up, how long before anyone else does. */
  quietFor: 12 * HOUR,
  /** How big a story has to be to bring up: for the most talkative person, and the least. */
  chatty: 4,
  reserved: 12,
  /** At most one stranger visibly knows who you are in this long. */
  noticeGap: 2 * HOUR,
  maxRaised: 8,
};

type Act = "killed" | "attacked" | "robbed" | "threatened" | "patched" | "gave" | "helped" | "kept" | "late" | "broke" | "debt" | "other";
const ACTS: [Act, RegExp][] = [
  ["killed", /^killed (.+)$/], ["attacked", /^attacked (.+)$/], ["robbed", /^were caught stealing from (.+)$/],
  ["threatened", /^threatened (.+)$/], ["patched", /^patched up (.+)$/],
  ["gave", /^were generous to (.+)$/], ["helped", /^helped (.+) out$/], ["kept", /^kept their word to (.+)$/],
  ["late", /^made good on a late promise to (.+)$/], ["broke", /^broke their word to (.+)$/], ["debt", /^skipped out on a debt to (.+)$/],
];

function actOf(d: Deed): { act: Act; who: string } {
  for (const [act, re] of ACTS) {
    const m = re.exec(d.text);
    if (m) return { act, who: plainly(m[1]!) };
  }
  return { act: "other", who: "" };
}

const ARTICLE = /^an? /i;
function plural(noun: string): string {
  const of = /^(\S+)( of .+)$/.exec(noun);
  if (of) return plural(of[1]!) + of[2];
  return /man$/.test(noun) ? noun.replace(/man$/, "men") : /[^aeiou]y$/.test(noun) ? noun.replace(/y$/, "ies") : /(s|x|ch|sh)$/.test(noun) ? `${noun}es` : `${noun}s`;
}

/** "a rag picker" as several of them: "rag pickers". */
export function pluralOf(who: string): string {
  const noun = who.replace(ARTICLE, "");
  return /\b(?:deer|elk|sheep)$/.test(noun) ? noun : plural(noun);
}

/** "a raider", "a couple of raiders", "a lot of raiders"; a name stays a name. */
function many(who: string, count = 1): string {
  if (count < 2 || !ARTICLE.test(who)) return who;
  return `${count === 2 ? "a couple of" : count < 6 ? "a few" : "a lot of"} ${plural(who.replace(ARTICLE, ""))}`;
}
/** "that raider", "those raiders", "Mara". */
function those(who: string, count = 1): string {
  if (!ARTICLE.test(who)) return who;
  return count > 1 ? `those ${plural(who.replace(ARTICLE, ""))}` : `that ${who.replace(ARTICLE, "")}`;
}

const lowerThe = (name: string) => name.replace(/^The\b/, "the");
type Distance = "here" | "near" | "far";
function distance(d: Deed, area: string | undefined, zone: string | undefined): Distance {
  return d.area === area ? "here" : zone && d.zone === zone ? "near" : "far";
}
function zoneName(s: AreaState, id: string | undefined): string {
  return lowerThe(s.zones.find((z) => z.id === id)?.name ?? "somewhere down the road");
}
function where(s: AreaState, d: Deed, how: Distance): string {
  if (how === "here") return "here";
  if (how === "far") return `over in ${zoneName(s, d.zone)}`;
  const place = lookupArea(d.area)?.name;
  return place ? `over at ${lowerThe(place)}` : "near here";
}

/** One kind of deed as a plain clause, after "you" or "they": "killed a few raiders", "never paid Mara back". */
function clause(act: Act, who: string, you: boolean): string {
  switch (act) {
    case "killed": return `killed ${who}`;
    case "attacked": return `went for ${who}`;
    case "robbed": return `got caught stealing from ${who}`;
    case "threatened": return `leaned on ${who}`;
    case "patched": return `patched ${who} up`;
    case "gave": return `were good to ${who}`;
    case "helped": return `helped ${who} out`;
    case "kept": return `kept ${you ? "your" : "their"} word to ${who}`;
    case "late": return `came good with ${who} in the end`;
    case "broke": return `let ${who} down`;
    case "debt": return `never paid ${who} back`;
    case "other": return who;
  }
}
export function retell(d: Deed, you = false): string {
  const { act, who } = actOf(d);
  const text = plainly(d.text);
  return clause(act, act === "other" ? (you ? text.replace(/\btheir\b/, "your") : text) : many(who, d.count), you);
}

const list = (x: string[]) => (x.length < 3 ? x.join(" and ") : `${x.slice(0, -1).join(", ")}, and ${x.at(-1)}`);

/** Several deeds in one breath: like with like, and each place said once. */
function retellAll(s: AreaState, deeds: Deed[], you: boolean): string {
  const places = new Map<string, Deed[]>();
  for (const d of deeds) {
    const how = distance(d, s.area.id, s.area.zone);
    const said = lookupArea(d.area)?.name;
    const place = how === "here" || (said && d.text.includes(said)) ? "" : ` ${where(s, d, how)}`;
    places.set(place, [...(places.get(place) ?? []), d]);
  }
  return list([...places].map(([place, ds]) => {
    const acts = new Map<Act, Deed[]>();
    for (const d of ds) { const { act } = actOf(d); acts.set(act, [...(acts.get(act) ?? []), d]); }
    return list([...acts].flatMap(([act, same]) => act === "other" ? same.map((d) => retell(d, you))
      : [clause(act, list([...new Set(same.map((d) => many(actOf(d).who, d.count)))]), you)])) + place;
  }));
}

/** Which way a story sits with this person. */
type Tone = "good" | "bad";

/** Ways to bring a story up without reciting it. */
function allusions(s: AreaState, d: Deed, how: Distance, tone: Tone, code: MoralCode, friend: boolean): string[] {
  const { act, who } = actOf(d);
  const n = d.count ?? 1;
  const at = where(s, d, how);
  const zone = zoneName(s, d.zone);
  const them = those(who, n);
  const Teller = ARTICLE.test(who) ? `Some ${who.replace(ARTICLE, "")}` : who;

  if (d.unseen) {
    return [
      `They found ${many(who, n)} dead ${at}. You'd have been through there about then.`,
      `Somebody killed ${many(who, n)} ${at}, and nobody saw who. People wonder, that's all.`,
    ];
  }
  if (code === "ruthless") {
    if (d.kind === "protection") return tone === "bad" ? [`${n > 1 ? "A few of ours" : "One of ours"} didn't come back. I think you know why.`, `I knew ${them}. Keep that in mind.`] : [];
    if (d.kind === "violence" && tone === "good") return ["You're not as soft as you look, from what I'm told.", `I know what you did ${at}. We might get along.`];
    if (d.kind === "theft" && tone === "good") return ["Light fingers, they tell me. Keep them off my things."];
  }
  if (tone === "bad" && friend) return ["Somebody told me something about you. I said they had the wrong person. Don't make me a liar."];
  if (how === "far") {
    if (d.kind === "theft") return [`Somebody came through from ${zone} complaining about a thief. Described you pretty well.`];
    if (d.kind === "word") return tone === "good" ? [`There's someone out in ${zone} who says you're good for what you owe. If that was you.`] : [`Someone in ${zone} is still waiting on you, the way I hear it. Or on someone like you.`];
    return tone === "good"
      ? [`You look like someone in a story I heard, out of ${zone}. It was a good story.`, `There's talk out of ${zone} about somebody who helps people. I pictured them taller.`]
      : [`There's a story come out of ${zone}, about somebody who looks a lot like you. It doesn't end well.`, `I had someone in from ${zone} last week. They wouldn't have sat down with you here.`];
  }
  if (tone === "good") {
    if (act === "killed") return [`That was you, with ${them}? Well. Somebody had to.`, `It's been quieter ${at} lately. I hear that's your doing.`, `I'm sleeping better since ${them}. I won't ask how it went.`];
    if (d.kind === "word") return [`${Teller} says you do what you say you'll do. There's not much of that about.`, "They say you're good for it. I'll remember that."];
    if (act === "gave" || act === "helped" || act === "patched") return [`${Teller} was telling me about you. Only good things.`, `You did right by ${them}. People notice.`, `${Teller} speaks well of you, you know.`];
    return [`So you're the one who ${retell(d, true)}. Huh.`, `Is it true, you ${retell(d, true)}? I'd have liked to see that.`];
  }
  if (act === "killed") return [`I know what happened to ${them}. Let's keep this short.`, `People are still talking about ${them}. They stop when you come in. You'll have noticed.`, "Keep your hands where they are and we'll get along."];
  if (act === "threatened") return [`${Teller} came by, white as a sheet. Your name came up.`, "Whatever you're about to ask for, ask nicely."];
  if (act === "attacked") return [`I saw the state ${them} came back in.`, `You and ${them}. I don't want to know whose fault it was. I just don't want it here.`];
  if (d.kind === "theft") return [`${Teller} told me to watch my pockets.`, "Looking's free. Just keep your hands where I can see them.", "I count my things twice these days. No offence."];
  if (d.kind === "word") return [`${Teller} is still waiting on you, the way I hear it.`, "With you, I'd want it up front."];
  return [`There's a story going round that you ${retell(d, true)}. I hope it's only a story.`];
}

/** Have they dealt with this player themselves, beyond passing the time of day? */
export function knows(npc: Entity, p: Entity): boolean {
  return !!relationship(npc, p)?.memories.some((m) => m.kind !== "heard" && m.kind !== "conversation");
}

/** What this person has heard that they weren't part of themselves, biggest first. */
function heardAbout(npc: Entity, p: Entity, now: number, zone?: string): { d: Deed; v: number }[] {
  const code = moralsOf(npc);
  if (code === "feral") return [];
  const area = npc.loc.area, z = zone ?? zoneOf(area), self = commonName(npc);
  return deedsOf(p).map((d) => ({ d, v: weighs(d, area, z, code, now) }))
    .filter(({ d, v }) => v && (ARTICLE.test(self) || actOf(d).who !== self))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
}

/** Now and then, talking to someone, they let slip that they've heard about you. */
export function remark(s: AreaState, npc: Entity, p: Entity, now: number): string | undefined {
  const rel = relationship(npc, p);
  if (!rel || p.kind !== "player") return undefined;
  const side = factionSays(s, npc, p, now);
  if (side) return side;
  const deeds = heardAbout(npc, p, now, s.area.zone);
  if (deedsOf(p).some((d) => d.told !== undefined && now - d.told < WORD.quietFor)) return undefined;
  const needed = WORD.reserved - (WORD.reserved - WORD.chatty) * profileOf(npc).personality.sociability;
  const pick = deeds.find(({ d, v }) => Math.abs(v) >= (d.unseen ? needed * REPUTATION.unseenWeight : needed) && !rel.raised?.includes(d.first ?? d.at));
  if (!pick) return undefined;
  const { d, v } = pick;
  const options = allusions(s, d, distance(d, s.area.id, s.area.zone), v > 0 ? "good" : "bad", moralsOf(npc), attitudeOf(npc, p, now) === "friendly" && knows(npc, p));
  if (!options.length) return undefined;
  rel.raised = [...(rel.raised ?? []), d.first ?? d.at].slice(-WORD.maxRaised);
  d.told = now;
  s.touch(npc);
  s.touch(p);
  return capitalize(varyLine(s, p, `word:${actOf(d).act}:${v > 0}`, options));
}

/** Asked straight out, what they've heard. Nothing if nothing has reached them. */
export function hearsay(npc: Entity, about: Entity, you: boolean, now: number, s: AreaState): string | undefined {
  if (about.kind !== "player") return undefined;
  const known = heardAbout(npc, about, now, s.area.zone).filter(({ d, v }) => !d.unseen && Math.abs(v) >= 1).slice(0, 2);
  if (!known.length) return undefined;
  return `${you ? "They say you" : "Word is they"} ${retellAll(s, known.map((x) => x.d), you)}.`;
}

/** A stranger who has heard of the player lets it show as they walk in. Rarely more than one. */
export function noticeStranger(s: AreaState, npc: Entity, p: Entity, now: number): string | undefined {
  if (!npc.npc || p.kind !== "player" || relationship(npc, p)) return undefined;
  const last = p.attrs?.noticedAt;
  if (typeof last === "number" && now - last < WORD.noticeGap) return undefined;
  const side = factionNotice(s, npc, p, now);
  if (side) {
    (p.attrs ??= {}).noticedAt = now;
    s.touch(p);
    remember(s, npc, p, now, "heard", `heard about ${p.name}`, 0);
    return `${capitalize(npc.name)} ${side}`;
  }
  const code = moralsOf(npc);
  const { score, top } = heardOf(npc, p, code, now, s.area.zone);
  if (!top || Math.abs(score) < REPUTATION.noticeAt) return undefined;
  (p.attrs ??= {}).noticedAt = now;
  s.touch(p);
  remember(s, npc, p, now, "heard", `heard about ${p.name}`, 0);
  const sign = score > 0 ? "good" : "bad";
  const manner = code === "ruthless"
    ? score > 0 ? ["looks you over and gives you a slow nod.", "moves over to let you by, which you get the feeling is rare."]
      : ["looks at you a moment too long, and spits.", "says something under their breath as you come in. It isn't hello."]
    : score > 0 ? ["looks up, seems to place you, and nods.", "makes room for you without being asked.", "looks at you twice, and almost smiles."]
      : top.kind === "theft" ? ["sees you and moves their bag to the other side.", "puts a hand over their pocket as you pass."]
      : ["sees you and stops talking.", "takes half a step back, and tries to make it look like nothing.", "finds something to look at that isn't you."];
  return `${capitalize(npc.name)} ${varyLine(s, p, `notice:${sign}`, manner)}`;
}

/** 'reputation': what's being said around here, as far as it has got. */
export function reputationReport(s: AreaState, p: Entity, now: number): string {
  const { id, zone } = s.area;
  const known = deedsOf(p).filter((d) => weightOf(d, now) >= 1).sort((a, b) => weightOf(b, now) - weightOf(a, now));
  const said = known.filter((d) => !d.unseen && reach(d, id, zone, now) > 0);
  const local = said.filter((d) => distance(d, id, zone) !== "far").slice(0, 4);
  const far = said.filter((d) => distance(d, id, zone) === "far").slice(0, 2);
  const here = zone ? zoneName(s, zone) : "here";
  const lines: string[] = [];
  if (!said.length) lines.push(`Nobody around ${here} has much to say about you.`);
  else {
    const score = said.reduce((n, d) => n + weighs(d, id, zone, "pragmatic", now), 0);
    lines.push(score >= 15 ? `You've a good name around ${here}.` : score <= -15 ? `You've a bad name around ${here}.` : score >= 4 ? `People around ${here} are starting to like what they hear.`
      : score <= -4 ? `People around ${here} are starting to wonder about you.` : `One or two people around ${here} have heard of you.`);
    if (local.length) lines.push(`They say you ${retellAll(s, local, true)}.`);
    if (far.length) lines.push(`Word has come from further off that you ${retellAll(s, far, true)}.`);
  }
  const secret = known.find((d) => d.unseen && reach(d, id, zone, now) > 0);
  lines.push(...standingLines(p, now));
  if (secret) lines.push(`Nobody knows who killed ${many(actOf(secret).who, secret.count)}${secret.area === id ? "" : ` ${where(s, secret, "near")}`}. They wonder.`);
  return lines.join(" ");
}

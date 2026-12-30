/**
 * Telling people what you've seen out there: raiders at a crossing, a patrol on the road, who holds a post.
 *
 * What can be told is only what the player knows: their own dated reports (territory.ts), or animals that
 * would go for a person. Telling somebody hands them the same report, so everything reports already do
 * follows from it: they pass it on, it reaches their faction's briefings when it gets to a post, and the
 * faction goes to look (territory-director.ts). This file is the choosing, the wording and the thanks.
 */
import { lookupArea } from "./bookmarks";
import { HOUR, MINUTE } from "./config";
import { FACTIONS, factionOf, shiftStanding } from "./factions";
import { t as mk } from "./markup";
import { commonName, plainly } from "./naming";
import { attitudeOf, relationship } from "./relationships";
import { howMany, kindFor, seenBy, whenWords, type Kind } from "./sightings";
import { canSee } from "./stealth";
import { Out, capitalize, isAlive, isAwake, type AreaState } from "./state";
import { fresh } from "./talk";
import { FACTION_POSTS, TERRITORY, factionName, forceFaction, hostileFactions, reportsOf, shareReport, type IntelReport } from "./territory";
import { reportsToTell } from "./territory-talk";
import type { Entity } from "./types";
import { pluralOf } from "./word";

export const TIPS = {
  /** Older than this isn't worth stopping somebody for, unless they're in a faction that keeps records. */
  news: 24 * HOUR,
  faction: 72 * HOUR,
  /** Offered at once. */
  shown: 4,
  /** What a faction thinks of you for something they can use, and the most a game day of it is worth. */
  standing: 2,
  perDay: 6,
  /** What it costs with the people you've told on, when one of them hears you do it. */
  overheard: -2,
  /** Places with dangerous animals a player remembers, and somebody told about them. */
  animals: 12,
  /** How long before they mention it. */
  recall: 6 * HOUR,
};

/** Animals that would go for you, where and when you saw them. */
export interface AnimalSighting { area: string; name: string; what: string; count: number; at: number; by?: string }
export const animalsOf = (e: Entity): Record<string, AnimalSighting> => (e.attrs?.animalsSeen as Record<string, AnimalSighting> | undefined) ?? {};

function keepAnimals(s: AreaState, e: Entity, all: Record<string, AnimalSighting>): void {
  (e.attrs ??= {}).animalsSeen = Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, TIPS.animals));
  s.touch(e);
}

/** Players remember where the dangerous animals are, and that they've gone when they have. */
export function noticeAnimals(s: AreaState, now: number): void {
  if (s.area.journeyStop) return;
  const about = s.here().filter((e) => e.npc?.role === "predator" && e.npc.temper === "aggressive" && !e.npc.owner && isAlive(e));
  for (const p of s.onlinePlayers()) {
    if (!isAwake(p, now) || p.attrs?.afar) continue;
    const seen = animalsOf(p), prior = seen[s.area.id];
    const visible = about.filter((e) => canSee(s, p, e, now));
    if (!visible.length) {
      if (prior && !about.length) { const { [s.area.id]: _gone, ...rest } = seen; keepAnimals(s, p, rest); }
      continue;
    }
    const what = commonName(visible[0]!), count = visible.filter((e) => commonName(e) === what).length;
    if (prior && prior.what === what && prior.count >= count && now - prior.at < 30 * MINUTE) continue;
    keepAnimals(s, p, { ...seen, [s.area.id]: { area: s.area.id, name: s.area.name, what, count, at: now } });
  }
}

// ---------- What there is to tell ----------

export interface Tip { intent: string; text: string; place: string; at: number; report?: IntelReport; animals?: AnimalSighting; weight: number }

function wordsFor(p: Entity, npc: Entity, r: IntelReport, now: number): string {
  const mine = r.observerId === p.id, yours = factionOf(npc)?.id;
  const { who, plural, holder } = seenBy(r, { yours, ours: p.player?.serviceFaction, counted: mine });
  // How long ago only matters once it's been a while.
  const when = now - r.at < 3 * HOUR ? "" : ` ${whenWords(r.at, now)}`, was = plural ? "were" : "was";
  if (r.state === "cleared") return mine ? `There's nobody holding ${r.name}${when ? `. I was there${when}` : " any more"}.` : `I heard nobody's holding ${r.name} any more.`;
  if (r.state === "contested") return mine ? `${when ? `There was fighting over ${r.name}${when}` : `They're fighting over ${r.name}`}. I saw ${who}.` : `I heard there was fighting over ${r.name}${when}.`;
  const held = r.state === "held" && holder && r.controller !== yours;
  if (mine) return held && !r.base ? `${capitalize(holder)} are holding ${r.name}. I saw ${who} there${when}.` : `I saw ${who} at ${r.name}${when}.`;
  return `${r.hops > 1 || r.via !== r.observer ? "I heard" : `${capitalize(plainly(r.via))} told me`} there ${was} ${who} at ${r.name}${when}.`;
}

/** Would this person want to know? Not that their own people are at home, or that a quiet neighbour is. */
function concerns(npc: Entity, r: IntelReport): number {
  const own = factionOf(npc)?.id;
  const others = r.forces.filter((f) => f.faction !== own);
  if (r.state === "contested") return 5;
  if (r.state === "cleared") return own || r.base ? 2 : 1;
  if (!others.length) return 0;
  if (own && others.some((f) => hostileFactions(own, f.faction))) return 4;
  if (others.some((f) => f.faction === "unaffiliated" || f.aggressive)) return 3;
  return own || others.some((f) => f.role === "patrol" || f.role === "scout") ? 1 : 0;
}

/** Everything this player could pass on to this person, what matters most to them first. */
export function tipsFor(s: AreaState, p: Entity, npc: Entity, now: number): Tip[] {
  if (!["survivor", "trader", "guard", "raider"].includes(npc.npc?.role ?? "") || attitudeOf(npc, p, now) === "hostile") return [];
  const own = factionOf(npc)?.id;
  const near = (id: string) => own || lookupArea(id)?.region === s.area.region;
  const out: Tip[] = [];
  for (const r of reportsToTell(p, npc, now)) {
    if (r.area === s.area.id || r.observerId === npc.id || r.via === npc.name || now - r.at > (own ? TIPS.faction : TIPS.news) || !near(r.area)) continue;
    const weight = concerns(npc, r);
    if (weight) out.push({ intent: `tell:${r.area}`, text: wordsFor(p, npc, r, now), place: r.name, at: r.at, report: r, weight });
  }
  for (const a of Object.values(animalsOf(p))) {
    const known = animalsOf(npc)[a.area];
    if (a.area === s.area.id || known && known.at >= a.at - 6 * HOUR || now - a.at > TIPS.news || lookupArea(a.area)?.region !== s.area.region) continue;
    out.push({ intent: `tell:~${a.area}`, text: `Watch out at ${a.name}. I saw ${a.count > 1 ? `${howMany(a.count)} ${pluralOf(a.what.replace(/^(?:an?|the) /i, ""))}` : a.what} there.`, place: a.name, at: a.at, animals: a, weight: 2 });
  }
  return out.sort((a, b) => b.weight - a.weight || b.at - a.at);
}

/** The way into it: the thing itself when there's only one, otherwise an offer to go through them. */
export function tipOffer(s: AreaState, p: Entity, npc: Entity, now: number): { text: string; intent: `tell:${string}` } | undefined {
  const tips = tipsFor(s, p, npc, now);
  if (!tips.length) return undefined;
  return tips.length === 1 ? { text: tips[0]!.text, intent: tips[0]!.intent as `tell:${string}` }
    : { text: factionOf(npc) ? "I've seen some things you should know about." : "I can tell you what I've seen out there.", intent: "tell:more" };
}

export const tipChoices = (tips: Tip[]): { text: string; intent: string }[] =>
  [...tips.slice(0, TIPS.shown).map(({ text, intent }) => ({ text, intent })), { text: "That's everything.", intent: "tell:done" }];

/** Something typed ("I saw raiders at the bridge"), matched to what they really did see. */
export function tipFrom(s: AreaState, p: Entity, npc: Entity, said: string, now: number): string | undefined {
  if (/\?\s*$/.test(said) || !/\b(?:saw|seen|spotted|heard|noticed|there(?:'s| is| are| was| were)|watch out|careful|fighting|holding|holds?|clear(?:ed)?)\b/i.test(said)) return undefined;
  const words = ` ${said.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ")} `;
  const has = (x: string) => words.includes(` ${x.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/^the /, "").trim()} `);
  const tips = tipsFor(s, p, npc, now);
  const who = (t: Tip) => (t.report ? t.report.forces.some((f) => (f.faction === "unaffiliated" ? ["raider", "raiders", "bandits"] : [factionName(f.faction), ...(FACTIONS[f.faction]?.keywords ?? [])]).some(has)) || t.report.state === "cleared" && /\b(?:clear|cleared|nobody|no one|empty)\b/.test(words)
    : t.animals!.what.split(" ").some((w) => w.length > 2 && (has(w) || has(pluralOf(w)))));
  const placed = tips.filter((t) => has(t.place));
  const about = placed.length ? placed : tips.filter(who);
  return (about.find(who) ?? about[0])?.intent;
}

// ---------- What they make of it ----------

const SAYS: Record<Kind | "animals", string[]> = {
  enemy: ["At {place}? That's closer than I'd like. Thank you for bringing it to us.", "How long ago? No, never mind, you've told me enough. We'll want to look into {place}.", "That's newer than anything we had about {place}. Thank you.", "I'm glad you came to us with it. I'll pass it on.", "So that's where they've got to. All right. Thank you.", "I'll see that it reaches the right people.", "We'd wondered about {place}. Now we know."],
  danger: ["At {place}? I was thinking of going that way. I won't now.", "Thank you. I'd sooner hear it from you than find out.", "I'll keep clear of {place}, then.", "I know people who use that road. I'll let them know.", "That's not good news, but I'm glad to have it.", "I'll tell the others. Nobody should be walking into that.", "Did they see you? No, you'd have said. Thank you."],
  fight: ["Then I'll stay well away from {place} until it's settled.", "I hope whoever lives near {place} got out of the way.", "Fighting, over {place}. I'd like one week without it.", "Thank you for the warning. I'll tell people to go another way."],
  clear: ["Nobody at all? It won't stay empty for long.", "That's the best thing I've heard today.", "So the way past {place} is open again. For now, anyway.", "Good. People will want to know that."],
  ours: ["Good. I like to know they're all right."],
  friends: ["I'm glad they're about. It makes the roads easier.", "Good. We don't always hear from them.", "They're decent people, mostly. Thank you for saying."],
  others: ["I hadn't heard they were out that way. Thank you.", "I'd like to know what they want with {place}.", "All right. I'll bear that in mind if I'm near {place}."],
  animals: ["At {place}? I'll carry something heavy if I have to go by.", "Thank you. I'd have walked straight into that.", "They were bound to turn up somewhere. I'll go the long way round.", "I'll tell anyone I see heading for {place}."],
};
/** When it isn't the first they've heard about the place, they say so, and what they'd thought until now. */
const KNEW = {
  same: ["Still there, then? I'd heard that {when}.", "That's what I was told {when}. So nothing's changed.", "I had the same {when}. It's good to have it confirmed."],
  empty: ["That's what I heard {when}. Still nobody, then.", "So it's still empty. I'd been told that {when}."],
  gone: ["They've gone? The last I heard, {them} had it.", "I'd still have gone round. The last I knew, {them} had it."],
  taken: ["That's changed, then. The last I heard, {them} had it.", "So {them} lost it. I hadn't heard."],
  new: ["The last I heard, there was nobody there.", "It was empty {when}, or so I was told."],
};
/** What they'd heard before, set against what they've just been told. */
function compared(s: AreaState, p: Entity, npc: Entity, before: IntelReport | undefined, r: IntelReport, now: number): string | undefined {
  if (!before || now - before.at > TIPS.faction) return undefined;
  const who = (x: IntelReport) => x.controller ?? x.forces[0]?.faction;
  const same = before.state === r.state && who(before) === who(r);
  const which = same ? r.state === "cleared" ? "empty" : "same" : before.state === "cleared" ? "new" : !before.controller ? undefined : r.state === "cleared" ? "gone" : r.controller && r.controller !== before.controller ? "taken" : undefined;
  const own = factionOf(npc)?.id;
  return which && fresh(s, p, npc, KNEW[which]).replace("{when}", whenWords(before.at, now)).replace("{them}", before.controller === own ? "we" : factionName(before.controller ?? "unaffiliated"));
}
const LATER: Record<"kept" | "ours" | "animals", string[]> = {
  kept: ["I've stayed away from {place} since you told me about it.", "I've been careful around {place}. I'm grateful you said something."],
  ours: ["What you told us about {place} was taken seriously. I thought you should know.", "I wrote down what you said about {place}. It isn't often people bother to tell us."],
  animals: ["I took the long way past {place}, like you said. I didn't get bitten.", "I've been watching for teeth around {place}, thanks to you."],
};

/** They've been told. `more` is what's left to tell. Undefined if it's no longer so, or they know already. */
export function hearTip(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): { line: string; more: Tip[]; out: Out } | undefined {
  const tip = tipsFor(s, p, npc, now).find((t) => t.intent === intent);
  if (!tip) return undefined;
  const out = new Out(), kind = tip.report ? kindFor(npc, tip.report) : "animals", own = factionOf(npc)?.id;
  const knew = tip.report && compared(s, p, npc, reportsOf(npc)[tip.report.area], tip.report, now);
  const lines = [...(knew ? [knew] : []), ...(knew && kind !== "enemy" ? [fresh(s, p, npc, ["Thank you for telling me.", "It's good to know.", "I'll pass that on."])] : [fresh(s, p, npc, SAYS[kind]).replaceAll("{place}", tip.place)])];
  if (now - tip.at >= TERRITORY.staleHours * HOUR) lines.push(fresh(s, p, npc, ["It's a while ago now, though. They may have moved on.", "That's old news by now, but it's better than none."]));
  if (tip.animals) keepAnimals(s, npc, { ...animalsOf(npc), [tip.animals.area]: { ...tip.animals, by: p.name } });
  else {
    shareReport(s, p, npc, tip.report!, now, out);
    const told = reportsOf(npc)[tip.report!.area]!;
    told.tip = p.name;
    s.touch(npc);
    // At one of their own posts it goes straight into the briefings, as it does between their own people.
    if (own && FACTION_POSTS[s.area.id] && s.territory?.controller === own) out.host.push({ type: "faction-intel", faction: own, report: { ...told, source: "faction" } });
    credit(s, p, npc, tip.report!, now, out);
  }
  const talk = relationship(npc, p)?.talk;
  if (talk && !["clear", "friends", "ours"].includes(kind)) {
    talk.tips = [...(talk.tips ?? []).filter((x) => x.place !== tip.place), { place: tip.place, at: now, how: (kind === "animals" ? "animals" : own ? "ours" : "kept") as keyof typeof LATER }].slice(-6);
  }
  return { line: lines.join(" "), more: tipsFor(s, p, npc, now), out };
}

/** Goodwill from people it's useful to, and the opposite from the people it's about, if one of them is listening. */
function credit(s: AreaState, p: Entity, npc: Entity, r: IntelReport, now: number, out: Out): void {
  const own = factionOf(npc)?.id;
  const past = Object.fromEntries(Object.entries((p.attrs?.tipped as Record<string, number> | undefined) ?? {}).filter(([, at]) => now - at < 24 * HOUR));
  const once = (key: string) => (past[key] === undefined ? ((past[key] = now), true) : false);
  const today = Object.keys(past).filter((k) => k.startsWith(`for:${own}:`)).length;
  if (own && r.observerId === p.id && now - r.at < TERRITORY.staleHours * HOUR && r.forces.some((f) => hostileFactions(own, f.faction))
    && today * TIPS.standing < TIPS.perDay && once(`for:${own}:${r.area}`)) shiftStanding(s, p, own, TIPS.standing, now, false);
  for (const id of new Set(r.forces.map((f) => f.faction))) {
    if (!FACTIONS[id] || id === own) continue;
    const listening = s.here().find((e) => e.id !== npc.id && e.npc && (forceFaction(e) ?? factionOf(e)?.id) === id && isAlive(e) && isAwake(e, now) && canSee(s, e, p, now));
    if (!listening || !once(`on:${id}:${r.area}`)) continue;
    shiftStanding(s, p, id, TIPS.overheard, now, false);
    out.to(p.id, mk("note", `${capitalize(listening.name)} has stopped to listen, and doesn't look pleased.`));
  }
  (p.attrs ??= {}).tipped = past;
  s.touch(p);
}

/** Another day: what they did about it. Each once. */
export function tipRecalled(s: AreaState, p: Entity, npc: Entity, now: number): string | undefined {
  const x = relationship(npc, p)?.talk?.tips?.find((t) => !t.back && now - t.at >= TIPS.recall);
  if (!x) return undefined;
  x.back = true;
  s.touch(npc);
  return fresh(s, p, npc, LATER[x.how]).replaceAll("{place}", x.place);
}

/** A warning they were given about animals, for anyone who asks where not to go. */
export function animalWarning(npc: Entity, p: Entity, now: number): string | undefined {
  const a = Object.values(animalsOf(npc)).filter((x) => x.by && x.by !== p.name && now - x.at < TIPS.news).sort((x, y) => y.at - x.at)[0];
  return a && `${a.by} told me to watch out at ${a.name}. There ${a.count > 1 ? `were ${howMany(a.count)} ${pluralOf(a.what.replace(/^(?:an?|the) /i, ""))}` : `was ${a.what}`} there, last anyone saw.`;
}

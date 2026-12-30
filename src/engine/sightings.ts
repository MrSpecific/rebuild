/**
 * How people put a sighting into words: raiders at a crossing, a patrol on the road, a fight over a post.
 *
 * The facts are a dated report (territory.ts) and never change here. What changes is who's talking: somebody
 * who was there says what they saw; somebody who was told says who told them, and is vaguer about numbers;
 * by the third telling it's only "I heard". Their own people are "ours", and what they make of it depends on
 * whose side they're on and how they talk (voices.ts). Asked how they know, they say how it reached them.
 *
 * Lines are templates: {who} {Who} {was} {place} {when} {teller} {Teller} {them} {Them} {has} {is}.
 */
import { lookupArea } from "./bookmarks";
import { HOUR } from "./config";
import { dayCycle } from "./daylight";
import { FACTIONS, factionOf } from "./factions";
import { nearbyAreas } from "./gossip";
import { plainly } from "./naming";
import { capitalize, type AreaState } from "./state";
import { fresh, hash } from "./talk";
import { TERRITORY, factionName, forceFaction, hostileFactions, reportsOf, type Force, type IntelReport } from "./territory";
import type { Entity } from "./types";
import { voiceId, type VoiceId } from "./voices";

/** Whose side somebody's on. Raiders with no flag still have a side. */
const sideOf = (e: Entity): string | undefined => factionOf(e)?.id ?? forceFaction(e);

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six"];
/** A number from somebody who counted, or from somebody who was told. */
export function howMany(n: number, counted = true): string {
  if (counted) return NUMBERS[n] ?? "a lot of";
  return n <= 1 ? "one" : n === 2 ? "a couple of" : n <= 4 ? "a few" : n <= 6 ? "five or six" : "a lot of";
}

const PEOPLE: Record<string, { adj: string; one: string; many: string }> = {
  unaffiliated: { adj: "raider", one: "a raider", many: "raiders" },
  continuity: { adj: "Continuity", one: "a Continuity soldier", many: "Continuity soldiers" },
  canada: { adj: "Canadian", one: "a Canadian sailor", many: "Canadian sailors" },
  mexico: { adj: "Mexican", one: "a soldier from the Mexican column", many: "soldiers from the Mexican column" },
  vancouver: { adj: "Vancouver militia", one: "somebody from the Vancouver militia", many: "Vancouver militia" },
  rust_gang: { adj: "Rust Gang", one: "one of the Rust Gang", many: "Rust Gang fighters" },
  ash_circle: { adj: "Ash Circle", one: "one of the Ash Circle", many: "Ash Circle people" },
};
function peopleOf(id: string): { adj: string; one: string; many: string } {
  const name = factionName(id);
  return PEOPLE[id] ?? { adj: capitalize(name.replace(/^the /i, "")), one: `somebody from ${name}`, many: `people from ${name}` };
}

export interface Telling { /** The speaker's own faction, and the listener's. */ ours?: string; yours?: string; /** Did they count for themselves? */ counted?: boolean }

/** One group, as said mid-sentence: "three raiders", "a Redoubt patrol", "two of our scouts". */
export function groupWords(f: Force, { ours, yours, counted = true }: Telling = {}): { text: string; plural: boolean } {
  const whose = f.faction === ours ? "our" : f.faction === yours ? "your" : undefined;
  const { adj, one, many } = peopleOf(f.faction), n = howMany(f.count, counted);
  if (f.role === "patrol" && f.count > 1) return { text: whose ? `one of ${whose} patrols` : `a ${adj} patrol`, plural: false };
  if (f.role === "scout") return whose ? { text: `${n} of ${whose} scouts`.replace(" of of ", " of "), plural: f.count > 1 }
    : { text: f.count > 1 ? `${n} ${adj} scouts` : `a ${adj} scout`, plural: f.count > 1 };
  if (whose) return { text: f.count > 1 ? `some of ${whose} people` : `one of ${whose} people`, plural: f.count > 1 };
  return f.count > 1 ? { text: `${n} ${many}`, plural: true } : { text: one, plural: false };
}

/** Everybody in a report. Guards and fighters of one faction are the same people to anyone watching. */
function everybody(forces: Force[], how: Telling): { text: string; plural: boolean; first: boolean } {
  const groups: Force[] = [];
  for (const f of forces) {
    const plain = f.role === "garrison" || f.role === "raiders";
    const same = plain && groups.find((g) => g.faction === f.faction && g.role === "raiders");
    if (same) same.count += f.count;
    else groups.push({ ...f, role: plain ? "raiders" : f.role });
  }
  const said = groups.map((f, i) => {
    // "a Commons patrol and three others", not the same name twice.
    if (!i || groups[i - 1]!.faction !== f.faction || f.role === "scout" || f.role === "patrol") return groupWords(f, how);
    return { text: f.count > 1 ? `${howMany(f.count, how.counted)} others` : "somebody else", plural: f.count > 1 };
  });
  return { text: listed(said.map((x) => x.text)) || "nobody", plural: said.length > 1 || !!said[0]?.plural, first: !!said[0]?.plural };
}
/** Who a report is about, for the player's side of a conversation. */
export function seenBy(r: IntelReport, how: Telling): { who: string; plural: boolean; holder?: string } {
  const { text, first } = everybody(r.forces, how);
  return { who: text, plural: first, ...(r.controller ? { holder: factionName(r.controller) } : {}) };
}
const listed = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] ?? "");

/** "a couple of hours ago", "this morning", "last night": how anybody dates things without a calendar. */
export function whenWords(at: number, now: number): string {
  const h = Math.max(0, (now - at) / HOUR);
  if (h < 0.5) return "a little while ago";
  if (h < 1) return "less than an hour ago";
  if (h < 1.75) return "about an hour ago";
  if (h < 2.75) return "a couple of hours ago";
  if (h < 4) return "a few hours ago";
  const day = (t: number) => Math.floor((t - 5 * HOUR) / (24 * HOUR)); // A night belongs to the day before it.
  const part = dayCycle(at).part, ago = day(now) - day(at);
  if (ago <= 0) return part === "night" ? "earlier tonight" : part === "evening" ? "earlier this evening" : part === "afternoon" ? "this afternoon" : "this morning";
  if (ago === 1) return part === "night" ? "last night" : `yesterday ${part === "dawn" ? "morning" : part}`;
  return ago < 7 ? `${ago === 2 ? "two" : NUMBERS[ago] ?? "a few"} days ago` : "over a week ago";
}

// ---------- What was seen ----------

type State = "held" | "ours" | "contested" | "passing" | "cleared";
const SAW: Record<State, string[]> = {
  passing: ["I saw {who} at {place} {when}.", "There {was} {who} at {place} {when}. I saw them myself.", "I was at {place} {when}, and so {was} {who}.", "{Who} came through {place} {when}. I was there."],
  held: ["{Them} {has} {place}. I saw {who} there {when}.", "I was by {place} {when}. {Them} {is} holding it.", "{Them} {is} holding {place}. I saw {who} there {when}."],
  ours: ["We're holding {place}. I was there {when}.", "{Place} is still ours. I saw it for myself {when}."],
  contested: ["There was fighting at {place} {when}. I saw {who}.", "{Place} {isOne} being fought over. I saw {who} there {when}.", "I was at {place} {when} and there was a fight going on over it. {Who}, that I could see."],
  cleared: ["There {isOne} nobody holding {place}. I was there {when}.", "I went by {place} {when} and nobody was holding it.", "{Place} was empty {when}. Nobody armed, anyway."],
};
/** From somebody who was there, to them, to you. */
const TOLD: Record<State, string[]> = {
  passing: ["{Teller} told me there {was} {who} at {place} {when}.", "{Teller} saw {who} at {place} {when}.", "I've been talking to {teller}. There {was} {who} at {place} {when}."],
  held: ["{Teller} says {them} {has} {place}. That was {when}.", "{Teller} was by {place} {when}, and says {them} {is} holding it.", "{Them} {has} {place}, according to {teller}. There {was} {who} there {when}."],
  ours: ["We're holding {place}. {Teller} was there {when}.", "{Teller} came from {place} {when}, and says it's still ours."],
  contested: ["{Teller} told me there was fighting at {place} {when}.", "{Teller} saw a fight over {place} {when}. There {was} {who}."],
  cleared: ["{Teller} went by {place} {when} and nobody was holding it.", "{Teller} says there {isOne} nobody holding {place}. That was {when}."],
};
/** Further back than that, it's only talk. Who said it first comes out if you ask. */
const HEARD: Record<State, string[]> = {
  passing: ["I heard there {was} {who} at {place} {when}.", "Somebody saw {who} at {place} {when}. That's how it reached me, anyway.", "People are saying there {was} {who} at {place} {when}."],
  held: ["I heard {them} {has} {place}. That was {when}.", "People are saying {them} {is} holding {place}. Somebody saw {who} there {when}."],
  ours: ["As far as I know we're still holding {place}. The last word was {when}.", "The last I heard, {place} was still ours. That was {when}."],
  contested: ["I heard there was fighting over {place} {when}.", "People are saying there was a fight at {place} {when}."],
  cleared: ["I heard nobody {isOne} holding {place}. Somebody went by {when}.", "People are saying {place} {isOne} empty. Somebody was there {when}."],
};

// ---------- What they make of it ----------

export type Kind = "enemy" | "danger" | "fight" | "clear" | "ours" | "friends" | "others";
/** What a report means to one person. */
export function kindFor(npc: Entity, r: IntelReport): Kind {
  const own = sideOf(npc);
  if (r.state === "contested") return "fight";
  if (r.state === "cleared") return "clear";
  const others = r.forces.filter((f) => f.faction !== own);
  if (!others.length) return "ours";
  if (own && others.some((f) => hostileFactions(own, f.faction))) return "enemy";
  if (others.some((f) => f.faction === "unaffiliated" || f.aggressive)) return "danger";
  return own && others.every((f) => (FACTIONS[own]?.ties[f.faction] ?? 0) >= 0.3) ? "friends" : "others";
}

const WARN: Record<VoiceId, string[]> = {
  gruff: ["Go another way.", "I wouldn't go there.", "Don't go alone, if you have to go."],
  chatty: ["I've been telling everybody to stay away. Now I've told you as well.", "I'd go round, if I were you. I'd go a long way round.", "You weren't going that way, were you?"],
  wary: ["I'm not going anywhere near it.", "They could be somewhere else by now. I keep thinking about that.", "Watch who's behind you, if you go."],
  dry: ["I'd find somewhere else to be.", "I was going to go that way myself. I've gone off the idea.", "I can't recommend it."],
  kind: ["Please be careful if you're going that way.", "I'd hate for you to walk into that.", "Go round, if you can. It's worth the extra time."],
  practical: ["Plan another route if you can.", "If you have to go, go early and don't stop.", "Allow extra time and go round."],
  formal: ["I would advise you to avoid it.", "I hope you had no plans to travel that way.", "I would take another road, in your place."],
  hopeful: ["They'll move on. They usually do. I'd wait until then.", "It won't be like that forever, but I'd stay away today.", "There are other ways to go. I'd take one."],
  reflective: ["I used to go that way without thinking about it.", "I've been wondering who else is on that road.", "I'd leave it alone for a while."],
  restless: ["So that way's out. Pick another.", "I'd go now, and I'd go the other way.", "Don't hang about there."],
};
const RELIEF: Record<VoiceId, string[]> = {
  gruff: ["Good.", "It won't stay empty."],
  chatty: ["I'd been avoiding it for so long I'd forgotten it was there.", "I wonder who'll turn up next. Somebody will."],
  wary: ["I'd still look before you walk in.", "I don't trust it yet."],
  dry: ["I give it a week.", "Somebody will spoil it."],
  kind: ["I hope whoever comes next is better.", "People will be glad to use that road again."],
  practical: ["If you need to go that way, go soon.", "I'd use it while it lasts."],
  formal: ["One hopes it lasts.", "That should make the journey easier."],
  hopeful: ["That's one more road we can use.", "I'd like to think it'll stay that way."],
  reflective: ["Places don't stay empty for long.", "It must be strange there, with nobody about."],
  restless: ["I might go and look.", "Go before somebody else does."],
};
const TAKES: Record<Exclude<Kind, "danger" | "clear">, string[]> = {
  enemy: ["We're not happy about it.", "That's closer than we'd like.", "If you see them, we'd want to know.", "Somebody will have to deal with that."],
  fight: ["I don't know who's winning.", "I'd stay away until it's over.", "It could be finished by now. I wouldn't go and check.", "I feel sorry for anybody living near there."],
  ours: ["You'll be all right going that way.", "They'll want to know who you are, but they're all right."],
  friends: ["We get on with them well enough.", "They won't bother you."],
  others: ["I don't know what they want there.", "I'd keep my distance until I knew more.", "I'd leave them to it."],
};
const OLD_ANY = ["That's a while ago, though.", "I haven't heard anything newer.", "It could be different by now."];
const OLD = ["That's a while ago, though.", "They may have moved on since.", "I haven't heard anything newer.", "It could be different by now."];
const CHANGED = ["It's changed at {place} since you last heard.", "What you know about {place} is out of date.", "Things have moved on at {place}."];

/** Whoever is hearing it, or can: what they've heard before is what not to say again. */
const audience = (s: AreaState, speaker: Entity, listener?: Entity) => (listener?.player ? listener : s.onlinePlayers()[0]) ?? speaker;

function pieces(s: AreaState, speaker: Entity, r: IntelReport, now: number, listener?: Entity) {
  const ours = sideOf(speaker), mine = r.observerId === speaker.id;
  const yours = listener?.player?.serviceFaction ?? (listener?.player ? undefined : listener && sideOf(listener));
  const who = everybody(r.forces, { ours, ...(yours !== ours ? { yours } : {}), counted: mine });
  const holder = r.controller === "unaffiliated" ? "raiders" : factionName(r.controller ?? "unaffiliated");
  const teller = plainly(r.via), old = now - r.at >= TERRITORY.staleHours * HOUR; // Old news is told as old news.
  const words: Record<string, string> = { who: who.text, was: who.first ? "were" : "was", place: r.name, when: whenWords(r.at, now), them: holder, has: old ? "had" : "have", is: old ? "were" : "are", isOne: old ? "was" : "is", teller };
  const fill = (line: string) => line.replace(/\{(\w)(\w*)\}/g, (_, a: string, b: string) => words[a + b] ?? capitalize(words[a.toLowerCase() + b] ?? "")).replace(/\b([Tt])here is nobody/g, "$1here's nobody");
  const state: State = r.state === "held" && r.controller === ours ? "ours" : r.state;
  return { mine, state, fill };
}

/** What they saw, or were told: one sentence or two, with no opinion in it. */
export function sightingLine(s: AreaState, speaker: Entity, r: IntelReport, now: number, listener?: Entity): string {
  const { mine, state, fill } = pieces(s, speaker, r, now, listener);
  const lines = mine ? SAW : r.via === r.observer && r.hops <= 1 ? TOLD : HEARD;
  return fill(fresh(s, audience(s, speaker, listener), speaker, lines[state]));
}

const COMPASS = /^(?:north|south|east|west)(?:east|west)?$/;
/** Where that is from here, for somebody who hasn't been. Undefined if there's nothing useful to say. */
function whereabouts(s: AreaState, r: IntelReport): string | undefined {
  if (r.area === s.area.id) return undefined;
  const steps = nearbyAreas(s.area.id).find((n) => n.area.id === r.area)?.steps;
  if (steps) {
    const dir = steps[0]!, straight = COMPASS.test(dir) && steps.every((x) => x === dir);
    return straight ? `That's ${steps.length === 1 ? "just" : "a little way"} ${dir} of here.` : "That's not far from here.";
  }
  const zone = lookupArea(r.area)?.zone, name = zone !== s.area.zone && s.zones.find((z) => z.id === zone)?.name;
  return name && !r.name.includes(name) ? `That's over in ${name.replace(/^The\b/, "the")}.` : undefined;
}

/** The whole of what somebody tells a player about a place. */
export function tellSighting(s: AreaState, npc: Entity, p: Entity, r: IntelReport, now: number): string {
  const known = reportsOf(p)[r.area], kind = kindFor(npc, r), say = (lines: readonly string[]) => fresh(s, p, npc, lines).replaceAll("{place}", r.name);
  const been = ((p.attrs?.visited as string[] | undefined) ?? []).includes(r.area);
  const out: (string | undefined)[] = [];
  if (known && known.at < r.at && (known.state !== r.state || known.controller !== r.controller)) out.push(say(CHANGED));
  out.push(sightingLine(s, npc, r, now, p));
  if (!been) out.push(whereabouts(s, r));
  // One more thing at most: that it's old, or what they make of it. Not everybody has an opinion.
  if (now - r.at >= TERRITORY.staleHours * HOUR) out.push(say(r.state === "held" || r.state === "passing" ? OLD : OLD_ANY));
  else if (out.length < 3 && (kind === "danger" || hash(`${npc.id}:${r.area}:${r.at}`) % 3)) out.push(say(kind === "danger" ? WARN[voiceId(npc)] : kind === "clear" ? RELIEF[voiceId(npc)] : TAKES[kind]));
  return out.filter(Boolean).join(" ");
}

/** "How do you know?": who saw it, how it got here, and what that's worth. */
export function howTheyKnow(s: AreaState, npc: Entity, p: Entity, r: IntelReport, now: number): string {
  const via = plainly(r.via), observer = plainly(r.observer), when = whenWords(r.at, now);
  const old = now - r.at >= TERRITORY.staleHours * HOUR;
  if (r.observerId === npc.id) return fresh(s, p, npc, old ? [`I saw it myself, but that was ${when}. I can't tell you what it's like now.`]
    : [`I was there ${when}. I know what I saw.`, `I saw it myself, ${when}.`]);
  const sure = fresh(s, p, npc, old ? ["It's old news by now, so be careful with it.", "I wouldn't count on it still being true."]
    : r.hops > 1 ? ["I can't promise nothing got lost on the way.", "I believe it, but I wouldn't swear to it."] : ["I've no reason to doubt it.", "I believe them."]);
  if (r.via === r.observer) return `${capitalize(via)} told me, and they were there. ${sure}`;
  return `${capitalize(via)} told me. It was ${observer === via ? "somebody else" : observer} who saw it, ${when}. ${sure}`;
}

/** Nothing the player hasn't got already. `about` is the last thing they talked about, if there is one. */
export function nothingNew(s: AreaState, npc: Entity, p: Entity, about?: IntelReport): string {
  return fresh(s, p, npc, about ? ["You know as much as I do about {place}. I haven't heard anything since.", "Nothing new since {place}.", "Only what you already know about {place}."]
    : ["I haven't seen anybody you'd need to worry about.", "I haven't seen or heard of anyone out there lately.", "Not that I know of. I haven't seen any trouble myself."]).replaceAll("{place}", about?.name ?? "");
}

/** Asking after it: the same few words from everybody would sound like a form. */
export function reportQuestion(npc: Entity, r: IntelReport): string {
  const asks = r.observerId === npc.id ? ["What did you see at {place}?", "You've been to {place}? What's it like there?", "Did you see anyone at {place}?"]
    : ["What did you hear about {place}?", "What's going on at {place}?", "Do you know anything about {place}?"];
  return asks[hash(`${npc.id}:${r.area}`) % asks.length]!.replace("{place}", r.name);
}

/** What to ask next: how they know, and who these people are. */
export function followUps(npc: Entity, r: IntelReport, region?: string): { text: string; intent: `sure:${string}` | `ask:${string}` }[] {
  const pick = (xs: string[]) => xs[hash(`${npc.id}:${r.area}:${r.at}`) % xs.length]!;
  const about = [r.controller, ...r.forces.map((f) => f.faction)].map((id) => FACTIONS[id ?? ""]).find((f) => f && f.id !== factionOf(npc)?.id && (!region || f.regions.includes(region)));
  return [
    { text: pick(r.observerId === npc.id ? ["Are you sure about that?", "You saw that yourself?"] : ["Who told you that?", "How do you know?", "Are you sure about that?"]), intent: `sure:${r.area}` },
    ...(about ? [{ text: pick([`Who are ${about.name}?`, `What do you know about ${about.name}?`]), intent: `ask:${about.keywords[0]}` as const }] : []),
  ];
}

// ---------- Between people, and over the radio ----------

const ANSWERS: Record<Kind, string[]> = {
  enemy: ["How many, did you say? I'll pass that on.", "Then somebody should be told. I'll see to it.", "I don't like the sound of that."],
  danger: ["At {place}? I was going to go that way.", "Right. I'll go round, then.", "I'd better let people know.", "Not again."],
  fight: ["Over {place}? What for?", "Then I'm staying here until it's done.", "Is anybody hurt?"],
  clear: ["Nobody at all? I'll believe it when I see it.", "That'll save me a long walk round.", "Good. I hope it lasts."],
  ours: ["Good. One less thing to worry about.", "I'm glad somebody's there."],
  friends: ["Good. It's safer with them about.", "They're all right."],
  others: ["What do they want there?", "I hadn't heard that.", "As long as they stay there."],
};
const AGREES = ["That's what I heard too.", "So it's still the same there."];
const SURPRISED = ["That's not what I'd heard.", "Since when? It was different the last I knew."];

/** One of them tells the other, who has something to say back. `before` is what the listener thought until now. */
export function overheard(s: AreaState, speaker: Entity, listener: Entity, r: IntelReport, before: IntelReport | undefined, now: number): string {
  const ear = audience(s, speaker), changed = before && (before.state !== r.state || before.controller !== r.controller);
  const back = fresh(s, ear, listener, changed ? SURPRISED : before ? AGREES : ANSWERS[kindFor(listener, r)]).replaceAll("{place}", r.name);
  return `${capitalize(speaker.name)} tells ${listener.name}, "${sightingLine(s, speaker, r, now, listener)}"\n${capitalize(listener.name)}: "${back}"`;
}

/** Over the air: who and where first, then short. The other end may only get half of it. */
export function radioReport(s: AreaState, npc: Entity, r: IntelReport, now: number): string {
  const { mine, state, fill } = pieces(s, npc, r, now);
  const what = fill({ passing: "{Who} at {place}, {when}.", held: "{Them} holding {place}. {Who}, {when}.", ours: "{Place} is still ours. Last word was {when}.",
    contested: "Fighting at {place}, {when}. {Who}.", cleared: "Nobody holding {place} when last seen, {when}." }[state]);
  const source = mine ? ["Saw it myself.", "I was there."] : ["Passed on to me, not seen by me.", `Word from ${plainly(r.via)}.`];
  const open = [`This is ${s.area.name}.`, `${s.area.name} here.`, `Anyone listening, this is ${s.area.name}.`];
  return [fresh(s, npc, npc, open), what, fresh(s, npc, npc, source), ...(kindFor(npc, r) === "danger" || kindFor(npc, r) === "fight" ? [fresh(s, npc, npc, ["Go round if you can.", "Keep clear.", "Be careful out there."])] : [])].join(" ");
}

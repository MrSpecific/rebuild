/**
 * What people know and how they react: local knowledge, greetings and replies.
 *
 * - Local knowledge: anyone who lives around here can be asked about water, food, shelter,
 *   medicine, salvage, traders, danger, game, a place nearby, or another person in the room.
 *   Answers come from the real map (areas within a few steps, their tags and who spawns there),
 *   so directions are true. How much they share depends on how they feel about you.
 * - Greetings: people who know you react when you walk in (by name if they like you).
 * - Replies: say hello, thanks or goodbye (or a name) and someone answers.
 *
 * All of it is deterministic and offline. Questions nobody here can answer from the map go to
 * the game master, which answers in character when it's available.
 */
import { toldThem } from "./talk-back";
import { fighting } from "./battles";
import { onJourney } from "./trips";
import { MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { searchableWater } from "./natural-water";
import { affordanceTools } from "./affordances";
import { cookingFireHere } from "./interact";
import { catchmentsHere } from "./rain-catchments";
import { lookupArea, findRoute } from "./bookmarks";
import { t as mk } from "./markup";
import { feel, moodWord } from "./minds";
import { maybeLine, varyLine } from "./narration";
import { followUp, promiseFromSay } from "./deals";
import { attitudeOf, heldAgainst, moralsOf, opinionOf, relationship, SOCIAL_RULES } from "./relationships";
import { factionTalk } from "./factions";
import { hearsay, knows, noticeStranger } from "./word";
import { canSee } from "./stealth";
import { fresh } from "./talk";
import { voiceId, voiceOf } from "./voices";
import { grieves } from "./kin";
import { GRIEF_RETURN } from "./kin-words";
import { HOSTILE_RETURN_LINES, recognitionLines, renderRecognition, THEFT_RETURN_LINES } from "./recognition";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import type { AreaDef, Entity } from "./types";

/** How far (in steps) locals know their way around. */
export const KNOWS_STEPS = 5;

const PEOPLE = ["raider", "survivor", "trader", "guard"];
export function isTalker(e: Entity): boolean {
  return e.kind === "npc" && (PEOPLE.includes(e.npc?.role ?? "") || !!e.npc?.talk?.length);
}

interface Subject {
  id: string;
  label: string;
  words: string[];
  /** Does this area have it? */
  has: (a: AreaDef) => boolean;
  /** How to describe it there. */
  what: string;
}

const spawnRoles = (a: AreaDef) => (a.spawns ?? []).map((sp) => TEMPLATES[sp.template]?.npc).filter((n): n is NonNullable<typeof n> => !!n);

export const SUBJECTS: Subject[] = [
  { id: "water", label: "water", words: ["water", "drink", "thirsty", "well", "pump", "river"], has: searchableWater, what: "water" },
  { id: "food", label: "food", words: ["food", "eat", "hungry", "meal", "groceries"], has: (a) => !!a.tags?.includes("loot:food"), what: "something to eat" },
  { id: "shelter", label: "shelter", words: ["shelter", "sleep", "rest", "safe", "bed", "camp"], has: (a) => !!a.safe || !!a.tags?.includes("shelter"), what: "a safe place to rest" },
  { id: "medicine", label: "medicine", words: ["medicine", "medical", "doctor", "bandage", "bandages", "pills", "hurt", "wounds", "clinic"], has: (a) => !!a.tags?.includes("loot:medical"), what: "medical supplies" },
  { id: "salvage", label: "salvage", words: ["salvage", "scrap", "loot", "scavenging", "supplies", "parts"], has: (a) => !!a.tags?.some((t) => t === "loot:scrap" || t === "loot:supplies"), what: "decent salvage" },
  { id: "trade", label: "trade", words: ["trade", "trader", "traders", "buy", "sell", "market", "merchant", "shop"], has: (a) => spawnRoles(a).some((n) => n.role === "trader"), what: "someone to trade with" },
  { id: "danger", label: "danger", words: ["danger", "dangerous", "raiders", "raider", "trouble", "threats", "avoid", "bandits", "gangs"], has: (a) => spawnRoles(a).some((n) => n.temper === "aggressive" && (n.role === "raider" || n.role === "predator")), what: "trouble" },
  { id: "hunting", label: "hunting", words: ["hunting", "hunt", "game", "animals", "meat", "deer"], has: (a) => spawnRoles(a).some((n) => n.role === "prey") || !!a.tags?.includes("wild"), what: "game to hunt" },
  { id: "fire", label: "a fire", words: ["fire", "warm", "warmth", "cold", "campfire"], has: (a) => !!a.tags?.includes("fire"), what: "a fire going" },
];

const STOP = new Set(["the", "a", "an", "any", "some", "where", "is", "are", "can", "i", "find", "get", "to", "for", "about", "of", "there", "around", "here", "nearby", "near", "good", "you", "know"]);
function words(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s'-]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
}

interface Nearby { area: AreaDef; steps: string[] }

/** Areas within reach, nearest first, with the way there. */
export function nearbyAreas(from: string, max = KNOWS_STEPS): Nearby[] {
  const start = lookupArea(from);
  if (!start) return [];
  const seen = new Set([from]);
  const out: Nearby[] = [];
  let frontier: Nearby[] = [{ area: start, steps: [] }];
  for (let d = 0; d < max && frontier.length; d++) {
    const next: Nearby[] = [];
    for (const n of frontier) {
      for (const x of n.area.exits) {
        if (x.hidden || x.opensWhen || seen.has(x.to)) continue;
        const a = lookupArea(x.to);
        if (!a) continue;
        seen.add(x.to);
        const step = { area: a, steps: [...n.steps, x.dir] };
        out.push(step);
        next.push(step);
      }
    }
    frontier = next;
  }
  return out;
}

/** The way there in words. The first step is a button. */
function way(dirs: string[], start = false): string {
  // Nobody says "north, then north".
  const [first, ...rest] = dirs.filter((d, i) => d !== dirs[i - 1]);
  if (!rest.length && dirs.length > 1) return `${mk("dir", start ? capitalize(first!) : first!)}, and keep going`;
  const steps = [mk("dir", start && rest.length ? capitalize(first!) : first!), ...rest];
  if (steps.length === 1) return `just ${steps[0]} of here`;
  if (steps.length === 2) return `${steps[0]}, then ${steps[1]}`;
  return `${steps.slice(0, -1).join(", ")}, then ${steps.at(-1)}`;
}

function gist(a: AreaDef): string {
  const first = a.desc.split(/(?<=[.!?])\s/)[0] ?? "";
  return first.length > 140 ? `${first.slice(0, 137)}...` : first;
}

/** What someone who knows the place would say about it. */
function placeNotes(a: AreaDef): string[] {
  const notes = SUBJECTS.filter((x) => x.id !== "fire" && x.has(a)).map((x) => x.what);
  return notes;
}

function speak(s: AreaState, npc: Entity, p: Entity, body: string): string {
  const voice = voiceOf(npc);
  const open = maybeLine(s, p, `gossip-open:${voiceId(npc)}`, attitudeOf(npc, p) === "friendly" ? voice.warm : voice.open);
  const close = maybeLine(s, p, `gossip-close:${voiceId(npc)}`, voice.close);
  const text = /[^.!?]$/.test(open) && !/^I\b/.test(body) && /^(You|Try|Stay|Around|There|Right|Can't|It's|Don't|Honestly|Good|Keep)\b/.test(body) ? `${open} ${body[0]!.toLowerCase()}${body.slice(1)}` : [open.replace(/,$/, "."), body].filter(Boolean).join(" ");
  return `${mk(attitudeOf(npc, p) === "hostile" ? "hostile" : "friendly", capitalize(npc.name))}: "${[text, close].filter(Boolean).join(" ")}"`;
}

/** What someone told the player: which subject it was, and the place they were sent to, if any. */
export type Gossip = Out & { about?: string; sentTo?: { id: string; name: string } };

/** Topics anyone local can be asked about, for the "You can ask about" hint. */
export const GOSSIP_LABELS = [...SUBJECTS.filter((x) => x.id !== "fire").map((x) => x.label), "places nearby", "people here", "deals"];

/**
 * Answer a question from local knowledge, or undefined if this person can't.
 * A hostile speaker won't help; a friendly one tells you more.
 */
export function gossipAnswer(s: AreaState, npc: Entity, p: Entity, topic: string, now: number): Gossip | undefined {
  if (!isTalker(npc) || !isAwake(npc, now) || !isAlive(npc)) return undefined;
  const q = words(topic);
  if (!q.length) return undefined;
  const out: Gossip = new Out();
  /** An answer, noting what it was about so they remember telling you. */
  const tell = (key: string, body: string, sentTo?: AreaDef): Gossip => {
    out.about = key;
    if (sentTo) out.sentTo = { id: sentTo.id, name: sentTo.name };
    out.to(p.id, speak(s, npc, p, body));
    return out;
  };
  const attitude = attitudeOf(npc, p);
  const side = attitude === "hostile" ? undefined : factionTalk(s, npc, p, topic);
  if (side) return tell(side.id, side.line);
  const name = capitalize(npc.name);
  const refuse = () => out.to(p.id, `${name} ${varyLine(s, p, `gossip-refuse:${npc.id}`, ["looks away and says nothing.", "shakes their head. \"Not telling you anything.\"", "folds their arms. \"Ask someone who likes you.\""])}`);

  // Another person here?
  const others = s.here().filter((e) => e.id !== npc.id && (e.kind === "npc" || e.kind === "player") && e.id !== p.id);
  const person = others.find((e) => q.some((w) => e.keywords.includes(w) || e.name.toLowerCase() === w));
  if (person) {
    if (attitude === "hostile") return refuse();
    return tell(`person:${person.id}`, [opinionLine(npc, person), hearsay(npc, person, false, now, s)].filter(Boolean).join(" "));
  }
  if (q.some((w) => ["me", "myself"].includes(w))) {
    if (attitude === "hostile") return out.to(p.id, `${name} glares at you. "I know enough."`);
    return out.to(p.id, speak(s, npc, p, aboutYou(s, npc, p, now)));
  }

  const near = nearbyAreas(s.area.id);
  const exact = near.find((n) => {
    const nw = words(n.area.name);
    return nw.length > 0 && nw.every((w) => q.includes(w));
  });
  const subject = SUBJECTS.find((x) => q.some((w) => x.words.includes(w)));
  const partial = subject && q.length < 2 ? undefined : near.find((n) => q.every((w) => words(n.area.name).includes(w)));
  const place = exact ?? partial;
  if (place) {
    if (attitude === "hostile") return refuse();
    const notes = placeNotes(place.area);
    const extra = attitude === "friendly" && notes.length ? ` There's ${notes.join(", ")} there.` : notes.includes("trouble") ? " Mind yourself, there's trouble there." : "";
    return tell(`place:${place.area.id}`, `${place.area.name}? ${capitalize(way(place.steps, true))}. ${gist(place.area)}${extra}`, place.area);
  }
  if (!subject && (q.some((w) => ["places", "around", "nearby", "directions", "area", "neighborhood", "neighbourhood", "map", "roads", "way"].includes(w)))) {
    if (attitude === "hostile") return refuse();
    const list = near.slice(0, attitude === "friendly" ? 5 : 3).map((n) => `${n.area.name} (${[mk("dir", n.steps[0]!), ...n.steps.slice(1)].join(", ")})`);
    if (!list.length) return out.to(p.id, speak(s, npc, p, "There's nothing out there but road."));
    return tell("places", `Around here there's ${list.join("; ")}.`);
  }

  // A subject?
  if (!subject) return undefined;
  if (attitude === "hostile") return refuse();
  const here = s.area;
  const found = near.filter((n) => subject.has(n.area));
  const lines: string[] = [];
  const put = (ways: string[], n: Nearby) => fresh(s, p, npc, ways).replace("{place}", n.area.name).replace("{way}", way(n.steps));
  // Local advice can use the live scene (including repaired taps and collected rainwater).
  // Searchable woodland water isn't the same as an exposed source that can fill containers.
  const collected = subject.id === "water" && catchmentsHere(s).some(b => Number(b.attrs?.water ?? 0) >= 1);
  const source = subject.id === "water" ? collected ? "clean" : affordanceTools.waterHere(s) : undefined;
  const localHeat = subject.id === "fire" && cookingFireHere(s);
  if (subject.id === "water") {
    if (source) lines.push(`There's ${source === "clean" ? "clean water" : "water"} right here. You can fill a bottle or canteen${collected ? " from the collected rainwater, while it lasts" : " here"}.${source === "raw" ? " Boil or purify it before drinking." : ""}`);
    else if (searchableWater(s.area)) lines.push("Try searching for water here. Boil or purify what you gather.");
  } else if (localHeat) lines.push("There's cooking heat right here. You can prepare a meal here.");
  else if (subject.id === "food" && subject.has(here)) lines.push("You could search for food here. I can’t promise what you’ll find.");
  else if (subject.id === "food" && cookingFireHere(s)) lines.push("You can cook here if you have ingredients. I don’t know where you can find a ready meal nearby.");
  else if (here && subject.has(here)) lines.push(subject.id === "danger" ? "Right here, if you're not careful." : `There's ${subject.what} right here.`);
  const share = source || localHeat ? 0 : attitude === "friendly" ? 2 : 1;
  for (const n of found.slice(0, share)) {
    lines.push(subject.id === "danger"
      ? put(["Stay out of {place} ({way}) unless you're looking for a fight.", "I don't go near {place}. That's {way}. Nor should you.", "{place}, {way}. People go in louder than they come out."], n)
      : put(["Try {place}, {way}.", "Your best bet's {place}. It's {way}.", "I'd go to {place}, myself. That's {way}.", "There's {place}, {way}."], n));
  }
  if (!lines.length) lines.push(subject.id === "danger" ? fresh(s, p, npc, ["It's been quiet, near as I can tell. Doesn't last.", "Nowhere close. Everywhere else.", "Not round here. Touch wood."])
    : fresh(s, p, npc, ["Can't think of anywhere close for {it}. You'll have to look further out.", "For {it}? Not near here. I'd have been there already.", "If I knew where to get {it}, I wouldn't be standing here."]).replace("{it}", subject.label));
  // Said once, not after every answer.
  if (!source && !localHeat && attitude === "neutral" && found.length > share && !relationship(npc, p)?.talk?.told.some((x) => SUBJECTS.some((y) => y.id === x))) lines.push(fresh(s, p, npc, ["There's more, but I don't know you that well.", "I know another place. I'll keep that one to myself for now.", "That's the one I tell people about."]));
  return tell(subject.id, lines.join(" "), subject.id === "danger" || source || localHeat ? undefined : found[0]?.area);
}

/** The nearest place with trouble in it, for rumours. */
export function troubleNear(s: AreaState): string | undefined {
  const danger = SUBJECTS.find((x) => x.id === "danger")!;
  return nearbyAreas(s.area.id).find((n) => danger.has(n.area))?.area.name;
}

/** "What do you think of me?": where you stand with them, and what they've been told. */
export function aboutYou(s: AreaState, npc: Entity, p: Entity, now: number): string {
  const heard = hearsay(npc, p, true, now, s);
  const told = toldThem(npc, p);
  if (!heard && told.length && attitudeOf(npc, p, now) !== "hostile") return `${opinionLine(npc, p, true)} You told me you ${told.slice(-2).join(", and that you ")}.`;
  if (!heard && !knows(npc, p) && attitudeOf(npc, p, now) === "friendly") return "You seem all right to me.";
  if (!heard || knows(npc, p) || npc.attrs?.target === p.id) return [opinionLine(npc, p, true), heard].filter(Boolean).join(" ");
  // All they have to go on is what they've been told.
  const o = opinionOf(npc, p, now);
  return `${heard} ${o >= SOCIAL_RULES.friendlyAt ? "That's good enough for me." : o >= 0 ? "I like to make up my own mind." : o > SOCIAL_RULES.hostileAt ? "So you'll forgive me if I'm careful." : "So I'd rather you stood over there."}`;
}

/** What one person thinks of another, in their own words. */
export function opinionLine(npc: Entity, other: Entity, self = false): string {
  const rel = relationship(npc, other);
  const o = opinionOf(npc, other);
  const who = self ? "you" : other.name;
  if (npc.attrs?.target === other.id) return self ? "You know exactly what I think of you." : `${who}? We have unfinished business.`;
  if (o >= 50) return self ? "You're one of the good ones. I'd trust you with my life." : `${who}? Good people. I'd trust them with my life.`;
  if (o >= SOCIAL_RULES.friendlyAt) return self ? "You've been decent to me. I remember that." : `${who}'s all right by me.`;
  if (o <= -50) return self ? "Honestly? I'd rather you left." : `${who}? Keep them away from me.`;
  if (o <= SOCIAL_RULES.hostileAt) return self ? "I don't trust you. Not yet." : `I don't trust ${who}.`;
  if (!rel) return self ? "Don't know you yet. That can change." : `${who}? Don't really know them.`;
  return self ? "You're all right, so far." : `${who}? Can't say either way.`;
}

// ---------- Greetings ----------

/** Game minutes someone has to be away before people greet them again. */
const GREET_GAP = 45 * MINUTE;

/** When a player walks in, people who know them react. */
export function greetArrival(s: AreaState, p: Entity, now: number): Out {
  const out = new Out();
  if (p.kind !== "player") return out;
  const sees = (npc: Entity) => canSee(s, npc, p, now);
  for (const npc of s.here()) if (npc.npc?.mind?.deals?.length && sees(npc)) out.merge(followUp(s, npc, p, now));
  let greeted = 0;
  for (const npc of s.here()) {
    if (greeted >= 2) break;
    if (fighting(npc) || !isTalker(npc) || !isAwake(npc, now) || !isAlive(npc) || npc.conditions?.resting === "sleep" || npc.conditions?.bound || !sees(npc)) continue;
    const rel = relationship(npc, p);
    if (!rel) {
      const noticed = noticeStranger(s, npc, p, now);
      if (noticed) { out.to(p.id, noticed); greeted++; }
      continue;
    }
    // Only having heard of you isn't knowing you.
    if (!rel.memories.some((m) => m.kind !== "heard")) continue;
    if (now - rel.lastSeenAt < GREET_GAP) continue;
    const a = attitudeOf(npc, p, now);
    let line: string | undefined;
    const recognition = (options: readonly string[]) => renderRecognition(varyLine(s, p, `greet:${npc.id}`, options), npc, p);
    if (grieves(p, npc) && a !== "hostile") {
      line = recognition(GRIEF_RETURN);
    } else if (a === "friendly") {
      line = recognition(recognitionLines(npc, "friendly"));
    } else if (a === "hostile" && rel.opinion <= SOCIAL_RULES.hostileAt) {
      line = recognition(heldAgainst(npc, p, now) !== undefined ? THEFT_RETURN_LINES : HOSTILE_RETURN_LINES);
    } else if (rel.memories.length) {
      line = moralsOf(npc) === "feral" ? undefined : recognition(recognitionLines(npc, rel.opinion < 0 ? "cool" : "known"));
    }
    rel.lastSeenAt = now;
    s.touch(npc);
    if (line) {
      out.to(p.id, line);
      greeted++;
    }
  }
  return out;
}

// ---------- Replies to what players say ----------

const GREETINGS = /^(hi|hello|hey|howdy|evening|morning|afternoon|greetings|yo|hiya|good (morning|evening|afternoon|day))\b/i;
const THANKS = /\b(thanks|thank you|cheers|much obliged|appreciate it)\b/i;
const FAREWELL = /\b(bye|goodbye|farewell|see you|see ya|take care|later)\b/i;
const HOW = /\bhow (are|you|is it|'s it|are things)\b|\bhow you doing\b/i;

/** Someone answers when a player greets, thanks or says goodbye to the room (or to them by name). */
export function replyToSay(s: AreaState, p: Entity, text: string, now: number): Out {
  const out = new Out();
  if (onJourney(s, p)) return out;
  const kind = GREETINGS.test(text.trim()) ? "hello" : THANKS.test(text) ? "thanks" : FAREWELL.test(text) ? "bye" : HOW.test(text) ? "how" : undefined;
  const people = s.here().filter((e) => isTalker(e) && isAwake(e, now) && isAlive(e) && !e.attrs?.target);
  const lower = ` ${text.toLowerCase().replace(/[^a-z0-9\s'-]/g, " ")} `;
  const named = people.find((e) => e.keywords.some((k) => k.length > 2 && lower.includes(` ${k} `)) || lower.includes(` ${e.name.toLowerCase()} `));
  // A promise is heard by the person named, or the only person here.
  const listener = named ?? (people.length === 1 ? people[0] : undefined);
  if (listener && attitudeOf(listener, p) !== "hostile") {
    const promised = promiseFromSay(s, listener, p, text, now);
    if (promised) return promised;
  }
  if (!kind || (!named && people.length === 0)) return out;
  // Without a name, the friendliest (then chattiest) person answers.
  const npc = named ?? [...people].sort((a, b) => opinionOf(b, p) - opinionOf(a, p) || (b.npc?.personality?.sociability ?? 0.5) - (a.npc?.personality?.sociability ?? 0.5))[0]!;
  const a = attitudeOf(npc, p);
  const name = capitalize(npc.name);
  const mood = npc.npc?.mind ? moodWord(npc.npc.mind.mood) : "calm";
  const lines: Record<string, Record<string, string[]>> = {
    hello: {
      friendly: [`"${p.name}! Hey."`, `"Good to see a friendly face, ${p.name}."`, `"Hey yourself."`],
      neutral: [`"Hey."`, `nods. "Hello."`, `"...Hello."`, `raises a hand.`],
      hostile: [`ignores you.`, `just stares.`],
    },
    thanks: {
      friendly: [`"Anytime, ${p.name}."`, `"Don't mention it."`],
      neutral: [`"Sure."`, `shrugs. "Fine."`],
      hostile: [`snorts.`],
    },
    bye: {
      friendly: [`"Stay safe out there, ${p.name}."`, `"Come back soon."`],
      neutral: [`"See you."`, `nods.`],
      hostile: [`"Good riddance."`, `turns away.`],
    },
    how: {
      friendly: [`"Getting by. Better now you're here."`, `"Can't complain. Well, I can, but I won't."`],
      neutral: mood === "sullen" || mood === "furious" || mood === "wary" ? [`"Don't ask."`, `"Seen better days."`] : [`"Getting by."`, `"Still breathing."`],
      hostile: [`"Why do you care?"`],
    },
  };
  const options = lines[kind]![a]!;
  const line = varyLine(s, p, `reply:${npc.id}:${kind}`, options);
  const text2 = line.startsWith("\"") ? `${name} says, ${line}` : `${name} ${line}`;
  if (a !== "hostile" && npc.npc?.mind && kind !== "bye") feel(s, npc, 1, `was greeted by ${p.name}`, now);
  return out.to(p.id, text2).room(text2, p.id);
}

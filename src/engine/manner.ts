/**
 * How a conversation sounds, over and above what's said in it.
 *
 * - speechOf() and suits(): some people say little and some can't stop. Any list of lines with short and
 *   long ones in it serves both, because each kind of person goes to their own end of it first.
 * - beatFor(): what they do before answering something hard. Now and then, and only what anyone could do.
 * - reactionsTo(): what you'd say when somebody tells you a thing like that, other than ask the next question.
 * - farewell(): a goodbye that knows what you've just been talking about.
 *
 * Lines here can be said by anyone, so they claim nothing about the speaker. Beats follow a name ("Emil
 * looks away."), so they have no pronouns in them.
 */
import { HOUR, MINUTE } from "./config";
import type { Backstory } from "./dialog";
import { dealsWith } from "./deals";
import { attitudeOf, relationship } from "./relationships";
import { fits, moment } from "./scenes";
import type { AreaState } from "./state";
import type { Tone } from "./tones";
import type { Entity } from "./types";
import { voiceId } from "./voices";

export type Speech = "terse" | "conversational" | "measured";

/** How much they say. Settled for anyone who's talked about themselves; otherwise it follows from their voice. */
export function speechOf(npc: Entity): Speech {
  const voice = voiceId(npc);
  return npc.npc?.persona?.speech ?? (["gruff", "dry", "practical", "restless"].includes(voice) ? "terse"
    : ["chatty", "kind", "hopeful"].includes(voice) ? "conversational" : "measured");
}

const length = (x: string) => x.split(/\s+/).length;

/** The lines that sound like them: the shorter half, the longer half, or any. */
export function suits(npc: Entity, lines: readonly string[]): readonly string[] {
  const how = speechOf(npc);
  if (how === "measured" || lines.length < 2) return lines;
  const sorted = lines.map(length).sort((a, b) => a - b), middle = sorted[Math.floor((sorted.length - 1) / 2)]!, upper = sorted[Math.floor(sorted.length / 2)]!;
  return lines.filter((x) => (how === "terse" ? length(x) <= middle : length(x) >= upper));
}

// ---------- Before they speak ----------

const BEATS = {
  hard: ["doesn't answer right away.", "looks away.", "looks down for a moment.", "takes a breath.", "starts to say something, and stops.", "is quiet for a bit.", "nods slowly."],
  light: ["shrugs.", "thinks about it.", "almost smiles.", "looks a little surprised to be asked.", "laughs, just a bit."],
};
/** One in this many, the first time they tell you. */
export const BEAT_ODDS = { hard: 2, light: 4 };

/** What they do before saying something like this, if anything. */
export function beatFor(npc: Entity, intent: string, hash: (x: string) => number): string | undefined {
  const kind = /^(?:(?:loss|fear)$|pt:(?:loss|fear|memory):)/.test(intent) ? "hard" : /^(?:(?:story|want)$|pt:(?:origin|want|friend):)/.test(intent) ? "light" : undefined;
  if (!kind) return undefined;
  const h = hash(`${npc.id}:beat:${intent}`);
  return h % BEAT_ODDS[kind] ? undefined : BEATS[kind][(h >>> 4) % BEATS[kind].length];
}

// ---------- What you say to that ----------

interface Reaction { id: string; tone?: Tone; text: string[]; says: string[]; /** Goodwill, or a slight. */ worth: number }
const REACTIONS: Record<"grief" | "feat" | "fear" | "want" | "work", Reaction[]> = {
  grief: [
    { id: "sorry", tone: "kind", worth: 1, text: ["I'm sorry.", "I'm so sorry.", "That's awful. I'm sorry."], says: [
      "Thank you.", "Yeah. Me too.", "I know. Thanks.", "Thank you. There isn't much else to say, is there?", "It's all right. Well, it isn't. But thank you.", "People don't usually say that. They just change the subject."] },
    { id: "same", worth: 1, text: ["I lost people too.", "I know something about that."], says: [
      "Then you know.", "I'm sorry. I should've asked.", "I thought you might have. You get so you can tell.", "Most of us did, I suppose. It doesn't make it any smaller.", "Then I don't have to explain it. That's a relief."] },
    { id: "harsh", tone: "harsh", worth: -2, text: ["Everybody's lost something.", "You're not the only one."], says: [
      "I know that.", "You asked me.", "I never said I was.", "They have. I was telling you about mine.", "Right. Well. I won't bring it up again."] },
  ],
  feat: [
    { id: "praise", tone: "kind", worth: 1, text: ["That can't have been easy.", "I don't know that I could've done that."], says: [
      "It wasn't.", "You'd have managed.", "You don't think about it at the time. You just do the next thing.", "No. But it's done, and I'm here.", "I couldn't do it again, I'll tell you that much."] },
    { id: "harsh", tone: "harsh", worth: -2, text: ["Was it worth it?", "Sounds like a waste of effort."], says: [
      "I think so.", "Maybe. You weren't there.", "I've asked myself that. I don't need you to do it.", "It was to me."] },
  ],
  fear: [
    { id: "kind", tone: "kind", worth: 1, text: ["That makes sense to me.", "I'd be the same."], says: [
      "Yeah?", "Thanks. I feel silly saying it.", "Good. I thought you might laugh.", "It helps, hearing that. I don't know why, but it does."] },
    { id: "harsh", tone: "harsh", worth: -2, text: ["There's worse out there than that.", "You'll have to get over that."], says: [
      "I know there is.", "It doesn't work like that.", "I know. Knowing doesn't help.", "You asked what scares me. You didn't ask if it should."] },
  ],
  want: [
    { id: "kind", tone: "kind", worth: 1, text: ["I hope it works out.", "I can see why you'd want that."], says: [
      "Yeah. Well, we'll see.", "Thanks.", "Thank you. It's good to say it out loud now and then.", "It's something to think about, at least. I haven't given up on it, anyway."] },
    { id: "harsh", tone: "harsh", worth: -2, text: ["I wouldn't get your hopes up.", "That's never going to happen."], says: [
      "I didn't ask you.", "Probably not. I'd still like it.", "You sound like everybody else.", "Maybe. Let me have it anyway."] },
  ],
  work: [
    { id: "kind", tone: "kind", worth: 1, text: ["You sound like you miss it.", "I bet you were good at it."], says: [
      "Some days.", "Yeah. Well.", "I didn't think so at the time.", "Some of it. I knew what I was supposed to be doing, anyway.", "I think I miss who I was, more than the work."] },
    { id: "harsh", tone: "harsh", worth: -2, text: ["Not much use now, is it?", "That's all gone now."], says: [
      "No. I suppose not.", "You'd be surprised.", "I know it is. I was there.", "I didn't say it was useful. You asked what I did."] },
  ],
};
/** Not work, or not work anyone would say they miss. */
const NOT_MISSED = /preacher's kid|college student|prison guard|taking orders|nobody in particular/i;
const FEATS = /kitchen running|broken bicycle|makeshift clinic|alone in a cabin/i;

/** Which kind of thing they've just told you, if it's the kind you'd say something to. Only for lives made from the tables. */
function kindOf(npc: Entity, intent: string): keyof typeof REACTIONS | undefined {
  const story = npc.attrs?.backstory as Backstory | undefined;
  if (!story || story.generated && story.generated.profile !== "general") return undefined;
  return intent === "loss" ? (FEATS.test(story.past[1] ?? "") ? "feat" : "grief") : intent === "fear" ? "fear" : intent === "want" ? "want" : intent === "story" && !NOT_MISSED.test(story.past[0] ?? "") ? "work" : undefined;
}

/** Things to say back, straight after. They go if you ask about something else. */
export function reactionsTo(npc: Entity, intent: string, wording: (npc: Entity, id: string, asks: readonly string[]) => string): { text: string; intent: string; tone?: Tone }[] {
  const kind = kindOf(npc, intent);
  return kind ? REACTIONS[kind].map((r) => ({ text: wording(npc, `react:${kind}:${r.id}`, r.text), intent: `react:${kind}:${r.id}`, ...(r.tone ? { tone: r.tone } : {}) })) : [];
}

export const reactionOf = (intent: string): Reaction | undefined => {
  const [, kind, id] = intent.split(":");
  return REACTIONS[kind as keyof typeof REACTIONS]?.find((r) => r.id === id);
};

// ---------- Somebody who keeps asking ----------

/** Said once, by one stranger in this many, when you've asked this many things in a row. */
export const MANY = { after: 5, odds: 3, says: [
  "You ask a lot of questions.", "I'm doing all the talking here.", "Nobody's asked me this much in a long time.", "You're curious, aren't you? It's all right, I don't mind.", "I feel like I'm being interviewed. Go on, I'll answer."] };

// ---------- Goodbye ----------

type Parting = { when: boolean; says: string[] };

/** A goodbye that fits the talk you've had, the state you're in, or what's outside. Undefined when an ordinary one will do. */
export function farewell(s: AreaState, p: Entity, npc: Entity, now: number, what: (template: string) => string | undefined): string[] | undefined {
  const rel = relationship(npc, p), asked = rel?.talk?.asked ?? {};
  const lately = (key: string) => now - (asked[key] ?? -Infinity) < 45 * MINUTE;
  const promise = dealsWith(npc, p).find((d) => d.kind === "promise");
  const thing = promise && now - promise.at < HOUR ? what(promise.template ?? "") : undefined;
  const yours = (id: string, is: string) => { const y = rel?.talk?.yours?.[id]; return y?.is === is && now - y.at < 45 * MINUTE; };
  const m = moment(s, now), warm = attitudeOf(npc, p, now) === "friendly";
  const told: Parting[] = [
    { when: !!thing, says: [`Don't forget the ${thing}.`, `All right. And if you find the ${thing}, you know where I am.`, `See you. Keep an eye out for the ${thing}, will you?`] },
    { when: yours("company", "waiting"), says: ["Go on. Somebody's waiting for you.", "I've kept you long enough. Say hello to whoever's waiting."] },
    { when: yours("want", "people"), says: ["I hope you find them.", "Good luck. I'll ask around about your people."] },
    { when: lately("loss"), says: ["Thanks for listening.", "I don't usually tell people all that. Take care of yourself.", "All right. I'm glad I told you, I think."] },
  ];
  const seen: Parting[] = [
    { when: !!p.stats && p.stats.hp < p.stats.maxHp * 0.5, says: ["Get that looked at.", "You don't look good. Get that seen to, will you?"] },
    { when: (p.needs?.hunger ?? 0) >= 65, says: ["Eat something.", "Go and eat something, please. You look awful."] },
    { when: (p.needs?.energy ?? 100) <= 25, says: ["Get some sleep.", "Get some sleep. You're swaying."] },
    { when: fits(m, "storm out"), says: ["Get inside somewhere.", "I'd find a roof if I were you. This isn't done yet."] },
    { when: fits(m, "rain out"), says: ["Stay dry, if you can.", "Try and keep dry. I know. But try.", "Go on, before it gets any worse.", "Pull your hood up."] },
    { when: fits(m, "dark night out"), says: ["Watch where you put your feet.", "Go slowly. You can't see a thing out there."] },
    { when: fits(m, "heatwave"), says: ["Drink some water.", "Stay in the shade if you can find any."] },
    { when: warm, says: [`Look after yourself, ${p.name}.`, `Don't be a stranger, ${p.name}. I mean it.`, `Bye, ${p.name}. Come back in one piece.`] },
  ];
  const mine = told.find((x) => x.when);
  if (mine) return mine.says;
  // They notice how you are about half the time.
  return (Math.floor(now / HOUR) + npc.id.length + npc.id.charCodeAt(npc.id.length - 1)) % 2 ? seen.find((x) => x.when)?.says : undefined;
}

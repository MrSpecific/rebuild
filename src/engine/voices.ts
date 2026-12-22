/**
 * How people talk. Everyone without an authored character gets one of five voices, picked from
 * their personality and morals (and their id, so it never changes). The voice supplies the small
 * words around what they know: how they open, repeat themselves, refuse, or welcome you back.
 *
 * The backstory tables in dialog.ts are written about a person ("lost their family in the first
 * winter"); FIRST_PERSON here is the same history in their own words.
 */
import { moralsOf } from "./relationships";
import { profileOf } from "./minds";
import type { Entity } from "./types";

export type VoiceId = "gruff" | "chatty" | "wary" | "dry" | "kind";

export interface Voice {
  /** For the game master, so its answers match. */
  note: string;
  open: string[];
  /** Openers for a friend. */
  warm: string[];
  close: string[];
  /** Said when asked the same thing again. */
  repeat: string[];
  /** Doesn't know. */
  shrug: string[];
  /** Too personal for a stranger. */
  notYet: string[];
  /** Gives their name, as {me}. */
  named: string[];
  /** Has no name to give (or won't). */
  nameless: string[];
  /** Welcome back; {name} is the player. */
  back: string[];
  /** Carrying on the same conversation. */
  more: string[];
  bye: string[];
  thanks: string[];
}

export const VOICES: Record<VoiceId, Voice> = {
  gruff: {
    note: "gruff: short, blunt sentences, no small talk, kinder than they sound",
    open: ["Hm.", "", "Fine.", ""], warm: ["For you? Sure.", "Since it's you."],
    close: ["", "That's it.", "", "", ""],
    repeat: ["Told you already.", "Same as I said before."],
    shrug: ["Don't know. Don't care to guess.", "Not my business. Ask someone else.", "No idea."],
    notYet: ["That's mine. Leave it.", "We're not there yet, you and me."],
    named: ["{me}.", "{me}. That's all you need."],
    nameless: ["Names are for friends.", "You don't need my name."],
    back: ["{name}. Still alive, then.", "You again."], more: ["What else?", "Well?"],
    bye: ["Right. Go on, then.", "Mind the road."], thanks: ["Hm. Good.", "Don't mention it. Really."],
  },
  chatty: {
    note: "chatty: runs on, jumps between thoughts, glad of the company",
    open: ["Oh, now that I can tell you.", "Let me think.", "", "Funny you should ask.", ""], warm: ["For you? Anything.", "Oh, good, I've been wanting to tell someone."],
    close: ["", "Listen to me go on.", "", "", ""],
    repeat: ["Didn't I say? I'm sure I said.", "I'll tell it again, I don't mind."],
    shrug: ["You know, I haven't the faintest. And I've usually got a faintest.", "Now there you've got me. No idea."],
    notYet: ["Oh, that's a long story, and I don't know you well enough to cry on you.", "Ask me another day, when we've shared a fire or two."],
    named: ["{me}! Nobody ever asks. It's {me}.", "I'm {me}, and I'm very pleased you asked."],
    nameless: ["Oh, nobody's called me by my name in so long, I'd have to look it up.", "Call me whatever you like, everybody does."],
    back: ["{name}! Sit, sit, tell me everything.", "Well, look who it is!"], more: ["What else can I tell you?", "Go on, ask me something else."],
    bye: ["Come back and talk any time!", "Off already? Mind how you go."], thanks: ["Oh, you're a kind one.", "Well, that's made my day."],
  },
  wary: {
    note: "wary: careful, half-answers, watches the door, slow to trust",
    open: ["Why do you ask?", "Keep it down.", "", "I suppose there's no harm in saying.", ""], warm: ["You, I'll tell.", "Come closer."],
    close: ["", "You didn't hear it from me.", "", "", ""],
    repeat: ["I already said.", "Nothing's changed since you last asked."],
    shrug: ["I couldn't say.", "I try not to know things like that."],
    notYet: ["I'd rather not talk about that. Not with someone I just met.", "Why would you want to know that?"],
    named: ["{me}. Don't spread it around.", "People call me {me}."],
    nameless: ["Does it matter?", "I'd sooner not say."],
    back: ["Oh. It's you, {name}. Good.", "You came back. People mostly don't."], more: ["Was there something else?", "Anything more?"],
    bye: ["Go quietly.", "Don't tell anyone I'm here."], thanks: ["That's... thank you.", "I didn't expect that. Thanks."],
  },
  dry: {
    note: "dry: deadpan, wry jokes about how bad things are",
    open: ["Well, the brochure says", "Last I heard,", "", ""], warm: ["For my favorite customer.", "Pull up some rubble."],
    close: ["", "Tell them I sent you. It won't help.", "", "", ""],
    repeat: ["As I said, back when I was younger.", "Same answer, less enthusiasm."],
    shrug: ["If I knew that, I'd be somewhere nicer.", "The library's closed. So am I."],
    notYet: ["That one costs extra.", "Buy me dinner first. Any dinner. Please."],
    named: ["{me}. It was my grandmother's idea.", "{me}. No autographs."],
    nameless: ["I had a name. Traded it for soup.", "It's on my business card. I'm out of cards."],
    back: ["{name}. And in one piece. I owe someone money.", "Back so soon? It must be the ambience."], more: ["Any other business?", "Next question."],
    bye: ["Do come again. We never close.", "Try not to die. It's bad for morale."], thanks: ["Careful, I might get used to that.", "Kindness. How retro."],
  },
  kind: {
    note: "kind: gentle and patient, asks after people, plain words",
    open: ["Of course.", "", "Let me help.", ""], warm: ["Always, for you.", "I'm glad you asked."],
    close: ["", "Go carefully.", "", "Come back if you need anything.", "", ""],
    repeat: ["It's all right to ask twice.", "Once more, then."],
    shrug: ["I'm sorry, I don't know.", "I wish I could tell you."],
    notYet: ["Not today, if you don't mind.", "That one still hurts. Another time."],
    named: ["I'm {me}. It's good to meet you.", "My name's {me}."],
    nameless: ["Friend will do.", "Just call me a neighbor."],
    back: ["{name}, I'm so glad you're all right.", "Good to see you again."], more: ["What else do you need?", "Is there anything else?"],
    bye: ["Take care of yourself.", "Be safe."], thanks: ["Bless you.", "That means more than you know."],
  },
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

/** This person's voice: fits their nature, and never changes. */
export function voiceId(npc: Entity): VoiceId {
  const p = profileOf(npc).personality;
  const fits: VoiceId[] = moralsOf(npc) === "peaceful" ? ["kind", "chatty", "wary"]
    : npc.npc?.role === "raider" || npc.npc?.role === "guard" ? ["gruff", "dry"]
    : npc.npc?.role === "trader" ? ["chatty", "dry", "gruff"]
    : p.bravery < 0.4 ? ["wary", "dry", "kind", "chatty"] : ["gruff", "dry", "kind"];
  return fits[hash(npc.id) % fits.length]!;
}

export function voiceOf(npc: Entity): Voice {
  return VOICES[voiceId(npc)];
}

/** The generated history, as they'd tell it. Keys match the tables in dialog.ts (a test checks). */
export const FIRST_PERSON: Record<string, string> = {
  // Who they were
  "a bus driver": "I drove a bus. Same route, eleven years. I still know every stop.",
  "a nurse": "I was a nurse. Nights, mostly. You learn to stay calm when nobody else is.",
  "a schoolteacher": "I taught school. Fourth grade. I think about them, all those kids.",
  "a line cook": "Line cook. Forty plates an hour, and I complained about it. Imagine.",
  "a roofer": "I was a roofer. I look at all these leaks and my hands itch.",
  "a bank teller": "I worked in a bank. Counted other people's money all day. It lights a fire well enough now.",
  "a college student": "I was in college. Two semesters short of a degree in something useless.",
  "a long-haul trucker": "Long-haul trucker. I've seen all of this country. Most of it's still out there, I guess.",
  "a vet tech": "I was a vet tech. Animals I could always handle. It's people that bite.",
  "an electrician": "Electrician. A steady trade, right up until there was no power.",
  "a preacher's kid": "I grew up a preacher's kid. I know all the hymns and hardly any of the answers.",
  "a mall security guard": "Mall security. Don't laugh. I had a cart.",
  "a farmhand": "I worked other people's farms. Turns out that was the degree to have.",
  "a librarian": "I was a librarian. I got some of the books out. Not enough.",
  "a debt collector": "I collected debts. Nothing's changed but the paperwork.",
  "a bouncer": "I worked doors. Somebody has to decide who gets in.",
  "a prison guard": "Prison guard. Then one morning nobody came to relieve me.",
  "a car thief": "I stole cars. Now they're just lying around. Takes the fun out of it.",
  "a soldier who stopped taking orders": "I was a soldier. Then the orders got worse, and I stopped listening.",
  "nobody in particular": "Nobody. And nobody misses me. Keep it that way.",
  // What happened
  "lost their family in the first winter": "I had a family. The first winter took them, one after another. I don't know why it left me.",
  "walked out of a burning city with nothing": "I walked out of the city while it burned. I had one shoe and somebody else's coat.",
  "spent two years alone in a cabin": "I spent two years alone in a cabin. I talked to the stove. Some days it answered.",
  "was with a convoy that the Rust Gang took apart": "I was with a convoy. The Rust Gang took it apart in ten minutes. I was under a truck the whole time.",
  "buried their partner by the river": "I buried my partner by the river. I go and sit there, when it's safe to.",
  "has never talked about the first year": "The first year? No. Nobody who was there wants to hear it, and nobody who wasn't would believe it.",
  // What they want
  "a safe place to sleep": "One night where I don't sleep with my boots on. That's all.",
  "to find a sibling who went north": "My sister went north, the second spring. I'm going to find her. I just need to stop needing things first.",
  "enough scrap to buy a rifle": "A rifle. I'm tired of running from things a rifle would discourage.",
  "to see the sea again": "I'd like to see the sea again. It's not even far. Funny how far that is now.",
  "a real bed": "A real bed. With sheets. I dream about it, on the ground, in the dirt.",
  "to rebuild a radio and hear another voice": "I want to get a radio working. Just to hear a voice from somewhere that isn't here.",
  "revenge on the Rust Gang": "The Rust Gang owes me. One day I'll collect.",
  "to be left alone": "Honestly? To be left alone. No offense.",
  "a bigger share": "A bigger share. Same as anyone.",
  "to be the one giving orders": "I want to be the one giving the orders, for once.",
  "to get out before it gets them": "Out. Before this life gets me like it got the others. You didn't hear that.",
  "fuel, guns and a fast car": "Fuel, guns, a fast car. I'm a simple person.",
  // What they fear
  "dogs": "Dogs. They remember when we fed them.",
  "the dark": "The dark. I know, I know. But things do come out of it now.",
  "being alone": "Being alone. I talk to strangers, don't I? You worked that out already.",
  "fever": "Fever. You can't fight it and you can't outrun it.",
  "deep water": "Deep water. I've seen what the river keeps.",
  "the Rust Gang": "The Rust Gang. If you've got sense, you're scared of them too.",
  "going hungry again": "Going hungry again. You'd be surprised what a person will do.",
  "strangers who smile too much": "Strangers who smile too much. You're all right so far.",
};

/** A line of generated history in the first person; anything unlisted is turned around as best we can. */
export function firstPerson(text: string): string {
  const key = text.trim().replace(/\.$/, "");
  const known = FIRST_PERSON[key] ?? FIRST_PERSON[key.charAt(0).toLowerCase() + key.slice(1)]
    ?? FIRST_PERSON[/^Was (.+) before the Collapse$/i.exec(key)?.[1] ?? ""];
  if (known) return known;
  const turned = key.replace(/\btheir\b/g, "my").replace(/\bthemselves\b/g, "myself").replace(/\bthem\b/g, "me").replace(/^Has\b/, "Have");
  return `${/^[A-Z]?[a-z]*(ed|ent|ept|ost|as|ook|ade|an)\b/.test(turned) ? `I ${turned.charAt(0).toLowerCase()}${turned.slice(1)}` : turned.charAt(0).toUpperCase() + turned.slice(1)}.`;
}

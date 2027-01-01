/**
 * How people talk. Everyone without an authored character gets one of ten voices, picked from
 * their personality and morals (and their id, so it never changes). The voice supplies the small
 * words around what they know: how they open, repeat themselves, refuse, or welcome you back.
 *
 * The backstory tables in dialog.ts are written about a person ("lost their family in the first
 * winter"); FIRST_PERSON here is the same history in their own words.
 */
import { moralsOf } from "./relationships";
import { profileOf } from "./minds";
import { TELLINGS } from "./tellings";
import { WORK_TELLINGS } from "./work-tellings";
import type { Entity } from "./types";

export type VoiceId = "gruff" | "chatty" | "wary" | "dry" | "kind" | "practical" | "formal" | "hopeful" | "reflective" | "restless";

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
  /** Gives their name, as {me}. A description of their work follows, so avoid a trailing question. */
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
  practical: {
    note: "practical: concrete details, thinks in jobs and next steps, helpful without fuss",
    open: ["Here's what I know.", "Right.", "", "Let's work through it.", "Let me think."], warm: ["We can sort this out.", "For you, I've got time.", "Good to have your help again."],
    close: ["", "One thing at a time.", "", "That should get you started."],
    repeat: ["Same answer as before.", "Let's go over it again.", "Sure. Here's what I can tell you."],
    shrug: ["I haven't checked. I won't guess.", "You'll need someone who knows that job.", "I don't have enough information to tell you."],
    notYet: ["I'd rather keep that to myself for now.", "Let's stick to today for now.", "I don't want to discuss that just now."],
    named: ["Name's {me}.", "I'm {me}.", "Call me {me}."], nameless: ["I'd rather not give my name just yet.", "Just someone keeping things working.", "I'd rather leave names out of it for now."],
    back: ["{name}. How did it go?", "Good, you're back. Where were we?", "Hello, {name}. What needs attention?"], more: ["What's next?", "Anything else to sort out?", "What do you need to know next?"],
    bye: ["Take care on the way.", "All right. See you later.", "Let me know how it goes."], thanks: ["That helps. Thank you.", "I appreciate it.", "Thank you. I can use that."],
  },
  formal: {
    note: "formal: measured, courteous, complete sentences, keeps old manners without sounding grand",
    open: ["Certainly.", "Here's what I understand.", "", "You may find this useful.", "Let me explain."], warm: ["Of course. I have time to talk.", "You are always welcome to ask.", "I'm pleased we have another chance to speak."],
    close: ["", "I hope that answers your question.", "", ""],
    repeat: ["Certainly. I can repeat that.", "I don't have anything to add, I'm afraid.", "Of course. I can go through it again."],
    shrug: ["I'm afraid that is outside my experience.", "I cannot give you a reliable answer.", "I would need to check before advising you."],
    notYet: ["I would prefer to keep that private for now.", "Please forgive me. We are not yet well acquainted.", "That is a personal matter. I hope you understand."],
    named: ["My name is {me}. It's nice to meet you.", "I'm {me}. It's good to meet you.", "You can call me {me}."], nameless: ["I prefer not to give my name.", "I'd prefer to wait until we know each other better.", "I'd rather introduce myself another time."],
    back: ["Welcome back, {name}.", "It is good to see you again.", "Hello, {name}. How have you been?"], more: ["Was there another matter?", "Please, go on.", "What would you like to discuss?"],
    bye: ["A safe journey to you.", "I hope we can talk again.", "Goodbye. I enjoyed that."], thanks: ["Thank you. I mean that.", "That was very good of you.", "I appreciate the time you took."],
  },
  hopeful: {
    note: "hopeful: notices small improvements, warm and determined, acknowledges trouble without dwelling on it",
    open: ["Let's see.", "Well.", "", "Glad you asked.", "I've been thinking about that."], warm: ["Together, we'll manage.", "It's easier with you around.", "I'm glad we can talk again."],
    close: ["", "It's a start.", "", "We'll see what tomorrow brings."],
    repeat: ["Of course. I don't mind going over it.", "I'm happy to tell you again.", "It's still much the same."],
    shrug: ["I don't know. Someone else here might.", "You have me there. Keep asking around.", "I haven't found an answer. Tell me if you do."],
    notYet: ["I'm not ready for that story. Give me time.", "Some things are still hard to say out loud.", "I'd like to tell you eventually. Not today."],
    named: ["I'm {me}. Glad you made it here.", "{me}. Good to meet you.", "Call me {me}. Glad to meet you."], nameless: ["A neighbor. That's a start, isn't it?", "Call me a friend for now.", "Let's leave names for another day."],
    back: ["{name}! I hoped we'd see you again.", "You made it back. Good.", "{name}, hello. How did things work out?"], more: ["What else can we figure out?", "What's on your mind?", "Was there something you wanted to tell me?"],
    bye: ["I hope we'll see each other again soon.", "Good luck with what you've got ahead.", "I hope the next stretch goes well."], thanks: ["Thank you. I'm glad I can count on you.", "You've made today a little better.", "I was getting discouraged. This helps."],
  },
  reflective: {
    note: "reflective: unhurried, observant, leaves room for silence, uses simple comparisons sparingly",
    open: ["Let me think a moment.", "Let me remember.", "", "Yes.", "I can tell you how I see it."], warm: ["It's good to have time to talk.", "With you, I can take my time.", "I've been looking forward to talking again."],
    close: ["", "That's how it seems to me.", "", ""],
    repeat: ["I don't think I have anything to add.", "Let's come back to that, then.", "Yes. This is what I remember."],
    shrug: ["I've wondered that myself.", "I don't know enough to say.", "That's something I haven't learned."],
    notYet: ["I'm not ready to talk about that yet.", "Perhaps when we know each other better.", "I'd rather not get into that today."],
    named: ["My name is {me}.", "You can call me {me}.", "I'm {me}. It's good to meet you."], nameless: ["I'd like to keep that to myself for now.", "We can talk without names for now.", "I'd prefer to leave my name out of this."],
    back: ["Hello again, {name}.", "There you are. How have things been?", "Hello, {name}. Have you had time to rest?"], more: ["I'm listening.", "Take your time.", "What have you been thinking about?"],
    bye: ["Take your time getting there.", "Hope you have an easy trip.", "It was good to talk. Take care."], thanks: ["I'll remember that kindness.", "Thanks. I needed that.", "I appreciate you taking the trouble."],
  },
  restless: {
    note: "restless: quick, alert, always planning the next stop, clipped thoughts without being unfriendly",
    open: ["Quick version?", "Right, listen.", "", "Before I forget.", "All right. I've got a minute."], warm: ["You caught me at a good time.", "For you, I can stop a minute.", "Good timing. I wanted to catch up."],
    close: ["", "Keep that in mind.", "", "That's what I've got."],
    repeat: ["Right, once more.", "Same answer, I'm afraid.", "Sure. I'll go through it again."],
    shrug: ["Haven't heard. I'll keep an ear out.", "Not sure. You could ask around.", "I haven't heard anything about that."],
    notYet: ["Can't get into that right now.", "Another time. When I can sit still for it.", "I need a quieter moment for that conversation."],
    named: ["Name's {me}.", "I'm {me}.", "Call me {me}."], nameless: ["I'd rather skip introductions.", "Maybe another time.", "Let's skip names for now."],
    back: ["{name}! Where have you been?", "Back again? Tell me what's out there.", "{name}, there you are. Any news?"], more: ["Go on. I'm listening.", "What else did you need?", "Go ahead. What were you going to ask?"],
    bye: ["See you down the road.", "All right. Take care out there.", "I'd better get on. See you again."], thanks: ["You saved me some trouble. Thanks.", "I owe you one. I'll remember.", "Thanks. That's a help."],
  },
  gruff: {
    note: "gruff: short, blunt sentences, no small talk, kinder than they sound",
    open: ["Hm.", "", "Fine.", "", "All right."], warm: ["For you? Sure.", "Since it's you.", "Good to see you."],
    close: ["", "That's it.", "", "", ""],
    repeat: ["All right. Again, then.", "Same as I said before.", "Sure. Listen."],
    shrug: ["Don't know. Won't guess.", "You'll have to ask someone else.", "No idea.", "Haven't heard."],
    notYet: ["Don't want to get into that.", "Don't know you well enough yet.", "Personal. Leave it for now."],
    named: ["{me}.", "Name's {me}.", "Call me {me}."],
    nameless: ["Not giving my name just yet.", "I'd like to keep that private.", "I'd rather not say."],
    back: ["{name}. Good to see you.", "Oh, hello again.", "{name}. How'd it go?"], more: ["What else?", "I'm listening.", "Go on."],
    bye: ["Right. Go on, then.", "Mind the road.", "Watch your footing."], thanks: ["Hm. Good.", "That helped. Thanks.", "You did right by me. Thanks."],
  },
  chatty: {
    note: "chatty: runs on, jumps between thoughts, glad of the company",
    open: ["Oh, now that I can tell you.", "Let me think.", "", "Funny you should ask.", "", "Oh, right."], warm: ["Sure. I've got a minute.", "Oh, good, I've been wanting to tell someone.", "I'm glad you stopped to talk."],
    close: ["", "Listen to me go on.", "", "", ""],
    repeat: ["Oh, that again? All right.", "I'll tell it again, I don't mind.", "Of course. I'll start from the beginning."],
    shrug: ["I haven't heard anything about that. Sorry, I can't help.", "Now there you've got me. No idea.", "I don't know, but now you've got me wondering too."],
    notYet: ["That's a long story. I'd rather leave it for another day.", "I don't usually mind talking, but that one's personal.", "I'll tell you another day. Not just now."],
    named: ["Oh, I'm {me}. I should have said.", "I'm {me}. It's nice to have someone to talk to.", "Call me {me}. It's good to meet someone new."],
    nameless: ["I'd rather keep my name to myself for now. We can still talk.", "I'm happy to talk, but I'd rather not give my name.", "I'd like to know you a bit better first, if you don't mind."],
    back: ["{name}! It's good to see you. How have you been?", "Well, look who it is!", "{name}! How have you been getting on?"], more: ["What else can I tell you?", "Go on, ask me something else.", "Enough from me. What did you want to ask?"],
    bye: ["Come back and talk any time!", "Off already? Mind how you go.", "It was good to have some company. See you soon."], thanks: ["Oh, you're a kind one.", "Well, that's made my day.", "Thank you. I was wondering how I'd manage that."],
  },
  wary: {
    note: "wary: chooses words carefully, keeps personal boundaries, slow to trust without assuming hostility",
    open: ["Well.", "Let me think.", "", "I suppose I can tell you.", "", "I can tell you this much."], warm: ["I don't mind telling you.", "It's easier talking to someone I know.", "I'm glad it's you asking."],
    close: ["", "That's all I can say.", "", "", ""],
    repeat: ["I already said.", "Nothing's changed since you last asked.", "That's still all I know."],
    shrug: ["I couldn't say.", "I don't know enough to answer that.", "I've heard guesses. Nothing I'd trust."],
    notYet: ["I'd rather not talk about that. Not with someone I just met.", "Why would you want to know that?", "I'd need to know you better before answering that."],
    named: ["My name's {me}.", "People call me {me}.", "You can call me {me}."],
    nameless: ["I'd like to know a little more about you first.", "I'd sooner not say.", "I'd rather we left names out of this."],
    back: ["Oh. It's you, {name}. Good.", "Hello again. Everything all right?", "{name}. I wasn't sure when you'd be back."], more: ["Was there something else?", "Anything more?", "What did you want to know?"],
    bye: ["Take care on your way.", "All right. See you another time.", "Look after yourself out there."], thanks: ["Thank you. I appreciate it.", "I didn't expect that. Thanks.", "That's kind of you. Thank you."],
  },
  dry: {
    note: "dry: understated, occasionally wry, answers plainly without turning every reply into a joke",
    open: ["All right.", "As far as I know.", "", "", "I can tell you what I know."], warm: ["For you, I'll make time.", "I was due a break anyway.", "Good to have someone to talk to."],
    close: ["", "That's what I can tell you.", "", "", ""],
    repeat: ["Still the same answer.", "Once more, then.", "I haven't thought of anything to add."],
    shrug: ["I wish I knew. It would come in handy.", "No idea, I'm afraid.", "For once, I don't even have a theory."],
    notYet: ["That's more than I care to get into.", "Let's leave that one for another day.", "I'd like to keep some things to myself."],
    named: ["I'm {me}.", "{me}. Good to meet you.", "Just {me} will do."],
    nameless: ["I'd rather keep that to myself.", "We can leave the introductions for now.", "Maybe once we've talked a little more."],
    back: ["Hello, {name}. Still keeping busy?", "{name}. Got a minute?", "Good to see you, {name}. Any news?"], more: ["Any other business?", "What else did you want to ask?", "Go on. You've got my attention."],
    bye: ["Stop by again when you've got time.", "All right. Look after yourself.", "I hope nothing happens to you. In a good way."], thanks: ["Careful, I might get used to that.", "Thank you. That's a welcome change.", "Thanks. One less thing to grumble about."],
  },
  kind: {
    note: "kind: gentle and patient, asks after people, plain words",
    open: ["Of course.", "", "Let me help.", "", "I'm listening."], warm: ["Of course. I've got time.", "I'm glad you asked.", "I'm glad you stopped by."],
    close: ["", "Go carefully.", "", "Come back if you need anything.", "", ""],
    repeat: ["It's all right to ask twice.", "Once more, then.", "Of course. We can take it slowly."],
    shrug: ["I'm sorry, I don't know.", "I wish I could tell you.", "I don't know enough to help with that."],
    notYet: ["Not today, if you don't mind.", "That one still hurts. Another time.", "I'd like to keep that private, if that's all right."],
    named: ["I'm {me}. It's good to meet you.", "My name's {me}.", "You can call me {me}."],
    nameless: ["I'd rather not give my name yet.", "Let's leave names out of it for now.", "We can leave names for later, if you don't mind."],
    back: ["{name}, I'm so glad you're all right.", "Good to see you again.", "Hello, {name}. How are you holding up?"], more: ["What else do you need?", "Is there anything else?", "Was there something else on your mind?"],
    bye: ["Take care of yourself.", "Be safe.", "Get some rest tonight, if you can."], thanks: ["Bless you.", "That means more than you know.", "Thank you for thinking of me."],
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
  const fits: VoiceId[] = moralsOf(npc) === "peaceful" ? ["kind", "chatty", "wary", "hopeful", "reflective", "formal"]
    : npc.npc?.role === "raider" ? ["gruff", "dry", "restless", "practical"]
    : npc.npc?.role === "guard" ? ["gruff", "dry", "formal", "practical"]
    : npc.npc?.role === "trader" ? ["chatty", "dry", "gruff", "practical", "formal", "restless"]
    : p.bravery < 0.4 ? ["wary", "dry", "kind", "chatty", "reflective", "restless", "hopeful"]
    : ["gruff", "dry", "kind", "practical", "formal", "hopeful", "reflective"];
  return fits[hash(npc.id) % fits.length]!;
}

export function voiceOf(npc: Entity): Voice {
  return VOICES[voiceId(npc)];
}

/** The generated history, as they'd tell it. Keys match the tables in dialog.ts (a test checks). */
export const FIRST_PERSON: Record<string, string> = {
  // Who they were
  "a postal carrier": "I carried the mail. After a while you know who needs a knock on the door instead of a letter through the slot.",
  "a park ranger": "I was a park ranger. Mostly lost hikers and overflowing bins. I miss both.",
  "a seamstress": "I made alterations. Wedding dresses, school uniforms. People used to apologize for bringing me torn things.",
  "a water plant operator": "I worked at the water plant. Nobody thought about us when the taps worked. That meant we'd done our job.",
  "a night janitor": "I cleaned buildings at night. I knew which doors stuck and where everyone hid the spare keys.",
  "a bicycle mechanic": "I fixed bicycles. People would bring in a wheel shaped like an egg and ask if they could ride it home.",
  "a bus driver": "I drove a bus. Same route, eleven years. I still know every stop.",
  "a nurse": "I was a nurse. Nights, mostly. You learn to stay calm when nobody else is.",
  "a schoolteacher": "I taught school. Fourth grade. I think about them, all those kids.",
  "a line cook": "I was a line cook. Mostly breakfast shifts. I still wake up early enough to open the kitchen.",
  "a roofer": "I was a roofer. Worked with the same crew for years. We got to know each other pretty well up there.",
  "a bank teller": "I worked in a bank. After a while I knew most of the regulars by name.",
  "a college student": "I was in college. Two semesters left. I'd just started to feel like I knew what I was doing.",
  "a long-haul trucker": "Long-haul trucker. I spent a lot of time away from home. I knew the rest stops better than my own neighborhood.",
  "a vet tech": "I was a vet tech. I liked the work, even the messy parts. There were always towels to wash.",
  "an electrician": "I was an electrician. Mostly houses and small businesses. It took a long time to get good at it.",
  "a preacher's kid": "I grew up a preacher's kid. I know all the hymns and hardly any of the answers.",
  "a mall security guard": "I worked security at a mall. A lot of walking, lost children, and helping people find their cars.",
  "a farmhand": "I worked on other people's farms. Usually wherever someone needed an extra pair of hands.",
  "a librarian": "I was a librarian. I got some of the books out. Not enough.",
  "a debt collector": "I used to collect debts. A lot of phone calls I didn't look forward to making.",
  "a bouncer": "I worked doors. Somebody has to decide who gets in.",
  "a prison guard": "Prison guard. Then one morning nobody came to relieve me.",
  "a car thief": "I stole cars. I knew how to work on them, but that wasn't how I made my money.",
  "a soldier who stopped taking orders": "I was a soldier. Then the orders got worse, and I stopped listening.",
  "nobody in particular": "Nothing much to tell. I had a job and a place to live. I kept to myself.",
  // What happened
  "kept a neighborhood kitchen running through the shortages": "We kept a kitchen going for the block. Some days the soup was mostly water, but everybody got a bowl.",
  "crossed the mountains with a broken bicycle": "I crossed the mountains pushing a bicycle. Broken chain. I couldn't bear to leave the bags behind.",
  "spent a winter keeping watch at a makeshift clinic": "I kept watch at a clinic one winter. No training, just a chair by the door and a kettle I kept boiling.",
  "lost their home to the spring floods": "The spring floods took my house. I watched the porch go past with my chair still on it.",
  "lost their family in the first winter": "I had a family. The first winter took them, one after another. I don't know why it left me.",
  "walked out of a burning city with nothing": "I walked out of the city while it burned. I had one shoe and somebody else's coat.",
  "spent two years alone in a cabin": "I spent two years alone in a cabin. I got used to saying things out loud just to hear a voice.",
  "was with a convoy that the Rust Gang took apart": "I was with a convoy. The Rust Gang took it apart in ten minutes. I was under a truck the whole time.",
  "buried their partner by the river": "I buried my partner by the river. I go and sit there, when it's safe to.",
  "has never talked about the first year": "I don't talk about the first year. I'm not ready to go through it with anyone.",
  // What they want
  "to plant an orchard": "I want to plant fruit trees. Something that takes longer than a season. I'd like a reason to stay.",
  "to open a repair shop": "A repair shop. A dry bench, a door that locks, and enough tools to stop borrowing them.",
  "to carry a letter to an old friend": "I've got a letter for an old friend. I don't even know if they're still there. I'd like to find out.",
  "to teach someone their trade": "I'd like to teach someone what I know. Seems a waste to let a whole trade stop with me.",
  "a safe place to sleep": "One night where I don't sleep with my boots on. That's all.",
  "to find a sibling who went north": "My sister went north, the second spring. I want to look for her. I haven't put together enough for the trip yet.",
  "enough scrap to buy a rifle": "I'm saving for a rifle. I'd feel better having one when I travel.",
  "to see the sea again": "I'd like to see the sea again. It's not even far. Funny how far that is now.",
  "a real bed": "A proper bed, with a mattress and clean sheets. I miss waking up without feeling stiff.",
  "to rebuild a radio and hear another voice": "I want to get a radio working. Just to hear a voice from somewhere that isn't here.",
  "revenge on the Rust Gang": "The Rust Gang owes me. One day I'll collect.",
  "to be left alone": "Honestly? To be left alone. No offense.",
  "a bigger share": "I'd like a bigger share of what we bring back. I do more than they give me credit for.",
  "to be the one giving orders": "I want to be the one giving the orders, for once.",
  "to get out before it gets them": "Out. Before this life gets me like it got the others. You didn't hear that.",
  "fuel, guns and a fast car": "Enough fuel and weapons to get out of here. A car that runs, too. I want to be ready when the chance comes.",
  // What they fear
  "smoke on the horizon": "Smoke on the horizon. A cooking fire is one thing. That long dark line is another.",
  "forgetting familiar faces": "I'm starting to forget faces. I remember the voices better. I wish I'd kept more photographs.",
  "having to leave in a hurry": "Having to run again. I keep everything packed, even when people tell me it's safe.",
  "bridges that creak": "Old bridges, especially when I can hear them moving under me. I have to stop and collect myself.",
  "dogs": "Dogs. I know some are friendly, but I still get nervous when one comes close.",
  "the dark": "The dark. It's hard to settle when I can't see what's around me.",
  "being alone": "Being alone for too long. I start to miss even the small conversations.",
  "fever": "Getting sick with nobody nearby to help. Fever frightens me more than I'd like to admit.",
  "deep water": "Deep water. I'm uneasy as soon as I can't see the bottom.",
  "the Rust Gang": "The Rust Gang. I worry about running into them whenever I travel.",
  "going hungry again": "Going hungry again. I remember how hard it got to think about anything else.",
  "strangers who smile too much": "People who act like we're old friends before they know anything about me. It makes me wonder what they want.",
};

/** Which of the generated histories this is, if it's one of them. */
function tableKey(text: string): string | undefined {
  const key = text.trim().replace(/\.$/, "");
  return [key, key.charAt(0).toLowerCase() + key.slice(1), /^Was (.+) before the Collapse$/i.exec(key)?.[1] ?? ""].find((k) => FIRST_PERSON[k]);
}

/** Every way somebody might tell this part of their life: one for most people to settle on, the same facts in each. */
export function tellings(text: string): string[] {
  const work = WORK_TELLINGS[text.trim()];
  if (work) return [...work];
  return [firstPerson(text), ...TELLINGS[tableKey(text) ?? ""] ?? []];
}

/** Convert old subjectless biography fragments; complete authored sentences keep their speakers. */
export function firstPerson(text: string): string {
  const key = text.trim().replace(/\.$/, "");
  const known = FIRST_PERSON[tableKey(text) ?? ""];
  if (known) return known;
  // Authored speech may mention other people. Do not turn their pronouns into the speaker's.
  if (/^(?:I|we|my|our)\b/i.test(key)) return /[.!?]$/.test(key) ? key : `${key}.`;
  if (/^(?:Lost|Left|Kept|Worked|Lived|Grew|Had|Has|Was|Survived)\b/i.test(key)) {
    // Only the first fragment belongs to the implicit speaker. Later sentences can describe others.
    const end = key.search(/[.!?]/), first = end < 0 ? key : key.slice(0, end), rest = end < 0 ? "" : key.slice(end);
    const turned = first.replace(/\btheir\b/g, "my").replace(/\bthemselves\b/g, "myself").replace(/\bthem\b/g, "me").replace(/^Has\b/i, "have");
    const spoken = `I ${turned.charAt(0).toLowerCase()}${turned.slice(1)}${rest}`;
    return /[.!?]$/.test(spoken) ? spoken : `${spoken}.`;
  }
  return /[.!?]$/.test(key) ? key : `${key}.`;
}

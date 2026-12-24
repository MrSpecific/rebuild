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
  practical: {
    note: "practical: concrete details, thinks in jobs and next steps, helpful without fuss",
    open: ["Here's what I know.", "Right.", "", "Let's work through it.", "Let me check that with you."], warm: ["We can sort this out.", "For you, I've got time.", "Good to have your help again."],
    close: ["", "One thing at a time.", "", "That should get you started."],
    repeat: ["Same steps as before.", "Let's go over it again.", "I'll explain the part that matters."],
    shrug: ["I haven't checked. I won't guess.", "You'll need someone who knows that job.", "I don't have enough information to tell you."],
    notYet: ["I'd rather keep that to myself for now.", "Let's stick to today for now.", "I don't want to discuss that just now."],
    named: ["{me}. What needs doing?", "I'm {me}.", "Call me {me}. What can I help with?"], nameless: ["Names can wait. What do you need?", "Just someone keeping things working.", "I'd rather leave names out of it for now."],
    back: ["{name}. How did it go?", "Good, you're back. Where were we?", "Hello, {name}. What needs attention?"], more: ["What's next?", "Anything else to sort out?", "What do you need to know next?"],
    bye: ["Check your straps before you go.", "Easy does it.", "Let me know how it goes."], thanks: ["That helps. Thank you.", "Good work. I appreciate it.", "That's one less job to worry about. Thank you."],
  },
  formal: {
    note: "formal: measured, courteous, complete sentences, keeps old manners without sounding grand",
    open: ["Certainly.", "Here's what I understand.", "", "You may find this useful.", "Let me explain."], warm: ["Of course. I have time to talk.", "You are always welcome to ask.", "I'm pleased we have another chance to speak."],
    close: ["", "I hope that answers your question.", "", ""],
    repeat: ["Allow me to repeat myself.", "My information remains the same.", "Of course. I can go through it again."],
    shrug: ["I'm afraid that is outside my experience.", "I cannot give you a reliable answer.", "I would need to check before advising you."],
    notYet: ["I would prefer to keep that private for now.", "Please forgive me. We are not yet well acquainted.", "That is a personal matter. I hope you understand."],
    named: ["My name is {me}. A pleasure.", "{me}, at your service.", "I'm {me}. How may I help?"], nameless: ["I prefer not to give my name.", "An acquaintance, for the present.", "I'd rather introduce myself another time."],
    back: ["Welcome back, {name}.", "It is good to see you again.", "Hello, {name}. How have you been?"], more: ["Was there another matter?", "Please, go on.", "What would you like to discuss?"],
    bye: ["A safe journey to you.", "Until we meet again.", "Thank you for the conversation."], thanks: ["You have my sincere thanks.", "That was most considerate.", "I appreciate the time you took."],
  },
  hopeful: {
    note: "hopeful: notices small improvements, warm and determined, acknowledges trouble without dwelling on it",
    open: ["Let's see.", "Well.", "", "Glad you asked.", "I've been thinking about that."], warm: ["Together, we'll manage.", "It's easier with you around.", "I'm glad we can talk again."],
    close: ["", "It's a start.", "", "We'll see what tomorrow brings."],
    repeat: ["Still true. Still worth trying.", "I'll say it again, gladly.", "I haven't changed my mind, but we can talk it through."],
    shrug: ["I don't know. Someone else here might.", "You have me there. Keep asking around.", "I haven't found an answer. Tell me if you do."],
    notYet: ["I'm not ready for that story. Give me time.", "Some things are still hard to say out loud.", "I'd like to tell you eventually. Not today."],
    named: ["I'm {me}. Glad you made it here.", "{me}. Good to meet you.", "Call me {me}. Glad to meet you."], nameless: ["A neighbor. That's a start, isn't it?", "Call me a friend for now.", "Let's leave names for another day."],
    back: ["{name}! I hoped we'd see you again.", "You made it back. Good.", "{name}, hello. How did things work out?"], more: ["What else can we figure out?", "What's on your mind?", "Was there something you wanted to tell me?"],
    bye: ["Come back with a good story.", "Keep an eye out for the good bits.", "I hope the next stretch goes well."], thanks: ["See? People still look out for each other.", "You've made today a little better.", "I was getting discouraged. This helps."],
  },
  reflective: {
    note: "reflective: unhurried, observant, leaves room for silence, uses simple comparisons sparingly",
    open: ["Let me think a moment.", "Let me remember.", "", "Yes.", "I can tell you how I see it."], warm: ["It's good to have time to talk.", "With you, I can take my time.", "I've been looking forward to talking again."],
    close: ["", "That's how it seems to me.", "", ""],
    repeat: ["I've thought about it. Same answer.", "Let's come back to that, then.", "Let me put it another way."],
    shrug: ["I've wondered that myself.", "I don't know. I'd rather leave it there than invent an answer.", "That's something I haven't learned."],
    notYet: ["I'm not ready to talk about that yet.", "Perhaps when we know each other better.", "I need to decide how much of that I want to share."],
    named: ["My name is {me}.", "I'm {me}. And you?", "I'm {me}. It's good to meet you."], nameless: ["Someone passing through, like you.", "We can talk without names for now.", "I'd prefer to leave my name out of this."],
    back: ["{name}. It's been a while, or it feels that way.", "There you are. How was the road?", "Hello, {name}. Have you had time to rest?"], more: ["I'm listening.", "Take your time.", "What have you been thinking about?"],
    bye: ["Take your time getting there.", "May the road be quiet.", "It was good to talk. Take care."], thanks: ["I'll remember that kindness.", "Thank you. More than I can say just now.", "I appreciate you taking the trouble."],
  },
  restless: {
    note: "restless: quick, alert, always planning the next stop, clipped thoughts without being unfriendly",
    open: ["Quick version?", "Right, listen.", "", "Before I forget.", "All right. I've got a minute."], warm: ["You caught me at a good time.", "For you, I can stop a minute.", "Good timing. I wanted to catch up."],
    close: ["", "Keep that in mind.", "", "That's what I've got."],
    repeat: ["Right, once more.", "Same answer. Haven't been anywhere new yet.", "I'll go through it once more."],
    shrug: ["Haven't heard. I'll keep an ear out.", "Wrong person. Try the next stop.", "I missed that news. Ask around."],
    notYet: ["Can't get into that right now.", "Another time. When I can sit still for it.", "I need a quieter moment for that conversation."],
    named: ["{me}. What can I do for you?", "I'm {me}. Passing through.", "Call me {me}. What's your name?"], nameless: ["Just passing through.", "Ask me next time we cross paths.", "Let's skip names for now."],
    back: ["{name}! Where have you been?", "Back again? Tell me what's out there.", "{name}, there you are. Any news?"], more: ["Go on. I'm listening.", "What else? Quick, before I lose the thread.", "Go ahead. What were you going to ask?"],
    bye: ["See you down the road.", "Keep moving. Stay sharp.", "I'd better get on. See you again."], thanks: ["You saved me a lot of trouble. Thanks.", "I owe you one. I'll remember.", "Thanks. That saves a trip."],
  },
  gruff: {
    note: "gruff: short, blunt sentences, no small talk, kinder than they sound",
    open: ["Hm.", "", "Fine.", "", "All right."], warm: ["For you? Sure.", "Since it's you.", "Good to see you."],
    close: ["", "That's it.", "", "", ""],
    repeat: ["Told you already.", "Same as I said before.", "Listen. I'll say it again."],
    shrug: ["Don't know. Don't care to guess.", "Not my business. Ask someone else.", "No idea.", "Haven't heard."],
    notYet: ["That's mine. Leave it.", "We're not there yet, you and me.", "Personal. Leave it for now."],
    named: ["{me}.", "{me}. That's all you need.", "Call me {me}."],
    nameless: ["Names are for friends.", "You don't need my name.", "I'd rather not say."],
    back: ["{name}. Still alive, then.", "You again.", "{name}. How'd it go?"], more: ["What else?", "Well?", "Go on."],
    bye: ["Right. Go on, then.", "Mind the road.", "Watch your footing."], thanks: ["Hm. Good.", "That helped. Thanks.", "You did right by me. Thanks."],
  },
  chatty: {
    note: "chatty: runs on, jumps between thoughts, glad of the company",
    open: ["Oh, now that I can tell you.", "Let me think.", "", "Funny you should ask.", "", "Yes, I can talk about that."], warm: ["For you? Anything.", "Oh, good, I've been wanting to tell someone.", "I'm glad you stopped to talk."],
    close: ["", "Listen to me go on.", "", "", ""],
    repeat: ["Didn't I say? I'm sure I said.", "I'll tell it again, I don't mind.", "Of course. Where did I leave off?"],
    shrug: ["I haven't heard anything about that. Sorry, I can't help.", "Now there you've got me. No idea.", "I don't know, but now you've got me wondering too."],
    notYet: ["Oh, that's a long story, and I don't know you well enough to cry on you.", "Ask me another day, when we've shared a fire or two.", "Let's save that story until we know each other better."],
    named: ["{me}! Nobody ever asks. It's {me}.", "I'm {me}, and I'm very pleased you asked.", "Call me {me}. And what's your name?"],
    nameless: ["I'd rather keep my name to myself for now. We can still talk.", "Call me whatever you like, everybody does.", "I'm keeping my name to myself today. Nothing personal."],
    back: ["{name}! Sit, sit, tell me everything.", "Well, look who it is!", "{name}! How have you been getting on?"], more: ["What else can I tell you?", "Go on, ask me something else.", "Enough from me. What did you want to ask?"],
    bye: ["Come back and talk any time!", "Off already? Mind how you go.", "It was good to have some company. See you soon."], thanks: ["Oh, you're a kind one.", "Well, that's made my day.", "Thank you. I was wondering how I'd manage that."],
  },
  wary: {
    note: "wary: careful, half-answers, watches the door, slow to trust",
    open: ["Why do you ask?", "Keep it down.", "", "I suppose there's no harm in saying.", "", "I can tell you this much."], warm: ["You, I'll tell.", "Come closer.", "I'm glad it's you asking."],
    close: ["", "You didn't hear it from me.", "", "", ""],
    repeat: ["I already said.", "Nothing's changed since you last asked.", "That's still all I know."],
    shrug: ["I couldn't say.", "I try not to know things like that.", "I've heard guesses. Nothing I'd trust."],
    notYet: ["I'd rather not talk about that. Not with someone I just met.", "Why would you want to know that?", "I'd need to know you better before answering that."],
    named: ["{me}. Don't spread it around.", "People call me {me}.", "You can call me {me}."],
    nameless: ["Does it matter?", "I'd sooner not say.", "I'd rather we left names out of this."],
    back: ["Oh. It's you, {name}. Good.", "You came back. People mostly don't.", "{name}. I wasn't sure when you'd be back."], more: ["Was there something else?", "Anything more?", "What did you want to know?"],
    bye: ["Go quietly.", "Don't tell anyone I'm here.", "Look after yourself out there."], thanks: ["That's... thank you.", "I didn't expect that. Thanks.", "You kept your word. I appreciate that."],
  },
  dry: {
    note: "dry: deadpan, wry jokes about how bad things are",
    open: ["You want my answer? All right.", "Here's what I've heard.", "", "", "All right. No promises about the answer."], warm: ["For you, I'll make time.", "Pull up some rubble.", "Good. Someone I can have a conversation with."],
    close: ["", "That's what I can tell you.", "", "", ""],
    repeat: ["As I said, back when I was younger.", "Same answer, less enthusiasm.", "The answer hasn't improved since last time."],
    shrug: ["If I knew that, I'd be somewhere nicer.", "The library's closed. So am I.", "For once, I don't even have a theory."],
    notYet: ["That one costs extra.", "Buy me dinner first. Any dinner. Please.", "I'd rather keep one part of my life off the public record."],
    named: ["I'm {me}. That part's straightforward.", "{me}. No autographs.", "{me}. I'll spare you the introduction speech."],
    nameless: ["I had a name. Traded it for soup.", "It's on my business card. I'm out of cards.", "Let's leave that as a small mystery."],
    back: ["{name}. And in one piece. I owe someone money.", "Back so soon? It must be the ambience.", "Hello, {name}. Any news I won't regret asking for?"], more: ["Any other business?", "Next question.", "Go on. You've got my attention."],
    bye: ["Do come again. We never close.", "Try not to die. It's bad for morale.", "Try to have an uneventful journey."], thanks: ["Careful, I might get used to that.", "Kindness. How retro.", "Thanks. I had a complaint ready, and now I don't need it."],
  },
  kind: {
    note: "kind: gentle and patient, asks after people, plain words",
    open: ["Of course.", "", "Let me help.", "", "I'm listening."], warm: ["Always, for you.", "I'm glad you asked.", "It's good to have a moment with you."],
    close: ["", "Go carefully.", "", "Come back if you need anything.", "", ""],
    repeat: ["It's all right to ask twice.", "Once more, then.", "Of course. We can take it slowly."],
    shrug: ["I'm sorry, I don't know.", "I wish I could tell you.", "I don't know enough to help with that."],
    notYet: ["Not today, if you don't mind.", "That one still hurts. Another time.", "I'd like to keep that private, if that's all right."],
    named: ["I'm {me}. It's good to meet you.", "My name's {me}.", "You can call me {me}."],
    nameless: ["Friend will do.", "Just call me a neighbor.", "We can leave names for later, if you don't mind."],
    back: ["{name}, I'm so glad you're all right.", "Good to see you again.", "Hello, {name}. How are you holding up?"], more: ["What else do you need?", "Is there anything else?", "Was there something else on your mind?"],
    bye: ["Take care of yourself.", "Be safe.", "I hope you find somewhere comfortable to rest."], thanks: ["Bless you.", "That means more than you know.", "Thank you for thinking of me."],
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
  "kept a neighborhood kitchen running through the shortages": "We kept a kitchen going for the block. Some days the soup was mostly water, but everybody got a bowl.",
  "crossed the mountains with a broken bicycle": "I crossed the mountains pushing a bicycle. Broken chain. I couldn't bear to leave the bags behind.",
  "spent a winter keeping watch at a makeshift clinic": "I kept watch at a clinic one winter. No training, just a chair by the door and a kettle I kept boiling.",
  "lost their home to the spring floods": "The spring floods took my house. I watched the porch go past with my chair still on it.",
  "lost their family in the first winter": "I had a family. The first winter took them, one after another. I don't know why it left me.",
  "walked out of a burning city with nothing": "I walked out of the city while it burned. I had one shoe and somebody else's coat.",
  "spent two years alone in a cabin": "I spent two years alone in a cabin. I talked to the stove. Some days it answered.",
  "was with a convoy that the Rust Gang took apart": "I was with a convoy. The Rust Gang took it apart in ten minutes. I was under a truck the whole time.",
  "buried their partner by the river": "I buried my partner by the river. I go and sit there, when it's safe to.",
  "has never talked about the first year": "The first year? No. Nobody who was there wants to hear it, and nobody who wasn't would believe it.",
  // What they want
  "to plant an orchard": "I want to plant fruit trees. Something that takes longer than a season. I'd like a reason to stay.",
  "to open a repair shop": "A repair shop. A dry bench, a door that locks, and enough tools to stop borrowing them.",
  "to carry a letter to an old friend": "I've got a letter for an old friend. I don't even know if they're still there. I'd like to find out.",
  "to teach someone their trade": "I'd like to teach someone what I know. Seems a waste to let a whole trade stop with me.",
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
  "smoke on the horizon": "Smoke on the horizon. A cooking fire is one thing. That long dark line is another.",
  "forgetting familiar faces": "I'm starting to forget faces. I remember the voices better. I wish I'd kept more photographs.",
  "having to leave in a hurry": "Having to run again. I keep everything packed, even when people tell me it's safe.",
  "bridges that creak": "A bridge that creaks underfoot. I know wood makes noise. My knees don't care what I know.",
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
  // Authored speech may mention other people. Do not turn their pronouns into the speaker's.
  if (/^(?:I|we|my|our)\b/i.test(key)) return /[.!?]$/.test(key) ? key : `${key}.`;
  const turned = key.replace(/\btheir\b/g, "my").replace(/\bthemselves\b/g, "myself").replace(/\bthem\b/g, "me").replace(/^Has\b/, "Have");
  return `${/^[A-Z]?[a-z]*(ed|ent|ept|ost|as|ook|ade|an)\b/.test(turned) ? `I ${turned.charAt(0).toLowerCase()}${turned.slice(1)}` : turned.charAt(0).toUpperCase() + turned.slice(1)}.`;
}

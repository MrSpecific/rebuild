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
    open: ["Here's what I know.", "Right.", "", "Let's work through it."], warm: ["We can sort this out.", "For you, I've got time."],
    close: ["", "One thing at a time.", "", "That should get you started."],
    repeat: ["Same steps as before.", "Let's go over it again."],
    shrug: ["I haven't checked. I won't guess.", "You'll need someone who knows that job."],
    notYet: ["That's a bigger conversation than we've earned.", "Let's stick to today for now."],
    named: ["{me}. What needs doing?", "I'm {me}."], nameless: ["Names can wait. What do you need?", "Just someone keeping things working."],
    back: ["{name}. How did it go?", "Good, you're back. Where were we?"], more: ["What's next?", "Anything else to sort out?"],
    bye: ["Check your straps before you go.", "Easy does it."], thanks: ["That helps. Thank you.", "Good work. I appreciate it."],
  },
  formal: {
    note: "formal: measured, courteous, complete sentences, keeps old manners without sounding grand",
    open: ["Certainly.", "As I understand it,", "", "You may find this useful."], warm: ["For an old acquaintance, gladly.", "You are always welcome to ask."],
    close: ["", "I hope that answers your question.", "", ""],
    repeat: ["Allow me to repeat myself.", "My information remains the same."],
    shrug: ["I'm afraid that is outside my experience.", "I cannot give you a reliable answer."],
    notYet: ["I would prefer to keep that private for now.", "Please forgive me. We are not yet well acquainted."],
    named: ["My name is {me}. A pleasure.", "{me}, at your service."], nameless: ["I prefer not to give my name.", "An acquaintance, for the present."],
    back: ["Welcome back, {name}.", "It is good to see you again."], more: ["Was there another matter?", "Please, go on."],
    bye: ["A safe journey to you.", "Until we meet again."], thanks: ["You have my sincere thanks.", "That was most considerate."],
  },
  hopeful: {
    note: "hopeful: notices small improvements, warm and determined, acknowledges trouble without dwelling on it",
    open: ["There's something we can work with.", "Well,", "", "Glad you asked."], warm: ["Together, we'll manage.", "It's easier with you around."],
    close: ["", "It's a start.", "", "We'll see what tomorrow brings."],
    repeat: ["Still true. Still worth trying.", "I'll say it again, gladly."],
    shrug: ["I don't know yet. Someone will.", "You have me there. Keep asking around."],
    notYet: ["I'm not ready for that story. Give me time.", "Some things are still hard to say out loud."],
    named: ["I'm {me}. Glad you made it here.", "{me}. Good to meet another face."], nameless: ["A neighbor. That's a start, isn't it?", "Call me a friend for now."],
    back: ["{name}! I hoped we'd see you again.", "You made it back. Good."], more: ["What else can we figure out?", "What's on your mind?"],
    bye: ["Come back with a good story.", "Keep an eye out for the good bits."], thanks: ["See? People still look out for each other.", "You've made today a little better."],
  },
  reflective: {
    note: "reflective: unhurried, observant, leaves room for silence, uses simple comparisons sparingly",
    open: ["Let me think a moment.", "The way I remember it,", "", "Yes."], warm: ["It's good to have time to talk.", "With you, I can take my time."],
    close: ["", "That's how it seems to me.", "", ""],
    repeat: ["I've thought about it. Same answer.", "Let's come back to that, then."],
    shrug: ["I've wondered that myself.", "I don't know. I'd rather leave it there than invent an answer."],
    notYet: ["That memory needs a little more distance.", "Perhaps when we know each other better."],
    named: ["{me}. It's been my name a long time.", "I'm {me}. And you?"], nameless: ["Someone passing through, like you.", "We can talk without names for now."],
    back: ["{name}. It's been a while, or it feels that way.", "There you are. How was the road?"], more: ["I'm listening.", "Take your time."],
    bye: ["Notice something on the way.", "May the road be quiet."], thanks: ["I'll remember that kindness.", "Thank you. More than I can say just now."],
  },
  restless: {
    note: "restless: quick, alert, always planning the next stop, clipped thoughts without being unfriendly",
    open: ["Quick version?", "Right, listen.", "", "Before I forget."], warm: ["You caught me at a good time.", "For you, I can stop a minute."],
    close: ["", "Keep that in mind.", "", "That's what I've got."],
    repeat: ["Right, once more.", "Same answer. Haven't been anywhere new yet."],
    shrug: ["Haven't heard. I'll keep an ear out.", "Wrong person. Try the next stop."],
    notYet: ["Can't get into that right now.", "Another time. When I can sit still for it."],
    named: ["{me}. Got it? Good.", "I'm {me}. Passing through."], nameless: ["Just passing through.", "Ask me next time we cross paths."],
    back: ["{name}! Where have you been?", "Back again? Tell me what's out there."], more: ["Go on. I'm listening.", "What else? Quick, before I lose the thread."],
    bye: ["See you down the road.", "Keep moving. Stay sharp."], thanks: ["You saved me a lot of trouble. Thanks.", "I owe you one. I'll remember."],
  },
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

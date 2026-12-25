import type { Entity, NpcPersona } from "./types";
import { voiceId, type VoiceId } from "./voices";

type Welcome = "friendly" | "known" | "cool";
type Lines = Record<Welcome, readonly string[]>;

/** Brief recognition, not a new conversation or an invented account of the player's trip. */
export const RETURN_LINES: Record<VoiceId, Lines> = {
  gruff: {
    friendly: ['{npc} nods. "{name}. Good."', '{npc} lifts a hand. "Back, {name}? Come on in."', '{npc} looks your way. "{name}. How are you?"', '{npc} gives a small smile. "Hello, {name}."'],
    known: ['{npc} gives you a nod. "Back, then."', '{npc} looks up. "Hello again."', '{npc} raises a hand briefly, then lowers it.'],
    cool: ['{npc} sees you and looks away.', '{npc} gives you a curt nod. "Yes?"', '{npc} says, "Keep it civil."'],
  },
  chatty: {
    friendly: ['{npc} waves. "{name}! Come over when you have a minute."', '{npc} smiles at you. "Oh, hello, {name}. How have you been?"', '{npc} looks up. "{name}, there you are. Got time for a chat?"', '{npc} lifts a hand. "Hello, {name}! I nearly missed you coming in."'],
    known: ['{npc} waves you over. "Hello again. Staying a while?"', '{npc} says, "Oh, I know you. Come on over."', '{npc} looks up. "Back for another look around?"'],
    cool: ['{npc} says, "Oh. Hello," and leaves it there.', '{npc} gives you a brief glance. "Did you need something?"', '{npc} acknowledges you without coming over.'],
  },
  wary: {
    friendly: ['{npc} relaxes a little. "Oh, {name}. Hello."', '{npc} looks up. "{name}. Everything all right?"', '{npc} gives you a small wave. "Good to see you, {name}."', '{npc} recognizes you and nods. "Hello, {name}."'],
    known: ['{npc} watches you for a moment, then gives a nod.', '{npc} says, "Oh. Hello again."', '{npc} recognizes you and lowers their shoulders a little.'],
    cool: ['{npc} watches you without inviting you closer.', '{npc} shifts a little farther away.', '{npc} says, "I see you," without moving toward you.'],
  },
  dry: {
    friendly: ['{npc} glances up. "{name}. Staying long enough to say hello?"', '{npc} gives you a faint smile. "Hello, {name}. I can spare a minute."', '{npc} nods. "{name}. How did you get on?"', '{npc} looks your way. "Ah, {name}. Come in."'],
    known: ['{npc} glances up. "Still know the way here, then."', '{npc} nods. "Hello again. What brings you back?"', '{npc} lifts a hand without getting up.'],
    cool: ['{npc} says, "You wanted something?"', '{npc} sees you and gives a thin nod.', '{npc} acknowledges you with a brief "Hello."'],
  },
  kind: {
    friendly: ['{npc} smiles. "Hello, {name}. How are you feeling?"', '{npc} waves you over. "{name}, come and sit a while if you like."', '{npc} looks pleased. "Good to see you, {name}."', '{npc} lifts a hand. "Hello, {name}. No need to rush over."'],
    known: ['{npc} smiles at you. "Hello again. How are things?"', '{npc} makes room as you approach.', '{npc} gives a small wave. "Come in."'],
    cool: ['{npc} nods politely but keeps their distance.', '{npc} says, "Hello. What do you need?"', '{npc} notices you and waits for you to speak first.'],
  },
  practical: {
    friendly: ['{npc} looks up. "{name}. Need anything before you move on?"', '{npc} nods. "Hello, {name}. Got a minute?"', '{npc} raises a hand. "{name}. Come through."', '{npc} pauses. "Good to see you, {name}. How did it go?"'],
    known: ['{npc} nods. "Back again. What do you need?"', '{npc} makes room for you to pass.', '{npc} looks up. "Hello. Looking for something?"'],
    cool: ['{npc} says, "If you need something, ask."', '{npc} gives you a short nod and carries on.', '{npc} looks your way. "What is it?"'],
  },
  formal: {
    friendly: ['{npc} inclines their head. "Welcome back, {name}."', '{npc} smiles. "Hello, {name}. It is good to see you."', '{npc} nods. "{name}. How have you been?"', '{npc} looks up. "Hello, {name}. Please, come in."'],
    known: ['{npc} nods in recognition. "Hello again."', '{npc} says, "Welcome back. Can I help?"', '{npc} acknowledges your return with a small nod.'],
    cool: ['{npc} gives you a restrained nod. "Hello."', '{npc} says, "What can I do for you?" without smiling.', '{npc} acknowledges you and waits.'],
  },
  hopeful: {
    friendly: ['{npc} smiles. "{name}! How did things go?"', '{npc} waves. "Good to see you, {name}."', '{npc} looks up. "Hello, {name}. Staying a while?"', '{npc} brightens. "{name}. Come and say hello when you can."'],
    known: ['{npc} smiles in recognition. "Oh, hello again."', '{npc} lifts a hand. "Back this way?"', '{npc} nods. "Nice to see a familiar face."'],
    cool: ['{npc} gives you a hesitant nod.', '{npc} says, "Hello again," and waits to see what you want.', '{npc} notices you, but the smile fades.'],
  },
  reflective: {
    friendly: ['{npc} looks up. "Hello, {name}. Have you got a little time?"', '{npc} smiles. "{name}. How have you been getting on?"', '{npc} nods. "Good to see you, {name}."', '{npc} gives a small wave. "Hello, {name}. Come over if you feel like talking."'],
    known: ['{npc} recognizes you after a moment. "Hello again."', '{npc} nods and leaves room for you to join them.', '{npc} looks up. "Back this way. How are you?"'],
    cool: ['{npc} recognizes you, then falls quiet.', '{npc} nods without starting a conversation.', '{npc} says, "Hello," and lets the silence stand.'],
  },
  restless: {
    friendly: ['{npc} spots you. "{name}! Stop a minute."', '{npc} waves. "Hello, {name}. Anything happening out there?"', '{npc} turns toward you. "{name}. Staying, or just passing through?"', '{npc} grins. "There you are, {name}. Got time to talk?"'],
    known: ['{npc} looks your way. "Back already? Or have I lost track?"', '{npc} lifts a hand. "Hello again. Any news?"', '{npc} pauses long enough to give you a nod.'],
    cool: ['{npc} sees you and keeps moving.', '{npc} says, "What do you want?"', '{npc} gives you a quick, unsmiling nod.'],
  },
};

/** Named residents keep the same voice when recognizing someone as when talking to them. */
export const NAMED_RETURN_LINES: Record<string, Lines> = {
  mara: {
    friendly: ['{npc} lifts a hand. "{name}. Watch the hose."', '{npc} looks up. "Hello, {name}. Let me finish this, then I can talk."', '{npc} nods. "{name}. Good to see you."'],
    known: ['{npc} glances over. "Back about the water, or something else?"', '{npc} nods. "Hello again. Come through."'],
    cool: ['{npc} says, "Keep clear of the pipes, please."', '{npc} glances up. "What do you need?"'],
  },
  old_tom: {
    friendly: ['{npc} nods. "{name}. Come through."', '{npc} looks up. "Hello, {name}. Anything on the road?"', '{npc} lifts a hand. "{name}. Staying a while?"'],
    known: ['{npc} recognizes you and steps clear of the way.', '{npc} nods. "Coming in, then?"'],
    cool: ['{npc} watches you come in. "No trouble."', '{npc} gives you a short nod, then keeps watching.'],
  },
  who_nell_mercer: {
    friendly: ['{npc} looks up from the page. "Hello, {name}. Find yourself a chair."', '{npc} smiles. "{name}. I can put this down for a bit."', '{npc} gives a small wave. "Good to see you, {name}."'],
    known: ['{npc} holds her place with a finger. "Hello again."', '{npc} nods toward the chairs. "Come in, if you like."'],
    cool: ['{npc} nods politely, keeping her place in the book.', '{npc} says, "Hello. Please leave the drying books open."'],
  },
  who_rosa_bellamy: {
    friendly: ['{npc} smiles without putting down the sewing. "{name}! Come and talk to me."', '{npc} looks up. "Hello, {name}. Give me a second to pull this thread through."', '{npc} waves you in. "{name}. Have you got time to sit?"'],
    known: ['{npc} glances up from a seam. "Oh, hello again. Mind the loose pins."', '{npc} says, "Back with something to mend? Or just visiting?"'],
    cool: ['{npc} keeps sewing. "If it needs mending, put it on the clear bit."', '{npc} gives you a brief nod and returns to the seam.'],
  },
  who_dev_okafor: {
    friendly: ['{npc} sets down a tool. "{name}. Hello."', '{npc} nods. "{name}. Clear bit of bench there, if you need it."', '{npc} looks up. "Hello, {name}. Need a hand?"'],
    known: ['{npc} looks over. "Hello again. Mind the parts."', '{npc} nods. "What have you brought?"'],
    cool: ['{npc} says, "Leave the trays where they are."', '{npc} looks up. "Something need fixing?"'],
  },
  who_kit_rowan: {
    friendly: ['{npc} waves a soil-covered hand. "{name}! Stay on the paving and come over."', '{npc} smiles. "Hello, {name}. I can take a break."', '{npc} looks up from the bed. "{name}. How are you getting on?"'],
    known: ['{npc} lifts a hand. "Hello again. Careful of the string."', '{npc} sits back on their heels. "Back for a look?"'],
    cool: ['{npc} glances up. "On the path, please."', '{npc} nods, then turns back to the seedlings.'],
  },
  who_iggy_bell: {
    friendly: ['{npc} closes his notebook. "Hello, {name}. I was ready for a break."', '{npc} smiles. "{name}. Sit down, if you have time."', '{npc} lifts a hand. "Good to see you, {name}."'],
    known: ['{npc} marks his page. "Hello again. Looking for a book?"', '{npc} looks up and recognizes you. "Come in."'],
    cool: ['{npc} gives you a brief nod over his notebook.', '{npc} says, "Hello," without closing the book.'],
  },
  who_wilhelmina_oakes: {
    friendly: ['{npc} nods. "Hello, {name}. Come clear of the aisle."', '{npc} smiles. "{name}. Visiting, or staying with us?"', '{npc} lifts a hand. "Welcome back, {name}."'],
    known: ['{npc} recognizes you. "Hello again. Mind the luggage."', '{npc} nods. "Back at the station. Can I help?"'],
    cool: ['{npc} says, "Please keep the platform clear."', '{npc} gives you a formal nod. "What do you need?"'],
  },
  who_teo_vance: {
    friendly: ['{npc} waves. "{name}! Hello. Just let me set these down."', '{npc} smiles. "Hello, {name}. Got a minute before I go?"', '{npc} looks up. "{name}. I saw you come in, then lost you behind that pile."'],
    known: ['{npc} looks up from the envelopes. "Oh, hello again."', '{npc} shifts a bundle aside. "Come through. Sorry about the piles."'],
    cool: ['{npc} says, "Careful of the letters," and makes no room for a chat.', '{npc} notices you and keeps sorting.'],
  },
  who_cormac_dunn: {
    friendly: ['{npc} nods. "{name}. How was the crossing?"', '{npc} lifts a hand. "Hello, {name}. Mind the hinge."', '{npc} looks up. "{name}. Come in."'],
    known: ['{npc} recognizes you and nods. "Back over the bridge?"', '{npc} looks up. "Hello again."'],
    cool: ['{npc} gives you a short nod. "Keep clear of the controls."', '{npc} sees you and turns back to the rail.'],
  },
};

export const HOSTILE_RETURN_LINES = [
  "{npc} goes quiet when you come in.", "{npc} watches you without saying anything.",
  "{npc} turns toward you, expression hardening.", '"What do you want?" {npc} keeps watching you.',
  "{npc} notices you and takes a step back.", "{npc} keeps an eye on you from across the room.",
] as const;
export const THEFT_RETURN_LINES = [
  "{npc} draws their belongings closer when they see you.", "{npc} watches your hands as you approach.",
  "{npc} checks a pocket, then looks straight at you.", "{npc} moves between you and their things.",
  '"Keep your hands to yourself." {npc} watches you closely.', "{npc} gathers up their things without taking their eyes off you.",
] as const;

/** Work-specific lines only belong where that work is actually done. */
export const RETURN_PLACES: Record<string, string> = {
  mara: "pump_yard", old_tom: "camp_square", who_nell_mercer: "school_reading", who_rosa_bellamy: "school_mending",
  who_dev_okafor: "school_repair", who_kit_rowan: "school_courtyard", who_iggy_bell: "pdx_powells",
  who_wilhelmina_oakes: "pdx_union_station", who_teo_vance: "pdx_courthouse", who_cormac_dunn: "pdx_burnside_bridge",
};
const SPEECH_VOICES: Record<NonNullable<NpcPersona["speech"]>, readonly VoiceId[]> = {
  terse: ["practical", "gruff", "dry", "restless"], conversational: ["chatty", "kind", "hopeful"], measured: ["wary", "formal", "reflective"],
};

export function recognitionLines(npc: Entity, mood: Welcome): readonly string[] {
  const template = npc.template ?? "";
  const named = npc.loc.area === RETURN_PLACES[template] ? NAMED_RETURN_LINES[template] : undefined;
  const voice = voiceId(npc), speech = npc.npc?.persona?.speech;
  const fitting = speech && !SPEECH_VOICES[speech].includes(voice) ? SPEECH_VOICES[speech][0]! : voice;
  return (named ?? RETURN_LINES[fitting])[mood];
}

export function renderRecognition(line: string, npc: Entity, player: Entity): string {
  // Callback replacements keep '$&' and similar characters in names literal.
  return line.replace(/\{npc\}|\{name\}/g, token => token === "{npc}" ? npc.name.replace(/^./, c => c.toUpperCase()) : player.name);
}

import type { Entity, NpcPersona, PersonalThread } from "./types";
import type { PersonalFollowup } from "./personal-followups";
import { CHARACTERS } from "./characters";
import { SPECIALIST_PERSONAL_TOPICS } from "./specialist-conversations";
import { MORE_TOPICS, MORE_VOICES } from "./personal-more";

export type PersonalKind = "likes" | "dislikes" | "values" | "history";
export interface PersonalTopic {
  id: string; kind: PersonalKind; subject: string; question: string; opening: string; detail: string;
  support: string; supported: string; challenge: string; challenged: string;
  /** Character-specific continuation, kept beside the story it belongs to. */
  followups?: readonly PersonalFollowup[];
  acknowledge?: string;
  /** In-character bridge when returning to an unfinished discussion. */
  resume?: string;
  /** Opens only after this listener answers the referenced path; each answer has its own callback. */
  continues?: { topic: string; path: string; openings: Record<string, string> };
  /** A real destination disclosed by this conversation; enables map discovery and directions. */
  place?: string;
  /** Small connective replies can carry the author's voice as well as the main story. */
  voice?: Partial<Record<"dismiss" | "accept" | "press" | "apologize" | "leave" | "more" | "done", string>>;
  /** An explicit follow-up response opens an ordinary, priced service menu. */
  practical?: { path: string; response: string; service: import("./npc-services").Service; offer: string; callback: string; after?: string };
}
/** Registered with the world's named people; never assigned to unrelated NPCs. */
export const AUTHORED_PERSONAL_TOPICS: Record<string, readonly PersonalTopic[]> = {};
const topic = (id: string, kind: PersonalKind, subject: string, question: string, opening: string, detail: string,
  support: string, supported: string, challenge: string, challenged: string): PersonalTopic =>
  ({ id, kind, subject, question, opening, detail, support, supported, challenge, challenged });

export const PERSONAL_TOPICS: readonly PersonalTopic[] = [
  topic("coffee", "likes", "morning coffee", "Do you have a morning routine?",
    "If I have coffee, I make a cup before I start anything. I like those few minutes to myself.",
    "I used to drink it while rushing out the door. These days I sit down, even if the cup is chipped and the coffee isn't very good.",
    "That sounds nice. Do you get much time to yourself?", "It helps. I don't need the whole day to be quiet, just the beginning.",
    "I'd rather get moving straight away.", "Fair enough. I like a few minutes to wake up first."),
  topic("gardening", "likes", "growing plants", "What do you like doing when you have some time?",
    "Growing things, when I can. Even a pot on a windowsill gives me something to look forward to.",
    "Mostly I've learned to stop fussing with them. I dug up a seed once to see whether it was growing. It was, until I did that.",
    "What have you learned from growing things?", "Mostly to leave them alone when they don't need me.",
    "I'd rather spend the time finding food.", "I do that too. These won't be ready for a while."),
  topic("reading", "likes", "secondhand books", "Is there anything you like to read?",
    "I read whatever turns up. Sometimes the notes in the margins are as interesting as the book.",
    "I once found a shopping list tucked into a novel. Bread, oranges, soap. I left it there. Don't know why. I just liked finding it.",
    "Ever find anything good tucked in a book?", "Yes. You wonder where they stopped, and whether they ever finished it.",
    "I usually skip straight to the story.", "So do I, usually. I just get distracted by what people leave behind."),
  topic("repairing", "likes", "mending useful things", "What sort of work do you enjoy?",
    "Small repairs. A loose handle or a sticking latch. Something I can actually finish.",
    "I like knowing when I'm done. Tighten the handle, try it, put the tools away. Some jobs seem to go on forever.",
    "What do you like about it?", "I can finish a small job before I get tired of looking at it.",
    "I'd rather replace something that's worn out.", "Sometimes I should too. I've spent a whole afternoon saving a fairly awful chair."),
  topic("cooking", "likes", "sharing meals", "What makes a good evening for you?",
    "A meal with someone who isn't in a hurry. It can be plain food. I like having company while I eat.",
    "I'll let someone else stir, but I keep an eye on the salt. Last time I didn't, we had to add enough water to feed six more people.",
    "Do you let anyone else near the pot?", "Of course. Just ask before you put anything in.",
    "I prefer eating on my own.", "That's all right. I wouldn't want company to feel like another obligation."),
  topic("walking", "likes", "familiar walks", "Where do you go to clear your head?",
    "I take a short walk somewhere I know. I notice more when I'm not trying to find my way.",
    "There's usually something different: a repaired fence, a new shoot, someone hanging out washing. I stop for a chat if someone's out.",
    "Anything different lately?", "Someone's patched a fence I pass. I keep meaning to ask who did it.",
    "I'd rather see somewhere new.", "I used to feel that way more often. Perhaps I will again."),
  topic("music", "likes", "quiet live music", "Is there something you miss hearing?",
    "Someone playing an instrument nearby. Nothing loud. I used to hear a neighbor practicing through the wall.",
    "They kept getting stuck in the same place. I'd catch myself waiting for it through the wall. When they finally got past it, I nearly cheered.",
    "Did you ever get tired of hearing them?", "Sometimes, especially when I was trying to sleep. I was still pleased when they got it right.",
    "I'd find the repetition irritating.", "Sometimes it was. I probably appreciate it more now than I did then."),
  topic("maps", "likes", "old maps", "Do you collect anything?",
    "Old maps, when I find them. I like seeing the names people gave places.",
    "Yes, in pencil. I write the date beside anything I change. Otherwise I can't remember whether I checked a road last week or last year.",
    "Do you mark the changes yourself?", "I've been wrong often enough to prefer a pencil.",
    "I'd rather ask someone who lives there.", "So would I, given the chance. A map can't tell you who mended the bridge yesterday."),

  topic("waste", "dislikes", "wasted supplies", "What gets on your nerves?",
    "Seeing useful things thrown away without anyone checking them first.",
    "I do keep too much. There's a box of broken handles I've moved three times. I keep saying I'll sort it out.",
    "Do you end up keeping too much?", "Yes. You should see the box under my bed.",
    "Keeping everything can become a burden.", "It does. I notice it most when I have to carry the lot somewhere."),
  topic("noise", "dislikes", "unnecessary noise", "What makes it hard for you to relax?",
    "When three people answer at once. I can't follow any of them.",
    "I usually give up and wait. Then someone asks why I'm being so quiet.",
    "Can't hear myself think sometimes either.", "Exactly. I lose track of what I was trying to say.",
    "Some people are just lively when they talk.", "I know. I'm not always quiet myself. I just wish we'd take turns."),
  topic("borrowing", "dislikes", "borrowing without asking", "What would you rather people asked you first?",
    "Before borrowing my things. Even if they mean to put them back.",
    "I once spent half a morning looking for a tool someone had taken to help me with a repair. Their intentions were good. I still needed to know where it was.",
    "I'd ask before taking something of yours.", "I'd appreciate that. Usually the answer is yes.",
    "What if something needs doing urgently?", "Use it, then tell me where it went. I don't want to spend the morning looking for it."),
  topic("pressure", "dislikes", "being pushed to confide", "Is there anything you'd rather not talk about?",
    "I don't mind questions. I mind being pressed after I've said I'd rather leave something alone.",
    "I will. Some days I can talk about things; other days I'd rather get on with what I'm doing.",
    "You can tell me when you'd rather stop.", "Thanks. I'll say if I've had enough.",
    "It's hard to know someone without asking.", "You can ask. Just don't keep at it if I say no."),

  topic("cooperation", "values", "sharing responsibility", "What makes you trust someone with a job?",
    "They don't leave all the unpleasant parts to someone else. I notice who stays to clean up.",
    "We ask who's done it before and who has time. If nobody wants a job, we take turns. Washing the pots is nearly always a turn-taking job.",
    "How do you split the work up?", "We ask first. Saves arguing about it halfway through.",
    "Sometimes one person needs to make the decision.", "Sometimes. I still want them to listen before they make it."),
  topic("independence", "values", "having a choice", "What matters most when someone offers you help?",
    "That they ask first. Sometimes I've already got a way of doing it.",
    "Thanks. Usually it's something small. Hold this end, fetch that tool. I don't need someone to redo the whole job.",
    "I'd rather ask what would help you.", "That's a good place to start.",
    "We all need to depend on other people sometimes.", "Of course. I ask for help plenty. I just like being asked too."),
  topic("honesty", "values", "plain dealing", "What do you appreciate in other people?",
    "Telling me if they can't make it. I'd rather know than stand around waiting.",
    "Thanks. Even a quick word helps. Once I know you're not coming, I can find someone else or do it tomorrow.",
    "I'd tell you if I couldn't keep an agreement.", "I would rather know. We might be able to work something else out.",
    "Sometimes people need a little reassurance first.", "Sure. Just don't tell me you'll be there if you already know you won't."),
  topic("caution", "values", "taking time to check", "How do you decide whether a risk is worth it?",
    "I check whether we can get back out. Then I ask who's been through there recently.",
    "The way back, mostly. A door can shut behind you. A bank that's easy to slide down might be a lot harder to climb.",
    "What do you check first?", "A way out. I'd rather find it before I need it.",
    "Waiting too long can cost you a chance.", "True. I've missed things by waiting. I've also been glad I waited."),

  topic("first_repair", "history", "a repaired stool", "Have you ever had a repair go better than expected?",
    "I once helped someone mend a stool. They insisted I sit on it first, to prove I trusted the repair.",
    "We both laughed when it held. I don't remember much else about that week, but I remember that. We sat there a while afterward, talking.",
    "Sounds like it was worth fixing.", "It was. We sat around talking long after the glue had dried.",
    "Funny what stays in your memory.", "Yes. I'd have expected to remember something more important."),
  topic("shared_supper", "history", "an unexpected supper", "Has anyone ever surprised you by being kind?",
    "Someone once invited me to supper when all I had asked for was directions. They made room without making a fuss.",
    "I stayed until it was dark. They put me to work cutting vegetables, so I stopped worrying about having turned up with nothing.",
    "Did you stay for the evening?", "Yes. I felt like company, rather than a problem they had to solve.",
    "I'd have felt awkward turning up empty-handed.", "I did. I nearly made an excuse and left. Glad I didn't."),
  topic("kept_note", "history", "a note worth keeping", "Is there a small thing you've kept for a long time?",
    "A note thanking me for a fairly ordinary favor. I almost threw it away when I first read it.",
    "Yes, tucked inside a book. I've moved it from one bag to another so often the folds are starting to tear.",
    "Do you still have it?", "Yes. It's in a book so it won't get crumpled.",
    "You don't need a note to prove that.", "No, but I sometimes need the reminder."),
  topic("wrong_turn", "history", "a wrong turn", "Ever get yourself properly lost?",
    "I once kept walking after I realized I was probably on the wrong road. I didn't want to admit I'd misread the directions.",
    "It took hours to get back. The person waiting for me wasn't angry about the mistake. They were worried because I hadn't left word. I felt awful. They'd been out looking for me.",
    "They must have been worried sick.", "They were. They'd gone looking for me. I felt worse about that than getting lost.",
    "It's difficult to turn back once you've gone that far.", "That's what I told myself. Every extra mile made it harder."),
  ...MORE_TOPICS,
];

function hash(text: string): number {
  let n = 2166136261;
  for (const c of text) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return n >>> 0;
}

/** Backfill old saves without rewriting their backstory or an existing authored profile. */
export function ensurePersona(npc: Entity): NpcPersona | undefined {
  if (!npc.npc || !["survivor", "trader", "guard", "raider"].includes(npc.npc.role ?? "")) return undefined;
  if (npc.npc.persona) return npc.npc.persona;
  const select = (kind: PersonalKind, count: number) => PERSONAL_TOPICS.filter(t => t.kind === kind && t.id !== "walking")
    .sort((a, b) => hash(`${npc.id}:${a.id}`) - hash(`${npc.id}:${b.id}`)).slice(0, count).map(t => t.id);
  return npc.npc.persona = { version: 1, likes: select("likes", 2), dislikes: select("dislikes", 1), values: select("values", 1), history: select("history", 1) };
}

export function personaTopics(npc: Entity, listener?: Entity): PersonalTopic[] {
  const persona = npc.npc?.persona;
  const named = Object.values(CHARACTERS).some(c => c.appliesTo.templates?.includes(npc.template ?? ""));
  const threads = listener ? npc.npc?.mind?.relationships?.[listener.id]?.personalTalk?.threads ?? {} : {};
  const specialist = SPECIALIST_PERSONAL_TOPICS[npc.template ?? ""] ?? [];
  return persona ? [...AUTHORED_PERSONAL_TOPICS[npc.template ?? ""] ?? [], ...specialist,
    // A named person's written life takes precedence over interchangeable anecdotes.
    // Existing conversations remain resumable for the listener who started them.
    ...PERSONAL_TOPICS.filter(t => persona[t.kind].includes(t.id) && ((!named && !specialist.length && t.id !== "walking") || threads[t.id]))] : [];
}

export function personalTopicOpen(topic: PersonalTopic, threads: Record<string, PersonalThread>): boolean {
  const c = topic.continues;
  if (!c) return true;
  const answer = threads[c.topic]?.responses?.[c.path];
  return answer !== undefined && Object.hasOwn(c.openings, answer);
}

export function personalOpening(topic: PersonalTopic, threads: Record<string, PersonalThread>): string {
  const c = topic.continues, answer = c && threads[c.topic]?.responses?.[c.path];
  return c && answer !== undefined && Object.hasOwn(c.openings, answer) ? c.openings[answer]! : topic.opening;
}

export function describePersona(npc: Entity, listener?: Entity): Record<string, unknown> | undefined {
  if (!npc.npc?.persona) return undefined;
  const threads = listener ? npc.npc.mind?.relationships?.[listener.id]?.personalTalk?.threads ?? {} : {};
  return Object.fromEntries((["likes", "dislikes", "values", "history"] as const).map(kind => [kind,
    personaTopics(npc, listener).filter(t => t.kind === kind && personalTopicOpen(t, threads))
      .map(t => ({ subject: t.subject, fact: personalOpening(t, threads), detail: t.detail,
        ...(t.followups ? { followups: t.followups.map(path => ({ question: path.ask, fact: path.reply.measured,
          detail: path.next.reply.measured })) } : {}) }))]));
}

/** Written alternatives, not accent substitutions or a catchphrase pasted onto every answer. */
export const PERSONAL_VOICES: Record<string, { terse: string; conversational: string; briefDetail: string }> = {
  ...MORE_VOICES,
  coffee: { terse: "Coffee first, if I've got any. Everything else can wait five minutes.", conversational: "Coffee, if there's any left. I sit down with it now. I used to drink it halfway out the door and wonder why I was always spilling it.", briefDetail: "I used to rush it. Now I sit down. Better way to start." },
  gardening: { terse: "I grow a few things. Like seeing something come up.", conversational: "Growing things. Even one pot will do. I check it far too often, as though the plant might do something while I'm not looking.", briefDetail: "First new leaf. That's the bit I like. You can't hurry it." },
  reading: { terse: "Whatever books I can find. I read the notes in the margins too.", conversational: "Oh, whatever turns up. And the notes people leave in books. Sometimes I get more interested in the previous reader than the story.", briefDetail: "Found a shopping list in a novel once. Bread, oranges, soap. Left it where it was." },
  repairing: { terse: "Small repairs. Loose handles. Sticking doors. Things I can finish.", conversational: "Small repairs, mostly. Give me a loose handle and I'm happy for an hour. Well, unless I lose the screw. Then you'll hear about it.", briefDetail: "I can tell when it's done. Handle stays on, door opens. Put the tools away." },
  cooking: { terse: "A meal. Someone to eat it with. No rush.", conversational: "A meal with company, if nobody's rushing off. I like asking what people would put in the pot. You get some very strong opinions about beans.", briefDetail: "They can stir. I watch the salt. Had to water down a whole pot once." },
  walking: { terse: "Short walk. Somewhere I know. Clears my head.", conversational: "I walk a route I know. Nothing ambitious. There's always something I've missed, or someone has finally fixed that fence I keep looking at.", briefDetail: "I notice who's mended a fence, or put washing out. Things I missed yesterday." },
  music: { terse: "Someone practicing an instrument. Quietly. I miss that.", conversational: "I miss hearing someone practice through the wall. Used to have a neighbor who'd stop at the same place every time. I kept waiting for them to get past it.", briefDetail: "They'd try again the next day. I liked knowing they would." },
  maps: { terse: "Maps. Old ones, mostly. I pencil in what's changed.", conversational: "Maps. I can't seem to leave one behind. Half the roads might be wrong, but then I get to make corrections. In pencil. I've learned that much.", briefDetail: "Blocked roads can open again. I don't make my corrections in ink." },
  waste: { terse: "Throwing useful stuff away. Check it first, at least.", conversational: "People throwing things away without a look. I don't mean keep every bent nail. I've got enough of those. Just check before it goes on the fire.", briefDetail: "Sometimes it really is rubbish. I just want us to check." },
  noise: { terse: "Shouting over people. Let them finish.", conversational: "When everyone starts talking over everyone else. I lose track, and then the quiet person gives up trying. They're often the one I wanted to hear.", briefDetail: "I don't need silence. I need to hear the person who's talking." },
  borrowing: { terse: "Ask before borrowing my things. That's all.", conversational: "Borrowing things without asking. Someone once borrowed a tool to do me a favor, and I spent the morning looking for it. We did eventually see the funny side.", briefDetail: "Usually I'll say yes. I just need to know where things are." },
  pressure: { terse: "If I say I'd rather not talk about something, leave it there.", conversational: "Being pushed to tell a story I'm not ready to tell. I don't mind the question. It's the third or fourth time I'm asked that gets to me.", briefDetail: "Might not have the words. Might not want to tell it. Let me choose." },
  cooperation: { terse: "Who stays to clean up. That tells you plenty.", conversational: "I notice who stays for the dull bits. Everyone wants to be there when the job's finished. Not everyone wants to put the tools away.", briefDetail: "Different people can do different amounts. Agree on it first." },
  independence: { terse: "Ask what I need. Don't decide for me.", conversational: "That I can say no. I like a hand as much as anyone, but sometimes people start rearranging your whole life when all you needed was help lifting a box.", briefDetail: "I can need help and still want a say. Those aren't opposites." },
  honesty: { terse: "Tell me early if you can't do something. I can make another plan.", conversational: "Tell me where I stand. If you can't do a job, say so. I'd much rather change the plan than spend all day wondering whether you're coming.", briefDetail: "Disappointed is one thing. Waiting and guessing is worse." },
  caution: { terse: "I work out what happens if I'm wrong. And who gets hurt.", conversational: "I try to imagine getting it wrong. Not to talk myself out of everything. Just to check whether I've left myself, or anyone else, a way back.", briefDetail: "Check the way back. Tell people what you don't know." },
  first_repair: { terse: "Mended a stool with someone once. They made me sit on it first.", conversational: "There was a stool we fixed. The owner insisted I try it first. Said that would settle whether I trusted my own work. Luckily for my pride, it held.", briefDetail: "We had a laugh. Can't recall much else from that week. I remember that." },
  shared_supper: { terse: "Asked for directions once. Got invited to supper instead.", conversational: "I stopped to ask directions, and somehow ended up chopping vegetables for supper. They just made a space for me. No great speech about it.", briefDetail: "I had nothing to bring. They gave me vegetables to chop. Made me feel useful." },
  kept_note: { terse: "Kept a thank-you note. Small favor. Meant something to them.", conversational: "A thank-you note. I nearly threw it out at the time. Now I keep it in a book. Funny how a few ordinary words can matter more later.", briefDetail: "Bad day, I read it. Reminds me I've helped somebody." },
  wrong_turn: { terse: "Took the wrong road. Kept going because I didn't want to admit it.", conversational: "I once went miles down the wrong road, knowing perfectly well I'd probably gone wrong. Every mile I thought, well, I'm this far along now. Ridiculous.", briefDetail: "Someone was waiting. They weren't angry. They'd been worried. I felt worse about that." },
};

import type { Entity, NpcPersona } from "./types";

export type PersonalKind = "likes" | "dislikes" | "values" | "history";
export interface PersonalTopic {
  id: string; kind: PersonalKind; subject: string; question: string; opening: string; detail: string;
  support: string; supported: string; challenge: string; challenged: string;
}
const topic = (id: string, kind: PersonalKind, subject: string, question: string, opening: string, detail: string,
  support: string, supported: string, challenge: string, challenged: string): PersonalTopic =>
  ({ id, kind, subject, question, opening, detail, support, supported, challenge, challenged });

export const PERSONAL_TOPICS: readonly PersonalTopic[] = [
  topic("coffee", "likes", "morning coffee", "Do you have a morning routine?",
    "If I have coffee, I make a cup before I start anything. I like those few minutes to myself.",
    "I used to drink it while rushing out the door. These days I sit down, even if the cup is chipped and the coffee isn't very good.",
    "A quiet start sounds worthwhile.", "It helps. I don't need the whole day to be quiet, just the beginning.",
    "I'd rather get moving straight away.", "I can understand that. Sitting still can feel like putting things off."),
  topic("gardening", "likes", "growing plants", "What do you like doing when you have some time?",
    "Growing things, when I can. Even a pot on a windowsill gives me something to look forward to.",
    "I like noticing the first new leaf. Nothing seems to happen for days, and then there it is. I've learned not to keep digging up the seeds to check them.",
    "What have you learned from growing things?", "Mostly to leave them alone when they don't need me.",
    "I'd rather spend the time finding food.", "Sometimes that's the sensible choice. A planter won't feed you today."),
  topic("reading", "likes", "secondhand books", "Is there anything you like to read?",
    "I read whatever turns up. Sometimes the notes in the margins are as interesting as the book.",
    "I once found a shopping list tucked into a novel. Bread, oranges, soap. I left it there. It seemed wrong to throw away that small piece of somebody's day.",
    "I like finding traces of previous readers too.", "Yes. You wonder where they stopped, and whether they ever finished it.",
    "I usually skip straight to the story.", "Fair enough. The writer did go to the trouble of putting one there."),
  topic("repairing", "likes", "mending useful things", "What sort of work do you enjoy?",
    "Small repairs. A loose handle or a sticking latch. Something I can actually finish.",
    "I keep a few things aside for difficult days. Getting one of them working won't solve everything, but it gives me a place to start.",
    "Finishing something small can help.", "Exactly. It doesn't have to be impressive to be worth doing.",
    "I'd rather replace something that's worn out.", "Sometimes I should too. I've spent a whole afternoon saving a fairly awful chair."),
  topic("cooking", "likes", "sharing meals", "What makes a good evening for you?",
    "A meal with someone who isn't in a hurry. It can be plain food. I like having company while I eat.",
    "I ask people how they would season the pot. Everyone has a different answer, and sometimes we end up trying something I'd never have thought of.",
    "I like learning how other people cook.", "Then you'd be welcome to make a suggestion. I can't promise I'll agree with it.",
    "I prefer eating on my own.", "That's all right. I wouldn't want company to feel like another obligation."),
  topic("walking", "likes", "familiar walks", "Where do you go to clear your head?",
    "I take a short walk somewhere I know. I notice more when I'm not trying to find my way.",
    "There's usually something different: a repaired fence, a new shoot, someone hanging out washing. I like being reminded that people are still getting on with things.",
    "Familiar places can still surprise you.", "They can, if you give them a little attention.",
    "I'd rather see somewhere new.", "I used to feel that way more often. Perhaps I will again."),
  topic("music", "likes", "quiet live music", "Is there something you miss hearing?",
    "Someone playing an instrument nearby. Nothing loud. I used to hear a neighbor practicing through the wall.",
    "They would stop, try the same passage again, and stop in exactly the same place. I found it reassuring. Somebody had plans for tomorrow.",
    "I like hearing people practice too.", "There's something kind about letting someone be a beginner.",
    "I'd find the repetition irritating.", "Sometimes it was. I probably appreciate it more now than I did then."),
  topic("maps", "likes", "old maps", "Do you collect anything?",
    "Old maps, when I find them. I like seeing the names people gave places.",
    "I mark corrections in pencil. A road can be blocked this month and clear the next. I try not to mistake my last visit for the final word.",
    "Keeping room for corrections makes sense.", "I've been wrong often enough to prefer a pencil.",
    "I'd rather ask someone who lives there.", "So would I, given the chance. A map can't tell you who mended the bridge yesterday."),

  topic("waste", "dislikes", "wasted supplies", "What gets on your nerves?",
    "Seeing useful things thrown away without anyone checking them first.",
    "I don't expect everyone to save every bent nail. I just wish we'd ask whether something still has a use before we burn it or leave it in the rain.",
    "It helps to check before throwing things out.", "That's all I'm asking. Sometimes the answer really is to let it go.",
    "Keeping everything can become a burden.", "You're right. My pack has proved that point more than once."),
  topic("noise", "dislikes", "unnecessary noise", "What makes it hard for you to relax?",
    "People shouting over one another. I find it hard to think when every voice is competing.",
    "I'm not asking for silence. I just like being able to finish a sentence, or hear someone who speaks softly.",
    "People shouldn't have to shout to be heard.", "Thank you. A little space in a conversation makes a difference.",
    "Some people are just lively when they talk.", "I know. I try to tell enthusiasm from someone refusing to listen."),
  topic("borrowing", "dislikes", "borrowing without asking", "What would you rather people asked you first?",
    "Before borrowing my things. Even if they mean to put them back.",
    "I once spent half a morning looking for a tool someone had taken to help me with a repair. Their intentions were good. I still needed to know where it was.",
    "I'd ask before taking something of yours.", "I'd appreciate that. Usually the answer is yes.",
    "What if something needs doing urgently?", "Then do what you have to, and tell me as soon as you can. I'm not trying to make emergencies harder."),
  topic("pressure", "dislikes", "being pushed to confide", "Is there anything you'd rather not talk about?",
    "I don't mind questions. I mind being pressed after I've said I'd rather leave something alone.",
    "Sometimes I need to find the words first. Sometimes I don't want to tell the story at all. Neither one means I don't trust the person asking.",
    "You can tell me when you'd rather stop.", "Thank you. That makes it easier to stay and talk.",
    "It's hard to know someone without asking.", "Ask, by all means. Just let me decide how much to answer."),

  topic("cooperation", "values", "sharing responsibility", "What makes you trust someone with a job?",
    "They don't leave all the unpleasant parts to someone else. I notice who stays to clean up.",
    "People have different strengths. I don't expect equal loads, but I do want everyone to have a say in how we divide the work.",
    "The work ought to be agreed on together.", "Yes. Otherwise a favor can turn into a duty nobody agreed to.",
    "Sometimes one person needs to make the decision.", "Sometimes. I still want them to listen before they make it."),
  topic("independence", "values", "having a choice", "What matters most when someone offers you help?",
    "That I can say no. Help stops feeling helpful when it comes with decisions made for me.",
    "I can accept a hand without wanting someone to take over. Asking what I need usually works better than telling me.",
    "I'd rather ask what would help you.", "That's a good place to start.",
    "We all need to depend on other people sometimes.", "I agree. Depending on someone shouldn't mean giving up every choice."),
  topic("honesty", "values", "plain dealing", "What do you appreciate in other people?",
    "Being told the truth early, even if it's inconvenient. I can make another plan if I know where I stand.",
    "I'd rather hear that someone can't do a job than wait all day for them. Disappointment is easier to deal with than guessing.",
    "I'd tell you if I couldn't keep an agreement.", "I would rather know. We might be able to work something else out.",
    "Sometimes people need a little reassurance first.", "They do. I just don't want reassurance to become a promise nobody can keep."),
  topic("caution", "values", "taking time to check", "How do you decide whether a risk is worth it?",
    "I try to work out what happens if I'm wrong. Especially when somebody else would have to pay for it.",
    "That doesn't mean never taking a chance. It means checking the way back, and telling the people with me what I'm unsure about.",
    "It's fair to let people know what they're risking.", "Then they can make their own choice about coming along.",
    "Waiting too long can cost you a chance.", "It can. That's the part I still find difficult to judge."),

  topic("first_repair", "history", "a repaired stool", "Have you ever had a repair go better than expected?",
    "I once helped someone mend a stool. They insisted I sit on it first, to prove I trusted the repair.",
    "We both laughed when it held. I don't remember much else about that week, but I remember that. It was good to solve a small problem with someone.",
    "I'm glad you had that moment together.", "So am I. I didn't realize how much I needed the laugh.",
    "Funny what stays in your memory.", "Yes. I'd have expected to remember something more important."),
  topic("shared_supper", "history", "an unexpected supper", "Can you remember a kindness that stayed with you?",
    "Someone once invited me to supper when all I had asked for was directions. They made room without making a fuss.",
    "I was embarrassed about having nothing to contribute. They handed me a knife and some vegetables to cut. That helped more than another reassurance would have.",
    "They gave you a place at the table.", "Yes. I felt like company, rather than a problem they had to solve.",
    "Accepting help can be harder than offering it.", "It was for me that evening. I'm still learning."),
  topic("kept_note", "history", "a note worth keeping", "Is there a small thing you've kept for a long time?",
    "A note thanking me for a fairly ordinary favor. I almost threw it away when I first read it.",
    "I keep it folded inside a book now. On a bad day, it's useful to remember that I have made someone's life a little easier.",
    "An ordinary favor can mean a lot.", "That's what the note reminds me of.",
    "You don't need a note to prove that.", "No, but I sometimes need the reminder."),
  topic("wrong_turn", "history", "a wrong turn", "Was there a mistake that taught you something useful?",
    "I once kept walking after I realized I was probably on the wrong road. I didn't want to admit I'd misread the directions.",
    "It took hours to get back. The person waiting for me wasn't angry about the mistake. They were worried because I hadn't left word. I try to remember that distinction.",
    "Letting someone know matters more than looking certain.", "It does. I wish I'd understood that a little sooner.",
    "It's difficult to turn back once you've gone that far.", "That's what I told myself. Every extra mile made it harder."),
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
  const select = (kind: PersonalKind, count: number) => PERSONAL_TOPICS.filter(t => t.kind === kind)
    .sort((a, b) => hash(`${npc.id}:${a.id}`) - hash(`${npc.id}:${b.id}`)).slice(0, count).map(t => t.id);
  return npc.npc.persona = { version: 1, likes: select("likes", 2), dislikes: select("dislikes", 1), values: select("values", 1), history: select("history", 1) };
}

export function personaTopics(npc: Entity): PersonalTopic[] {
  const persona = npc.npc?.persona;
  return persona ? PERSONAL_TOPICS.filter(t => persona[t.kind].includes(t.id)) : [];
}

export function describePersona(npc: Entity): Record<string, unknown> | undefined {
  if (!npc.npc?.persona) return undefined;
  return Object.fromEntries((["likes", "dislikes", "values", "history"] as const).map(kind => [kind,
    personaTopics(npc).filter(t => t.kind === kind).map(t => ({ subject: t.subject, fact: t.opening, detail: t.detail }))]));
}

/** Written alternatives, not accent substitutions or a catchphrase pasted onto every answer. */
export const PERSONAL_VOICES: Record<string, { terse: string; conversational: string; briefDetail: string }> = {
  coffee: { terse: "Coffee first, if I've got any. Everything else can wait five minutes.", conversational: "Coffee, if there's any left. I sit down with it now. I used to drink it halfway out the door and wonder why I was always spilling it.", briefDetail: "I used to rush it. Now I sit down. Better way to start." },
  gardening: { terse: "I grow a few things. Like seeing something come up.", conversational: "Growing things. Even one pot will do. I check it far too often, as though the plant might do something while I'm not looking.", briefDetail: "First new leaf. That's the bit I like. You can't hurry it." },
  reading: { terse: "Whatever books I can find. I read the notes in the margins too.", conversational: "Oh, whatever turns up. And the notes people leave in books. Sometimes I get more interested in the previous reader than the story.", briefDetail: "Found a shopping list in a novel once. Bread, oranges, soap. Left it where it was." },
  repairing: { terse: "Small repairs. Loose handles. Sticking doors. Things I can finish.", conversational: "Small repairs, mostly. Give me a loose handle and I'm happy for an hour. Well, unless I lose the screw. Then you'll hear about it.", briefDetail: "I keep a few jobs aside. Bad day, fix one thing. It helps." },
  cooking: { terse: "A meal. Someone to eat it with. No rush.", conversational: "A meal with company, if nobody's rushing off. I like asking what people would put in the pot. You get some very strong opinions about beans.", briefDetail: "Everyone seasons food differently. Sometimes I try their way." },
  walking: { terse: "Short walk. Somewhere I know. Clears my head.", conversational: "I walk a route I know. Nothing ambitious. There's always something I've missed, or someone has finally fixed that fence I keep looking at.", briefDetail: "New shoots. Repairs. Washing on a line. Little things change." },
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

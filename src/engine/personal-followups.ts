import type { NpcPersona } from "./types";

type Spoken = Record<NonNullable<NpcPersona["speech"]>, string>;
const v = (terse: string, measured: string, conversational = measured): Spoken => ({ terse, measured, conversational });
export interface PersonalFollowup {
  id: string;
  ask: string;
  reply: Spoken;
  next: { ask: string; reply: Spoken };
  responses: readonly { id?: string; text: string; reply: Spoken; delta: number;
    /** Only used after this listener actually chose this response. */
    recall?: Spoken }[];
}

/** Each path has its own follow-up and resolution; no borrowed history from another topic. */
export const PERSONAL_FOLLOWUPS: Record<string, readonly PersonalFollowup[]> = {
  coffee: [
    { id: "cup", ask: "Do you have a particular cup?",
      reply: v("Enamel one. Chipped handle. Still holds coffee.", "An enamel cup with a chip by the handle. I turn that side away from my mouth.", "An enamel one. The handle's chipped, and I always forget which side until I've picked it up. I still reach for it first."),
      next: { ask: "Would you swap it for a better one?", reply: v("If it leaked. Otherwise, no reason.", "If it started leaking, yes. At the moment I know exactly how much it holds.") },
      responses: [
        { text: "I'd keep using it too.", delta: 1, reply: v("One less thing to replace.", "It's lasted this long. I'll see how much longer it goes.") },
        { text: "I'd take the new cup.", delta: 0, reply: v("Fair enough. Leave me the old one.", "You can have the nice one, then. No argument from me.") },
      ] },
    { id: "company", ask: "Do you like company over coffee?",
      reply: v("After the first few sips.", "Usually. I need a few sips before I'm much use in a conversation.", "Yes, but give me a minute first. I've agreed to things before I'd properly woken up. Spent the rest of the morning carrying boxes."),
      next: { ask: "What would you rather talk about?", reply: v("Anything but a list of jobs.", "What someone's been reading, or where they've been. The jobs can wait until the cup's empty.") },
      responses: [
        { text: "I can save the jobs for later.", delta: 1, reply: v("Good. Sit down, then.", "Thanks. They always find us soon enough.") },
        { text: "I usually plan my day while I drink it.", delta: 0, reply: v("You plan. I'll finish mine.", "That's all right. Just don't hand me the list before I've finished.") },
      ] },
  ],
  gardening: [
    { id: "first_crop", ask: "What did you try growing first?",
      reply: v("Beans. Put the supports in too late.", "Beans in a borrowed tub. I waited too long to give them something to climb.", "Beans. They climbed each other while I was still looking for sticks. I spent an afternoon trying to untangle them."),
      next: { ask: "Did you get anything to eat?", reply: v("A handful. Not much of a supper.", "A handful of beans. I was pleased until I tried dividing them between two plates.") },
      responses: [
        { text: "I'd still have been pleased with that.", delta: 1, reply: v("I was. Grew more the next time.", "I was too. I put in a second tub the following year.") },
        { text: "That's a lot of work for a handful.", delta: 0, reply: v("It was. Had a lot to learn.", "Yes. I wouldn't have lasted long if that had been all the food I had.") },
      ] },
    { id: "away", ask: "Who looks after the plants when you're away?",
      reply: v("Whoever agrees to. I leave a note.", "I ask someone nearby and leave a note with the watering can.", "Someone usually helps. I used to leave a long list. Now I write down the two things I really need done and hope for the best."),
      next: { ask: "Do you worry about them the whole time?", reply: v("First day. Then I get busy.", "For the first day or so. Then I remember I asked someone because I trust them.") },
      responses: [
        { text: "I'd want to check on them too.", delta: 1, reply: v("I check as soon as I'm back.", "I usually look before I've even put my bag down.") },
        { text: "A missed watering probably won't ruin everything.", delta: 0, reply: v("Usually doesn't. I still leave the note.", "Usually it doesn't. The note is partly to stop me worrying.") },
      ] },
  ],
  reading: [
    { id: "unfinished", ask: "Do you finish every book you start?",
      reply: v("No. Used to make myself.", "Not anymore. I used to feel obliged, even when I wasn't enjoying it.", "I used to. I'd carry a book around for weeks, avoiding it. Eventually I realized I could just put it down."),
      next: { ask: "Have you ever gone back and liked one?", reply: v("Once. Couldn't tell you what changed.", "Once or twice. I couldn't tell you whether the book seemed different or I just had more patience.") },
      responses: [
        { text: "Sometimes it's the wrong time for a book.", delta: 1, reply: v("Seems that way.", "I think so. I leave the unfinished ones where I can find them again.") },
        { text: "I'd rather try something new.", delta: 0, reply: v("If you've got another, fair enough.", "So would I, if there were something else I wanted to read. Sometimes there isn't much choice.") },
      ] },
    { id: "lending", ask: "Do you lend your books out?",
      reply: v("Yes. Write down who took them.", "Yes, though I write down who has them. I used to think I'd remember.", "Yes. I finally started keeping a list after asking the same person for a book they'd already returned. Twice."),
      next: { ask: "What if they come back damaged?", reply: v("Tell me. Don't hide it.", "I'd rather have the damaged book back than lose it because someone was embarrassed.") },
      responses: [
        { text: "I'd bring it back and tell you.", delta: 1, reply: v("That's all I ask.", "Thanks. A torn page is often easy enough to mend.") },
        { text: "I'd be nervous about borrowing one, then.", delta: 0, reply: v("Read it here, if you'd rather.", "You could read it here. I don't mind sitting quietly while someone reads.") },
      ] },
  ],
  repairing: [
    { id: "stop", ask: "How do you know when to stop trying to fix something?",
      reply: v("Rebuilt a stool once. Should've stopped much earlier.", "When I'm fixing the last fix. I kept doing that with a stool once, until there was hardly any of the original left.", "Usually later than I should. I once replaced so much of a stool that I could have built another one with what I'd used."),
      next: { ask: "Was the stool any good afterward?", reply: v("Usable. Ugly. Took far too long.", "It held, but it looked terrible. I kept it under the bench where nobody would see it.") },
      responses: [
        { text: "I'd count that as a success.", delta: 1, reply: v("Depends what my time was worth.", "It was useful. I just wouldn't do it that way again.") },
        { text: "I'd have stopped much earlier.", delta: 0, reply: v("Would've saved some wood.", "You'd have saved a fair bit of wood. I was being stubborn by then.") },
      ] },
    { id: "teaching", ask: "Do you mind someone watching while you work?",
      reply: v("Watch. Just don't reach in without asking.", "Watching is fine. Ask before you move a tool or hold something for me.", "Not at all. I sometimes need reminding to explain what I'm doing, though. Otherwise you get an hour of me looking for the right screw."),
      next: { ask: "What would you give a beginner to do?", reply: v("Something small. A loose handle, maybe.", "A loose handle or a hinge. Something they can test afterward without anyone getting hurt.") },
      responses: [
        { text: "I'd rather start with something small.", delta: 1, reply: v("Good. Plenty of those jobs.", "There's usually something waiting. Small jobs pile up quickly.") },
        { text: "I'd want to get to the difficult work.", delta: 0, reply: v("It'll still be there.", "It'll still be there when you've got a feel for the tools. I wouldn't hurry that part.") },
      ] },
  ],
  cooking: [
    { id: "too_much", ask: "Have you ever cooked far too much?",
      reply: v("Rice. Misjudged the pot.", "Rice, once. I kept adding water and looking for a bigger pot.", "Rice. I somehow forgot how much it swells. By the end I was borrowing pots and asking everyone passing whether they'd eaten."),
      next: { ask: "Did anyone complain?", reply: v("Not until the next day.", "Not that evening. By the following day people were asking whether there was anything else.") },
      responses: [
        { text: "I'd have helped eat it.", delta: 1, reply: v("You'd have been useful.", "You'd have been welcome. I was sending people away with extra portions.") },
        { text: "I get tired of the same meal quickly.", delta: 0, reply: v("So did everyone else.", "So did everyone else, apparently. I've been more careful since.") },
      ] },
    { id: "guest", ask: "What if someone doesn't like what you've cooked?",
      reply: v("Tell me before I fill the bowl.", "I'd rather know before I serve it. There might be something I can leave out.", "Tell me. I won't promise I can make another meal, but I'd rather hear it than watch someone picking things out and trying to hide them."),
      next: { ask: "Would that annoy you?", reply: v("Not if they're polite.", "Not usually. It bothers me more when someone says they want a big serving and leaves most of it.") },
      responses: [
        { text: "I'd ask for a little to try first.", delta: 1, reply: v("That works.", "That's easy enough. You can always have more.") },
        { text: "I'd eat it rather than say anything.", delta: 0, reply: v("Your choice. You can tell me, though.", "You don't have to do that for my sake. I dislike a few things myself.") },
      ] },
  ],
  music: [
    { id: "practice", ask: "Did you ever hear them get through a whole tune?",
      reply: v("Yes. Then started another tune.", "Once. All the way to the end. Then there was this long quiet, like they couldn't believe it either.", "They did. I was halfway to the wall to congratulate them before I thought how strange that would sound. They had no idea I'd been listening."),
      next: { ask: "Did you ever tell them you listened?", reply: v("No. Wish I had.", "No. We said hello on the stairs, but I never found a way to bring it up.") },
      responses: [
        { text: "I think they'd have liked hearing that.", delta: 1, reply: v("Probably. Too late now.", "Probably. I keep thinking it would have taken about ten seconds to say.") },
        { text: "I'd have felt awkward saying it too.", delta: 0, reply: v("That's what stopped me.", "That's exactly what stopped me. I didn't want them wondering what else I could hear.") },
      ] },
    { id: "joining", ask: "Do you ever join in when someone plays?",
      reply: v("Sometimes. Quietly.", "Sometimes, if there's room for another voice. I usually listen first.", "Sometimes. I start quietly so I can stop if I've got the tune wrong. That happens more often than I'd like."),
      next: { ask: "Does it matter if someone gets it wrong?", reply: v("Not to me. Start again.", "Not much. I'd rather they kept going than spent the rest of the evening apologizing.") },
      responses: [
        { text: "I like hearing people try.", delta: 1, reply: v("Same here.", "So do I. It gives the rest of us a bit of courage.") },
        { text: "I prefer to listen.", delta: 0, reply: v("Someone has to.", "That's fine. Company doesn't have to mean everybody making a noise.") },
      ] },
  ],
  maps: [
    { id: "correction", ask: "What's the biggest mistake you've found on a map?",
      reply: v("A footbridge that wasn't there anymore.", "A footbridge marked as a crossing. There were two posts left on the far bank.", "A footbridge. I spent ages looking for the approach before I noticed the posts on the other side. The whole middle had gone."),
      next: { ask: "Did you find another way across?", reply: v("Upstream. Took most of the afternoon.", "Upstream, after a long walk. I marked both places before I forgot how far apart they were.") },
      responses: [
        { text: "I'd want those notes on my map.", delta: 1, reply: v("Put the date beside them.", "Write the date down too. The next crossing might not last either.") },
        { text: "I'd have turned back.", delta: 0, reply: v("Nearly did.", "I nearly did. If it had been any later, I would have.") },
      ] },
    { id: "names", ask: "Do you use the old place names?",
      reply: v("Usually. Add the new ones alongside.", "Usually, but I write down what people call a place now as well.", "Both, when I can. I've had someone give me directions using the name of a shop that closed before I was born."),
      next: { ask: "What do you do when people give you different names?", reply: v("Write both. Ask what's actually there.", "I write both down and ask what I'd see when I got there. A red gate is easier to agree on than a name.") },
      responses: [
        { text: "I'd ask for a landmark too.", delta: 1, reply: v("Saves walking past it.", "Especially if you're arriving in the dark. Names aren't much help then.") },
        { text: "I like keeping the old names.", delta: 0, reply: v("Keep them. Write the other ones too.", "So do I. I just want to know when someone means the same place by a different name.") },
      ] },
  ],
  borrowing: [
    { id: "missing", ask: "What have people borrowed that you needed back?",
      reply: v("A square. Lost half a morning looking for it.", "A carpenter's square. I spent the morning looking for it while a frame stood waiting to be checked.", "A square. I looked in every box twice and accused myself of leaving it outside. Then it came back with someone who thought they'd done me a favor."),
      next: { ask: "Did you tell them how much time you'd lost?", reply: v("Yes. More sharply than I meant to.", "I did, though I was sharper about it than I needed to be. They really had meant to help.") },
      responses: [
        { text: "I'd have been irritated too.", delta: 1, reply: v("We sorted it out.", "We sorted it out afterward. I still wish I'd stopped to eat before having that conversation.") },
        { text: "At least they brought it back.", delta: 0, reply: v("True. I told them that later.", "They did. I made a point of thanking them for that once I'd calmed down.") },
      ] },
    { id: "return", ask: "How do you keep track of things you lend?",
      reply: v("Write it down now. Didn't used to.", "I keep a short list. Names, tools, and roughly when people expect to bring them back.", "On a scrap of paper, usually. The difficult part is not lending someone the pencil I need to keep the list."),
      next: { ask: "What if they need it longer?", reply: v("Come and ask. Usually fine.", "They can ask. Most of the time I don't need it that day; I just need to know where it is.") },
      responses: [
        { text: "I'd let you know before it was due back.", delta: 1, reply: v("That would help.", "Thanks. Then I can stop wondering whether it's been lost.") },
        { text: "I'd probably forget the date.", delta: 0, reply: v("Write it down too, then.", "Then we should both write it down. I've forgotten my own return dates often enough.") },
      ] },
  ],
  cooperation: [
    { id: "unpopular", ask: "Which job do people try hardest to avoid?",
      reply: v("Cleaning the pots. Always.", "Cleaning the pots after everyone has eaten. People suddenly remember somewhere they need to be.", "The pots. People sit around for ages until someone carries the washing water over, then half of them are terribly busy."),
      next: { ask: "Do you call them back?", reply: v("If they haven't done a turn.", "If they haven't done a turn, yes. I try to ask before I'm annoyed about it.") },
      responses: [
        { text: "I'd rather be asked directly.", delta: 1, reply: v("Good. Easier for both of us.", "Me too. I don't always notice a job just because someone is looking at me.") },
        { text: "Maybe they really do have somewhere to be.", delta: 0, reply: v("Then they can take tomorrow.", "Sometimes they do. We swap turns. It only bothers me when there's always a reason.") },
      ] },
    { id: "learning", ask: "What if someone hasn't done the job before?",
      reply: v("Pair them with someone who has.", "Put them with someone who knows it, at least the first time.", "Someone has to show them. I learned that after telling a new person to fetch the usual bucket. There were about twelve buckets."),
      next: { ask: "Who ends up teaching?", reply: v("Whoever can explain without shouting.", "Someone patient, if we have a choice. Being quick at a job doesn't always make you good at explaining it.") },
      responses: [
        { text: "I need to be shown things more than once sometimes.", delta: 1, reply: v("Most people do.", "So do I. I'd rather someone asked again than guessed and got hurt.") },
        { text: "I learn faster by trying it myself.", delta: 0, reply: v("Fine, once you know the hazards.", "That's fine for some jobs. I'd still want someone nearby for the first attempt.") },
      ] },
  ],
  honesty: [
    { id: "late", ask: "Have you ever kept someone waiting?",
      reply: v("Yes. Wasn't proud of it.", "Yes. I said I'd be back before dark and took on another job on the way.", "I have. I told myself I'd only be a few minutes, then stayed to finish something. Didn't think about the person sitting there waiting for me."),
      next: { ask: "How did you put it right?", reply: v("Apologized. Turned up early next time.", "I apologized and turned up early the next time. There wasn't much else to do by then.") },
      responses: [
        { text: "Showing up next time matters more than a long excuse.", delta: 1, reply: v("That's what I thought.", "That's what I thought. They didn't need another explanation of why I was busy.") },
        { text: "Sometimes there isn't any way to send word.", delta: 0, reply: v("True. Not what happened that time.", "True. I'd have understood that. In my case I could have sent word and didn't.") },
      ] },
    { id: "bad_news", ask: "Do you find it easy to give someone bad news?",
      reply: v("No. Still put it off sometimes.", "No. I sometimes rehearse it for so long that I could have finished the conversation already.", "Not at all. I think of six ways to say it and dislike all of them. Usually the plain version is the one I end up using."),
      next: { ask: "What helps you actually say it?", reply: v("Knowing they're waiting for an answer.", "Remembering that they're probably waiting to make a plan. My avoiding them doesn't make their day easier.") },
      responses: [
        { text: "I'd rather hear the plain version.", delta: 1, reply: v("I'll remember that.", "I'll remember that. It helps to know how someone wants to be told.") },
        { text: "I'd want a little warning first.", delta: 0, reply: v("All right. I can do that.", "All right. There's a difference between being clear and blurting something out.") },
      ] },
  ],
  caution: [
    { id: "turn_back", ask: "Have you ever turned back when everyone else kept going?",
      reply: v("Once. Water was rising over the path.", "Once, when water was coming over a path. The others thought we could get through before it got worse.", "I did once. Water was coming over the path, and nobody could agree how deep the next stretch was. I wasn't willing to guess."),
      next: { ask: "Did the others get through?", reply: v("Yes. So I heard about it afterward.", "They did. I heard about that afterward. I'm still glad I didn't go, given what we knew at the time.") },
      responses: [
        { text: "Getting through doesn't mean you were wrong to turn back.", delta: 1, reply: v("That's how I see it.", "That's how I see it. I couldn't know how it would turn out.") },
        { text: "I'd have wished I'd gone with them.", delta: 0, reply: v("I did, a bit. Still wouldn't go.", "I did too, a little. It was a long walk back on my own.") },
      ] },
    { id: "checking", ask: "How do you stop yourself checking forever?",
      reply: v("Pick what I need to know first.", "I try to decide what I need to know before I start checking. Otherwise I keep finding one more thing.", "With difficulty. It helps if I say out loud what I'm checking for. Then someone can point out that I've checked it three times."),
      next: { ask: "Do you mind someone telling you it's time to go?", reply: v("Depends how they say it.", "Not if they've listened to the concern first. I mind being rushed without anyone hearing me.") },
      responses: [
        { text: "I'd ask what you're still worried about.", delta: 1, reply: v("I'd appreciate that.", "Thanks. Sometimes saying it is enough for me to realize I've already dealt with it.") },
        { text: "I'd set a time to leave and stick to it.", delta: 0, reply: v("Unless something changes.", "That works until something changes. I'd want us to leave room for that.") },
      ] },
  ],
  wrong_turn: [
    { id: "found", ask: "Did someone come looking for you?",
      reply: v("Yes. Found me at the last junction. I'd finally come back.", "Yes. I'd finally come back to the last junction, and they were standing there calling my name.", "Yes. They found me at the junction I'd passed hours before. They were calling my name, and I remember thinking how tired their voice sounded."),
      next: { ask: "What was the first thing you said?", reply: v("Sorry. Then asked for water.", "Sorry, I think. Then I asked whether they had any water. I'd finished mine on the wrong road.") },
      responses: [
        { text: "They were probably just glad to see you.", delta: 1, reply: v("They were. I know that now.", "They were. It took me a while to stop explaining myself and notice that.") },
        { text: "I'd have been angry after looking for hours.", delta: 0, reply: v("I wouldn't have blamed them.", "I wouldn't have blamed them. They could have been both angry and relieved.") },
      ] },
    { id: "directions", ask: "What do you do differently now?",
      reply: v("Leave word. Ask twice if I need to.", "I leave word about where I'm going, and I ask people to repeat directions if I'm unsure.", "I repeat the directions back. It's a little embarrassing when I've got them wrong, but much less embarrassing than arriving six hours late."),
      next: { ask: "Does anyone get impatient with you?", reply: v("Sometimes. I ask anyway.", "Sometimes. I try to keep it brief, but I'd rather annoy them for a minute than get lost again.") },
      responses: [
        { text: "I'd rather give the directions twice.", delta: 1, reply: v("Good to know.", "That's good to know. I always appreciate someone who doesn't mind.") },
        { text: "I tend to nod even when I'm not sure.", delta: 0, reply: v("That's how I started.", "That's what I used to do. If you catch yourself doing it, you can still ask before you leave.") },
      ] },
  ],
};

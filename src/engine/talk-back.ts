/**
 * What people ask you, and what they make of the answer.
 *
 * Tell somebody about your life for long enough and they'd ask about yours. The answers are the player's
 * to give, true or not: nothing here checks them or changes a skill. What's said is remembered by the person
 * it was said to (`Relationship.talk.yours`), who may bring it up another day, and by the player
 * (`attrs.about`), so the same answer comes first when somebody else asks.
 *
 * The lines are said by anyone, people with a written character included, so they claim nothing about
 * the speaker's own life: no trade, family or home town. `later` is a remark, not a question.
 */
import { HOUR, MINUTE } from "./config";
import type { Backstory, DialogState } from "./dialog";
import { attitudeOf, opinionOf, relationship } from "./relationships";
import { rememberedGood } from "./kin";
import { fits, moment } from "./scenes";
import type { AreaState } from "./state";
import { fresh, hash, shuffled, TALK_POOL } from "./talk";
import { NOTICES } from "./talk-moments";
import { tipRecalled, tipsFor } from "./tip-offs";
import type { Entity } from "./types";

export const TALK_BACK = {
  /** One person asks at most one thing in this long; the world as a whole, one in `quiet`. */
  each: 2 * HOUR,
  quiet: 40 * MINUTE,
  /** The same question from somebody else has to wait this long. */
  same: 12 * HOUR,
  /** Answers on show at once, before "I'd rather not say". */
  shown: 4,
  /** Goodwill for a straight answer, up to the cap for talk alone. */
  answered: 2,
  /** How many in three are the sort to ask. 0 in the ordinary tests, which count replies. */
  curious: 2,
  /** How long before they bring it up. */
  recall: 6 * HOUR,
};

export interface YourAnswer {
  id: string;
  text: string;
  says: string[];
  /** Said on another day, once. */
  later?: string[];
  /** "You told me you ..." */
  fact?: string;
  /** What this answer is asking for: handled as if the player had asked it. */
  then?: string;
  /** Said when they used to do the same (ORIGINS in dialog.ts). */
  same?: string[];
  /** Other words for it, typed. */
  match?: RegExp;
}

export interface TheirQuestion {
  id: string;
  /** Asked in return for an answer to one of these. */
  after?: RegExp;
  /** Or when the hour and place suit it, in the words of moment() (scenes.ts). */
  when?: string;
  /** Only by people who've got to know you. */
  close?: boolean;
  ask: string[];
  /** The same question, opening with no answer to return. */
  cold?: string[];
  answers: YourAnswer[];
  /** Said to something typed that isn't on the list. */
  own?: string[];
}

const SO_DID_I = ["That was my work too. I don't meet many of us.", "You too? Then you know what it was like.", "I did the same. We should compare notes sometime."];

export const QUESTIONS: TheirQuestion[] = [
  { id: "work", after: /^(?:story|occupation|pt:(?:origin|work|trade))/,
    ask: ["What about you? What did you do?", "How about you? What was your work?", "And you? What did you do, before?"],
    cold: ["I never asked. What did you do, before?", "What was your work, before all this?"],
    own: ["I wouldn't have guessed that.", "I don't think I've met anyone else who did.", "That can't have been a dull life."],
    answers: [
      { id: "care", text: "I looked after sick people.", fact: "looked after sick people", match: /\b(nurse|doctor|medic|paramedic|carer|hospital|sick people)\b/i, same: SO_DID_I,
        says: ["Then people must be glad to have you around.", "That's hard work at the best of times.", "I hope somebody looked after you now and then."],
        later: ["I told someone there was a person about who'd looked after the sick. They were pleased to hear it.", "I remembered you'd worked with sick people. I've been washing my hands more."] },
      { id: "teach", text: "I taught.", fact: "were a teacher", match: /\b(teach|teacher|taught|professor|school)\b/i, same: SO_DID_I,
        says: ["I expect you've got more patience than most.", "Somebody out there still remembers a thing you told them.", "We could do with more of that. There are children who've never sat in a classroom."],
        later: ["I thought of you the other day. Someone was teaching a child to read from a seed catalog.", "You said you'd been a teacher. I can tell. You let people finish."] },
      { id: "drive", text: "I drove for a living.", fact: "drove for a living", match: /\b(drove|driver|driving|trucker|trucks?|taxi)\b/i, same: SO_DID_I,
        says: ["You must miss it, with the roads the way they are.", "Then walking everywhere must be hard to get used to.", "You'll know how far apart everything really is."],
        later: ["I walked past a row of parked trucks and thought of you.", "You said you used to drive. I bet you still look both ways."] },
      { id: "build", text: "I built things.", fact: "were a builder", match: /\b(build|built|builder|carpenter|roofer|construction|welder|electrician|plumber)\b/i, same: SO_DID_I,
        says: ["That's worth more now than it ever was.", "Then you've probably noticed the state of the walls.", "There's no shortage of things that need building."],
        later: ["I looked at a roof the other day and wondered what you'd say about it.", "You said you used to build things. I've been noticing how badly this place was put together."] },
      { id: "cook", text: "I worked in kitchens.", fact: "worked in kitchens", match: /\b(cook|chef|kitchens?|restaurant|baker|waiter|waitress)\b/i, same: SO_DID_I,
        says: ["Then you know how to feed people. That's no small thing.", "I'd be glad to share a fire with you, then.", "Long hours, I imagine. And hot."],
        later: ["I burned my supper last night. I was glad you weren't there to see it.", "You said you'd worked in kitchens. I tried adding the salt later. It helped."] },
      { id: "farm", text: "I worked on a farm.", fact: "worked on a farm", match: /\b(farm|farmer|farmhand|ranch|rancher|orchard)\b/i, same: SO_DID_I,
        says: ["You had a head start on the rest of us, then.", "So early mornings don't trouble you.", "People ask me when to plant things. I should send them to you."],
        later: ["The ground's been on my mind since you said you'd farmed. I couldn't tell you if it's any good.", "I saw somebody planting in rows and thought of you."] },
      { id: "office", text: "I sat at a desk.", fact: "worked at a desk", match: /\b(desk|office|accountant|computers?|bank|clerk|manager)\b/i, same: SO_DID_I,
        says: ["I'd never have known. You've taken to this better than some.", "Somebody had to. I hope it was a good desk.", "I expect it was warm in there, at least."],
        later: ["I found an office chair by the road. I thought of you, and sat in it for a while.", "You said you'd had a desk job. I'd have guessed something with more walking."] },
      { id: "study", text: "I was still in school.", fact: "were still in school", match: /\b(student|studying|college|university|in school)\b/i, same: SO_DID_I,
        says: ["You've had to learn a lot of other things since.", "That's a hard time to have it all stop.", "You didn't get much of a start. I'm sorry."],
        later: ["I saw some schoolbooks and nearly picked one up for you. They were heavier than I remember.", "You said you'd still been in school. I hope you're finding time to read."] },
      { id: "odd", text: "A bit of everything.", fact: "did a bit of everything", match: /\b(everything|odd jobs|this and that|all sorts)\b/i,
        says: ["That's probably the best training anyone could have had.", "Then you're used to starting again.", "I've met a few people like that. They tend to manage."],
        later: ["You said you'd done a bit of everything. I should have asked if you can fix a hinge."] },
    ] },
  { id: "home", after: /^(?:home|family|story|pt:(?:origin|small))/,
    ask: ["Where are you from?", "What about you? Where's home?", "Did you grow up round here?"],
    cold: ["Where are you from, if you don't mind my asking?", "You never said where you're from."],
    own: ["I don't know it. I'd have liked to.", "I've heard of it. That's as close as I've been.", "It's a long time since anyone's said that name to me."],
    answers: [
      { id: "here", text: "Not far from here.", fact: "grew up near here", match: /\b(around here|round here|near here|nearby|local|portland|oregon)\b/i,
        says: ["Then you've watched it all change. That must be strange.", "You'll know these roads better than most, then.", "It must be odd, seeing it like this."],
        later: ["You're from near here, you said. Do tell me if I give anyone bad directions.", "I went by some old houses and wondered if you'd known anybody there."] },
      { id: "east", text: "Back east.", fact: "came from back east", match: /\b(east|new york|boston|ohio|chicago|florida|carolina|virginia)\b/i,
        says: ["That's a long way to have come.", "I don't hear much from out there. Nobody does.", "You've crossed a lot of country, then."],
        later: ["Someone came through who'd been back east. They hadn't much to say about it. I thought you'd want to know people still make the trip."] },
      { id: "south", text: "Down south.", fact: "came from down south", match: /\b(south|california|texas|arizona|nevada|mexico)\b/i,
        says: ["The rain must have been a surprise.", "I hope it was warm, at least.", "People still come up from there. Not as many as there were."],
        later: ["It's been damp lately. I thought of you, coming from down south."] },
      { id: "abroad", text: "Another country, originally.", fact: "came from another country", match: /\b(country|abroad|overseas|canada|england|europe|asia|africa)\b/i,
        says: ["Then you'd already started over once. I hope that helped.", "You must wonder how they're getting on there.", "That's a long way to be from home with no way of calling."],
        later: ["I heard somebody talking about ships again. I don't know if it's true, but I thought of you."] },
      { id: "moved", text: "All over. We moved a lot.", fact: "moved around a lot, growing up", match: /\b(all over|moved|everywhere|nowhere)\b/i,
        says: ["You'll be good at packing.", "I suppose you're used to being new, then.", "That might be the easiest way to have grown up, as it turned out."],
        later: ["You said you'd moved around a lot. I've been thinking I own too much."] },
    ] },
  { id: "want", after: /^(?:want|pt:want)/, cold: ["What are you hoping to find out here?", "Where's all this walking taking you?"],
    ask: ["What about you? What are you after?", "How about you? What do you want?"],
    own: ["I hope you get it.", "That's worth wanting.", "I've heard worse reasons to keep going."],
    answers: [
      { id: "people", text: "There are people I'm looking for.", fact: "are looking for people you lost", match: /\b(family|people|brother|sister|mother|father|wife|husband|friends?|son|daughter)\b/i,
        says: ["I hope you find them. Keep asking. Somebody will have seen something.", "Leave word wherever you stop. It's how most people get found.", "I'll keep my ears open."],
        later: ["I've been listening out for anyone asking after you. Nothing yet. I'm sorry.", "I haven't forgotten you're looking for people. I ask when I can."] },
      { id: "settle", text: "Somewhere I can stay put.", fact: "want somewhere you can stay put", match: /\b(home|settle|house|stay|safe|bed|roof)\b/i,
        says: ["It takes longer than you'd think to stop listening for trouble. It does happen, though.", "Look for good water first. You can fix the rest.", "Most places are somebody's idea of home. I hope you find yours."],
        later: ["I hope you're getting closer to finding somewhere to stay.", "I passed an empty house with a good roof and thought of you. I didn't get close enough to say more."] },
      { id: "help", text: "I'd like to help put things right.", fact: "want to help put things right", match: /\b(help|fix|rebuild|right|better)\b/i,
        says: ["Start small. A thing that works again cheers everybody up.", "Good. Don't try to do all of it yourself.", "I'm glad somebody said it out loud."],
        later: ["You said you wanted to put things right. I picked up some broken glass on the path today. It's a start.", "I've been telling people there's somebody about who wants to help. I hope you don't mind."] },
      { id: "answers", text: "I want to know what happened.", fact: "want to know what happened", match: /\b(what happened|answers|why|truth|who did)\b/i,
        says: ["Everybody's got a version. Listen for the parts that match.", "I used to ask that every day. I don't know that knowing would change what I do tomorrow.", "If you find out, come back and tell me."],
        later: ["You wanted to know what happened. I've heard two more stories since. They don't agree."] },
      { id: "tomorrow", text: "Getting to tomorrow, mostly.", fact: "are just trying to get to tomorrow", match: /\b(tomorrow|survive|alive|get by|nothing)\b/i,
        says: ["That's enough to be going on with.", "Some days that's a full day's work.", "And then the one after that. It adds up."],
        later: ["You got to tomorrow, then. Several of them.", "It's good to see you still at it."] },
    ] },
  { id: "fear", close: true, after: /^(?:fear|pt:fear)/,
    ask: ["What about you? What worries you?", "And you? Is there something like that for you?"],
    own: ["I can see how that would stay with you.", "Thank you for telling me. I won't spread it about.", "That's a reasonable thing to be afraid of."],
    answers: [
      { id: "alone", text: "Ending up on my own.", fact: "worry about ending up on your own", match: /\b(alone|on my own|lonely)\b/i,
        says: ["Then stop by when you can. I mean that.", "I think that's most people, if you ask them quietly.", "You're not on your own at the moment, for what it's worth."],
        later: ["You said you worry about being on your own. I'm glad you came by.", "Good. I was hoping for some company, and I thought you might be too."] },
      { id: "others", text: "Letting somebody down.", fact: "worry about letting somebody down", match: /\b(letting|let (?:them|someone|somebody|people)|down|failing)\b/i,
        says: ["The people who worry about that usually don't.", "You will, sooner or later. Then you go back and say so.", "I'd sooner rely on someone who thinks about it."],
        later: ["You haven't let me down yet. I thought you should hear it."] },
      { id: "worse", text: "Turning into someone I wouldn't like.", fact: "worry about turning into someone you wouldn't like", match: /\b(turning|becoming|monster|who i am)\b/i,
        says: ["It's a good sign that you're checking.", "I think about that more than I'd like to.", "Ask somebody you trust. They'll see it before you do."],
        later: ["I've thought about what you said, about who we turn into. You seem yourself to me."] },
      { id: "dark", text: "The dark, honestly.", fact: "aren't fond of the dark", match: /\bdark\b/i,
        says: ["There's nothing foolish about that. It's very dark now.", "Keep a light by you. I won't tell anyone.", "It's worse when it's quiet, too."],
        later: ["The nights have felt long lately. I hope you've had a light with you."] },
      { id: "little", text: "Not much, any more.", fact: "aren't afraid of much any more", match: /\b(not much|nothing|don't)\b/i,
        says: ["I'm not sure whether I envy you.", "Be careful with that. A bit of fear is useful.", "That must have cost something."],
        later: ["You said not much frightens you any more. I hope something's made you happy, at least."] },
    ] },
  { id: "miss", after: /^(?:loss|how|pt:(?:loss|small|now))/,
    ask: ["What do you miss most?", "Is there something you miss?", "What would you have back, if you could have one thing?"],
    own: ["I hadn't thought of that in a long time.", "I can see why you would.", "That's a good one. I'll be thinking about it all day."],
    answers: [
      { id: "shower", text: "Hot showers.", fact: "miss hot showers", match: /\b(showers?|bath|hot water)\b/i,
        says: ["Oh, don't. I'd nearly forgotten.", "As long as you liked, and it just kept coming.", "I'd trade a good pair of boots for one."],
        later: ["I heated a whole pot of water just to wash. I thought of you and your showers.", "I still think about what you said about hot showers. I wish you hadn't."] },
      { id: "music", text: "Music, whenever I wanted it.", fact: "miss having music whenever you wanted it", match: /\b(music|songs?|radio)\b/i,
        says: ["I used to have it on and not even listen.", "You notice how quiet it is, once you think of it.", "Now you have to know somebody who can play."],
        later: ["I heard someone singing on the road. Not well, but I thought you'd have liked it."] },
      { id: "people", text: "People I'd rather not talk about.", fact: "miss people you'd rather not talk about", match: /\b(people|family|friends?|mother|father|wife|husband)\b/i,
        says: ["Then we won't.", "I understand. I shouldn't have asked it so lightly.", "Of course. Another time, or never. Whichever you like."],
        later: ["I hope I didn't upset you last time, asking who you miss."] },
      { id: "bored", text: "Being bored.", fact: "miss being bored", match: /\b(bored|boredom|nothing to do|lazy)\b/i,
        says: ["A whole afternoon with nothing in it. Yes.", "I complained about it so much, too.", "I hadn't thought of it as something you could run out of."],
        later: ["I had nothing to do for an hour yesterday. I thought of you, and enjoyed it."] },
      { id: "food", text: "Food I didn't have to find.", fact: "miss food you didn't have to find", match: /\b(food|pizza|burgers?|coffee|chocolate|ice cream|groceries|supermarket)\b/i,
        says: ["Whole aisles of it. We used to stand there and not be able to choose.", "I had a dream about a supermarket. I just walked around in it.", "Don't get me started. I'm hungry enough."],
        later: ["I found a menu blowing about in the street. I read all of it. I thought you'd understand."] },
      { id: "none", text: "Less than I expected.", fact: "miss less than you expected", match: /\b(nothing|not much|less)\b/i,
        says: ["I've wondered about that myself. It feels wrong to say it.", "You might be better off, then.", "That surprised me too, when I first heard someone say it."],
        later: ["You said you don't miss much. I've been trying to work out if I do, or if I'm only used to saying so."] },
    ] },
  { id: "company", after: /^(?:news|ask:|pt:(?:now|friend))/,
    ask: ["Do you travel on your own?", "Are you out here by yourself?", "Have you got people of your own?"],
    answers: [
      { id: "alone", text: "On my own. I like it that way.", fact: "like traveling on your own", match: /\b(alone|on my own|by myself|just me)\b/i,
        says: ["Then I'll try not to keep you.", "It's quieter, I'll give you that. Tell someone where you're going, all the same.", "Fair enough. It does mean nobody argues about the route."],
        later: ["I remember you'd rather travel alone. I won't ask to come along."] },
      { id: "lonely", text: "Yes. I'd rather have company.", fact: "would rather not be traveling on your own", match: /\b(lonely|company|wish)\b/i,
        says: ["There are good people about. It takes a while to tell which.", "Well, you're welcome to stop and talk.", "Stay near other people's fires when you can. Most won't mind."],
        later: ["You said you'd rather not be alone out there. I was glad to see you coming.", "I hope you've found somebody to walk with now and then."] },
      { id: "friends", text: "I've got friends I meet up with.", fact: "have friends you meet up with", match: /\b(friends?|others|group|party|we)\b/i,
        says: ["Good. Look after them.", "That makes everything easier. Carrying things, mostly.", "Then somebody will notice if you're late. That matters."],
        later: ["I hope your friends are keeping well."] },
      { id: "waiting", text: "There's somebody waiting for me.", fact: "have somebody waiting for you", match: /\b(waiting|someone|somebody|partner)\b/i,
        says: ["Then I won't keep you long.", "That's a good reason to be careful on the way back.", "They'll be watching the road, I expect."],
        later: ["I hope whoever's waiting for you is well.", "Don't let me keep you too long, if there's somebody waiting."] },
    ] },
  { id: "trust", close: true, after: /^(?:me|loss|ask:|pt:(?:friend|small|memory))/,
    ask: ["How do you decide who to trust?", "Can I ask you something? How do you know when to trust people?"],
    own: ["I might try that.", "That's as good a way as any.", "Has it worked? Don't answer that."],
    answers: [
      { id: "chance", text: "I give people a chance.", fact: "give people a chance", match: /\b(chance|benefit|everyone|until)\b/i,
        says: ["I'm glad somebody still does.", "I hope that hasn't cost you too much.", "I suppose that's how we ended up talking."],
        later: ["I took your advice and gave somebody a chance. It went better than I expected."] },
      { id: "watch", text: "I watch what they do.", fact: "judge people by what they do", match: /\b(watch|what they do|actions)\b/i,
        says: ["Sensible. Talk's easy.", "Then I'd better be careful what I do.", "It takes longer. You're wrong less often, though."],
        later: ["You said you watch what people do. I've been trying it. People are very odd."] },
      { id: "gut", text: "I go with my gut.", fact: "go with your gut about people", match: /\b(gut|feeling|instinct|guess)\b/i,
        says: ["Mine's usually just hungry.", "I've known people who were good at that.", "It's quick, at least."],
        later: ["I had a bad feeling about someone on the road, so I waited till they'd gone by. I thought of you."] },
      { id: "dont", text: "I don't.", fact: "don't trust people", match: /\b(don't|do not|nobody|no one|never)\b/i,
        says: ["I won't take it personally.", "That sounds tiring.", "And yet here you are, talking to me."],
        later: ["I know you don't trust people much. You keep coming back, though."] },
    ] },
  // Answered with what they've really seen (tip-offs.ts), and only asked when there's something to tell.
  { id: "seen", when: "", after: /^(?:news|doing|how|need|ask:|pt:now)/,
    ask: ["Did you see anyone on your way here?", "Did you run into any trouble on the road?", "What was it like out there? Did you see anyone?"],
    answers: [
      { id: "none", text: "Nobody worth mentioning.", match: /^(?:no|nope|nobody|no one|nothing)\b/i, says: ["Good. I hope it stays that way.", "That's how I like it.", "I'm glad to hear it."] },
    ] },
  { id: "bed", when: "dusk|night", after: /^(?:how|need|news|ask:|pt:now)/,
    ask: ["Have you got somewhere to sleep tonight?", "Where are you spending the night?"],
    answers: [
      { id: "yes", text: "I'm all set, thanks.", match: /^(?:yes|yeah|yep|i do|i have|all set|sorted)\b/i,
        says: ["Good. That's one less person to wonder about.", "I'm glad. It's no night to be deciding late.", "Good. Get there before you're too tired to be careful."] },
      { id: "no", text: "Not yet. Do you know anywhere?", then: "ask:shelter", match: /^(?:no|nope|not yet|nowhere)\b/i, says: [] },
      { id: "awake", text: "I wasn't planning to sleep.", match: /\b(wasn't|not planning|no sleep|don't sleep)\b/i,
        says: ["It catches up with you. I hope you'll stop somewhere.", "Then keep your lamp low and your feet quiet.", "I've tried that. I walked into a gate."] },
    ] },
];

/** What they notice about you as you walk up, which also wants an answer. */
export const NOTICE_ANSWERS: Record<keyof typeof NOTICES, YourAnswer[]> = {
  hurt: [
    { id: "fine", text: "It's not as bad as it looks.", says: ["If you say so. Sit down if you start to feel faint.", "All right. I'd still get it seen to.", "I'll take your word for it. Tell me if that changes."] },
    { id: "help", text: "I could use some medicine. Is there any around?", then: "ask:medicine", says: [] },
    { id: "ask", text: "You should see the other one.", says: ["I'd rather not.", "Then I hope they're not behind you."] },
  ],
  hungry: [
    { id: "fine", text: "I'll manage.", says: ["All right. Don't leave it too long.", "I expect you will. Eat something when you can, though.", "People say that, and then they sit down very suddenly."] },
    { id: "help", text: "Not yet. Where can I find food?", then: "ask:food", says: [] },
  ],
  thirsty: [
    { id: "fine", text: "I'm all right for now.", says: ["All right. It creeps up on you, that's all.", "As you like. Don't leave it until you're dizzy."] },
    { id: "help", text: "I'm parched. Where's the nearest water?", then: "ask:water", says: [] },
  ],
  tired: [
    { id: "fine", text: "I'll sleep when I'm done.", says: ["Be careful until then. Tired people miss things.", "I've said that. I fell asleep standing up."] },
    { id: "help", text: "Is there anywhere near here I could sleep?", then: "ask:shelter", says: [] },
  ],
  party: [
    { id: "yes", text: "We look after each other.", says: ["Good. That's how it ought to be.", "It shows. You all stopped at the same time.", "Hold on to that. It's worth more than what you're carrying."] },
    { id: "now", text: "For now, anyway.", says: ["That's how most good things start.", "Well, you all seem to be facing the same way.", "Fair enough. See how it goes."] },
  ],
  beast: [
    { id: "with", text: "We found each other on the road.", says: ["Lucky for both of you.", "I'm glad. It looks as though it's made up its mind about you.", "They usually do the choosing."] },
    { id: "safe", text: "Don't worry, it's friendly.", says: ["Everybody says that. I'll let it come to me.", "I believe you. I'll still move slowly.", "Good. I'd like to be friends with it too."] },
  ],
};

export const DECLINE = { text: "I'd rather not say.", says: ["That's all right.", "Of course. Forget I asked.", "Fair enough. It's none of my business.", "I understand."] };

type Yours = NonNullable<NonNullable<NonNullable<ReturnType<typeof relationship>>["talk"]>["yours"]>;
const yoursOf = (npc: Entity, p: Entity): Yours => relationship(npc, p)?.talk?.yours ?? {};
const aboutOf = (p: Entity) => (p.attrs?.about as Record<string, string> | undefined) ?? {};
const askedLately = (p: Entity) => (p.attrs?.askedYou as Record<string, number> | undefined) ?? {};

export const questionOf = (id: string): TheirQuestion | undefined => QUESTIONS.find((q) => q.id === id);
const answersTo = (id: string): YourAnswer[] => (id.startsWith("notice-") ? NOTICE_ANSWERS[id.slice(7) as keyof typeof NOTICES] : questionOf(id)?.answers) ?? [];

/**
 * Something they'd like to know about you, now that you've been talking. `after` is what they've just
 * answered; without it, this is a lull, and they start it themselves.
 */
export function theirQuestion(s: AreaState, p: Entity, npc: Entity, after: string | undefined, now: number): { q: TheirQuestion; line: string } | undefined {
  const rel = relationship(npc, p), talk = rel?.talk;
  if (!talk || !["survivor", "trader", "guard"].includes(npc.npc?.role ?? "") || npc.npc?.temper === "aggressive" || npc.npc?.mind?.leaving) return undefined;
  if (attitudeOf(npc, p, now) === "hostile" || opinionOf(npc, p, now) <= TALK_POOL.cool) return undefined;
  const yours = yoursOf(npc, p), lately = askedLately(p);
  if (now - Math.max(-Infinity, ...Object.values(yours).map((y) => y.at)) < TALK_BACK.each) return undefined;
  if (now - Math.max(-Infinity, ...Object.values(lately)) < TALK_BACK.quiet) return undefined;
  const close = attitudeOf(npc, p, now) === "friendly" || talk.times >= 3;
  const m = moment(s, now), many = s.groupmatesHere(p).length > 0;
  const tips = () => tipsFor(s, p, npc, now).length > 0;
  const could = QUESTIONS.filter((q) => (!yours[q.id] || (q.when !== undefined && now - yours[q.id]!.at > 24 * HOUR))
    && now - (lately[q.id] ?? -Infinity) >= TALK_BACK.same
    && (!q.close || close) && (!q.when || fits(m, q.when)) && (q.id !== "seen" || tips()) && (q.id !== "company" || !many)
    && (after ? q.after?.test(after) : q.cold || q.when !== undefined));
  // Some people ask as soon as they've answered. Others need a while.
  const keen = hash(`${npc.id}:asks:${Math.floor(now / TALK_BACK.each)}`) % 3 < TALK_BACK.curious;
  if (!could.length || !keen) return undefined;
  const q = could.find((x) => x.when !== undefined) ?? shuffled(could, npc.id, (x) => x.id)[0]!;
  return { q, line: fresh(s, p, npc, after ? q.ask : q.cold ?? q.ask) };
}

/** They've asked it. Nobody asks the same thing twice. */
export function noteQuestion(s: AreaState, p: Entity, npc: Entity, id: string, now: number): void {
  const talk = relationship(npc, p)?.talk;
  if (!talk) return;
  talk.yours = { ...talk.yours, [id]: { at: now } };
  (p.attrs ??= {}).askedYou = { ...askedLately(p), [id]: now };
  s.touch(npc);
  s.touch(p);
}

/** What the player can say to it: what they've told other people first, then a few more. */
export function yourChoices(s: AreaState, npc: Entity, p: Entity, id: string, now: number): { text: string; intent: string }[] {
  const seen = id === "seen" ? tipsFor(s, p, npc, now).slice(0, 3).map(({ text, intent }) => ({ text, intent })) : [];
  const all = answersTo(id), said = aboutOf(p)[id];
  const notice = id.startsWith("notice-");
  const some = notice || all.length <= TALK_BACK.shown ? all
    : shuffled(all, `${npc.id}:yours`, (x) => x.id).sort((a, b) => Number(b.id === said) - Number(a.id === said)).slice(0, TALK_BACK.shown);
  return [...seen, ...some.map((x) => ({ text: x.text, intent: `yours:${id}:${x.id}` })),
    ...(notice || questionOf(id)?.when !== undefined ? [] : [{ text: DECLINE.text, intent: `yours:${id}:-` }])];
}

/** The question waiting on the player's answer, if there is one. */
export function waitingOn(state: DialogState | undefined): string | undefined {
  const first = state?.choices?.find((c) => c.intent.startsWith("yours:"));
  return first && first.intent.split(":")[1];
}

/** Something typed, taken as an answer. "+" is an answer of their own. */
export function answerFrom(id: string, text: string): string | undefined {
  if (/\?\s*$/.test(text)) return undefined;
  if (/\b(?:rather not|none of your|don't want to (?:say|talk)|not your business|private)\b/i.test(text)) return `yours:${id}:-`;
  const found = answersTo(id).find((x) => x.match?.test(text));
  if (found) return `yours:${id}:${found.id}`;
  return questionOf(id)?.own && text.trim().split(/\s+/).length > 1 ? `yours:${id}:+` : undefined;
}

const originOf = (npc: Entity) => (npc.attrs?.backstory as Backstory | undefined)?.past?.[0] ?? "";

/** What they make of it. Undefined `line` with `then` means the answer was itself a question. */
export function hearAnswer(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): { line: string; then?: string; warm: boolean } | undefined {
  const [, id = "", key = ""] = intent.split(":");
  const x = answersTo(id).find((a) => a.id === key);
  const talk = relationship(npc, p)?.talk;
  if (key === "-") return { line: fresh(s, p, npc, DECLINE.says), warm: false };
  if (key === "+") return { line: fresh(s, p, npc, questionOf(id)?.own ?? DECLINE.says), warm: true };
  if (!x) return undefined;
  if (talk?.yours?.[id]) talk.yours[id] = { at: now, is: x.id };
  if (x.fact) (p.attrs ??= {}).about = { ...aboutOf(p), [id]: x.id };
  s.touch(npc);
  s.touch(p);
  const origin = originOf(npc);
  const same = x.same && /^Was (?:a|an) .+ before the Collapse/i.test(origin) && x.match?.test(origin);
  return { line: x.says.length || same ? fresh(s, p, npc, same ? x.same! : x.says) : "", then: x.then, warm: true };
}

/** Another day, something you told them comes back up. Each thing once. */
export function recalled(s: AreaState, p: Entity, npc: Entity, now: number): string | undefined {
  if (attitudeOf(npc, p, now) === "hostile" || opinionOf(npc, p, now) <= TALK_POOL.cool) return undefined;
  const good = rememberedGood(s, p, npc, now);
  if (good) return good;
  for (const [id, y] of Object.entries(yoursOf(npc, p))) {
    const lines = y.is && !y.back && now - y.at >= TALK_BACK.recall ? answersTo(id).find((a) => a.id === y.is)?.later : undefined;
    if (!lines?.length) continue;
    y.back = true;
    s.touch(npc);
    return fresh(s, p, npc, lines);
  }
  return tipRecalled(s, p, npc, now);
}

/** "used to teach", "came from back east": what this player has told this person about themselves. */
export function toldThem(npc: Entity, p: Entity): string[] {
  return Object.entries(yoursOf(npc, p)).flatMap(([id, y]) => answersTo(id).find((a) => a.id === y.is)?.fact ?? []);
}

/** Which of their opening questions this was, if it was one. */
export function noticeOf(line: string | undefined): string | undefined {
  return line && Object.entries(NOTICES).find(([, lines]) => lines.includes(line))?.[0];
}

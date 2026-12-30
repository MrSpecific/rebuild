/**
 * What families say (kin.ts decides when). In every line:
 *
 *   {rel}   what the person it happened to is to whoever's speaking: "brother", "friend"
 *   {who}   what people call them: "a raider", "Mara". {that}: "that raider", "Mara"
 *   {he} {him} {his} {was}   their pronouns ({He} at the start of a sentence), and {v:is|are} for a verb that
 *           has to agree with them
 *   {subject} {their} {verb:is|are}   the speaker, in the parts that aren't speech
 *   {place} where it happened, {sum} an amount of money, {old} an older member of the same family
 *
 * Plain talk. Nobody makes speeches, nobody recites what they've heard, and nobody here is simply
 * in the right: a raider's sister knows what her brother did for a living.
 */
export type Temper = "soft" | "cold" | "fierce";
export type Wrong = "killed" | "hurt" | "robbed";
export type Right = "saved" | "patched" | "freed" | "helped" | "spared";

type ByTemper = Record<Temper, string[]>;

/** How they walk up to you. */
export const COMES: ByTemper = {
  soft: ["comes over, and takes a moment to start.", "has been watching you since you came in, and now {verb:comes|come} over."],
  cold: ["steps in front of you.", "puts down what {subject} {be} doing and comes over to you."],
  fierce: ["sees you, and comes straight across.", "gets in your way, close enough that you have to stop."],
};
export const COMES_GLAD = ["sees you and hurries over.", "looks at you, looks again, and comes over.", "waves you down."];

export const ACCUSE: Record<Wrong | "raider" | "named", ByTemper> = {
  killed: {
    soft: ["They told me it was you, over at {place}. That was my {rel}. I'd just like to know what happened.", "My {rel} died at {place}. People say you were there. Were you with {him}?"],
    cold: ["My {rel} went to {place} and didn't come back. People say you know why.", "I'm not here to fight you. I want to know why my {rel} is dead."],
    fierce: ["You killed my {rel}. At {place}. Look at me.", "I've been asking who killed my {rel}. Everyone gives me the same answer. You."],
  },
  raider: {
    soft: ["{He} robbed people. I know that. {He} {was} still my {rel}, and I heard it was you at {place}.", "You'll say {he} {was} a thief. {He} sent food home, every month. That was my {rel}, at {place}."],
    cold: ["I know what my {rel} did for a living. I want to hear how {he} died, and I want to hear it from you.", "{Who} at {place}. {He} had a name, and I'm who's left to use it. Did {he} give you a choice?"],
    fierce: ["That was my {rel} you left at {place}. I don't care what {he} {was}.", "{He} {was} going to come home after the winter. Then {he} met you, at {place}."],
  },
  named: {
    soft: ["{Who} nearly died. {He} won't say much about it, only that it was you.", "I sat with {who} until {he} could talk again. My own {rel}. Why would you do that to {him}?"],
    cold: ["You left {who} for dead. {He} pulled through, and not because of you. That's my {rel}.", "{Who} is my {rel}. {He} {v:is|are} on {his} feet again. I'd like to hear what you've got to say."],
    fierce: ["You did that to my {rel} and walked away from it. {Who} lived. You should be glad of that.", "{Who} got up again. If {he} hadn't, we wouldn't be talking."],
  },
  hurt: {
    soft: ["You hurt my {rel}. {He} can't sleep. Did {he} do something to you?", "My {rel} came back from {place} with {his} face all bruised, and told me it was you."],
    cold: ["Somebody knocked my {rel} about at {place}. It was you. I'd like to know what {he} did.", "My {rel} is walking with a stick because of you."],
    fierce: ["You laid hands on my {rel}. Try it with me.", "You like hitting people? You hit my {rel}, at {place}."],
  },
  robbed: {
    soft: ["My {rel} says you went through {his} things. {He} didn't have much to begin with.", "You stole from my {rel}. If you were hungry, you could have asked."],
    cold: ["You took something from my {rel}, over at {place}. I've come about that.", "My {rel} caught you with your hand in {his} bag. I'd like to settle it."],
    fierce: ["You stole from my {rel}. Did you think {he} had nobody?", "Thieves get found, you know. My {rel} pointed you out."],
  },
};

/** You walked off on them last time. */
export const AGAIN: ByTemper = {
  soft: ["You left before I'd finished. I still want to know about my {rel}."],
  cold: ["You walked away from me. I'm asking again about my {rel}."],
  fierce: ["You don't get to walk off. We were talking about my {rel}."],
};

/** They don't know it was you. */
export const SEEN = ["Have you been over by {place}? My {rel} went that way, and nobody's heard from {him} since.", "I'm looking for my {rel}. {He} {was} last at {place}. You look like you get around.",
  "Sorry to stop you. My {rel} was at {place}, and {he} should have been back by now. Did you see anybody?"];

/** You walk in on somebody whose family you killed, however it was left. */
export const GRIEF_RETURN = ["{npc} sees you, and stops talking.", "{npc} looks at you, then finds something else to look at.", "{npc} nods to you, without much in it.", "{npc} goes quiet until you've gone past."] as const;

/** You left before they'd had an answer. */
export const SEEN_AGAIN = ["Any sign of my {rel}? You went off before I could ask you properly.", "I'm still looking for my {rel}. If you know something, I'd sooner hear it."];

/** What you said turned out not to be true. */
export const CAUGHT: Record<"defend" | "never" | "found", string[]> = {
  defend: ["You told me {he} came at you first. I've talked to somebody who was there. That isn't what happened.", "I believed you about my {rel}. I'm not going to make that mistake twice."],
  never: ["You told me you hadn't seen my {rel}. Somebody saw you walk away from {place} that day.", "You looked at me and said you hadn't seen {him}. You'd killed {him}."],
  found: ["You said you found {him} like that. I went to {place} and talked to people. You didn't find {him}. You killed {him}.", "I thanked you. I thanked you, and it was you that killed {him}."],
};

export interface Say { text: string[] }
export const REPLIES = {
  defend: { killed: ["{He} came at me first.", "It was {him} or me."], hurt: ["{He} started it.", "I was defending myself."], robbed: ["{He} {v:has|have} the wrong person.", "It wasn't me."] },
  sorry: ["I'm sorry. I mean it.", "I did it, and I'm sorry.", "I'm sorry. I think about it."],
  pay: { killed: ["I can't undo it. Take {sum}, for whoever {he} {was} feeding.", "Take {sum}. It isn't enough. I know that."], named: ["Take {sum}, and give it to {him}.", "Here's {sum}, for what {he} went through."], less: ["Here's {sum}. Give it to {him}.", "Let me put it right. {sum}."] },
  owe: ["I don't have it on me. Give me a week and I'll bring you {sum}.", "Let me make it right. {sum}, inside a week."],
  dismiss: { raider: ["{He} chose that life.", "{He} robbed people for a living. What did you expect?"], killed: ["I don't answer to you.", "People die. Get used to it."], hurt: ["{He} had it coming.", "I'd do it again."], robbed: ["Tell {him} to hold on tighter next time.", "Then I needed it more."] },
  never: ["No. I haven't seen anybody.", "No. Sorry."],
  found: ["I found {him}. {He} {was} already dead. I'm sorry."],
  confess: ["It was me. I killed {him}.", "You should hear this from me. I killed {him}."],
  confessDefence: ["{He} attacked me, and I killed {him}.", "I met {him}. {He} came at me, and I killed {him}."],
  home: ["Go home. Your family's lost enough.", "Walk away. I don't want to do this twice."],
  fight: ["Come on, then.", "You're welcome to try."],
  how: { up: ["How {v:is|are} {he} doing?", "{V:Is|Are} {he} all right now?"] },
  welcome: ["Anyone would have done it.", "I'm glad I was there.", "You don't owe me anything."],
  worth: ["Is that worth anything to you?", "Times are hard. I wouldn't turn down some money."],
};

export const BELIEVED: ByTemper = {
  soft: ["I thought it might be something like that. {He} got frightened, and then {he} did stupid things. Thank you for telling me.", "All right. I believe you. I wish I didn't."],
  cold: ["That sounds like {him}. It doesn't make it any better. But I asked, and you answered.", "{He} never could walk away from a thing. All right. I won't come to you about it again."],
  fierce: ["I want to call you a liar. I knew {him} too well for that. Stay out of my way, and I'll stay out of yours.", "Damn {him}. I told {him}. I told {him} somebody would hit back."],
};
export const BELIEVED_LESS: ByTemper = {
  soft: ["Oh. {He} didn't tell me that part.", "I see. I'll have to talk to {him}."],
  cold: ["{He} left that out. All right.", "Then I've heard half the story. I'll go and get the other half."],
  fierce: ["If that's true, {he} and I are going to have words. If it isn't, you and I are.", "Hm. {He} {v:does|do} have a mouth on {him}. Fine."],
};
export const DOUBTED: ByTemper = {
  soft: ["I'd like to believe that. I don't think I do.", "That doesn't sound like {him}."],
  cold: ["No. I've known {him} all my life, and you for a minute.", "That's not what other people say."],
  fierce: ["Don't you lie to me about {him}.", "Liar."],
};
export const FORGIVEN: Record<"dead" | "alive", ByTemper> = {
  dead: {
    soft: ["Thank you for saying it. Most people wouldn't. I don't want to see you for a while.", "I don't know what to do with that. But I'd rather have it than not."],
    cold: ["You owned up to it. I'll leave it there. Don't ask me for more than that."],
    fierce: ["Fine. You said it to my face. Now go."],
  },
  alive: {
    soft: ["All right. Tell {him} that yourself, when you see {him}.", "Thank you. I'll tell {him} you said so."],
    cold: ["I'll pass it on. Whether {he} {v:takes|take} it is up to {him}.", "Good. Then we don't need to talk about it again."],
    fierce: ["You'd better be. If it happens again I won't come to talk.", "Fine. Once. You get this once."],
  },
};
export const NOT_ENOUGH: ByTemper = {
  soft: ["I know you are. {He} looked after us, though, and now nobody does."],
  cold: ["Sorry doesn't put food on the table. {He} did.", "I'm sure you are. It doesn't change anything here."],
  fierce: ["Sorry? {He} {v:is|are} in the ground, and you're sorry?", "I didn't walk all this way for sorry."],
};
export const PAID: Record<"dead" | "alive", string[]> = {
  dead: ["It doesn't make us even. It'll keep the children fed till spring. We're done, you and me.", "I don't want your money. I'm taking it anyway. There's {his} rent, and there's the winter.", "All right. {He}'d have laughed at that, you know. {He} never had that much at once in {his} life."],
  alive: ["That's fair. I'll see {he} {v:gets|get} it.", "All right. That settles it, as far as I'm concerned.", "I didn't think you would. Thank you."],
};
export const OWED = ["A week, then. I'll be counting the days.", "All right. A week. If you don't come, I'll know what your word is worth.", "People say that, and then they move on. Don't."];
export const PAID_LATE = ["You came back. I'd started to think you wouldn't. We're done now, you and me.", "That's all of it. I won't say thank you. But I'll stop asking about you."];
export const NEVER_PAID = ["A week, you said. I should have known what you were the first time.", "You couldn't even keep your word about that. Fine. I'll tell the rest of the family."];
export const DISMISSED: Record<"cold" | "feud", ByTemper> = {
  cold: {
    soft: ["I see. I'm sorry I asked.", "{He} had people who loved {him}. I wanted you to know that. That's all."],
    cold: ["Then I know what you are. So will everybody else.", "Right. I won't forget that you said that."],
    fierce: ["You'd better hope I never catch you on your own.", "Say that again when there's nobody here to stop me."],
  },
  feud: {
    soft: ["I didn't want to tell the others where you were. I think I will, now."],
    cold: ["There are more of us than me, you know. I'd have told them to leave it. Not now.", "I wanted a reason to let this go. You had one chance to give me one."],
    fierce: ["You'll see us again. Not here, and not to talk.", "Our {old} said talking to you was a waste of time. I'll tell them they were right."],
  },
};
export const SETTLE_NOW = ["Then we'll finish it here.", "All right. Then I'm done talking too."];
export const NEVER_SEEN = ["All right. If you do hear anything, I'm usually about here.", "Thank you anyway. {He}'ll turn up. {He} always {v:does|do}."];
export const FOUND_DEAD = ["Oh. I think I knew. Thank you for telling me. Nobody else would have.", "Was it quick? No. Don't tell me. Thank you for not leaving {him} for a stranger to find."];
export const CONFESSED: ByTemper = {
  soft: ["You... why would you tell me that?", "I don't understand. Why?"],
  cold: ["You needn't have told me that. So why did you?", "I'd never have known. Give me a reason. Any reason."],
  fierce: ["Say that again.", "You stood there and let me ask."],
};

/** Somebody who has come looking for you, out on the road. */
export const FOUND_YOU: Record<"first" | "after" | "last" | "alive", string[]> = {
  first: ["It's you. I've had your description in my head for days. {He} {was} my {rel}. {Who}, at {place}.", "You don't know me. You knew my {rel}. You killed {him} at {place}."],
  after: ["We sent somebody to talk to you, and you wouldn't hear it. {He} {was} my {rel} too.", "I'm the other one. My {rel} is dead, and you wouldn't even say sorry for it."],
  last: ["First my {rel}, and then the one who went after you for it. There's only me now. Was it worth it?", "You've buried two of us. I'm not leaving here until this is finished, whichever way it goes."],
  alive: ["{Who} would tell me not to do this. I didn't ask {him}. You remember {him}, at {place}?", "You hurt my {rel}, and when somebody asked you about it you didn't care. I'm not here to ask."],
};
export const STANDS_DOWN: Record<"defend" | "pay" | "home", string[]> = {
  defend: ["{Subject} {verb:lowers|lower} {their} hands, slowly. \"I walked here so sure of it.\"", "\"{He} told us {he} {was} done with all that. {He} promised us.\""],
  pay: ["\"I came here to kill you, and I'm taking your money. God.\"", "\"That's the winter, then. That's what {he} {v:comes|come} to.\""],
  home: ["\"My mother said the same thing. She said come home.\"", "\"I don't even know how to do this. All right. All right.\""],
};
export const COMES_AT_YOU = ["No more talking.", "You've had long enough.", "That's for my {rel}."];
export const AVENGED = ["\"That was for my {rel}.\" {Subject} {verb:stands|stand} over you a moment longer, and then {verb:walks|walk} away.", "\"There. It's done.\" {Subject} {verb:doesn't|don't} sound as though it helped."];
export const LET_LIVE = ["\"You could have killed me too.\" {Subject} {verb:wipes|wipe} {their} mouth. \"I'll tell them it's finished. I'll tell them I said so.\"", "\"Why didn't you?\" {Subject} {verb:doesn't|don't} wait for the answer. \"I'm going home.\""];

export const THANKS: Record<Exclude<Right, "spared"> | "raider" | "spared", string[]> = {
  saved: ["You're the one who stepped in at {place}. That was my {rel}. I'd have lost {him}.", "My {rel} is alive because of you. I've been hoping I'd run into you."],
  patched: ["You patched up my {rel}, over at {place}. I wanted to thank you myself.", "Somebody stopped and bandaged my {rel} when they could have walked past. That was you, wasn't it?"],
  freed: ["You cut my {rel} loose at {place}. We'd all but given up on {him}.", "It was you that let my {rel} go. I don't know what they'd have done with {him}."],
  helped: ["{Who} is my {rel}. {He} told me what you did for {him}.", "You helped {who} out. {He} would never say so, but {he} needed it."],
  spared: ["My {rel} came home. {He} went for you, and you let {him} up again.", "You could have killed my {rel} at {place}, and nobody would have blamed you. {He} came home instead."],
  raider: ["My {rel} runs with bad people, and you still stopped and saw to {him}. I don't know many who would.", "I know what {he} {v:is|are}. You helped {him} anyway. {He} {v:is|are} my {rel}, so thank you."],
};
export const HOW_THEY_ARE = ["On {his} feet, and complaining about it. That's how I know {he}'ll be all right.", "Better. {He} {v:asks|ask} about you, now and then.", "Quieter than {he} used to be. But {he} {v:is|are} eating."];
export const MODEST = ["No. They wouldn't have. I'll find a way to pay you back.", "Plenty of people walked past. I won't forget that you didn't.", "Well, it was you that did. I owe you for it."];
export const WORTH_IT = ["Oh. Yes, I suppose that's fair. Here. It's what I've got on me.", "I'd have given it to you anyway. Here."];

/** Later on, when you ask. */
export const LATER = {
  dead: { ask: ["How have you been, since your {rel}?", "I've been thinking about your {rel}."], says: ["I still set out two cups. Every morning. Then I put one back.", "Some days I go an hour without thinking about it. Then I feel bad about the hour.", "You're a strange person to be asking. But nobody else does. I'm all right. Thank you."] },
  alive: { ask: ["How's your {rel}?", "Is your {rel} keeping well?"], says: ["Well enough. {He} {v:talks|talk} about moving on, and then {he} never {v:does|do}.", "Much the same. I see {him} most weeks. We mostly argue.", "Better than me. I'll say you asked. {He}'ll like that."] },
};

/** Other people have heard them asking. */
export const ASKING = {
  dead: ["There's somebody going round asking about {that}, over at {place}. Family, by the sound of it. I didn't tell them anything.", "Somebody was in here looking for whoever killed {that}. They weren't shouting. That's what worried me.", "{That} had a {rel}, you know. I only found that out this week."],
  unknown: ["There's somebody asking everyone if they've seen their {rel}. Last heard of at {place}. I didn't know what to say.", "A person came through looking for their {rel}. They had a drawing. It wasn't a good drawing."],
  alive: ["{That} has family, and they've been asking what you look like.", "Somebody's {rel} is unhappy with you. That's all I'll say."],
  good: ["Somebody was in asking after you. Smiling, for once. Something about their {rel}."],
};

// ---------- What you did for them, or to them ----------

export const RESCUED = ["\"I thought that was it for me.\" It takes {object} a moment to stop shaking. \"Thank you. I mean it.\"", "\"You didn't have to get into that.\" {Subject} {verb:looks|look} at who's on the ground, and then at you. \"I owe you.\"", "\"I don't know why you did that. I'm glad you did.\"", "{Subject} {verb:gets|get} {their} breath back. \"Nobody does that. Nobody stops. Thank you.\""];
export const MERCY = {
  leaves: ["gets up and looks at you, and then at {their} hands. \"You could have finished it.\" {Subject} {verb:keeps|keep} {their} distance after that.", "sits up slowly. \"I'd have killed you,\" {subject} {verb:says|say}. \"I want you to know that.\" {Subject} {verb:doesn't|don't} come at you again.", "feels for {their} teeth with {their} tongue. \"All right,\" {subject} {verb:says|say}. \"All right. We're done.\""],
  again: ["gets up, sees you, and hasn't learned a thing.", "spits blood. \"You should have finished it.\""],
};

/** The next time you talk, once each. */
export const REMEMBERS: Record<"saved" | "spared" | "patched" | "freed", string[]> = {
  saved: ["I keep thinking about that day. If you'd walked on, I wouldn't be here to think about it.", "I told some people what you did for me. They didn't believe me."],
  spared: ["You had me on the ground, and you let me get up. I've been trying to work out why.", "I haven't gone for anybody since. I don't know if that's you, or if I'm getting old."],
  patched: ["That bandage held. I wanted you to know.", "It's healed up well, what you did for me. It only aches when it rains."],
  freed: ["I still can't stand anything round my wrists. But I'm not tied to anything. That was you."],
};

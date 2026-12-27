import { personalStory as story } from "./personal-story";
import { DOT_REST_STOP } from "./quiet-places";

export const REMY_PERSONAL = [story({
  id: "remy_tomatoes", kind: "likes", subject: "Remy's tomato plants",
  question: "Do the tomatoes do well aboard?",
  opening: "They do better when I stop moving the box. I was following the sun round the deck. Someone pointed out I was also following everyone who needed to walk past.",
  listen: ["Where did you end up putting them?", "Here. Good light for part of the day, and nobody has to step over them. I still turn the box. A little. The plants are probably tired of being inspected."],
  differ: ["I'd give them the best light, even if they were in the way.", "I thought that too, until I nearly lost the whole box to somebody carrying blankets. They couldn't see it. Entirely my fault."],
  thanks: "You can have a look. Looking has caused fewer problems than my helping.",
  follow: { id: "first", ask: "Who gets the first ripe tomato?", reply: "I'd like to say I have a fair system. I mostly want to eat it standing here before anybody asks me to divide it.",
    next: ["Would you feel bad about that?", "A little. Then I'd save the next one for someone else. Five sisters. I know the arithmetic of cutting things into pieces too small to taste."],
    responses: [["I'd let you have the first one.", "Thank you. I'll try not to look too pleased when it happens.", 1, "first"], ["I'd still share it.", "You'd fit in with my sisters. I'd have to hide in the kitchen again.", 0, "share"]],
  },
})];

export const ITZEL_PERSONAL = [story({
  id: "itzel_shade", kind: "values", subject: "Itzel taking a proper break",
  question: "Do people leave you alone when you take a break?",
  opening: "They're getting better. I had to stop saying just a quick look every time someone brought me a part. Apparently I was the main problem.",
  listen: ["How do you make yourself stop?", "Close the notebook. Put the tools away. If I sit with a wrench in my hand, everyone assumes I'm available. Fair enough. I would too."],
  differ: ["I'd rather finish the job before resting.", "So would I. Eleven trucks are very good at making sure there's always one more job."],
  thanks: "You can stay. A conversation isn't another inspection.",
  follow: { id: "plants", ask: "What do you think about when you're off duty?", reply: "My plants in Torreón. My friend sends advice addressed to the pots, as if I'm only forwarding the letters. Apparently the one I thought was doing well had been asking for a bigger pot for years.",
    next: ["Will you take her advice when you get back?", "Absolutely. Then she'll have to find something else to complain about. I expect she's already preparing."],
    responses: [["It sounds like she knows you well.", "Well enough to tell me about the plants before asking anything difficult.", 1, "friend"], ["I'd want news of home before plant advice.", "The advice is news of home. She's still herself. I like knowing that.", 0, "news"]],
  },
})];

export const ADELAIDE_PERSONAL = [story({
  id: "adelaide_ink", kind: "likes", subject: "Adelaide's violet ink",
  question: "Why violet ink in particular?",
  opening: "Because I like it. I can supply a more official explanation if you need one, but that is the honest answer.",
  listen: ["Have you always used it?", "Only for my own notes, once. Official business was black. I used to look forward to writing the shopping list. It was a very pretty list of potatoes."],
  differ: ["I'd use whatever made the clearest mark.", "So would I for an address. There can still be a violet line underneath it."],
  thanks: "One is allowed a preference, even behind a counter.",
  follow: { id: "flourish", ask: "Do you like fancy handwriting too?", reply: "When I can read it. Some of those wedding envelopes had magnificent loops and no discernible street number.",
    next: ["Would you rather receive something plain?", "Plain is perfectly welcome. I like seeing a little of the person in it, however they write."],
    responses: [["Mine would be plain and readable.", "Then I should be very pleased to sort it.", 1, "plain"], ["I'd add a little drawing in the corner.", "Leave room for the stamp. Otherwise I approve.", 1, "drawing"]],
  },
}), story({
  id: "adelaide_drafts", kind: "dislikes", subject: "starting a letter over",
  question: "Do you ever start a letter over?",
  opening: "More often than I would like. Usually because I've spent too long on the first sentence.",
  continues: { topic: "adelaide_ink", path: "flourish", openings: {
    plain: "Plain and readable, you said. I ought to borrow that approach. I can spend half a sheet trying to sound less stiff than Dear Sir.",
    drawing: "You'd put a drawing in the corner. I might try that. Give myself something to do before confronting the first sentence.",
  } },
  listen: ["Does the second draft come out better?", "Not always. Sometimes I copy the first sentence back from the sheet I discarded. Then I fold that sheet very small so I don't have to look at it."],
  differ: ["I'd send the first version.", "I admire that. From a safe distance, with a spare sheet beside me."],
  thanks: "Please don't tell anyone I have trouble addressing an envelope. It would ruin a perfectly useful reputation.",
  follow: { id: "crossout", ask: "Would you mind receiving a letter with things crossed out?", reply: "Not at all. Unless the address was among them. I am considerably more sensible about other people's letters.",
    next: ["Could you be that forgiving with your own?", "Perhaps. I'd still draw one neat line through the mistake. I must be allowed that much."],
    responses: [["One neat line sounds fair.", "A reasonable compromise. I shall try to remember I agreed to it.", 1, "line"], ["I'd probably rewrite it too.", "Then we should not sit together. We'd use up the stationery encouraging each other.", 0, "rewrite"]],
  },
})];

export const DELIA_PERSONAL = [story({
  id: "delia_breaks", kind: "values", subject: "taking turns at the counting window",
  question: "Do you let someone take over while you have a break?",
  opening: "My cousins. I tell them where I am in the count, then try very hard not to stand behind them clicking an imaginary counter.",
  listen: ["Do they notice you doing it?", "Of course. One handed me a cup with both hands so I'd have to let go of the counter. Didn't say a word. Very pleased with himself."],
  differ: ["I'd want to check the numbers myself.", "We compare notes. That's different from hovering over someone's shoulder while they do the work I asked them to do."],
  thanks: "You're welcome to stand here. Just let me finish a count before asking the next thing.",
  follow: { id: "cup", ask: "Did you drink the tea?", reply: "Every drop. It was good. I told him so. Then he offered to take over again the next morning, which was clearly his plan all along.",
    next: ["Did you let him?", "Yes. Went outside and stretched my legs. Came back before I'd meant to. I'll do better next time."],
    responses: [["It takes practice to leave a job to someone else.", "Apparently. Annoying to find I need practice at sitting down.", 1, "practice"], ["I'd enjoy the time off straight away.", "Then you've got a useful skill I haven't learned yet.", 0, "rest"]],
  },
})];

export const HESTER_PERSONAL = [story({
  id: "hester_margins", kind: "likes", subject: "the ordinary notes in Hester's logbook",
  question: "Is the operator's notebook all measurements?",
  opening: "Mostly. Then there's a shopping list in the middle of November. Onions. Bootlaces. Something that might be soap. He wrote much more clearly about the water.",
  listen: ["Do you put things like that in your notes?", "Weather, levels, what I changed. And what I had for supper, once. Read it back and felt ridiculous. Left it there anyway."],
  differ: ["I'd keep the personal things in another book.", "So would I, if I could keep track of two books. This one's tied to me. That helps."],
  thanks: "No, you can't judge the supper. It was what I had.",
  follow: { id: "notes", ask: "Would you want the next keeper to read your supper notes?", reply: "I'd want them to read the levels first. After that they can find out how often I burned the onions.",
    next: ["What would you want them to write?", "Enough that the person after them can follow it. Could include a complaint. Ames complained about his boots for three pages. I understood those pages perfectly."],
    responses: [["I'd leave the ordinary details in.", "Good. Somebody might enjoy finding them. I did.", 1, "ordinary"], ["I'd stick to the measurements.", "Nothing wrong with that. Put the date on every page and I'll be satisfied.", 0, "measurements"]],
  },
}), story({
  id: "hester_corrections", kind: "values", subject: "correcting the weir log",
  question: "What do you do when you write a reading down wrong?",
  opening: "Cross it out so you can still read it. Put the correction beside it. No point making the next person wonder which number I meant.",
  continues: { topic: "hester_margins", path: "notes", openings: {
    ordinary: "You'd leave the ordinary bits in. Here's another bit I leave: my mistakes. One line through the wrong number, right one beside it. You can see what happened.",
    measurements: "You'd stick to measurements. Then you'd notice the crossed-out ones. I leave those readable too. Otherwise the page looks more certain than I was.",
  } },
  listen: ["Does the old notebook have corrections?", "Plenty. I was relieved. For the first few pages I thought Ames had never written a wrong number in his life. Turned out he just started a fresh book that spring."],
  differ: ["I'd rather copy out a clean page.", "Fine, if you keep the old one. I want to know which reading changed, not just admire your handwriting."],
  thanks: "That's the whole method. I'd show you, but my hands are wet.",
  follow: { id: "pencil", ask: "Do you write in pencil, then?", reply: "Yes. Tie it on too. Looks foolish until somebody else drops theirs in the water.",
    next: ["Does the string get in your way?", "Constantly. Made it long enough to reach the page, which also makes it long enough to reach every handle within arm's length."],
    responses: [["I'd still rather have it tied on.", "So would I. We can look foolish together.", 1, "tied"], ["I'd keep a spare in my pocket.", "I did. Lost that one bending over to find the first.", 0, "spare"]],
  },
})];

export const DOT_PERSONAL = [DOT_REST_STOP, story({
  id: "dot_reviews", kind: "likes", subject: "Dot's guest reviews",
  question: "Do people still leave you reviews?",
  opening: "On paper, sometimes. A man wrote pleasant stay, very loud frog. Four stars. I told him the frog wasn't on the payroll.",
  listen: ["Did he change the review?", "Added excellent management response. Still four stars. I kept it behind the desk for a week before I could read it without wanting to find him."],
  differ: ["Four stars sounds pretty good to me.", "It is. That's the irritating part. A perfectly fair review and here I am telling strangers about the frog."],
  thanks: "No need to write anything yourself. Unless it's nice. Then there's paper.",
  follow: { id: "bad", ask: "Have you ever agreed with a bad review?", reply: "One said I talked too much at breakfast. I wrote a reply explaining exactly why I'd been talking. Halfway down the page I saw the problem.",
    next: ["Did you give them the reply?", "No. Offered more tea, then stopped talking long enough for them to say yes. We managed very well after that."],
    responses: [["I'd appreciate being left to wake up first.", "Fair enough. Give me a little wave when you're ready for the news.", 1, "quiet"], ["I'd enjoy the breakfast conversation.", "Then sit near the desk. I'll try to leave you room to get a word in.", 1, "company"]],
  },
})];

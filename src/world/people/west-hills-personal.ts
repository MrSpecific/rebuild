import { personalStory as story } from "./personal-story";

export const AMOS_PERSONAL = [story({
  id: "amos_letters", kind: "values", subject: "the names on Amos's tags",
  question: "Do you ask people how to spell the names?",
  opening: "Every time. Even Smith. Especially Smith, if I reckon I know better. Once a letter's in the tin, it's in there. Better to ask twice than send somebody home with the wrong name.",
  listen: ["What if they aren't sure themselves?", "We leave a space. Or use what they called each other. Had a man bring me three spellings on three scraps of paper. I told him the tree could wait."],
  differ: ["I'd worry more about the tree surviving.", "So do I. That's why I water it. Doesn't keep me from checking the letters while I'm sitting down."],
  thanks: "Folks have usually had enough things decided for them by the time they get here.",
  resume: "The tags. Yes. What did you want to know?",
  follow: [
    { id: "readback", ask: "Do you read it back before you stamp it?", reply: "If they want. Some want to hear it. Some have been saying it all the way up the hill and would rather I got on with the work.",
      next: ["Would you ask me first?", "I would. Read it aloud, or let you check it on the paper?"],
      responses: [
        ["Let me see it written first.", "All right. Pencil first, hammer after.", 1, "paper", "You'd want to see the name on paper first. I've remembered. Was there something else about the tags?"],
        ["I'd like to hear it aloud.", "Then I'd read it slowly. You stop me if it doesn't sound right.", 1, "aloud", "You said you'd like to hear the name. A voice does something paper doesn't. What else were you wondering?"],
      ],
    },
    { id: "mistakes", ask: "What happens to a tag when you make a mistake?", reply: "Turn it over for practice. Not for somebody else's name. Sometimes the old letters show through and you can't read either side properly.",
      next: ["You still practice?", "My hand gets tired. An M starts leaning like it needs a chair. I try a few on scrap before I blame the hammer."],
      responses: [["I'd stop and give my hand a rest.", "That's the sensible answer. Takes me a while to arrive at it.", 1, "rest"], ["I'd keep the practice pieces.", "I do. They make a fine collection of things nearly spelled correctly.", 0, "keep"]],
    },
  ],
})];

export const CAROL_PERSONAL = [story({
  id: "carol_supper", kind: "likes", subject: "Carol's supper on the platform",
  question: "Do you get tired of cooking the same supper?",
  opening: "I get tired of washing the same pan. Supper can vary. Cultivated mushrooms, barley, a leek if I have one. It smells quite grand for something eaten beside a stationary train.",
  listen: ["How do you make it?", "Mushroom barley pot. Cultivated mushrooms, barley grits, one leek and filtered water. Simmer until the barley is tender. Two bowls. The second is the important one; it means I needn't start again immediately."],
  differ: ["I'd rather eat something quick and get moving.", "Perfectly reasonable. My train is unlikely to leave without me."],
  thanks: "If you try it, use 'cook mushroom barley pot' by a fire. The recipe book has the quantities if you forget.",
  resume: "Supper. Yes. Easier to discuss than the timetable, these days.",
  follow: [
    { id: "texture", ask: "Do you like the barley soft?", reply: "Soft, but still barley. There is a point where everything becomes one beige decision. I try to stop before that.",
      next: ["What would you change for a guest?", "I'd ask whether they wanted a bowl to eat with a spoon or something they could sip. Which would you choose?"],
      responses: [
        ["Something thick enough for a spoon.", "Then the barley pot suits you. Let it stand a moment before eating.", 1, "thick", "You wanted the thicker supper. I remember. Anything else you wanted to ask about my platform kitchen?"],
        ["I'd prefer a light broth.", "Meat leek broth, then: cooked meat, a leek and filtered water. Nothing clever. Quite good when you don't want much chewing.", 1, "broth", "You said you'd prefer broth. A sensible choice when supper feels like another job. What else were you wondering?"],
      ],
    },
    { id: "mushrooms", ask: "Can I use the pale mushrooms I find outside?", reply: "Not in my recipe. I mean cultivated mushrooms from a tended bed. Pale is a color, not a recommendation. I keep the unidentified ones separate.",
      next: ["Where would I get the cooking kind?", "Ask a food trader for cultivated mushrooms. Or oyster mushrooms; that's the same packet. Stock varies. Check what they're actually carrying before planning supper."],
      responses: [["I'll check the packet before I buy it.", "Good. Saves having a very interesting evening for the wrong reason.", 1, "check"], ["I'll make something else with the barley.", "Leek barley soup is good. Leek, barley grits, onion, filtered water. You haven't wasted your shopping.", 0, "soup"]],
    },
  ],
})];

export const CLEMENTINE_PERSONAL = [story({
  id: "clementine_quiet", kind: "values", subject: "conversation in Clementine's chair",
  question: "Does everyone who sits down have to talk?",
  opening: "Good heavens, no. Some people sit down because they've had enough conversation for a week. I can work around a quiet head. It's the people who nod while I'm doing their fringe that worry me.",
  listen: ["How can you tell when someone wants quiet?", "I ask. Very advanced technique. Then I try not to take it personally when the answer is yes."],
  differ: ["I'd feel awkward sitting there without saying anything.", "Then talk. You don't have to earn the silence, and you don't have to use it."],
  thanks: "A chair ought to be somewhere you can put a few things down.",
  resume: "We were talking about what people want from the chair. Besides a reasonably straight fringe.",
  follow: [
    { id: "company", ask: "What would you ask me?", reply: "Company or quiet today? Either answer's useful. I can ask again another day; people do change their minds.",
      next: ["And if I wanted company without talking about myself?", "Then I could tell you about the scissors. Or the broom. I've known the broom longer. Would that suit you, or would you rather have the quiet?"],
      responses: [
        ["Tell me about something ordinary.", "The broom has had three handles. Every time I replace one, somebody asks if I bought a new broom. Apparently I run a philosophy salon.", 1, "ordinary", "Last time you wanted something ordinary to talk about. The broom remains available as a subject. Or did you have a question?"],
        ["I'd take the quiet today.", "Of course. You can start us talking again whenever you like.", 1, "quiet", "You wanted quiet last time. I'm happy to answer now, if there's something on your mind."],
      ],
    },
    { id: "mirror", ask: "Why do you sometimes turn the mirror away?", reply: "Because watching every snip makes some people miserable. Others want to see exactly what's happening. The mirror turns both ways. Remarkable piece of equipment.",
      next: ["Do people ever dislike the result?", "Yes. Then I ask which bit. 'I hate it' is quite hard to trim; 'too heavy over the ears' gives me somewhere to start."],
      responses: [["I'd want to watch as you worked.", "Then I'd keep the mirror where you could see it. Saves surprises at the end.", 1, "watch"], ["I'd rather wait until you were finished.", "Then you could inspect the ceiling. I can't promise it's flattering either.", 0, "wait"]],
    },
  ],
}), story({
  id: "clementine_pond", kind: "history", subject: "Clementine's walk after closing", place: "pdx_tanner_springs",
  question: "Where do you go when you want someone else to do the talking?",
  opening: "Tanner Springs Park. I like standing by the water without having to find out what anyone wants done at the back. Some evenings I don't feel like being useful.",
  continues: { topic: "clementine_quiet", path: "company", openings: {
    ordinary: "You wanted something ordinary to talk about. My walk to Tanner Springs Park is about as ordinary as I get. I look at the water. Sometimes that's the whole outing.",
    quiet: "You wanted quiet last time. When I want it, I walk to Tanner Springs Park and stand by the water. No appointments, no need to make somebody comfortable.",
  } },
  listen: ["Do you leave the scissors behind?", "Now I do. I once caught myself offering to tidy somebody's neckline on my evening off. They hadn't even asked."],
  differ: ["I'd still take them, just in case.", "That's how I talked myself into it. A very respectable way of never stopping work."],
  thanks: "Tanner Springs. I can show you the way. Whether it's quiet when you get there is another matter.",
  follow: { id: "return", ask: "Is it hard to go back?", reply: "Usually it's easier after the walk. I like my work. I just need to remember that liking it doesn't oblige me to do it every minute.",
    next: ["Do you manage to remember?", "On a good evening. On a bad one I count haircuts all the way to the water. Then I have to stay a little longer."],
    responses: [["I'd probably count my unfinished jobs too.", "Then we'd make terrible company for five minutes, and perhaps quite pleasant company after that.", 1, "jobs"], ["I'd try to notice something along the way.", "That's a good idea. Something that doesn't need fixing, preferably.", 1, "notice"]],
  },
})];

import { personalStory as story } from "./personal-story";

export const DIZZY_PERSONAL = [story({
  id: "dizzy_advice", kind: "values", subject: "when Dizzy offers advice",
  question: "Do you give everyone who comes here a lesson?",
  opening: "Used to. Somebody would roll six feet and I'd have three suggestions. One kid asked if I could watch without narrating. Fair question. Harder than it sounds.",
  listen: ["Did you manage it?", "Sat on my hands. Literally. Kept wanting to point at his feet. He worked it out, then asked me about the bit he couldn't do. Much better lesson."],
  differ: ["I'd rather hear what I'm doing wrong straight away.", "Tell me that and I'll oblige. I'm trying to stop assuming everyone came here to hear me talk."],
  thanks: "See? Asked one question and got the whole afternoon out of me.",
  resume: "We were talking about my terrible habit of coaching people who haven't asked. Still got questions about that?",
  follow: [
    { id: "advice", ask: "What if you can see someone's getting frustrated?",
      reply: "Ask if they want a suggestion. Sometimes they want a go without an audience. Sometimes they want me to admit I couldn't do it either.",
      next: ["Would you admit that?", "Gladly. I've got a large selection of things I can't do. What would you want: a pointer, or a bit of space?"],
      responses: [
        ["Ask before giving me pointers.", "Easy enough. You'll have to answer before I get excited and start demonstrating.", 1, "ask", "You wanted me to ask before offering pointers. I can remember that. What else were you wondering about the park?"],
        ["I'd rather work it out quietly.", "All right. I'll keep the advice to myself until you ask.", 1, "quiet", "You'd rather work it out quietly. Understood. Talking about the park doesn't sign you up for a lesson."],
      ],
    },
    { id: "broom", ask: "Do you really make everybody sweep?",
      reply: "Everybody who can. Someone with a bad wrist sorted the bits of glass into a tin. Someone else kept people clear while we worked. Doesn't have to be the same job.",
      next: ["What if someone only wants to sit and watch?", "They can sit. I started this rule to keep the place usable, not to interview people about their wrists. There's always tomorrow's mess."],
      responses: [["I'd ask what needs doing first.", "Good. Sometimes it's holding a bag open. Not glamorous, but very welcome.", 1, "ask"], ["I'd probably just pick up a broom.", "Then check nobody's standing downwind. That's the lesson I give for free.", 0, "broom"]],
    },
  ],
}), story({
  id: "dizzy_riverwalk", kind: "history", subject: "Dizzy's walk away from the bowls", place: "pdx_esplanade",
  question: "Where do you go when you want a break from the park?",
  opening: "The Eastbank Esplanade. I walk along the river and carry the board. Otherwise I start studying every slope and spend the whole break thinking about concrete.",
  continues: { topic: "dizzy_advice", path: "advice", openings: {
    ask: "You said to ask before giving advice. I take that rule for a walk on the Eastbank Esplanade. Carry the board, watch the river, leave everyone else's feet alone.",
    quiet: "You said you'd rather work things out quietly. I go to the Eastbank Esplanade for that. Walk beside the river with the board under my arm. Nobody needs a lesson from me there.",
  } },
  listen: ["Why take the board if you aren't riding it?", "Habit. Same reason I check my pockets for keys to a door that isn't there. At least the board still has a use."],
  differ: ["I'd leave it behind for a proper break.", "I've tried. Got halfway down the path and thought I'd lost it. Spent the rest of the walk arguing with myself."],
  thanks: "Eastbank Esplanade. You don't need a board, or an explanation for taking a walk.",
  follow: { id: "return", ask: "Does the walk help with the knees?", reply: "Some days. Mostly it helps with being cross about the knees. I miss doing things without planning how I'll stand up afterward.",
    next: ["Do you still enjoy skating?", "Yes. That's what catches me out. A good turn still feels good. Then I get ambitious and have to remember how old I am again."],
    responses: [["I'd take the good turn.", "Me too. Trying to let one be enough for the evening.", 1, "turn"], ["I'd rather watch for a while.", "There's plenty to watch. You can tell me when I start getting ambitious.", 0, "watch"]],
  },
})];

export const KOFI_PERSONAL = [story({
  id: "kofi_labels", kind: "dislikes", subject: "Kofi's labels for unfinished work",
  question: "Do you label all those loose parts?",
  opening: "The ones I haven't tested. I used to put them in a separate pile. Then I'd move the pile to make room for another pile. Very sophisticated system. Absolutely useless by supper.",
  listen: ["What do the labels say?", "Tested. Not tested. Find out why this got hot. That last one is a whole category now. I write the date too, when I can remember what day it is."],
  differ: ["I'd trust myself to remember which pile was which.", "So did I. Excellent memory for where a thing used to be. Much less use after I'd tidied up."],
  thanks: "You can laugh at the labels. Please leave them attached.",
  resume: "The labels, yes. I can explain those without making you pedal anything.",
  follow: [
    { id: "help", ask: "Is it awkward when someone offers to help?", reply: "Only when I say yes before explaining the job. Had a volunteer sort every screw by length. Beautiful work. I needed them kept with the parts they'd come out of.",
      next: ["Did you tell them they'd done it wrong?", "I told them I'd asked badly. Then we sorted it out together. Would you want the whole explanation first, or one job at a time?"],
      responses: [
        ["Give me one clear job at a time.", "That I can do. If I start explaining three jobs, stop me at the first one.", 1, "one", "One clear job at a time, you said. I could do with remembering that when I write my own list. What else were you wondering?"],
        ["I'd like to understand the whole thing first.", "Fair. Tell me when I've stopped explaining and started enjoying the sound of myself.", 1, "whole", "You wanted the whole explanation before starting. I can go over the parts again if that's what you came back to ask."],
      ],
    },
    { id: "mistake", ask: "Do you keep a record of things that don't work?", reply: "Yes. Bad drawings, mostly. A drawing doesn't let me pretend I'd meant to connect it a different way all along.",
      next: ["Do you show those to anybody?", "If they're trying the same thing. Takes less time than watching someone make my mistake while I decide whether to mention it."],
      responses: [["I'd rather see the failed attempts too.", "Good. You'll get a rather substantial reading pile.", 1, "failures"], ["I'd start with the working version.", "Sensible. I'll keep the other pages in case you need to know why a bit is awkward.", 0, "working"]],
    },
  ],
})];

export const MARGUERITE_PERSONAL = [story({
  id: "marguerite_rowing", kind: "likes", subject: "rowing before it became Marguerite's work",
  question: "Did you enjoy teaching people to row?",
  opening: "Very much. Especially the ones who came because a friend had persuaded them. They were usually honest about being nervous. The confident ones made me do more swimming.",
  listen: ["What did you teach first?", "How to sit still while someone else got in. They wanted to start with the oars. We spent a surprising amount of the first morning learning to wait."],
  differ: ["I'd want to get moving straight away.", "Most people did. I liked that. I just wanted them all inside the boat first."],
  thanks: "It's nice to be asked about those mornings.",
  resume: "The rowing lessons. Yes, I don't mind talking about those a little longer.",
  follow: [
    { id: "nervous", ask: "What helped a nervous passenger?", reply: "Asking what they were worried about. Being wet isn't the same worry as being unable to see the bank. I couldn't help much until I knew which it was.",
      next: ["Did talking always help?", "No. Some wanted every movement explained. Others wanted quiet and a little time. I asked, rather than filling the boat with reassurance."],
      responses: [
        ["I'd want to know what was happening.", "Then I'd explain before moving. No surprises, as far as I could manage.", 1, "explain", "You said you'd want things explained before they happened. I remember. Was there something else about the old lessons?"],
        ["Quiet would help me more.", "That's useful to know. I can leave a silence alone.", 1, "quiet", "You said quiet would help. We don't have to keep talking, but I'm happy to answer another question."],
      ],
    },
    { id: "pleasure", ask: "Do you ever take the skiff out just for yourself?", reply: "Occasionally. I leave the folded sheets ashore. Otherwise I find myself looking at the pilings instead of where I'm going.",
      next: ["Is it hard to leave the work behind?", "Yes. Easier if I decide before untying the boat. I'm allowed a short row. I still have to remind myself of that."],
      responses: [["I'm glad you still do that.", "So am I. Even when it takes me most of the morning to decide to go.", 1, "glad"], ["I find it hard to stop looking for work too.", "Then perhaps we both need to put something down before we leave.", 0, "work"]],
    },
  ],
})];

export const WILHELMINA_PERSONAL = [story({
  id: "wilhelmina_seats", kind: "values", subject: "choosing a seat at Union Station",
  question: "Do people argue over the same seats every day?",
  opening: "Sometimes. A window seat can mean good light to one person and a draught to another. I try to find out what they're actually asking for before moving anyone.",
  listen: ["Does asking make it easier?", "Usually. Two people wanted the same seat once. One wanted the window; the other wanted to sit beside his sister. We moved the sister. With her agreement, I should add."],
  differ: ["I'd just let the first person keep it.", "That settles who arrived first. It doesn't always settle why the second person asked. I can spare a question."],
  thanks: "There. A railway matter we can discuss without waiting for a train.",
  resume: "The seating arrangements, yes. Such a small part of running a station, until two people want the same one.",
  follow: [
    { id: "seat", ask: "Which seat would you choose?", reply: "An aisle, these days. Too many years getting up to check tickets. I still dislike asking someone to let me past.",
      next: ["Would you ask me which I preferred?", "Of course. A view out of the window, or a place you can leave without disturbing anyone?"],
      responses: [
        ["I'd choose the window.", "Then I would ask about the draught before promising you the best seat in the carriage.", 1, "window", "You'd choose a window, you said. I did too, when I traveled as a passenger. What else did you want to ask?"],
        ["I'd rather be able to get up easily.", "An aisle, then. We have that in common.", 1, "aisle", "You prefer being able to get up easily. So do I. Was there another part of station life you were curious about?"],
      ],
    },
    { id: "announcements", ask: "Do you rehearse your announcements?", reply: "If there's something important to explain. I try it quietly first. A long sentence on paper can be quite unmanageable when you're calling it down a platform.",
      next: ["Does anyone catch you practicing?", "Frequently. One of the children used to repeat the last word. I discovered how often I finished with please. There are worse habits."],
      responses: [["I'd appreciate a clear announcement.", "Then I shall continue practicing where people can hear me doing it badly.", 1, "clear"], ["I'd ask someone nearby if I missed it.", "Quite reasonable. I prefer repeating an answer to watching someone pretend they understood.", 0, "ask"]],
    },
  ],
}), story({
  id: "wilhelmina_garden", kind: "history", subject: "Wilhelmina's break from the platform", place: "pdx_lan_su",
  question: "Where do you go when someone else can mind the station?",
  opening: "Lan Su Chinese Garden. I go to look at the pond. Before leaving, I tell someone where the keys are. Otherwise I spend the whole visit wondering whether I should turn back.",
  continues: { topic: "wilhelmina_seats", path: "seat", openings: {
    window: "You said you'd choose the view. Mine, when I can leave the station, is the pond at Lan Su Chinese Garden. I like looking at water without checking whether it's coming through a carriage roof.",
    aisle: "You like being able to get up and leave. I understand that. At Lan Su Chinese Garden I try staying by the pond a little longer instead of finding a reason to go straight back to the station.",
  } },
  listen: ["Do you still check your watch there?", "Yes. Then I remember I'm not meeting a train. It takes a while to stop giving myself imaginary deadlines."],
  differ: ["I'd leave the watch at the station.", "I would spend the visit feeling for it. Better to bring it and learn to ignore it for ten minutes."],
  thanks: "Lan Su Chinese Garden. I can show you the route. I wouldn't promise you the same quiet every time.",
  follow: { id: "company", ask: "Would you rather go alone?", reply: "Not always. I'd like company that doesn't mind stopping to look at the same thing twice.",
    next: ["What catches your eye?", "The reflections under the roof edges. A small breeze changes them. I don't know the proper words for it. I just like watching."],
    responses: [["I wouldn't mind stopping.", "Then you wouldn't find me a terribly efficient walking companion, but you might enjoy the visit.", 1, "stop"], ["I tend to keep moving.", "That's all right. We could meet again by the entrance. Nobody needs to win a walk.", 0, "walk"]],
  },
})];

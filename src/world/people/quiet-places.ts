import { personalStory as story } from "./personal-story";

// These are personal recommendations, not promises that a place is safe or unoccupied.
// History's rapport gate keeps an NPC's retreat private until this listener knows them.
export const NELL_GARDEN = story({
  id: "nell_garden", kind: "history", subject: "Nell's break in the kitchen garden", place: "school_courtyard",
  question: "Where do you go when you need a break from the reading room?",
  opening: "The School Kitchen Garden, through Dev's repair room. I stay on the paving and look at Kit's seedlings. It's nice to look at something that doesn't need drying between its pages.",
  listen: ["Does Kit leave you in peace?", "Usually. Sometimes they ask me to read a date in the notebook because their hands are wet. One date is a manageable amount of reading on my afternoon off."],
  differ: ["I'd want somewhere nobody could ask me for anything.", "Some days I would too. Most days I like knowing Kit's there. We don't have to keep talking."],
  thanks: "South into the passage, west through the repair room, then west again. Mind Dev's trays on the way.",
  follow: { id: "company", ask: "Would you mind someone joining you there?", reply: "No, if they can manage a few minutes without filling them. Rosa brings sewing sometimes. I tell her she's supposed to be taking a break too.",
    next: ["Does she put the sewing down?", "For about a minute. Then I realize I've brought a book and neither of us has much to say about the other's habits."],
    responses: [["I'd be happy with quiet company.", "Then you'd fit very well on the paving with us.", 1, "quiet"], ["I'd probably want to talk.", "That's all right. Just let me say when I need a quiet minute.", 0, "talk"]],
  },
});

export const TEO_WATERFRONT = story({
  id: "teo_waterfront", kind: "history", subject: "Teo's walk without the mailbag", place: "pdx_waterfront",
  question: "Where do you walk when you aren't delivering letters?",
  opening: "Tom McCall Waterfront Park. Along the seawall, past the dry Salmon Street Springs fountain. I leave the mailbag here. Otherwise a walk turns into just one more delivery.",
  listen: ["Is it hard to leave the bag behind?", "First few minutes. Then my shoulder stops aching and I remember why I put it down. I don't have to find anybody on that walk."],
  differ: ["I'd find it hard to go out without getting something done.", "I do. Which is why I need to leave the bag here. If it's with me, I've already lost the argument."],
  thanks: "You can follow the seawall south under the Hawthorne Bridge if you want a longer walk. I usually turn back before that.",
  follow: { id: "meeting", ask: "Do people still stop you about their post?", reply: "Sometimes. I say I'll check when I'm back. I'm getting better at not immediately turning round.",
    next: ["Do they mind waiting?", "Not usually. Most of the hurry was mine. One man told me he was only saying hello."],
    responses: [["I'd let you finish your walk.", "Thank you. I'd probably still ask your name. Habit.", 1, "wait"], ["I'd probably ask too if I saw you.", "You can ask. Just let me get back to the courthouse before I answer.", 0, "ask"]],
  },
});

export const PIP_ARBORETUM = story({
  id: "pip_arboretum", kind: "history", subject: "Pip's walk among the labeled trees", place: "pdx_hoyt",
  question: "Where do you go to clear your head?",
  opening: "Hoyt Arboretum, up the trail north of the zoo. I read the little tree labels. None of the trees has ever made me prepare its lunch, which gives them a considerable advantage.",
  listen: ["Do you know the trees by now?", "Some. I still check the magnolias. There's something comforting about a label that stays attached to the thing it's describing. You don't get that in the primate house."],
  differ: ["I'd rather get away from work somewhere indoors.", "Fair. For me it's taking the walk without a feed bucket. I can be outside without being on a round."],
  thanks: "Take the trail north. Keep to it; those trees are being looked after, even when nobody's standing beside them.",
  follow: { id: "cutting", ask: "Do people take wood from there?", reply: "They try. The Rosarians have very definite opinions about treating Hoyt Arboretum as a woodlot. I'd ask before touching anything.",
    next: ["Would they mind a visitor just looking?", "Looking's the point. Read a label, leave the branch where it is. You'd be surprised how much explaining the second part takes."],
    responses: [["I'd just go for the walk.", "Then I think you'd enjoy it. Leave the jerky wrapped up, as a general courtesy to everyone with a nose.", 1, "walk"], ["I'd ask them about fallen wood.", "Ask, yes. They'll tell you what's being kept and why.", 0, "ask"]],
  },
});

export const DOT_REST_STOP = story({
  id: "dot_rest_stop", kind: "history", subject: "Dot getting away from the desk", place: "i_rest_stop",
  question: "Where do you go when you've had enough of the motel?",
  opening: "The Stanfield truck stop, just east of here. Sit near the cook and let somebody else do the talking. Not exactly peace and quiet. A very good change of subject, though.",
  listen: ["Do you leave somebody at the desk?", "I wait until someone can keep an eye on the keys. Then I tell them I'm only next door and spend five minutes trying not to come straight back."],
  differ: ["I'd want silence after listening to guests all day.", "I don't need silence. I need a conversation in which nobody expects me to find them a towel."],
  thanks: "East out of the motel. You can trade at the rest stop too. Just don't volunteer me to carry anything back.",
  follow: { id: "return", ask: "Do you come back feeling better?", reply: "Usually. Last time I came back with three new complaints about the cook's ladle. All of them refreshingly unrelated to my rooms.",
    next: ["Did you tell the cook?", "No. It's a terrible ladle, but it's his. I'm practicing leaving things alone when nobody's asked me to run them."],
    responses: [["I'd call that a proper break.", "So would I. Next time I'll try not to count his chairs.", 1, "break"], ["I'd have offered to fix the problem.", "Then we'd both need somebody to confiscate our notebooks.", 0, "fix"]],
  },
});

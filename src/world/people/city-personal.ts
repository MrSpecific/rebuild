import { personalStory as story } from "./personal-story";
import { PIP_ARBORETUM, TEO_WATERFRONT } from "./quiet-places";

export const IGGY_PERSONAL = [story({
  id: "iggy_reading_aloud", kind: "likes", subject: "reading aloud after work",
  question: "What do you read aloud when you've finished writing?",
  opening: "Westerns, lately. I do a very poor sheriff. Everyone comes out sounding like someone asking for directions to the bathrooms.",
  listen: ["Do you give everyone a different voice?", "I try. Then someone comes back after six chapters and I've forgotten which voice was theirs. I put a note in the margin now. Low voice. Talks too quickly. Much easier than remembering a hat."],
  differ: ["I'd rather read quietly.", "So would several people here. I keep it to the corner by the stairs. You can get well away from me."],
  thanks: "If you ever hear the sheriff change his voice mid-sentence, let it pass.",
  follow: { id: "audience", ask: "Does anyone stay to listen?", reply: "A woman who mends bags sometimes brings her work over. She says it's for the light. There's a perfectly good window beside her usual chair.",
    next: ["Do you ask her what she thinks?", "Once. She told me I'd skipped a page. I had. Now I leave her be, and she lets me know when a horse has inexplicably changed hands."],
    responses: [["I'd count that as an interested listener.", "I do. I stop at the end of a chapter if she has to leave early.", 1, "listener"], ["She might really just like the light.", "She might. Either way, it's pleasant to have her there.", 0, "light"]],
  },
})];

export const TEO_PERSONAL = [TEO_WATERFRONT, story({
  id: "teo_parcels", kind: "values", subject: "Teo's parcel wrapping",
  question: "Why do you tie every bundle twice?",
  opening: "Once to hold it, once because I don't believe the first knot. Adelaide sends hers back looking as though somebody measured them. Mine look like I've trapped something.",
  listen: ["Has one ever come undone?", "On the courthouse steps. Nothing lost, just envelopes everywhere and me trying to stand on all of them at once. A woman helped, then made me retie it before she'd let go."],
  differ: ["I'd use less string and trust the knot.", "Probably sensible. I'm still remembering the steps when I pull the second bit tight."],
  thanks: "It's an ordinary bundle. I realize I've made it sound like a difficult animal.",
  follow: { id: "wrapping", ask: "Does neat wrapping matter as much as a good knot?", reply: "Adelaide would say you can manage both. I can, if I take forever. I'm not sure the person waiting for the letter wants the extra wait.",
    next: ["What would you want someone to do with yours?", "Get it there dry, mostly. Though I do straighten the paper before I send anything to Bridal Veil. Can't quite help it."],
    responses: [["I'd care more about it arriving dry.", "Dry and delivered. Yes. I can aim for that without measuring the corners.", 1, "practical"], ["I'd appreciate the care in a neatly wrapped one.", "You and Adelaide, then. Perhaps the extra minute isn't entirely wasted.", 1, "careful"]],
  },
}), story({
  id: "teo_labels", kind: "likes", subject: "the labels on Teo's bundles",
  question: "What do you write on the outside of a bundle?",
  opening: "The destination first. Then anything the next person really needs to know.",
  continues: { topic: "teo_parcels", path: "wrapping", openings: {
    practical: "You said dry mattered more than neat. You'd like my labels, then. Big place name. Small warning if the paper's already damp. Nothing decorative.",
    careful: "You said you'd notice careful wrapping. I wonder if you'd notice the labels too. I rewrite them when they get grubby. Adelaide always seems to notice.",
  } },
  listen: ["Do people write anything back?", "Little corrections. Front door sticks. Try the side. One says please stop knocking during supper. Fair complaint, actually. I'd been through three times at exactly the wrong moment."],
  differ: ["I'd keep the label to the address.", "The address gets you to the house. The note sometimes gets someone to open it."],
  thanks: "I'll spare you the argument about which side of a door counts as left.",
  follow: { id: "bad_hand", ask: "Can you always read Adelaide's writing?", reply: "Yes. That's the trouble. When I can't read my own, I've got nobody to blame but myself.",
    next: ["What do you do when you can't read yours?", "Go back to the original envelope. I wrote Elm as Elin once and spent an hour asking who Elin was. Lovely name. Not a street."],
    responses: [["At least you checked.", "Eventually. I could have checked before putting my boots on.", 1, "checked"], ["I'd have made the same mistake.", "Then I'm glad we aren't checking each other's labels.", 0, "same"]],
  },
})];

export const WALT_PERSONAL = [story({
  id: "walt_cribbage", kind: "likes", subject: "cribbage aboard the Blueback",
  question: "Is that cribbage board waiting for someone?",
  opening: "Anyone who can sit still long enough. Knowing the game is optional. Being willing to lose gracefully is appreciated, though I don't always set the example.",
  listen: ["Are you a patient teacher?", "First hand, very. Second hand, I forget you're learning and start looking pleased with myself. You'd be entitled to remind me."],
  differ: ["I'd rather play something I already know.", "Name it. If I know it too, we can argue about the rules before we begin."],
  thanks: "You've already stayed longer than my last opponent. A loose mug. Terrible attention span.",
  follow: [
    { id: "pegs", ask: "Have you still got all the pegs?", reply: "One's a bit of matchstick. Lost the proper one under the deck. I can see it. Getting it back would involve more boat than I'm willing to dismantle.",
      next: ["Does the matchstick work?", "Perfectly. Which is irritating. I spent an afternoon looking for a replacement before I tried it."],
      responses: [["I'd leave the proper one where it is.", "That's the current plan. It's doing no harm down there.", 1, "leave"], ["I'd keep trying to get it back.", "You can take over the staring at it. I've done my share.", 0, "retrieve"]],
    },
    { id: "talk", ask: "Do you talk while you play?", reply: "Between hands. During a hand I pretend I can talk and count at the same time. The evidence suggests otherwise.",
      next: ["Does anyone take advantage of that?", "The museum people know to ask about the ducks when I'm counting. I answer every time. Can't resist a duck report."],
      responses: [["I'd save my questions until afterward.", "Very sporting. I'll try to remember to return the favor.", 1, "wait"], ["I'd probably ask about the ducks too.", "Then we're clear on what sort of opponent you are. Pull up a chair.", 0, "ducks"]],
    },
  ],
})];

export const SELMA_PERSONAL = [story({
  id: "selma_pencil", kind: "likes", subject: "Selma's crossword habits",
  question: "Do you fill crosswords in with a pencil?",
  opening: "Usually. The ink ones are from days when I thought I was clever. You can tell where that wore off.",
  listen: ["Do you ever erase a right answer?", "Yes. To make room for a wrong one I liked better. Pink does it too. We can spend a whole evening defending two words that won't fit together."],
  differ: ["I'd look up the answer and move on.", "If I had the answer sheet. Might anyway, on a bad night. Don't tell Pink."],
  thanks: "Good to discuss a puzzle without somebody tapping a pencil at me.",
  follow: { id: "hint", ask: "Would you want a hint if someone knew the answer?", reply: "A small one. Not the first letter, the last letter and a face that says how can you not see it.",
    next: ["When does a hint become giving it away?", "When I'm only repeating what they said. I'd rather get stuck than be congratulated for that."],
    responses: [["I'd give you a nudge and let you work it out.", "Good. I can ask for another if I'm still stuck.", 1, "hint"], ["I'd rather hear the answer than keep struggling.", "Fair. I'll ask which you want before I spoil one for you.", 0, "answer"]],
  },
}), story({
  id: "selma_wrong_words", kind: "values", subject: "agreeing with the person at the other lamp",
  question: "Do you and Pink ever disagree about an answer?",
  opening: "Frequently. The lamp makes disagreement very deliberate. Every letter costs you a movement of the shutter.",
  continues: { topic: "selma_pencil", path: "hint", openings: {
    hint: "You'd give me a nudge, you said. Pink sends a question mark. Just one. Somehow much more annoying than a whole explanation.",
    answer: "You'd want the answer. Pink sometimes sends it before I've asked. That's how we find out we're working on different clues.",
  } },
  listen: ["How do you sort it out?", "Clue number first now. Before anything else. We lost half an evening over a bird and a kitchen utensil. Neither of us was wrong. Both of us were furious."],
  differ: ["I'd find it easier to solve them on my own.", "It is easier. It's also rather quiet."],
  thanks: "I won't tell you what we called each other. Too many letters.",
  follow: { id: "apology", ask: "Who apologized first?", reply: "I sent the clue number. Pink sent theirs. Then we both sent oh. Near enough to an apology for the pair of us.",
    next: ["Did you finish either clue?", "Both. Then found we'd put the wrong numbers on the next two. We called it a night."],
    responses: [["I'd have stopped there too.", "Yes. Some evenings the pencil needs to be taken away.", 1, "stop"], ["I'd have wanted to finish the page.", "I said that. Pink turned the lamp down until I became sensible.", 0, "finish"]],
  },
})];

export const GUS_PERSONAL = [story({
  id: "gus_socks", kind: "dislikes", subject: "Gus's garden socks",
  question: "Don't your socks get ruined out here?",
  opening: "Yes. Got a pair for the gravel and a pair for sitting. Put the wrong ones on this morning. Been thinking about it ever since.",
  listen: ["Can't you change them now?", "Could. Then I'd have to admit I've been annoyed about something I could fix in a minute. Let me finish this line."],
  differ: ["I'd just wear shoes.", "I did. Big soles. Carried half the path onto the pavilion. Socks are easier to shake out."],
  thanks: "You can stop looking at my feet now.",
  follow: { id: "mending", ask: "Who mends them?", reply: "Me. Badly. There's a lump under my heel like a pea. I keep shifting it round instead of doing it again.",
    next: ["Are you going to redo it?", "Yes. After the corner. Don't ask me which corner. I've got several available."],
    responses: [["I put small jobs off too.", "Good. Was starting to feel inspected.", 1, "same"], ["I'd do it before the next round of raking.", "You sound like my old crew. They were usually right too.", 0, "now"]],
  },
})];

export const PIP_PERSONAL = [PIP_ARBORETUM, story({
  id: "pip_names", kind: "likes", subject: "the wrong name on Pip's fleece",
  question: "Whose name is on your fleece?",
  opening: "Martin's. Stores had six in his size and none in mine. He was very annoyed that I wore his name into the primate house. Said it damaged his professional reputation.",
  listen: ["What did you do?", "Told him to come and improve it. He did a feed round with me. Spilled half a bucket down himself. After that he asked me to keep the fleece."],
  differ: ["I'd have covered the name up.", "I meant to. Then people started calling me Martin from across the yard and it became too funny to fix."],
  thanks: "Pip, though. If you need me to turn round quickly.",
  follow: { id: "pockets", ask: "Did Martin leave anything in the pockets?", reply: "A list of sandwich fillings. Very thorough. Nothing about work. I kept it for ages because it seemed unfair to throw away that much planning.",
    next: ["Did you ever try one of his sandwiches?", "Cheese and apple. Good. He'd underlined butter twice. I respected the commitment."],
    responses: [["I'd have kept the list too.", "Thank you. Everyone else thinks that's the strangest bit of the story.", 1, "keep"], ["I'd rather make up my own lunch.", "So would I. I just liked knowing Martin took his seriously.", 0, "own"]],
  },
})];

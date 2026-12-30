// Who belongs to whom. Each pair is written once, with both sides: what they are to each other, what each says
// when you ask, what they say once you've met the other one, and sometimes a message to carry between them.
// weaveBonds() turns that into `ties` on both people (dialog.ts) and into their conversations.
//
// Writing one:
// - Both sides talk about the person and the past, never about how they are today: a player may just have
//   hurt them, or helped them, and the people who react to that speak for themselves (engine/kin.ts).
// - `ask` is something you could ask without knowing the answer. `met` is only offered once the other one has
//   told you their side, so it can say whatever they said.
// - Two people rarely tell it the same way. That's the interesting part.
// - A line that opens with He or She gets their name there instead, so don't name them again in it.
// - `kin` is what the OTHER person is to this one. Leave it out for friends, rivals and old colleagues.

import { CHARACTERS } from "../../engine/characters";
import type { CharacterDef, DialogOption, Feeling, Kin } from "../../engine/dialog";
import { FURTHER_BONDS } from "./bonds-further";
import { CALLED } from "./called";

export interface Side {
  id: string;
  kin?: Kin;
  /** What they'd say of the other, for writers and the game master. */
  how: string;
  ask: string;
  says: string;
  /** Only asked by somebody they trust this much. */
  trust?: number;
  /** Ways to answer them, and what they say to that. */
  replies?: [text: string, answer: string, trust?: number][];
  /** Once the other has answered their own `ask`. */
  met?: [ask: string, says: string];
}

export interface Bond {
  a: Side;
  b: Side;
  /** Left out for people who are close. */
  feel?: Feeling;
  /** Something the first asks you to carry to the second (or the other way about), and what comes of it. */
  word?: {
    from?: "b";
    /** Only when you've heard the other's side: the offer wouldn't make sense before. */
    known?: true;
    /** You offer, and they tell you what to say. */
    offer: string; gives: string;
    /** You say it to the other, and they hear it. */
    tell: string; hears: string;
    /** Back with the first. */
    back: string; thanks: string;
  };
}

/** What each is to the other: the second is what the first's side must say in return, whoever they are. */
export const KIN_BACK: Record<Kin, readonly Kin[]> = {
  brother: ["brother", "sister", "sibling"], sister: ["brother", "sister", "sibling"], sibling: ["brother", "sister", "sibling"], twin: ["twin"],
  mother: ["son", "daughter", "child"], father: ["son", "daughter", "child"], son: ["mother", "father"], daughter: ["mother", "father"], child: ["mother", "father"],
  wife: ["husband", "wife"], husband: ["wife", "husband"], ex: ["ex"], cousin: ["cousin"],
  aunt: ["niece", "nephew"], uncle: ["niece", "nephew"], niece: ["aunt", "uncle"], nephew: ["aunt", "uncle"],
  grandmother: ["grandson", "granddaughter"], grandfather: ["grandson", "granddaughter"], grandson: ["grandmother", "grandfather"], granddaughter: ["grandmother", "grandfather"],
};

export const BONDS: Bond[] = [
  // ---------------- Family ----------------
  {
    a: {
      id: "who_winnie_achterberg", kin: "grandson", how: "her grandson, who set out to fetch her in the first week and hasn't arrived",
      ask: "What was Teddy like as a boy?",
      says: `"He was in my first-grade class. It's not allowed, really, but there was only the one class. He called me Mrs. Achterberg all day and Gran the minute the bell went, and he never once got it wrong."`,
      met: ["Teddy got as far as Hot Lake.", `Winnie Achterberg sits down on a child's chair, which is the nearest one. "Hot Lake," she says. "That's the wrong side of the mountains. That's the wrong side of everything." She's laughing, with a hand over her eyes. "He never could read a map. I taught him myself."`],
    },
    b: {
      id: "who_teddy_achterberg", kin: "grandmother", how: "his grandmother; he was told her schoolhouse was empty, and believed it",
      ask: "Who were you on your way to see?",
      says: `"My gran, at Lowden. She taught me to read. I was going to be there by supper. Then the Guard had a checkpoint at the river and wanted men for a road crew, and it wasn't a question. When I got loose two years later, a fellow told me the schoolhouse was standing open with nobody in it. I didn't go and look. I keep having to say that part out loud."`,
      met: ["There's a lamp in the window at Lowden every night.", `Teddy Achterberg doesn't say anything for some time. "She'd be furious about the oil," he says at last. Then, "Every night? Since when?" You can see him doing the sum, and you can see him get the answer.`],
    },
    word: {
      offer: "If I meet Teddy, what should I tell him?",
      gives: `"Tell him I've moved the key. It's under the blue pot now. He'll know it's from me, because nobody else would bother telling him."`,
      tell: "Your grandmother says she's moved the key. It's under the blue pot.",
      hears: `Teddy Achterberg gets halfway up before the leg reminds him. "The blue pot," he says. "She's telling me where the key is. She thinks I might be late, and let myself in." He wipes his face on his sleeve. "Tell her two months. Tell her I'm learning to do stairs."`,
      back: "I found Teddy. He's learning to do stairs. He says two months.",
      thanks: `"Two months," says Winnie Achterberg. She gets up, takes the chalk, and writes TEDDY at the top of the blackboard, over everybody. "I'll put him down as late. He'll have to bring a note."`,
    },
  },
  {
    a: {
      id: "who_honora_pike", kin: "brother", how: "her brother, who went up to the Redoubt; they quarrelled over it and haven't written since",
      ask: "Do you have any family?",
      says: `"A brother, up at the Redoubt. Harlan drove a school bus. He told me I'd spent my life fining people for things that didn't matter, and I told him he was moving to a fort. We were both quite pleased with ourselves. I've two nephews up there, and I expect they're taller than me by now."`,
    },
    b: {
      id: "redoubt_pike", kin: "sister", how: "his sister, a judge in Portland; she doesn't know his wife and sons are dead",
      ask: "Is there anybody left outside for you?", trust: 2,
      says: `"A sister. Honora. She's a judge, or was." Harlan Pike looks at his hands. "I never wrote to tell her about the boys. She sent them a chess set, the last Christmas. They used the bishops for bus drivers. I'd have to put that in the letter and I can't see how."`,
      replies: [
        ["She ought to hear it from you.", `"I know that." He's quiet a while. "I know it. I start with the weather."`, 1],
        ["I could tell her for you.", `"No. Thank you. If she asks, say I'm alive. That's true, and it's the only bit I'm asking you to carry."`],
      ],
      met: ["I've met your sister. She holds court under the cupola.", `"In the open? With people watching?" It's nearly a smile. "She used to do that at breakfast. She once found me guilty about some jam."`],
    },
    feel: "strained",
    word: {
      offer: "I could take your brother a message.",
      gives: `The judge thinks about it for longer than she thinks about most things. "Tell him the jam was me," she says. "He'll know. It's forty-four years ago. I let him take the blame, and I've been a judge ever since. I daresay it's connected."`,
      tell: "Your sister says the jam was her.",
      hears: `Harlan Pike stares at you. Then he makes a noise you'd not have thought was in him, one bark, very rusty. "I knew it," he says. "I knew it. I got no supper for that." He turns away and stands with his back to you. "Tell her I'll write. Tell her it'll be a hard letter, and to sit down for it."`,
      back: "Harlan says he'll write. He says to sit down for it.",
      thanks: `She does sit down, there and then. "He'd have made a joke," she says, "if it were anything else." She doesn't ask you what it is. She straightens the potato masher until it's square with the edge of the table. "Thank you. You gave me the message exactly as it was given to you. People don't."`,
    },
  },
  {
    a: {
      id: "redoubt_grandmother", kin: "son", how: "her younger son, last heard of at a furniture warehouse in Portland",
      ask: "Are these your son's children?",
      says: `"My eldest's. He went out for medicine, the second winter." She looks to see that the girl's still drawing. "I've another boy, Dev. He went to Portland to mend conveyor belts. He's the quiet one. If you ask him how he is, he'll tell you how the machine is."`,
      met: ["I know Dev. He's mending things at the school in Echo.", `Nan Okafor puts her hand flat on her good coat. "At a school," she says. "Well, he always liked a workbench. Did he have a pencil behind his ear? He did, didn't he. He's never once remembered it was there."`],
    },
    b: {
      id: "who_dev_okafor", kin: "mother", how: "his mother, whom he believes is still in Hood River; the post stopped before the phones did",
      ask: "Where are your family?",
      says: `"Hood River. My mother, my brother, his two. I walked as far as the falls once and the road was shut." He tightens something that was already tight. "She plays the organ. I used to service it for her. There was a mouse in the great C. She called him the curate."`,
      met: ["I've seen your mother. She's outside the Redoubt with the children.", `Dev Okafor sets the screwdriver down, lines it up with the others, and then doesn't seem to know what to do with his hands. "Outside," he says. "How long outside?" He's already reaching for a bag. Then he makes himself stop and pack it properly.`],
    },
    word: {
      offer: "I'll look out for Dev. What should I say to him?",
      gives: `"Say his mother's well. Don't say cold, don't say tired. And ask whether he's eating with the others or standing up by himself with a wrench. I'll know from what he doesn't answer."`,
      tell: "Your mother says she's well. She wants to know if you eat with the others or standing up.",
      hears: `A long pause. "Standing up," says Dev Okafor. He looks at the sandwich balanced on the vice. He carries it to the end of the bench, pulls out a stool, and sits down on it, rather stiffly. "Tell her sitting. As of now that's accurate."`,
      back: "Dev says he's sitting down to eat. He started while I was there.",
      thanks: `Nan Okafor laughs until the little boy stirs, and then does the rest of it silently, with her eyes shut. "That's him," she says. "Oh, that's him. He wouldn't tell me a lie, so he went and made it true."`,
    },
  },
  {
    a: {
      id: "who_amos_reddick", kin: "son", how: "his son, who went over to the Rust Gang; he planted a fir for him the day he quit looking",
      ask: "Do you have children?",
      says: `"One boy. Daniel. Good with engines. I'm no use with engines, and I believe I made a remark." Amos Reddick rubs dirt off a tag with his thumb. "He was nineteen. You think you've got a whole life to take back a remark."`,
      met: ["I met Daniel, up at the end of Sauvie Island.", `"On the island?" Amos Reddick turns around, and turns around again, as if the hammer might be behind him. "That's not where they are. That's not the Rust Gang's ground." He works it out slowly, and it goes all the way down him. "He's not with them," he says.`],
    },
    b: {
      id: "who_daniel_reddick", kin: "father", how: "his father at the arboretum, whom he's too ashamed to go and see",
      ask: "Have you got anywhere to go?",
      says: `"My dad's ten miles that way. He looks after the trees at Hoyt." Daniel Reddick jerks his chin at the hills. "I know exactly how to get there. I could do it blind. I get as far as the bridge most weeks."`,
      replies: [
        ["What stops you at the bridge?", `"The lady asks me about pie." He nearly laughs. "No. I get to thinking about what he'll ask me, and then I think, what if he doesn't ask me anything? I'd sooner be yelled at. He's never yelled in his life."`, 1],
        ["Ten miles isn't far.", `"You'd think that. I did two years with people who'd break your arm for a battery, and I was never as scared as I am of that hill."`],
      ],
      met: ["Your father planted a tree with your name on it.", `He goes very still. "Like for a dead person?" he says. You tell him what Amos told you, near enough. "He goes up at night," Daniel Reddick repeats. "To see if it's taken." He puts the heels of his hands against his eyes. "Is it? Has it taken?"`],
    },
    feel: "strained",
    word: {
      offer: "If I ever come across Daniel, is there anything you'd want said?",
      gives: `He's a long time picking it. "Say there's a tractor up here that won't start," says Amos Reddick. "Don't say anything else. It isn't a trick. It really won't start."`,
      tell: "Your father says there's a tractor up at Hoyt that won't start.",
      hears: `"The orange one?" says Daniel Reddick at once. "That'll be the fuel shutoff. It sticks. You've just got to..." He stops. His hands are already doing it, in the air. "He knows that," he says slowly. "I showed him that. He knows how to fix that."`,
      back: "I told Daniel about the tractor. He says it's the fuel shutoff.",
      thanks: `"I know it's the fuel shutoff," says Amos Reddick. He takes his hat off, looks inside it, and puts it back on. "So he remembers he showed me." He walks a little way up the path and stands facing the trees. "Well," he says. "Well. I'd best not go fixing it, then."`,
    },
  },
  {
    a: {
      id: "who_kofi_asante", kin: "sister", how: "his sister, who took his daughter in after he shouted",
      ask: "Who looks after your daughter while you're down here?",
      says: `"My sister Abena, up on Clinton Street. She came with a handcart one morning and said, 'Esi is having a holiday with me.' She was smiling. When Abena smiles like that you hold the door for her." He hums half a bar and loses it. "She was right. I've never told her so. She'd frame it."`,
      met: ["Abena says hello.", `"She does not," says Kofi Asante, delighted. "She says 'Has he eaten?' That's hello. If she ever says hello I'll know someone's died."`],
    },
    b: {
      id: "who_abena_asante", kin: "brother", how: "her younger brother; she took his daughter until he's fit to have her back, and is watching to see if he is",
      ask: "Is that your little girl's bicycle?",
      says: `"My niece's. My brother shouted at her, the hungry winter, and frightened himself worse than he frightened her. I said she could stay until he was sorry. He was sorry before I'd got the cart down the steps. Then I said, until he's well. That's taken longer."`,
      met: ["Did you know it's Kofi who lights the bridge?", `Abena Asante looks at you over her glasses. "I've washed that man's shirts since he was six. Do you think I don't know solder when I see it?" She lowers her voice. "She sits on the roof and tells the bridge about her day. I'm waiting for him to ask me what she says."`],
    },
    word: {
      offer: "Shall I take Abena anything from you?",
      gives: `"Tell her..." Kofi Asante stops humming. "Tell her on Thursday I'm going to try the seventh one. It's a blue. She might have somebody on the roof about nine. If the weather's nice. If she likes."`,
      tell: "Kofi's lighting a seventh bulb on Thursday, about nine. It's blue.",
      hears: `"Blue," says Abena Asante. She takes her glasses off and cleans them, though they were clean. "He asked what color she liked, did he? No. He wouldn't. He's remembered." She puts them back on. "Tell him there'll be two of us on the roof. And tell him she waves. He can't have known that, or he'd be up here."`,
      back: "They'll be on the roof on Thursday. Abena says Esi waves at the bridge.",
      thanks: `Kofi Asante opens his mouth, and nothing technical comes out of it. "She waves," he says. "At the bridge? She waves at the bridge?" He has to go and check a connection that you can both see is fine.`,
    },
  },
  {
    a: {
      id: "who_ingrid_halvorsen", kin: "daughter", how: "her daughter, who works for the Continuity; they had one argument about it and are both still having it",
      ask: "Did your family work in the yard too?",
      says: `"My father. Me. Not Solveig." She says the name as if it had a splinter in it. "My girl's clever. She works for the people with the forms. She says they've got insulin and a plan. I said so did the last owners."`,
      met: ["Solveig's counting barges in Kalama.", `"Counting," says Ingrid Halvorsen. She spits, tidily, off the edge of the dock. "She could weld at eleven. I've still got the mask. It's got a horse on it."`],
    },
    b: {
      id: "who_solveig_halvorsen", kin: "mother", how: "her mother, the shipwright; she's been asked to report on that ship and hasn't",
      ask: "Halvorsen. Aren't there Halvorsens at the shipyard?",
      says: `"One. My mother. I send her tins and she sends back the tins." Solveig shuts the ledger on her finger to keep the place. "She thinks I went over to the people who fire you by letter. I think if I'm the one holding the pencil, some letters don't get written. We've each said that about four hundred times."`,
      met: ["Do your people know about your mother's ship?", `Solveig Halvorsen looks past you at the river. "There's a line in here for it. Tonnage, crew, date of readiness. I've written 'not seaworthy' five months running." She opens the ledger again. "I grew up in that yard. I know what a finished hull sounds like. Please don't ask me anything else about it."`],
    },
    feel: "strained",
    word: {
      known: true,
      offer: "I might pass through Kalama. Anything for Solveig?",
      gives: `"No," says Ingrid Halvorsen. You've nearly gone when she says, "There's a seam on the port side I don't like. Tell her that. Tell her it could be a long time yet." She looks at you hard. "Say it like that."`,
      tell: "Your mother says there's a seam on the port side she doesn't like. It could be a long time yet.",
      hears: `Solveig Halvorsen writes it down. Then she reads what she's written and her pencil stops. "She doesn't tell me about seams," she says. "She's never told me one thing about that ship." She thinks. "She's telling me what to put. She knows it's me who puts it." She has to look at the river for a bit.`,
      back: "Solveig wrote down what you said about the seam. I think she understood.",
      thanks: `"Course she did. She's clever." Ingrid Halvorsen goes back to her plate. A minute later, to the plate, "The tins were good. The peaches. I had one before I sent them back. You needn't mention it."`,
    },
  },
  {
    a: {
      id: "who_russ_hadley", kin: "daughter", how: "his daughter, who left over the farm's debts and what he wouldn't say about them",
      ask: "Will your children take the farm on?",
      says: `"Lena's over the mountains, at the college in La Grande. She kept the books here from fourteen. She saw it coming before I did, and told me, with a chart." He works something out on his fingers and doesn't share the answer. "I said it was my name on the gate. It's a poor thing to have said. It isn't even a good gate."`,
      met: ["Lena's running the clinic's generator at the college.", `"On what?" says Russ Hadley, too quickly. He looks at the shed, and then very carefully doesn't. "I mean, that's good. She was always good with a motor. I only wondered what she was running it on."`],
    },
    b: {
      id: "who_lena_hadley", kin: "father", how: "her father; she did his books, and knows what he had delivered the week before everything stopped",
      ask: "Did you grow up on a farm?",
      says: `"Athena. Five generations, and I'm the one who read the bank statements." Lena Hadley wipes her hands. "Dad didn't tell me we were broke. I found it in a feed catalog, folded up small. I wasn't angry about the money. I was angry that he'd been carrying it round the yard by himself for two years."`,
      met: ["Your father still has the combine.", `"I bet he has. And I bet he told you about the hens." She lowers her voice. "I entered a fuel delivery the last week. Forty drums. I've never seen anybody mention it. I run a ventilator off whatever I can scrounge, and I know where there are forty drums, and he's my dad. So I haven't told anyone. I haven't decided if that's loyalty."`],
    },
    feel: "strained",
    word: {
      known: true,
      offer: "Lena could use some help, if you've got any to give.",
      gives: `Russ Hadley takes his cap off and puts it on. "Say it's under the straw," he says. "She did the books. She'll know what is." He breathes out like a man setting down a sack. "Tell her to bring a cart. Tell her I don't need a chart."`,
      tell: "Your father says it's under the straw. Bring a cart. He doesn't need a chart.",
      hears: `Lena Hadley sits down on an upturned bucket. "He said it," she says. "He said it to a stranger, so he'd have to have said it." She counts under her breath, and it's hours. She's counting hours of light. "All right. I'll take him a chart anyway. He likes them. He's never admitted it."`,
      back: "Lena's bringing a cart. And a chart.",
      thanks: `"Course she is," says Russ Hadley. He looks lighter and a good deal older. "I'll have to move the hens."`,
    },
  },
  {
    a: {
      id: "who_renata_flores", kin: "husband", how: "her husband, last seen hanging out washing in Gresham the morning she flew to Denver",
      ask: "Who lives on the street in Gresham?", trust: 2,
      says: `"Hector. He irons, I fly. It was a fair division." The intercom voice slips a little. "When I had the approach from the east he'd put a red sheet on the line so I could pick out the house. A hundred and sixty people on board, and I'd be looking for my own laundry."`,
      met: ["Hector's in Camas. He hangs a red sheet out in the mill yard.", `She doesn't move at all. "Say again," she says, in the voice she must have used for the tower. You say it again. "Camas," she says. "Camas is on the approach. I was right over him." She puts her cup down very gently in the exact middle of the saucer. "He moved the line. Of course he did. He moved it to where I'd see."`],
    },
    b: {
      id: "who_hector_flores", kin: "wife", how: "his wife, a pilot who was somewhere over Idaho when the power went",
      ask: "Why is there a red sheet on the line by itself?",
      says: `"That's for my wife. She flies." He takes a peg out of his mouth. "She was bringing one in from Denver that night. I used to hang the red one so she could find the house from up there. Our street burned, so I came here. It's a bigger yard and it's under the approach. People tell me nothing's come over in years. I tell them it's only washing."`,
      met: ["There's a captain living at the airport. She landed the last flight in.", `The peg goes in the basket and misses. "Did she say they clapped?" says Hector Flores. You tell him she hates it when they clap. He sits down in the wet sheets, and puts his face in one, and his shoulders go. When he looks up he's laughing. "It's fourteen miles," he says. "She's been fourteen miles away, complaining."`],
    },
    word: {
      offer: "I'd like to help you find him.",
      gives: `"You're kind. I've filed that flight plan a good many times." She thinks. "If you should ever meet a man who irons pillowcases, tell him the captain apologizes for the delay. He'll have heard it before."`,
      tell: "The captain apologizes for the delay.",
      hears: `Hector Flores shuts his eyes. "Thirty-one years," he says. "Thirty-one years I've been hearing that on the kitchen phone." He folds the red sheet, corner to corner, taking his time over it, and then shakes it out and hangs it straight back up. "Tell her dinner's in the oven. That's what I always say. It's never been true. I can't cook."`,
      back: "He says dinner's in the oven.",
      thanks: `Renata Flores turns to the window and stands there with her back very straight. When she speaks it's to the whole empty terminal, warm and slightly bored. "Ladies and gentlemen, we've been cleared to land."`,
    },
  },
  {
    a: {
      id: "who_selma_brandt", kin: "brother", how: "her brother in Wenatchee, who makes boxes; they were never any good on the telephone",
      ask: "Do you have anyone besides the lamp?",
      says: `"Brother. Ansel. Wenatchee. Makes boxes." The shutter ticks. "We rang each other at Christmas and listened to each other breathe. Neither of us could think of anything. Then he'd say, 'Well, that's costing you,' and hang up. I looked forward to it all year."`,
      met: ["I met Ansel. He makes coffins as well now.", `"He would." Selma Brandt is quiet long enough for you to think she's finished. "He'd be good at that. He'd hate to be thanked, and nobody there's going to."`],
    },
    b: {
      id: "who_ansel_brandt", kin: "sister", how: "his sister in Portland, who worked the airport nights; he's never told her he listened in",
      ask: "Have you got family downriver?",
      says: `"Sister. Selma. Worked the tower at Portland." He sands an edge that doesn't need it. "I bought a scanner. Used to sit in the truck and listen to her land airplanes. She didn't sound like that on the phone. She sounded like she knew exactly where everybody was. I never told her. She'd have been embarrassed."`,
      met: ["Selma still keeps watch. She talks by lamp from Mount Tabor.", `"Nights?" says Ansel Brandt. You say yes, nights. He nods for some time. "Good," he says. "She was never right in the daytime."`],
    },
    word: {
      offer: "I could carry something down to Selma for you.",
      gives: `"No need," says Ansel Brandt. He sands. "Say I had a scanner," he says. "She'll work it out."`,
      from: "b",
      tell: "Ansel says he had a scanner.",
      hears: `Selma Brandt's hand comes off the shutter, which you've not seen it do before. "He listened," she says. "That night? He'd have been listening that night." She looks east, up the river, where there's nothing to see. "Then he heard the Cessna. All this time I thought I was the only one who heard it, and he's been sitting up there with it too, and never said a word, the great lump."`,
      back: "Selma knows you were listening that night.",
      thanks: `He puts the sandpaper down. "I'd have told her she did right," he says. "I didn't know how you'd start." He looks at you as if you'd done something slightly rude. "Take a box. Go on. They're good boxes."`,
    },
  },

  {
    a: {
      id: "who_moth", kin: "sibling", how: "was in the other bath; Moth heard the bird names stop, and has thought ever since that he drowned",
      ask: "Who taught you the names of the birds?", trust: 3,
      says: `"The other bath," says Moth. "He knew all of them. He was going to do them in order until it got light." They turn a jar round so the flame stands up straight. "He'd got to dipper."`,
      met: ["I met a man called Avery at Sturgeon Lake. He was reciting birds.", `Moth goes on trimming a wick for a moment. "Which birds?" they ask. You tell them. The scissors stop. "What comes after dipper?" says Moth, very quietly, and waits, and it seems to be the only question there's ever been.`],
    },
    b: {
      id: "who_avery_teal", kin: "sibling", how: "the little one in the other bathtub, whose answer he stopped being able to hear",
      ask: "Were you always by yourself out here?",
      says: `"There were two of us. We went down the river in two bathtubs, if you can believe it, tied with a shower curtain. The knot was mine." Avery Teal looks at the water. "I said birds, so there'd be something to listen to. A barge hit us, or we hit it. They pulled me out at the dam. I was still doing the birds, they told me. I'd got to rail."`,
      met: ["There's somebody at the Stilt Village who came down the river in a bath.", `He takes hold of your sleeve, and doesn't notice he's done it. "Feet," he says. "Did the bath have feet?" When you tell him about the lamps, and why it's lamps, he has to let go of you and hold on to the fence. "Forty-one," he says. "Every night. Because you can see one go out."`],
    },
    word: {
      offer: "Is there anything you'd say to him, if you could?",
      gives: `Moth considers it as if it were quite an ordinary question. "I'd say I kept listening," they say. "In case he thought I'd stopped."`,
      tell: "Moth says they kept listening. In case you thought they'd stopped.",
      hears: `Avery Teal can't answer at first. A line of geese comes in and lands, and he counts them, you can see him do it, because he can't not. "Tell them the order," he says. "Heron, wren, grebe, dipper, rail. Then it's coot. Tell them it's coot next, and I'm coming to do the rest myself."`,
      back: "He says it's coot next. And that he's coming to do the rest himself.",
      thanks: `"Coot," says Moth. They say it again, trying the weight of it. Then they take a jar down that you've not seen lit before, and light it, and set it a little apart from the others. "Forty-two," they say.`,
    },
  },
  {
    a: {
      id: "who_constance_ibarra", kin: "nephew", how: "her late husband's nephew, who writes to her about lentils",
      ask: "Ibarra isn't the name on the shop window.",
      says: `"It was my husband's. The accent is my own, dear, and I paid for it." Constance looks pleased to be asked. "His nephew's an officer with the Mexican convoys, down the valley. He writes to me about lentils. I've told him it isn't a letter if there's a table in it."`,
    },
    b: {
      id: "mex_captain_valley", kin: "aunt", how: "his uncle's widow, an antiques dealer; the only family he has north of the border",
      ask: "Do you know anybody up here, apart from the column?",
      says: `"One aunt, by marriage. Tía Constanza, in Portland. She sold antiques. When I was nine she sent me a clock with a note that said it was a fake, and to learn to see why." He shows you his wrist, where there's a very ordinary watch. "It took me two years. The hands were too good."`,
      met: ["Your aunt's giving back everything she bought.", `"All of it?" Capitán Ibarra puts his pen down. "She used to say that a fair price was whatever let both people sleep." He thinks about that. "I've got drivers going up on the I-5. I could spare her a truck for a day. Don't tell her it's kindness. Say I need the mileage."`],
    },
  },
  {
    a: {
      id: "who_casimir_bright", kin: "ex", how: "his ex-wife, with whom he ran a shop for four years; they divided the stock and he got the bad half",
      ask: "Were you ever married?",
      says: `"To a dealer! Two dealers in one house. Every breakfast was an appraisal." Casimir sweeps his hat off. "Constance has a place down in Sellwood. She got the clocks and the customers. I got the paintings. We were extremely civilized. I miss being disagreed with by an expert."`,
      met: ["Constance is giving everything back.", `He's silent for a whole breath, which must be a record. "Is she," says Casimir Bright. His hand goes to the waistcoat pocket and stays there. "She always could see what a thing was worth a little before I could. It used to drive me up the wall."`],
    },
    b: {
      id: "who_constance_ibarra", kin: "ex", how: "her second husband, all adjectives; the most honest crook she ever met",
      ask: "Did you always run the shop alone?",
      says: `"I had a husband who did it with me. Casimir. My second, and by a long way my loudest. He once sold a man a chair by weeping." She polishes a spoon that's already bright. "He never lied about the price, you know. People didn't notice that about him. I did, and I married him for it, and I couldn't stand it."`,
    },
    feel: "strained",
    word: {
      known: true,
      offer: "She might be glad of some help with it.",
      gives: `"From me?" says Casimir Bright, and then he deflates by about a third. "People come down to me with a ring in a handkerchief, and I tell them it's plate, and pay them for the handkerchief. There's a jar. Everyone's name is on the handkerchief they came in. Tell her I've forty-one, and I should like to be included in whatever it is she's doing. Say it with fewer words. She'll prefer it."`,
      tell: "Casimir has forty-one rings in a jar, all with names. He'd like to help give things back.",
      hears: `Constance Ibarra stops polishing. "He kept the names," she says. "I didn't, the first month. I've had to work backwards from monograms." She breathes on the spoon and looks at herself in it, upside down. "Tell the ridiculous man he can come on Sunday. By the back door. And no goat."`,
      back: "She says Sunday, by the back door. No goat.",
      thanks: `"No goat," Casimir Bright repeats, with enormous tenderness. "Eleven years, and she knows I'd bring the goat."`,
    },
  },
  {
    a: {
      id: "who_estela_ramos", kin: "cousin", how: "her cousin across the river country, who thinks he's the funny one",
      ask: "Is all your family in hops?",
      says: `"The ones with a head for heights. My cousin Rogelio's in Pasco, on the asparagus. That's a crop for people who like looking at their shoes." She grins. "He organized two hundred people in one afternoon, and he'll tell you about it in one evening. Take a chair."`,
      met: ["I met Rogelio.", `"Did he do the bit about the asparagus not caring?" says Estela Ramos. "I gave him that. I want you to know that I gave him that, at a baptism, and he's been getting laughs on it ever since."`],
    },
    b: {
      id: "who_rogelio_mendez", kin: "cousin", how: "his cousin on the hop farm, who beat him at everything until he was sixteen and most things since",
      ask: "Do you have family up the valley?",
      says: `"My cousin Estela, in Prosser. She walks about on stilts and does arithmetic. When we were kids she'd race me the length of the field, me on the ground, her up there, and she'd wait for me at the end eating an apple." He shakes his head. "I brought the apples. I didn't work that out until I was grown."`,
      met: ["Estela says the asparagus line was hers.", `Rogelio Méndez puts his hand on his heart. "It was hers," he says. "The asparagus doesn't care. It was at my own daughter's baptism. I've told it a hundred times and I look around first, every time, in case she's in the room."`],
    },
    word: {
      offer: "I'm heading toward Pasco. Any message for your cousin?",
      gives: `"Tell him I fell off two summers ago and lay there an hour," says Estela Ramos, very lightly. "Say it as a joke. If he laughs, leave it. If he doesn't laugh, tell him I'd like it if he came at harvest."`,
      tell: "Estela fell off her stilts two summers ago. She was lying there an hour before she got up.",
      hears: `He doesn't laugh. "An hour," he says. "She told you to say it like it was funny, didn't she? She did that when our grandmother was sick." He's already looking round for somebody to hand his clipboard to. "Tell her harvest. Tell her I'll bring the apples, and I know what I'm doing this time."`,
      back: "He didn't laugh. He's coming for harvest, with apples.",
      thanks: `"Well, that's no good, he'll want feeding," says Estela Ramos. She climbs up onto the stilts rather fast, so that all you can see is her boots. From up there, after a while, she says, "Thank you."`,
    },
  },

  // ---------------- What somebody did to somebody ----------------
  {
    a: {
      id: "who_hob_larkin", how: "one of the four people he sold a map to a safe place that didn't exist",
      ask: "Did you ever find out what happened to the family with the map?", trust: 3,
      says: `"No." There's no patter at all. "It would be four people on a road in January. I know what happened to most of those." The shells sit in a row and he doesn't touch them. "I've still got the coat. I can't wear it and I can't give it away. It fits me beautifully."`,
      met: ["The Whitlows are alive. They're at Trillium Lake.", `Hob Larkin has to put his hand on the wall. "There's a lake?" he says. It comes out in an accent you've not heard him use. "There was a lake?" He starts to laugh and it goes wrong halfway. "I drew it from a biscuit tin," he says. "It was a lake on a biscuit tin."`],
    },
    b: {
      id: "who_nora_whitlow", how: "the man who sold her family a false map; she has never decided what she'd say to him",
      ask: "How did you find this place?",
      says: `"A man in the city sold us a map. We gave him my husband's coat for it." Nora Whitlow points the knife at the water, and goes on with the fish. "It was nonsense. None of the roads were there. But it had a lake on it with a mountain behind, and we'd told the children we were going to the lake, so we just kept walking until there was one. My husband's cough got bad at Rhododendron. He'd have been glad of the coat."`,
      met: ["I know the man who drew it. He's been looking for you.", `She scrapes the scales off the board into the grass before she answers. "I've hated him," she says, "and I've thanked God for him, some days both before lunch. If we'd stayed in the city that winter we'd all four be dead. I've got two children who can swim." She wipes the knife. "I don't know what you do with a man like that. Do you?"`],
    },
    feel: "strained",
    word: {
      known: true,
      offer: "I could take something to the Whitlows.",
      gives: `He goes away and comes back with a coat over his arm, a good one, brushed, and then he stands there holding it. "No," he says. "That's me making a scene. Just tell them I know it was the coat they needed. And I'm not asking for anything. Make sure you say that part. I'm always asking for something."`,
      tell: "The man who sold you the map says he knows it was the coat you needed. He isn't asking for anything.",
      hears: `Nora Whitlow looks at the mountain, and at the other one in the water. "He's still got it, then," she says. It's a long time before she says anything else. "Tell him my son's thirteen, and he's got his father's shoulders. He'll need a coat by winter." She picks up the next fish. "He can bring it himself. I'm not promising to be nice."`,
      back: "She says her son will need a coat by winter. You can bring it yourself.",
      thanks: `"Myself," says Hob Larkin. For once his hands aren't doing anything. "She'll shout at me, do you think?" You say she might. "Oh, good," he says, and he means it. "Oh, thank God."`,
    },
  },
  {
    a: {
      id: "who_constance_ibarra", how: "the girl who gave her a silver spoon for one tin; it's the one she thinks about",
      ask: "How will you know Ottoline if she comes?", trust: 2,
      says: `"A gap in her teeth, and very good manners. I asked if it was her mother's, and she said, 'It's mine, it's got my name on.' She counted the beans in the shop to be sure they were all there. She was about as high as that clock."`,
      met: ["I found Ottoline. She makes butter on Puget Island.", `Constance has the spoon out before you've finished. She holds it out to you and then finds she can't let go of it. "Butter," she says. "Is there still a gap?" You tell her there is. "Oh, I am glad. I was afraid someone would have fixed it."`],
    },
    b: {
      id: "who_ottoline_baird", how: "the lady in the clock shop, who gave her a tin of beans when nobody else would open the door",
      ask: "That's an unusual name. Is it a family one?",
      says: `"It was on a spoon. My christening spoon. I swapped it at a clock shop in Sellwood for a tin of beans." Ottoline Baird grins, and there's a gap. "Everybody else had shut the door. She had a proper bell. She called me 'madam'. I was fifteen and I hadn't washed in a month, and I went down those steps feeling like a duchess, with beans."`,
      met: ["That lady's been carrying your spoon ever since. She feels terrible about it.", `"About what?" says Ottoline Baird. You explain. She stops churning. "But we ate it," she says. "Me and my cousin. It was the good kind, with the pork in. She thinks she robbed me?" She looks honestly upset. "I've been telling people that story for years as the nice one."`],
    },
    word: {
      known: true,
      from: "b",
      offer: "Would you like me to tell her that?",
      gives: `"Yes. Say thank you, but say it so she hears it." Ottoline Baird wraps something in a dock leaf and changes her mind and unwraps it. "Say I'd like her to keep the spoon. No, wait. Say I'd like her to use it. On something with a lot of sugar."`,
      tell: "Ottoline says thank you. She'd like you to keep the spoon, and use it for something with a lot of sugar.",
      hears: `"Use it," says Constance Ibarra. She has to sit down behind the clocks where you can't quite see her. When she speaks again the accent has gone off somewhere. "I've eighty-one people on my list, and I've had her at the top of it, in red. She's been going round telling people I was kind." A clock strikes something, wrongly. "I don't know that I can cross her off. I think I'll just write it in ink."`,
      back: "Constance was very moved. I think she'll use it.",
      thanks: `"Good," says Ottoline Baird. She turns the churn a few times. "It's funny, isn't it? She was on my good list and I was on her bad one, and it was the same tin."`,
    },
  },
  {
    a: {
      id: "who_dominic_ayala", how: "sister of the man he killed; she came to every day of the trial",
      ask: "What was she like, his sister?", trust: 2,
      says: `"She wore a green coat. Every day, the same seat. She never looked away when they showed the pictures, and I did." Dominic Ayala ties in a bean stem, very loosely, so it won't cut. "Anneke. I've no right to say it like I know her. I know her coat."`,
      met: ["I've met Anneke Lund.", `He puts both hands on the fence. "Is she..." he says, and stops himself. He thinks. "No. Don't tell me how she is. That's hers. If she wants me to know she'll say so, and if she doesn't, then you shouldn't have to carry it."`],
    },
    b: {
      id: "who_anneke_lund", how: "the man who killed her brother; she went to his trial every day, and to one parole hearing",
      ask: "Who's the empty chair for?",
      says: `"My brother Peter. He laughed in the wrong places. I leave him one on the aisle." She goes on pinning a hem. "He was killed outside a bar in Walla Walla. I watched them try the man who did it, all nine days. I wanted him to look at me. On the last day he did, and it was no help whatsoever."`,
      met: ["He's still at the penitentiary. He says Peter's name when people ask why he's there.", `The pins stop. "Does he?" says Anneke Lund. "People don't. They say 'your brother'. They say 'your loss'." She takes a pin out of her mouth and looks at the point. "The gates have been open for years. I'd assumed he ran. I'd got quite used to him having run. You'll have to give me a minute with this one."`],
    },
    feel: "strained",
    word: {
      known: true,
      offer: "If you ever finish that letter, I know where she is.",
      gives: `He's gone for some time. The paper he brings back is folded once and there are five lines on it, and he holds on to it. "Don't give it to her," says Dominic Ayala. "Ask her if she'd want it. Those are different. If she says no, burn it, and don't tell me which she said."`,
      tell: "Dominic Ayala has written you a letter. He wants to know if you'd want it, before I give it to you.",
      hears: `"He asked first," says Anneke Lund. She turns the hem over and looks at the back of it. "No. I don't want it." You've started to go when she says, "Leave it on the chair." She means the one on the aisle. "It isn't for me. Let Peter have it. If I read it one night, that's between the two of us." She doesn't look round. "You can tell him it got a seat."`,
      back: "I did what you asked about the letter.",
      thanks: `"Then that's all," says Dominic Ayala. He doesn't ask you anything. He goes along the fence checking ties that he's already checked. At the end of the row he stops, with his back to you, and his head goes down, and he stays like that for a good while, holding on to the wire.`,
    },
  },
  {
    a: {
      id: "who_honora_pike", how: "a man she sent over the river in January for stealing insulin; the sentence she'd take back",
      ask: "Did you ever hear what became of Lyle Dace?", trust: 2,
      says: `"I asked at the bridge every week until the thaw. Nobody had seen him, and nobody had found him either. I've sentenced four hundred people to say they're sorry, and I've never found out where to go and serve mine."`,
      met: ["Lyle Dace is alive. He's growing lilacs in Woodland.", `She doesn't thank you. She takes out a pencil and a very worn notebook, turns back through nearly all of it, and writes something small in a margin. "The record should show it," she says. Her hand isn't quite steady. "It has had a question mark on it for three years, and that isn't a finding."`],
    },
    b: {
      id: "who_lyle_dace", how: "the judge who sent him out of the city in January, for something he did do",
      ask: "What brought you over the river?",
      says: `"A judge. I stole insulin for my wife, and I got caught, and I was guilty." Lyle Dace snips a dead head off and pockets it. "She asked me if I'd do it again. I said yes. She looked at me like I'd handed her something heavy. I've had worse people do me kindnesses."`,
      met: ["The judge thinks she got your case wrong.", `"She did," says Lyle Dace, not unkindly. "But she let me talk. You'd be amazed how few people did. I was a thief everywhere else, and in there I was a fellow with a wife." He looks at the scissors. "How does she stand it? Being the one who says?"`],
    },
    feel: "strained",
    word: {
      known: true,
      offer: "Do you want to take the sentence back?",
      gives: `"I can't take it back. He's served it." The judge draws herself up. "I can vacate it. That's a proper word, and it means it was never good. Tell him that. Tell him he may come home, and that if anyone at the bridge says otherwise they can come and see me, and bring the paperwork."`,
      tell: "The judge has vacated your sentence. She says you can come home, and that it was never good.",
      hears: `Lyle Dace sits down among the lilacs. "Vacated," he says. He tries it a few times. "Joyce got the insulin, you know. That's the thing. She had fourteen months out of what I took. She sent word when it ran out, not to come, there'd be nothing to come for." He turns a leaf over. "I think I'll go and tell the judge that. Not to make her feel bad. She'll want it for the record."`,
      back: "He says Joyce had fourteen months out of what he took. He thinks you'd want it for the record.",
      thanks: `Honora Pike writes it down. She writes for longer than the sentence needs. "She climbed up here to thank me," she says. "She'd have had it in her then. She was standing there well, and she was well because he stole it, and she didn't say." She closes the book. "No, of course she didn't. She thought I'd ask for it back."`,
    },
  },
  {
    a: {
      id: "who_lorna_teague", how: "borrowed her best awl for an afternoon, before the snow, and hasn't been seen since",
      ask: "Who has your awl?",
      says: `"Clyde Purvis. Nice manners, terrible boots. Said he'd only the one hole to make." She looks at the painted outline on the wall. "I liked him, too. That's what stings. I even told him it was my teacher's."`,
      met: ["Clyde Purvis is in Baker City. He's set up as a cobbler.", `"With my awl," says Lorna Teague. She lays down what she's holding. "He's opened a business. With my awl. In Baker." Her mouth's twitching. "Is he any good?"`],
    },
    b: {
      id: "who_clyde_purvis", how: "the saddler whose awl he borrowed, and built a trade on, and hasn't the nerve to take back",
      ask: "That's a beautiful awl. Where did you get it?",
      says: `Clyde Purvis puts it behind his back, which doesn't help. "It's on loan," he says. "From a lady in Pendleton. For an afternoon." You wait. "It was a while ago. It snowed. Then I'd mended one fellow's boots, and he told another fellow. Every pair I do, I think, that's the last one, and then I'm taking it home."`,
      met: ["Lorna hopes you sit on it.", `"I have," says Clyde Purvis humbly. "Twice."`],
    },
    feel: "strained",
    word: {
      offer: "Shall I tell him you want it back?",
      gives: `"I've wanted to say this to somebody for a year." She takes a breath, and then she only sounds tired. "Tell him my eyes aren't what they were. Tell him I'm looking for somebody who can already make a hole in a straight line, and I'd supply the awl."`,
      tell: "Lorna's eyes aren't what they were. She needs somebody who can already use an awl.",
      hears: `Clyde Purvis brings it out from behind him and looks at it. "She's offering me a job?" he says. "I stole her awl." You point out that he borrowed it. "For a year!" He sits down on somebody's finished boots. "Tell her I'll come when I've done the ones I've promised. It's eleven pair. Tell her I'll walk. I've got the boots for it now."`,
      back: "He's coming when he's finished eleven pairs of boots.",
      thanks: `"Eleven pair," says Lorna Teague. "And he'll finish them first. Hm." She goes over to the wall and rubs at the outline with her thumb, as though it might need freshening up. "I'll make him do nothing but straight lines for a month. I'll be horrible. I can't wait."`,
    },
  },
  {
    a: {
      id: "who_nestor_quan", how: "Mrs. Abbot's daughter; he was nineteen minutes too late, and she has never blamed him, which he can't bear",
      ask: "Do you still see Mrs. Abbot's family?", trust: 2,
      says: `"Her daughter, Frances. I bring her letters. She always gives me water and asks about my knees." Nestor Quan spins a pedal backwards. "She's so nice about it. I ride round the block first, so that I don't come in out of breath. I don't want her to think I'm showing her that I hurried."`,
    },
    b: {
      id: "who_frances_abbot", how: "the courier who brought her mother's insulin nineteen minutes late; she knows he rides round the block",
      ask: "Do you get much post out here?",
      says: `"Nestor brings it over from Mosier, bless him. He was bringing my mother's insulin the day she died." Frances Abbot looks up the hill, where the road comes down. "He ran the last three miles pushing that bicycle. He had blood in his shoes. He goes round the block now before he knocks. I can see him from the kitchen, going past with his face all arranged."`,
      met: ["Nestor thinks about those nineteen minutes a lot.", `"He would. I've never found the way to tell him." She lowers her voice. "She'd stopped taking it, you see. Mother. She had four days' worth in the drawer. She'd decided. I found it after, and I thought, if I tell that boy, I've told him what she did, and if I don't, he goes on running. I've not told a soul till now."`],
    },
    word: {
      known: true,
      from: "b",
      offer: "Do you want me to tell him?",
      gives: `Frances Abbot folds a dishcloth into four. "Yes," she says. "I ought to do it. But I'd make him tea, and he'd be so polite, and I'd lose my nerve. Tell him it was in the drawer. Tell him she'd have liked him to be early, just for the company."`,
      tell: "Mrs. Abbot had four days' insulin in her drawer. She'd stopped taking it. Frances wanted you to know.",
      hears: `The wheel he was spinning ticks slower and slower and stops. "In the drawer," says Nestor Quan. He's working out a gradient, you'd swear, some long slope with a number on it. "So if I'd had three spares..." You shake your head. He nods. He goes on nodding. "She let me have it," he says. "Frances. She let me be sad about the wrong thing, because the right thing was private. That's an awful lot of glasses of water."`,
      back: "I told Nestor.",
      thanks: `"Did he say anything?" says Frances Abbot, and then, "No, don't." The next time a bell comes down the hill she's at the window. It doesn't go round the block. It comes straight to the door. She puts the kettle on with both hands.`,
    },
  },
  {
    a: {
      id: "who_skye_halloran", how: "was sailing number six when the seam went; Skye has never told her it was the seam",
      ask: "Who was sailing number six?", trust: 2,
      says: `"Marnie Cole. Best hands on the river. She went over the side in March with forty boxes of apples and she swam it, man, she swam it, and she got out laughing." They aren't smiling. "She said, 'Hit a rock.' And I said, 'Yeah.' That's it. That's the whole thing I did. I said yeah."`,
      met: ["Marnie's running the ferry at Westport.", `"That's a barge on a rope," says Skye Halloran. "That's Marnie Cole on a rope." They look out at the kites for a while. "She used to say cable ferries were for people who'd given up. Did she say why she's... no. I know why. I know exactly why."`],
    },
    b: {
      id: "who_marnie_cole", how: "built the barge that sank under her; she knows perfectly well it wasn't a rock",
      ask: "Have you always worked a cable ferry?",
      says: `"God, no. I sailed for Skye Halloran, up at Hood River. Kite barges. Then I had to swim home from one." She leans on the winch. "I've got a kid now. I like a boat with a rope on it. You always know where it's going."`,
      met: ["Skye says you hit a rock.", `"Skye does say that." Marnie Cole spits neatly downwind. "There's no rock there. It's two hundred feet deep. I had my hand on that seam when it went, I felt every thread. I said rock because they were standing on the bank looking like that. I figured they'd tell me when they were ready. It's been two years. I'm still a bit ready."`],
    },
    feel: "strained",
    word: {
      known: true,
      from: "b",
      offer: "Should I tell Skye you know?",
      gives: `Marnie Cole lets the cable run a few feet while she thinks. "Say there's no rock," she says. "Say it nicely. And say I've got a deck here that leaks, and I'd like someone fussy to look at it."`,
      tell: "Marnie says there's no rock. And she's got a deck that leaks, and wants somebody fussy.",
      hears: `Skye Halloran's face does several things. "She knew," they say. "She knew on the bank." They sit down on a coil of line. "Two years I've been unpicking seams at night, and she just, she let me off, before I'd even..." They wipe their nose. "Fussy. Oh, I can do fussy. Tell her I'm bringing the good thread. Tell her I'm bringing, like, all of it."`,
      back: "Skye's on the way with thread. A lot of thread.",
      thanks: `"Took them long enough," says Marnie Cole. She looks at the winch, and the rope, and the slow brown water. Then she looks up, as people do who've sailed, to see what the wind's doing. "Sick wind," she says, to nobody.`,
    },
  },
  {
    a: {
      id: "who_solomon_reed", how: "his house was one of two on fire; the engine had water for the other one",
      ask: "Who do you save the tenth fish for?", trust: 2,
      says: `"Gentleman lives out by the levee. I leave it on the step, and he leaves the paper folded for next time." Solomon Reed checks the color of the smoke. "I've never knocked. I know how to go through a door. I never learned how to stand in front of one."`,
      met: ["I've met Arthur Wendell.", `"That's his name?" says Solomon Reed. He says it over to himself, in that slow rumble, with the lid in his hand and the smoke getting away. "I knew the number of the house," he says. "I never let myself find out the name."`],
    },
    b: {
      id: "who_arthur_wendell", how: "leaves smoked fish on his step and thinks he doesn't know who it is; he watched him choose",
      ask: "Somebody's left you a fish.",
      says: `"Every Friday. He walks very softly for such a big man." Arthur Wendell unfolds the paper and smooths it on his knee. "He was on the engine, the night of the fires. I stood in my yard and watched him look at my house, and look at the Navarros', and look at mine. They had four children in there. I'd have thrown him in the river if he'd picked us."`,
      met: ["He thinks you don't know who he is.", `"I know he does. I thought at first that I'd let him have it. Being secret." The old man folds the paper again, into the same creases. "My wife was upstairs. She was already gone, God rest her, since the Tuesday. Nobody knew that but me. I hadn't told anyone. So he's been bringing me fish for three years, over somebody he couldn't have saved."`],
    },
    word: {
      known: true,
      from: "b",
      offer: "He ought to know that.",
      gives: `"He ought. I'm eighty-one, and I've been enjoying the fish. That's the truth of it, I was afraid they'd stop." Arthur Wendell looks at you to see what you make of that. "Tell him there was nobody in the house. Say it in those words, they'll have a way of saying it. And tell him to knock."`,
      tell: "Arthur Wendell says there was nobody in the house. And he says to knock.",
      hears: `Solomon Reed stands exactly where he is. "All clear," he says after a while, very low, not to you. It's what you'd say into a radio. He puts the lid back on, and finds it's the wrong way up, and turns it over. "Say that again," he says. You say it again. Behind him the smoke has turned from white to blue. "He wants me to knock," says Solomon Reed.`,
      back: "I told him there was nobody in the house.",
      thanks: `"Good," says Arthur Wendell. "Good." On the step there's a second chair you don't remember, and the paper on it hasn't been folded. "I've told him the fish wants more salt," he says. "I've been wanting to tell him that for three years."`,
    },
  },

  // ---------------- Friends, rivals and correspondents ----------------
  {
    a: {
      id: "who_leopold_haas", how: "the lamp on Mount Tabor, whom he and his wife used to answer, and stopped answering",
      ask: "Did you ever talk to Mount Tabor yourself?",
      says: `"We did. Every clear night, for two years. She's extremely terse. I once sent her a rather good paragraph about Saturn, and she sent back 'Noted.'" Leopold Haas looks at the eyepiece and not through it. "My wife thought that was the funniest thing she'd ever read."`,
    },
    b: {
      id: "who_selma_brandt", how: "the astronomer on Council Crest; there were two of them, and then the light stopped",
      ask: "Who used to signal from Council Crest?",
      says: `"Two of them. He'd dictate, she'd send. You could tell." The shutter clicks once. "He'd go on about a planet, and she'd put in bits of her own. 'He means it's pretty.' 'He's lost his glasses.' I never told him I knew which was which. I'd liked her a good deal before I noticed I'd never met her."`,
    },
    word: {
      offer: "I could tell Tabor why you stopped.",
      gives: `"It's one word, isn't it?" He has the cap of the eyepiece in his hand and keeps screwing it on. "She asked, 'How are you both.' You may tell her there's one of us. Tell her Miriam always thought 'Noted' was splendid. I should have sent that. It's only a few letters more."`,
      tell: "It's only Leopold up there now. Miriam died in April. She thought 'Noted' was splendid.",
      hears: `Selma Brandt doesn't speak. She turns the lamp to the west, a thing she hasn't done since the spring, and starts sending. It's slow, and it goes on much longer than you'd have thought she had words for. "Miriam," she says, when it's finished. "I had her down as M. I've got every one of hers written down, you know. The bits she put in. He'll want those."`,
      back: "Tabor knows now. She's kept everything Miriam ever sent.",
      thanks: `"All of it?" says Leopold Haas. He takes the cap off the eyepiece. He looks east, at the dark lump of the hill, and there's a light on it, going on and off, on and off. "Oh," he says. "She's asking if I've found my glasses."`,
    },
  },
  {
    a: {
      id: "who_skye_halloran", how: "the kid with the kites in Portland, whom they admire enormously and have never met",
      ask: "Is there anybody else who does what you do?",
      says: `"There's this kid in Portland. Does signals. With kites. Four hundred people looked up and ran because he flew a red one, and nobody got hurt." Skye shakes their head slowly. "I move apples, man. That kid moved four hundred people."`,
    },
    b: {
      id: "who_benny_tran", how: "the barge builder at Hood River, whose sails he's heard about from everyone who comes down the Gorge",
      ask: "Do you know anybody else who flies kites?",
      says: `"There's someone up at Hood River who sails, like, a house. With kites. I've heard about it from nine different people and they all do this." Benny Tran holds his arms out as wide as they'll go. "I'm not going to write to them or anything. What would I say? 'Hi'?"`,
    },
    word: {
      offer: "I could say hi to him for you.",
      gives: `"Yes. Just 'Hi'. But, like..." They spread their arms. "Sixty feet of it. You have to do it big. Can you do it big?"`,
      tell: "Hi. From Skye, at Hood River. I was told to do it big.",
      hears: `Benny Tran goes red to the ears. "Skye Halloran said hi?" he says. "To me? What did they say it like?" You do it again, bigger. A man walking a dog stops to look. "Okay," says Benny Tran. "Okay. I'm going to need more orange."`,
      back: "He says hi. He's going to need more orange.",
      thanks: `Skye Halloran whoops loud enough that three people on the beach turn round. "He's going to do one," they say. "He's going to put it up there. We'll never even see it. That's so good."`,
    },
  },
  {
    a: {
      id: "who_florian_webb", how: "the midwife who delivered Grace on the floor of the carousel house",
      ask: "Who's Grace?", trust: 3,
      says: `"She was born in there, behind the band organ, in January. Noemi Castellano came across the city on a bicycle with ice on the spokes, and told me to boil something. I asked what. She said, 'Anything, you're in my light.'" He strokes the wooden leg with his thumb. "I boiled my gloves."`,
    },
    b: {
      id: "who_noemi_castellano", how: "keeps the carousel; he burned a horse to keep a newborn warm, and boiled his gloves",
      ask: "Have you ever delivered one somewhere strange?",
      says: `"On a carousel. Not turning, I'm not a savage. It was eleven degrees, and the fellow who runs it went and got one of his own horses and broke it up for the stove. He was crying so hard he could barely lift the axe." She finds the knot on the string without looking. "That's hers. I've done it in a different color."`,
    },
  },
  {
    a: {
      id: "who_abdi_warsame", how: "the preacher round the corner; Mrs. Petrossian sits in her second row",
      ask: "Does anyone check on your patients when you can't?",
      says: `"Reverend Tull has most of mine on Sundays. She counts them for me. She doesn't know that's what she's doing." He squares a stack of labels. "At least, I've always supposed she doesn't."`,
      met: ["Does Reverend Tull know about the white pills?", `Abdi Warsame's hands stop. "Why would you ask me that?" he says, very pleasantly. He looks at the door, and then at the bottle. "Mrs. Petrossian has a great deal of faith in those pills," he says. "I should not like anyone in the faith business to look at them closely."`],
    },
    b: {
      id: "who_josephine_tull", how: "the pharmacist; she knows what's in the pills, and so does the patient",
      ask: "Do you know the pharmacist on Sandy?", trust: 3,
      says: `"Abdi? He's kept half my congregation on their feet." Josephine Tull puts down a chair and looks both ways. "He gives Mrs. Petrossian a little white pill for her heart. She's known it was chalk since Easter. She was a school chemistry teacher, love. She takes it every morning because he looks so worried until she does. You're not to say a word. It's working on both of them."`,
      replies: [
        ["I won't tell him.", `"Good. There's lying, and there's two people holding a door open for each other." She picks the chair back up. "I'd preach on it if I could think how."`, 1],
        ["He'd want to know.", `"I daresay he would. And then he'd have to stop, and she'd have to stop, and what would they talk about?" She considers you. "You might be right. I do go back and forth on it."`],
      ],
    },
  },
  {
    a: {
      id: "who_osgood_finch", how: "his opposite number at Lone Fir; they divided the city's dead between them",
      ask: "How did you and the caretaker at Lone Fir divide things up?",
      says: `"Indoors and outdoors. We shook hands on it across a wheelbarrow." The candle doesn't waver. "There was one awkward case, a gentleman half in and half out, owing to a landslip. We take him in alternate years."`,
    },
    b: {
      id: "pdx_caretaker", how: "reads the names at the mausoleum; the only person who asks after the ledger",
      ask: "Does anybody help you with the names?",
      says: `"Mr. Finch, at the mausoleum. He reads his aloud. I send him the spellings." The caretaker closes the ledger over a finger. "He has a space of his own there, beside his wife. He mentioned it once, as one might mention the weather. I've written him in already, in pencil. I thought someone ought to have it ready who'd do it properly."`,
    },
  },
  {
    a: {
      id: "who_carol_lindgren", how: "let the zoo out, upstairs; they trade mushrooms for gossip through an elevator shaft",
      ask: "Who do you talk to, down here?",
      says: `"Pip, from the zoo. She lets a basket down the elevator shaft on a rope. Mushrooms go up, news comes down. She shouts it, and by the time it gets to me it's mostly vowels." A small laugh in the dark. "I once spent a week believing somebody had married a goat."`,
    },
    b: {
      id: "who_pip_marsh", how: "lives at the bottom of the station; Pip has been trying to talk her upstairs for three years",
      ask: "Who's the basket for?",
      says: `"Carol. She's at the bottom of the shaft. Two hundred and sixty feet, straight down." She tugs the rope, and something far below tugs back. "I got a peacock up out of a storm drain once. You don't pull. You just sit there with something nice, and you're there again tomorrow. She came up nine steps in June."`,
    },
    word: {
      from: "b",
      offer: "I'm going down there. Anything for Carol?",
      gives: `"Tell her there's a baby." She sees your face. "An otter! In the penguin pool. It can't swim yet, it just sort of bobs and shouts. Tell her you can only see it from the top. Don't say it like I told you to say it."`,
      tell: "There's a baby otter in the penguin pool. It can't swim yet. You can only see it from the top.",
      hears: `"Pip told you to say that," says Carol Lindgren. You say nothing. "It's all right. She's not very subtle. She tried it with a sunset." You hear her shift her feet. Then her voice comes from a little higher up than it did. "Does it really shout?"`,
      back: "I told her about the otter. She asked if it really shouts.",
      thanks: `Pip Marsh clutches the rope in both hands. "She asked something," she whispers. "Oh, that's good. That's ears forward, that is." She sits down with her back against the elevator doors. "I'll just be here, then. With something nice."`,
    },
  },
  {
    a: {
      id: "who_harlan_moss", how: "sharpens his axe every month, and they've agreed not to discuss why it never needs it",
      ask: "Do you ever use that axe?",
      says: `"No, sir. The smith puts an edge on it the first of every month. Doesn't say anything. Holds it up to the light and then looks at me." Harlan Moss pats the handle. "I said once that it's for wood. I don't own a stove."`,
    },
    b: {
      id: "pdx_smith", how: "guards the statue; brings in an axe every month that has never cut anything",
      ask: "Who's the big fellow with the axe?",
      says: `"Moss. Stands by the statue." The hammer comes down twice. "Brings me that axe every month. Never been used. I take the edge off the one I put on, and put it back." Twice more. "I've made things that got used. It's a nice change."`,
    },
  },
  {
    a: {
      id: "who_geraldine_poole", how: "guards the bridge her flour comes over, and has views on pie, which is Geraldine's business",
      ask: "Where does your flour come from?",
      says: `"Off Sauvie Island, if that Merle on the bridge is in a mood to let it. I sent her a pie once to sweeten her. She sent the dish back with a note. 'Crust's a bit serious.'" Geraldine is scarlet with delight. "A bit serious! I've had it framed. Nobody's been that rude to me since me mother."`,
    },
    b: {
      id: "who_merle_haskins", how: "the baker across the river, who sends a pie over every fall to be insulted",
      ask: "Whose is the best pie you've had?",
      says: `"There's a woman in Multnomah Village makes an acorn one," says Merle Haskins. "First year it was like eatin' a barn. Second year it was like eatin' a nicer barn. She sends it over every fall and I write her exactly what I think." She resettles the hat. "Last year's was perfect. I put 'comin' along'. I wasn't goin' to have her stop."`,
    },
    word: {
      offer: "What do you want to know about last year's pie?",
      gives: `"I want to know what she really thought. 'Coming along,' she wrote! I'd been up two nights with that lattice." Geraldine folds her arms. "You ask her to her face. Say I can take it. I can't, but you say it."`,
      tell: "Geraldine wants to know what you really thought of last year's pie. She says she can take it.",
      hears: `"Can she," says Merle. She looks left down the bridge and right down the bridge. "Well, you tell her I sat down," she says. "I had one bite standin' up, and I went and sat down, and I didn't stop anybody for a quarter of an hour. Whole army could've come across." She pulls the hat down. "And you tell her the crimpin's sloppy, so she don't get ideas."`,
      back: "Merle had to sit down. She didn't stop anybody for a quarter of an hour. And she says the crimping's sloppy.",
      thanks: `"She sat DOWN," Geraldine shouts, to the entire village. A shutter opens over the road. "She left her post for my pie!" She grabs you and kisses you on the forehead and leaves flour there. Then she goes in, and you hear, distinctly, "Sloppy? Sloppy?"`,
    },
  },
  {
    a: {
      id: "who_edith_varga", how: "the child who used to run across Hawthorne without looking, and now shows films there",
      ask: "Did you know the projectionist as a child?",
      says: `"I had that one by the hood every morning for six years. Always halfway through some story, always halfway across the road." Edith Varga smiles at the traffic there isn't. "Now I go on Fridays. I sit in the second row, and when somebody in the film runs into the street, I put my hand out. I can't help it. The whole row does it with me now, and I pretend to be annoyed."`,
    },
    b: {
      id: "pdx_projectionist", how: "the crossing guard, who by their own count saved them about nine hundred times",
      ask: "Do you get any regulars?",
      says: `"Second row, on the aisle. Mrs. Varga. She was my crossing guard! Every Friday somebody on screen runs out into traffic, and up goes that hand." The projectionist does it, palm out, magnificent. "Last month the entire audience did it with her. I've seen Casablanca two hundred times and I had to go and stand in the booth by myself."`,
    },
  },
  {
    a: {
      id: "who_tallulah_greene", how: "the fiddler at the ballroom, who wants her to sing on a Saturday and keeps asking",
      ask: "Would you ever sing on a stage again?",
      says: `"The bandleader over at the ballroom asks me every month. Sends a boy with a flower. I say, 'Honey, I do bridges now.'" She hums something and leaves the end off. "That stage has two microphones. Nobody's thought to put one away."`,
    },
    b: {
      id: "pdx_bandleader", how: "the finest voice in the city, and she won't sing indoors",
      ask: "Who would you most like to have up on that stage?",
      says: `"Tallulah Greene, darling, no contest. I saw the Greene sisters when I was nineteen and I went home and sold my drums." The bandleader plays four notes very softly. "She stops, in 'Deep River'. There's a line she leaves for her sister. I've stood under that bridge with a fiddle in my hand. I know the part. I'd never in my life presume to play it."`,
    },
    word: {
      from: "b",
      offer: "Have you told her that?",
      gives: `"Told her I stood in the dark and didn't play? No, friend, I sent flowers, like a coward." The bow goes back in its case and comes out again. "Say I'm not asking her to sing. Say that if she ever wanted that line just held for her, not sung, only held, there's a fiddle that knows how to keep quiet."`,
      tell: "The bandleader isn't asking you to sing. But there's a fiddle that would hold your sister's line for you, if you ever wanted it held.",
      hears: `Tallulah Greene listens to the arch for the full four seconds, although nobody's made a sound. "Held," she says. "Not filled." She takes your chin in her hand and has a look at you, to see if you made that up. "Well, now. That's somebody raised right. You say I rehearse Tuesdays, and if a person happened to be under this bridge with a fiddle, I don't own the bridge."`,
      back: "She rehearses on Tuesdays, and she doesn't own the bridge.",
      thanks: `The bandleader lets out a yell that brings two people in from the lobby. "Tuesday!" Then, holding the fiddle out at arm's length and frowning at it, "Four notes. I've got till Tuesday to learn how to play four notes."`,
    },
  },
  {
    a: {
      id: "who_yusuf_demir", how: "gave him a queen in a matchbox; the swarm on his roof is the one that got away",
      ask: "How did you come to have bees up here?",
      says: `"From the beekeeper on Alberta! A queen, in a matchbox. 'She'll do the rest,' I am told. What rest? I am an insurance man." He glares at a passing bee, and then moves a flower nearer to it. "Now there is a second lot, in the wall. Wild. Nobody invited them. They have better honey. I don't say this in front of mine."`,
    },
    b: {
      id: "pdx_beekeeper", how: "keeps tomatoes on Montgomery Park, and shouts at the girls in Turkish; they like it",
      ask: "Do you ever give any of the bees away?",
      says: `"I gave Yusuf a queen. He was so frightened of her. He carried her over the bridge inside his hat and he sang to her the whole way, so she'd think it was normal." The beekeeper smiles at nothing much. "He says he shouts at them. I've been up there. He says good night to them by name."`,
    },
  },
  {
    a: {
      id: "who_cormac_dunn", how: "dives under the piers; he's afraid of what she might bring up",
      ask: "Do you know any of the people who work the river?",
      says: `"Lupe, the diver. She checks my piers and tells me what's cracked. Won't take anything for it." He watches the water a while. "She asked me once if there was anything down there I'd like to have back. I said no. She looked at me a good long time."`,
    },
    b: {
      id: "who_lupe_salazar", how: "the bridge operator; she found his key, and knows what it means that it was in the river",
      ask: "What's the strangest thing you've brought up lately?", trust: 3,
      says: `"A key. Brass tag. 'Burnside. Control. Do not remove.'" She turns her hand over as if it might still be in it. "Middle of the channel. You don't drop a thing like that. That's a throw. I know the man whose key it was, and I know there were nine hundred people on that bridge. So I can do the math." She shrugs. "I put it back."`,
    },
    word: {
      from: "b",
      offer: "You put it back? Does he know?",
      gives: `"No. You could tell him." Lupe thinks how to put it. She doesn't like to waste any. "Tell him it's still where he threw it. Tell him nobody's going to bring it up."`,
      tell: "Lupe found your key. She put it back where you threw it.",
      hears: `Cormac Dunn puts one hand on the rail of the bridge. It's a while before he speaks, but he's a man who's comfortable with that. "She'd have read the tag," he says. "She'd have known, then." He nods slowly. "Three years I've been waiting for somebody to come up out of that river and ask me for it."`,
      back: "I told Cormac about the key.",
      thanks: `"And?" says Lupe. You tell her. She does the big laugh, short, and then rubs her nose with the back of her wrist. "Good. That's a good bridge. I'll go look at pier three."`,
    },
  },
  {
    a: {
      id: "who_juniper_vale", how: "runs the kitchen, and hasn't mentioned the sacks in January",
      ask: "Who actually keeps this place going?",
      says: `"Officially? Everyone. Rotating. There's a wheel." Juniper points at it. It's got a sock on it. "Unofficially, Biscuit, who will tell you Biscuit isn't in charge while handing you a bowl you didn't know you needed. I've never once got a lie past that kitchen. I've only... I've only ever tried the once."`,
      met: ["Do you think Biscuit knows about the sacks?", `Juniper Vale goes a bad color. "What sacks," they say. Then, "What did Biscuit say? No. Don't. If Biscuit knows, then it's been known all year, and nobody shouted at me, and that's so much worse." They pick up the toaster and put it down. "That's so much kinder. God."`],
    },
    b: {
      id: "commons_cook", how: "moved food at night the first January, and has been trying to make up for it ever since",
      ask: "Did you ever run short in here?", trust: 3,
      says: `"January, the first year. There's a list on that wall says how many sacks. I can count." Biscuit stirs. "Somebody'd shifted eleven of 'em, nice and tidy, and written it up so it'd balance. I know who. Kid had been sick with it. I put a bit extra in their bowl and I kept my mouth shut." A long, slow turn of the spoon. "I've never settled whether that was right. I'd like it if somebody argued with me."`,
      replies: [
        ["They fed forty people.", `"They did. And they decided for forty people." Biscuit nods. "Both of those have been in this pot a year, and they won't mix."`, 1],
        ["Everybody should have been told.", `"Yep. That's the other side of it. That's a proper argument." You get a second ladle. "I'll bring it to a meeting. When the kid's ready to be in the room."`, 1],
      ],
    },
  },
  {
    a: {
      id: "who_tobias_grant", how: "whoever sends down the crossword every month, always filled in, always right",
      ask: "Who do you think does your crossword, up on the ridge?",
      says: `"An old soldier, I've always imagined! Retired. Pipe. Somebody who had Latin." Tobias Grant beams. "He got 'antediluvian'. I've started writing them for him, if I'm honest. I put in a hard one each month and wait. It's the most sustained conversation I have with anybody."`,
      met: ["It's Caleb, on the gate. He's a kid.", `"A boy?" says Tobias Grant. He sits down on a stack of last week's. "He got antediluvian. He got 'sesquipedalian', from four letters!" He looks quite undone. "Who's he got to talk to up there? No, I see. No, of course. He's been talking to me."`],
    },
    b: {
      id: "who_caleb_stroud", how: "prints the paper; Caleb does his crossword on night watch and sends it down with no name on it",
      ask: "What do you do up here all night?",
      says: `"Watch the trees." He checks behind him. "There's a paper comes up with the salt. From Stevenson. It's got a crossword. We're not supposed to have it, so I send it back down after." His ears go pink. "I don't put my name. I just think whoever does it would want to know somebody finished."`,
    },
    word: {
      known: true,
      offer: "Do you want me to take him anything?",
      gives: `Tobias Grant tears a sheet off the press before it's dry. "Next month's. It isn't out. Nobody's seen it." He can't keep still. "Tell him eleven across is for him. Tell him I'm most awfully sorry about nineteen down, it's a cheat."`,
      tell: "The editor sent you next month's crossword. He says eleven across is for you.",
      hears: `Caleb takes it in both hands, by the edges. He reads it where he's standing, with his lips moving. "Eleven across," he says. "'One who keeps the gate, and leaves it open.' Six letters." He counts. He looks up at you, and you see him get it, and see him not say it. "Tell him nineteen down's a cheat," says Caleb, in a very odd voice.`,
      back: "He says nineteen down's a cheat.",
      thanks: `"It is! It is a cheat!" Tobias Grant is overjoyed. He finds a pencil and writes something at the bottom of a page that's already set. "I'm going to have to start running two," he says.`,
    },
  },
  {
    a: {
      id: "who_delia_strong", how: "looks after the machinery; they don't tell each other the bad news",
      ask: "Do you trust whoever's running the dam?",
      says: `"More than the ones who built it." Click. "The dam keeper talks to it. I've heard that through the wall at night. I talk to the fish. We've agreed that neither of us heard anything."`,
    },
    b: {
      id: "gorge_dam_keeper", how: "counts the fish, and has started walking the wall every morning, which means she's seen something",
      ask: "Who's the woman at the fish ladder?",
      says: `"Delia. Counts salmon. Only person here who's never told me it'll be fine." The dam keeper listens to a noise, and decides it's allowed. "Her people had the falls, before. My people had this. She'd be within her rights to stand there and cheer when it goes. She brings me coffee."`,
    },
  },
  {
    a: {
      id: "who_june_nakashima", how: "keeps the trees on the ridge; they swap cuttings and argue about pruning",
      ask: "Who taught you to prune?",
      says: `"I had flowers for forty years. Cut flowers. I'd never kept one alive on purpose." June laughs. "Amos Reddick came down from the arboretum and watched me with the first cherry. He said, 'Ma'am, are you mad at it?' He comes by in February now, to see that I'm not mad at it."`,
    },
    b: {
      id: "who_amos_reddick", how: "keeps the cherries on the waterfront; she's the only one he's shown the fir",
      ask: "Do you ever come down off this hill?",
      says: `"February. I go see Miss June's cherries, down on the river. She lost one the year the water came up, and she'd left the stump standing with a ribbon on it." Amos Reddick shakes his head. "I told her a stump don't need a ribbon. She said, 'No, but I do.' I been thinking about that for two years. I brought her up here and showed her one of mine."`,
    },
  },
  {
    a: {
      id: "who_marguerite_sloane", how: "writes up the people she finds, one page each",
      ask: "What happens to the names, once you've found them?",
      says: `"They go up to Ignatius, at Powell's. He asks me what was in the pockets. Nobody else ever has." Marguerite wrings out a cloth. "One boy had a library card and eleven acorns. I thought it was nothing much. Ignatius got a whole page out of the acorns, and when his aunt came, that's the bit she read twice."`,
    },
    b: {
      id: "who_iggy_bell", how: "brings him the people from the river; he keeps one page blank for her and hopes not to need it",
      ask: "Who brings you the names nobody knows?",
      says: `"Marguerite Sloane. She takes people out of the river, and washes them, and comes all the way up here with what was in their pockets." He takes a moment. "She's never asked me about her own daughter. I've never offered. There's a sheet of the good paper I've been keeping back, though, and I think she's seen it. She put her hand on it once and moved it to the bottom of the pile."`,
    },
  },
  {
    a: {
      id: "who_clementine_archer", how: "dresses the windows downtown; the only woman in Portland who does her own hair and is right to",
      ask: "Does anybody in this city not come to you for a haircut?",
      says: `"One. Lucille Fontaine, at Pioneer Place. She does her own, with pinking shears, and it's divine, and I will never forgive her." The scissors snip at nothing. "I sent her a card with a free appointment on it. She put it in the window, darling. On a mannequin. With my haircut."`,
    },
    b: {
      id: "who_lucille_fontaine", how: "the hairdresser on 23rd, with whom she's been having a delicious feud for years",
      ask: "Who did that one's hair? The blonde.",
      says: `"That's a Clementine Archer! Nine-week wait, before. I copied it off a woman at the fountain, strand for strand." Lucille turns the blonde's head to the light. "She's furious. She came all the way down here at dusk to be furious, and she stood out there on the bricks and looked up at my ladies for the longest time. Then she fixed that one's fringe through the broken pane and went home."`,
    },
    feel: "rival",
  },
  {
    a: {
      id: "who_nora_whitlow", how: "the innkeeper up the road, who takes their fish and has never once asked how they got there",
      ask: "Who are your neighbors out here?",
      says: `"There's Timberline up the road. The host takes our trout and gives us candles and news." She rinses the board. "The first winter we walked in there half frozen, and nobody said, 'Where have you come from?' They said, 'Do the children like cocoa?' It was hot water with a bit of bark in it. They still talk about it."`,
    },
    b: {
      id: "or_lodge_host", how: "the family at Trillium Lake, who bring trout up on Fridays",
      ask: "Where do you get fresh fish up here?",
      says: `"Nora Whitlow, down at Trillium. She and her two bring it up on a sled." The host lowers their voice, though there's no one near. "Her husband's in the trees behind the lodge. She asked for somewhere with a view. The boy goes round there on Fridays by himself, while we're weighing the fish. We weigh it very slowly."`,
    },
  },
  {
    a: {
      id: "who_teddy_achterberg", how: "set his leg, and has been bullying him down the corridor ever since",
      ask: "Who set your leg?",
      says: `"The nurse here. She said it'd hurt, and then she said it hadn't hurt yet, and then it did." Teddy Achterberg flexes his foot with great care. "She makes me do the corridor twice a day. I told her I'd walked here from the Blue Mountains on it. She said, 'I can see that.'"`,
    },
    b: {
      id: "or_hot_lake_nurse", how: "her worst patient and best company",
      ask: "Is that young man going to walk again?",
      says: `"Teddy? He'd better, he's eating enough." The nurse checks down the corridor. "He had it splinted with a street sign when he came in. ADAMS AVENUE. He talks in his sleep, you know. He does the alphabet. A is for apple, all the way through, in a sort of old lady's voice."`,
    },
  },
  {
    a: {
      id: "who_ottoline_baird", how: "runs the ferry; brings the news, takes the butter",
      ask: "Do you get off the island much?",
      says: `"Tuesdays, on Marnie's rope. I take the butter over to Westport." Ottoline Baird scrapes down the churn. "She lets me work the winch if there's nobody important. She says I've got the shoulders for it. I'm not to tell her boy that you can steer it by leaning."`,
    },
    b: {
      id: "who_marnie_cole", how: "makes the butter on the island, and is the best deckhand she's got",
      ask: "What do you mostly carry across?",
      says: `"Cows, hymnbooks, butter. The butter comes with Ottoline attached." Marnie Cole tips her head at the island. "She was on my first crossing. The rope jammed halfway and I went stiff as a board, I couldn't let go of the rail. She told me a story about a tin of beans till I could. She never brought it up after."`,
    },
  },
  ...FURTHER_BONDS,
];

/** Family whose stories are told elsewhere, and only want writing down: who, whose, and what the second is to the first. */
const FAMILY: [one: string, other: string, kin: Kin][] = [
  ["hl_ruth", "old_tom", "father"], ["old_tom", "hl_ruth", "daughter"],
  ["hl_jonah", "mara", "sister"], ["mara", "hl_jonah", "brother"],
];

/** What older notes call people who are in the catalog under another name. */
const ALSO_SAID: Record<string, string> = {
  "the curator at OMSI": "pdx_curator", "the radio operator at the airport": "pdx_radio_operator", "the beekeeper on Alberta": "pdx_beekeeper",
  "the steward": "pdx_steward", "the Rosarian": "pdx_rosarian", "the Rose Garden's Rosarian": "pdx_rosarian", "the medic on NW 23rd": "pdx_medic",
  "the projectionist at the Bagdad": "pdx_projectionist", "the skipper": "pdx_skipper", "the Administrator": "cont_administrator",
  "Corporal Hatch": "del_hatch", "Sergeant Cruz": "del_cruz", "Captain Roark": "del_roark", "Dr. Pelletier": "del_pelletier",
  "the lighthouse keeper at Heceta": "or_lighthouse_keeper", "the abbey cellarer": "or_abbey_cellarer", "the hangar boss at Everett": "wa_hangar_boss",
  "the shipwright in Bremerton": "wa_shipwright",
};

const wordKey = (b: Bond): string => `${b.a.id}>${b.b.id}`;

/** One side's half of it: the tie, and what you can ask them. */
function weave(b: Bond, me: Side, them: Side): void {
  const c = CHARACTERS[me.id], other = CHARACTERS[them.id];
  if (!c || !other) return;
  const ties = (c.backstory.ties ??= []);
  if (ties.some((t) => t.id === them.id)) return;
  // An older note about the same person gives way to this one.
  c.backstory.ties = [...ties.filter((t) => t.who !== other.name), { who: other.name, how: me.how, id: them.id, ...(me.kin ? { kin: me.kin } : {}), ...(b.feel ? { feel: b.feel } : {}) }];

  const start = c.nodes[c.start]!;
  const trusted = me.trust !== undefined ? { trust_at_least: me.trust } : {};
  const name = other.name.toLowerCase().replace(/^the /, "").replace(/\W+/g, "_");
  const about = `about_${name}`, met = `met_${name}`;
  const word = b.word, sending = word && (word.from === "b" ? me === b.b : me === b.a), key = wordKey(b);
  /** One of them has heard of the other from this player: people who thought each other gone can react from here (engine/kin.ts). */
  const news = `news:${key}`;
  const heard = (who: Side, of: Side) => `heard:${who.id}>${of.id}`;
  const offer: DialogOption[] = word && sending ? [{ text: word.offer, answer: word.gives, to: c.start, when: { not_flag: `word:${key}` }, do: [{ flag: `word:${key}` }, { trust: 1 }] }] : [];
  const said = `said:${me.id}>${them.id}`;
  const replies: DialogOption[] = me.replies
    ? me.replies.map(([text, answer, trust = 0]) => ({ text, answer, to: c.start, when: { not_flag: said }, do: [{ flag: said }, ...(trust ? [{ trust }] : [])] }))
    : [{ text: "Thanks for telling me.", to: c.start, do: [{ trust: 1 }] }];
  const back: DialogOption = { text: "Let's talk about something else.", to: c.start };

  c.nodes[about] = { says: [me.says], options: [...(word?.known ? [] : offer), ...replies, back] };
  start.options.push({ text: me.ask, to: about, do: [{ flag: heard(me, them) }], ...(me.trust !== undefined ? { when: trusted } : {}) });
  if (me.met) {
    c.nodes[met] = { says: [me.met[1]], options: [...(word?.known ? offer : []), back] };
    start.options.push({ text: me.met[0], to: met, do: [{ flag: news }], when: { flag: heard(them, me), ...trusted } });
  }
  if (word && sending) start.options.push({ text: word.back, answer: word.thanks, to: c.start, when: { flag: `told:${key}`, not_flag: `back:${key}` }, do: [{ flag: `back:${key}` }, { trust: 2 }, { mood: 10 }] });
  if (word && !sending) start.options.push({ text: word.tell, answer: word.hears, to: c.start, when: { flag: `word:${key}`, not_flag: `told:${key}` }, do: [{ flag: news }, { flag: `told:${key}` }, { trust: 2 }, { mood: 10 }] });
  // "ask winnie about teddy". Somebody known only by a trade isn't a word people would use by accident, so they're left out.
  const own = CALLED[them.id]?.name ?? other.name;
  const names = own.startsWith("the ") ? [] : own.toLowerCase().split(" ").filter((w) => w.length > 2 && !["captain", "capitán", "marshal"].includes(w));
  const known = new Set((c.topics ?? []).flatMap((t) => t.keywords));
  const fresh = names.filter((w) => !known.has(w));
  if (fresh.length) (c.topics ??= []).push({ keywords: fresh, says: [me.says], ...(me.trust !== undefined ? { when: trusted } : {}) });
}

/** Once everybody is in the catalog. Returns any bond with somebody missing from it. */
export function weaveBonds(): string[] {
  for (const [one, other, kin] of FAMILY) {
    const c = CHARACTERS[one], them = CHARACTERS[other];
    if (!c || !them) continue;
    const known = c.backstory.ties?.find((t) => t.who === them.name);
    if (known) Object.assign(known, { id: other, kin });
    else (c.backstory.ties ??= []).push({ who: them.name, how: `${kin}`, id: other, kin });
  }
  for (const b of BONDS) {
    weave(b, b.a, b.b);
    weave(b, b.b, b.a);
  }
  // Older notes that name somebody in the world can say which somebody.
  const byName = new Map<string, CharacterDef>(Object.values(CHARACTERS).map((c) => [c.name, c]));
  for (const [said, id] of Object.entries(ALSO_SAID)) if (CHARACTERS[id]) byName.set(said, CHARACTERS[id]!);
  for (const c of Object.values(CHARACTERS)) for (const t of c.backstory.ties ?? []) {
    const other = byName.get(t.who);
    if (other && other !== c && !c.backstory.ties!.some((x) => x.id === other.id)) t.id ??= other.id;
  }
  return BONDS.flatMap((b) => [b.a.id, b.b.id]).filter((id) => !CHARACTERS[id]);
}

// More of who belongs to whom (bonds.ts says how to write one): the older people who had nobody, and the
// people out in the towns who are mostly known by their trade. Their own names are in called.ts.

import type { Bond } from "./bonds";

export const FURTHER_BONDS: Bond[] = [
  // ---------------- Portland and the Gorge ----------------
  {
    a: {
      id: "who_adaeze_nwosu", how: "wrote reports about the fuel tanks that nobody read either; they've compared how many",
      ask: "Did anyone else see it coming?",
      says: `"There's a chemist out at Linnton. Opal Renner. She had eleven reports about the fuel tanks and I had eleven readers for my paper on the pipes. We worked out that some of them must have been the same eleven people. Imagine being on that committee."`,
      met: ["Opal says you still owe her a chapter.", `"The chapter on the river!" Adaeze Nwosu claps the chalk dust off her hands. "I know. I know. I need her numbers for it, and she won't send me her numbers. She sends me the slug's color and tells me to be patient."`],
    },
    b: {
      id: "who_opal_renner", how: "the hydrologist downtown, who was also right and also ignored",
      ask: "Who checks your numbers?",
      says: `"Nobody. There's a hydrologist by the university who asks to. Adaeze Nwosu. We're writing it up together, properly, with references. She does the water and I do what's on top of it. I've told her she's one chapter behind. It's possible that I'm the reason."`,
      met: ["Adaeze says you won't send her your numbers.", `Opal Renner puts the cap back on her marker. "No. Well. She'd notice," she says. "She'd plot them, and she'd ring me up, if there were a phone, and say, 'Opal, why does the line dip on Sundays?' There are more people here on Sundays."`],
    },
    word: {
      known: true,
      offer: "What should I tell Opal?",
      gives: `"Tell her I don't need them tidy. Tell her I've got a letter I never sent, and I'll show her mine if she shows me hers. She'll understand that better than I'd like."`,
      tell: "Adaeze says she has a letter she never sent. She'll show you hers if you show her yours.",
      hears: `Opal Renner reads the number off the wall for a while, though it hasn't changed. Then she unlocks a drawer and gives you a folded page, small figures on both sides. "That's the real ones," she says. "All of them. Don't get it wet, and don't read it on the bridge."`,
      back: "Opal sent her numbers. The real ones.",
      thanks: `Adaeze Nwosu opens the page and goes down it with one finger, and stops being cheerful about halfway. "Oh, Opal," she says. She copies the last figure onto the board, very small, in the corner. "Good. No, it's not good at all. But now there are two of us who know it, and that's a department."`,
    },
  },
  {
    a: {
      id: "who_dizzy", how: "greases the bridge over the skatepark; they've never spoken, but they've been swapping bolts for years",
      ask: "Who's the guy up on the bridge?",
      says: `"No idea, man. We've never met. Some mornings there's a bolt come down in the bowl, and I leave it on the stair for him. And then in the winter there's a tin of grease left there, on the same step. It's really good grease. I do my bearings with it."`,
      met: ["The man on the bridge is called Cormac.", `"Cormac," says Dizzy Zielinski, trying it out. "Huh. I had him down as a Steve." He looks up at the underside of the deck. "Does he drop them on purpose?"`],
    },
    b: {
      id: "who_cormac_dunn", how: "sweeps up under the bridge, and sends his dropped bolts back",
      ask: "Do you ever lose parts over the side?",
      says: `"Bolts. They go down in the skatepark. There's somebody brings them back and sets them on the stair, cleaned." He wipes his hands. "I put some grease out for them in the winter. Seemed fair. I like the sound they make down there. I didn't use to. It used to be the only thing I wrote complaints about."`,
      met: ["Dizzy wants to know if you drop them on purpose.", `He takes his time over it. "The first few, no," says Cormac Dunn.`],
    },
    word: {
      from: "b", known: true,
      offer: "Is there anything I should tell Dizzy?",
      gives: `"Ask him about the tock. When he goes over the north wall there's a tock. I hear it up here at night. If there's a crack in it, I've got filler."`,
      tell: "Cormac hears a tock from the north wall at night. He's offering filler.",
      hears: `Dizzy Zielinski laughs, and then he isn't laughing, and he sits down on his board. "He can hear that? All the way up there?" He rubs his nose with the back of his wrist. "Tell him thanks. Tell him it's supposed to be there. It's two friends of mine."`,
      back: "Dizzy says the tock is supposed to be there. It's two friends of his.",
      thanks: `Cormac Dunn nods for a while. He doesn't ask. "Right," he says. "I thought it was somebody." Then, "I'll keep the traffic quiet around ten."`,
    },
  },
  {
    a: {
      id: "who_walt_kowalczyk", how: "looks after the last three children from the class he took below",
      ask: "Who sends you the soup?",
      says: `"The curator, over in the museum. There's three young people working up there who used to be shipmates of mine. They were second-graders when they came aboard. The curator reads me their marks through the hatch, very loud, as if I'd surfaced deaf."`,
      met: ["The curator says you've never once come up to see the workshop.", `"I'm on watch," says Walt Kowalczyk. He straightens a peg that was straight. "What have they built?" You tell him what you saw, and he has you go back over the part with the propeller. "That's a dive plane," he says, very pleased. "They've gone and built a dive plane."`],
    },
    b: {
      id: "pdx_curator", how: "the old sailor aboard the Blueback; the three apprentices were his passengers",
      ask: "Who are the kids in the workshop?",
      says: `"My three apprentices! Marvelous, all of them, and quite dangerous with a lathe. They came off the submarine. Walt Kowalczyk shut the hatch on a school trip and kept them alive for a year on tinned peaches and imaginary whales. They still say 'aye' to me when I ask for the pliers." The curator lowers their voice, which doesn't lower it much. "He won't come up here. It's a hundred yards."`,
    },
    word: {
      from: "b",
      offer: "I'm going aboard. Shall I take Walt anything?",
      gives: `The curator hunts through four pockets and gives you a drawing, folded small. "From the youngest. It's a design. It's a whale, but with ballast tanks. Tell him the youngest wants to know if it would dive."`,
      tell: "The youngest one sent you this. It's a whale with ballast tanks. Would it dive?",
      hears: `Walt Kowalczyk holds it up to the red lamp and studies it as if there were lives at stake. "She'd dive," he says finally. "She'd never come up. Tell them they want more tank aft." He looks for a place on the panel to put it, and takes down a depth chart to make room.`,
      back: "Walt says the whale would dive, but it wants more tank aft.",
      thanks: `"More tank aft! Of course it does." The curator is writing it on a sleeve. "Do you know, that's the first technical criticism they've had from anybody but me. They'll be unbearable. Thank you."`,
    },
  },
  {
    a: {
      id: "who_duncan_abernathy", kin: "ex", how: "his former wife, a divorce lawyer, who did theirs herself; she keeps goats at Corbett now",
      ask: "Were you ever married?",
      says: `"Nine years. Tansy was a divorce lawyer, so I can't say I hadn't seen her work." He squares the ledger with the edge of the bench. "She did ours in an afternoon. She got the house and I got the adding machine. I thought that was fair. She thought I should have put up a fight, and I think that was the whole trouble, actually."`,
      met: ["Tansy says you kept the receipts for the wedding cake.", `Duncan Abernathy goes pink. "It was a deductible event," he says. "Partly. Two of her clients were there." He looks out at the ducks. "I've still got them. Not for the tax."`],
    },
    b: {
      id: "who_tansy_whitcomb", kin: "ex", how: "her former husband, an accountant; the one client she ever felt bad about beating",
      ask: "Did you ever handle your own divorce?",
      says: `"I did, and I was magnificent. His name's Duncan. He's an accountant. He sat across the table and agreed with everything, and I kept putting things in to see if he'd stop me. I got the house, the car and a canoe. He'd kept the receipts for the wedding cake." She shoves a goat off her foot. "I went to that auction the same week. I expect you can draw your own conclusions."`,
      met: ["Duncan faced down a hungry crowd over eleven ducks.", `"Duncan did?" Tansy Whitcomb lets go of the bucket. "Duncan Abernathy apologized to our mailbox when he backed into it." She has you tell her about the chart, and what the crowd said, and she's quiet for a bit. "Well, I'll be damned. So there was one in there."`],
    },
    word: {
      from: "b", known: true,
      offer: "Do you want me to tell Duncan anything?",
      gives: `"Tell him I still have the canoe. Tell him I never wanted the canoe. If he can think of anything that floats and might need rationing, he can come and get it."`,
      tell: "Tansy says she never wanted the canoe. You can come and get it.",
      hears: `Duncan Abernathy takes his glasses off, and cleans them, and puts them back on. "It was my canoe," he says. "I'd had it since college. I didn't mention it, because it seemed petty." He opens the ledger at the back, where there's nothing to do with ducks, and writes a line, and looks at it. "Would you say Saturday was too soon?"`,
      back: "Duncan wants to know if Saturday's too soon for the canoe.",
      thanks: `"Saturday!" says Tansy Whitcomb. "It's twenty miles, and he'll want to bring a sandwich." She's looking at her barn as though somebody else had left it like that. "Tell him nothing. Let him wonder. No, he'd turn back. Saturday's fine."`,
    },
  },
  {
    a: {
      id: "pdx_warden", how: "counts the ducks at Laurelhurst; sends up the figures every quarter, in ink",
      ask: "Does anybody else keep a count?",
      says: `"Duncan Abernathy, at the Laurelhurst pond. Ducks only, but he's reliable. He's one short in his first spring, and he's got it down as a fox." The warden turns back a long way through the census. "There wasn't any fox that year. A boy walked here from Laurelhurst with a drake inside his coat. He said people were looking at it. I've had it on the north slough ever since. Mallard, one, male, bad-tempered."`,
    },
    b: {
      id: "who_duncan_abernathy", how: "the warden up at Smith and Bybee, who counts everything and checks his figures",
      ask: "Who do you show the figures to?",
      says: `"The wetland warden, out by the Columbia. We exchange returns every quarter. It's a wonderful census. Otters, turtles, everything. I've only ever had one query back. It said, 'Fox? Describe.'" He shuts the ledger with a finger in it. "I haven't answered that one yet."`,
      met: ["The warden has your missing duck. A boy carried it there in his coat.", `Duncan Abernathy doesn't say anything. He finds the page without looking for it. "He walked?" he says. "That's ten miles. He was eight." He uncaps the pen, and crosses out 'Fox' with a ruler, and then he can't see well enough to write the other word. "I thought he'd eaten it," he says. "I hoped he had. I hoped somebody got a dinner. Oh, that's much better."`],
    },
  },
  {
    a: {
      id: "who_gus_pappas", how: "reads out the names of the dead, and lets him sit at the back",
      ask: "Do you ever come down off the hill?", trust: 2,
      says: `"Once a month. There's a mausoleum over in Sellwood, and a fellow in there reads out all the names. I sit at the back." He's picking moss off the rake. "I asked him if he'd put one in that isn't on the wall. He didn't ask me who it was. He asked me how to pronounce it."`,
    },
    b: {
      id: "who_osgood_finch", how: "a man with stone dust on his boots, who comes once a month for one name",
      ask: "Does anyone come to listen?",
      says: `"There's a gentleman with a rake. He leaves it at the door, which I appreciate." The candle leans toward you. "He gave me a name that isn't one of ours. Luis Amador. He'd written it on a bit of gravel. So I put Mr. Amador in at the end of the third tier, and the gentleman stands up for it, and then goes home."`,
      met: ["Gus told me you asked how to pronounce it.", `"Well, one must. It's the whole of the job." Osgood Finch trims the wick with his fingers. "He told me, and then he said it again, and I don't believe he'd ever said it out loud before. I had the oddest feeling I was the one being read to."`],
    },
    word: {
      from: "b",
      offer: "Would you like me to tell him anything?",
      gives: `"Only that I've found the family. There's a sister in the Gresham book. She's been bringing flowers to a hospital wall for years, because she'd nowhere else to take them. I've told her she might try us on a last Sunday. He ought to know, before he walks in."`,
      tell: "Osgood found Luis Amador's sister. She'll be there on the last Sunday.",
      hears: `Gus Pappas puts the rake down. He puts it down flat, across four perfect lines, and doesn't look at what he's done. "She'll want to know who I am," he says. It's a long time before he says anything else. "Yeah. All right. She ought to get to ask somebody."`,
      back: "Gus knows about the sister. He's still coming.",
      thanks: `"Is he? Good man." Osgood Finch lights a second candle from the first, and considers where it should go. "I'll put out two chairs. Not together. One doesn't push. But I'll put them where they can see each other."`,
    },
  },
  {
    a: {
      id: "who_ada_whitlock", how: "the quartermaster, who sends over more porridge than she signs for",
      ask: "Do you get enough food for everybody here?",
      says: `"I put in for three hundred and four and I get three hundred and eighteen. Every morning. I sent a note to the quartermaster to say there was a mistake in the count, and it came back with 'No mistake' on it, underlined." She squares the clipboard. "I've stopped sending the note. The little ones have seconds."`,
      met: ["The quartermaster says fourteen isn't a mistake.", `Ada Whitlock doesn't look at you. She looks at the door, and then at the ladle. "No," she says, quite steadily. "Fourteen's the right number. I didn't think anybody but me was still laying for them."`],
    },
    b: {
      id: "cont_quartermaster", how: "the corporal on the hangar roll; the only other person here who counts everybody",
      ask: "Who draws the most from the store?",
      says: `"Hangar Two. Corporal Whitlock. Her figures are right, which is rare. Hers dropped by fourteen, one Tuesday, and mine didn't." The quartermaster rules a line, slowly. "I issue what I issued on Monday. That's fourteen bowls. It isn't a mistake, and I've told her so. If someone wants to come and ask me what it is, there's a chair."`,
      met: ["Ada gives the extra bowls to the children.", `"Good," says the quartermaster. The pen stops for a moment above the last column. "That's four thousand, seven hundred and some bowls, to date. I'd wondered where to enter them."`],
    },
  },
  {
    a: {
      id: "who_thibault", how: "the army doctor at Blaine, who's served with his sister Mireille",
      ask: "Have you heard anything from your sisters?",
      says: `"Nothing from home. But there's a doctor on the border, a Major Tremblay, and one time on the radio the major says to somebody, very angry, 'Don't you Mireille me.'" He's stopped sewing. "It's a common name. I have thought about it every day for a year. You can't ask on that channel. It's for ships."`,
      met: ["It's the same Mireille. She runs the stores at Moncton.", `Remy Thibault lays the needle down on the canvas and folds his hands on top of it. "She's alive," he says. "And she's in charge of the stores." He begins to laugh, and he has to sit on the deck. "Of course. Of course she is! Poor Moncton."`],
    },
    b: {
      id: "wa_can_major", how: "a sailor on the Nanoose; the major gets his sister's opinions of him by every mail",
      ask: "Who sends you your medicines?",
      says: `"A depot at Moncton, by three trains and a good deal of swearing. The woman who runs it is called Mireille Thibault, and she numbers my requests and sends them back corrected." The major rubs both eyes. "Every parcel, there's a line at the bottom. 'If you see a sailor who can't cook and hasn't written, he is ours.' She has four sisters who sign it as well. I've asked at every ship I can reach."`,
      met: ["Remy Thibault's on the Nanoose, in Portland.", `"In Portland? On a ship that asks me for morphine every month?" Major Tremblay says something short in French, and then something longer. "I have been writing to that ship for two years! It never occurred to me to ask who was sewing the covers."`],
    },
    word: {
      known: true,
      offer: "I could get word to her, through the major.",
      gives: `"Say..." He thinks so long that a gull comes and goes. "Say I can make soup. Say I learned it. She'll say it's a lie, and she'll want to come and check. And say I didn't fire the gun. She doesn't need to know what that means. She'll be glad anyhow."`,
      tell: "Remy says he's learned to make soup. And that he never fired the gun.",
      hears: `Major Tremblay writes it down on the back of a requisition, both halves, word for word. "It can go tonight," the major says. "I'll put it under a request for gauze. She reads those first, to see what I've done wrong." The pen stops. "Never fired. Well. I know four sisters and a Mireille who are going to sleep."`,
      back: "The major's sending it to Mireille tonight, with a request for gauze.",
      thanks: `"With the gauze!" Remy Thibault wipes his eyes on the gun cover. "She'll correct it. She'll send back my soup, corrected." He threads the needle at the first try, which you haven't seen him do before. "Thank you. You've made me a little brother again. It's terrible. I'm so happy."`,
    },
  },
  {
    a: {
      id: "who_priya_raman", how: "gets her laundry cart at the bottom of the hill; they've been writing on the empties for years",
      ask: "Have you ever met the medic you send things to?",
      says: `"No. I know their handwriting. It slopes when they've been up all night, and lately it always slopes." She folds a drape into quarters. "I could go down. It's a mile. I've noticed that I always find the cart needs a wheel looked at."`,
    },
    b: {
      id: "pdx_medic", how: "the anesthetist up at OHSU, who sends supplies down in a laundry cart",
      ask: "Where do you get your supplies?",
      says: `"There's an angel up the hill, love. Priya Raman. She sends a laundry cart down with whatever the raiders haven't found. I write 'you're a saint' on the empties and she writes back 'more gauze'. That's the longest friendship I've got at the moment."`,
      met: ["Priya says your handwriting slopes when you're tired.", `The medic holds a hand out flat and looks at it. "Does it?" they say. "She can tell that?" They pull a label off a bottle, write something on it, and look at the slant. "Nobody's noticed I was tired in about four years. I thought I was hiding it."`],
    },
    word: {
      from: "b",
      offer: "I'm going up the hill. Should I take her anything?",
      gives: `"Take her a question. I've somebody who'll need to go under, properly, for a leg. I can do the leg. I can't do the sleeping. Tell her I'll have boiled water, and a clean table, and that I'm asking and not writing it on a box."`,
      tell: "The medic has a leg to do, and can't do the sleeping. They're asking you to come down.",
      hears: `Priya Raman turns off the headlamp, and then turns it on again. "Somebody who'll wake up afterward," she says. "You're sure they mean that sort?" She's already taking things off a high shelf, two of each. "I'd forgotten there was that sort. Tell them the cart's coming down with me behind it."`,
      back: "Priya's coming down herself, behind the cart.",
      thanks: `"She never is." The medic looks round at the clinic, at the cots and the kettles and the vet's posters of dogs. "I'd better sweep," they say. "What do you say to a saint? Do I offer her tea? I'm going to offer her tea."`,
    },
  },
  {
    a: {
      id: "who_emmett_loomis", how: "sells him lamp oil on credit, and can see from the porch whether he's lit it",
      ask: "Who's run up the biggest bill?",
      says: `"Ephraim Stone, up at Vista House. Lamp oil. It's eleven pages." Emmett Loomis rocks for a while. "I can see that light from the end of the lot, if I lean. There was one night it didn't come on. I thought, he's short. He's short, and he's too proud to come down. So the next morning I took up two gallons and said the drum was leaking."`,
      met: ["Ephraim knows the drum wasn't leaking.", `"Does he?" The rocking chair stops. "Well, he never said." Emmett Loomis starts it up again, slower. "I've told him it's leaked four winters running. A man ought to have asked by now why I don't buy a new drum."`],
    },
    b: {
      id: "who_ephraim_stone", how: "gives him oil on credit; the drum at the store has been leaking for four years, supposedly",
      ask: "How do you keep the lamp in oil?",
      says: `"Emmett Loomis, down at Troutdale. He's got a drum that leaks. He brings me what would have gone to waste." He taps the glass. "I'm a ranger. I've looked at that drum. It's as sound as a bell. I thank him for it every year, and I go home, and I light the lamp, and I think, you old liar."`,
    },
  },
  {
    a: {
      id: "who_june_nakashima", how: "lived above the shop and drowned a balcony full of basil before she stepped in",
      ask: "Did you ever teach anybody to garden?",
      says: `"One. There was a young person on the balcony over my shop. Kit. They watered everything twice a day, because of something on their telephone. It used to come through onto my hydrangeas. So I wrote it all down for them on the backs of card envelopes. I'd forty years of envelopes. People take the card, you know, and they leave the envelope."`,
      met: ["Kit still has your envelopes. They run a seed store out of them.", `"Out at Echo? All that way?" June Nakashima puts the brush down across the bucket. "I thought they'd have thrown them out. Some of them have still got people's names on. 'To Margaret, sorry about the dog.'" She's delighted. "And under it, 'peas, March.'"`],
    },
    b: {
      id: "who_kit_rowan", how: "the florist who lived below them in Portland and taught them on the backs of envelopes",
      ask: "Whose handwriting is on the envelopes?",
      says: `"My neighbor's. Mrs. Nakashima. She had the flower shop under my apartment, and I was sort of raining on it. She never told me off. She just started leaving these on the stairs. 'Tomatoes. Not yet.' 'Tomatoes. Still not yet.'" They turn one over. "I left the city in a hurry. I took these and one shoe. I never told her I was going."`,
      met: ["June's looking after the cherry trees by the river.", `"She is? She's alive?" Kit Rowan sits back on their heels. "She told me once she'd never kept anything alive on purpose. I thought that was so funny. I had, like, nine dead basils." They look at the beds. "And now it's trees."`],
    },
    word: {
      from: "b", known: true,
      offer: "I could take June something from here.",
      gives: `They're a long time choosing, and then they give you a packet folded out of brown paper, with writing on it. It says, 'Basil. Now.' "She'll get it," says Kit Rowan. "It's from the one that lived."`,
      tell: "Kit sent you this. It says 'Basil. Now.'",
      hears: `June Nakashima reads it and has to lean on the tree. She laughs without any noise, holding the packet against her front. "They've got my handwriting," she says, when she can. "Look at that B. I taught them that B." She puts it inside her coat, and not in the pocket. "You tell them it's too early for basil. Then tell them I'm putting it in anyway."`,
      back: "June says it's too early for basil, and she's putting it in anyway.",
      thanks: `Kit Rowan makes a sound like a kettle and walks in a small circle. "It IS too early," they say. "I knew that. I got excited." They get out the notebook and write down the date, and next to it, 'J.N., one packet.' It's the first entry on the page.`,
    },
  },
  {
    a: {
      id: "who_wilhelmina_oakes", kin: "niece", how: "her brother's girl, whom she got to too late in the second week, and has never gone to see since",
      ask: "Did you have family in the city?", trust: 1,
      says: `"A brother, on Belmont Street, and his girl, and two little cousins staying with them. I had four hundred passengers on the platform, and I got there on the ninth day." Wilhelmina Oakes checks her watch, for something to do. "The house was empty. I chalked the platform number on the door. I've heard since that there's an Imogen Oakes mending shoes on Hawthorne. It's two miles. I have not known how to begin."`,
    },
    b: {
      id: "who_imogen_oakes", kin: "aunt", how: "her aunt, a train conductor, who came for them nine days in; they'd left on the eighth",
      ask: "Did anyone come to look for you?",
      says: `"My aunt. After. She was on the railroad and she had a train full of people to mind. I went back for a blanket, and there was a number chalked on our door. Platform 4." Imogen Oakes bites off a thread. "We'd gone the day before. I was fifteen. I was so angry I didn't go. Then I'd not gone for a month, and then it was a thing I'd done."`,
      met: ["Your aunt doesn't know how to begin.", `She pulls the thread through and doesn't answer for the whole length of it. "No," says Imogen Oakes. "Nor do I." She holds the shoe up to see if it's even. "What are her boots like? Did you notice?"`],
    },
    feel: "strained",
    word: {
      from: "b", known: true,
      offer: "They're worn down at the heels. Should I say something to her?",
      gives: `"Everyone who stands up for a living wears down the heels." Imogen Oakes reaches under the bench for a block of tire and marks it with chalk. "Say I need them for a day. Say she can wait here while I do it, if she's nobody waiting on her."`,
      tell: "Imogen says your heels need doing. You can wait there while she fixes them.",
      hears: `Wilhelmina Oakes looks down at her boots as though they'd spoken. "Nobody waiting on me," she repeats. She looks along the platform, at the washing and the smoke and the children, for some time. Then she unhooks the whistle from her neck and calls over a boy who can't be more than twelve. "One hour," she tells him. "You have the platform. Don't let anything leave."`,
      back: "Your aunt's coming about her heels. She's left somebody else in charge.",
      thanks: `"Has she?" Imogen Oakes clears the second stool. It takes her a while, because it's got every odd shoe she's ever found on it. "She never used to do that," she says. "She used to send a card." She sits down again, gets up, and moves the stool out of the draft.`,
    },
  },
  // ---------------- The Columbia Plateau and the Blue Mountains ----------------
  {
    a: {
      id: "who_agnes_merrow", how: "the night manager at the motel, who sends travelers on to look at the wall",
      ask: "Is there anyone you're waiting for?", trust: 2,
      says: `"I have a daughter. Judith. She was in Duluth." Agnes Merrow caps the ink. "We stopped speaking over a sideboard, and I was in the right, which has turned out to be no use at all. Mrs. Fairweather at the motel asks everyone from the east for me. She thinks I don't know that she does it."`,
      met: ["Judith was at the motel. She came as far as your door.", `Agnes Merrow takes hold of the back of the pew. "When?" she says, and then, before you can answer, "I heard somebody. I was up the ladder, doing the G's. I heard the door, and I said, 'I'll be with you in a moment.' I was in the middle of a letter." She sits down very straight. "I finished the letter," she says.`],
    },
    b: {
      id: "who_dot_fairweather", how: "the schoolmistress at the church in Echo; Dot has something she's never known how to tell her",
      ask: "Do you remember many of your guests?",
      says: `"All of them, hon. Room six, four springs back, there was a woman from Duluth. She asked the way to the church with the bell. She was gone an hour, and she came back and paid for a second night and never slept in the bed." Dot turns the register round, and there it is. Judith Merrow, in beautiful handwriting. "She asked me was the schoolteacher keeping well, and I said I believed so. She left in the morning, going west. I ought to have told Agnes. I kept thinking I'd find a nice way to put it."`,
      met: ["Agnes knows you ask people about Duluth.", `"She never said!" Dot Fairweather puts the pen back in its stand, twice. "Four years I've been doing it on the sly. I tell them it's a survey."`],
    },
    word: {
      from: "b", known: true,
      offer: "I could tell Agnes for you.",
      gives: `She thinks, and then she tears the page out of the register. You hear her breathe in when she does it. "Twenty-two years, and I never tore a page," says Dot Fairweather. "Give her that. She'll want to see the handwriting. And you tell her there was a sideboard key on the nightstand, and I've got it on hook six, and it isn't lost property."`,
      tell: "Dot sent you this page, out of the register. And there's a sideboard key on hook six.",
      hears: `Agnes Merrow reads the signature, and lays a finger along it, following the loops. "She's kept up her capitals," she says. It isn't steady. She goes to the wall, to the M's, where there's a gap you'd taken for damp. She stands there with the pen. Then she writes it, slowly, and it's the only name up there with a flourish.`,
      back: "Agnes put her daughter's name on the wall.",
      thanks: `Dot Fairweather sits down on the luggage rack. "Oh, hon," she says. "Oh, she did it." She pulls a tissue out of her sleeve, and then hands you one as well. "West, tell her. I should have said. I'll start asking the ones who come from the west."`,
    },
  },
  {
    a: {
      id: "who_hester_lyle", how: "worked at the same irrigation district; she ticketed his truck three times",
      ask: "Did you know the engineers at the water district?",
      says: `"Everett Pell. He laid out the canals, and he parked across two spaces." She gives the wheel a look, not a turn. "Three tickets. He never paid one. He'd bring them back signed, with a note about why the lot was drawn wrong. He was right about the lot. He's the sort of man who's right about the lot."`,
      met: ["Everett Pell still has your parking tickets.", `"Then he can still pay them. That's nine dollars." Hester Lyle thinks. "He told me once a canal's only a promise with a slope on it. I wrote that in the book. I don't write things in the book, as a rule."`],
    },
    b: {
      id: "who_everett_pell", how: "the parking clerk from the old district, who runs a weir now and runs it well",
      ask: "Is there anybody left from the irrigation district?",
      says: `"Hester Lyle, at Pilot Rock. She wrote the parking tickets. She found the operator's book and taught herself the gate from it, and in four years she's not been a quarter turn out. I had engineers under me who couldn't do that." He turns the map a few degrees. "I asked her to come and run my headgate. She wrote back on a ticket. It said, 'No. See reverse.' On the reverse it said, 'How many of them can leave?'"`,
      met: ["Hester says you never paid your parking tickets.", `Everett Pell smiles, and you see for a moment how people came to follow him. "I'd thought of that as leverage," he says.`],
    },
    feel: "strained",
  },
  {
    a: {
      id: "hl_odile", how: "has had eleven planks off her for a boat that needs nine",
      ask: "Who buys your lumber?",
      says: `"Nobody buys it. They come and look sorry at me. Otis Bram's had eleven planks for a boat that wants nine." She sights along a board. "I can count. He fits one, and he takes one off. I pick him out a good straight one each time, and I say, 'That ought to do it, Otis.' And he says, 'I expect so.' He made cabinets for this mill for thirty years and he never once wasted a board."`,
      met: ["Otis says you taught him to hang a door.", `"I taught him to hang it once," says Odile. "He'd hung it four times. It was a perfectly good door the first time." She runs a thumb down the edge of the board. "I should've seen it coming, with the boat."`],
    },
    b: {
      id: "who_otis_bram", how: "runs the mill, and gives him a new plank whenever he takes off an old one",
      ask: "Where do you get the wood?",
      says: `"Odile, up at the mill. She's very good about it. She'll have one put by before I've asked. She taught me to hang a door, my first week there. I was forty, and she was twenty-two, and she said, 'It's shut, Otis. Leave it be.'" He rubs at the hull with his cuff. "I've often thought about that."`,
    },
  },
  {
    a: {
      id: "who_rosa_bellamy", how: "sends her the ends of the warps from the woolen mill, wound on bobbins",
      ask: "Where does all the thread come from?",
      says: `"Pendleton. The mill boss saves me the ends when they cut a warp. It ought to be thrown in with the stuffing, and instead it comes wound on bobbins, sorted by color." She pauses to count. "Sorted by somebody who can't tell navy from black. I've never mentioned it. I unpick it and do it again in daylight."`,
      met: ["The mill boss knows about the navy.", `"Those were on purpose?" Rosa Bellamy bites off a thread, grinning. "Four years I've been tactful. I could have been rude and saved us both the bother."`],
    },
    b: {
      id: "or_mill_boss", how: "does the mending at the Echo school, and sends back labels with what each thread was used for",
      ask: "What happens to the scraps?",
      says: `"The short ends go to Rosa Bellamy, out at the school in Echo. She sends the empty bobbins back with a tag on. 'Elbow, two boys.' 'Hem, a bride.' I've got them all on a nail." The mill boss holds a bobbin to the window. "My eyes aren't what they were. I put a navy in with the blacks now and then, to see if she'd say anything. She hasn't. She's got nice manners."`,
    },
  },
  {
    a: {
      id: "who_una_haskell", how: "the first-grade teacher at Lowden; they shared a stage at every county spelling bee for nineteen years",
      ask: "Do you hear from any other teachers?",
      says: `"Winnie Achterberg, at Lowden. We ran the county spelling bee between us. She'd give the word, and I'd ring the bell when they got it wrong. The children were terrified of me and adored her, and she used to say, 'It's only the bell, dear.'" She stirs the pot. "It wasn't only the bell."`,
      met: ["Winnie says you used to cry in the supply closet.", `"She told you that?" says Una Haskell. "After every bee. Some child would go out on 'necessary', and I'd be in there with the paper towels. She'd stand outside and tell people I was counting pencils."`],
    },
    b: {
      id: "who_winnie_achterberg", how: "taught fourth grade in Arlington; rang the bell at the spelling bee, and wept about it afterward",
      ask: "Did you know the other teachers around here?",
      says: `"Una Haskell, at Arlington! Oh, she's fierce. She rang the bell at the spelling bee. And then she'd go in the supply closet and cry, dear, every single year, and I'd stand in front of the door." She pats your arm. "She'd have made a dreadful first-grade teacher. She can't bear to see them get it wrong. I can. I think it's adorable."`,
    },
    word: {
      from: "b",
      offer: "Do you want to send Una anything?",
      gives: `She goes to the cupboard and comes back with a tin box, and it's heavier than it looks. "Buttons, for counting. I've a hundred and ten and only the one of me. She'll have children there, she always does." Winnie Achterberg presses down the lid. "And tell her 'necessary' has one collar and two sleeves. One C, two S's. She'll laugh. She'll pretend not to."`,
      tell: "Winnie sent you counting buttons. She says 'necessary' has one collar and two sleeves.",
      hears: `Una Haskell takes the box and doesn't open it. "One collar, two sleeves," she says. Behind her a very small girl says it over, under her breath, and looks down at her own shirt to check. Una Haskell sees that. "I'm just going to count the pencils," she says, and goes out, and shuts the door behind her.`,
      back: "Una went to count the pencils.",
      thanks: `"Did she? Oh, good," says Winnie Achterberg warmly. "Then she's quite all right."`,
    },
  },
  {
    a: {
      id: "mex_cook", kin: "sister", how: "her younger sister, who cooks at the market in Pasco, forty miles off; they haven't spoken since their mother's funeral",
      ask: "Where does your sister live?",
      says: `"Pasco. It's forty miles. I could have a truck tomorrow." Doña Chela wipes down a surface that's already clean. "Our mother was sick for a year. I was working in a flood, and then an earthquake. Amparo did all of it. She told me at the funeral that I'd fed everybody in Mexico except our mother. I've been trying to answer that letter since before there was a convoy. She never even sent it. She said it."`,
      met: ["Amparo says the soup's missing something.", `"She's leaving out the epazote. She always leaves it out, and then she tells people it's a different soup." Chela is almost smiling. It goes. "She said that to you? That it's missing something? Those words?" She folds the cloth. "That's how our mother used to call us in from the yard."`],
    },
    b: {
      id: "wa_market_cook", kin: "sister", how: "her older sister, an army cook, who was feeding strangers when their mother died",
      ask: "Who taught you to make soup?",
      says: `"My mother taught my sister and my sister taught me. Then my sister went in the army, so she could cook for a thousand people who weren't us." The cook bangs the lid on. "I know where she is! Everybody comes through here and says, 'You should taste the soup at the convoy.' I say, 'I've tasted it.' Mine's missing something. I can't think what it is. She'd know. I'm not going to ask her."`,
      met: ["Chela says it's epazote.", `The cook puts a hand over her mouth. Then she says a word you're not going to repeat, and then, "Epazote! Four years! I've been putting in more salt!" She laughs until somebody in the line starts laughing too, and then she turns round to the stove and stays like that.`],
    },
    feel: "strained",
    word: {
      known: true,
      offer: "Is there anything you'd like me to tell her?",
      gives: `Chela opens the notebook to a page near the front. There's a name at the top of it, in different ink from the rest. She cuts the page out with a paring knife, very straight. "It's our mother's. It's got the epazote in it. I've had it the whole time, and Amparo thinks it was lost. Tell her I took it. Tell her I should have taken a turn with everything else."`,
      tell: "Your sister sent your mother's recipe. She says she took it, and she should have taken a turn with everything else.",
      hears: `The cook reads it to the end, and turns it over, and there's a shopping list on the back in the same hand. Eggs. Thread. Chela's shoes. "She took it," she says. "I turned that house over. I accused my cousin." She holds it well away from the steam. "You tell her Sunday. You tell her to bring the machine, I've heard about the machine. And tell her she's washing up."`,
      back: "Amparo says Sunday. Bring the machine. You're washing up.",
      thanks: `Doña Chela takes off her apron, looks at it, and puts it back on. "I'll need somebody to cover Sunday," she tells the kitchen at large. Nobody's ever heard her say that, and three people put their hands up. She turns to you. "Did she say it, or did she shout it?" You tell her. "Good," says Chela. "When she's quiet, that's when you worry."`,
    },
  },
  {
    a: {
      id: "who_itzel_morales", how: "the grower at Milton-Freewater, who's been running a cherry sprayer on a stolen axle",
      ask: "Did you ever find out who stole the axle?",
      says: `"No. It's a mystery." Itzel Morales tightens a clamp. "There's a cherry grower at Milton-Freewater with a water tank on a very good axle. We passed it on the road, and the captain said, 'That looks like one of ours.' I said they all look alike. We had cherries with everything for a week. The captain ate more of them than anyone."`,
    },
    b: {
      id: "or_frog_grower", how: "the convoy mechanic who gave away an axle, and got cherries for it",
      ask: "How do you get water up to the trees?",
      says: `"Tank on wheels! It broke down the second summer with everything about to die on me. And this mechanic off the Mexican convoy, Itzel, she walks round it once and she says, 'I have the part, but it's going to be stolen.' And she fitted it. In the dark! I said, 'Who stole it?' and she said, 'I'm still thinking.'" The grower offers you a cherry. "Four hundred trees. That axle's got four hundred trees on it."`,
      met: ["The captain noticed the axle.", `"I know! The captain waved!" The grower's delighted. "Slowed down, had a good look at it, and waved. I sent a crate over. I put 'Lost property' on the lid."`],
    },
  },
  {
    a: {
      id: "who_paul_devereux", how: "a proper winemaker, to whom he sends a bottle every year and signs it as the owner",
      ask: "Has anybody ever told you what they really think of the wine?",
      says: `"There's a grower at Dundee, over in the valley. Dominique Vasseur. French, terrifying. I send a bottle every fall, and a letter comes back with one line on it. The first year it was 'Who has hurt this grape?'" Paul Devereux straightens the glasses. "Last year it was 'Better.' I had that one framed. I told people it was a certificate."`,
      met: ["Dominique knows you don't own the vineyard.", `He puts down the bottle he was about to pour from. "Ah," says Paul Devereux. He's quiet, and he looks younger, and not so well dressed. "And still writes back?"`],
    },
    b: {
      id: "or_winemaker", how: "sends a bottle each fall from a vineyard that isn't his, and is getting good at it",
      ask: "Do you ever drink anyone else's wine?",
      says: `"One man's. Paul Devereux, at Walla Walla. The first bottle was a crime. But he writes to me what he did, everything, how he cut, when he picked. And when the wine is bad he writes 'we', and when it's good he writes 'I'." The winemaker shrugs with the whole body. "An owner does the opposite. So he's no owner. He's the one who does the work. I don't tell him I know this. He'd stop signing his name so nicely."`,
    },
    word: {
      from: "b",
      offer: "What did you think of this year's?",
      gives: `The winemaker goes to a rack, takes down a bottle with no label, and gives it to you wrapped in a cloth. "This is my answer. It's mine, from the hill. Tell him, it's to put beside his own, and taste them both, and he's to write to me which is better and why. I only do that with a colleague."`,
      tell: "Dominique sent you this, to taste beside your own. It's something colleagues do.",
      hears: `Paul Devereux opens both. He pours them without a word of patter, and tastes one, and then the other, and then the first one again, and you watch him forget that you're there. "Mine's thinner," he says at last. "But mine's got the... there's a thing at the end, like rain on a road. Theirs hasn't got that." He looks up. "I said mine," he says.`,
      back: "Paul says his is thinner, but it has something at the end like rain on a road.",
      thanks: `"Yes!" The winemaker slaps the barrel. "Yes, it does. He has tasted it. He hasn't described it, he has tasted it." They pour a little into two cups and give you one. "Good. Now there are two of us in this state. It was getting boring."`,
    },
  },
  {
    a: {
      id: "wa_pen_sergeant", how: "locked his door for nine years; now they garden the same yard and disagree about squash",
      ask: "Who does the garden here?",
      says: `"Dominic Ayala. I had him nine years on my tier. He never gave me a bad day. When I unlocked it all, he went out the gate, and I thought, well, good. In the morning he was in the yard with a hoe." The sergeant looks out that way. "He wants the squash by the wall. There's no sun by the wall. I've told him, and he says, 'I had that cell, I know where the sun goes.' I hadn't thought of that."`,
      met: ["Dominic doesn't know the word for what you are to each other.", `"No," says the sergeant, after thinking about it. "I looked for one, too. I had 'colleague' and that wasn't it." The keys aren't on their belt, but their hand goes there. "We've had supper at the same table for four years. He passes me the salt before I ask. I don't know what you call that, when you're the one who had the keys."`],
    },
    b: {
      id: "who_dominic_ayala", how: "was his guard for nine years, and is the person he argues with about squash",
      ask: "Is the sergeant fair with people here?",
      says: `"Then, or now?" He gives it some thought. "Fair, both. That was hard, then. If somebody's cruel to you, you can hate them, and it passes the time. The sergeant used to say good night. Every door, by name. I used to lie there and be angry about it, and I'd have missed it if it stopped." He presses the soil down round a stem. "Now it's me who says it, usually. I go to bed earlier."`,
    },
  },
  {
    a: {
      id: "or_pass_keeper", kin: "ex", how: "was married to them for six years; one couldn't live down there and the other couldn't live up here",
      ask: "Do you run this place by yourself?",
      says: `"I didn't always. I was married, six years, to Wynn, who has the store at Ukiah. Wynn couldn't stand the trucks and I couldn't stand the quiet. So Wynn went down after the elk one fall, and sent up a note that said, 'It's nice here.'" The keeper feeds the stove. "There's a haunch hanging in my shed every November. There's never been a note with it. I know who it's from. Nobody else trims like that."`,
    },
    b: {
      id: "or_elk_hunter", kin: "ex", how: "was married to them for six years; still takes a haunch up to Meacham every fall",
      ask: "Were you ever married?",
      says: `"Six years. Hollis, up on the pass." The hunter goes on scraping a hide. "Good person. Talks." A while passes. "Snores, too. You could hear it over the plow."`,
      met: ["Hollis knows who leaves the haunch in the shed.", `"I'd hope so," says the hunter. "I leave it on the same hook." The scraping stops. "Forty miles each way. You'd think one of us would've been in, one of those times."`],
    },
    word: {
      offer: "I could take a message down to Ukiah.",
      gives: `"Say I've moved the shed key." The keeper thinks about it, going steadily redder. "No. Say there isn't a key. There's never been a key. Say the kitchen door's just as easy as the shed, and there's a chair, and I'm generally in it."`,
      tell: "Hollis says the kitchen door's as easy as the shed. There's a chair.",
      hears: `The hunter wipes the knife, both sides, and puts it away. "Hollis said all that?" "More or less," you say. "More, then." You wouldn't call it a smile, on anyone else. "First snow, I'll be up that way."`,
      back: "Wynn will be up your way at the first snow.",
      thanks: `"First snow," says the keeper, and goes to the window and looks at the sky, hard, the way you'd look at somebody who owed you money. "It'll be early this year. I've a feeling. I'd better see to that chair."`,
    },
  },
  {
    a: {
      id: "or_dispatcher", how: "holds the pawn ticket on a steam engine, and takes a dollar a month on it",
      ask: "What's the most you've ever spent on a train?",
      says: `"Dollar a month! For life!" The dispatcher looks both ways and brings you in close by the elbow. "There's an assayer at Baker City who used to have a pawnshop. Lee Marchetti. Somebody walked in there once and pawned a thing so big it had to stay where it was. I'm buying the ticket. I've got four hundred and six dollars to go. I'll be a hundred and two."`,
      met: ["Lee says you're paid up.", `"Paid up? I'm not paid up, I've got it all written down, I've got four hundred and..." The dispatcher runs out of breath. You watch it arrive. "Paid up," the dispatcher says, in a completely different voice, and takes the striped cap off, and doesn't seem to know what it's for.`],
    },
    b: {
      id: "or_assayer", how: "is buying a locomotive from them at a dollar a month",
      ask: "What's the strangest thing anyone's ever pawned?",
      says: `"A steam locomotive." The assayer doesn't look up from the scales. "Man wanted four hundred and fifty dollars on it. I gave him forty. It's in a shed. There's a railroader at La Grande, Jackie Sandoval, who walks fifty miles down the line on the first of every month and puts a dollar on this counter, and goes and stands in the shed for an hour, and walks home." A weight goes onto the pan. "I closed that ticket two years ago. I haven't found the right moment to say so. I'd miss the first of the month."`,
    },
  },
  {
    a: {
      id: "wa_falls_keeper", how: "was at engineering school with her; they've had a bet on since graduation",
      ask: "Do you know any other engineers?",
      says: `"Joyce Haldane, over at Richland. We were at school together. At graduation we bet twenty dollars on whose plant would still be running in thirty years. I had one turbine in a hole. She had Hanford." The falls keeper listens to the hum with their head on one side. "I've won. I've written to her twice, and I can't find a way to put it that isn't horrible."`,
      met: ["Joyce sent the twenty dollars.", `"It came on Monday. There wasn't a letter." The falls keeper takes it out of the logbook. Along the edge, in very small print, it says, 'You always did pick the clean ones.' They laugh, and then they rub their eyes with the heel of a hand. "I had an offer there, you know. The same week. She took it because I didn't."`],
    },
    b: {
      id: "wa_tank_engineer", how: "runs the turbine at Snoqualmie Falls; the only person who'd understand her notebooks",
      ask: "Is there anyone who can check your work?",
      says: `"Noor Aziz, at Snoqualmie. We studied together. Noor went into water and I went into tanks." She lines up three sample bottles. "We had a bet about it. I sent the twenty dollars last spring. I'd like somebody to look over my river figures who isn't frightened of them. I'm frightened of them. It makes you round the wrong way."`,
    },
  },
  // ---------------- Washington ----------------
  {
    a: {
      id: "who_cordelia_pratt", how: "owned the dog that dug her out; they each think the other one should have the ham bone",
      ask: "Whose dog was it that found you?",
      says: `"Casey Lindholm's, over on Snoqualmie. Ski patrol. The dog was Waffle. Nineteen minutes, and the odds at nineteen minutes are about one in three." She holds up a hand and it's quite steady. "Casey dug with a cafeteria tray. I've had that explained to me since. At the time I thought it was a very square sort of angel."`,
      met: ["Casey says you complained about the probe line.", `"It was crooked," says Cordelia Pratt.`],
    },
    b: {
      id: "wa_pass_ranger", how: "the forecaster they dug out of a slide; she still sends odds, unasked",
      ask: "Have you ever dug anyone out alive?",
      says: `"One. Cordelia Pratt. She forecasts for Stevens. My dog sat down on the snow and wouldn't move, and I nearly called him off." The ranger looks at the slope. "He wasn't trained. He was there because I couldn't get a sitter. She came out gray and told me my probe line was crooked. She writes me every fall, only the numbers. 'One in five. Mind the north bowl.' I keep thinking I should tell her Waffle died. I tell her he's fine."`,
      met: ["Cordelia says you dug with a cafeteria tray.", `"It was what I had. I was at lunch," says the ranger.`],
    },
    word: {
      from: "b", known: true,
      offer: "Do you want her to know about Waffle?",
      gives: `The ranger is a long time answering. "Yeah. Go on. Tell her he was fifteen, and he was asleep by the stove. And tell her there's a pup. It's his. It's a girl, and she won't sit when you tell her to. She only sits when she feels like it."`,
      tell: "Waffle died. He was fifteen, and asleep by the stove. Casey has a pup of his.",
      hears: `Cordelia Pratt stands up, for some reason, and does up her top button. "Thank you for informing me," she says. She looks out at the snow for as long as it takes. "I knew, of course. He'd have been sixteen. I can count. I thought Casey didn't want to say, so I kept asking after him." Then, not formally at all, "What do they mean, she only sits when she feels like it?"`,
      back: "Cordelia already knew. She wants to know about the pup.",
      thanks: `"She knew? She asked me every single year how he was eating!" The ranger laughs, once, and it echoes. "All right. I'll take the pup over there in the spring. She'll be no use to me. She sat down on the road yesterday for an hour, and there was nobody under it but a marmot."`,
    },
  },
  {
    a: {
      id: "who_ruth_belden", how: "a weaver she's never met; one of his baskets came round by sea and she took it apart to see how it was done",
      ask: "Have you ever seen a basket you couldn't fix?",
      says: `"One, because there was nothing wrong with it. It came off a coaster with apples in, from somewhere inland. I undid the bottom to see how he'd started it, and it took me two evenings to put it back." She flexes her fingers. "There's an I.K. worked into the base, where nobody'd look. I'd like to have a word with I.K. He's hidden a splice, and I can't find it."`,
      met: ["I.K. is Imre Kovacs. He cuts willow at Hermiston.", `"Does he? By himself?" Ruth Belden nods slowly. "You can tell. Nobody's ever told him to hurry up."`],
    },
    b: {
      id: "who_imre_kovacs", how: "somebody on the coast who can tell a good basket; she put a mark next to his",
      ask: "Has anyone ever noticed your mark?",
      says: `He lets that sit for a while. "One came back to me," says Imre Kovacs. "They travel. It had been to the sea and smelled of oysters. Somebody had opened the base and closed it again, very well. And next to my letters there were two more. R.B." He bends a rod until it's just about to crack, and doesn't let it. "I had to put down my knife. It was like hearing somebody cough in the next room."`,
      met: ["R.B. is Ruth Belden. She can't find your splice.", `Imre Kovacs is so pleased that he doesn't move at all. "No," he says. "She won't."`],
    },
    word: {
      known: true,
      offer: "What would you ask him, if you could?",
      gives: `"I'd ask him how he does it with his hands like that. He must be my age. The rods are pulled down tight, and mine won't close that far any more. Ask him if it's a trick or if it's only that he's a man and won't admit it hurts."`,
      tell: "Ruth wants to know how you pull them so tight. Her hands won't close any more.",
      hears: `Imre Kovacs reaches behind him and gives you a thing like a short wooden spoon, dark with use, with a notch in it. "Mine stopped three years ago," he says. "You put the rod in there and you lean. It's only leaning. Tell her the splice is under the second handle. She should have one thing that's easy."`,
      back: "Imre sent you this. You put the rod in the notch, and lean.",
      thanks: `Ruth Belden tries it on the basket in her lap. The rod goes down snug, with no more noise than a drawer shutting. She does it again. "Well, the old fox," she says. "He's had that the whole time." She does a third. She isn't mending anything. She's only doing it because it doesn't hurt.`,
    },
  },
  {
    a: {
      id: "who_wes_tolliver", how: "keeps the ledger at Tokeland, and has a column in it for things that wash up with a name on",
      ask: "Do you ever write down what you find?",
      says: `"Ellis does, down at Tokeland. Ellis Venn. I send a list by the oyster boat. They put it in a ledger with a column for what it is, and one for where, and one for whose." He's turning a fishing float round and round. "They sent me a note once. It said, 'Item forty: you've written "wallet" and left the last column empty. Is it empty, or do you know?' I haven't sent a list since."`,
    },
    b: {
      id: "who_ellis_venn", how: "sends lists of what the tide brings; stopped the day they asked him about item forty",
      ask: "Is there a page you've never been able to finish?",
      says: `"Wes Tolliver's. He combs the beach at Ruby and sends me what he finds. It's mostly sandals. He writes the best entries I've got. 'Left, blue, has been loved.'" Ellis finds the page. "And then there's forty. 'Wallet.' I asked him if he knew whose it was. I only meant the form. I think I asked him something else."`,
      met: ["Wes does know whose the wallet is.", `"I thought so," says Ellis Venn. They look at the empty box. "A blank's honest if you don't know. If you do know, it's just somebody waiting." They shut the ledger gently. "I'm not going to put that in a letter to him. You could, though. You've got a face. It comes over better."`],
    },
    word: {
      from: "b", known: true,
      offer: "I'll talk to him about item forty.",
      gives: `"Say I'll go with him. To the town. I don't have to say anything, I can hold the ledger. I've noticed people let you in, if you're holding a ledger."`,
      tell: "Ellis says they'll go with you, about the wallet. They'll hold the ledger.",
      hears: `Wes Tolliver sits down on a driftwood log that he's told you belonged to a Danish admiral. He doesn't say anything about it. "I used to be good at it," he says. "You stand back from the door, so they can see all of you. You take your hat off before they open it." He takes his hat off now, and looks inside it. "All right. Tell Ellis I'd be glad of the company."`,
      back: "Wes says he'd be glad of the company.",
      thanks: `Ellis Venn writes a date beside number forty, in pencil. They don't write the name. "He can tell me that on the way," they say. "I'll want to spell it right."`,
    },
  },
  {
    a: {
      id: "who_linnea_aho", how: "the logging boss at Forks, who sends word before a tree comes down",
      ask: "Do the loggers bother you up here?",
      says: `"No. Billie Rasmussen sends a boy up the day before. 'Tuesday, ten o'clock, two hemlocks.' So I go out at ten o'clock and record them." Linnea Aho tilts her head, as if one were going now. "It's a long sound. People think it's the crash. It's before that. It sort of sighs. I gave Billie a tape of it, and I got it back the next day with a note. 'Not in the house, please.'"`,
      met: ["Billie listened to the tape four times.", `"Oh," says Linnea Aho. She's thinking hard about something. "Four. I only told them it was a hemlock. I didn't say which one."`],
    },
    b: {
      id: "wa_logger_boss", how: "records the forest up the Hoh; gave them a tape they can't have in the house",
      ask: "Why do you send word up the Hoh before you cut?",
      says: `"There's a woman up there with microphones. Linnea. She gave me a tape and I put it on after supper. It was a tree coming down. That's all. I've heard ten thousand." The boss has stopped being loud. "I'd never heard one when I wasn't running. I played it four times. My youngest asked me who was crying. So now I send the boy up. It seems like somebody ought to be there."`,
    },
  },
  {
    a: {
      id: "wa_longview_mayor", how: "the librarian in Portland, to whom they've owed a book for five years",
      ask: "Do you miss the library?",
      says: `"Every day. I still run the loans." The mayor goes a little pink. "I've one out myself. An interlibrary loan, from Portland. 'Municipal Drainage, A History.' It was due the week everything stopped. I get a card about it every quarter, by river. The librarian there has beautiful handwriting. I've been keeping the book back, rather, so that there'll be another card."`,
      met: ["The librarian's stopped adding up the fine.", `"Stopped? Have I been struck off?" The mayor's quite alarmed, and then sees your face. "Oh. Oh, you mean, they'd rather..." The mayor straightens some papers that belong to the county. "I see. Goodness."`],
    },
    b: {
      id: "pdx_librarian", how: "the mayor of Longview, whose loan is overdue; the only person who replies to the cards",
      ask: "What's the most overdue book you have?",
      says: `"'Municipal Drainage, A History.' On loan to Leslie Rudd, at Longview, who's the mayor there now. I send a card every quarter. In five years it's the only overdue notice that anyone's answered." The librarian aligns a pencil with the blotter. "The replies are three pages long. There's a good deal about squirrels. I stopped calculating the fine some while ago. I found I was hoping it wouldn't come back."`,
    },
    word: {
      from: "b",
      offer: "I could take the next card up to Longview.",
      gives: `The librarian takes a card from the drawer, dips the pen, and then doesn't write anything for a surprisingly long time. When you get it, it has the title, the date due, and one line. 'You might return it in person.' "That's perfectly standard wording," the librarian says.`,
      tell: "I have your overdue notice. It says you might return it in person.",
      hears: `The mayor reads it, and turns it over in case there's more, and reads it again. "In person," the mayor says. "There's the council on Thursday. There's the bridge committee." There's a silence. "Hang the bridge committee. They're squirrels, they've got a bridge." The mayor's already looking for a clean collar.`,
      back: "The mayor's bringing the book back. In person.",
      thanks: `"I see," says the librarian. "Thank you." The librarian picks up a stack of books, carries it to the far end of the desk, and carries it back. "It's an extremely dull book, you know," the librarian says. "I've got the second volume here somewhere. I'd better find it."`,
    },
  },
  {
    a: {
      id: "wa_dispatcher", how: "runs the cannery at Astoria; they've been arguing about one song for years",
      ask: "Who are those letters from, on the wall?",
      says: `"Lou Niemi! Shop steward down at the Astoria cannery. Finest organizer on the river, and doesn't know the words to 'Solidarity Forever'. Sings 'mine' in the third verse. It's 'ours'! It's the entire point!" The dispatcher raps the letter with a knuckle. "I wrote and said so. I got nine pages back, and a salmon."`,
      met: ["Lou says it was 'mine' in the Finnish hall.", `"In Finnish!" roars the dispatcher. "It was in Finnish! They didn't have 'mine' in it, they had something with eleven vowels!" The whole hall's looking round. "Tell Lou I'm bringing the songbook."`],
    },
    b: {
      id: "or_cannery_steward", how: "dispatches at the Tacoma hall, and corrects their singing by mail",
      ask: "Do you get any help from up north?",
      says: `"Tacoma. Frankie Malone, at the hiring hall. Sent us forty barrels of salt the first winter, no bill, and a note saying I'd got a word wrong in a song. I sing it the way my grandmother sang it at the Finnish hall. I've gone on singing it wrong. Forty barrels." The steward counts a crate past. "If I sang it right, there'd be nothing to write about, would there? Eleven. Twelve."`,
    },
  },
  {
    a: {
      id: "wa_boatwright", how: "the harbour master across the strait, who prints sailings for boats that aren't built yet",
      ask: "Who do you build the boats for?",
      says: `"Victoria, half the time. Alex Drummond has the harbour there, and puts them on the sailing board before I've cut the keel. 'Tuesday, the Marguerite.' There's no Marguerite! I got a letter from a woman asking about cabins." The boatwright strokes a plank. "So I had to build her. That's three times now. I go and look at the board to see what I'm making next."`,
      met: ["Half of Alex's sailings aren't real.", `"I know that. I'm the other half," says the boatwright, puzzled. Then it sinks in. "You mean there are more of them? How many more?" They're already looking at the lumber.`],
    },
    b: {
      id: "bc_harbour_master", how: "builds the boats at Port Townsend, sometimes because they were already on the timetable",
      ask: "Who's the best boatbuilder on the strait?",
      says: `"Rory Maclean, Port Townsend. I put the Marguerite on the board one bad winter because people wanted a Tuesday. In May she came round the breakwater with her name on the bow." The harbour master keeps their eyes on the glass. "I've been at sea since I was born, and I've never had a turn like it. I went into the office and shut the door. I've been a good deal more careful what I write, since. And a bit less."`,
    },
  },
  {
    a: {
      id: "wa_rancher", how: "auctions horses at Pendleton; sold the same gelding back to them twice",
      ask: "Have you ever lost a horse?",
      says: `"Same one, twice. Big bay gelding called Senator. Stolen both times. And both times I got a letter from the auctioneer down at Pendleton. 'Friend, I've sold you something of yours.'" The rancher tips back the hat. "Charged me half. I said, why should I pay for my own horse? And I got told, because the fellow who stole it was standing right there with a gun, and somebody had to look like they'd made some money."`,
      met: ["Mickey says Senator's been through the ring four times.", `"Four?" The rancher counts on the fence rail. "I only ever lost him twice." They look over at the bay, who's looking somewhere else. "You son of a gun," says the rancher.`],
    },
    b: {
      id: "or_sale_boss", how: "a rancher at Ellensburg, who keeps getting the same horse back",
      ask: "Has anyone ever bought back their own horse?",
      says: `"Shelby Hargrove! Ellensburg! Bay gelding, sixteen hands, answers to Senator and nobody else! That horse has been through my ring four times, and I believe he likes it." The auctioneer drops to something near a whisper. "Twice he was stolen. The other two, he just walked in on his own and got in line."`,
    },
  },
  {
    a: {
      id: "wa_orchardist", how: "runs the inn at Leavenworth, and has been teaching them German that isn't",
      ask: "Where do your apples go?",
      says: `"Over the pass, and up to Leavenworth, for cider! The innkeeper there's a darling. I've been having German lessons, in return. I said a whole sentence to a real German lady who came through, and she held my hand and asked if I needed to sit down." The orchardist polishes an apple. "I still go, on Wednesdays. I'm up to the weather."`,
      met: ["Do you know the innkeeper isn't German?", `"Oh, sweetheart, everybody knows," says the orchardist. "Chris is from Spokane. My cousin was in the same homeroom." They put the apple in your hand and close your fingers on it. "You mustn't say so, though. It'd spoil Wednesdays."`],
    },
    b: {
      id: "wa_innkeeper", how: "grows the apples for the cider, and is the inn's only student of German",
      ask: "Do you teach people German here?",
      says: `"Ja! Natürlich! I have one pupil, Lindsey, from the orchards at Wenatchee!" The innkeeper glances at the kitchen, and the accent goes somewhere else for a minute. "I ran out of real words in about March. I've been making them up since then. Lindsey writes them all down in a little book. Last week I got asked the word for 'homesick', and I said one, and I saw it go in the book, and I felt about this tall."`,
    },
  },
  {
    a: {
      id: "wa_militia_captain", how: "taught history too, in Victoria; they set each other exam questions by post",
      ask: "Do you miss teaching?",
      says: `"I still do a little, by post. There's a retired history master in Victoria, Desmond Achebe. We've never met. We send each other an examination question every month, and mark the answer." The captain takes a letter from the breast pocket, where another officer would keep orders. "In January he asked me, 'To what extent is a closed bridge a decision?' I got a B minus. He wrote, 'You have described the bridge.'"`,
      met: ["Desmond says you still haven't rewritten the bridge essay.", `Captain Abara looks toward the river. "No," the captain says. "I've had six drafts. Each of them's got a name at the top."`],
    },
    b: {
      id: "who_desmond_achebe", how: "a history teacher who commands the militia at Vancouver, Washington, and writes a very good essay",
      ask: "Who do you write to, apart from the camps?",
      says: `"A captain of militia, in the other Vancouver. A colleague, by training. We set each other questions, as one might play chess." He's smiling a little. "I asked one about a bridge. I'd only meant it as an exercise. The answer was four pages long, very well argued, and somebody had wept on the third. I gave it a low mark. I thought it would be unkind to pretend it was finished."`,
    },
  },
  {
    a: {
      id: "bc_intake_officer", how: "buries the ones who come north without a name, and writes back about each",
      ask: "What happens to the people who don't make it?",
      says: `"They go over to the island, to Desmond Achebe. He finds them a place, and he writes down whatever I can give him." The officer turns a pencil end over end. "I do those letters at night. I try to have one thing that isn't in the file. 'He'd folded his blanket.' I started keeping an eye out for it, while people were alive. I notice everyone's hands now."`,
    },
    b: {
      id: "who_desmond_achebe", how: "writes to him from the Surrey camp about everyone who dies there without papers",
      ask: "How do you find out who they were?",
      says: `"From a friend, mostly. Simran Gill, at the Surrey camp. There's a letter for each of them." Desmond Achebe opens a drawer and it's quite full. "The government sends a form as well. The form says 'Unknown male, sixties.' Simran's letter says, 'He saved half his bread, and I don't know who for.' One of those is a record, and I'll leave you to decide which."`,
      met: ["Simran watches everyone's hands now, in case.", `He's silent for a moment. "Yes. I feared it might be costing something like that," says Desmond Achebe. "I shall write and say that I've enough hands. I'll ask for a letter about somebody who got better."`],
    },
  },
  {
    a: {
      id: "who_minnow_oakden", how: "pays her by the message, and tries to pay by the word",
      ask: "Who's your worst customer?",
      says: `"Sunny Leung, on the corner in Gastown. My best one, too! Wants it all in five words. 'Fish late. Sorry. Send rice.' And I skate four miles, and I do the voice." She spins on the spot to show you nothing in particular. "I delivered one to Sunny's mum on her birthday that just said 'Same as last year.' I added a bit. I added quite a lot. She gave me a cake."`,
      met: ["Sunny knows you add things.", `"Of course Sunny knows." Minnow Oakden is not at all ashamed. "And has anybody asked me to stop?"`],
    },
    b: {
      id: "bc_gastown_trader", how: "carries messages on skates, and improves them on the way",
      ask: "How do you get word around the city?",
      says: `"Minnow! Seventy-something, eight wheels, no brakes. Best in the business. I pay for five words and people get forty. My mother thinks I'm a poet." The trader leans over the counter. "She fell, in the fall. Outside the station. Thought nobody saw. So now I've always got a second message, going the same way, not urgent. So she stops here for a coffee in the middle. She thinks I'm just disorganized."`,
    },
  },
  // ---------------- Oregon ----------------
  {
    a: {
      id: "who_ruben_castle", how: "the harbourmaster at Newport, who opens the channel at seven every morning with the fish",
      ask: "Which voice do you hear most?",
      says: `"Newport. Merrill Coe. Every day at seven. Coe reads out the boats that went, and then the boats that came back. I repeat them for Salem. It's always the same number." He holds up a finger, for the pause. "It's always the same number, because if it isn't, Coe doesn't open the channel. There were three days in the second winter with nothing. I sat here and I listened to nothing. Then it was four boats short."`,
      met: ["Merrill leaves the gulls on for you.", `"I thought that was me," says Ruben Castle, slowly. "I thought I was the one leaving it open."`],
    },
    b: {
      id: "or_harbourmaster", how: "relays the boats from Marys Peak; has never missed a morning",
      ask: "Who listens to the harbour radio?",
      says: `"There's Ruben, up on Marys Peak. Schoolteacher. He says it all back, slow, so the valley gets it." The harbourmaster squints at the masts. "When I'm done I put the handset on the sill for a minute or two. He's up there with nothing but wind. I reckon he likes the gulls. He's never said. I've never asked. I just hear him not hang up."`,
    },
  },
  {
    a: {
      id: "or_pass_warden", how: "is still waiting on the mountain for the relief the warden never brought down",
      ask: "Is anybody still living out at Lost Lake?", trust: 2,
      says: `"Daphne Lowe. She took the caretaker's job for a winter. There was a fellow meant to take over from her that April. Neil Farraday. Nice kid. He stopped here on his way in, and he wanted one run on the Palmer first." The warden's jaw works. "She makes a joke about him. The man who never showed up. I've stood in her kitchen and laughed at it. I've never told her he was four miles away."`,
    },
    b: {
      id: "who_daphne_lowe", how: "looks in from Government Camp now and then; goes quiet when she jokes about her relief",
      ask: "Does anyone check on you out here?",
      says: `"Sam Tolle, from the pass, on skis, about once a month. Has a cup of tea, looks at the roof, and goes home. I always say, 'Any sign of my relief?' It's our joke." She sets a cup straight on its saucer. "It's my joke. I've noticed I'm the only one who laughs. You'd think I'd have asked why, by now. One doesn't always want to know a thing just because one's worked it out."`,
      met: ["Sam told me about the man who was meant to relieve you.", `Daphne Lowe sits down. She doesn't ask you anything for a while. "Neil," she says, when you've told her. "He sent me a postcard, to say he was coming. He'd drawn a little pair of skis on it. I've been so rude about him." She gets the guest book down, and turns back a very long way, to an April, and writes a name in it. "Cabin three," she says. "It's the one with the view."`],
    },
    word: {
      from: "b", known: true,
      offer: "What should I say to Sam?",
      gives: `"Say I've got the kettle on, and that it's not a joke this time. And say that when the snow's right, I'd like to go up with them and help bring him down. I'm perfectly strong. I've been splitting my own wood for years, and complaining about it."`,
      tell: "Daphne knows. She'd like to go up with you, and help bring him down.",
      hears: `The warden doesn't move for a bit. "She say anything about me?" They look up at the mountain, and then they look at it properly, the way you'd look at a job. "Two people and a sled. You could do it in a day, with two. I never thought of there being two." They blow out a breath. "Tell her Sunday, if it freezes."`,
      back: "Sam says Sunday, if it freezes.",
      thanks: `"Then I'll air the cabin," says Daphne Lowe. She stands there with the third key in her hand. "It sounds ridiculous, I know. But he did have a booking."`,
    },
  },
  {
    a: {
      id: "who_benny_thorsen", how: "bakes at the abbey on the hill, and gets a stone every time Benny gets a loaf",
      ask: "Who feeds you?",
      says: `"THE ABBEY! Up at Mount Angel! There's a baker, Fidelis, doesn't say much, because of being a monk, and I say a lot, because of the waterfall!" They're beaming at you. "I get a loaf on Fridays, and I take a stone up. A flat one. I thought it was for a step! I've taken two hundred stones! I went up to look at the step, and there ISN'T A STEP!"`,
      met: ["Fidelis has been building an oven out of your stones.", `Benny Thorsen's mouth opens, and for once nothing comes out of it. "My stones?" they say, at a completely ordinary volume. "The bread comes out of my stones?" They have to go and look at the waterfall for a minute.`],
    },
    b: {
      id: "or_abbey_cellarer", how: "a trail builder from Silver Falls who brings a stone every Friday and shouts",
      ask: "What are you building out behind the kitchen?",
      says: `"A second oven. There's a friend of ours, Benny, from the falls, who won't take a loaf without paying, and pays in stone. I couldn't think what to say. So I put the first few by the door, and in a year I had a wall." The cellarer dusts off some flour. "It'll bake sixty at a time. I'd like it to be a surprise. That's harder than you'd think. Benny can keep a secret, but only from people who are a very long way off."`,
    },
  },
  {
    a: {
      id: "or_cheesemaker", how: "trades wine for cheese, and once called the mild one 'a sort of candle'",
      ask: "Who's hardest to please?",
      says: `"There's a French winemaker over at Dundee. I sent a wheel of the mild, and it came back with one slice out of it, and a note that said it was a very good candle." The cheesemaker laughs all the way down. "So I put one away for three years and didn't say anything. I sent that. All I got back was twelve bottles and an empty rind. I've got the rind over there. That's my diploma."`,
    },
    b: {
      id: "or_winemaker", how: "makes the only cheese in Oregon worth opening a bottle for, when they take their time",
      ask: "Is there any decent cheese around here?",
      says: `"There's one person. Pat, at Tillamook. The young cheese is for children and for blocking windows. But there was a wheel, three years old." The winemaker has to stop and look out at the hill. "I ate it standing up, with a knife, in the cellar. I meant to have a slice. I was brought up in Beaune, and I ate it like a dog. You mustn't tell Pat this. I sent wine. I hoped that it would say it better."`,
      met: ["Pat's kept the empty rind. As a diploma.", `The winemaker is so touched that it comes out as a scowl. "It should have been me who kept it," they say.`],
    },
  },
  {
    a: {
      id: "or_goose_curator", how: "the keeper of Maryhill; they're in dispute about which rich man was the bigger fool",
      ask: "Is this the strangest museum in the country?",
      says: `"Second, according to Blair Fenwick, at Maryhill. We've been corresponding about it. I say that a man who builds the biggest airplane in the world out of birch, and flies it for one minute, can't be beaten. Blair says he at least got off the ground." The curator produces a tally from a pocket. "Three hundred and nineteen feet, five inches of wingspan. Blair's man has a replica Stonehenge. I admit that was a blow."`,
      met: ["Blair says a queen opened Sam Hill's house before it had a roof.", `The curator takes out the tally, looks at it, and makes a mark in the other column. "Damn," they say, with great respect.`],
    },
    b: {
      id: "or_maryhill_keeper", how: "keeps the Spruce Goose, and is losing the argument",
      ask: "Do you ever talk to other museums?",
      says: `"There's one left. McMinnville. Val Pruitt sits under a wooden airplane that flew once, for a mile, and thinks it's a contest." The curator's eyes gleam. "Sam Hill paved ten miles of road that went nowhere, to prove that roads were a good idea. He built a house with no one in it. He had a queen come and open it before it had a roof. I've got forty more. I send one a month. I don't want it to be over too quickly."`,
    },
    feel: "rival",
  },
  {
    a: {
      id: "or_agronomist", kin: "child", how: "their grown child, who runs the assemblies at Eugene and doesn't know where some of the seed goes",
      ask: "Do you have any children?",
      says: `"One! Ash. Down in Eugene, organizing everybody. I'm so proud I'm no use at parties." The agronomist fiddles with a seed drawer, and shuts it. "We talk about everything. Except that Ash thinks I should ask who the seed's for, and I think a bean doesn't know who planted it. I haven't said that lately. I ought to have said it before I sent some, really."`,
      met: ["Ash knows about the seed you sent north.", `The agronomist sits down among the drawers. "Since when?" You tell them. "And I've been hiding the receipts in the turnips! In front of a professional!" She pushes her glasses up and presses on her eyes. "What did Ash say? Exactly. I can take it. I've refereed journals."`],
    },
    b: {
      id: "or_eugene_organizer", kin: "mother", how: "their mother, who runs the seed bank at Corvallis and is a terrible liar",
      ask: "Who got you into all this?",
      says: `"My mother. She runs the seed bank in Corvallis. She used to take me to land-use hearings for a treat." The organizer clicks a pen eleven or twelve times. "She's been sending seed to the Continuity's farms. She thinks I don't know. She files the receipts under 'turnips'. I found them when I was looking for turnips. I run meetings for four thousand people, and I can't figure out how to put that on the agenda."`,
      met: ["Your mother says a bean doesn't know who planted it.", `"I KNOW she says that," says the organizer. "She said it when I was six and I'd planted one in a kid's lunchbox." There's a pause, and the pen stops. "He was a really mean kid, too. She said, 'Well, now he's got a bean.'"`],
    },
    word: {
      from: "b", known: true,
      offer: "I'm heading through Corvallis. What should I say?",
      gives: `"Tell her there's no motion. I'm not bringing one. Tell her there are kids eating up there, too, I can count. I just want her to put it under the right letter. If it's under C, I can argue with it. I can't argue with a turnip."`,
      tell: "Ash isn't bringing a motion. But it has to be filed under C.",
      hears: `The agronomist gets up at once, goes to the cabinet, and takes a thick fold of paper out from behind the turnips. It takes a while to clear a space under C. "That's better," she says, rather damply. "That's how I brought that child up. I'd completely forgotten."`,
      back: "It's under C now. I saw her do it.",
      thanks: `"Yes!" The organizer punches the air, and then looks embarrassed. "Okay. Good. Now I'm going to go up there on Sunday, and we're going to have a huge fight about it, and she'll make dal." They write it on the clipboard. It gets its own sticker.`,
    },
  },
  // ---------------- Neighbors ----------------
  {
    a: {
      id: "wa_shipwright", how: "runs the market, and has a ferry named after the tulips, nearly",
      ask: "Who picks the names for the ferries?",
      says: `"Me, except the once. Toni Albrecht at Pike Place paid for number six in smoked fish, so number six is the Tulip. I painted it myself. I'd been up for thirty hours." The shipwright lays a hand on the plate. "It says TUPLIP. It was in the water before anybody read it. Everyone's very fond of it now. Toni's never said one word to me about it. Toni waves at it."`,
    },
    b: {
      id: "wa_market_master", how: "builds the ferries over at Bremerton, and can't spell",
      ask: "Who keeps the ferries running?",
      says: `"Jo Pickering, love, across the water. Cuts up a warship and sends me back a ferry. I've got one named for me. The Tuplip." The market master is perfectly serious for about three seconds. "I've had it put on the crates. I've had it put on my apron. I'm waiting to see how long it takes Jo to come over here and buy an onion."`,
    },
  },
  {
    a: {
      id: "redoubt_cal", how: "drove them to school for a week each month, and taught them the tractor",
      ask: "Whose house do you like best?",
      says: `"I'm not supposed to have one." Cal checks behind them. "Harlan's. He doesn't talk at breakfast. Everybody else asks if I'm all right. He just puts the jam where I can reach it." They think about it. "There's two beds in the room, and he only makes one up for me. He goes in after and does the other one. I pretend I've not noticed that it's made."`,
    },
    b: {
      id: "redoubt_pike", how: "sleeps at his house one week in every eleven, in the room that was his boys'",
      ask: "Who else lives in your house?", trust: 1,
      says: `"Nobody. Cal, one week in eleven. It goes by a list." Harlan Pike takes a while over the rest. "Cal grew out of the older boy's boots in March. He was nine when he had them. So now Cal's the only one who's ever had to have new ones. I drove to Stevenson for them. I drove round the square four times before I could go in the shop."`,
    },
  },
  {
    a: {
      id: "pdx_brewer", how: "boils up the spent grain from the brewery into the best bread on Mississippi",
      ask: "What do you do with the grain when you've finished with it?",
      says: `"It goes over the river to Mississippi, to the noodle cart! There's a genius there who makes flatbread out of it. I dropped off a sack one time as a joke, and I got it back as lunch." The brewer holds up both hands. "I've been called a lot of things for my first batch of beer. That cook tried it, thought about it, and said, 'Vinegar.' And took the whole barrel! I've never been so insulted, or got rid of so much beer."`,
    },
    b: {
      id: "pdx_cart_cook", how: "sends over the spent grain; their first beer is still the best vinegar the cart's ever had",
      ask: "What's in the sauce?",
      says: `"Beer. The first batch from the Brewery Blocks. Terrible beer. Best vinegar in Portland." The cook doesn't stop chopping. "I've got half a barrel left. Every year the brewer comes over so proud, with a new one, and it's good, it's really good, and I have to say, 'It's lovely.' I can't use it for anything!"`,
    },
  },
];

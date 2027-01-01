// More of the factions' people, who came in with the stories in arcs.ts, and a job for each story.
// Like the ones in people.ts, every job here can be finished more than one way.

import type { Template } from "../../engine/content";
import type { CharacterDef } from "../../engine/dialog";
import type { QuestDef } from "../../engine/quests";
import type { Scenery, Spawner } from "../../engine/types";
import { questBranch } from "../portland/characters";
import { cast, instead, lines, npc } from "./people";

const stats = (hp: number, str = 10, agi = 10, end = 10, wits = 10) => ({ hp, maxHp: hp, str, agi, end, wits });

export const NEIGHBOUR_TEMPLATES: Record<string, Template> = {
  redoubt_bowl: {
    kind: "item", name: "a carved wooden bowl", keywords: ["bowl", "wooden bowl", "carved bowl"],
    desc: "Fir, hollowed out by hand, with a bear on the rim that might be a dog. Somebody's cut a C on the bottom, and then tried to scrape it off. It smells of chicken soup.",
    item: { weight: 0.3, value: 0 }, attrs: { tags: ["flammable"] },
  },
  council_hook_pin: {
    kind: "item", name: "a cracked hook pin", keywords: ["pin", "hook pin", "cracked pin"],
    desc: "Steel, as thick as your thumb, off a crane. There's a crack three parts of the way through it. The old part of the crack is rusty. The new part's bright.",
    item: { weight: 1.2, value: 0 }, attrs: { tags: ["material"] },
  },
  lowell_letter: {
    kind: "item", name: "a letter with no stamp", keywords: ["letter", "stamp"],
    desc: "It's folded inside a discharge form. MOM is written on it, and there's a square in the corner where they've drawn a stamp, with a small face on it.",
    item: { weight: 0.1, value: 0 }, attrs: { tags: ["flammable"] },
  },

  redoubt_pike: npc("Harlan Pike", ["pike", "harlan"],
    "A big man gone thin inside his coat. He's shaved, but not well. There are two small tin cars on a string round his neck, and he holds on to them when he's thinking.",
    stats(18, 14, 10, 13, 11),
    { temper: "defensive", role: "guard", moralCode: "honorable", roams: false, attack: { damage: "1d8", verb: "clubs with a rifle stock at", styles: ["bash"] },
      talk: ["\"Everybody's somebody's kid. I know it. So were mine.\"", "\"They think I'm hard. I'm not hard. I'm just finished.\"", "\"You want me to feel bad? Pick a day. I'll tell you which ones are free.\"", "\"Forty days. That was the rule. If we'd kept to it I'd be teaching a boy to drive.\""] },
    { sidearm: { chance: 1, guns: ["ruger_american"], rounds: [6, 12] as [number, number] }, attrs: { faction: "redoubt", quests: ["fac_whose_bowl"], weight: 90 } }),
  redoubt_cal: npc("Cal", ["cal", "youngster"],
    "Sixteen or so, all wrists, in somebody's old hunting jacket with the sleeves rolled. The rifle's nearly as tall as they are. They stand up straight when anybody looks.",
    stats(11, 10, 13, 10, 12),
    { temper: "passive", role: "survivor", moralCode: "peaceful", roams: false,
      talk: ["\"I'm on the gate. I'm not allowed to talk to you. What's it like down there?\"", "\"I'm a good shot. I've never shot anything. They don't ask that part.\"", "\"Is there really a library? In Portland? With all of it still in?\"", "\"I was six. I don't remember them dying. I remember nobody would tell me where they'd gone.\""] },
    { attrs: { faction: "redoubt", weight: 55 } }),
  commons_wick: npc("Wick", ["wick", "bricklayer"],
    "Seventeen, shaved head, burn scars up one arm as pale as candle wax. He's got soot in the creases of both hands. He eats standing up, near the way out.",
    stats(11, 10, 13, 11, 11),
    { temper: "passive", role: "survivor", moralCode: "pragmatic", roams: false,
      talk: ["\"You don't have to talk to me. People don't.\"", "\"The gang took me in when I was eleven. It's not like you think. They used to do my birthday.\"", "\"I'm not asking to be let off. I just want to lay the bricks.\"", "\"Fire's easy. That's what I'd tell anyone. It's so much easier than it ought to be.\""] },
    { attrs: { faction: "commons", weight: 57 } }),
  commons_edie: npc("Edie Pritchard", ["edie", "pritchard"],
    "Eighty, in two cardigans, with a stick she points with more than leans on. She's got a chair at the front window with a view of the road, and it's been turned a little, lately, so she isn't facing it.",
    stats(8, 7, 7, 8, 14),
    { temper: "passive", role: "survivor", moralCode: "honorable", threatResponse: "flee", roams: false,
      talk: ["\"My brother has a warehouse, you know. On Water Avenue. He's late.\"", "\"I had a very thin winter, thank you. I got through it on spite and turnips.\"", "\"Speak up, I'm not deaf, but you're mumbling.\"", "\"People are very good round here. They bring me things. I'd rather they stayed and played cards.\""] },
    { attrs: { weight: 48 } }),
  council_driver: npc("Ines Bautista", ["ines", "bautista", "driver"],
    "Small and exact, in a crane driver's padded jacket, with a pair of opera glasses on a cord. She sets her mug down as if there was somebody standing under it.",
    stats(12, 11, 14, 11, 13),
    { temper: "passive", role: "survivor", moralCode: "honorable", roams: false,
      talk: ["\"I can put four tons on a postage stamp. I can't open that jar.\"", "\"From up there you can see everybody's hats. You can tell who's sad.\"", "\"You listen to a hook. They creak on the way up, like knees. It's when they don't creak.\"", "\"My mother drove this crane. She used to lower me my lunch.\""] },
    { attrs: { faction: "council", quests: ["fac_item_nine"], weight: 54 } }),
  can_lowell: npc("Private Lowell", ["lowell", "private", "deserter"],
    "Twenty at the outside, in hospital pyjamas and army boots, one foot bandaged. They've squared the corners of their own cot and the ones on either side.",
    stats(12, 11, 11, 11, 11),
    { temper: "passive", role: "survivor", moralCode: "peaceful", threatResponse: "flee", roams: false,
      talk: ["\"I didn't run. I put my rifle down on somebody's porch and walked. I shut their gate after me.\"", "\"There was an old lady. She'd packed him a sandwich. For the truck. I couldn't, after the sandwich.\"", "\"They taught me to read in that hangar. I'm not going to say they're all bad. I know all their birthdays.\"", "\"I shot off my own toe, coming here. I wasn't trying to. I'm just not very good.\""] },
    { attrs: { quests: ["fac_letter_home"], weight: 70 } }),
};

export const NEIGHBOUR_QUESTS: Record<string, QuestDef> = {
  fac_whose_bowl: {
    id: "fac_whose_bowl", title: "Whose Bowl", giver: "redoubt_pike", returnTo: "Harlan Pike is on the green, inside the Redoubt.",
    offer: "\"Somebody's been taking soup outside the wall.\" Pike says it as if it hurt his teeth. \"I found a ring in the dirt where a bowl had been set down. Every night, same place. That's how it got in the first time. Somebody being nice. Find me the bowl. I only want to talk to them.\" He thinks about that. \"I want to want only to talk to them.\"",
    reminder: "\"Out by the gate, where they wait. There's a heap of tins. I'd look, but I'd know whose it was, and then I'd know.\"",
    complete: "Pike turns it over and finds the C. He made that bear himself, it turns out, one winter, for somebody else's little boy, when his own had stopped needing things. Cal's off the gate by supper time, and in the end house for forty days, with the door shut. Every evening Pike carries down a tray. He sits on the step and doesn't say anything. He makes sure he can be heard sitting there.",
    objectives: [{ type: "collect", template: "redoubt_bowl", count: 1, label: "Find the bowl that's been going out to the people at the gate" }],
    rewards: { xp: 90, items: ["ammo_308", "jerky", "canned_peaches"], standing: { redoubt: 14, commons: -6, canada: -3 }, deed: "" },
    endings: {
      cal: {
        complete: "Cal goes white, and then red, and then puts it inside their jacket. \"He'd have looked at me,\" they say. \"He wouldn't have shouted. He'd just have looked.\" The next night there's a ring in the dirt again, a yard further out, and they've washed their hands twice, up to the elbow. You see them count to sixty.",
        rewards: { xp: 90, items: ["wool_beanie", "canned_peaches"], standing: { commons: 5, canada: 4, redoubt: 2 }, deed: "" },
      },
      tate: {
        complete: "The marshal looks at it for a while. \"Who d'you suppose makes the soup?\" they say. They don't smile. \"I can't order it, and I can't be seen to know. So a youngster does it, and thinks they're all alone in the world.\" They put the bowl on the shelf by the Bible. \"I'll have a word. I ought to have had it months ago. I'd got used to Cal being braver than me.\"",
        rewards: { xp: 90, items: ["ammo_3030", "canned_peaches", "wool_blanket"], standing: { redoubt: 10, commons: 2 }, deed: "" },
      },
    },
  },
  fac_pritchards_winter: {
    id: "fac_pritchards_winter", title: "Pritchard's Winter", giver: "commons_cook", givenBy: "commons_cook", returnTo: "Edie Pritchard lives in St. Johns, by the town centre.",
    offer: "\"That first warehouse we opened up. It was a man called Pritchard's. He came and ate with us after, he was decent about it.\" Biscuit's stirring, not looking. \"He had a sister. In St. Johns. It was her winter as well. I've known that for three years. Six tins'd be about what it was. I'd go myself, only I'd have to say who I was.\"",
    reminder: "\"Six tins. St. Johns. You don't have to say it's from us. You could, though. I don't know. I'd want to be told.\"",
    complete: "Biscuit looks at the six tins, and round at the benches, where there are more people than there were yesterday. \"She got through that winter, or she didn't,\" they say. \"These lot are now.\" They open the first one. They put the label in their apron pocket. There are quite a few labels in there, when you look.",
    objectives: [{ type: "collect", template: "canned_food", count: 6, label: "Bring together a winter's worth: six cans of food" }],
    rewards: { xp: 70, usd: 80, items: ["bean_stew", "bean_stew"], standing: { commons: 5 }, deed: "brought food to the Commons" },
    endings: {
      brother: {
        complete: "\"From Walter?\" She sits down, and gets up, and puts the kettle on, and sits down. \"I knew he'd not forgotten. I said so to everybody.\" She turns the chair by the window round to face the road again. \"Did he say when he's coming?\" You drink your tea. It's very hot. She's got his room made up, and she'd like you to see it.",
        rewards: { xp: 100, items: ["wool_sweater", "black_tea"], standing: { commons: 6 }, deed: "took Edie Pritchard her winter" },
      },
      sorry: {
        complete: "\"Oh, I know who they are,\" says Edie. \"I can smell onions. He wrote to me. He said they'd robbed him blind, and he'd never eaten so well, and he'd made some friends.\" She lines the tins up on the sill. \"He didn't write again, so I knew. You tell that great lump I was very angry for a year, and then I ran out.\" She pushes one tin back at you. \"That's too many. It was only ever five.\"",
        rewards: { xp: 100, items: ["wool_sweater", "canned_food"], standing: { commons: 12, council: 3 }, deed: "paid back Edie Pritchard's winter" },
      },
    },
  },
  fac_item_nine: {
    id: "fac_item_nine", title: "Item Nine", giver: "council_driver", returnTo: "Ines Bautista eats in the shipyard's mess.",
    offer: "\"The number two crane's stopped creaking.\" Ines puts her mug down, very gently. \"I've said so. I'll be listened to when we get to it, and we never get to it, there's always bread first. There's a pin in the hook. If I climb out and take it, I'm sabotaging the yard. If it was just to turn up on somebody's table, cracked, well.\"",
    reminder: "\"The big red one with the plate still hanging. Mind yourself. The Rust Gang climb about on it.\"",
    complete: "Ines holds it up to the lamp and looks right through the crack. She doesn't take it to the meeting. She goes and hangs a tag on the crane, OUT OF ORDER, I. BAUTISTA, and sits underneath, with her lunch. Ninety people stand about with nothing to lift. There's no rail poured for nine days. Some of them don't speak to her for a good bit longer than that. Nobody's under it when the second pin goes.",
    objectives: [{ type: "collect", template: "council_hook_pin", count: 1, label: "Get the pin out of the number two crane's hook, on Swan Island" }],
    rewards: { xp: 100, items: ["multitool", "work_gloves"], standing: { council: 8, commons: 4 }, deed: "got a bad crane stopped at the shipyard" },
    endings: {
      floor: {
        complete: "Quill stands it on the table in front of everybody, and it falls into two halves by itself. No one says anything for some time. \"I'd like it minuted,\" Quill says, \"that we were told.\" It goes to a vote whether to stop the crane, and it's carried by eleven. Seventy-nine people have voted, knowing just what it was, to keep it going. They're the ones who'd have been underneath. Quill reads out all the names.",
        rewards: { xp: 100, scrap: 15, items: ["pdx_welding_leathers"], standing: { council: 14 }, deed: "stood up at the shipyard and said the crane was bad" },
      },
    },
  },
  fac_letter_home: {
    id: "fac_letter_home", title: "No Stamp", giver: "can_lowell", returnTo: "The registrar sits at the tables in the Registration Yard. Private Lowell is in the hospital tent at Kelley Point.",
    offer: "\"My mom's the registrar. At the base. She does the names.\" Lowell's got it already written. It's been folded and unfolded so often that it's soft. \"They'll have told her I'm missing. That's a box. There's a box for it. She'll have had to tick it herself.\" They hold the letter out, and don't let go of it right away. \"If they find it on her she'll be in trouble. I just want her to tick a different box.\"",
    reminder: "\"She's at the tables, in the yard. She's got two pairs of glasses on. She won't cry till you've gone. She's very organised.\"",
    complete: "\"You read it?\" says Lowell, and then, \"No. No, you're right. They'd go through her desk.\" They put it back under the pillow with the others. There are nineteen others. \"I'll just keep them in order,\" says Lowell. \"She'll like that they're in order.\"",
    objectives: [{ type: "collect", template: "lowell_letter", count: 1, label: "Carry Lowell's letter" }],
    rewards: { xp: 40, items: ["wool_beanie"], standing: { canada: 2 }, deed: "" },
    endings: {
      mother: {
        complete: "The registrar reads it standing up. Then she takes the big book, and turns back a long way, and finds a line, and looks at it. \"There's been a clerical error,\" she says, quite steadily. She takes out the good pen. \"I have the best handwriting in the state, you know. I've never made one before.\" Under the table she's got hold of your hand, and she doesn't seem to know it.",
        rewards: { xp: 110, items: ["ration_pack", "paper"], flags: ["cont_card"], standing: { continuity: 5, canada: 6, commons: 3 }, deed: "carried a soldier's letter home" },
      },
      office: {
        complete: "Voss reads the envelope, and doesn't open it. \"The registrar's youngest,\" they say. \"I taught that one to salute.\" It goes in PENDING, right at the bottom, under a foot of paper. \"You've done your duty. I shall have to do mine, I suppose, when I get down to it.\" They look at the heap. \"I'm very behind.\" But there are two soldiers by the registrar's table in the morning, and the registrar's hands are folded, and somebody else has the pen.",
        rewards: { xp: 90, items: ["ammo_556", "ration_pack", "ration_pack"], flags: ["cont_card"], standing: { continuity: 16, canada: -14, commons: -8 }, deed: "" },
      },
    },
  },
};

const CAST: CharacterDef[] = [
  cast({
    id: "redoubt_pike", name: "Harlan Pike", templates: ["redoubt_pike"],
    voice: "Flat, slow and careful, like somebody carrying a full glass. Never shouts. Says the worst thing first, to get it over.",
    backstory: {
      summary: "Wants the Redoubt's gate kept shut, for two reasons, aged seven and nine.",
      past: ["Drove a school bus.", "Voted to open the gate, that first winter.", "Lost his wife and both sons in eleven days."],
      wants: ["for it never to happen to anybody else here", "somebody to blame who isn't himself"], fears: ["a cough in the night", "forgetting their voices"],
      secrets: [{ text: "\"I had it first. I never told anyone. I'd a sore throat, and I'd been down helping them unload, and I went home and kissed them good night.\" He holds on to the little cars. \"So you see, it's no good people telling me it was strangers.\"", trust: 5 }],
      ties: [{ who: "Marshal Tate", how: "was best man at their wedding. They don't sit together now" }, { who: "Cal", how: "carved them a bowl once" }],
    },
    hello: ["\"I'll say it before you hear it. I'm the one who wants the wall higher.\"", "Pike looks at your hands first, and then your eyes, to see if they're bright."],
    warm: "\"You look well,\" says Pike, and he means it medically. \"Good. Sit.\"", cold: "\"Stand over there. No. Further.\"",
    pastAsk: "What are the little cars?", past: "\"The red one's Joseph's. The other one's meant to be a police car. The paint's come off. Michael chewed it.\" He tucks them back in. \"They'd be driving by now. They'd be terrible.\"",
    secretAsk: "How did it get in, that winter?", secretTrust: 5,
    chat: [["You'd really leave children out there?", "\"Yes.\" He doesn't look away. \"I want you to know I heard the question. I hear it all night. Yes.\""]],
    quests: [["fac_whose_bowl", lines("What's troubling you?", "\"Somebody up here's kind,\" says Pike. \"I need to find out who.\"", "\"Take your time. I'm not looking forward to it.\"", "Pike sees the bear on the rim, and sits down.", "Here's the bowl. It's got a C on it.")]],
    topics: [{ keywords: ["tate", "marshal"], says: ["\"Tate's a better person than I am. That's what I've got against them. Better people opened that gate.\""] }],
  }),
  cast({
    id: "redoubt_cal", name: "Cal", templates: ["redoubt_cal"],
    voice: "Quick, whispery, curious about everything. Forgets to be tough, remembers, and forgets again.",
    backstory: {
      summary: "Sixteen, on the Redoubt's gate, and no good at turning people away.",
      past: ["Lost both parents the first winter. Brought up by the whole green, a week at a house.", "Has never been further than Stevenson."],
      wants: ["to see the library", "to know if they're brave or only stupid"], fears: ["Harlan Pike being disappointed", "a cough"],
      secrets: [{ text: "\"I wash in lye after. I burn the cloth. I count to a thousand before I go near anybody. I worked it all out so I could go on doing it. But I don't know if it's enough. Nobody'd tell me, would they, if I asked them how to break the rule?\"", trust: 3 }],
    },
    hello: ["\"Halt,\" says Cal, and then, \"Sorry. Hi.\"", "Cal looks up at the wall, and down at you. \"Quick. What's your favourite book?\""],
    warm: "\"You came back! What did you see? Start from the beginning.\"", cold: "\"I'm supposed to say move along.\" Cal does seem quite glad to, this time.",
    pastAsk: "Who looks after you?", past: "\"Everybody. I've got eleven bedrooms. Monday to Sunday and then some.\" They count on their fingers. \"It's nice. You never really unpack, though.\"",
    secretAsk: "What happens to the soup that goes missing?", secretTrust: 3,
    chat: [["Do you ever let anyone in?", "\"I can't. It isn't my gate.\" They look at Nan and the little ones. \"I can carry things, though. No one ever said I couldn't carry things.\""]],
    quests: [], topics: [{ keywords: ["pike", "harlan"], says: ["\"He taught me to drive the tractor. He put his hand over his eyes the whole time. He was laughing. He's not frightening. He's just very, very sad, and he's got a gun.\""] }],
  }, [instead("fac_whose_bowl", "cal", "I think this is yours. Pike's looking for it.", "Cal has a look at who's on the wall, and then at what's in your hand.")]),
  cast({
    id: "commons_wick", name: "Wick", templates: ["commons_wick"],
    voice: "Mumbled, blunt, short sentences. Expects to be hit. Precise and almost happy when the subject's bricks.",
    backstory: {
      summary: "Burned the Commons' second kitchen for the Rust Gang, and has come back to say so.",
      past: ["Joined the gang at eleven, for a sandwich.", "Lit the fire. Was told that the building was empty.", "Taught himself bricklaying out of a library book."],
      wants: ["to finish the wall"], fears: ["matches", "someone being nice and then stopping"],
      secrets: [{ text: "\"I go and stand outside her window. Not in a bad way. I'm just checking there's no smoke. I've done it every night since I got here. If she knew it'd scare her to death. I don't know how to stop.\"", trust: 4 }],
    },
    hello: ["\"What.\" Wick doesn't make it a question.", "Wick moves over to make sure you can see both of his hands."],
    warm: "\"Look at that,\" says Wick, meaning the wall. \"It's dead level. Put your eye to it.\"", cold: "Wick keeps on working. \"Go on, then. Say it.\"",
    pastAsk: "Why did you come back?", past: "\"I kept dreaming about it. In the dream I put it out. I thought, well, I could do the other bit. I could do the after.\"",
    secretAsk: "Where do you go at night?", secretTrust: 4,
    chat: [["What was the gang like?", "\"Loud. Funny. There was always a fire going.\" He hears that, and scowls at the trowel. \"Nobody ever asked what I thought about anything. I liked that. You wouldn't believe how they go on, here.\""]],
    quests: [], topics: [{ keywords: ["bricks", "wall", "kitchen"], says: ["\"You butter the end, not the bed. Everyone does the bed. Then it creeps on you.\" It's the most he's said all day."] }],
  }),
  cast({
    id: "commons_edie", name: "Edie Pritchard", templates: ["commons_edie"],
    voice: "Tart, quick, theatrical. Pretends to be deafer than she is. Hates being pitied and spots it at forty paces.",
    backstory: {
      summary: "Walter Pritchard's sister, who's been waiting three years for him and his tins.",
      past: ["Taught ballroom dancing on Lombard Street.", "Lived through the second winter on turnips."],
      wants: ["somebody to play cards with"], fears: ["what she already knows"],
      secrets: [{ text: "\"I set two cups out. I'm not dotty. I know perfectly well. It's only that if I put out the one, that's me having decided.\"", trust: 3 }],
    },
    hello: ["\"If it's about the hymn-singing, no.\"", "Edie points at a chair with her stick. \"There. Where I can see you being shifty.\""],
    warm: "\"You again! Good. I've marked the cards.\"", cold: "\"I'm out,\" says Edie, looking straight at you.",
    pastAsk: "Who's the other cup for?", past: "\"My brother Walter. He's a great fat man with a warehouse and no sense. He said he'd be up before the snow.\" She moves the cup a quarter of an inch. \"He didn't say which snow.\"",
    secretAsk: "How long has he been gone?", secretTrust: 3,
    chat: [["Are you managing up here?", "\"I'm eighty, there's no buses, and the government's a tent. I'm having the time of my life. Can you foxtrot?\""]],
    quests: [], topics: [{ keywords: ["commons", "anarchists", "biscuit"], says: ["\"They robbed my brother. He'd have given it to them if they'd asked. That's what I'd like to tell them. He'd have made them listen to a story first, mind.\""] }],
  }, [
    { text: "Six tins. They're from the people who took them. They're sorry.", answer: "Edie looks at the tins, and sniffs.", to: "hello", when: { quest_ready: "fac_pritchards_winter" }, do: [{ turn_in: "fac_pritchards_winter", ending: "sorry" }, { trust: 2 }, { mood: 15 }] },
    instead("fac_pritchards_winter", "brother", "Six tins. Your brother sent them.", "She has her hand at her throat before you've finished."),
  ]),
  cast({
    id: "council_driver", name: "Ines Bautista", templates: ["council_driver"],
    voice: "Quiet, exact, a bit dreamy. Talks about loads and weights when she means people.",
    backstory: {
      summary: "Drives the number two crane at the shipyard.",
      past: ["Learned from her mother, in the same cab.", "Hasn't dropped anything in nineteen years. Counts."],
      wants: ["the hooks checked", "one whole night's sleep"], fears: ["the thirteenth hour"],
      secrets: [{ text: "\"I fell asleep, last month. In the cab, with a load up. I don't know how long it was. When I opened my eyes there was a man underneath, waving at me. He was waving hello. I waved back.\"", trust: 4 }],
      ties: [{ who: "Dolores Quill", how: "Quill taught her to weld, and to read a room. She's better at the welding" }],
    },
    hello: ["\"Mind,\" says Ines, and moves your elbow an inch. \"There. Sorry. You were going to.\"", "Ines looks at you, then at what's above you, then at you again. \"All right. You can stop there.\""],
    warm: "\"I saw you from up top. You've a nice hat for spotting.\"", cold: "\"You're in the swing,\" says Ines. She doesn't move you out of it.",
    pastAsk: "How did you learn to drive that?", past: "\"In my mother's lap. She'd let me have the small lever. It wasn't joined to anything. I was fourteen before I found out.\"",
    secretAsk: "Are you getting any sleep?", secretTrust: 4,
    chat: [["What's it like up there?", "\"You can't hear anyone. You see them all talking, and pointing, and then somebody falls over, and there's no sound with it. You get very fond of people, without the sound.\""]],
    quests: [["fac_item_nine", lines("Is something wrong with the crane?", "\"You didn't hear it either? No. That's what's wrong with it.\"", "\"It'll be stiff. Knock it out from the inside. If it comes easy, run.\"", "Ines moves her mug out of the way, and holds out both hands.", "It was cracked nearly through.")]],
    topics: [{ keywords: ["hook", "crane", "pin"], says: ["\"She was built in 1941. She's lifted more than any of us will ever know. She's entitled to be tired. I just want somebody to put it in writing.\""] }],
  }),
  cast({
    id: "can_lowell", name: "Private Lowell", templates: ["can_lowell"],
    voice: "Earnest, polite, apologises to furniture. Army manners on somebody who'd be happier in a bakery.",
    backstory: {
      summary: "A Continuity deserter, in bed nine of the Canadian hospital tent.",
      past: ["Grew up in Hangar One.", "Was sent to fetch a man for the levy. The man's mother had made him a sandwich."],
      wants: ["their mother to know"], fears: ["their sergeant, being kind about it"],
      secrets: [{ text: "\"I let the man go. The one with the sandwich. I told the sergeant there'd been nobody home. He looked at the plate, and there were two cups, and he said, 'Right you are, Lowell.' So he knew. So maybe it's not just me.\"", trust: 3 }],
      ties: [{ who: "the registrar", how: "their mother" }],
    },
    hello: ["Lowell tries to stand to attention, and remembers about the foot. \"Hello, sir. Ma'am. Sorry.\"", "\"You can sit on the bed, if you want. I'll do the corners again after.\""],
    warm: "\"I saved you my jelly,\" says Lowell.", cold: "Lowell pulls the blanket up. \"Are you from the base?\"",
    pastAsk: "Why did you leave?", past: "\"It was my first time on the trucks. You read the name, and they come out. They just come out! I kept thinking, why are you coming out? I wouldn't. And then I thought, oh. It's because I've got a gun.\"",
    secretAsk: "What happened to the man you went for?", secretTrust: 3,
    chat: [["What was it like in the hangar?", "\"Warm. We had a street. Ours was Pennsylvania Avenue, and we had the end cot, so you got a wall.\" They pull a thread. \"I'd go back, if it was only that. I miss the wall.\""]],
    quests: [], topics: [{ keywords: ["mother", "mom", "registrar"], says: ["\"She writes everybody down. She says that if you're written down, then you were here.\""] }],
  }, [
    ...questBranch("fac_letter_home", lines("Is there anybody I could take word to?", "\"There's my mom,\" says Lowell, straight away.", "\"You've still got it? Good. I mean, there's no rush.\"", "Lowell sees what you're holding, and their face drops, and they try to stop it.", "I don't think I should take this. It could get her arrested.")).options,
    { text: "I haven't got the letter any more.", answer: "\"That's all right! I've got spares.\" They really have.", to: "hello", when: { quest_incomplete: "fac_letter_home" }, do: [{ give: "lowell_letter" }] },
  ], {
    ...questBranch("fac_letter_home", lines("", "\"There's my mom,\" says Lowell, straight away.", "\"You've still got it? Good. I mean, there's no rush.\"", "", "")).nodes,
    fac_letter_home_offer: {
      says: ["\"There's my mom.\" It comes out before you've quite finished asking."],
      options: [
        { text: "I'll take it.", do: [{ offer_quest: "fac_letter_home" }, { give: "lowell_letter" }, { mood: 10 }] },
        { text: "Not right now.", to: "hello" },
      ],
    },
  }),
];

export const NEIGHBOUR_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries(CAST.map((c) => [c.id, c]));

/** New business with people who were here already. */
export function newBusiness(characters: Record<string, CharacterDef>): void {
  const hello = (id: string) => characters[id]!.nodes.hello!.options;
  const pritchard = questBranch("fac_pritchards_winter", lines("You've got something on your mind.", "\"It's an old thing,\" says Biscuit. \"I keep thinking it'll go off.\"", "\"Six tins, and St. Johns. She'll be the one with the stick.\"", "Biscuit's spoon stops.", "I've got the six tins. You could use them here."));
  hello("commons_cook").unshift(
    ...pritchard.options,
  );
  Object.assign(characters.commons_cook!.nodes, pritchard.nodes);
  hello("redoubt_marshal").unshift(instead("fac_whose_bowl", "tate", "Pike's hunting for whoever owns this. I thought you should see it first.", "The marshal reaches out for the bowl, and turns it to look at the bear."));
  hello("council_chair").unshift(instead("fac_item_nine", "floor", "This came out of the number two crane. I'd like to put it to the meeting.", "Quill doesn't touch it. \"Item nine,\" they say."));
  hello("cont_clerk").unshift(instead("fac_letter_home", "mother", "I was asked to give you this. It hasn't got a stamp.", "The registrar looks at the word on the front."));
  hello("cont_administrator").unshift(instead("fac_letter_home", "office", "One of your deserters is writing to somebody on your staff.", "You put the letter down next to the blotter."));
}

/** Who lives where. Added after a room's own people, whose saved places in the list must not move. */
export const NEIGHBOUR_HOMES: Record<string, Spawner[]> = Object.fromEntries((
  [["redoubt_green", "redoubt_pike"], ["redoubt_gate", "redoubt_cal"], ["pdx_commons_yard", "commons_wick"], ["pdx_st_johns_town", "commons_edie"], ["pdx_shipyard_mess", "council_driver"], ["pdx_kelley_hospital", "can_lowell"]] as const
).map(([room, template]) => [room, [{ template, max: 1, respawnMinutes: 30 }]]));

export const NEIGHBOUR_SCENERY: Record<string, Scenery[]> = {
  redoubt_gate: [{
    name: "the heap of tins", keywords: ["heap of tins", "tins", "heap"],
    desc: "Rinsed out and stacked by size, by somebody who used to keep a nice kitchen. Something at the back of the heap isn't a tin.",
    actions: [{
      verbs: ["search", "move", "sort"], label: "See what's behind the tins", once: "player", every: 72, xp: 8, give: { template: "redoubt_bowl" },
      text: "You take the heap down and put it back. Behind it, wrapped in a clean cloth, there's a wooden bowl, still a bit warm.",
      room: "{name} goes through the heap of tins, quietly.",
      repeatText: "Only tins. They've been put back in order of size, so you do the same.",
    }],
  }],
  pdx_swan_island: [{
    name: "the number two crane", keywords: ["number two crane", "number two", "crane", "red crane", "big crane", "hook", "ladder"],
    desc: "The big red one, with the steel plate still turning on the end of its cable. It turns without any noise. There's a ladder up the leg, and a long way up, the hook.",
    actions: [{
      verbs: ["climb", "knock", "pull", "take"], label: "Climb up and knock out the hook's pin", energy: 10, once: "player", every: 72, xp: 15, give: { template: "council_hook_pin" },
      check: { stat: "agi", skill: "athletics", dc: 9, fail: "Halfway along the arm the wind gets hold of you. You hug the steel until it's finished, and climb down with your knees shaking.", damage: 1, retryMinutes: 10 },
      text: "You go out along the arm on your stomach. One knock, and the pin slides out as if it'd been waiting for somebody to ask. The plate comes down on the empty dock with a noise that they hear in Vancouver.",
      room: "{name} goes up the big crane, and a minute later four tons of steel comes down.",
      repeatText: "There's a new pin in it, and a chalk mark, and somebody's initials.",
    }],
  }],
};

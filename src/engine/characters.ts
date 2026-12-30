/**
 * Authored characters: back-stories and dialogue. Format and rules are in dialog.ts;
 * check with `npm run dialog -- check`, read a tree with `npm run dialog -- show <id>`,
 * and try one out with `npm run dialog -- play <id>`.
 *
 * Writing tips:
 * - Keep each "says" to one or two sentences; give two or three variants so repeat visits vary.
 * - Gate quest options with quest_available / quest_active / quest_ready, so the menu always fits.
 * - Any option that takes an item must check has_item for it (the validator insists).
 * - Secrets unlock with trust; trust comes from helping (quests, gifts, kind answers).
 */
import type { CharacterDef } from "./dialog";

export const CHARACTERS: Record<string, CharacterDef> = {
  mara: {
    id: "mara",
    name: "Mara",
    appliesTo: { templates: ["mara"] },
    voice: "Short, practical sentences. Dry humor about the actual job, not a string of plumbing metaphors. More forthcoming with people she knows. She/her.",
    topics: [
      { keywords: ["downtime", "break", "rest"], says: ["\"I had most of yesterday afternoon. Sat down with a cup of coffee and fell asleep before I drank it.\""] },
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Twenty years at the municipal plant. This pump was supposed to be a temporary job. I've been saying that since the first winter.\""] },
      { keywords: ["jonah", "brother"], when: { flag: "heard_of_jonah" }, says: ["\"He went with the river convoy. They never found him. That's not the same as dead.\""] },
      { keywords: ["jonah", "brother"], says: ["Her hands stop moving. \"Who told you about Jonah?\""] },
      { keywords: ["tom"], says: ["\"Tom? Stubborn as a rusted valve. I'd trust him with my life. Don't tell him.\""] },
      { keywords: ["needs", "plans"], says: ["\"Clean water for everybody in this camp. A real filter. And one quiet week.\""] },
      { keywords: ["water", "pump", "repairs"], when: { world_flag: "camp_pump_oiled" }, says: ["\"Someone finally greased those bearings. Hear the difference? The rain barrels here are for drinking; the cellar pump still needs a proper filter.\""] },
      { keywords: ["water", "pump", "repairs"], says: ["\"Drink from the rain barrels here. Down in the cellar, the pump bearings need oil. An oil can or a bit of cooking fat would do; 'oil pump' when you're down there.\""] },
      { keywords: ["work", "rats", "filter"], says: ["\"Rats first, then clean water. Talk to me and we'll work out what needs doing next. Bring a friend for the filter; it takes two pairs of hands.\""] },
      { keywords: ["shelter", "beds", "rest"], says: ["\"Back south to Camp Square, then down into the bunker. Dry beds. Eat and drink before you head out again.\""] },
    ],
    backstory: {
      summary: "Mara keeps Camp Square's water running. Before the Collapse she maintained the town's treatment plant.",
      past: [
        "Worked twenty years at the municipal water plant.",
        "Kept the pump going through the first winter with parts from a fire engine.",
        "Lost her brother Jonah when the Rust Gang raided the river convoy.",
      ],
      family: "My brother Jonah was lost when the Rust Gang raided the river convoy. I still want to know what happened to him.",
      occupation: "I keep the camp's water system working. I worked at the municipal treatment plant before all this.",
      wants: ["clean water for everyone in camp", "a proper filter system", "to know what happened to Jonah"],
      fears: ["cholera", "the pump failing in winter"],
      secrets: [{ text: "\"Jonah's not dead. I'd know. Tom thinks I'm a fool for saying it. Someone at the rest stop said they saw a man with his limp.\"", trust: 3 }],
      ties: [{ who: "Old Tom", how: "trusts him with her life, argues with him daily", id: "old_tom" }, { who: "the Rust Gang", how: "hates them" }],
    },
    start: "hello",
    nodes: {
      quiet_moment: {
        says: ["\"I had most of yesterday afternoon. Sat down with a cup of coffee and fell asleep before I drank it.\""],
        options: [{ text: "I should let you get back to it.", to: "hello" }],
      },
      hello: {
        says: ["\"Give me a second to shut this off. Right. What do you need?\"", "\"Water's running. Watch that hose by your foot.\"", "\"Hello. If you've come about the pump, I can show you what needs doing.\""],
        moods: [{ atLeast: 40, says: ["\"Ha, look who it is. Pump's singing today. What can I do for you?\""] }, { below: -30, says: ["\"Not now. Unless you're carrying a filter cartridge.\""] }],
        options: [
          { text: "Do you ever get a day off?", to: "quiet_moment" },
          { text: "Anything I can help with?", to: "work", when: { quest_available: "rats_in_the_pumphouse" } },
          { text: "The rats are gone.", to: "rats_done", when: { quest_ready: "rats_in_the_pumphouse" } },
          { text: "About the rats...", to: "rats_status", when: { quest_incomplete: "rats_in_the_pumphouse" } },
          { text: "What about that filter?", to: "filter", when: { quest_available: "clean_water" } },
          { text: "I've got the filter cartridge.", to: "filter_done", when: { quest_ready: "clean_water" } },
          { text: "How long have you kept the pump going?", to: "past", do: [{ trust: 1 }] },
          { text: "Who's Jonah?", to: "jonah", when: { flag: "heard_of_jonah" } },
        ],
      },
      work: {
        says: ["\"Rats. In the pump house cellar. They chew the hoses faster than I can patch them.\""],
        options: [
          { text: "I'll deal with them.", do: [{ offer_quest: "rats_in_the_pumphouse" }] },
          { text: "Maybe later.", to: "hello" },
        ],
      },
      rats_status: {
        says: ["\"Still hearing squeaking down there. Three swarms, at least. Take a friend, they bite.\""],
        options: [{ text: "On it.", to: "hello" }],
      },
      rats_done: {
        says: ["She cocks her head, listening. No squeaking."],
        options: [{ text: "Three swarms, cleared.", to: "hello", do: [{ turn_in: "rats_in_the_pumphouse" }, { trust: 1 }, { mood: 15 }] }],
      },
      filter: {
        says: ["\"The pump runs, but the filter's shot. Pack a new cartridge: water bottle, rag, scrap. Takes two pairs of hands.\""],
        options: [
          { text: "I'll find someone and make one.", do: [{ offer_quest: "clean_water" }] },
          { text: "Not right now.", to: "hello" },
        ],
      },
      filter_done: {
        says: ["She turns the cartridge over in her hands like it's gold."],
        options: [{ text: "Here you go.", do: [{ turn_in: "clean_water" }, { trust: 2 }, { mood: 20 }] }],
      },
      past: {
        says: ["\"Since the first winter. Kept it alive with parts off a fire engine. My brother Jonah found the engine.\""],
        options: [
          { text: "Your brother?", to: "jonah", do: [{ flag: "heard_of_jonah" }] },
          { text: "Impressive.", to: "hello" },
        ],
      },
      jonah: {
        says: ["\"Went with the river convoy. Rust Gang hit it at the bridge. They never found him.\""],
        moods: [{ below: -20, says: ["\"I don't want to talk about Jonah.\""] }],
        options: [
          { text: "I'm sorry.", to: "hello", do: [{ trust: 1 }, { mood: 5 }] },
          { text: "Do you think he's alive?", when: { trust_at_least: 3 }, do: [{ reveal: 0 }, { flag: "jonah_secret" }] },
          { text: "Back to business.", to: "hello" },
        ],
      },
    },
  },

  old_tom: {
    id: "old_tom",
    name: "Old Tom",
    appliesTo: { templates: ["old_tom"] },
    voice: "Brief, observant, direct. An older deputy who checks practical details before small talk. Familiarity shows in remembering people, not pet names or repeated spitting. He/him.",
    topics: [
      { keywords: ["downtime", "break", "rest"], says: ["\"We have a rota. I used to stay when my turn was done. Mara put a stop to that. Quite loudly.\""] },
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Thirty years a deputy. Walked people out when the county seat burned. The hip hasn't been right since, so I take the gate shift. I can do most of it sitting down.\""] },
      { keywords: ["mara"], says: ["\"Mara keeps the water running, so she keeps us running. Argues like a lawyer.\" He almost smiles."] },
      { keywords: ["daughter", "stilt village"], says: ["He looks south a while before he answers. \"My girl lives out there, on the stilts. They've gone quiet.\""] },
      { keywords: ["needs", "plans"], says: ["\"The Rust Gang gone. Word from the other settlements. And a camp that outlasts me.\""] },
      { keywords: ["bell", "chapel"], when: { world_flag: "chapel_bell_repaired" }, says: ["\"Heard someone got the chapel bell working. A sound that carries is worth something. Ring it from the tower when you need the chapel's attention.\""] },
      { keywords: ["bell", "chapel"], says: ["\"Chapel's west. List of the missing by the door. Bell upstairs has no clapper; a length of pipe might make it speak again.\""] },
      { keywords: ["raiders", "rust gang", "danger"], says: ["\"East down Main Street, then the overpass. That's their patch. Take company. You can subdue one instead of killing them, but don't count on a friendly welcome.\""] },
      { keywords: ["supplies", "food", "medicine"], says: ["\"Pharmacy north off Main Street: check under the counter. Feed store south: grain in the sacks. Search the cars, too. People miss things when they're scared.\""] },
    ],
    backstory: {
      summary: "Old Tom guards Camp Square's gate. He was a county sheriff's deputy for thirty years.",
      past: ["Thirty years a deputy.", "Led the walk out of the county seat when it burned.", "Took a raider's bullet in the hip; still limps."],
      wants: ["the camp to survive him", "the Rust Gang gone", "news from the other settlements"],
      fears: ["getting too slow to hold the gate", "the stilt village going quiet for good"],
      secrets: [{ text: "\"I knew Rusty, the gang's boss, before. Arrested him twice. Let him go the second time. That's on me.\"", trust: 4 }],
      family: "My daughter lives at the stilt village. And Mara is family to me, near enough.",
      occupation: "I guard the gate at Camp Square. Before that, I spent thirty years as a sheriff's deputy.",
      ties: [{ who: "Mara", how: "family, near enough", id: "mara" }, { who: "the stilt village", how: "his daughter lives there", id: "hl_ruth", kin: "daughter" }],
    },
    start: "hello",
    nodes: {
      quiet_moment: {
        says: ["\"We have a rota. I used to stay when my turn was done. Mara put a stop to that. Quite loudly.\""],
        options: [{ text: "I should let you get back to it.", to: "hello" }],
      },
      hello: {
        says: ["\"You coming in or heading out?\"", "Tom shifts his chair clear of the gate. \"Go on. I'm listening.\"", "\"Hello. Seen anything on the road I should know about?\""],
        moods: [{ atLeast: 40, says: ["\"Kid.\" A rare nod. \"What do you need?\""] }],
        options: [
          { text: "Who takes over when you need a rest?", to: "quiet_moment" },
          { text: "Heard you've got a problem with raiders.", to: "gang", when: { quest_available: "the_rust_gang" } },
          { text: "About the Rust Gang...", to: "gang_status", when: { quest_incomplete: "the_rust_gang" } },
          { text: "I've dealt with the Rust Gang raiders.", to: "gang_done", when: { quest_ready: "the_rust_gang" } },
          { text: "Any news from the other settlements?", to: "marsh", when: { quest_available: "word_from_the_marsh" } },
          { text: "The stilt village is still standing.", to: "marsh_done", when: { quest_ready: "word_from_the_marsh" } },
          { text: "How'd you end up on the gate?", to: "past", do: [{ trust: 1 }] },
          { text: "Who runs the Rust Gang?", to: "rusty", when: { quest_done: "the_rust_gang" } },
        ],
      },
      gang: {
        says: ["\"Rust Gang's picking off scavengers by the overpass. Thin them out. Don't go alone.\""],
        options: [{ text: "I'll handle it.", do: [{ offer_quest: "the_rust_gang" }] }, { text: "Not my fight.", to: "hello", do: [{ trust: -1 }] }],
      },
      gang_status: {
        says: ["\"They're still out there,\" Tom grunts. \"Overpass. Rail yard, too, I hear.\""],
        options: [{ text: "I'm working on it.", to: "hello" }],
      },
      gang_done: {
        says: ["Tom looks you over. \"Three of them? That'll give the road some breathing room.\""],
        options: [{ text: "Three fewer raiders at the overpass.", do: [{ turn_in: "the_rust_gang" }, { trust: 2 }, { mood: 15 }] }],
      },
      marsh: {
        says: ["\"Stilt village has gone quiet. A month, no word. Ferry from Umatilla, or the levee path under the bridge.\""],
        options: [{ text: "I'll go and look.", do: [{ offer_quest: "word_from_the_marsh" }] }, { text: "Maybe later.", to: "hello" }],
      },
      marsh_done: {
        says: ["Something in his face unclenches."],
        options: [{ text: "They're fine. Smoke in every chimney.", do: [{ turn_in: "word_from_the_marsh" }, { trust: 2 }, { mood: 25 }] }],
      },
      past: {
        says: ["\"Thirty years a deputy. I know most of the people coming through here. That helps.\""],
        options: [{ text: "Thanks for keeping us safe.", to: "hello", do: [{ mood: 10 }, { trust: 1 }] }, { text: "Right.", to: "hello" }],
      },
      rusty: {
        says: ["\"Man calls himself Rusty. Big, loud, smarter than he looks.\""],
        options: [
          { text: "You know him, don't you?", when: { trust_at_least: 4 }, do: [{ reveal: 0 }] },
          { text: "We'll get him.", to: "hello" },
        ],
      },
    },
  },

  ferryman: {
    id: "ferryman",
    name: "the ferryman",
    appliesTo: { scenery: "ferryman" },
    voice: "Carries his voice across the landing, then lowers it for a conversation. Sociable, knows his regular passengers. Serious about river conditions; no constant fish jokes. He/him.",
    topics: [
      { keywords: ["regulars", "passengers"], says: ["\"Enough that I notice when someone misses a trip. One fellow was late three mornings running. Turned out he'd found a bicycle. Could have told me.\""] },
      { keywords: ["yourself", "history", "past", "story"], says: ["\"I used to take people fishing. Half the job was untangling lines. I still do that, only now everyone wants to be somewhere else by noon.\""] },
      { keywords: ["needs", "plans"], says: ["\"New nets! A crew I can trust! And somebody to have a word with those dogs on the bridge.\""] },
      { keywords: ["routes", "marsh", "marshes", "ferry", "fare"], when: { flag: "ferry_pass" }, says: ["\"For you? Free passage south to the marshes. You fixed my nets; I remember.\""] },
      { keywords: ["routes", "marsh", "marshes", "ferry", "fare"], says: ["\"South by ferry, fare worth two scrap. Or north to the bridge, down to the levee, then south on foot. Long walk, no fare.\""] },
      { keywords: ["nets", "rope", "work"], says: ["\"Two coils of rope for the rigging, and I'll give you a ferry pass. Talk to me about the job before you go hunting for rope.\""] },
      { keywords: ["fish", "market", "food"], says: ["\"Market's east along the barges. You can fish here too; a fishing line helps. Cook your catch over a fire before you eat it.\""] },
    ],
    backstory: {
      summary: "Runs the ferry between River Landing and the marsh villages, and sells the day's catch.",
      past: ["Was a fishing guide on the river before.", "Pulled thirty people out of the water the night the bridge convoy was hit."],
      wants: ["a new set of nets", "the bridge dogs gone", "a crew he can trust"],
      fears: ["the river in flood", "raiders on the water"],
      secrets: [{ text: "\"That night at the bridge, one of the convoy men swam downstream. Limped out of the water. I took him to the marsh. Never told anyone his name: Jonah.\"", trust: 3 }],
    },
    start: "hello",
    nodes: {
      quiet_moment: {
        says: ["\"Enough that I notice when someone misses a trip. One fellow was late three mornings running. Turned out he'd found a bicycle. Could have told me.\""],
        options: [{ text: "I should let you get back to it.", to: "hello" }],
      },
      hello: {
        says: ["\"Ferry south!\" He turns toward you. \"Sorry. Didn't see you there. Crossing, or after fish?\"", "\"Two scrap for the crossing. There's room if you're ready.\"", "\"Mind the gap by the landing. What can I do for you?\""],
        options: [
          { text: "Do you get many regular passengers?", to: "quiet_moment" },
          { text: "You look busy. Need a hand?", to: "nets", when: { quest_available: "ferry_nets" } },
          { text: "I brought rope for the nets.", to: "nets_done", when: { quest_ready: "ferry_nets" } },
          { text: "Any trouble around here?", to: "dogs", when: { quest_available: "bridge_dogs" } },
          { text: "The bridge dogs won't bother anyone now.", to: "dogs_done", when: { quest_ready: "bridge_dogs" } },
          { text: "Ever lose anyone on the river?", to: "convoy", when: { flag: "heard_of_jonah" } },
          { text: "How do I get to the marshes?", to: "routes" },
        ],
      },
      nets: {
        says: ["He holds up a torn net. \"Rats chewed my rigging. Two coils of rope and you ride free, any time.\""],
        options: [{ text: "Deal.", do: [{ offer_quest: "ferry_nets" }] }, { text: "Not today.", to: "hello" }],
      },
      nets_done: {
        says: ["\"Good. Set it on the dry boards, would you?\""],
        options: [{ text: "All yours.", do: [{ turn_in: "ferry_nets" }, { trust: 2 }] }],
      },
      dogs: {
        says: ["\"The pack on the bridge took a kid's dog last week. Nearly the kid. Thin them out?\""],
        options: [{ text: "I'll go.", do: [{ offer_quest: "bridge_dogs" }] }, { text: "Not me.", to: "hello" }],
      },
      dogs_done: {
        says: ["\"Heard the howling stop. Here.\""],
        options: [{ text: "Glad to help.", do: [{ turn_in: "bridge_dogs" }, { trust: 1 }] }],
      },
      routes: {
        says: ["\"Ferry south, two scrap. Or climb down under the bridge and take the levee path: two hours of reeds and mosquitoes.\""],
        options: [{ text: "Thanks.", to: "hello" }],
      },
      convoy: {
        says: ["He stops shouting for once. \"The bridge convoy. I pulled thirty out of the water that night.\""],
        options: [
          { text: "Was there a man named Jonah?", when: { trust_at_least: 3 }, do: [{ reveal: 0 }, { flag: "jonah_found" }] },
          { text: "That must have been hard.", to: "hello", do: [{ trust: 1 }] },
        ],
      },
    },
  },

  cook: {
    id: "cook",
    name: "the cook",
    appliesTo: { scenery: "cook" },
    voice: "Talks while working, breaks off to check food, then returns to the question. Generous but busy. Specific observations, occasional irritation; not constant shouting or grill jokes.",
    topics: [
      { keywords: ["favorite food", "breakfast"], says: ["\"Eggs, fried tomatoes, proper toast. Nothing clever. Hang on, that pan needs moving. Where was I? Toast. I'd like a toaster that worked.\""] },
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Same job, same grill. I closed for two days when the deliveries stopped. People kept knocking, so I started using whatever they brought in.\""] },
      { keywords: ["needs", "plans"], says: ["\"Meat that isn't rat. That trailer open. A radio, so I've got someone to shout at besides this grill, the miserable, ungrateful... sorry. Hungry?\""] },
      { keywords: ["cooking", "cook", "grill", "fire"], says: ["\"Bring raw meat or fish and 'cook all' here. The grill's always hot. Out on the road, two armfuls of wood make a campfire.\""] },
      { keywords: ["trailer", "truck", "supplies"], says: ["\"Truck east of here. Pry the hasp or pick the lock if it's shut; if it's already open, just go 'in' and check the pallet cartons. Talk to me about the job, even if you've already been inside.\""] },
      { keywords: ["routes", "riverside", "old town", "umatilla", "echo"], says: ["\"Umatilla north, Echo south. Both long walks. Eat and drink before you leave, and don't walk past a place to rest.\""] },
    ],
    backstory: {
      summary: "Runs the grill at the Stanfield truck stop and hears every rumour on the interstate.",
      past: ["Was a short-order cook at this very truck stop.", "Never left. The world came to the grill instead."],
      wants: ["meat that isn't rat", "the trailer east cracked open", "a radio"],
      fears: ["running out of fuel for the grill"],
      secrets: [{ text: "\"A limping man came through in spring, asking about the river convoy. Headed for the marshes.\"", trust: 2 }],
    },
    start: "hello",
    nodes: {
      quiet_moment: {
        says: ["\"Eggs, fried tomatoes, proper toast. Nothing clever. Hang on, that pan needs moving. Where was I? Toast. I'd like a toaster that worked.\""],
        options: [{ text: "I should let you get back to it.", to: "hello" }],
      },
      hello: {
        says: ["\"Pull up a chair. I'll be with you when I've turned these.\"", "\"Hungry? Or is this about the supplies? Either way, come out of the doorway.\"", "\"Hello. Watch the plate, it's hot. What do you need?\""],
        options: [
          { text: "What would you cook if you could choose anything?", to: "quiet_moment" },
          { text: "Need anything?", to: "meat", when: { quest_available: "grill_supplies" } },
          { text: "I brought meat.", to: "meat_done", when: { quest_ready: "grill_supplies" } },
          { text: "What's with the truck east of here?", to: "trailer", when: { quest_available: "the_sealed_trailer" } },
          { text: "I got into the trailer.", to: "trailer_done", when: { quest_ready: "the_sealed_trailer" } },
          { text: "Heard any rumours?", to: "rumours" },
        ],
      },
      meat: {
        says: ["\"I'm down to boiling boots. Three cuts of raw meat and I'll pay.\""],
        options: [{ text: "I'll bring some.", do: [{ offer_quest: "grill_supplies" }] }, { text: "Later.", to: "hello" }],
      },
      meat_done: {
        says: ["\"Oh, that's beautiful.\""],
        options: [{ text: "Fire it up.", do: [{ turn_in: "grill_supplies" }, { trust: 1 }] }],
      },
      trailer: {
        says: ["\"Raiders tried to tow that trailer. If it's still locked, a crowbar or lockpick will get you in. If someone beat you to it, just go inside and read the cartons. I want to know what it carried, even if it's been picked clean.\""],
        options: [{ text: "I'll take a look.", do: [{ offer_quest: "the_sealed_trailer" }] }, { text: "Not now.", to: "hello" }],
      },
      trailer_done: {
        says: ["\"What did you find in there?\""],
        options: [{ text: "Water and tins. That's what the cartons were marked.", do: [{ turn_in: "the_sealed_trailer" }, { trust: 1 }] }],
      },
      rumours: {
        says: ["\"Rust Gang's got a boss now, calls himself Rusty. Marsh folk trade eels for bullets. And the motel ice machine works. Nobody knows why.\""],
        options: [
          { text: "Anyone come through asking about the river convoy?", when: { flag: "heard_of_jonah", trust_at_least: 2 }, do: [{ reveal: 0 }] },
          { text: "Thanks.", to: "hello", do: [{ trust: 1 }] },
        ],
      },
    },
  },
};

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
    voice: "Practical, dry, short sentences. Engineer's humour. Calls everyone 'friend' when she's tired.",
    topics: [
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Twenty years at the municipal water plant. Then one winter keeping this pump alive with parts off a fire engine. That's the whole story. The rest is plumbing.\""] },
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
      wants: ["clean water for everyone in camp", "a proper filter system", "to know what happened to Jonah"],
      fears: ["cholera", "the pump failing in winter"],
      secrets: [{ text: "\"Jonah's not dead. I'd know. Tom thinks I'm a fool for saying it. Someone at the rest stop said they saw a man with his limp.\"", trust: 3 }],
      ties: [{ who: "Old Tom", how: "trusts him with her life, argues with him daily" }, { who: "the Rust Gang", how: "hates them" }],
    },
    start: "hello",
    nodes: {
      hello: {
        says: ["\"Water's running. Mostly. What do you need?\"", "\"If you're here to complain about the taste, get in line.\""],
        moods: [{ atLeast: 40, says: ["\"Ha, look who it is. Pump's singing today. What can I do for you?\""] }, { below: -30, says: ["\"Not now. Unless you're carrying a filter cartridge.\""] }],
        options: [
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
    voice: "Gruff ex-cop. Few words, lots of spitting. Kind underneath and hates that anyone might notice.",
    topics: [
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Deputy. Thirty years. Walked folks out of the county seat while it burned. Took a bullet in the hip for the trouble.\" He spits. \"Now I'm a gate.\""] },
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
      ties: [{ who: "Mara", how: "family, near enough" }, { who: "the stilt village", how: "his daughter lives there" }],
    },
    start: "hello",
    nodes: {
      hello: {
        says: ["Tom spits. \"Gate's shut at dark. What is it?\"", "\"Make it quick.\""],
        moods: [{ atLeast: 40, says: ["\"Kid.\" A rare nod. \"What do you need?\""] }],
        options: [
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
        says: ["\"Stilt village has gone quiet. A month, no word. Ferry from Riverside, or the levee path under the bridge.\""],
        options: [{ text: "I'll go and look.", do: [{ offer_quest: "word_from_the_marsh" }] }, { text: "Maybe later.", to: "hello" }],
      },
      marsh_done: {
        says: ["Something in his face unclenches."],
        options: [{ text: "They're fine. Smoke in every chimney.", do: [{ turn_in: "word_from_the_marsh" }, { trust: 2 }, { mood: 25 }] }],
      },
      past: {
        says: ["\"Thirty years a deputy. Then there was nothing to deputy. So I stand here instead.\""],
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
    voice: "Loud, cheerful, a market crier. Talks about fish as if they were people.",
    topics: [
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Fishing guide! Best on the river! Took dentists out after sturgeon. The sturgeon had better manners. Now I carry people, and the fish come along for company.\""] },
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
      hello: {
        says: ["\"Pike! Carp! Something with too many fins! What'll it be, friend?\"", "\"Ferry runs south, two scrap a head. Or are you buying fish?\""],
        options: [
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
        says: ["\"Now THAT is rope.\""],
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
    voice: "Talks nonstop, mid-task, about three things at once. Generous. Swears at the grill.",
    topics: [
      { keywords: ["yourself", "history", "past", "story"], says: ["\"Short-order cook, right here, same grill. Everybody ran and I had onions on. You don't leave onions. Hand me that. No, the other one.\""] },
      { keywords: ["needs", "plans"], says: ["\"Meat that isn't rat. That trailer open. A radio, so I've got someone to shout at besides this grill, the miserable, ungrateful... sorry. Hungry?\""] },
      { keywords: ["cooking", "cook", "grill", "fire"], says: ["\"Bring raw meat or fish and 'cook all' here. The grill's always hot. Out on the road, two armfuls of wood make a campfire.\""] },
      { keywords: ["trailer", "truck", "supplies"], says: ["\"Truck east of here. Pry the hasp or pick the lock if it's shut; if it's already open, just go 'in' and check the pallet cartons. Talk to me about the job, even if you've already been inside.\""] },
      { keywords: ["routes", "riverside", "old town"], says: ["\"Riverside north, Old Town south. Both long walks. Eat and drink before you leave, and don't walk past a place to rest.\""] },
    ],
    backstory: {
      summary: "Runs the grill at the Mile 40 rest stop and hears every rumour on the interstate.",
      past: ["Was a short-order cook at this very truck stop.", "Never left. The world came to the grill instead."],
      wants: ["meat that isn't rat", "the trailer east cracked open", "a radio"],
      fears: ["running out of fuel for the grill"],
      secrets: [{ text: "\"A limping man came through in spring, asking about the river convoy. Headed for the marshes.\"", trust: 2 }],
    },
    start: "hello",
    nodes: {
      hello: {
        says: ["\"Sit, sit. Grill's hot. You hungry or you working?\"", "\"Two hours north, Riverside. Two hours south, Old Town. Eat first.\""],
        options: [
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
        says: ["\"Well? WELL?\""],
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

// Portland's people, in their own words: back-stories, voices and dialogue trees for every quest
// giver and trader, in the format of src/engine/dialog.ts. Registered into CHARACTERS at world
// load. Check with `npm run dialog -- check`; try one with `npm run dialog -- play pdx_steward`.
//
// Each character gets: a hello with mood variants, small talk that builds trust, a secret behind
// trust, topics for 'ask <them> about <x>', and a branch per quest built by questBranch().

import type { CharacterDef, DialogNode, DialogOption } from "../../engine/dialog";

export interface QuestLines {
  /** What the player says to ask for work. */
  ask: string;
  /** The pitch (the quest's offer text is shown too, when accepted). */
  pitch: string;
  /** Said when the player comes back without everything. */
  status: string;
  /** Said when the player comes back with everything. */
  ready: string;
  /** The player's line handing it in. */
  handIn: string;
}

/** Offer / status / turn-in nodes for one quest, and the options that lead to them from hello. */
export function questBranch(id: string, l: QuestLines): { options: DialogOption[]; nodes: Record<string, DialogNode> } {
  return {
    options: [
      { text: l.ask, to: `${id}_offer`, when: { quest_available: id } },
      { text: l.handIn, answer: l.ready, to: "hello", when: { quest_ready: id }, do: [{ turn_in: id }, { trust: 2 }, { mood: 15 }] },
      { text: "About that job...", to: `${id}_status`, when: { quest_incomplete: id } },
    ],
    nodes: {
      [`${id}_offer`]: {
        says: [l.pitch],
        options: [
          { text: "I'll do it.", do: [{ offer_quest: id }, { mood: 5 }] },
          { text: "Not right now.", to: "hello" },
        ],
      },
      [`${id}_status`]: { says: [l.status], options: [{ text: "I'm on it.", to: "hello" }] },
    },
  };
}

export interface Person {
  id: string;
  name: string;
  templates: string[];
  voice: string;
  backstory: CharacterDef["backstory"];
  hello: string[];
  warm: string;
  cold: string;
  /** "Tell me about yourself" → this, which leads to the secret when trusted. */
  past: string;
  pastAsk: string;
  secretAsk: string;
  secretTrust: number;
  /** Extra small-talk nodes; optional replies form a choice remembered once per player. */
  chat: [string, string, DialogOption[]?][];
  quests: [string, QuestLines][];
  topics: CharacterDef["topics"];
}

export function person(p: Person): CharacterDef {
  const branches = p.quests.map(([id, lines]) => questBranch(id, lines));
  const chatNodes: Record<string, DialogNode> = {};
  const chatOptions: DialogOption[] = p.chat.map(([ask, answer, replies], i) => {
    const decided = `talk_${p.id}_chat${i}`;
    const options: DialogOption[] = replies ? [
      ...replies.map(r => ({ ...r, when: { ...r.when, not_flag: decided }, do: [...r.do ?? [], { flag: decided }] })),
      { text: "Let's talk about something else.", to: "hello" },
    ] : [{ text: "Thanks.", to: "hello", do: [{ trust: 1 }] }];
    chatNodes[`chat${i}`] = { says: [answer], options };
    return { text: ask, to: `chat${i}` };
  });
  return {
    id: p.id,
    name: p.name,
    appliesTo: { templates: p.templates },
    voice: p.voice,
    backstory: p.backstory,
    topics: [{ keywords: ["yourself", "history", "past", "story"], says: [p.past] }, ...(p.topics ?? [])],
    start: "hello",
    nodes: {
      hello: {
        says: p.hello,
        moods: [{ atLeast: 40, says: [p.warm] }, { below: -30, says: [p.cold] }],
        options: [
          ...branches.flatMap((b) => b.options),
          ...chatOptions,
          { text: p.pastAsk, to: "past", do: [{ trust: 1 }] },
        ],
      },
      past: {
        says: [p.past],
        options: [
          { text: p.secretAsk, when: { trust_at_least: p.secretTrust }, to: "hello", do: [{ reveal: 0 }, { trust: 1 }] },
          { text: "Back to business.", to: "hello" },
        ],
      },
      ...chatNodes,
      ...Object.assign({}, ...branches.map((b) => b.nodes)),
    },
  };
}

const PEOPLE: Person[] = [
  {
    id: "pdx_steward", name: "the Square's steward", templates: ["pdx_steward"],
    voice: "Brisk, organised, kind underneath. Talks like a volunteer coordinator who has seen everything. Uses people's names.",
    backstory: {
      summary: "Runs the tent city on Pioneer Courthouse Square: the list, the cook-fires, the water runs.",
      past: ["Was a city parks scheduler, booking concerts on these same bricks.", "Organised the first water run to Skidmore Fountain in the second week.", "Lost a runner to the Rust Gang last spring."],
      wants: ["enough water for everyone on the list", "the Rust Gang gone from the Coliseum", "a working Weather Machine at noon"],
      fears: ["fire in the tents", "a hard winter", "becoming the thing they're protecting people from"],
      secrets: [{ text: "\"The runner they took was my kid. Ellis. I put them on the list like anyone else. I don't talk about it, so neither will you.\"", trust: 4 }],
      ties: [{ who: "the curator at OMSI", how: "old allies, trade wire for water" }, { who: "Kingpin Rook", how: "wants them gone" }],
    },
    hello: ["\"Name? You're on the list or you're not. Either way, what do you need?\"", "The steward looks up from the clipboard. \"Busy day. Make it quick, friend.\""],
    warm: "\"There you are! The Square's been asking after you. What do you need?\"",
    cold: "\"Unless it's water or news, I'm busy.\"",
    pastAsk: "How did all this start, the Square?",
    past: "\"Week two, people just came here. It's the city's living room; that's what we called it before. Someone had to hand out the water fairly. I had a clipboard.\"",
    secretAsk: "You said you lost a runner. Who were they?",
    secretTrust: 4,
    chat: [
      ["What's the Weather Machine?", "\"That sculpture on the pole. At noon it used to show a sun, a heron or a dragon for the forecast. Someone cranks it now. Dragon means storms. It's never wrong. Well, it's sometimes wrong.\""],
      ["Where should I go first?", "\"Water first: Skidmore Fountain under the Burnside Bridge. Then OMSI across the river if you can fix things, the Rose Garden if you can grow them.\""],
    ],
    quests: [
      ["pdx_empty_chairs", { ask: "What happens to Rook's people now?", pitch: "\"Depends who gets to them first, us or Vee. There's room here, if I do some shouting. Somebody has to go and tell them so.\"", status: "\"The Rose Quarter, the Steel Bridge, and two cans of food. They won't believe you. Say it anyway.\"", ready: "The steward is looking past you, at the far side of the street.", handIn: "I told them there was room." }],
      ["pdx_fountain_run", { ask: "Need a runner?", pitch: "\"Our runner's laid up. Go down to Skidmore Fountain under the Burnside Bridge, and bring back two bottles of clean water.\"", status: "\"Two bottles. Skidmore Fountain, under the bridge.\"", ready: "The steward counts the bottles twice, as if they might vanish.", handIn: "I've got your water." }],
      ["pdx_tunnel_rats", { ask: "Anything else that needs doing?", pitch: "\"Something's coming up out of the old Shanghai tunnels under Old Town. Rats. Clear them out, and bring a light.\"", status: "\"Still hearing them under the street. The trapdoor's in Old Town, behind a bar.\"", ready: "\"Quiet nights, I'm told. Already.\"", handIn: "The tunnels are clear." }],
      ["pdx_rook", { ask: "What about the Rust Gang?", pitch: "\"They answer to one boss, Rook, in the Coliseum at the Rose Quarter. Take Rook down and the gang falls apart for a while. Not alone. Promise me.\"", status: "\"Rook's in the Coliseum. Bring a group.\"", ready: "The steward stares at you for a long moment.", handIn: "Rook's finished." }],
    ],
    topics: [
      { keywords: ["water", "fountain", "skidmore"], says: ["\"Skidmore Fountain still runs, under the Burnside Bridge. Fill there; the river's for washing.\""] },
      { keywords: ["rook", "rust", "gang", "coliseum"], when: { quest_done: "pdx_rook" }, says: ["\"The Coliseum's quiet. The gang's scattered. You did that. People here know it.\""] },
      { keywords: ["rook", "rust", "gang", "coliseum"], says: ["\"Rook holds the Coliseum with a throne made of car doors. The gang takes a toll on anyone crossing the Steel Bridge.\""] },
      { keywords: ["list", "clipboard", "rules"], says: ["\"No fighting on the bricks, cook where it's marked, sign the list. Three rules. People still break them.\""] },
    ],
  },
  {
    id: "pdx_curator", name: "the curator", templates: ["pdx_curator"],
    voice: "Enthusiastic, digressive, explains everything. A retired science educator who never stopped teaching.",
    backstory: {
      summary: "Runs the OMSI workshop guild: turbines, radios, anything that can be fixed.",
      past: ["Taught physics demonstrations at OMSI for twenty years.", "Got the museum's turbine hall spinning again on river current.", "Sleeps aboard the Blueback submarine, which they say is the driest bed in Portland."],
      wants: ["copper, copper and more copper", "lights back on across the river", "an apprentice who asks good questions"],
      fears: ["the knowledge dying with the old", "the river flooding the hall"],
      secrets: [{ text: "\"The turbine could power half of downtown, with enough wire. I haven't told the steward because I don't know who'd end up controlling the switch.\"", trust: 4 }],
      ties: [{ who: "the steward", how: "trusted partner" }, { who: "the radio operator at the airport", how: "talk every night on the radio" }],
    },
    hello: ["\"Ah! A visitor. Mind the soldering iron. What can I do for you?\"", "The curator doesn't look up from a gutted radio. \"Hand me that... no, the other... thank you. Yes?\""],
    warm: "\"My favourite apprentice! Come, come, look what we got running.\"",
    cold: "\"I'm in the middle of something delicate. Very delicate.\"",
    pastAsk: "How did a museum become a workshop?",
    past: "\"A museum of science is a warehouse of tools and people who know how to use them. When the grid went, everybody came here with broken things. So we fixed them.\"",
    secretAsk: "What could the turbine really do?",
    secretTrust: 4,
    chat: [
      ["Tell me about the submarine.", "\"USS Blueback! The last diesel-electric attack sub the Navy built. Now she's a bunkhouse. Very dry. Very cramped. Mind your head.\""],
      ["How do I fix things?", "\"Wire, duct tape and patience. 'repair' worn gear with the right stuff in hand. And never trust a battery you didn't charge yourself.\""],
    ],
    quests: [
      ["pdx_copper_for_the_hall", { ask: "Need anything for the workshop?", pitch: "\"Copper! Everything we build needs it. Three lengths of wire. The warehouses and old towers are full of it.\"", status: "\"Three lengths of wire. Try 'search for wire' anywhere with old machinery.\"", ready: "The curator's eyes light up at the copper.", handIn: "Here's your wire." }],
      ["pdx_go_by_train", { ask: "What's the next big project?", pitch: "\"The GO BY TRAIN sign on Union Station's clock tower. Splice its wiring and light it, and the whole city will see we can still make things work.\"", status: "\"Climb the clock tower at Union Station and 'repair sign'. Bring wire.\"", ready: "\"I saw it from the roof! I saw it!\"", handIn: "The sign's lit." }],
      ["pdx_raceway_parts", { ask: "What else could the workshop use?", pitch: "\"Spark plugs, for the engine. The raceway's pit garage has boxes of them. The Rust Gang holds it.\"", status: "\"Spark plugs, from the raceway's pit garage, west of Vanport.\"", ready: "The curator turns the box over, beaming.", handIn: "I got spark plugs from the raceway." }],
    ],
    topics: [
      { keywords: ["turbine", "power", "electricity"], says: ["\"River current, a salvaged turbine and a lot of swearing. Enough for the hall and the radio. More, with more wire.\""] },
      { keywords: ["tabor", "water"], says: ["\"Mount Tabor: a volcano inside city limits, with open reservoirs on top. Cleanest water in the city if you boil it.\""] },
      { keywords: ["radio", "airport", "operator"], says: ["\"There's an operator in the airport control tower. We talk every night. They hear things from all over the coast.\""] },
    ],
  },
  {
    id: "pdx_rosarian", name: "the head Rosarian", templates: ["pdx_rosarian"],
    voice: "Soft-spoken, slow, botanical metaphors. Patient as a garden.",
    backstory: {
      summary: "Leads the commune in the International Rose Test Garden, high in Washington Park.",
      past: ["Was a volunteer Rosarian, the city's official rose ambassadors, for thirty years.", "Kept the test beds alive the first summer by hauling water by hand.", "Planted roses on every grave the commune has dug."],
      wants: ["the forest to heal", "roses back in every yard in the city", "peace with whoever holds Pittock Mansion"],
      fears: ["fire in the hills in a dry August", "the dogs from the zoo"],
      secrets: [{ text: "\"I know who holds Pittock Mansion. My sister. We haven't spoken since the first winter. Don't tell her I asked after her.\"", trust: 5 }],
      ties: [{ who: "whoever holds Pittock Mansion", how: "family, estranged" }, { who: "the beekeeper on Alberta", how: "trades cuttings for honey" }],
    },
    hello: ["\"Welcome to the garden. Mind the thorns; they were here first.\"", "The Rosarian straightens slowly from a rose bed. \"Hello, traveller.\""],
    warm: "\"Ah, you. The roses have missed you. So have I.\"",
    cold: "\"I'm tending. Perhaps another time.\"",
    pastAsk: "How long have you kept the garden?",
    past: "\"Thirty years as a Rosarian before; ten since. Gardens don't stop because people do. Someone has to deadhead.\"",
    secretAsk: "Who holds Pittock Mansion?",
    secretTrust: 5,
    chat: [
      ["What grows up here?", "\"Roses, obviously. Also beans, kale, squash between the beds. Rose hips for tea in winter. Herbs on the terraces.\""],
      ["Is the forest safe?", "\"Safer than the city, mostly. Coyotes, elk, and bears again, now. Respect them and they mostly respect you.\""],
    ],
    quests: [
      ["pdx_dogs_at_the_zoo", { ask: "Is there trouble I can help with?", pitch: "\"A pack's moved into the old zoo, and they come up Kingston Drive at night after our chickens. Drive them off. Three, at least.\"", status: "\"The dogs are still at the zoo. South-west, down Kingston Drive.\"", ready: "\"The beds slept quiet last night. That was you.\"", handIn: "The dogs won't bother you." }],
      ["pdx_elk_sign", { ask: "Anything else?", pitch: "\"Elk have been seen on the Wildwood Trail. If they're back, the forest is healing. Walk it to the Witch's Castle and tell me what you see.\"", status: "\"The Wildwood, past Pittock, down to Balch Creek.\"", ready: "The Rosarian waits, very still, for your news.", handIn: "There are elk on the Wildwood." }],
    ],
    topics: [
      { keywords: ["roses", "rose", "cuttings"], says: ["\"We root cuttings and give them away. A rose in every yard. It's a small thing. Small things are what's left.\""] },
      { keywords: ["pittock", "mansion"], says: ["\"Someone holds Pittock Mansion. They don't like visitors. I'd leave them be.\""] },
      { keywords: ["zoo", "station", "max"], says: ["\"There's a train station under the zoo, the deepest in America. Don't go down without a light.\""] },
    ],
  },
  {
    id: "pdx_medic", name: "the street medic", templates: ["pdx_medic"],
    voice: "Exhausted, blunt, gallows humour, very gentle with patients. Calls people 'love'.",
    backstory: {
      summary: "Runs the street clinic on NW 23rd out of an old veterinary clinic.",
      past: ["Was an ER nurse at Good Samaritan, up the street.", "Set the first broken legs of the Collapse on a dining table.", "Learned herbal medicine from a book and a lot of mistakes."],
      wants: ["antibiotics", "an apprentice who doesn't faint", "one night of real sleep"],
      fears: ["an epidemic in the camps", "running out of clean water"],
      secrets: [{ text: "\"I take the clinic's last antibiotics up to Pittock Mansion once a month. Someone up there is sick. They pay well, and I need it for everyone else.\"", trust: 4 }],
      ties: [{ who: "the steward", how: "sends patients over" }, { who: "the Grotto's keeper", how: "trade remedies" }],
    },
    hello: ["\"Bleeding? No? Then sit, love, I'll be with you.\"", "The medic doesn't look up from bandaging a hand. \"What is it?\""],
    warm: "\"My favourite herb-gatherer! Sit, sit. Tea?\"",
    cold: "\"Unless you're bleeding, go away.\"",
    pastAsk: "Where did you learn medicine?",
    past: "\"ER nurse at Good Samaritan, up the road. When the hospital went dark I carried what I could down here. Vets have good equipment. Don't ask about the dosages.\"",
    secretAsk: "Where do the antibiotics go?",
    secretTrust: 4,
    chat: [
      ["How do I treat a wound?", "\"Clean it, bandage it, rest. Herbs slow bleeding. A salve keeps it clean. Someone else's hands do it better than your own.\""],
      ["What should I watch out for?", "\"Bad water, raw meat and infected cuts. And bears up the hill. Not in that order.\""],
    ],
    quests: [
      ["pdx_house_calls", { ask: "What would help you get ahead of this cough?", pitch: "\"Eyes. I'm stuck in here with nine beds and no idea what's coming through the door next.\"", status: "\"Old Town, Skidmore, Mississippi. Count them for me.\"", ready: "The medic finds a pencil.", handIn: "I counted them." }],
      ["pdx_herbs_for_the_clinic", { ask: "Is there anything you need?", pitch: "\"Herbs. I'm out of yarrow, out of everything. Three bundles. Forest Park's full of them.\"", status: "\"Three bundles of herbs. Forest Park, the arboretum, the gardens.\"", ready: "The medic sniffs the herbs and nods.", handIn: "I brought you herbs." }]],
    topics: [
      { keywords: ["herbs", "yarrow", "medicine"], says: ["\"Yarrow for bleeding, plantain for stings, willow bark for pain. 'search for medicine' where things grow.\""] },
      { keywords: ["salve", "honey"], says: ["\"Honey and herbs make a decent salve. The beekeeper on Alberta knows the trick.\""] },
    ],
  },
  {
    id: "pdx_skipper", name: "the moorage skipper", templates: ["pdx_skipper"],
    voice: "Laconic, nautical, weather-obsessed. Talks about the river like a person.",
    backstory: {
      summary: "Runs the floating homes on the Columbia and the skiffs that cross it.",
      past: ["Was a tugboat captain on the Columbia for forty years.", "Lashed the floating homes together into one raft in the first flood.", "Has never once set foot in Washington, and never will."],
      wants: ["enough fish for the winter", "diesel for the tug", "the militia to stay on their side"],
      fears: ["the levees failing", "ice on the river"],
      secrets: [{ text: "\"The militia buys my salmon at the barricade. They pay in shells. Half Vancouver is starving behind that wall, and they don't want Portland to know.\"", trust: 4 }],
      ties: [{ who: "the Washington militia", how: "trade partners, distrustful" }, { who: "the radio operator", how: "gets weather reports from them" }],
    },
    hello: ["\"Ahoy. Watch your feet, the walkway moves.\"", "The skipper squints at the sky, then at you. \"Rain by noon. What d'you need?\""],
    warm: "\"There's my deckhand! River's kind today.\"",
    cold: "\"Tide's turning. So should you.\"",
    pastAsk: "How long have you worked the river?",
    past: "\"Forty years pushing barges up the Columbia. Now I push skiffs. The river doesn't care about the end of the world. Still floods in spring.\"",
    secretAsk: "What's it like behind the militia's wall?",
    secretTrust: 4,
    chat: [
      ["Can you take me somewhere?", "\"Skiff to Kelley Point, two scrap. Where the Willamette meets the Columbia. Elk on the beach, some mornings.\""],
      ["What's in the river?", "\"Salmon in the fall, sturgeon all year if you've the gear. And the odd body. River gives back what it takes, eventually.\""],
    ],
    quests: [
      ["pdx_reading_the_river", { ask: "How bad is the river?", pitch: "\"Couldn't tell you, and that's what's keeping me up. I painted marks on two pilings, years back. I need somebody to go and read them.\"", status: "\"Kelley Point and the slough. Look for the paint.\"", ready: "\"Well? How far under?\"", handIn: "Here's where the water is." }],
      ["pdx_fish_for_the_moorage", { ask: "Need a hand?", pitch: "\"Smokehouses are half-empty and winter's coming. Bring me fish.\"", status: "\"Fish, deckhand. The slough, the river, anywhere with water. 'fish' with a line.\"", ready: "The skipper weighs the fish in one hand, approving.", handIn: "Fish for the smokehouse." }],
      ["pdx_diesel_for_the_tug", { ask: "What would really help the moorage?", pitch: "\"Diesel. Fuel cans from the tank farm past Linnton. Gang riflemen up on the tanks. Bring two.\"", status: "\"Two cans of fuel. Tank farm, south of Linnton. Keep your head down.\"", ready: "The skipper sniffs the cans and grins.", handIn: "Two cans of diesel." }],
    ],
    topics: [
      { keywords: ["militia", "bridge", "washington", "vancouver"], says: ["\"They hold the Interstate Bridge. Trade day's the first of the month. No weapons. They mean it.\""] },
      { keywords: ["vanport", "flood"], says: ["\"Vanport was a whole city. Gone in an afternoon in '48. The river always comes back. Remember that.\""] },
      { keywords: ["harpoon", "sturgeon"], says: ["\"Sturgeon harpoon's the best spear in the city. I sell 'em, if you've the scrap.\""] },
    ],
  },
  {
    id: "pdx_radio_operator", name: "the radio operator", templates: ["pdx_radio_operator"],
    voice: "Quiet, precise, uses radio slang ('copy', 'say again', 'over'). Lonely and hides it.",
    backstory: {
      summary: "Lives in the airport control tower, listening to the whole coast on salvaged radios.",
      past: ["Was an air-traffic controller at PDX on the night everything stopped.", "Talked down the last plane that landed there.", "Has logged every voice heard on the radio since."],
      wants: ["more range", "to reach someone in charge, anywhere", "spare vacuum tubes"],
      fears: ["the batteries dying", "the silence"],
      secrets: [{ text: "\"There's a signal from Astoria, every night at nine. Numbers. A ship, I think. Military, maybe. I haven't answered. I'm afraid of who'd come.\"", trust: 4 }],
      ties: [{ who: "the curator at OMSI", how: "nightly radio friends" }, { who: "the militia", how: "listens to their channel" }],
    },
    hello: ["\"Copy. Visitor in the tower. Go ahead.\"", "The operator slides one headphone off. \"Say again? Sorry. What do you need?\""],
    warm: "\"Good to see a friendly face, over. Tea's on the console.\"",
    cold: "\"Busy. Traffic on the band.\"",
    pastAsk: "Were you here when it happened?",
    past: "\"On shift. Forty planes in the air. I talked down the last one by flashlight. Then I stayed, because someone should keep listening.\"",
    secretAsk: "Have you ever heard anything that scared you?",
    secretTrust: 4,
    chat: [
      ["What do you hear out there?", "\"Seattle, sometimes. Boise. Truckers in the Gorge. A preacher in Eugene. Nobody's coming. But nobody's gone, either.\""],
      ["What's the beacon for?", "\"So anyone in the valley knows there's someone here. Crank it if you're up here. It helps.\""],
    ],
    quests: [
      ["pdx_voices_on_the_hill", { ask: "Can I help you hear further?", pitch: "\"I need to know if the West Hills towers stand. Council Crest, and Mount Tabor's summit. Go look. Report back.\"", status: "\"Council Crest and Tabor's summit. Copy?\"", ready: "\"Talk to me. What's standing?\"", handIn: "I've seen both summits." }],
      ["pdx_tubes_for_the_tower", { ask: "What else do you need?", pitch: "\"Vacuum tubes. Two. My big transmitter eats them. Old amplifiers, old relay stations. The music hall, maybe, or the relay shack on Council Crest.\"", status: "\"Two vacuum tubes, over. Old amps, old transmitters.\"", ready: "The operator holds a tube up to the light, checks the filament, and grins.", handIn: "Two vacuum tubes, as promised." }],
    ],
    topics: [
      { keywords: ["astoria", "ship", "signal"], when: { trust_at_least: 4 }, says: ["\"Nine o'clock. Numbers, in groups of five. Every night. Someone's out there with power to spare.\""] },
      { keywords: ["tubes", "vacuum", "transmitter"], says: ["\"Glass vacuum tubes. Old amps, old transmitters, jukeboxes. Handle them like eggs.\""] },
      { keywords: ["militia", "channel"], says: ["\"Channel nine's the militia. They talk too much. Half of what I know about Vancouver comes from them.\""] },
    ],
  },
  {
    id: "pdx_beekeeper", name: "the beekeeper", templates: ["pdx_beekeeper"],
    voice: "Calm, dreamy, speaks of bees as 'the girls'. Unhurried in all things.",
    backstory: {
      summary: "Keeps hives on every rooftop along Alberta Street and trades honey and salve.",
      past: ["Was a muralist on Alberta before.", "Started keeping bees on a dare the first spring.", "Has a hive on top of Montgomery Park, the hardest one to reach."],
      wants: ["more hives", "the city's weeds left alone for the bees", "beeswax for candles in winter"],
      fears: ["poison sprays", "a cold, wet spring"],
      secrets: [{ text: "\"The swarm on Montgomery Park? I let it go on purpose. Bees should be free sometimes. I just want the queen back.\"", trust: 3 }],
      ties: [{ who: "the Rosarian", how: "trades honey for rose cuttings" }, { who: "the Grotto's keeper", how: "sends honey for syrup" }],
    },
    hello: ["\"Slowly, slowly. The girls don't like sudden moves.\"", "A bee lands on your sleeve. The beekeeper smiles. \"She likes you. What can I do?\""],
    warm: "\"Friend of the girls! Come, taste this one. Linden.\"",
    cold: "\"The girls are agitated. So am I.\"",
    pastAsk: "How did you start keeping bees?",
    past: "\"A dare. The first spring, everything bloomed, nobody mowed, and a swarm hung off my fire escape. I put it in a box. Now I've forty.\"",
    secretAsk: "Did the swarm really escape?",
    secretTrust: 3,
    chat: [
      ["What can I buy?", "\"Honey, salve, a few herbs, matches. 'list' and I'll show you.\""],
      ["Why so many murals here?", "\"Alberta was an art street. Still is. We paint what we've lost, and what we hope for.\""],
    ],
    quests: [["pdx_swarm_on_the_roof", { ask: "Can I help with the bees?", pitch: "\"A swarm took off for the roof of Montgomery Park, over in Northwest. Box it up for me. Climb up, find the swarm, and gently does it.\"", status: "\"Montgomery Park, the roof garden. Slowly. Gently.\"", ready: "The beekeeper listens to your story, smiling.", handIn: "The swarm's boxed." }]],
    topics: [
      { keywords: ["honey", "salve", "wax"], says: ["\"Honey heals a wound as well as feeding you. Mix it with herbs and it's a salve: 'craft salve'.\""] },
      { keywords: ["bees", "girls", "hives"], says: ["\"Forty hives on Alberta's rooftops. Don't swat. Don't run. Breathe slowly.\""] },
    ],
  },
  {
    id: "pdx_projectionist", name: "the projectionist", templates: ["pdx_projectionist"],
    voice: "Fast-talking film nerd, quotes movies constantly, very sincere about the power of stories.",
    backstory: {
      summary: "Runs the bike-powered movie nights at the Bagdad Theater on Hawthorne.",
      past: ["Was the Bagdad's projectionist when it still sold pizza and beer at the seats.", "Rigged a bicycle generator to the projector the second winter.", "Shows the same six films on rotation. People still come."],
      wants: ["new films", "the whole of The Goonies", "a packed house every Friday"],
      fears: ["the projector bulb burning out", "the last reel catching fire"],
      secrets: [{ text: "\"I have one spare projector bulb. One. When it's gone, the movies are gone. I've told nobody, because people need Fridays.\"", trust: 4 }],
      ties: [{ who: "the cyclists who pedal the generator", how: "friends, and paid in popcorn" }],
    },
    hello: ["\"Welcome to the Bagdad! Show's Friday. Bring a friend with strong legs.\"", "The projectionist looks up from a splicing table. \"Hey! You look like a person who likes movies.\""],
    warm: "\"My favourite usher! Goonies never say die!\"",
    cold: "\"The show must go on, but not right now.\"",
    pastAsk: "How do you show films without power?",
    past: "\"Bicycle generators. Six riders in the aisle, pedalling for two hours. It's the hardest-earned movie in the world. Best audiences I ever had.\"",
    secretAsk: "What happens when the bulb goes?",
    secretTrust: 4,
    chat: [
      ["What's showing?", "\"Six films in rotation. Short Circuit, Point Break, Drugstore Cowboy, Stand By Me, The Princess Bride and half of The Goonies. Half, because I only have the middle reels.\""],
      ["Why The Goonies?", "\"Filmed on the Oregon coast! Astoria! Haystack Rock! It's our movie. People need it. Hey you guys!\""],
    ],
    quests: [["pdx_last_picture_show", { ask: "Need help with the films?", pitch: "\"The first and last reels of The Goonies are out there somewhere. One was at the Hollywood Theatre's booth, up Sandy. The other went to the cinema at Lloyd Center. Find them, and we'll show the whole film.\"", status: "\"Two reels: the Hollywood Theatre, up Sandy, and the old mall cinema at Lloyd Center.\"", ready: "The projectionist opens the tins with shaking hands.", handIn: "I found both reels." }]],
    topics: [
      { keywords: ["goonies", "film", "reels", "movies"], says: ["\"The Goonies! Reel one at the Hollywood Theatre, the other at Lloyd Center, last I heard.\""] },
      { keywords: ["hollywood", "theatre"], says: ["\"The Hollywood Theatre, up on Sandy. 1926, a palace. The booth's up a narrow stair. Watch the floor.\""] },
    ],
  },
  {
    id: "pdx_caretaker", name: "the cemetery caretaker", templates: ["pdx_caretaker"],
    voice: "Gentle, formal, old-fashioned. Speaks of the dead by name, as neighbours.",
    backstory: {
      summary: "Tends Lone Fir Cemetery, the city's oldest, and buries those nobody else will.",
      past: ["Was a historian who gave Lone Fir walking tours.", "Has buried two hundred people since the Collapse, all recorded in a ledger.", "Lights the lantern by the gate every night."],
      wants: ["the graves left in peace", "every name written down", "someone to take over one day"],
      fears: ["grave robbers", "being forgotten"],
      secrets: [{ text: "\"There's a mass grave in the corner where nothing stands: Chinese workers, buried without names in the 1800s. I've been carving names from old records. It's the only thing I'm proud of.\"", trust: 4 }],
      ties: [{ who: "the medic on NW 23rd", how: "sends them the dead" }, { who: "grave robbers", how: "despises them" }],
    },
    hello: ["\"Welcome to Lone Fir. Mind the roots, and the residents.\"", "The caretaker sets down a shovel and bows slightly. \"Visitor. How can I help?\""],
    warm: "\"Ah, my friend. Walk with me a while.\"",
    cold: "\"Please. Not today.\"",
    pastAsk: "How long have you tended this place?",
    past: "\"I gave tours here before. 'Here lies the founder of the city, here lies the man who sold it.' Now I'm adding chapters. Someone has to write them down.\"",
    secretAsk: "Is there a grave you care about most?",
    secretTrust: 4,
    chat: [
      ["Who's buried here?", "\"Founders, mayors, sailors, the poor, the forgotten, and since the Collapse, two hundred and six of our neighbours. All in the ledger.\""],
      ["Isn't it frightening at night?", "\"The dead never hurt anyone. It's the living with shovels you want to worry about.\""],
    ],
    quests: [["pdx_lone_fir_lantern", { ask: "Is something wrong here?", pitch: "\"Grave robbers. They dig at night for wedding rings and gold teeth. Drive them off, two of them at least, and light the lantern at the gate, so they know someone's watching.\"", status: "\"Drive off the robbers, and light the gate lantern. Fire's the thing.\"", ready: "The caretaker sees the lantern burning and closes their eyes a moment.", handIn: "The robbers are gone and the lantern is lit." }]],
    topics: [
      { keywords: ["ledger", "names", "dead"], says: ["\"Every name, every date, every cause I know. When we're gone, someone will want to know who we were.\""] },
      { keywords: ["lantern", "gate", "light"], says: ["\"The gate lantern. Light it with a lighter or matches: 'light lantern'. It tells the robbers someone's awake.\""] },
    ],
  },
  {
    id: "pdx_smith", name: "the Kenton smith", templates: ["pdx_smith"],
    voice: "Gruff, few words, practical. Measures everything in heat and weight.",
    backstory: {
      summary: "Forges weapons and tools in an old Kenton machine shop, under the shadow of the Paul Bunyan statue.",
      past: ["Was a welder at the Swan Island shipyard.", "Built a forge from a brake drum and a hair dryer.", "Made the first machete in the city that held an edge."],
      wants: ["good steel", "a real anvil", "nobody using their work on the innocent"],
      fears: ["the Rust Gang taking the shop", "their eyes going"],
      secrets: [{ text: "\"I made Rook's maul. Before I knew. It's the one thing I'd unmake if I could.\"", trust: 4 }],
      ties: [{ who: "the Rust Gang", how: "once sold to them; now refuses" }, { who: "the Sauvie farmers", how: "trades tools for food" }],
    },
    hello: ["\"Hm. Buying or selling?\"", "The smith quenches a blade in a bucket with a hiss. \"What.\""],
    warm: "\"You. Good. Got something for you to look at.\"",
    cold: "\"Shop's closed.\"",
    pastAsk: "Where did you learn the trade?",
    past: "\"Shipyard. Welding hulls on Swan Island. Steel's steel. Ships, blades, hinges. Heat it, hit it.\"",
    secretAsk: "Did you ever make something you regret?",
    secretTrust: 4,
    chat: [
      ["What's good for a beginner?", "\"Hatchet. Throws, chops, splits kindling. Machete if you can afford it. Spear if you're scared.\""],
      ["Who's the giant outside?", "\"Paul Bunyan. Thirty feet of plaster from 1959. Kenton's mascot. Still standing. So are we.\""],
    ],
    quests: [["pdx_steel_for_the_forge", { ask: "Need anything for the forge?", pitch: "\"Steel. Two lengths of pipe, one of wire. Bring them, I'll make you something worth having.\"", status: "\"Two pipe, one wire.\"", ready: "The smith weighs the pipe in each hand and grunts approval.", handIn: "Pipe and wire, for the forge." }],
      ["pdx_road_captain", { ask: "Is there more work?", pitch: "\"Rust Gang's road captain, Vee, holds the raceway west of Vanport. Shoots from behind the barriers. Take cover. End it.\"", status: "\"Vee. The raceway. Use the cars for cover.\"", ready: "The smith looks at you a long moment, then nods.", handIn: "Vee is finished." }],
    ],
    topics: [
      { keywords: ["weapons", "blades", "machete", "axe"], says: ["\"Machete for the brush, hatchet for wood and throwing, spear for distance, axe for doors. 'list' to see.\""] },
      { keywords: ["rook", "maul", "rust"], says: ["\"Rook. Don't talk to me about Rook.\""] },
      { keywords: ["arrows", "bow", "slingshot"], says: ["\"Arrows: wood, feather, scrap, and a blade. Shot for a slingshot: scrap and a hammer. 'recipes'.\""] },
    ],
  },
  {
    id: "pdx_farmer", name: "the Sauvie Island farmer", templates: ["pdx_farmer"],
    voice: "Warm, practical, talks in seasons and weather. Proud of the island.",
    backstory: {
      summary: "Runs the farm co-op on Sauvie Island that feeds half of North Portland.",
      past: ["Ran a u-pick berry farm and a pumpkin patch for tourists.", "Organised the island farms into a co-op the first autumn.", "Fought off the Rust Gang at the bridge with pitchforks and a hay wagon."],
      wants: ["a good harvest", "the raccoons out of the corn", "fair trade with the city"],
      fears: ["blight", "the gang coming back", "a flood over the dikes"],
      secrets: [{ text: "\"We grow twice what we tell the city. The extra's buried in the root cellars. If the city ever turns on us, we'll be the ones who eat.\"", trust: 4 }],
      ties: [{ who: "the Kenton smith", how: "trades food for tools" }, { who: "the Rust Gang", how: "fought them off once" }],
    },
    hello: ["\"Welcome to the island! Wipe your boots.\"", "The farmer leans on a hoe. \"Help or harvest? We need both.\""],
    warm: "\"There's our best hand! Pie's cooling, if you want some.\"",
    cold: "\"Busy season. Every season's busy season.\""
    ,
    pastAsk: "How did the island survive?",
    past: "\"Only one bridge on, and good soil. We pulled the bridge's planks up the first winter and fed ourselves. Now we feed half of North Portland, for a price.\"",
    secretAsk: "Is the harvest really as small as you tell the city?",
    secretTrust: 4,
    chat: [
      ["What grows here?", "\"Marionberries, corn, potatoes, apples, hazelnuts, pumpkins. Everything, if the rain behaves.\""],
      ["What's up at Sturgeon Lake?", "\"Elk, herons, geese by the thousand. Good hunting, if you're careful. And mosquitoes.\""],
    ],
    quests: [
      ["pdx_sauvie_raccoons", { ask: "Need help on the farm?", pitch: "\"Raccoons. In the corn, in the hen house, in my kitchen once. Three of them, at least, and they'll learn.\"", status: "\"Raccoons, three. Look round the fields at dusk.\"", ready: "The farmer counts the pelts and laughs.", handIn: "The raccoons are dealt with." }],
      ["pdx_hides_for_winter", { ask: "Anything bigger?", pitch: "\"Winter's coming, and we need hides for coats and boots. Go up to Sturgeon Lake where the elk graze, and bring me two hides. Take only what you need from the herd.\"", status: "\"Two hides. Sturgeon Lake, north end of the island. Mind the herd.\"", ready: "The farmer runs a hand over the hides, pleased.", handIn: "Two hides for the co-op." }],
    ],
    topics: [
      { keywords: ["bridge", "rust", "gang"], says: ["\"They came across the bridge two summers ago. We had pitchforks and a hay wagon. They had fewer teeth after.\""] },
      { keywords: ["berries", "marionberries", "jam"], says: ["\"Marionberry: an Oregon blackberry, sweetest in the world. Pick 'em in the u-pick field, eat 'em by the handful.\""] },
    ],
  },
  {
    id: "pdx_grotto_keeper", name: "the Grotto's keeper", templates: ["pdx_grotto_keeper"],
    voice: "Serene, wry, unexpectedly funny. A retired friar who doesn't preach.",
    backstory: {
      summary: "Keeps The Grotto, the sanctuary garden on the cliff in Northeast, and takes in anyone who needs quiet.",
      past: ["Was a Servite friar here for forty years.", "Kept the elevator up the cliff running by hand-crank.", "Makes elderberry syrup for every camp in the city."],
      wants: ["peace in the garden", "enough honey for the syrup", "for people to sit quietly once in a while"],
      fears: ["violence in the sanctuary", "the cliff garden falling"],
      secrets: [{ text: "\"I lost my faith in the first winter, you know. I stayed anyway. The garden doesn't care what I believe, and the people who come here need someone to be here.\"", trust: 4 }],
      ties: [{ who: "the medic on NW 23rd", how: "trades remedies" }, { who: "the beekeeper", how: "buys honey for syrup" }],
    },
    hello: ["\"Peace, traveller. Sit, if you like. Nobody's in a hurry here.\"", "The keeper looks up from a herb bed. \"Ah, welcome. You look tired. Most people do.\""],
    warm: "\"My friend! You came back. The syrup's good this year.\"",
    cold: "\"This is a quiet place. Please be quiet in it.\"",
    pastAsk: "How long have you been at the Grotto?",
    past: "\"Forty years, a friar. Ten since, a gardener. The cliff, the cave, the garden. People still come to sit. I don't ask why.\"",
    secretAsk: "Do you still believe?",
    secretTrust: 4,
    chat: [
      ["What is this place?", "\"A cave carved in a cliff, a shrine in the cave, and a garden on top with a view of three mountains. Built by friars in 1924. Now it's for anyone.\""],
      ["Is it safe here?", "\"No weapons drawn in the garden. Everyone keeps that rule, even the gangs. Mostly.\""],
    ],
    quests: [["pdx_grotto_syrup", { ask: "Can I help with anything?", pitch: "\"I make elderberry syrup for the camps' winter coughs. I need a jar of honey from the beekeeper on Alberta, and two bundles of herbs.\"", status: "\"A jar of honey from Alberta, and two bundles of herbs.\"", ready: "The keeper sets the honey in the sun and smiles.", handIn: "Honey and herbs, for the syrup." }]],
    topics: [
      { keywords: ["syrup", "elderberry", "winter"], says: ["\"Elderberries, honey and patience. A spoon for a cough, two for a heartache.\""] },
      { keywords: ["elevator", "cliff", "garden"], says: ["\"The elevator's hand-cranked now. Ten minutes of cranking for a view of Mount Hood. Worth it.\""] },
    ],
  },
  {
    id: "pdx_brewer", name: "the Brewery Blocks brewer", templates: ["pdx_brewer"],
    voice: "Jovial, loud, a showman. Talks about beer and cider like fine wine.",
    backstory: {
      summary: "Brews cider and small beer in the old Weinhard brewery tanks, and runs a taproom by candlelight.",
      past: ["Was a craft brewer in the Pearl.", "Found the old brewery's well still ran clean.", "Brewed the first post-Collapse beer: terrible, and celebrated anyway."],
      wants: ["grain, grain and more grain", "hops from the valley", "a packed taproom"],
      fears: ["the well going bad", "a sober city"],
      secrets: [{ text: "\"The 'lager' I sell the Rust Gang is watered down by half. Have been for two years. Don't tell them. Please.\"", trust: 3 }],
      ties: [{ who: "the Sauvie farmers", how: "buys their apples" }, { who: "the Rust Gang", how: "sells to them, carefully" }],
    },
    hello: ["\"Welcome, welcome! Thirsty? Course you are.\"", "The brewer slaps a tank. \"Listen to that. Fermenting. Music.\""],
    warm: "\"My best customer! First one's on the house.\"",
    cold: "\"Bar's closed. For you.\"",
    pastAsk: "How do you brew anything now?",
    past: "\"The old Weinhard brewery had its own well, and the tanks were still here. Add grain, apples, patience. My first batch was awful. Everybody cried anyway.\"",
    secretAsk: "What do you sell the Rust Gang?",
    secretTrust: 3,
    chat: [
      ["What's on tap?", "\"Hard cider from island apples, small beer when there's grain, and camp coffee for the sober. 'list'.\""],
      ["Is the water safe?", "\"From the brewery's own well, filtered and boiled. Safest in the Pearl.\""],
    ],
    quests: [["pdx_grain_for_the_tanks", { ask: "Need anything for the brewery?", pitch: "\"Grain. Three sacks. Barley, wheat, anything. The tanks are empty and so's the city's spirit.\"", status: "\"Three sacks of grain. The farms, the warehouses, the old bakery.\"", ready: "The brewer runs a hand through the grain like gold coins.", handIn: "Grain for the tanks." }]],
    topics: [
      { keywords: ["cider", "beer", "brew"], says: ["\"Cider from Sauvie Island apples. Beer when there's grain. Neither when there isn't.\""] },
      { keywords: ["well", "water", "pump"], says: ["\"The brewery well's the best water this side of the river. Drink up.\""] },
    ],
  },
  {
    id: "pdx_cart_cook", name: "the food-cart cook", templates: ["pdx_cart_cook"],
    voice: "Fast, warm, bossy, feeds everyone. Talks while cooking, never stops moving.",
    backstory: {
      summary: "Runs the busiest noodle cart on Mississippi Avenue.",
      past: ["Ran a food cart in the same spot for ten years before the Collapse.", "Kept cooking the first week, for free, and never stopped.", "Makes broth from whatever bones come in."],
      wants: ["fish for the broth", "everyone fed", "a proper kitchen one day"],
      fears: ["running out of salt", "anyone going hungry on their street"],
      secrets: [{ text: "\"I feed the Rust Gang's kids for free, out the back. Their parents don't know. Kids are kids.\"", trust: 3 }],
      ties: [{ who: "the skipper", how: "buys their salmon" }],
    },
    hello: ["\"Hungry? Course you are. Noodles, two scrap.\"", "The cook waves a ladle at you without looking. \"Line's there. Unless you're bringing fish.\""],
    warm: "\"My favourite! Extra broth, on the house.\"",
    cold: "\"Line's long. Back of it.\"",
    pastAsk: "How long have you run the cart?",
    past: "\"Ten years before. When it all went down, I had a full propane tank and twenty kilos of noodles. So I cooked. People came. I'm still cooking.\"",
    secretAsk: "Who are the kids out back?",
    secretTrust: 3,
    chat: [
      ["What's good?", "\"Everything. Noodles, coffee, sometimes salmon. 'list'.\""],
      ["What's Mississippi like?", "\"Market street. Food carts, the music hall, and the quartermaster keeping the peace. Best street in the city.\""],
    ],
    quests: [["pdx_fish_for_the_broth", { ask: "Need anything for the cart?", pitch: "\"Fish. Two. The broth wants it. The river's south-west, or the slough up north.\"", status: "\"Two fish. Any fish. Not carp.\"", ready: "The cook sniffs the fish and nods, already chopping.", handIn: "Two fish for the broth." }]],
    topics: [
      { keywords: ["noodles", "broth", "food"], says: ["\"Bone broth, hand-pulled noodles, whatever greens are around. Keeps you going all day.\""] },
      { keywords: ["coffee"], says: ["\"Coffee! Don't ask where the beans come from. Seriously. Don't.\""] },
    ],
  },
  {
    id: "pdx_arena_master", name: "the arena master", templates: ["pdx_arena_master"],
    voice: "Booming, theatrical, a soccer chant in every sentence. Fierce about fairness. Calls everyone 'Timber'.",
    backstory: {
      summary: "Runs the fight nights at Providence Park, where the city settles grudges by the rules instead of in the streets.",
      past: ["Led the chants in the north end of the stadium for fifteen seasons.", "Started the fights to stop a feud between two camps turning into a war.", "Has never lost a bout, and hasn't fought one in five years."],
      wants: ["fair fights", "full stands", "the Rust Gang to settle things on the pitch"],
      fears: ["someone dying on the pitch", "the crowd turning into a mob"],
      secrets: [{ text: "\"I've never lost because I've never fought anyone good. I'm terrified someone will finally ask. Keep that between us, Timber.\"", trust: 4 }],
      ties: [{ who: "the pit fighters", how: "family" }, { who: "the steward", how: "keeps the peace together" }],
    },
    hello: ["\"Timber! Here to fight, or here to watch?\"", "The arena master blows the whistle at nobody in particular. \"Welcome to the Pitch!\""],
    warm: "\"CHAMPION! The stands are chanting your name, Timber!\"",
    cold: "\"Off my pitch.\"",
    pastAsk: "Why fights?",
    past: "\"Two camps were about to go to war over a water barrel. I said, settle it on the pitch, one each, fists only, and drink together after. It worked. It keeps working.\"",
    secretAsk: "Have you ever lost a fight?",
    secretTrust: 4,
    chat: [
      ["What are the rules?", "\"No blades, no guns, nobody dies. Knock them down, you win. Then you help them up.\""],
      ["Who was Timber Joey?", "\"Cut a slab off a log with a chainsaw every time we scored. Legend. We still do it, by hand now.\""],
    ],
    quests: [["pdx_arena_champion", { ask: "I want to fight.", pitch: "\"Three bouts. Win three and you get a slab.\"", status: "\"Three wins. Pick a fighter on the pitch.\"", ready: "The whistle blows. The stands are on their feet.", handIn: "Three bouts, three wins." }]],
    topics: [
      { keywords: ["slab", "log", "joey"], says: ["\"A slab for every champion, branded with the date. Hang it over your bed.\""] },
      { keywords: ["rules", "fights"], says: ["\"Fair fights, no weapons, nobody dies. Break the rules and you're banned for life. Which is shorter than it used to be.\""] },
    ],
  },
  {
    id: "pdx_fence", name: "the lamp-keeper", templates: ["pdx_fence"],
    voice: "Quiet, dry, exact. Never says 'stolen'. Talks about objects the way other people talk about relatives.",
    backstory: {
      summary: "Buys and sells what other people have lost, from a cellar off the Shanghai Tunnels, and keeps some rules about it.",
      past: ["Ran the lost property office at Union Station for nineteen years.", "Walked out of the station with one cart, and went back for the lamps.", "Threw the Rust Gang's quartermaster out of the cellar, politely, once."],
      wants: ["everything to end up with someone who'll look after it", "the smiling sort of thief gone from Old Town", "the Rust Gang to be short of something for a change"],
      fears: ["fire, with this many lamps", "becoming a warehouse for the Rust Gang"],
      secrets: [{ text: "\"The tags on the lamps are real. Real people, real claim numbers. If one of them ever walks in, it's theirs, no charge. Nobody has yet. I trim the wicks anyway.\"", trust: 4 }],
      ties: [{ who: "the steward", how: "pretends not to know about the cellar, and sends lost children's things to it" }, { who: "the Rust Gang", how: "won't buy from them" }],
    },
    hello: ["\"Mind the lamps. What have you got, or what have you lost?\"", "The lamp-keeper sets down a watch and waits. \"Yes?\""],
    warm: "\"There you are. I put the kettle on when I heard nothing on the stairs. It's always you.\"",
    cold: "\"Hands where the lamps can see them, please.\"",
    pastAsk: "How did you get into this?",
    past: "\"Lost property. Nineteen years, at the station. People came in sure they'd never see a thing again, and mostly they were right. This is the same work. I just stopped waiting for them to come in.\"",
    secretAsk: "Whose names are on the lamps?",
    secretTrust: 4,
    chat: [
      ["Somebody took something of mine.", "\"Then you've two or three days while they still have it. They never go far; they're lazy. After that it comes across this table, like everything does, and I'd want half what it's worth.\""],
      ["What do you pay?", "\"More than they do upstairs, for a thing with a story. If you found it in a drawer, sell it to somebody who sells drawers.\""],
    ],
    quests: [
      ["pdx_light_fingers", { ask: "Is there work for quiet people?", pitch: "\"There might be. I'd have to see how quiet.\"", status: "\"Two things. And nobody shouting.\"", ready: "The lamp-keeper listens to the tunnel for a moment, and hears nobody coming.", handIn: "Two things. Nobody noticed." }],
      ["pdx_set_a_thief", { ask: "What's next?", pitch: "\"Something with a moral to it, for once.\"", status: "\"A friendly sort. Too many pockets.\"", ready: "\"You're smiling. Go on.\"", handIn: "They never felt a thing." }],
      ["pdx_rust_pockets", { ask: "Anything harder?", pitch: "\"Harder, yes. More fun, too.\"", status: "\"Two pockets. Theirs.\"", ready: "\"I've had two of them down the street accusing each other. Was that you?\"", handIn: "Two Rust Gang pockets, lighter than they were." }],
    ],
    topics: [
      { keywords: ["rule", "rules"], says: ["\"Not in here. Not from each other. Not from anyone hungry. You can go a long way on three rules.\""] },
      { keywords: ["rust", "gang"], says: ["\"I don't buy from them. It isn't principle. They don't look after things.\""] },
    ],
  },
  {
    id: "pdx_curio_keeper", name: "the curio keeper", templates: ["pdx_curio_keeper"],
    voice: "Gleeful, theatrical, speaks in exclamations and whispers. Believes everything a little and nothing completely.",
    backstory: {
      summary: "Keeps the Peculiarium, a museum of oddities in Northwest, and trades in the strange.",
      past: ["Ran the Peculiarium's gift shop before.", "Saved the whole collection from looters with a fake 'quarantine' sign.", "Believes they saw Bigfoot on the Wildwood, once, in fog."],
      wants: ["proof", "more oddities", "visitors who laugh"],
      fears: ["a world with no wonder left in it"],
      secrets: [{ text: "\"The alien autopsy in the back room is papier-mache. I made it. In 2009. Please don't tell anyone; it's the best thing I've ever done.\"", trust: 3 }],
      ties: [{ who: "the projectionist", how: "trades film posters" }],
    },
    hello: ["\"Welcome, welcome to the Peculiarium! Mind the alien.\"", "The keeper adjusts their lens. \"Ooh. You look like someone who's seen something strange.\""],
    warm: "\"My favourite believer! Come, see the new acquisition!\"",
    cold: "\"We're closed. For inventory. Of the unknowable.\"",
    pastAsk: "How did you save all this?",
    past: "\"A sign on the door: QUARANTINE, ALIEN SPECIMENS. Not one looter came in. People are wonderful.\"",
    secretAsk: "Is the alien real?",
    secretTrust: 3,
    chat: [
      ["What's in here?", "\"A Bigfoot exhibit, a two-headed calf, an alien autopsy, a bug-eating station, and a great deal of nonsense. Browse!\""],
      ["Is Bigfoot real?", "\"I saw something on the Wildwood, in fog, eight feet tall. Then it was gone. You tell me.\""],
    ],
    quests: [["pdx_bigfoot", { ask: "Anything you want found?", pitch: "\"Footprints on the Wildwood Trail! Bring me a cast. Proof!\"", status: "\"The Wildwood Trail, by the creek. A cast!\"", ready: "The keeper gasps and reaches for the cast with trembling hands.", handIn: "I've brought you a cast of the footprint." }]],
    topics: [
      { keywords: ["bigfoot", "footprints", "sasquatch"], says: ["\"Eighteen-inch prints on the Wildwood, in the mud by the creek. 'search' them. Bring me a cast!\""] },
      { keywords: ["alien", "autopsy"], says: ["\"Completely genuine. Recovered in 1953. Don't touch it. It's... fragile.\""] },
    ],
  },
  {
    id: "pdx_warden", name: "the wetland warden", templates: ["pdx_warden"],
    voice: "Quiet, exact, a naturalist's precision. Lists species when nervous. Hates waste.",
    backstory: {
      summary: "Counts and protects the wildlife on Smith and Bybee Wetlands and the lakes beyond.",
      past: ["Was a Metro naturalist leading school groups to see turtles.", "Has kept a daily census of the wetlands for ten years.", "Shot a poacher once. Doesn't talk about it."],
      wants: ["the otters left alone", "the census done every year", "people to see that the wild is coming back"],
      fears: ["the poachers", "the wetlands drying out"],
      secrets: [{ text: "\"The poacher I shot. He was sixteen. I buried him by the lake and I count him in the census, every year. One human. Deceased.\"", trust: 5 }],
      ties: [{ who: "the Rust Gang crossbowmen", how: "hunts them" }, { who: "the Rosarian", how: "shares seeds and news" }],
    },
    hello: ["\"Quietly. The turtles are basking.\"", "The warden lowers their binoculars. \"Hello. Don't step on the nest.\""],
    warm: "\"Ah. Good. Come and see: the otters have pups.\"",
    cold: "\"You're scaring the herons.\"",
    pastAsk: "How long have you watched the wetlands?",
    past: "\"Ten years, every day. Western painted turtles, beavers, otters, herons, eagles. All counted. All coming back.\"",
    secretAsk: "Have you ever had to hurt someone out here?",
    secretTrust: 5,
    chat: [
      ["What lives here?", "\"Painted turtles, beavers, otters, great blue herons, bald eagles, and more frogs than you'd believe. And poachers.\""],
      ["Why count them?", "\"Because if nobody counts, nobody notices when they're gone.\""],
    ],
    quests: [
      ["pdx_wetland_census", { ask: "Can I help with the census?", pitch: "\"Walk the wetlands for me: Kelley Point, the Slough, Oaks Bottom, Sturgeon Lake. Tell me what you see.\"", status: "\"Kelley Point, the Slough, Oaks Bottom, Sturgeon Lake.\"", ready: "The warden opens a notebook to a fresh page.", handIn: "I've surveyed all four." }],
      ["pdx_otter_poachers", { ask: "What about the poachers?", pitch: "\"Rust Gang crossbowmen, killing otters for pelts. They shoot from the reeds. Stop two of them.\"", status: "\"Two crossbowmen. In the reeds, at the tank farm. They shoot first.\"", ready: "The warden looks at the pelts you bring back, and swallows.", handIn: "The poachers are done." }],
    ],
    topics: [
      { keywords: ["otters", "otter", "pelts", "poachers"], says: ["\"The otters came back three years ago. The poachers came back three years and one week ago.\""] },
      { keywords: ["turtles", "turtle"], says: ["\"Western painted turtles. Red bellies. They bask on logs. Leave them be.\""] },
    ],
  },
];

export const PORTLAND_CHARACTERS: Record<string, CharacterDef> = Object.fromEntries(PEOPLE.map((p) => [p.id, person(p)]));

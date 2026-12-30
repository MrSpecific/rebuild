/**
 * More of the people you pass (street-people.ts says how to write one): the trades of the dry plateau, the wet
 * coast and the mountain roads. They came later, so they're only ever put in rooms after everybody else is:
 * giving them a turn at the first pick would change who's standing on corners people already know.
 */
import type { MakePerson, StreetPerson } from "./street-people";

const PLATEAU = /^(or_pendleton|wa_walla_walla|wa_tri_cities|or_mid_columbia|wa_kittitas|bramble_hollow|cedar_vale|reedbank|interstate|oldtown)$/;
const RIVERS = /^(or_pendleton|wa_walla_walla|wa_tri_cities|or_mid_columbia|reedbank|riverside|marsh|interstate|bc_fraser)$/;
const FARMS = /^(or_pendleton|wa_walla_walla|wa_tri_cities|or_mid_columbia|wa_kittitas|bramble_hollow|or_yamhill|or_mid_valley|or_south_valley|or_mount_hood|bc_fraser)$/;
const COAST = /^(wa_olympic_north|wa_olympic_west|wa_grays_harbor|bc_victoria|bc_vancouver|or_\w*coast\w*|or_astoria\w*|or_clatsop\w*)$/;
const MOUNTAINS = /^(or_mount_hood|wa_cascades|wa_kittitas|wa_eastside|cedar_vale|wa_olympic_north|wa_olympic_west|or_mid_valley)$/;
const CANADA = /^(bc_fraser|bc_vancouver|bc_victoria)$/;

export const countryPeople = (make: MakePerson): Record<string, StreetPerson> => ({
  st_ranch_hand: make({
    noun: "ranch hand", words: ["hand", "cowhand"], stats: [16, 14, 13, 15, 11], where: ["road", "settlement", "ruins", "wild"], zones: PLATEAU,
    desc: "Dust to the knees, a coiled rope over one shoulder, and a walk that hasn't noticed the horse is gone.",
    talk: ["\"Have you seen a red heifer? White face, looks like she's thinking of something rude.\"", "\"I'd offer you a chair, but I've been on a horse since four. I may never sit again.\"", "\"Cattle know about weather before you do. They just don't know what to do about it.\"", "\"We lost two miles of fence to the wind. Now it's more of a suggestion.\""],
    idle: ["builds a loop and drops it over a fence post", "whistles for a dog, and looks surprised when one comes", "scrapes a boot on a rock"],
    day: [[5, 11, "looking for a gap in a fence"], [11, 16, "splicing a rope, hat tipped back"], [16, 21, "walking the stiffness out of both legs"], [21, 5, "sitting up with a thermos, listening for cattle"]],
    looks: ["sunburnt", "bow-legged", "dusty", "soft-spoken"], details: ["Three fingers on their right hand are taped together.", "Their belt buckle is for second place.", "There's a calf's bottle sticking out of their coat pocket."],
    asks: [["What happened to your horse?", "\"She's lame. She's resting. I'm the one who's walking, so tell me who's in charge.\"", "\"Traded her for hay to feed the others. I still say good morning to the stall.\"", "\"Nothing. She's behind that rise. She won't come if I look as though I want her to.\""], ["Is it hard work?", "\"It's long. Hard would be over by lunch.\"", "\"Calving is. The rest is mainly standing in the wind and counting.\"", "\"I tried an office once. I kept looking for the gate.\""]],
    more: { inventory: ["rope", "jerky"] },
  }),
  st_wheat_hand: make({
    noun: "harvest hand", words: ["reaper", "harvester"], stats: [15, 14, 12, 16, 10], where: ["road", "settlement", "ruins"], zones: FARMS,
    desc: "A scythe wrapped in sacking, a wet cloth under a hat, and chaff stuck to every inch that sweats.",
    talk: ["\"It goes field to field, and I go with it. By the end, I'll have walked north with the summer.\"", "\"You get paid in the thing you cut. It keeps you honest about how much you cut.\"", "\"The first row is all shoulders. After that, you find out you've got hips.\"", "\"Do you know anybody who'll swap an egg for wheat? I'm so tired of wheat.\""],
    idle: ["picks a wheat beard out of a sleeve", "rolls a shoulder until it clicks", "runs a thumb across a blade, not along it"],
    day: [[4, 11, "tying the last of a row into sheaves"], [11, 15, "lying in a strip of shade with a wet cloth over the eyes, humming"], [15, 21, "peening a blade on a stump"], [21, 4, "sitting against a sack, too tired to lie down"]],
    looks: ["sunburnt", "chaff-covered", "ropy", "cheerful"], details: ["They've drawn a line on their arm for every field this year.", "Their hat's been mended with binding straw.", "One palm's a single long callus."],
    asks: [["Where will you go next?", "\"Wherever it's yellow.\"", "\"Uphill. It ripens later. I've got about nine days before it notices me.\"", "\"Home, if there's work there. There's never work there. That's how I got so good at this.\""], ["What's the trick to it?", "\"Keep it sharp, keep it low, and don't look at how much there is.\"", "\"Swing from your feet. I can't explain that. I couldn't do it, and then one day I could.\"", "\"Somebody singing. If you stop hearing them, you've got ahead, and you should slow down.\""]],
    more: { wield: "brush_billhook", inventory: ["grain", "whetstone"] },
  }),
  st_ditch_rider: make({
    noun: "ditch rider", words: ["irrigator", "rider"], stats: [13, 12, 11, 14, 15], where: ["water", "road", "settlement", "ruins", "wild"], zones: FARMS,
    desc: "A shovel, hip waders and a ring of padlock keys. The notebook in their shirt pocket decides who gets water on Thursday.",
    talk: ["\"Everyone's ditch is fair. It's the neighbor's ditch that's crooked.\"", "\"Six hours each. It isn't much. It's exactly as little as everyone else gets.\"", "\"Somebody moved a board last night. I know who. I'm giving them until noon to have moved it back.\"", "\"You can live next to a person for forty years, and it's a wet carrot that finishes it.\""],
    idle: ["lifts a board an inch and watches the water change its mind", "sorts through a ring of keys", "digs one shovelful out of a ditch and looks happier"],
    day: [[4, 10, "opening gates along a ditch, one board at a time"], [10, 16, "hearing both sides of something about water"], [16, 21, "shoveling silt"], [21, 4, "walking the ditch with a shaded lamp, checking for moved boards"]],
    looks: ["mud-splashed", "patient", "stern", "leather-faced"], details: ["There's a dent in the shovel that's roughly the shape of somebody's gatepost.", "Two of the keys have been marked with red paint.", "They've written 'be kind' on the front of the notebook, and underlined it hard."],
    asks: [["What if there isn't enough water?", "\"Then I halve it, and everybody hates me the same amount. That's the job.\"", "\"Seed crops first, then gardens. Then the lawn of the man who still has a lawn. He's on my list.\"", "\"I knock on doors before it runs short, not after. They still shout, but they shout sitting down.\""], ["Do people steal it?", "\"Not steal. 'Borrow the end of somebody's turn.' I've heard it put about nine ways.\"", "\"One did, for a sick cow. I wrote down that the gate had slipped.\"", "\"Yes, and I would too, if I were watching something die. So I try to get there first.\""]],
    more: { wield: "shovel", inventory: ["padlock", "note"] },
  }),
  st_well_digger: make({
    noun: "well digger", words: ["digger"], stats: [18, 17, 9, 16, 11], where: ["settlement", "ruins", "road", "wild"], zones: PLATEAU,
    desc: "Clay up to the elbows, a bucket on a windlass rope, and a candle in a jar. They blink at the daylight as if it had been switched on without warning.",
    talk: ["\"If the candle goes out, so do you. That's the entire safety manual.\"", "\"It's cool down there. In August, people offer to help.\"", "\"Forty feet of nothing, and then your boots are wet. You'll never hear anybody so pleased about wet boots.\"", "\"I don't hold with dowsing. I also don't dig where the dowser says not to.\""],
    idle: ["drops a pebble and counts", "relights a candle in a jar", "knocks a plug of clay out of a boot"],
    day: [[6, 12, "hauling up a bucket of clay, hand over hand"], [12, 17, "stacking stones to line a well"], [17, 21, "lying flat and looking down a hole"], [21, 6, "sitting on a coil of rope beside a covered hole"]],
    looks: ["clay-caked", "squinting", "enormous", "slow-moving"], details: ["They've tied a bell to their ankle.", "There's a stripe of white hair where a stone hit them.", "They keep one hand on the nearest wall, even out here."],
    asks: [["Aren't you frightened down there?", "\"Not of the dark. Of the person holding the rope having a good idea.\"", "\"I sing. If they can't hear me, they pull. I've been pulled up twice for forgetting the words.\"", "\"Yes. It's a sensible place to be frightened.\""], ["How do you know where to dig?", "\"Look for the willow that's no business being there.\"", "\"Ask the oldest person where it's always muddy.\"", "\"You don't. You charge by the foot, and you tell them that first.\""]],
    npc: { threatResponse: "retaliate" }, more: { wield: "entrenching_tool", inventory: ["rope", "jar_lamp"] },
  }),
  st_sheepherder: make({
    noun: "sheepherder", words: ["shepherd", "herder"], stats: [13, 11, 13, 16, 14], where: ["wild", "road", "ruins"], zones: /^(or_pendleton|wa_walla_walla|wa_tri_cities|or_mid_columbia|wa_kittitas|cedar_vale|interstate)$/,
    desc: "A long coat, a long stick and a long look. The dog beside them has already decided about you and is waiting for the paperwork.",
    talk: ["\"You're the first person I've talked to since the new moon. If I go on a bit, that's why.\"", "\"They aren't stupid. They've got one idea, and all have it at the same time.\"", "\"The dog does the work. I'm only here because she can't open gates.\"", "\"There's a coyote up there I've known for five years. We each think the other one's losing.\""],
    idle: ["says something to the dog that's clearly the end of a longer conversation", "counts under their breath, in pairs", "picks burrs out of a dog's ear"],
    day: [[4, 10, "watching a flock move over the hill like a cloud's shadow"], [10, 16, "carving a stick with a small knife"], [16, 21, "counting sheep, wide awake"], [21, 4, "sitting by a very small fire with a dog across both feet"]],
    looks: ["weathered", "quiet", "wind-burnt", "faraway-looking"], details: ["They've cut names into the stick, and all of them are dogs.", "There's a harmonica in their top pocket, and lanolin on everything.", "They turn their whole body to look at you, the way sheep do."],
    asks: [["Don't you get lonely?", "\"In towns.\"", "\"I did the first year. Then I got a better dog.\"", "\"At shearing, when everybody comes, and then they all go home again. The rest of the time it doesn't come up.\""], ["What do you think about out there?", "\"Sheep, mainly. I know how that sounds.\"", "\"A woman who sold me a hat. That was eleven years ago. I've worked out what I should've said.\"", "\"Whether it's got quieter, or I have.\""]],
    more: { wield: "quarterstaff", inventory: ["wool_beanie", "harmonica"] },
  }),
  st_barge_hand: make({
    noun: "barge hand", words: ["deckhand", "bargee"], stats: [16, 15, 12, 15, 11], where: ["water", "road", "settlement", "ruins"], zones: RIVERS,
    desc: "Bare feet, tarry trousers and a boat hook used as a walking stick. They stand on the ground as if they're waiting for it to do something.",
    talk: ["\"Down's a week, and up's a month. You want to be friends with everybody by the end of down.\"", "\"Never step between a boat and a dock. That's how you tell the old ones. We've got all our feet.\"", "\"We carry wheat one way and gossip both.\"", "\"I can't sleep on land. It just sits there.\""],
    idle: ["coils a line without looking at it", "sways, very slightly, on solid ground", "spits over a rail that isn't there"],
    day: [[5, 12, "sculling a bucket of tar over a seam"], [12, 17, "asking who's got freight going down"], [17, 22, "splicing an eye in a rope as thick as a wrist"], [22, 5, "watching a mooring line go slack and tight"]],
    looks: ["tar-stained", "barefoot", "gold-toothed", "rolling-gaited"], details: ["There's a fish tattooed on one foot, and a rooster on the other, for not drowning.", "They've a knife on a lanyard, and the lanyard's prettier than the knife.", "They've been wearing the same rope bracelet so long it's part of them."],
    asks: [["What's it like on the river?", "\"Slow, until it isn't. Then you're very busy for forty seconds.\"", "\"You see the backs of all the towns. People hang their washing on that side. It's friendlier.\"", "\"The wind comes up at two. You can set your lunch by it.\""], ["What do you carry?", "\"Grain, salt, onions. A cow, who got off at every landing and had to be talked back on.\"", "\"Whatever's paid for. We look in the crates, though. The captain's got a list of things she won't.\"", "\"People, sometimes, who don't want to use the road. We don't write those down.\""]],
    npc: { threatResponse: "retaliate" }, more: { wield: "quarterstaff", inventory: ["rope", "smoked_fish_pot"] },
  }),
  st_orchard_picker: make({
    noun: "fruit picker", words: ["picker", "orchard hand"], stats: [12, 11, 15, 13, 12], where: ["settlement", "road", "ruins"], zones: FARMS,
    desc: "A canvas picking bag on the front, a three-legged ladder on the back, and juice to the elbows. They're chewing.",
    talk: ["\"You're allowed to eat what's bruised. I'm quite a clumsy picker.\"", "\"Twist, don't pull. You leave the bud, and it gives you another one next year. I think about that with people, too.\"", "\"Three legs on the ladder. Four legs is for people who've got flat ground.\"", "\"The top of the tree always has the best ones. Whoever designed that was having a laugh.\""],
    idle: ["takes an apple out of a pocket, looks at it, and puts it in a different pocket", "swings a ladder round and just misses somebody", "shines a pear on a sleeve"],
    day: [[5, 12, "up a three-legged ladder with a bag on, singing"], [12, 16, "sorting fruit into eating, keeping and cider"], [16, 21, "washing sticky arms in a trough"], [21, 5, "playing cards for cherry stones"]],
    looks: ["sticky-fingered", "freckled", "quick", "sun-browned"], details: ["There are leaves in their hair, from more than one sort of tree.", "They're wearing cherries over both ears.", "Wasps seem to follow them about, fondly."],
    asks: [["What's your favorite to pick?", "\"Cherries. Your hands are full before you've had time to think.\"", "\"Pears. You take them hard, and they finish the job in the dark. I like something that doesn't need watching.\"", "\"Anything that doesn't have wasps in it. So, nothing.\""], ["Do you get tired of fruit?", "\"I dream about cheese.\"", "\"Every October, I swear I'll never look at an apple. By Christmas, I'd fight you for one.\"", "\"No. Isn't that awful? I've been waiting to.\""]],
    more: { inventory: ["apple", "apple", "gathering_basket"] },
  }),
  st_clam_digger: make({
    noun: "clam digger", words: ["digger", "clammer"], stats: [13, 12, 13, 14, 12], where: ["water", "wild", "settlement", "road", "ruins"], zones: COAST,
    desc: "Rolled trousers, blue feet, a narrow shovel and a bucket that squirts now and then.",
    talk: ["\"You look for the dimple. Then you've got about four seconds to be cleverer than a clam.\"", "\"I've been outrun by a clam. It isn't talked about enough.\"", "\"If the water's gone red or it's a warm month, leave them be. That's not superstition. That's my cousin.\"", "\"Low tide's at an awful hour. It always is. The moon doesn't have a job.\""],
    idle: ["stamps, and studies the sand", "tips the water out of one boot, then the other boot, then the first boot again", "talks into a bucket"],
    day: [[3, 9, "walking the low-tide line, stamping"], [9, 14, "rinsing a bucket of clams for the third time"], [14, 20, "mending a boot with something that isn't working"], [20, 3, "sitting with both feet as near to a fire as they'll go"]],
    looks: ["blue-footed", "salt-crusted", "crouching", "wind-chapped"], details: ["Their shovel's handle has notches for good tides.", "There's a clam attached to their cuff. They know about it.", "Both their boots are lefts."],
    asks: [["How do you catch them?", "\"Dig on the sea side. They go down and out. They all think they've invented it.\"", "\"Arm in to the shoulder, cheek on the sand. You'll get a wave in the ear. That's how you know you're doing it right.\"", "\"Quickly.\""], ["What's the best way to eat them?", "\"Hot, and sitting down.\"", "\"Potato, onion, milk if you've got it. If you've got milk, I'll bring the clams.\"", "\"I sell mine. I can't look at them. Don't tell the bucket.\""]],
    more: { wield: "shovel", inventory: ["razor_clams", "razor_clams", "sea_salt"] },
  }),
  st_shake_splitter: make({
    noun: "shake splitter", words: ["splitter", "shingle maker"], stats: [17, 16, 11, 15, 11], where: ["wild", "settlement", "road", "ruins"], zones: /^(wa_olympic_north|wa_olympic_west|wa_grays_harbor|wa_cascades|bc_victoria|or_mount_hood)$/,
    desc: "Cedar dust in every crease, a mallet, and a blade like a door hinge with ambitions. You can smell them from here. It's lovely.",
    talk: ["\"Listen to it. Good cedar rings, and then it just opens. I could do this till I die, and it'll likely be the back that does it.\"", "\"I only take what's already down. There's a log up there that fell before my grandmother was born, and it's sound as a bell.\"", "\"A roof's a promise about forty years long. I like making those.\"", "\"No nails left? Fine. Wooden pegs. The rain can't tell.\""],
    idle: ["taps a block, turns it a quarter, and taps again", "stands a shake on its edge and squints down it", "smells a fresh split with their eyes shut"],
    day: [[6, 12, "splitting cedar with a mallet and a long blade"], [12, 17, "stacking shakes in a crisscross to dry"], [17, 21, "shaving wooden pegs by the handful"], [21, 6, "sitting under a very good roof, listening to the rain not get in"]],
    looks: ["sawdusted", "sweet-smelling", "thick-wristed", "contented"], details: ["Their left thumb is flat, and they hold it up when they tell you to be careful.", "There's a cedar shaving behind one ear, where a pencil would go.", "Their hat is shingled. They're very serious about it."],
    asks: [["How long does a cedar roof last?", "\"Longer than the people who argued about the price.\"", "\"Forty years on the north side. Moss gets the rest, but it's slow and it's polite.\"", "\"Depends who's under it. Empty ones go first. I don't know why. I think a roof likes the heat.\""], ["Where do you get the wood?", "\"Windfall. You walk about after a storm, trying to look sorry.\"", "\"Old stumps, higher than your head. They left the best part, because it was a nuisance. Imagine.\"", "\"The river brings it. I've got an arrangement with the river.\""]],
    npc: { threatResponse: "retaliate" }, more: { wield: "hatchet", inventory: ["firewood", "firewood"] },
  }),
  st_packer: make({
    noun: "mountain packer", words: ["packer", "porter"], stats: [16, 15, 11, 18, 12], where: ["road", "wild", "settlement", "ruins"], zones: MOUNTAINS,
    desc: "A pack frame taller than they are, with a stove lashed to the top of it. All you can see of them is knees, a smile and two walking sticks.",
    talk: ["\"Don't ask me to sit down. It's not the sitting I mind.\"", "\"It's a hundred and ten pounds. The stove's sixty. The rest is people saying 'since you're going that way'.\"", "\"Short steps. If you can talk, you're going the right speed. If you can sing, you're showing off.\"", "\"There's a rock at the halfway point that's exactly the height of my pack. I love that rock. I've told it so.\""],
    idle: ["leans the pack on a wall without taking it off", "shifts something on their back that goes clank", "eats a spoonful of peanut butter in a businesslike way"],
    day: [[4, 11, "setting off with a stove on their back"], [11, 16, "resting on two sticks, still standing"], [16, 21, "rubbing both knees with something that smells of mint"], [21, 4, "retying a load by the light of a headlamp"]],
    looks: ["big-calved", "wind-burnt", "unhurried", "steaming"], details: ["They've got two dents in their shoulders you could set a cup in.", "A tiny bell on the pack tells the bears they're coming.", "They have sewn a pillowcase onto their forehead strap. It has ducks on it."],
    asks: [["What's the strangest thing you've carried?", "\"A grandfather clock. It struck four, on a ledge. I nearly went over.\"", "\"A bride. She'd turned her ankle. She was lighter than the stove, and she knew more songs.\"", "\"An empty box. The fellow paid the full price. He said to be careful with it. I was.\""], ["How are the high roads?", "\"There's a time of day for them. Be up by dawn, and be down by the time you think of lunch.\"", "\"Better on foot than on wheels. Nobody's ever had to push me out of a ditch. Well. Once.\"", "\"Ask me when I've come down. I only ever look at my feet.\""]],
    more: { inventory: ["peanut_butter", "rope", "trail_mix"] },
  }),
  st_line_waiter: make({
    noun: "newcomer", words: ["refugee", "arrival"], stats: [11, 10, 11, 13, 13], where: ["settlement", "road", "ruins", "water"], zones: CANADA,
    desc: "One suitcase, one good coat, and a paper number pinned on straight. They've got the look of somebody who has been polite for nine days running.",
    talk: ["\"They gave us soup, and nobody asked what for. I keep waiting for somebody to ask.\"", "\"I'm four hundred and twelve. My sister's four hundred and thirteen. We held hands, so they'd be next to each other.\"", "\"I practiced what to say at the border for a week. He said, 'You must be cold.' I'd forgotten all of it by then.\"", "\"Do you know if the word is 'washroom'? I'd like to get it right.\""],
    idle: ["touches the number on their coat, to see if it's still there", "folds a blanket back along the exact same creases", "looks south, and then finds something to do with their hands"],
    day: [[7, 12, "standing in a line, and letting somebody go ahead"], [12, 17, "reading a noticeboard from top to bottom"], [17, 21, "helping to carry pots, without being asked"], [21, 7, "sitting on a suitcase, awake"]],
    looks: ["tired-eyed", "carefully dressed", "thin", "hopeful"], details: ["There's a house key on a ribbon round their neck.", "They've polished their shoes with something that wasn't polish.", "They're holding a child's drawing, rolled up in a rubber band."],
    asks: [["Where did you come from?", "\"South. I used to say the name of the town, and people would say, 'Oh, I'm sorry.' So now I say south.\"", "\"A yellow house. It's easier to miss a house.\"", "\"Six weeks away, on foot. It used to be a nice weekend.\""], ["What will you do now?", "\"I fixed teeth. They've asked if I would mind fixing teeth! I cried on the man's clipboard.\"", "\"Sleep. Then I'd like to be of some use to somebody. In that order.\"", "\"Wait for my brother. He was going to be a day behind us.\""]],
    npc: { moralCode: "peaceful" }, more: { inventory: ["wool_blanket", "note"] },
  }),
  st_runaway_guard: make({
    noun: "runaway soldier", words: ["runaway", "deserter"], stats: [15, 13, 14, 14, 12], where: ["wild", "ruins", "road"], zones: /^(or_pendleton|wa_walla_walla|wa_tri_cities|or_mid_columbia|wa_kittitas|interstate|wa_cascades|wa_eastside)$/, named: 0.35,
    desc: "Army trousers dyed brown, badly, and a paler patch on the sleeve where something's been unpicked. They saw you first.",
    talk: ["\"I'm a farmhand. Which farm? The... there's a farm.\"", "\"If anyone in a clean truck asks, you saw a farmhand.\"", "\"I didn't run. I went out on a detail, and I kept going. It's a different sort of walking.\"", "\"They fed me. I want to be fair about that. They fed me, and then they told me what it was for.\""],
    idle: ["stands to attention, notices, and slouches", "listens for an engine", "rubs the paler patch on their sleeve"],
    day: [[5, 9, "looking at the road from behind something"], [9, 17, "keeping off the skyline"], [17, 21, "heating a can without letting it smoke"], [21, 5, "sitting with their back to a wall and their boots on"]],
    looks: ["watchful", "young", "crop-haired", "straight-backed"], details: ["Their boots are far too good, and they've tried to scuff them.", "They still make a bed with square corners, even if it's a tarp.", "They've a letter with the return address torn off."],
    asks: [["Why did you leave?", "\"They told us to load people onto a truck. One of them had taught me to read.\"", "\"I asked a question. The sergeant said, 'You don't want to be someone who asks.' I thought about it, and I did.\"", "\"I was on the gate. I kept looking at the outside of it.\""], ["Are they looking for you?", "\"I hope so. I'd hate to have been this careful for nothing.\"", "\"My friends are. That's what makes it bad. They'd bring me a sandwich, and then they'd take me back.\"", "\"They send somebody once a month. I left them a note to say I was fine. That was stupid.\""]],
    npc: { temper: "defensive", threatResponse: "flee", moralCode: "honorable", personality: { bravery: 0.4, sociability: 0.35 } }, more: { wield: "knife", inventory: ["ration_pack", "gauze_roll"] },
  }),
  st_rustler: make({
    noun: "cattle rustler", words: ["rustler", "thief"], stats: [16, 14, 13, 14, 11], where: ["wild", "road", "ruins"], zones: PLATEAU, named: 0.3,
    desc: "Someone else's rope, someone else's brand on the saddlebag, and a rifle scabbard with an axe handle in it. They're smiling. It isn't about you.",
    talk: ["\"You didn't see any cows. I didn't see any you.\"", "\"That's a good pack. It looks heavy. Let me help you with how heavy it is.\"", "\"I had a herd. Two hundred head, and a bank. So I look at it as rounding up.\"", "\"Stand still a second. You're worth less than a steer, but you're so much easier to carry.\""],
    idle: ["looks along the horizon in both directions", "rubs mud over a brand", "tests a knot with a hard, quick pull"],
    day: [[6, 18, "keeping low, below the ridge"], [18, 6, "leading something reluctant through the dark"]],
    looks: ["lean", "scar-lipped", "smiling", "wind-burnt"], details: ["They're wearing four belts, and the buckles have four different initials.", "Their hat has a bullet hole, and they've put a flower in it."],
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", personality: { bravery: 0.5, greed: 0.85, aggression: 0.6 } }, more: { wield: "oak_cudgel", inventory: ["rope", "jerky", "raw_meat"] },
  }),
});

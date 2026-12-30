/**
 * The people you pass: trades and types rather than particular persons. Each spawn gets its own
 * looks, perhaps a name, one telling detail and a past (variety.ts, dialog.ts), so two chimney
 * sweeps on two corners aren't the same sweep.
 *
 * Writing one:
 * - `talk` needs at least four lines, quoted. They may be said in any town, so name no real place.
 * - `asks` are things only this sort of person gets asked: the question, then answers. Different
 *   people give different ones.
 * - `day` finishes "a tall sweep is here, ..." and covers all 24 hours. No "he" or "she" in it.
 * - `where` is the ground they keep to; `zones` narrows it to parts of the world.
 */
import type { Template } from "./content";
import type { EncounterHabitat } from "./npc-expansion";
import { countryPeople } from "./street-people-country";
import type { RoutinePart } from "./types";
import type { VarietyTable } from "./variety";

export interface StreetPerson {
  template: Template;
  variety: VarietyTable;
  where: EncounterHabitat[];
  /** Zone ids they keep to. Left out: anywhere. */
  zones?: RegExp;
}

type Npc = NonNullable<Template["npc"]>;
export interface Sketch {
  noun: string;
  words?: string[];
  desc: string;
  /** hp, str, agi, end, wits */
  stats: [number, number, number, number, number];
  talk: string[];
  idle: string[];
  day: [from: number, to: number, ...doing: string[]][];
  asks?: NonNullable<Template["asks"]>;
  looks: string[];
  details: string[];
  where: EncounterHabitat[];
  zones?: RegExp;
  named?: number;
  npc?: Partial<Npc>;
  more?: Partial<Template>;
}

/** Given names for people met on the road. */
export const STREET_NAMES = [
  "Abel", "Adaora", "Agnieszka", "Aiko", "Alma", "Amara", "Anders", "Anjali", "Arlo", "Asha", "Aurelio", "Bao", "Beatriz", "Birdie", "Boyd", "Calla", "Carmen", "Cedric", "Chidi", "Clem",
  "Dalia", "Danh", "Delphine", "Desta", "Dov", "Eamon", "Edda", "Elias", "Esperanza", "Fatima", "Fern", "Florencio", "Freya", "Ganesh", "Gita", "Goran", "Greta", "Hamid", "Hana", "Hettie",
  "Hiroshi", "Ignacio", "Imani", "Ines", "Iskra", "Jamal", "Jericho", "Jo", "Kahlil", "Kai", "Katya", "Keoni", "Kwame", "Lale", "Leilani", "Linh", "Lorne", "Luz", "Mabel", "Malik",
  "Marisol", "Mateo", "Mei", "Milos", "Minh", "Moira", "Nadia", "Nikhil", "Nils", "Nkechi", "Odell", "Olena", "Omar", "Paloma", "Pearl", "Perpetua", "Priti", "Rafa", "Rosalie", "Rufus",
  "Saoirse", "Selim", "Shirin", "Sione", "Sofia", "Sunita", "Tadeo", "Takoda", "Talia", "Thaddeus", "Thu", "Tomas", "Uma", "Viola", "Wendell", "Xiomara", "Yara", "Yosef", "Zeb", "Zora",
];

const BUILD = ["tall", "short", "stocky", "wiry", "lanky", "slight", "broad-shouldered", "round-faced", "long-legged", "stooped", "raw-boned", "barrel-chested"];

export type MakePerson = (d: Sketch) => StreetPerson;
const make: MakePerson = (d) => {
  const [hp, str, agi, end, wits] = d.stats;
  const day: RoutinePart[] = d.day.map(([from, to, ...doing]) => ({ from, to, doing }));
  const last = d.noun.split(" ").pop()!;
  const hostile = d.npc?.temper === "aggressive";
  return {
    template: {
      kind: "npc", name: `${/^[aeiou]/i.test(d.noun) ? "an" : "a"} ${d.noun}`, keywords: [...new Set([d.noun.toLowerCase(), last.toLowerCase(), ...(d.words ?? [])])],
      desc: d.desc, stats: { hp, maxHp: hp, str, agi, end, wits },
      npc: { temper: "passive", role: "survivor", moralCode: "pragmatic", threatResponse: hostile ? undefined : "flee", talk: d.talk, idle: d.idle, day, ...d.npc },
      ...(d.asks ? { asks: d.asks } : {}),
      ...d.more,
    },
    variety: { noun: d.noun, looks: [BUILD, d.looks], namedChance: d.named ?? 0.7, names: STREET_NAMES, details: d.details },
    where: d.where,
    ...(d.zones ? { zones: d.zones } : {}),
  };
};

export const STREET_PEOPLE: Record<string, StreetPerson> = {
  st_rag_picker: make({
    noun: "rag picker", words: ["picker"], stats: [12, 10, 13, 12, 13], where: ["ruins", "settlement", "road"],
    desc: "A sack over one shoulder, a hooked stick, and eyes that go along the gutter ahead of the rest of them.",
    talk: ["\"I sort by what the cloth can still do. A worn sleeve might make a decent patch.\"", "\"I never take a thing off a line. Off the ground, that's different. The ground's given up on it.\"", "\"You'd weep if you knew what people drop when they run.\"", "\"Found a wedding dress in a storm drain. It's bandages now. It's done more good.\""],
    idle: ["turns something over with the hooked stick", "wrings out a rag and sniffs it", "stuffs a sleeve into the sack, then the rest of the shirt"],
    day: [[6, 12, "working along the gutter with a hooked stick"], [12, 18, "sorting rags into wool, cotton and don't-ask"], [18, 22, "washing rags in a bucket"], [22, 6, "sitting up on a very soft sack"]],
    looks: ["ragged", "sharp-eyed", "whistling", "grey-haired", "gap-toothed"], details: ["Every patch on their coat is from a different flag.", "They've got nine buttons down their front and no two match.", "There's a child's mitten pinned to their hat."],
    asks: [["What's the best thing you ever found?", "\"A whole quilt. I gave it back. She was sat ten feet from it, crying, and she hadn't thought to look behind her.\"", "\"A left boot. And then, two years on, and I swear this is true, the right.\"", "\"My own hat. I'd not noticed it was gone.\""], ["Who buys rags?", "\"Medics, mostly. Papermakers. Mothers, with small ones.\"", "\"Anyone with a leaky window. That's anyone.\"", "\"Some pay, some swap. It depends what they need and what they can spare.\""]],
    more: { inventory: ["rag", "rag", "rag"] },
  }),
  st_water_carrier: make({
    noun: "water carrier", words: ["carrier"], stats: [16, 15, 10, 17, 11], where: ["settlement", "road", "water"],
    desc: "A yoke across the shoulders, a full can at each end, and a way of walking that doesn't spill a drop.",
    talk: ["\"I want to know where water came from and how it was treated before I carry it for anyone.\"", "\"It's eight pounds a gallon. After a mile it's eight pounds a pint.\"", "\"The stairs people pay double. The top-floor people I just shout up to.\"", "\"If it's clear and it smells of nothing, boil it anyway. That's how it gets you.\""],
    idle: ["shifts the yoke from one sore place to the other", "dips a finger in, tastes it, nods", "sets both cans down at exactly the same time"],
    day: [[5, 11, "going door to door under a yoke with two full cans"], [11, 16, "resting the cans on a wall, and not sitting down, because getting up's the hard part"], [16, 21, "on the last round of the day, with one can empty and the other slopping"], [21, 5, "tending a pot of water coming to the boil"]],
    looks: ["sunburnt", "strong-backed", "patient", "red-handed"], details: ["Someone's painted a fish on each can.", "The yoke has been carved, along its whole length, with initials.", "One of their shoulders is a good inch lower than the other."],
    asks: [["What do you check before filling up?", "\"The source, the treatment, and whether the container's clean. Missing one of those can undo the rest.\"", "\"What's been kept in the container before. I won't use one that held something I can't identify.\"", "\"Whether I can carry it back safely. I need a place to put the cans down before lifting them.\""], ["Doesn't it hurt?", "\"Only when I put it down.\"", "\"I used to pay a gym for this.\"", "\"I hum. There's a hum that's the same length as the hill.\""]],
    more: { inventory: ["water_bottle", "water_bottle"] },
  }),
  st_sweep: make({
    noun: "chimney sweep", words: ["sweep"], stats: [11, 10, 16, 12, 12], where: ["settlement", "road"],
    desc: "Black from hat to heel, with two very white eyes and a bundle of brushes. There's a clean stripe on their neck where a scarf was.",
    talk: ["\"If it's roaring, it's too late to call me. Call anybody else.\"", "\"Everybody's gone back to burning wood, and nobody's gone back to cleaning up after it.\"", "\"Birds' nests, mostly. A bat. One time a Santa.\"", "\"I ask what people burn before I start. Different fuels leave different messes.\""],
    idle: ["bangs a brush on a wall and disappears for a second", "looks at a roofline the way other people look at a menu", "wipes their face, making it worse"],
    day: [[7, 13, "on somebody's roof, singing down the pot"], [13, 18, "shaking out a sack of soot well downwind"], [18, 22, "washing one hand with the other, to not much effect"], [22, 7, "leaning on a warm chimney breast with a mug"]],
    looks: ["soot-black", "nimble", "singing", "bandy-legged"], details: ["There's a silver whistle on a string round their neck, spotless.", "Their top hat has a hinge.", "Black fingerprints overlap on the handles of their brushes."],
    asks: [["Isn't it dangerous?", "\"It's not the falling. It's the ones who light it while you're up there.\"", "\"Roofs are honest. It's ladders I don't trust.\"", "\"I've stuck twice. You breathe out and you think about soup.\""], ["Is it true you're lucky?", "\"Shake my hand and see. There. Now you're lucky and filthy.\"", "\"Ask my last partner. No, don't.\"", "\"I'm still here. It's either luck or nobody's looked up.\""]],
  }),
  st_letter_writer: make({
    noun: "letter writer", words: ["writer", "scribe"], stats: [10, 8, 10, 10, 17], where: ["settlement"],
    desc: "A lap desk, a good pen, and a second stool set out for whoever needs something said.",
    talk: ["\"You tell me what you mean, and I'll tell you what to say.\"", "\"Half of them have nowhere to send it. We write it all the same. We do the address last.\"", "\"Love letters are easy. It's apologies that take the paper.\"", "\"I don't repeat what I write. I will say that spelling is a mercy.\""],
    idle: ["sharpens a pen with a tiny knife", "blots a page and looks tactfully away", "crosses out a word, and puts it back"],
    day: [[8, 13, "taking down a letter from somebody who keeps stopping"], [13, 18, "reading a letter aloud to the person it's for"], [18, 22, "ruling lines on the backs of old bills"], [22, 8, "copying something out fair, by one candle"]],
    looks: ["neat", "ink-stained", "soft-spoken", "bespectacled"], details: ["The second stool is much more worn than the first.", "They've a bundle of letters tied in black, and another tied in red, and the red one's thinner.", "There's a clean handkerchief on the desk, folded, on your side."],
    asks: [["What do people write?", "\"'I'm all right.' Then they stop. Then it's four pages.\"", "\"Recipes, if they can't say the other thing.\"", "\"One man comes each week and writes to his dog. I put 'Dear Sir'.\""], ["Do they ever get answers?", "\"I had one. It took two years. It said 'Thursday'. She knew what it meant, and she ran.\"", "\"Sometimes I write those as well. God forgive me.\"", "\"It isn't really what the letter's for.\""]],
    more: { inventory: ["paper", "paper", "charcoal_pencil"] },
  }),
  st_messenger: make({
    noun: "bicycle messenger", words: ["messenger", "cyclist", "biker"], stats: [13, 10, 17, 16, 12], where: ["road", "settlement"],
    desc: "One foot on a pedal, a bag across the back, calves like bowling pins. They're already leaning toward wherever's next.",
    talk: ["\"Can't stop. I've stopped. What?\"", "\"Everybody thinks I'm fast. I'm not fast. I just don't hang about.\"", "\"Glass on the downhill. There's always glass on the downhill.\"", "\"No, I don't read them. I can feel when they're bad, though. They're lighter.\""],
    idle: ["balances, both feet up, not going anywhere", "spins a pedal backward", "checks a tire with a thumb"],
    day: [[6, 12, "weaving round the potholes, standing on the pedals"], [12, 19, "patching a tire with the wheel between their knees", "drinking something straight down, still astride the bike"], [19, 6, "coasting along slowly with a lamp made from a jar"]],
    looks: ["quick", "mud-spattered", "lean-faced", "restless"], details: ["The bike has a name painted on it: MOTHER.", "Their front teeth are both chipped, evenly.", "There's a playing card in the spokes, and it's the queen."],
    asks: [["What's in the bag?", "\"A tooth, a map, and an apology. I'm not being poetic.\"", "\"Somebody's keys. She wants him to have them. I don't ask.\"", "\"Bread. It's always bread. Nobody writes songs about it.\""], ["What are the roads like?", "\"Every road's fine till about the second bend.\"", "\"Watch for wire. Neck height. If you see one string, there's a second.\"", "\"Good. Empty. I shouldn't like that as much as I do.\""]],
    npc: { personality: { bravery: 0.6, wanderlust: 1, sociability: 0.6 } }, more: { inventory: ["note"] },
  }),
  st_lamplighter: make({
    noun: "lamplighter", words: ["lighter"], stats: [12, 10, 13, 12, 13], where: ["settlement", "road"],
    desc: "A long pole with a hook at one end and a flame at the other, and a can of something that sloshes.",
    talk: ["\"One lamp every other corner. People'll walk from one to the next. They won't walk through three dark ones.\"", "\"Kids put them out, for a bet. I put them on again. It's a sort of conversation.\"", "\"There's one house always leaves me a drink on the step. I light that one first.\"", "\"You get to know a street by who looks out when it comes on.\""],
    idle: ["trims a wick with two black fingers", "looks up at the sky to see how long there is", "hooks a lamp down, wipes it, and hooks it up again"],
    day: [[7, 16, "cleaning soot out of a row of jam-jar lamps"], [16, 21, "going from lamp to lamp with a pole and a flame"], [21, 7, "walking the round again to see which have gone out"]],
    looks: ["long-armed", "thoughtful", "singed", "quiet"], details: ["Their eyebrows are both, very slightly, shorter than they should be.", "They wear a small mirror on their chest that throws the light about.", "Their pole's notched, close together, all the way up."],
    asks: [["Who pays you?", "\"The ones who've got something put it in the can. The ones who haven't stand under it.\"", "\"A widow and a card game, chiefly.\"", "\"Nobody. I started because I kept walking into the same post.\""], ["What do you burn?", "\"Anything that was ever a fish or a chip.\"", "\"Lamp oil if I'm rich. Candle ends if I'm not. It's candle ends.\"", "\"Don't lean in. You'll know.\""]],
    more: { inventory: ["lamp_wick", "matches"] },
  }),
  st_lot_gardener: make({
    noun: "lot gardener", words: ["gardener", "grower"], stats: [14, 12, 11, 15, 13], where: ["settlement", "ruins"],
    desc: "Knees black with soil and a trowel worn to a spoon. There's a square of parking lot behind them with the asphalt peeled back and something green in it.",
    talk: ["\"It was space forty-one. It's leeks.\"", "\"You can't rush it, you can't rob it, and you can't argue with it. It's the best company I've had.\"", "\"Slugs. I survived everything, and it's going to be slugs.\"", "\"Take a couple. No, the ones at the back; the front ones are for looking at.\""],
    idle: ["crumbles some dirt and smells it", "flicks a slug a surprisingly long way", "props up a stem with half a car aerial"],
    day: [[6, 12, "on their knees in a square of dug-up asphalt"], [12, 17, "carrying soil in a hubcap"], [17, 21, "watering leeks from a coffee can with holes in it"], [21, 6, "sitting beside a vegetable bed with a stick across their knees"]],
    looks: ["sun-browned", "muddy", "stubborn-looking", "grey-haired"], details: ["Seeds are sewn into their hem; you can see the bumps.", "They've got a bean plant growing up one bootlace. It may be deliberate.", "There's a parking ticket pinned to their hat, dated the last day."],
    asks: [["What grows here?", "\"What wants to. I've stopped having opinions.\"", "\"Kale. God help us. Kale.\"", "\"Potatoes, under tires. You take one off and it's like opening a present from someone sensible.\""], ["Do people steal from it?", "\"One did. So I left a trowel out. Now there's two of us.\"", "\"At night. I leave the wonky ones on the wall, and they leave the good ones alone. We've never spoken.\"", "\"Rabbits, mainly. I steal the rabbits.\""]],
    npc: { baseOpinion: 10, moralCode: "peaceful" }, more: { inventory: ["carrot", "onion", "hand_trowel"] },
  }),
  st_egg_seller: make({
    noun: "egg seller", words: ["seller", "eggs"], stats: [11, 9, 11, 11, 13], where: ["settlement"],
    desc: "A basket lined with straw is held out level in front of them, as if it were a sleeping child. A hen looks out of their coat.",
    talk: ["\"Fresh today. I was there.\"", "\"Don't jog me. I'm holding eleven breakfasts.\"", "\"She lays better when there's music. She doesn't like brass.\"", "\"Brown or white? It's the same egg. It's only manners.\""],
    idle: ["holds an egg up to the light", "says something reassuring to their coat", "counts the basket, frowns, and looks at the hen"],
    day: [[5, 9, "going round the nests with a basket"], [9, 17, "calling eggs, with a hen looking out of their coat"], [17, 21, "scattering peelings and doing a headcount"], [21, 5, "sitting outside a henhouse with a lantern and a saucepan lid"]],
    looks: ["feathery", "careful", "rosy", "plump"], details: ["There's straw in their hair, and a feather, and they've plainly stopped fighting it.", "The hen's wearing a very small knitted vest.", "They walk as though every floor might be wet."],
    asks: [["What's the hen's name?", "\"Dinner. It's an incentive.\"", "\"Lorraine. After my sister. Same expression.\"", "\"Oh, I don't name them. That's Margaret.\""], ["How do you stop foxes?", "\"I don't sleep.\"", "\"A goose. The goose's worse than the fox.\"", "\"I leave out one egg. He takes it and goes. It's called a tax.\""]],
    npc: { role: "trader" }, more: { inventory: ["egg", "egg"], attrs: { sells: ["egg", "feather", "camp_hash"] } },
  }),
  st_tea_seller: make({
    noun: "tea seller", words: ["seller", "tea"], stats: [12, 9, 12, 12, 15], where: ["settlement", "road"],
    desc: "An urn on a pram chassis, six cups on hooks, and a cloth over one arm. Steam goes up past a face that's heard it all and is still listening.",
    talk: ["\"Sit. It'll still be awful when you've had a cup, but you'll have had a cup.\"", "\"No milk. There's a cow, but we've had words.\"", "\"It's mostly nettle. Don't think about it and it's tea.\"", "\"Bring the cup back. That's all I ask of anybody. Bring the cup back.\""],
    idle: ["polishes a cup that was already clean", "adds one twig to the burner", "lifts the lid, looks in, and approves"],
    day: [[6, 11, "pouring for a line of people who aren't talking yet"], [11, 18, "wheeling a hissing urn along on a pram chassis"], [18, 23, "pouring for a line of people who won't stop talking"], [23, 6, "keeping an urn just warm for whoever's on watch"]],
    looks: ["comfortable", "bright-eyed", "steamy", "unhurried"], details: ["One of the six hooks has a cup on it that they don't use, and won't.", "The pram still has a rattle strung across it.", "They remember how you take it. You've never met."],
    asks: [["What's in the tea?", "\"Nettle, mint, and don't.\"", "\"Real leaves, Sundays. The rest of the week it's the memory of leaves.\"", "\"Blackberry leaf. It's good for you, and it tastes as if it is.\""], ["What do people talk about?", "\"The weather, till the second cup.\"", "\"Food they used to hate.\"", "\"Each other. I nod. I'm the best-informed nod in town.\""]],
    npc: { role: "trader", baseOpinion: 15 }, more: { attrs: { sells: ["herbal_tea_cup", "black_tea_cup", "herbal_tea", "black_tea", "oat_biscuits"] } },
  }),
  st_knife_grinder: make({
    noun: "knife grinder", words: ["grinder", "sharpener"], stats: [14, 13, 13, 13, 12], where: ["settlement", "road"],
    desc: "A grindstone turned by a treadle, in a barrow with a bell on it. Sparks have burned a constellation into their apron.",
    talk: ["\"Blunt knife's the one that cuts you. It's true of people, too.\"", "\"I'll do scissors, axes, spades. I won't do swords. Nobody with a sword ever says thank you.\"", "\"Hear that? That's a good edge. That one sings.\"", "\"Every kitchen on the street comes out when I ring. It's the closest I've been to an ice cream van.\""],
    idle: ["tests an edge on a hair", "rings the bell once and waits", "oils a treadle"],
    day: [[8, 13, "ringing a handbell and shouting for scissors"], [13, 19, "leaning into a wheel with sparks going over one shoulder"], [19, 23, "wiping down a row of borrowed knives and remembering whose is whose"], [23, 8, "sitting on the barrow with the bell held still in one hand"]],
    looks: ["squinting", "spark-burned", "nine-fingered", "cheerful"], details: ["The bell has a crack in it, so it goes 'tunk'.", "Their hat has a burned hole in it, exactly the size of a surprise.", "Someone's scissors hang round their neck with a tag: DO NOT LOSE. SHE WILL KILL YOU."],
    asks: [["Can you sharpen anything?", "\"Anything but a fool. Ask me for services.\"", "\"If it had an edge once, it can remember it.\"", "\"I did a spoon for a man. I didn't ask, and I crossed the road after.\""], ["Do you know what they're used for?", "\"Bread. Let me have bread.\"", "\"I had one brought back cleaner than it left me. I moved on that night.\"", "\"Whittling, mostly. This town's up to its knees in ducks.\""]],
    more: { inventory: ["whetstone"], attrs: { services: ["repair"] } },
  }),
  st_book_peddler: make({
    noun: "book peddler", words: ["peddler", "bookseller", "books"], stats: [12, 10, 10, 13, 16], where: ["settlement", "road"],
    desc: "A tall pack fitted with shelves, and on them forty or fifty books in no order but theirs. They're reading while they walk.",
    talk: ["\"Do you want something useful, or something to take your mind off things? Either is a good reason for a book.\"", "\"I don't sell the last chapter separately, though I've been asked.\"", "\"Romances for potatoes, histories for nails. Poetry I give away, and people give it back.\"", "\"People ask for repair manuals even when they don't own the machine yet. I understand wanting to be ready.\""],
    idle: ["turns a page with their nose", "slides one book out, reads the first line to you, and slides it back", "presses a leaf into chapter nine"],
    day: [[8, 13, "reading aloud to nobody in particular, with voices"], [13, 19, "walking along with their nose in a book"], [19, 23, "drying pages, one at a time, by a small fire"], [23, 8, "reading under a coat with the last inch of a candle"]],
    looks: ["bespectacled", "stooping", "distracted", "well-spoken"], details: ["A short list is written on their hand; several entries have been crossed out.", "The bottom shelf's all the same book.", "There's a bookmark behind each of their ears."],
    asks: [["What should I read?", "\"Something with a dog who lives.\"", "\"Anything over six hundred pages. If it's bad you can sit on it.\"", "\"I'd start with something you already enjoy. You don't owe a book your attention just because someone says it's important.\""], ["Do people still want books?", "\"More. There's nobody to interrupt.\"", "\"They want to know how it ends. Any of it.\"", "\"In winter. Some to read. I ask, and I only sell to the ones who hesitate.\""]],
    npc: { role: "trader" }, more: { attrs: { sells: ["book", "paper", "charcoal_pencil", "carpenters_pencil", "note"] } },
  }),
  st_rat_catcher: make({
    noun: "rat catcher", words: ["catcher", "ratter"], stats: [14, 11, 15, 13, 13], where: ["settlement", "ruins", "industrial"],
    desc: "A coat with a great many pockets, some of them moving. A small, scarred terrier stands on their boot and disapproves of you.",
    talk: ["\"You've got them. Everybody's got them. The ones who say they haven't have got the clever ones.\"", "\"Never corner one. It goes for a person as well.\"", "\"I respect them. I'll be honest, I respect them more than some of my customers.\"", "\"Block the hole with wire wool and broken glass. Then find the other hole.\""],
    idle: ["puts an ear to a wall and holds up a finger for quiet", "counts on their fingers, and starts again on the terrier", "drops a crumb and watches where it goes"],
    day: [[7, 14, "asleep on their feet, being led about by a terrier"], [14, 19, "stuffing wire wool in a hole and listening at the next one"], [19, 7, "crouched by a drain with a sack and a terrier, both quite still"]],
    looks: ["whiskery", "sharp-nosed", "scratched-up", "sly-looking"], details: ["A tail hangs out of one pocket. They tuck it back in as if it were a watch chain.", "They've had a bite taken out of one ear, and so's the terrier. The same ear.", "They smell, not unpleasantly, of cheese."],
    asks: [["How many have you caught?", "\"This week? Ninety. This week they had about a hundred and ten.\"", "\"All but one,\" they say, and look at the wall.", "\"I'm paid by the tail. You'd be shocked how many people have tried to sell me string.\""], ["What's the dog's name?", "\"Sir.\"", "\"He won't tell me.\"", "\"Biscuit. Don't laugh. He's killed men for less. Well, a squirrel.\""]],
    npc: { temper: "defensive", threatResponse: "retaliate", attack: { damage: "1d4", verb: "swings a sack at", styles: ["bash"] } },
  }),
  st_busker: make({
    noun: "busker", words: ["musician", "fiddler", "player"], stats: [11, 9, 14, 11, 14], where: ["settlement", "road"],
    desc: "A fiddle with one string that isn't a fiddle string, and an upturned hat with a button in it.",
    talk: ["\"Requests? I know four. You're going to want the third one.\"", "\"It's a guitar string. It's a D. It's *nearly* a D.\"", "\"A crowd's just people who've forgotten to be somewhere else. I do that. That's the job.\"", "\"They stop for the fast ones and they pay for the slow ones.\""],
    idle: ["tunes one string up, and then gives in and tunes the rest down", "plays eight bars, stops, and looks at you to see if you'd know the rest", "nudges the hat forward with a toe"],
    day: [[9, 14, "playing something quick for people who are carrying things"], [14, 18, "teaching a tune to somebody with a saucepan"], [18, 24, "playing something slow, with people standing about pretending to wait for somebody"], [0, 9, "plucking at one string, very quietly, over and over"]],
    looks: ["bright-scarfed", "long-fingered", "hoarse", "foot-tapping"], details: ["Their case is lined with ticket stubs.", "There's a second bow in the case, a much smaller one.", "They keep time with a bell strapped to one ankle, so that you can hear them leaving."],
    asks: [["Will you play something?", "They play you four bars of something that you know, and stop just before the part you know best. \"There,\" they say. \"That's yours now.\"", "\"For you? Something in a minor key, going up at the end.\"", "\"Hum it. ...No. Hum it like you mean it. Oh, that. That was my mother's.\""], ["Where did you learn?", "\"Prison. Good acoustics.\"", "\"An orchestra. Third desk. I used to play eleven notes a night and get the bus.\"", "\"Last winter. There was a fiddle and there was a winter.\""]],
    npc: { baseOpinion: 10 },
  }),
  st_grave_digger: make({
    noun: "grave digger", words: ["digger", "gravedigger"], stats: [17, 16, 9, 17, 12], where: ["settlement", "wild", "ruins"],
    desc: "A long-handled spade, a clean shirt under a filthy coat, and the most courteous manner you've met all week.",
    talk: ["\"Six foot's for foxes. Four's plenty for people.\"", "\"I ask what they were like. It makes no odds to the hole. It makes odds to me.\"", "\"Frost's the trouble. You light a fire on the spot the night before and you sit with it.\"", "\"You've good posture. Sorry. One can't help measuring.\""],
    idle: ["squares a corner with the flat of the spade", "takes off their cap at nothing you can see", "cleans the blade with a handful of grass"],
    day: [[7, 13, "up to the waist in a neat, square hole"], [13, 18, "wearing a clean shirt, holding a cap, and standing a little way off from some people"], [18, 22, "planing a board by lantern light"], [22, 7, "sitting with a small fire on some frozen ground"]],
    looks: ["solemn", "courteous", "heavy-handed", "grey-bearded"], details: ["They've a pocketful of coins, for eyes. They've not spent one.", "The clean shirt's been darned with gold thread.", "A list of names is inked on the handle of the spade, going round and round."],
    asks: [["Is there a lot of work?", "\"Less than there was. I'd a week in the spring where I just turned over a vegetable patch. I cried like anything.\"", "\"Steady. It's a trade that'll come back to anybody.\"", "\"I was a dentist. So, yes, by comparison people are very pleased to see me.\""], ["Who digs yours?", "\"I've done it. It's got a view. I put potatoes in it for now.\"", "\"There's a lad I've been training. He's very slow. That suits me.\"", "\"Somebody always does. I've never seen anyone left who'd once been polite to a neighbor.\""]],
    npc: { moralCode: "honorable", temper: "defensive", threatResponse: "guard", attack: { damage: "1d6", verb: "swings a spade at", styles: ["bash"] } }, more: { inventory: ["shovel"] },
  }),
  st_pigeon_keeper: make({
    noun: "pigeon keeper", words: ["keeper", "pigeons"], stats: [11, 9, 13, 11, 15], where: ["settlement", "industrial"],
    desc: "A wicker crate on their back coos to itself. There's a pigeon on their shoulder, another on their hat, and the evidence of many more.",
    talk: ["\"She'll do forty miles before you've laced your boots, and she won't stop and ask what it says.\"", "\"They only fly home. That's the secret. You're not sending them; you're letting them.\"", "\"People ask if they're good eating. I ask if they are.\"", "\"Hawks. I've got nothing against a hawk, personally. I'd like a word with that one.\""],
    idle: ["has a low conversation with a crate", "unrolls a slip of paper the size of a fingernail", "scans the sky, and keeps on scanning"],
    day: [[6, 10, "letting pigeons go, one at a time, from both hands"], [10, 17, "scraping out a crate, with a bird on each shoulder"], [17, 21, "counting pigeons in, watching the sky"], [21, 6, "sitting by a full loft, talking low"]],
    looks: ["soft-voiced", "speckled", "bird-like", "windblown"], details: ["Each bird has a ring made from a different necklace.", "One pigeon has a wooden leg. It's very well made.", "They bob their head, slightly, when they agree with you."],
    asks: [["Do they ever get lost?", "\"One came back after two years. Fat! She'd had a whole other life.\"", "\"They don't. We do. They just can't tell us how.\"", "\"Eleven, last winter. I still put out eleven extra.\""], ["What do the messages say?", "\"'Yes.' Most of them just say 'yes'. You'd not think that would need a bird.\"", "\"I'm not supposed to look. It's usually turnips.\"", "\"You've got about nine words. You'd be surprised how much that improves people.\""]],
    more: { inventory: ["feather", "feather", "grain"] },
  }),
  st_climber: make({
    noun: "salvage climber", words: ["climber", "rigger"], stats: [15, 14, 17, 14, 12], where: ["ruins", "industrial"],
    desc: "Coiled rope, chalked hands, a harness made of seat belts. They're looking up at a building the way a cat looks at a shelf.",
    talk: ["\"Everyone's been through the ground floor. Nobody's been through the ninth.\"", "\"If the pigeons won't sit on it, neither will I.\"", "\"Test it, test it, then don't trust it.\"", "\"Best view of anybody. You can see who's cooking.\""],
    idle: ["knocks on a wall, higher up than you'd expect", "chalks their hands and claps", "ties a knot behind their back, for the practice"],
    day: [[7, 13, "forty feet up something, testing a ledge"], [13, 18, "lowering a filing cabinet on a rope, with commentary"], [18, 23, "going over a rope inch by inch with their fingertips"], [23, 7, "strung up in a hammock from two drainpipes, boots on"]],
    looks: ["chalky", "sinewy", "fearless-looking", "scabby-knuckled"], details: ["Two of their fingernails are black, and one's painted to match.", "Their harness is all seat belts. One still has a car's worth of crumbs in the buckle.", "They've a wedding ring on a cord round their neck, so it won't catch."],
    asks: [["What's up there?", "\"Desks. So many desks. And a cake, once, under glass. I left it. It'd got that far.\"", "\"Offices with the coats still on the backs of the chairs.\"", "\"Batteries, if you're lucky. Bees, if you're not.\""], ["Have you ever fallen?", "\"Twice. The first time I landed on a sofa. I live on that sofa now.\"", "\"No. My brother did all of ours.\"", "\"Only the last bit. It's never the high bit.\""]],
    npc: { personality: { bravery: 0.9 } }, more: { inventory: ["rope"] },
  }),
  st_pilgrim: make({
    noun: "pilgrim", words: ["walker"], stats: [13, 10, 11, 17, 13], where: ["road", "wild"],
    desc: "A staff, a tin cup on a string, shoes that have been resoled with tire. They're walking the way people breathe.",
    talk: ["\"I said I'd walk until I felt better. I feel all right. I seem to be still walking.\"", "\"People are kind, by and large. It's more by than large.\"", "\"You want to go slower. It isn't going anywhere.\"", "\"I had a very heavy pack when I set out. I can tell you exactly where I put down each thing.\""],
    idle: ["empties a stone out of one shoe, looks at it, and pockets it", "ties a thread to a railing, without explaining", "drinks from a tin cup with both hands"],
    day: [[5, 11, "walking, at the pace of somebody with a long way to go"], [11, 15, "sitting with both shoes off, looking at their feet with respect"], [15, 20, "walking, and singing a bit, under their breath"], [20, 5, "wrapped in a blanket with their back against something"]],
    looks: ["footsore", "calm", "dusty", "sun-creased"], details: ["Their staff's notched, once for each hundred miles. There isn't much staff left.", "They've seven stones in a pouch, and a story for six of them.", "One of the shoes used to say Goodyear. It still says 'Good'."],
    asks: [["Where are you walking to?", "\"The sea. Then I thought I'd turn round and see what I'd missed.\"", "\"My sister's. I'm not sure of the address, or the state.\"", "\"I had a place in mind. I passed it in June.\""], ["What are you walking for?", "\"I made a bargain. They got better. So I'm walking.\"", "\"I made a bargain. They didn't. I thought I'd keep my half.\"", "\"It's quieter than sitting.\""]],
    npc: { moralCode: "peaceful", personality: { wanderlust: 1, sociability: 0.7 } },
  }),
  st_deserter: make({
    noun: "deserter", words: ["soldier"], stats: [15, 13, 12, 13, 12], where: ["ruins", "wild", "road"],
    desc: "Good boots. That's what gives it away. The coat's been dyed badly with walnut, and there are darker patches on the sleeve where something was unpicked.",
    talk: ["\"I'm a farmer. From. A farm.\"", "\"You see a clean truck, you don't wave. You get in the ditch and you count to four hundred.\"", "\"They fed us. I'll say that for them. It took me a year to ask what the others were getting.\"", "\"I still wake up at five. I lie there and try to be a civilian.\""],
    idle: ["stands to attention at a noise, and then doesn't", "rubs a sleeve where a patch used to be", "looks at your boots, then your hands, then the road behind you"],
    day: [[6, 12, "splitting wood for somebody who isn't asking questions"], [12, 19, "sitting where there are two ways out"], [19, 23, "eating fast, with one arm round the bowl"], [23, 6, "awake, back to a wall, facing the road"]],
    looks: ["straight-backed", "watchful", "crop-haired", "hollow-eyed"], details: ["Their hair's growing out of a regulation cut.", "They've cut the laces out of the boots and used string, as if that'd help.", "They've a number tattooed on one wrist, and a very recent flower tattooed over it."],
    asks: [["Why did you leave?", "\"I drove a truck. One day I looked in the back.\"", "\"They told me to pick up a family on a list. I knocked. A little girl opened the door and asked did I want to come in.\"", "\"I didn't. I went for a walk. I'm still on it.\""], ["Are they looking for you?", "\"There's a form. Everyone's got a form.\"", "\"My sergeant saw me go. He bent down and did up his boot.\"", "\"I hope so. It'd be worse if they weren't.\""]],
    npc: { temper: "defensive", threatResponse: "flee", moralCode: "honorable", personality: { bravery: 0.2 } }, named: 0.35,
  }),
  st_rust_runaway: make({
    noun: "Rust Gang runaway", words: ["runaway", "ganger"], stats: [13, 12, 14, 12, 11], where: ["ruins", "industrial"],
    desc: "Orange rust stain up to the elbows that won't wash off, and it's plain they've tried. They keep their hands in their sleeves.",
    talk: ["\"It's paint. All right? It's paint.\"", "\"There's a song they do before they go in. If you hear it, you've got about as long as the song.\"", "\"They were nice to me. That's what nobody gets. They were really nice to me.\"", "\"I had a name in there. I'm not using it. I haven't got the other one back yet.\""],
    idle: ["scrubs at a wrist with sand", "flinches at somebody's laugh", "hums three notes, notices, and stops"],
    day: [[8, 14, "scrubbing at their arms with sand and cold water"], [14, 20, "carrying somebody's shopping, a careful two steps behind"], [20, 8, "up somewhere high with their knees drawn in, watching the road"]],
    looks: ["jumpy", "rust-stained", "bruised", "thin-faced"], details: ["They've shaved off half a tattoo, or tried.", "They're wearing a very bright yellow scarf, for the first time in their life, you'd guess.", "They keep offering to carry things."],
    asks: [["How did you get out?", "\"I went for water. I just kept on going for water.\"", "\"Somebody left a gate open. I think it was on purpose. I never said thanks.\"", "\"They let me go. They thought it was funny. I don't know what's funny about it, and it scares me to death.\""], ["What are they like?", "\"Hungry. Loud. It's like a birthday that somebody's going to get hurt at.\"", "\"Kids. Loads of them are kids. Don't tell anyone I said that. They'd die if anyone knew that.\"", "\"You know when you're the smallest and somebody bigger says you're with them? Like that.\""]],
    npc: { personality: { bravery: 0.2 } }, named: 0.4,
  }),
  st_warden: make({
    noun: "block warden", words: ["warden"], stats: [15, 13, 11, 14, 13], where: ["settlement"],
    desc: "An armband cut from a tablecloth, a whistle, a clipboard, and the air of a person who'll ask you about your bins.",
    talk: ["\"Curfew's a suggestion. I suggest it strongly.\"", "\"I like to know who's checking a place before I assume it's been checked.\"", "\"I write things down. I'd rather check a name twice than miss someone.\"", "\"If you hear one blast, it's lost property. Two's fire. If it's three, don't ask, run.\""],
    idle: ["tries a door handle and is satisfied", "ticks a thing on a clipboard with some pleasure", "draws a breath to blow the whistle, and thinks better of it"],
    day: [[7, 12, "knocking on doors and ticking off who answers"], [12, 18, "settling something about a wall between two people and a wall"], [18, 22, "telling somebody about their shutters"], [22, 7, "walking the block with a whistle and a shaded lamp"]],
    looks: ["brisk", "square-jawed", "upright", "moustached"], details: ["The armband has a gravy stain that's been embroidered round, tidily, as though it were a badge.", "Their whistle's a referee's. They still have the cards.", "They've a pocketful of dog treats, and four dogs who know it."],
    asks: [["What does a warden do?", "\"Counts. Every night. When it comes out the same as last night I go to bed.\"", "\"Nags people into being alive in the morning.\"", "\"Mainly drains.\""], ["Who made you warden?", "\"I had the whistle.\"", "\"There was a vote. I'd gone to the toilet.\"", "\"Old Mrs. Penhallow, by dying. She just handed me the clipboard. There were still four doors to do.\""]],
    npc: { role: "guard", temper: "defensive", moralCode: "honorable", threatResponse: "guard", attack: { damage: "1d6", verb: "swings a lamp pole at", styles: ["bash"] } },
  }),
  st_handcart_family: make({
    noun: "parent with a handcart", words: ["parent", "handcart", "mother", "father"], stats: [13, 12, 11, 16, 13], where: ["road", "settlement"],
    desc: "Pulling a handcart with a mattress in it, a birdcage full of socks, and a lump under a blanket that's pretending to be asleep.",
    talk: ["\"We're nearly there. That's what I've been saying since March.\"", "\"Don't mind the blanket. The blanket's a dragon today.\"", "\"Is it safe that way? Not for me. You know what I mean. Is it safe?\"", "\"I tell a story as we go. I've had to kill off the prince; he was slowing us down.\""],
    idle: ["tucks in a blanket that immediately untucks itself", "trades hands on the cart and flexes the sore one", "says 'Not yet' to a question you didn't hear"],
    day: [[6, 12, "hauling a handcart along, telling a story over one shoulder"], [12, 15, "dividing something small into two unequal parts, and eating the smaller"], [15, 20, "hauling a handcart and being asked 'why'"], [20, 6, "sitting against the wheel of a handcart with one hand on the blanket in it"]],
    looks: ["tired-eyed", "travel-worn", "gentle", "determined"], details: ["A chalk line's drawn on the side of the cart, and another an inch above it, and a third.", "The birdcage has a sign on it: NO BIRD. SORRY.", "A small hand comes out from under the blanket, takes hold of their coat, and goes back in, coat and all."],
    asks: [["Where are you headed?", "\"Somewhere with a school. Then I can sit down.\"", "\"There's an aunt. We think there's an aunt.\"", "\"South. It was a coin toss. I let the dragon toss it.\""], ["How are you managing?", "\"In shifts. I'm all the shifts.\"", "\"She thinks it's a holiday. I'm trying to think so before she finds out.\"", "\"People put things in the cart. I turn round and there's an apple. I've never once seen who.\""]],
    npc: { moralCode: "peaceful", baseOpinion: 5 },
  }),
  st_chess_player: make({
    noun: "chess player", words: ["player", "chess"], stats: [10, 8, 10, 10, 18], where: ["settlement"],
    desc: "A board on an upturned crate, set up and waiting. Several of the pieces are bottle caps, and one bishop's a tooth.",
    talk: ["\"Your move. It's been your move since you walked up.\"", "\"Everybody wants to save the queen. That's how I eat.\"", "\"I play for buttons. I've eleven coats' worth.\"", "\"There's a fellow comes every spring and makes one move. He's winning.\""],
    idle: ["moves a bottle cap, and looks up at you", "turns the board round and scowls at the other side", "knocks over a king, gently"],
    day: [[9, 14, "beating somebody without looking at the board"], [14, 20, "across a crate from an empty chair, waiting for it to move"], [20, 1, "playing left hand against right by a lamp"], [1, 9, "bent over the board, sorting captured pieces by who took them"]],
    looks: ["sly", "white-haired", "motionless", "frowning"], details: ["The white king's a thimble, with a face drawn on it. The face has been getting sadder.", "They've on two pairs of glasses at once.", "Their left hand's in a glove. It's the one that cheats, they'll tell you."],
    asks: [["Are you any good?", "\"I was. Now I'm patient, which is worse for you.\"", "\"I lost to a child on Sunday. I've asked her to teach me.\"", "\"Sit down and find out. No? Then yes, I'm marvelous.\""], ["Whose is the empty chair?", "\"His. We'd got to move thirty-one.\"", "\"Yours, unless you're going to stand there all day.\"", "\"It's for the look of the thing. People can't walk past a chair.\""]],
  }),
  st_mapper: make({
    noun: "street mapper", words: ["mapper", "surveyor", "cartographer"], stats: [12, 9, 13, 14, 17], where: ["road", "ruins", "industrial"],
    desc: "A wheel on a stick that clicks as it goes, a board round the neck, and four colors of pencil in a hatband. They stop, click, write, and look annoyed at a wall.",
    talk: ["\"That wasn't there on Thursday.\"", "\"Every map's a letter to somebody who's lost. You want to be polite in it.\"", "\"I put down what's there. Not what's meant to be. You'd be amazed how many arguments that starts.\"", "\"If I draw a door, somebody's going to run at it in the dark. So I check the doors.\""],
    idle: ["counts paces, loses count, and goes back", "rubs out a street", "holds up a thumb at a building, and then at you"],
    day: [[7, 13, "pushing a clicking wheel along and counting out loud"], [13, 19, "arguing with a wall that isn't on the map"], [19, 24, "inking in the day's streets by lamplight"], [0, 7, "bent over a sheet of tracing paper, too far gone to stop"]],
    looks: ["exacting", "inky", "muttering", "sun-hatted"], details: ["The map on the board has one street colored in gold. It's a perfectly ordinary street.", "They've drawn you already. You're a small x.", "The wheel's from a child's bicycle, and still has a bead on one spoke. It's the bead that clicks."],
    asks: [["What have you got so far?", "\"Nine streets that are where they should be. I'm suspicious of all of them.\"", "\"Wells in blue, dogs in red, kind people in green. I'm nearly out of red.\"", "\"Enough to get lost more accurately.\""], ["Why make a new map?", "\"The old one's of somewhere else.\"", "\"My brother followed the old one. It showed a bridge.\"", "\"I like knowing where I am. I haven't many other hobbies.\""]],
    more: { inventory: ["paper", "carpenters_pencil"] },
  }),
  st_angler: make({
    noun: "river angler", words: ["angler", "fisher"], stats: [13, 11, 13, 14, 13], where: ["water"],
    desc: "Up to the thighs in the cold with a rod made from a car aerial, wearing the expression of someone who's exactly where they want to be.",
    talk: ["\"Shh. No, go on, you can talk. It's just what one says.\"", "\"Nothing yet. That's most of it. That's the good bit.\"", "\"Throw back the little ones. Somebody did it for me.\"", "\"They bite before rain. So do the mosquitoes, so you know for sure.\""],
    idle: ["flicks a line out and lets it settle", "says 'Ah,' and then, some while later, 'No'", "changes one fly for another that looks just the same"],
    day: [[4, 11, "thigh-deep and motionless, watching a float"], [11, 16, "gutting the catch on a flat stone", "untangling a line with enormous calm"], [16, 21, "casting, in the long light, not much minding if anything happens"], [21, 4, "sitting by a night line with a bell on it"]],
    looks: ["damp", "contented", "weathered", "slow-spoken"], details: ["There are eleven hooks in their hat, and one, you notice, in the hat of the last person to stand too close.", "They've a very small notebook, headed THE ONE.", "Their waders have been patched with what used to be a paddling pool: there are ducks on it."],
    asks: [["Caught anything?", "\"A cold.\"", "\"Two. One for me and one for the heron. He was here first.\"", "\"There's a big one. There's always been a big one. I'd be sorry to meet him.\""], ["What do you use for bait?", "\"Cheese, if it's Sunday.\"", "\"Worms. Don't tell the worms.\"", "\"I haven't got anything on the hook, if I'm honest. I just like the standing.\""]],
    npc: { moralCode: "peaceful" }, more: { inventory: ["fish", "fishing_line"] },
  }),
  st_forager: make({
    noun: "mushroom forager", words: ["forager"], stats: [12, 9, 13, 14, 15], where: ["wild"],
    desc: "A basket over one arm, bent nearly double, with leaf mold to the elbows and their nose about a foot off the ground.",
    talk: ["\"That one's supper, that one's a stomach-ache, and that one's a funeral. They're sisters.\"", "\"Step where I stepped. No reason. There's a reason.\"", "\"I'll tell you what I found. I won't tell you where. I wouldn't tell my own mother. I didn't.\"", "\"Old saying: they're all edible once.\""],
    idle: ["brushes dirt off something with a toothbrush", "sniffs, turns uphill, and sniffs again", "covers something over with leaves, looking elsewhere"],
    day: [[5, 12, "going along bent double with a basket"], [12, 17, "slicing mushrooms thin and threading them on string"], [17, 21, "taking a deliberate long way round, in case anyone's following"], [21, 5, "sitting under a line of drying mushrooms, like very quiet bunting"]],
    looks: ["leaf-strewn", "secretive", "earthy", "bent-backed"], details: ["They've a mushroom growing on their hat. They say it's coming along nicely.", "The basket's half covered with a cloth, and they keep covering the other half.", "Their left eyebrow twitches when you look uphill."],
    asks: [["How do you tell which are safe?", "\"My aunt taught me. She was wrong once, too.\"", "\"Look underneath. It's the same with people.\"", "\"You leave it. Then you come back tomorrow and see what ate it, and how it's feeling.\""], ["Will you show me where?", "\"Certainly,\" they say, and point at three different hills.", "\"I'll show you a place that was good.\"", "\"Marry me first.\""]],
    more: { inventory: ["pale_mushrooms", "wild_greens"] },
  }),
  st_charcoal_burner: make({
    noun: "charcoal burner", words: ["burner"], stats: [16, 15, 9, 16, 11], where: ["wild", "industrial"],
    desc: "Red-eyed, smoke-dyed, with a rake over one shoulder. They smell like the inside of a stove, and look like they've been living there.",
    talk: ["\"You can't leave it. Two days and two nights, and if you blink it's a bonfire.\"", "\"Alder's best. Oak's proud. Pine just spits at you.\"", "\"The smiths love me. The smiths' wives open a window.\"", "\"It's wood that's been told to wait, that's all it is.\""],
    idle: ["pats a patch of turf over a wisp of smoke", "blinks slowly at the daylight", "crumbles a black stick and listens to it"],
    day: [[6, 14, "raking turf over a smoking mound"], [14, 19, "bagging charcoal, black to the eyes"], [19, 6, "sitting up with a mound that's breathing smoke, poking it when it sulks"]],
    looks: ["smoke-dyed", "red-eyed", "drowsy", "leather-aproned"], details: ["They sit on a one-legged stool, so that if they nod off they fall over.", "The creases round their eyes are white, from all the squinting.", "They've drawn a very good horse, in charcoal, on their own sleeve."],
    asks: [["Don't you ever rest?", "\"There's a gap Tuesday.\"", "\"I've a one-legged stool. We've an arrangement, me and it.\"", "\"I've had whole conversations up there with people who weren't. Good ones, too.\""], ["Why charcoal?", "\"It burns hot, it weighs nothing, and it cleans your water. If it could cook I'd marry it. Hang on. It does cook.\"", "\"My dad did tires.\"", "\"It's the only thing I ever made that people said was better for having been through it.\""]],
    more: { inventory: ["charcoal", "charcoal", "firewood"] },
  }),
  st_trapper: make({
    noun: "trapper", words: ["hunter"], stats: [15, 13, 14, 15, 13], where: ["wild"],
    desc: "Fur side in, so the coat looks inside out. Three wire snares hang from their belt, and they set each foot down as if the ground were listening.",
    talk: ["\"You came up that trail like a dropped tray.\"", "\"Take one in four. My grandfather took one in three, and I've had to walk further.\"", "\"Go round downwind. Not for me. I can smell you either way.\"", "\"It isn't cruel if you go back every morning. It's the ones who don't go back.\""],
    idle: ["kneels, touches a track, and looks the way it went", "waxes a wire between finger and thumb", "goes completely still, and then doesn't say why"],
    day: [[4, 10, "walking the snare line"], [10, 16, "scraping a hide pegged out on a door"], [16, 21, "boiling wire so it won't smell of hands"], [21, 4, "sitting without a fire, listening"]],
    looks: ["silent", "fur-collared", "keen-eyed", "leathery"], details: ["They've a rabbit's foot on a string and are missing two toes; they'll tell you it evens out.", "Their boots are laced with something that used to be a deer.", "A live rabbit looks out of their hood. \"Don't,\" they say. \"It's a long story.\""],
    asks: [["What's about?", "\"Something big's been turning over logs. It's got very clean habits, for a bear.\"", "\"Deer, up high. They come down when it's quiet. So, not now.\"", "\"Tracks of two people and a dog. And then just the dog. And then the dog was fine.\""], ["Do you live out here?", "\"It lives here. I visit.\"", "\"I tried town. There's a smell. It's you lot.\"", "\"Since before it was fashionable.\""]],
    npc: { temper: "defensive", threatResponse: "retaliate", attack: { damage: "1d6", verb: "slashes at", styles: ["slash"] } }, more: { wield: "knife", inventory: ["hide", "snare_kit"] },
  }),
  st_lay_preacher: make({
    noun: "lay preacher", words: ["preacher", "reverend"], stats: [13, 11, 10, 13, 15], where: ["road", "settlement"],
    desc: "Standing on a milk crate in a coat too warm for the day. The Bible's upside down, because they don't need to look at it.",
    talk: ["\"I'm not selling anything. That's what puts people off.\"", "\"I had a whole sermon on the end of the world. It's no use to anybody now. I've had to do one on Mondays.\"", "\"Love thy neighbor. I know. I've *met* him. That's why it's a commandment and not a suggestion.\"", "\"I don't know why, either. I just think it's better if somebody stands here and says so.\""],
    idle: ["steps off the crate, thinks of something, and steps back on", "starts a hymn too high and has to see it through", "gives somebody their hat, absent-mindedly"],
    day: [[8, 13, "on a milk crate, preaching to a dog and two pigeons"], [13, 18, "carrying one end of somebody's sofa"], [18, 22, "asking a blessing on somebody's soup, at length"], [22, 8, "sitting up with somebody who can't sleep"]],
    looks: ["booming", "threadbare", "earnest", "kind-eyed"], details: ["The coat's got a different church's name inside. They've been meaning to take it back.", "They've written MONDAY on the back of one hand.", "They wince a bit when they kneel, and kneel anyway."],
    asks: [["What do you preach?", "\"Be decent, boil your water. In that order, though I've gone back and forth.\"", "\"That it's not a punishment. People get quite angry. They'd rather it was.\"", "\"Whatever's troubling the dog.\""], ["Has it been hard, keeping faith?", "\"It keeps me. I'm rubbish at it.\"", "\"I lost it in a car park. I went back for it. It was where I'd left it, and I'd changed.\"", "\"Ask me when it's stopped raining.\""]],
    npc: { moralCode: "peaceful", baseOpinion: 10 },
  }),
  st_battery_scavenger: make({
    noun: "battery scavenger", words: ["scavenger", "batteries"], stats: [13, 11, 13, 13, 14], where: ["industrial", "ruins"],
    desc: "Rubber gloves, acid holes in their trousers, and a doll's pram loaded with car batteries. They touch one to their tongue, and shrug.",
    talk: ["\"Everything's got one more spark in it. You've just to be rude enough.\"", "\"Don't lick the big ones. Learned that.\"", "\"Smoke alarms! Nobody thinks of them. Millions of little batteries, all waiting on the ceiling to complain.\"", "\"I'd half a street lit up for a night, once. They danced. Then it went out, and nobody minded.\""],
    idle: ["touches a battery to their tongue and grades it", "listens to a smoke alarm chirp, and goes toward it, smiling", "shifts a pram full of batteries one inch with their whole body"],
    day: [[8, 14, "hauling a pram full of car batteries over a curb"], [14, 20, "testing batteries, one lick at a time"], [20, 24, "wiring dead things together to make one live one"], [0, 8, "watching a tiny bulb to see how long it lasts"]],
    looks: ["frizzy-haired", "acid-spotted", "twitchy", "grinning"], details: ["Their hair stands up slightly on one side.", "The pram's got a doll in it, too, buckled in, with gloves on.", "One lens of their glasses is a magnifying glass; the eye behind it is enormous."],
    asks: [["Any left that work?", "\"One in thirty. It's a better rate than I had on dates.\"", "\"The ones in hearing aids. I leave those. It doesn't seem right.\"", "\"They sort of come back if you let them rest. I'm the same.\""], ["What do you do with the dead ones?", "\"Lead for the smith, acid for the tanner, and the case makes a planter.\"", "\"Stack them. I've got a wall. It's a good wall.\"", "\"I say a few words.\""]],
    more: { inventory: ["battery_cells", "wire"] },
  }),
  st_street_dentist: make({
    noun: "street dentist", words: ["dentist"], stats: [14, 13, 14, 12, 15], where: ["settlement", "road"],
    desc: "A kitchen chair with straps, a tray of tools boiled very clean, and a string of teeth hung up where you'd put a sign.",
    talk: ["\"It doesn't hurt a bit. That's a lie. I just say it so we can both relax.\"", "\"Open. No, only a habit. You can close it. Bottom left, though, watch that.\"", "\"Whiskey's extra. For you or for me, either way it's extra.\"", "\"I was a car mechanic. It's the same: you wiggle it, and you say 'Hmm'.\""],
    idle: ["boils a pair of pliers, whistling", "looks at your mouth while you're talking, and not at your eyes", "pats the chair"],
    day: [[9, 13, "with one knee on somebody's chest, saying 'nearly there'"], [13, 18, "boiling pliers in a saucepan"], [18, 22, "having a quiet drink with this morning's patient"], [22, 9, "fitting a set of false teeth together like a puzzle"]],
    looks: ["strong-wristed", "jolly", "immaculate", "gold-toothed"], details: ["They have flawless teeth. They'll tell you they aren't theirs.", "One strap on the chair has been bitten clean through.", "There's a jar of buttons marked FOR BRAVE BOYS & GIRLS, and one marked FOR EVERYONE ELSE, and it's fuller."],
    asks: [["Can you look at something for me?", "\"If it bleeds or it throbs, I'm your dentist. Ask for services.\"", "\"Sit. Hold this. It isn't for anything, it's just nice to hold something.\"", "\"I do teeth and I do most of what's next to teeth.\""], ["Did you train for this?", "\"Extensively! On people.\"", "\"Eight years, and I had a receptionist. I miss the fish tank.\"", "\"My first was my own. I've a very steady hand when I'm furious.\""]],
    more: { inventory: ["bandage"], attrs: { services: ["treat"] } },
  }),
  st_barber: make({
    noun: "traveling barber", words: ["barber"], stats: [12, 10, 15, 11, 15], where: ["settlement", "road"],
    desc: "A folding stool, a striped cloth, and a razor they open and close with one hand while thinking about your neck.",
    talk: ["\"Just the sides? It's always just the sides. And then they see the back.\"", "\"A shave's the cheapest way to be somebody else.\"", "\"I hear it all. I forget it by the collar.\"", "\"Lice is a dollar. Discretion's two.\""],
    idle: ["strops a razor on their own belt", "snaps out a striped cloth with a crack", "tilts their head at your hair, and says nothing at all"],
    day: [[8, 13, "shaving somebody who's trying not to talk"], [13, 19, "cutting hair in a ring of people waiting and giving advice"], [19, 22, "sweeping up and telling the last customer's joke, better"], [22, 8, "stropping a razor by a low lamp"]],
    looks: ["dapper", "talkative", "waxed-moustached", "smooth-cheeked"], details: ["Half their own head is a different haircut from the other half: samples, they'll explain.", "There's a mirror on their back, so the line behind can see how it's going.", "They have a scar under the jaw that makes you look twice at the razor."],
    asks: [["What's the news?", "\"Everyone's tired, somebody's pregnant, and nobody's seen the salt.\"", "\"I couldn't possibly. Sit down.\"", "\"The one before last cried, the last one laughed, and it was the same story from two ends.\""], ["Could you do something with this?", "They walk all the way round you. \"I could do something *about* it,\" they say.", "\"Bless you. Yes. Next time you're passing with an hour and an open mind.\"", "\"Leave it. It's got a certain despair. It's working for you.\""]],
  }),
  st_commons_runner: make({
    noun: "Commons runner", words: ["runner", "anarchist"], stats: [12, 10, 15, 14, 13], where: ["settlement", "road", "industrial"], zones: /^pdx_(eastside|southeast|downtown|irvington|northeast|oaks|pearl)$/,
    desc: "A black scrap of cloth tied round one arm and a stack of lidded bowls carried against the chest. The top bowl says EAT ME, and under that, FIRST.",
    talk: ["\"It's soup. It's free. No, there's no catch. I know. I looked for it for a month as well.\"", "\"Bring the bowl back, or don't, but if you don't, wash somebody else's.\"", "\"Nobody sent me. I just noticed there was soup here and hungry people there.\"", "\"We had a meeting about having fewer meetings. It ran over.\""],
    idle: ["counts bowls and comes up one short, and looks pleased", "pastes a flyer over an older flyer", "knocks on a door, leaves a bowl, and goes"],
    day: [[7, 12, "pasting up a flyer that says only COME"], [12, 20, "running hot bowls from door to door, trying not to spill"], [20, 24, "carrying empties back in a clattering stack"], [0, 7, "writing something on a wall in chalk, with footnotes"]],
    looks: ["breathless", "paint-flecked", "bright-eyed", "patched"], details: ["Their jacket has more badges than jacket, and one of the badges says NO BADGES.", "They've soup down one side, always the same side.", "Three different people's handwriting is on their arm, all lists."],
    asks: [["What do the Commons want?", "\"Lunch. Then we'll see. It's surprising how far you get on lunch.\"", "\"For nobody to have to ask that before they'll eat.\"", "\"Eleven people, twelve answers. I want a bath.\""], ["Who's in charge?", "\"You, if you've got an idea and a wheelbarrow.\"", "\"Nobody. It's harder than it sounds. It's really, *really* hard.\"", "\"Today? Whoever's got the ladle.\""]],
    more: { inventory: ["root_vegetable_stew"], attrs: { faction: "commons" } },
  }),
  st_council_organizer: make({
    noun: "Council organizer", words: ["organizer", "communist"], stats: [14, 12, 10, 14, 15], where: ["industrial", "settlement", "road"], zones: /^(pdx_(north|northeast|northwest|linnton|columbia|pearl)|wa_tacoma)$/,
    desc: "A flat cap, a red button, and a ledger under one arm. They've a way of asking how you are and then waiting for the answer.",
    talk: ["\"Hours in, bread out. It's written down and anyone can read it. That's the whole of the theory; the rest's just beards.\"", "\"What did you do before? No, I mean what could you *do*?\"", "\"Everyone's got a grievance. I just introduce them to each other.\"", "\"I'm not here to recruit you. I'm here about the pump. But since you're standing there.\""],
    idle: ["writes down a number and underlines it", "looks at somebody's chapped hands, and makes a note", "shares out a cigarette with a ruler"],
    day: [[6, 12, "going down a street with a ledger, asking what's broken"], [12, 18, "chairing three people on a wall"], [18, 22, "reading the minutes aloud to general silence"], [22, 6, "adding up hours by a lamp"]],
    looks: ["flat-capped", "steady", "square-handed", "serious"], details: ["The red button's a coat button. The coat's missing it.", "They've three pencils: one for facts, one for proposals, and one, they'll admit, for doodling horses.", "Their knuckles say WORK, and the other set say REST."],
    asks: [["What's in the ledger?", "\"Who's owed what. It's very dull, and I'd take a bullet for it.\"", "\"Hours. Yours'd fit there, between Mrs. Ito and the lad with the ferret.\"", "\"Every promise anyone's made me since the spring. I read it to them.\""], ["Is it better, your way?", "\"It's fairer. I've stopped promising 'better'.\"", "\"Nobody's gone to bed hungry since February. Some've gone to bed bored.\"", "\"Ask somebody who's sweeping. Don't ask me. I've got a hat.\""]],
    npc: { moralCode: "honorable" }, more: { attrs: { faction: "council" } },
  }),
  st_census_taker: make({
    noun: "census taker", words: ["taker", "clerk"], stats: [12, 10, 11, 12, 14], where: ["settlement", "road"], zones: /^(pdx_(downtown|columbia|northeast|irvington|north)|wa_south_sound)$/,
    desc: "A pressed grey coat, a clipboard with a form in triplicate, and a smile that goes on a second before it's needed. They've got chilblains, and they're trying not to scratch.",
    talk: ["\"It's only a name. It's to help us help you. I've got to say that, but I do also think it.\"", "\"Number in household? You can put 'some'.\"", "\"People used to complain that nobody was counting them.\"", "\"I'd a door shut on me four times this morning, and one lady gave me a hot potato. I've put her down as 'refused'.\""],
    idle: ["licks a pencil and waits", "tears off the pink copy, looks round for somewhere to put it, and pockets it", "rubs one foot against the other"],
    day: [[8, 13, "knocking on a door, stepping back, and arranging a smile"], [13, 18, "filling in a form on their knee"], [18, 21, "sorting white copies from pink, and hesitating over the yellow"], [21, 8, "sitting in a doorway with a clipboard hugged to their chest"]],
    looks: ["grey-coated", "chapped", "anxious", "well-pressed"], details: ["There's a hole in one glove, and somebody's darned it with the wrong color. It's rather nicely done.", "Two of the boxes on the form have been blacked out. They keep a thumb over it.", "Their own name tag has a number on it, and no name."],
    asks: [["What's the list for?", "\"Rations! Blankets. Placement. I don't do placement, that's another office.\"", "\"It goes upstairs.\" They think about it. \"I've never been upstairs.\"", "\"So nobody's forgotten. That's what it says on the poster. It's a nice poster.\""], ["Do you believe in the Continuity?", "\"I believe in the potato soup on Wednesdays. I've got a mother.\"", "\"Somebody has to be the government. I'd rather it was somebody who said 'please'.\"", "\"I wrote down a family, and the next week the house was empty. They'll have moved. People do move.\""]],
    npc: { threatResponse: "flee", personality: { bravery: 0.2 } }, more: { inventory: ["paper", "paper"], attrs: { faction: "continuity" } },
  }),
  st_shore_medic: make({
    noun: "Canadian shore medic", words: ["medic", "sailor", "canadian"], stats: [14, 11, 13, 14, 15], where: ["settlement", "water", "road"], zones: /^(pdx_(north|columbia|linnton|sauvie|northwest)|wa_(whatcom|north_sound))$/,
    desc: "A navy-blue parka with a white cross painted on the back, big enough to see from a rooftop, and a kit bag that's lighter than it was this morning.",
    talk: ["\"Sorry, mind if I look at that hand? No, no charge. No, really. Sorry.\"", "\"I'm ashore till the bag's empty. Then I go back and they fill it, and I'm ashore.\"", "\"Everybody asks when we're leaving. It's a funny thing, they don't ask it like they want us to.\"", "\"Wash it, dry it, cover it, and come and find me if it goes hot. That's four years of school, there.\""],
    idle: ["ties a neat reef knot in somebody's sling", "hands out a boiled sweet with great ceremony", "says sorry to a door"],
    day: [[7, 13, "bandaging somebody on a doorstep and asking about their kids"], [13, 19, "walking a round of houses with a kit bag"], [19, 23, "washing out dressings in a bucket"], [23, 7, "sitting up with somebody's fever"]],
    looks: ["freckled", "wind-chapped", "apologetic", "sturdy"], details: ["Somebody small has drawn a face on the white cross. They've left it there.", "Their mitts are on a string through their sleeves, like a six-year-old's.", "They've a photo of a frozen lake in their hat, and look at it when it rains."],
    asks: [["Can you patch me up?", "\"That's what I'm for. Ask for services. Sit on that, it's drier.\"", "\"You bet. It'll sting. Sorry in advance, and then again after.\"", "\"If I can't, the ship can.\""], ["Do you miss home?", "\"I miss quiet snow. You've only got the loud stuff.\"", "\"Every day around four. Then somebody bleeds and it goes off.\"", "\"My mum'd say, 'Is there somebody there needs you?' So.\""]],
    npc: { moralCode: "honorable", baseOpinion: 15, threatResponse: "guard" }, more: { inventory: ["bandage", "bandage"], attrs: { faction: "canada", services: ["treat"] } },
  }),
  st_redoubt_trader: make({
    noun: "Redoubt trader", words: ["trader", "prepper"], stats: [16, 14, 11, 15, 14], where: ["road", "wild", "settlement"], zones: /^gorge_/,
    desc: "A mule, a rifle in a scabbard, and packs lashed down so tight they'd survive a rollover. They've already worked out where you'd be if you were trouble.",
    talk: ["\"It's sealed, it's dated, and it'll outlast you. No offense.\"", "\"I don't do credit. I don't do friends' prices. I might do you a cup of coffee.\"", "\"Everybody laughed at the bucket of rice. I think about that bucket a lot.\"", "\"My word's good. I'd like yours to be. We'll see.\""],
    idle: ["checks a knot that couldn't possibly have come loose", "puts their back to a tree, out of habit", "gives the mule half an apple when nobody's looking"],
    day: [[6, 12, "leading a mule along the side of the road, not the middle"], [12, 18, "laying out sealed tins on a tarp, labels forward"], [18, 22, "stowing everything again, in the same order"], [22, 6, "sitting against a pack with a rifle across their knees and the mule's rope round one wrist"]],
    looks: ["wary", "flannel-shirted", "deliberate", "bearded"], details: ["Their belt has nine pouches, and each has a small, neat label.", "The mule's called Liberty, and doesn't come when called.", "They've a child's drawing of a house laminated and riveted to the pack."],
    asks: [["What's life like up there?", "\"Quiet. Fed. My wife says it's like living in a very good cupboard.\"", "\"We eat at six. All of us. I'd fight a man for that.\"", "\"You get so ready for the worst that when it's a nice day nobody knows what to do.\""], ["Why trade at all, if you've got everything?", "\"We've no lemons. You can't store a lemon.\"", "\"The Marshal says it's intelligence gathering. I like the walk.\"", "\"My girl wanted a book we hadn't got. It took me nine days. She'd read it by supper.\""]],
    npc: { role: "trader", temper: "defensive", moralCode: "honorable", threatResponse: "retaliate", attack: { damage: "1d6", verb: "swings a rifle butt at", styles: ["bash"] } },
    more: { attrs: { faction: "redoubt", sells: ["ration_pack", "canned_food", "grain", "water_bottle", "filter_cartridge", "matches", "paracord", "canteen", "wool_blanket", "nails"] } },
  }),
  st_column_scout: make({
    noun: "column scout", words: ["scout", "soldier"], stats: [16, 13, 15, 15, 14], where: ["road", "settlement", "industrial"], zones: /^(interstate|riverside)$/,
    desc: "A relief-column scout pauses beside a dusty motorbike. Binoculars hang against a green uniform, and a route notebook is clipped open to a page of distances and crossing reports.",
    talk: ["\"When did you last cross that bridge? I need the date as well as the directions.\"", "\"A clear road isn't enough. I need to know whether the trucks can turn around if it ends.\"", "\"If you're heading south, check with the convoy before setting out. We may have a newer report.\"", "\"Do you know where people get treated drinking water here?\"", "\"I mark what I've checked myself separately from what I've been told. Both matter, but they aren't the same.\"", "\"I'm due back before the next briefing. There's time for a few questions.\""],
    idle: ["dates a route note before closing the book", "checks the motorbike's rear tire", "compares two accounts of a crossing", "adjusts the strap on the binoculars"],
    day: [[5, 11, "checking approaches from a vantage point"], [11, 16, "inspecting the motorbike and updating route notes"], [16, 21, "asking travelers when they last used a crossing"], [21, 5, "writing a report beside the parked motorbike"]],
    looks: ["dust-caked", "sunburnt", "attentive", "neat-sleeved"], details: ["A waterproof pouch holds letters awaiting transport south.", "Their notebook distinguishes measured distances from estimates.", "A spare pencil is taped inside the map case."],
    asks: [["What are you scouting for?", "\"A route the loaded trucks can use, with somewhere to stop if a vehicle breaks down.\"", "\"Water stops, damaged crossings, and space to turn. The things a person on foot might not need to notice.\"", "\"A second route. We shouldn't have to discover an alternative while the whole convoy waits.\""], ["What's it like at home?", "\"My sister's teaching again. Her last letter had a drawing from one of her pupils. It traveled farther than the report it came with.\"", "\"I've been away long enough that I should ask someone who's been there recently. I can tell you what I remember.\"", "\"I used to meet friends after work. I'd like an evening where nobody needs to know what road I took to get there.\""], ["How do you check a report?", "\"Ask when they passed, what they were driving, and what they saw themselves. Then compare it with the last report.\"", "\"I write down uncertainty. Leaving a blank is better than drawing a road we haven't found.\"", "\"Sometimes we can't check it ourselves. Then the report needs to say who told us and when.\""]],
    npc: { temper: "defensive", moralCode: "honorable", threatResponse: "guard", baseOpinion: 10, attack: { damage: "1d6", verb: "strikes at", styles: ["bash"] } }, more: { inventory: ["water_bottle", "ration_pack"], attrs: { faction: "mexico", catalogTalk: true } },
  }),
  // Trouble.
  st_mugger: make({
    noun: "alley mugger", words: ["mugger", "robber"], stats: [13, 12, 14, 11, 10], where: ["ruins", "road"], named: 0.2,
    desc: "Out of a doorway, scarf over the nose, knife held low. The hand's shaking. It'd be better if it weren't.",
    talk: ["\"Bag. On the ground. Don't make it a thing.\"", "\"I'm not a bad person. Bag.\"", "\"You've got shoes. You've got a *spare pair* of shoes.\"", "\"Don't look at me. Look at the wall. Please look at the wall.\""],
    idle: ["steps back into a doorway", "wipes a palm on their trousers and takes hold of the knife again", "whistles two notes, and waits for someone who doesn't whistle back"],
    day: [[7, 19, "leaning in a doorway, much too casually"], [19, 7, "standing where the light stops"]],
    looks: ["hollow-cheeked", "scarf-faced", "jittery", "desperate"], details: ["Their coat's far too good for them, and has somebody else's initials on it.", "They've taped the knife to their hand, so as not to drop it."],
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", personality: { bravery: 0.35, greed: 0.8, aggression: 0.6 } }, more: { wield: "knife", inventory: ["scrap"] },
  }),
  st_stair_robber: make({
    noun: "stairwell robber", words: ["robber", "thief"], stats: [15, 14, 11, 13, 10], where: ["ruins"], named: 0.25,
    desc: "Sitting on the third step with a pipe across their knees, as though they'd been told to wait there. \"Toll,\" they say.",
    talk: ["\"Toll. It's my stairs.\"", "\"It was one can yesterday. It's two today. That's inflation.\"", "\"You can go back the way you came. Oh. No. There's my cousin.\"", "\"I used to hold doors for people. I thought about that this morning.\""],
    idle: ["taps the pipe on a step, once per step, going up", "listens for feet", "rearranges a row of other people's hats"],
    day: [[8, 20, "sitting on the third step with a pipe"], [20, 8, "sitting on the third step with a pipe and a candle"]],
    looks: ["thick-necked", "heavy-lidded", "unshaven", "grinning"], details: ["There's a row of hats on the banister, none of them their size.", "They have a doorman's coat, brass buttons and all, and you can't tell if it's a joke."],
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless" }, more: { wield: "pipe", inventory: ["scrap", "canned_food"] },
  }),
  st_pipe_thief: make({
    noun: "pipe thief", words: ["thief", "stripper"], stats: [13, 13, 13, 12, 11], where: ["industrial", "ruins"], named: 0.4,
    desc: "Halfway into a wall with a hacksaw, copper pipe stacked neatly beside them. They look round at you with plaster in their hair.",
    talk: ["\"It's not nicking if the wall's fallen down. The wall was *going* to fall down.\"", "\"Copper's copper. I've stopped wondering what the water'll do.\"", "\"You didn't see me and I didn't see you, and nobody saw that kitchen.\"", "\"I put a bucket under it. I'm not an animal.\""],
    idle: ["saws a bit, stops to listen, and saws faster", "weighs a length of pipe in one hand", "holds a wall up with one shoulder, thoughtfully"],
    day: [[7, 13, "kipping in a bathtub with the plumbing gone"], [13, 20, "stacking copper by length, whistling"], [20, 7, "halfway into a wall with a hacksaw"]],
    looks: ["plaster-dusted", "shifty", "sinewy", "sheepish"], details: ["They've left an IOU on the wall. It's unsigned.", "They have a plumber's van key round their neck, and a plumber's hands."],
    asks: [["Aren't you breaking the building?", "\"It broke first.\"", "\"I built it! Well, the bathrooms. I know where all of it is.\"", "\"Somebody's going to. I take the runs that don't hold anything up. That's *craft*.\""], ["Who buys the copper?", "\"A man. There's always a man.\"", "\"Still-makers, wire people, an artist. The artist never pays.\"", "\"The shipyard, once. They made me fill in a form and then they made me a sandwich.\""]],
    npc: { temper: "defensive", threatResponse: "flee" }, more: { wield: "crowbar", inventory: ["copper_coil", "scrap"] },
  }),
  st_rust_collector: make({
    noun: "Rust Gang collector", words: ["collector", "ganger"], stats: [17, 15, 11, 14, 11], where: ["industrial", "road"], named: 0.4,
    desc: "Red-brown handprints down a sleeveless coat, a ledger on a chain, and a hammer that's doing the job a pen would usually do.",
    talk: ["\"You're in the book. Everyone's in the book.\"", "\"It's protection. From what? From Dennis. Dennis is over there.\"", "\"I hate this bit. I actually do. Hold still.\"", "\"The Boss says half. I'm supposed to say it louder than that.\""],
    idle: ["licks a thumb and turns a page", "knocks on a wall with a hammer and waits for an answer", "crosses a name out, slowly"],
    day: [[9, 18, "going down a list with a hammer"], [18, 9, "counting somebody else's things by a trash fire"]],
    looks: ["rust-daubed", "broken-nosed", "bored", "chain-hung"], details: ["The ledger's a school exercise book. It says 'Geography' on the front.", "They've a very small dog in their coat, who's shaking.", "They can't spell, and hit harder if you notice."],
    npc: { role: "raider", temper: "aggressive", moralCode: "ruthless", attack: { damage: "1d6", verb: "swings a hammer at", styles: ["bash"] } }, more: { inventory: ["scrap", "scrap", "canned_food"], attrs: { faction: "rust_gang" } },
  }),
};

/** Trades of the plateau, the coast and the mountains: never in the first pick of who stands where. */
export const COUNTRY_PEOPLE: Record<string, StreetPerson> = countryPeople(make);
for (const [id, p] of Object.entries(COUNTRY_PEOPLE)) {
  if (STREET_PEOPLE[id]) throw new Error(`Two kinds of street people are called ${id}`);
  STREET_PEOPLE[id] = p;
}

/** What ordinary survivors, traders and drifters do with a day; they had none of their own. */
export const EVERYDAY: Record<string, RoutinePart[]> = Object.fromEntries(Object.entries({
  survivor: [
    [6, 10, "warming both hands on a tin mug", "shaking out a blanket", "wringing out a shirt"],
    [10, 15, "mending a strap with wire", "turning over a heap of rubble for something useful", "peeling a potato in one long strip"],
    [15, 20, "sitting on an upturned bucket, watching who goes by", "carrying a bundle of sticks", "sorting a handful of screws by size"],
    [20, 24, "holding out both hands to a very small fire", "eating straight from the can, slowly, to make it last"],
    [0, 6, "sitting up in a blanket, wide awake", "keeping watch and trying not to nod", "rolled up in a coat, with one eye open",
      "poking a dead fire in case it isn't", "humming something, very low, to stay awake", "sitting back to back with a rolled-up tent",
      "looking up at where the plane lights used to be", "folding and unfolding a map with nothing left on it"],
  ],
  drifter: [
    [6, 13, "rolling up a bedroll", "looking at two roads, one after the other"],
    [13, 20, "sitting on a pack with one boot off", "whittling something that might be a spoon"],
    [20, 6, "lying on a bedroll with their hat tipped back, looking at the dark", "feeding twigs to a fire the size of a hand"],
  ],
  scavenger: [
    [6, 12, "unloading a shopping cart and laying things out on a blanket", "polishing a kettle with a sleeve"],
    [12, 19, "haggling with somebody over a single boot", "oiling the bad wheel of a shopping cart"],
    [19, 24, "packing up the blanket, best things last", "counting the day's takings into a sock"],
    [0, 6, "sitting with one foot on the shopping cart, just in case", "sorting buttons by feel", "asleep in all but name, both arms round a sack",
      "taking a clock apart by touch"],
  ],
} satisfies Record<string, [number, number, ...string[]][]>).map(([id, parts]) => [id, parts.map(([from, to, ...doing]) => ({ from, to, doing: doing as string[] }))]));

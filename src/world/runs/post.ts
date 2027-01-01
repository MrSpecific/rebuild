// The post: whoever keeps letters somewhere, and the people who take them in at the other end.
// There's always a bundle going, to a different place each day, and some of the letters are worth reading. That's between you and them.

import type { Template } from "../../engine/content";
import type { QuestDef } from "../../engine/quests";
import { fairPay, fairXp } from "../../engine/pay";
import { load, run } from "./kit";

export const POST_TEMPLATES: Record<string, Template> = {
  run_post: load("a bundle of post", ["bundle", "post", "mail", "letters"], 3, "Letters, tied with string and wrapped in a bit of shower curtain. Some have real stamps on. Some have a stamp drawn on. The knot's one of those you'd have to know how to do again.", "reading"),
};

interface Post {
  /** Whoever keeps it. */
  who: string;
  name: string;
  at: string;
  /** "at the courthouse downtown", after their name. */
  where: string;
  /** What the place is called on an envelope. */
  town: string;
  /** What they say as they hand a bundle over ({town} is where it's going), and when one comes in. */
  out: string;
  in: string;
  /** Where they send to. */
  to: string[];
}

export const POSTS: Record<string, Post> = {
  portland: {
    who: "who_teo_vance", name: "Teodoro Vance", at: "pdx_courthouse", where: "at the courthouse downtown", town: "Portland", to: ["bridal_veil", "longview", "salem", "st_johns", "seattle", "pendleton", "lewiston"],
    out: "\"{town}.\" Teo squares the bundle and doesn't let go of it straight away. \"I used to say it's only paper. Then I had to tell a man that his came four years late, and it said to meet her Tuesday. So. Quick as you can.\"",
    in: "Teo goes through them there and then, by street, with his lips moving. He stops at one, and goes back to it. \"I know this house,\" he says. \"She's still in it.\" He's got his coat on before you've sat down.",
  },
  bridal_veil: {
    who: "who_adelaide_firth", name: "Adelaide Firth", at: "gorge_bridal_veil", where: "at the post office at Bridal Veil", town: "Bridal Veil", to: ["portland", "stevenson", "timberline"],
    out: "Adelaide Firth franks each one by hand, dead square, including the ones with a potato print where a stamp should be. \"{town},\" she says. \"It's gone when it leaves this counter. I'd like that to go on being true.\"",
    in: "She has the postmark on them before you've got your pack off. \"It isn't for them, particularly,\" says Adelaide. \"They'd take it without. It's so that it says that on this day there was still somebody here.\"",
  },
  stevenson: {
    who: "who_tobias_grant", name: "Tobias Grant", at: "gorge_stevenson", where: "at his press in Stevenson", town: "Stevenson", to: ["bridal_veil", "maryhill", "longview"],
    out: "\"The letters come in here because the ink does.\" Tobias has two bundles, and is weighing them against each other. \"These are for {town}. I haven't read them. I should like that noted. It's been absolute agony.\"",
    in: "\"Letters! Capital. Who from? Who to? Did they say anything? Is she well?\" You say you only carried them. \"Nobody ever only carried anything,\" says Tobias, and writes that down.",
  },
  st_johns: {
    who: "commons_edie", name: "Edie Pritchard", at: "pdx_st_johns_town", where: "at her front window in St. Johns", town: "St. Johns", to: ["portland", "longview", "island"],
    out: "\"I'm at the window all day, so they leave them with me,\" says Edie, digging in a cardigan. \"These are for {town}. Don't fold them. Don't read them. If you do read them, you can tell me if there's anything good.\"",
    in: "Edie holds each one out at arm's length, and then has you read her the names. \"Him. Her. Oh, she'll be pleased. Him, he's dead, but his sister'll want it.\" She looks behind the last one, quickly, in case there was another.",
  },
  island: {
    who: "pdx_farmer", name: "the Sauvie Island farmer", at: "pdx_sauvie_farms", where: "at the farms on Sauvie Island", town: "Sauvie Island", to: ["st_johns", "longview"],
    out: "\"The pickers write home of a Sunday,\" says the farmer, and hands you a bundle with a corn-husk doll tied to it. \"{town}, that lot. There's a drawing of a pig in there that's got to get there flat.\"",
    in: "The farmer rings a bell, and people come in from the rows wiping their hands on themselves. It's gone very quiet. The ones who get something walk off a little way with it. The ones who don't start talking again first.",
  },
  longview: {
    who: "wa_longview_mayor", name: "the mayor of Longview", at: "wa_longview", where: "on the green at Longview", town: "Longview", to: ["portland", "astoria", "tacoma"],
    out: "\"It was this or bins,\" says the mayor, \"and I said I'd do the post.\" There's a bundle for {town}, and a list, and a second list to check the first one with. \"People will forgive you a lot if they get a letter. I'm up in the spring.\"",
    in: "The mayor reads the names out from the steps, and there's a cheer for every one, even the bill. \"Somebody's sent me a bill,\" says a man in the crowd, holding it up. He's delighted. \"They think I'm still good for it!\"",
  },
  astoria: {
    who: "or_cannery_steward", name: "the cannery steward", at: "or_astoria_cannery", where: "at the cannery in Astoria", town: "Astoria", to: ["longview", "newport", "portland"],
    out: "\"Nine, ten, eleven.\" The steward slaps them down like fillets. \"{town}. They'll smell of fish. They'll know it's from us. That's as good as a stamp.\"",
    in: "\"Knives down!\" It takes about a minute for the whole line to stop. The steward gives them out wet-handed, and people read with their elbows. A boy at the end is reading his out loud to four women who can't. He's changing bits as he goes along. You can tell by his ears.",
  },
  newport: {
    who: "or_harbourmaster", name: "the harbourmaster", at: "or_newport_bayfront", where: "on the bayfront at Newport", town: "Newport", to: ["astoria", "eugene", "salem"],
    out: "\"Comes in on the boats, goes out on whoever.\" The harbourmaster gives you a bundle for {town}, in oilskin. \"There's a lad on the Marguerite writes to the same girl every week. Never had one back. Doesn't stop him. Mind that one.\"",
    in: "The harbourmaster stops at the third one, and turns it over, and gets on the radio. \"Marguerite, Marguerite. Tell the lad.\" Out past the bar a boat puts its lights on, all of them, in the middle of the day.",
  },
  salem: {
    who: "or_valley_speaker", name: "the Speaker", at: "or_salem_capitol", where: "at the capitol in Salem", town: "Salem", to: ["portland", "eugene", "newport"],
    out: "\"We passed a law about the post,\" says the Speaker. \"It's a very good law. It says that somebody has to take it.\" There's a pause, of a parliamentary sort. \"This one's for {town}.\"",
    in: "\"Let the record show the mail came,\" says the Speaker, and a clerk writes that down. It's the first thing in the book for a week that nobody's voted against.",
  },
  eugene: {
    who: "or_eugene_organizer", name: "the organizer", at: "or_eugene", where: "at the assembly in Eugene", town: "Eugene", to: ["salem", "newport"],
    out: "\"We've a rota for carrying it, and nobody's on it, because I wrote the rota.\" The organizer hands you the bundle for {town}, a flapjack, and a leaflet about rotas. \"You're a volunteer. Thank you for volunteering.\"",
    in: "They're passed round the circle till they get to whoever they're for. Nobody looks, and everybody sees. One's for somebody who left in the spring. The organizer puts it up on the shelf with some others, all face to the wall, to be polite.",
  },
  timberline: {
    who: "or_lodge_host", name: "the lodge host", at: "or_timberline_hall", where: "at Timberline Lodge", town: "Timberline", to: ["bridal_veil", "maryhill"],
    out: "\"Guests will write postcards,\" says the host, \"of the lodge, naturally. I've four hundred left, and then I don't know what we'll do.\" The bundle for {town} is tied up with a curtain cord, with a tassel. \"You might mention that we have hot water. Tuesdays.\"",
    in: "The host lays them on a silver tray and carries it round the hall at shoulder height, bending from the waist at each chair. Somebody gets one from her husband. The host, without breaking step, puts a clean handkerchief on the tray and goes round again.",
  },
  maryhill: {
    who: "or_maryhill_keeper", name: "the curator of Maryhill", at: "wa_maryhill", where: "at the museum at Maryhill", town: "Maryhill", to: ["stevenson", "timberline", "leavenworth"],
    out: "\"I've queens' letters under glass here,\" says the curator, \"asking for money, mostly. These are better.\" The bundle for {town} is in tissue. \"There's one in there about a cow. I do hope somebody keeps it.\"",
    in: "\"Oh, thank you. May I?\" The curator holds one up to the light, for the watermark. \"This is the back of a wallpaper sample. This is a page of Leviticus. This is a parking ticket!\" That's all before the names. The names go in the visitors' book, since they've visited.",
  },
  leavenworth: {
    who: "wa_innkeeper", name: "the innkeeper", at: "wa_leavenworth", where: "at the inn in Leavenworth", town: "Leavenworth", to: ["maryhill", "seattle"],
    out: "\"Ze post!\" booms the innkeeper, and drops it, and picks it up. \"It's for {town}. It is ze whole town's. Zere is also a pretzel. Ze pretzel is not post. Ze pretzel is for you.\"",
    in: "They're read aloud on Saturdays, before the dancing, if people don't mind, and it turns out that people don't. Somebody's sister's had twins. The entire inn drinks to twins that nobody in it has met, twice, once each.",
  },
  seattle: {
    who: "wa_market_master", name: "the market master", at: "wa_pike_place", where: "at Pike Place Market, in Seattle", town: "Seattle", to: ["tacoma", "port_townsend", "portland", "vancouver"],
    out: "The market master pulls a bundle out from under the ice. \"{town}. We sort it on the fish counter, where the light's good. If somebody complains about a scale, tell them it's lucky.\"",
    in: "\"MAIL!\" yells the market master, and somebody forty feet away yells it back, and then the bundle's in the air, over the halibut, end over end. They catch it. They always catch it. \"We dropped one in the first year,\" says the market master. \"We don't talk about it.\"",
  },
  tacoma: {
    who: "wa_dispatcher", name: "the dispatcher", at: "wa_tacoma_port", where: "at the hiring hall in Tacoma", town: "Tacoma", to: ["seattle", "longview"],
    out: "\"One job,\" the dispatcher reads out, to a hall with only you in it. \"{town}. Paper goods. No lifting to speak of.\" You put your hand up. \"Goes to the one with their hand up,\" says the dispatcher, and stamps it.",
    in: "The dispatcher chalks the names up on the board where the ships used to go. Under BERTH it says where they usually sit. Under CARGO, all the way down, it says LETTER, LETTER, LETTER.",
  },
  port_townsend: {
    who: "wa_boatwright", name: "the boatwright", at: "wa_port_townsend", where: "in the yard at Port Townsend", town: "Port Townsend", to: ["seattle", "victoria"],
    out: "The boatwright has them in a box with a lid that fits so well it sighs. \"{town}. You can keep the box, if you need one. I only made it so I'd have somewhere to put them.\"",
    in: "\"There's one for me,\" says the boatwright, surprised, and planes a whole plank before opening it. \"She says she's got the boat I built her. She says it doesn't leak.\" It's another plank's length before anything else gets said. \"Well, it wouldn't.\"",
  },
  victoria: {
    who: "bc_harbour_master", name: "the harbour master", at: "bc_inner_harbour", where: "on the Inner Harbour at Victoria", town: "Victoria", to: ["port_townsend", "vancouver"],
    out: "\"It's still the Royal Mail, technically,\" says the harbour master. \"Nobody's told us it isn't.\" The bundle for {town} has a crown on the tag, in crayon. \"I'm meant to ask if you've any fruit.\"",
    in: "The harbour master signs, dates and countersigns, and salutes, very slightly, not you but the bundle. Then they find the one from their brother, and sit down on a bollard, hat and all.",
  },
  vancouver: {
    who: "bc_gastown_trader", name: "the Gastown trader", at: "bc_gastown", where: "by the steam clock in Gastown", town: "Vancouver", to: ["victoria", "seattle"],
    out: "\"I don't make a penny on the letters,\" says the trader. \"You tell people that. It gets them over to the cart. {town}, these, and there's a fella who's proposing in one of them, so if it gets wet, don't come back.\"",
    in: "The trader holds them till the clock goes, and then gives them out in the steam, which is pure theatre, and there's a crowd for it. \"She said yes!\" somebody shouts from the back. The trader sells eleven hats in four minutes.",
  },
  // ---------- The heartland ----------
  old_town: {
    who: "who_agnes_merrow", name: "Agnes Merrow", at: "church", where: "at St. Brigid's, in Echo", town: "Echo", to: ["rest_stop", "cedar_vale"],
    out: "\"One writes to the last address,\" says Agnes Merrow, tying the string, \"and one doesn't expect anything. That's called good manners. I have two pounds on it, all the same, with the verger.\" They're for {town}.",
    in: "She takes them over to the wall, to the list, and goes down it with a finger. At the fourth letter the finger stops. She uncaps the pen. It's ink, not pencil. She doesn't make any fuss about it, and she has to have two goes at putting the cap back.",
  },
  rest_stop: {
    who: "hl_pilar", name: "Pilar the dispatcher", at: "i_rest_stop", where: "at the rest stop on the interstate", town: "the rest stop", to: ["old_town", "stilts", "cedar_vale", "pendleton"],
    out: "\"Light load, one stop: {town}.\" Pilar's got you down on her arm already, between two trucks that don't run. \"You're not a truck. I know you're not a truck. Let me have this.\"",
    in: "Pilar writes the time down, and compares it with a time she'd written before, and looks at you with something close to love. \"On the road,\" she says. \"Something moved on it.\"",
  },
  stilts: {
    who: "hl_ruth", name: "Ruth", at: "stilt_village", where: "at the Stilt Village, in the marsh", town: "the Stilt Village", to: ["rest_stop"],
    out: "\"We keep them up in the roof, out of the wet,\" says Ruth, and hands down a bundle for {town}, wrapped in eel skin. \"There's one there from me. It's to my dad. You needn't say what my face was doing.\"",
    in: "It goes along the walkways hand to hand, and you can hear it go, one door and then the next. Ruth stays where she is. \"I'm only waiting for the tide,\" she says. When there's one for her as well, she says it's about the tide.",
  },
  cedar_vale: {
    who: "hl_odile", name: "Odile the millwright", at: "cv_hall", where: "in the saw hall at Cedar Vale", town: "Cedar Vale", to: ["rest_stop", "old_town"],
    out: "\"I don't write,\" says Odile. \"I haven't got the fingers. They do, though.\" She gives you the bundle for {town}. The labels are all shingles, with the addresses burned in. \"Those'll get there. Paper gets there if it feels like it.\"",
    in: "Odile stops the saw. You hadn't known how loud it was. People come in with shavings in their hair and stand about, and she gives them out by reading the names off at the top of her voice, because she's forgotten that the saw's stopped.",
  },
  // ---------- East, over the mountains ----------
  pendleton: {
    who: "who_vic_amato", name: "Vic Amato", at: "or_pendleton_underground", where: "at the bunks in the Pendleton Underground", town: "Pendleton", to: ["rest_stop", "walla_walla", "portland", "enterprise"],
    out: `"Every bunk's got a shelf, and every shelf's got a letter on it that somebody means to send." Vic has been round and collected them. "These are for {town}. I told people it was going today. I've been telling them that since Monday."`,
    in: `Vic puts one on each pillow and doesn't say anything about it. Then he goes and stands at the bottom of the stairs, with his lantern, to watch people come in and find them.`,
  },
  walla_walla: {
    who: "who_bea_lindahl", name: "Bea Lindahl", at: "wa_fort_walla_walla", where: "at the forge in Fort Walla Walla", town: "Walla Walla", to: ["pendleton", "lewiston", "leavenworth"],
    out: `"They leave them with me because I'm always in," says Bea. She wipes her hands before she touches the bundle. "{town}. One of those is mine. It's a bill, but I put something nice at the bottom."`,
    in: `Bea hangs them on the nails above the forge, where it's dry, and people come by all afternoon and look for their own names. By evening there's only one left up there. "He'll be in Saturday," says Bea. She turns it so that it faces the room.`,
  },
  lewiston: {
    who: "id_river_pilot", name: "the river pilot", at: "id_lewiston", where: "at the port in Lewiston", town: "Lewiston", to: ["walla_walla", "enterprise", "portland"],
    out: `"I'd take it down myself, if I had a lock that worked," says the pilot, and hands you the bundle. "It's for {town}. The crew's been writing home all winter. I read the envelopes, I didn't read the insides. One of them's addressed to a dog."`,
    in: `The pilot blows the boat's whistle, and six people come up out of the engine room with oil to the elbows, and hold their letters by the corners. Nobody does any more work that day. The pilot says that's what comes of it, and goes off to read one.`,
  },
  enterprise: {
    who: "or_outfitter", name: "the outfitter", at: "or_enterprise", where: "in Enterprise, under the Wallowas", town: "Enterprise", to: ["pendleton", "lewiston"],
    out: `"These came down out of the hills on a mule." The outfitter knocks the dust off the bundle. "{town}. Some of them are written on feed sacks. There's folks up there who won't come to town, and they'll still walk ten miles to hand me a letter."`,
    in: `The outfitter sorts them into saddlebags by trail. "That one's two days in. That one's four, and he'll make out he doesn't care." They buckle it shut. "He'll be stood at the gate, though. He always is."`,
  },
};

/** What's in one, if you look. */
const LETTERS: { text: string; usd?: number }[] = [
  { text: "You get one open. \"Dear Mum, I'm not dead! I know I said I'd write. I've got a job and a dog. The dog's called Mum. That's a compliment.\"" },
  { text: "You get one open. There's a birthday card with a cake on it, and it's signed by eleven people, and folded inside there's some money. \"For Theo. He's 6. Get him something that isn't useful.\"", usd: 40 },
  { text: "You get one open. \"You asked if I'd forgiven you. I've had this letter by me since March, and I keep on sharpening the pencil. I'll say this. I've kept your boots.\"" },
  { text: "You get one open. It's a recipe for plum cake, and it's exact. Then, at the bottom, in the same careful hand: \"Your father passed on the ninth. I didn't know where to put it.\"" },
  { text: "You get one open. \"Here's what I owe you. I know you'll say I don't. You sat up with her, and I went out and chopped wood. I've been paying it off in my head for two years, and I'd like to stop.\"", usd: 70 },
  { text: "You get one open. It's a child's drawing of a pig, very large, with a house next to it, very small. On the back it says, \"This is to scale.\"" },
  { text: "You get one open. \"Sir. With reference to your letter about my rooster. I've read it to him, and he stands by every word.\"" },
  { text: "You get one open, and there's no letter in it. There's a house key, a bus ticket from before, and some money folded very small.", usd: 55 },
];

/** Hours on the road between one post and another, by the usual way. test/pay.test.ts checks them against the map. */
export const POST_ROADS: Record<string, number> = {
  "portland st_johns": 1, "island st_johns": 1, "old_town rest_stop": 1, "bridal_veil stevenson": 3,
  "bridal_veil portland": 5, "rest_stop stilts": 5, "seattle tacoma": 6, "port_townsend victoria": 8,
  "island longview": 10, "cedar_vale old_town": 10, "longview st_johns": 11, "longview portland": 12,
  "cedar_vale rest_stop": 12, "bridal_veil timberline": 15, "port_townsend seattle": 15, "maryhill stevenson": 16,
  "vancouver victoria": 16, "portland salem": 16, "astoria longview": 17, "eugene salem": 22,
  "maryhill timberline": 23, "longview stevenson": 24, "newport salem": 24, "eugene newport": 26,
  "astoria portland": 27, "longview tacoma": 30, "leavenworth seattle": 33, "seattle vancouver": 37,
  "astoria newport": 40, "portland seattle": 48, "leavenworth maryhill": 50,
  "pendleton rest_stop": 8, "pendleton walla_walla": 12, "lewiston walla_walla": 26, "enterprise lewiston": 29,
  "enterprise pendleton": 39, "leavenworth walla_walla": 75, "pendleton portland": 65, "lewiston portland": 100,
};
const roadHours = (a: string, b: string) => POST_ROADS[[a, b].sort().join(" ")] ?? 8;

export const POST_RUNS: Record<string, QuestDef> = Object.fromEntries(Object.entries(POSTS).flatMap(([from, a], i) => a.to.map((to, j) => {
  const b = POSTS[to]!, road = roadHours(from, to), letter = LETTERS[(i * 3 + j) % LETTERS.length]!;
  const id = `post_${from}_${to}`;
  return [id, run({
    id, title: `Post for ${b.town}`, from: a.who, cargo: "run_post", post: true, every: 48, road, hours: 12 * Math.ceil((96 + road * 5) / 12),
    to: b.who, toName: b.name, at: b.at, where: b.where, label: `Take the post to ${b.name} ${b.where}`,
    ask: "Is there any post to go?", hand: `Post, from ${a.town}.`,
    offer: a.out.replace("{town}", b.town), complete: b.in,
    what: "\"Letters. That's what the envelopes are for, so that you don't have to ask.\"",
    inside: { ...letter, sealed: true },
    pays: { xp: fairXp(road), usd: fairPay({ hours: road, weight: POST_TEMPLATES.run_post!.item!.weight }), deed: "carried the post", standing: {} },
  })];
})));

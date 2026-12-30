// What people known by their trade are actually called. They're "the dispatcher" to everybody passing through,
// and stay that in the room, in jobs and on the map; ask one, and you'll know them by name from then on.
//
// The names are ones anybody might have, since most of these people are "they" in the game. The few with
// pronouns here have them already in what's written about them.

import { CHARACTERS } from "../../engine/characters";
import { TEMPLATES } from "../../engine/content";
import { PRONOUNS } from "../../engine/pronouns";

export const CALLED: Record<string, { name: string; says: string; pronouns?: "she/her" }> = {
  // The Gorge
  gorge_lodge_keeper: { name: "Bernie Calloway", says: `"Bernie Calloway, love. It's on the badge." There's a badge, under the apron, under a second apron. It says TRAINEE.` },
  gorge_dam_keeper: { name: "Sandy Voight", says: `"Voight. Sandy." The dam keeper points at a row of lockers. One of them has VOIGHT on it. All the others do as well, in different handwriting. "They gave me the keys. I got bored."` },
  gorge_captain: { name: "Ollie Brandvold", says: `"Captain'll do." You wait. "Ollie. Ollie Brandvold. My mother named me after a ferry, and she never told me until I'd bought a boat."` },
  gorge_toll_boss: { name: "Kelly Strand", says: `"Why?" says the toll boss. Then, "Kelly Strand. The newspaper's printed it often enough. They spell it right, I'll give them that."` },
  gorge_orchardist: { name: "Merritt Shoup", says: `"Merritt Shoup. There's been a Merritt every other generation. It's on the big barn, but that one isn't me."` },
  // Washington
  wa_longview_mayor: { name: "Leslie Rudd", says: `"Leslie Rudd. Oh, please do. Everyone's started calling me 'Mayor', and I keep looking behind me."` },
  wa_dispatcher: { name: "Frankie Malone", says: `"Malone! Frankie Malone! Third Malone on this board!" There are three brass tags on the wall, and the last is a good deal shinier than the others.` },
  wa_market_master: { name: "Toni Albrecht", says: `"Toni Albrecht, love. Albrecht's Tulips. I've still got the apron, but I had to unpick the tulips, because people kept asking me for some."` },
  wa_shipwright: { name: "Jo Pickering", says: `"Jo Pickering. I've put it on the inside of every boat, under the paint. You'd have to sink one to find it."` },
  wa_hangar_boss: { name: "Dale Swenson", says: `"Dale Swenson. Badge number four-oh-one-seven." The badge is still clipped on. "I know. I don't have to wear it. I tried a week without and I kept getting to the door and stopping."` },
  wa_boatwright: { name: "Rory Maclean", says: `"Rory Maclean. Rory. My students called me Mister Adze, and I never found out if it was meant nicely."` },
  wa_logger_boss: { name: "Billie Rasmussen", says: `"BILLIE RASMUSSEN!" A chainsaw stops somewhere behind you. "Sorry. Billie. That was my outdoor voice."` },
  wa_falls_keeper: { name: "Noor Aziz", says: `"Noor Aziz. It means light. I know. I was an electrical engineer for nineteen years, and there was not one colleague who could leave it alone."` },
  wa_pass_ranger: { name: "Casey Lindholm", says: `"Casey Lindholm." The ranger says it, and then looks as if that might have been a lot of talking.` },
  wa_rancher: { name: "Shelby Hargrove", says: `"Shelby Hargrove. The horse is Senator. He'd want to be introduced."` },
  wa_orchardist: { name: "Lindsey Sato", says: `"Lindsey Sato! Sato Orchards. My grandfather had it painted on the barn, and in 1942 the neighbors kept it painted for him till he got back. We still take them pears."` },
  wa_innkeeper: { name: "Chris Dombrowski", says: `"Klaus!" says the innkeeper. A person carrying glasses goes past behind and says, "Morning, Chris." There's a short silence. "Klaus to the guests," says Chris Dombrowski.` },
  wa_pen_sergeant: { name: "Morgan Estes", says: `"Estes. Morgan. It was 'Sarge' for twenty years. We had a vote on whether they'd go on with that, and it came out in favor. I was touched. Somebody told me later they couldn't remember my name."` },
  wa_tank_engineer: { name: "Joyce Haldane", says: `"Joyce Haldane. Doctor, if you're from the government, and Joyce if you aren't."`, pronouns: "she/her" },
  wa_market_cook: { name: "Amparo Ríos", says: `"Amparo Ríos! Ríos, like rivers. There were two of us, once, on the sign. I painted out the other one. You can still see it when it rains."`, pronouns: "she/her" },
  // British Columbia
  bc_intake_officer: { name: "Simran Gill", says: `"Simran Gill. I always say mine first. It's easier to give somebody your name when you've been handed one."` },
  bc_harbour_master: { name: "Alex Drummond", says: `"Alex Drummond. It's really Tsawwassen Drummond, on account of where the ferry was. My mother was very grateful to the crew. You'll keep that to yourself."` },
  bc_gastown_trader: { name: "Sunny Leung", says: `"Sunny Leung! It used to be on the T-shirts. 'I got it from Sunny.' I've four hundred left, if you know anybody who's a medium."` },
  // Oregon
  or_cannery_steward: { name: "Lou Niemi", says: `"Niemi. Lou. Look for the Niemis on the memorial by the bar, and there's nine, so I stay on the dock."` },
  or_cheesemaker: { name: "Pat Zwald", says: `"Pat Zwald. I know. Pat. With butter. You can have that one for free, everybody else has."` },
  or_harbourmaster: { name: "Merrill Coe", says: `"Coe. Merrill Coe. Say 'Coe' on the radio and people think you've been cut off."` },
  or_marine_biologist: { name: "Robin Tanaka", says: `"Robin Tanaka! There's a sea slug named after me. Well, after my grant."` },
  or_lighthouse_keeper: { name: "Leigh Ambrose", says: `"Leigh Ambrose." The keeper has to clear their throat for it. "Excuse me. I don't think I've said that since about August."` },
  or_winemaker: { name: "Dominique Vasseur", says: `"Dominique Vasseur. On the label it's only 'Vasseur'. My father said, if they need the first name, then they aren't customers, they're friends, and you'll lose money."` },
  or_goose_curator: { name: "Val Pruitt", says: `"Val Pruitt. Volunteer number sixty-three. The other sixty-two were very good, too."` },
  or_abbey_cellarer: { name: "Fidelis", says: `"Fidelis. You're given a new one when you come in. It was Kevin before." The cellarer smiles down at the dough. "There's nothing wrong with Kevin. I only thought it would be harder to bake for God as Kevin."` },
  or_valley_speaker: { name: "Terry Goodnight", says: `"Terry Goodnight. Yes, really. I once closed a nine-hour session just by introducing myself."` },
  or_agronomist: { name: "Kiran Mehta", says: `"Kiran Mehta. There's a bean called after me. Mehta's Early. It's always late."`, pronouns: "she/her" },
  or_eugene_organizer: { name: "Ash Mehta", says: `"Ash. Ash Mehta. We don't really do last names here, we had a meeting about it. But my mother'd kill me."` },
  or_pass_warden: { name: "Sam Tolle", says: `"Tolle. Sam. It's on the back of the jacket. The jacket was my uncle's, but he was a Sam as well."` },
  or_lodge_host: { name: "Jules Perrin", says: `The host draws up to full height. "Jules Perrin, at your service." A piece of the ceiling drops into a bucket behind the desk. "At your service," the host says again, a little louder.` },
  or_maryhill_keeper: { name: "Blair Fenwick", says: `"Blair Fenwick. Acting Curator. I've been acting for some years now, and I'm beginning to believe it."` },
  or_mill_boss: { name: "Gale Whitaker", says: `"Gale Whitaker. I wove it into the edge of the first good blanket I made. Then they sold it to somebody in Ohio."` },
  or_sale_boss: { name: "Mickey Tarrant", says: `"MickeyTarrantladiesandgentlemen!" It comes out as a single word. The auctioneer takes a breath. "Mickey Tarrant. I've only got the one speed for it."` },
  or_frog_grower: { name: "Marty Fenn", says: `"Marty Fenn!" You can hear the cherry. The grower gets rid of the stone, politely, and tries again. "Marty Fenn."` },
  or_pass_keeper: { name: "Hollis Tuttle", says: `"Hollis Tuttle. If you hear anybody shouting 'Tuttle' in a snowstorm, that's not swearing. That's for me."` },
  or_elk_hunter: { name: "Wynn Tuttle", says: `"Wynn." The hunter goes back to the hide. It's some time before there's any more. "Tuttle. I kept it. Seemed like a lot of paperwork."` },
  or_dispatcher: { name: "Jackie Sandoval", says: `"Jackie Sandoval, Union Pacific, La Grande Subdivision! I answer to Jackie, Sandoval, Dispatch, and any long blast on a horn."` },
  or_hot_lake_nurse: { name: "Marianne Yost", says: `"Marianne Yost. You'll hear people here call me 'Matron'. They started it as a joke, and now they stand up when I come in, so I've let it go on."`, pronouns: "she/her" },
  or_assayer: { name: "Lee Marchetti", says: `"Marchetti." The assayer looks you over, and decides something. "Lee."` },
};

/** Three ways of asking, so that it isn't the same words in every town. */
const ASKS = ["What's your name?", "I never asked your name.", "What do your friends call you?"];

/** The ones you've been told are yours to use. */
export const nameFlag = (id: string): string => `name:${id}`;

/** Lets each be asked, and be found by name. Run it once everybody's in the catalog. */
export function registerNames(): string[] {
  const missing: string[] = [];
  Object.entries(CALLED).forEach(([id, { name, says, pronouns }], n) => {
    const c = CHARACTERS[id], t = TEMPLATES[id];
    if (!c || !t) return void missing.push(id);
    if (c.called) return;
    c.called = name;
    if (pronouns) t.pronouns = { ...PRONOUNS[pronouns]! };
    const told = [{ flag: nameFlag(id) }, { trust: 1 }];
    c.nodes[c.start]!.options.push({ text: ASKS[n % ASKS.length]!, answer: says, to: c.start, when: { not_flag: nameFlag(id) }, do: told });
    t.keywords = [...t.keywords, ...name.toLowerCase().split(" ").filter((w) => !t.keywords.includes(w))];
  });
  return missing;
}

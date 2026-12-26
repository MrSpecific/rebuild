/**
 * What's poured behind a bar. Every bar has its own card: one drink of each sort, picked from these by
 * where the bar is, so regulars get to know it. Some customers order by name, and you have to know what
 * goes in it. Some only say how they feel, and you have to know the card.
 */
import type { ShiftTask, Way } from "./shifts";
import type { Rng } from "./rng";

export type Sort = "hot" | "soft" | "strong" | "sweet" | "sour" | "long";
export interface Drink { name: string; sort: Sort; base: string; with: string }

const d = (sort: Sort, name: string, base: string, w: string): Drink => ({ sort, name, base, with: w });
export const DRINKS: Drink[] = [
  d("hot", "the Pilot Light", "hot cider", "a clove and a burnt orange peel"),
  d("hot", "the Night Watch", "chicory coffee", "a slug of whiskey"),
  d("hot", "the Wet Coat", "hot water", "rum and a lump of butter"),
  d("soft", "the Designated Driver", "cold mint tea", "crushed raspberries"),
  d("soft", "the Clean Slate", "well water", "cucumber and a pinch of salt"),
  d("soft", "the School Night", "apple juice", "grated ginger"),
  d("strong", "the Burnside", "potato vodka", "one drop of pine bitters"),
  d("strong", "the Load-Bearing Wall", "corn whiskey", "nothing at all"),
  d("strong", "the Last Bus", "plum brandy", "black pepper"),
  d("sweet", "the Rose Parade", "sloe gin", "rosehip syrup"),
  d("sweet", "the Sunday Best", "blackberry wine", "honey"),
  d("sweet", "the Old Money", "pear brandy", "condensed milk"),
  d("sour", "the Parking Ticket", "gin", "vinegar and beet juice"),
  d("sour", "the Ex", "rye", "green apple and no sugar"),
  d("sour", "the Tide Table", "vodka", "pickle brine"),
  d("long", "the Slow Boat", "thin beer", "a splash of cider"),
  d("long", "the Allotment", "elderflower fizz", "a little gin"),
  d("long", "the Front Porch", "cold black tea", "peach brandy"),
];
const SORTS: Sort[] = ["hot", "soft", "strong", "sweet", "sour", "long"];

/** What people say when they don't know the card. */
export const ASKS: Record<Sort, string[]> = {
  hot: ["holds both hands out over the candle. \"Whatever you've got that steams.\"", "is shivering too hard to read the card. \"Warm me up.\"", "says, \"I've been on a roof since four this morning. I can't feel my face.\""],
  soft: ["says, \"I've got the watch at midnight, and I need to be able to count.\"", "turns a small wooden token over and over. \"Two years on Thursday. What can I have?\"", "says, \"Nothing with a kick. I've a horse to get home, and she's worse than me.\""],
  strong: ["puts a hat down on the bar, very carefully. \"I buried somebody today. Don't be kind to me about it.\"", "says, \"What takes the varnish off? I'll have that.\"", "says, \"Small glass. No fruit. I want to feel it land.\""],
  sweet: ["leans in. \"Something that tastes like pudding. If you tell my crew, I'll deny it.\"", "says, \"It's my birthday. I'd like it to taste like one.\"", "looks at the bottles with deep suspicion. \"I don't like drink. I like jam. Is there one like that?\""],
  sour: ["says, \"Everything's been turnip for a month. Wake my mouth up.\"", "says, \"Sharp. Sharper than that. I want my eyes to water.\"", "says, \"Nothing sugary. I want one that argues back.\""],
  long: ["settles in and hangs up a coat. \"I'm here till closing. Give me something I can take my time over.\"", "says, \"I've been haying. I want a big one, and I don't want to fall off this stool.\"", "says, \"Tall and easy. I've a long story to tell, and I'll need something to do with my hands.\""],
};
const NAMED = ["slaps the bar. \"{drink}, and don't let me see you look it up.\"", "holds up one finger. \"{drink}.\"", "says, \"{drink}, please, same as always,\" though you've never met.", "reads the whole card twice, and then says, \"{drink}, I think. Yes. {drink}.\""];
/** Who comes in, when nobody who's really here wants anything. */
const PATRONS = ["A ferry hand", "Somebody with a goose under one arm", "A caravan driver", "A courier, still out of breath,", "A roofer", "A schoolteacher", "One of the card players", "Somebody in a wedding suit, alone,", "A salvager with plaster in their hair", "An old sailor", "A tired medic", "Somebody who's plainly just been in an argument"];

const RIGHT = ["One sip. The shoulders come down about an inch.", "They look at the glass, then at you, and put a little extra on the bar.", "\"That's the one.\"", "They don't say anything. They don't put it down, either.", "They close their eyes for a second. When they open them, they're nicer.", "\"Who taught you that?\" You nod at the card.", "They turn round on the stool, to face the room.", "It's gone before you've put the bottle back.", "\"Huh,\" they say, and then, a bit later, \"Huh.\"", "Somebody further down points at it, and says, \"One of those.\""];
const SLOPPY = ["It's the right drink. A fair amount of it is on the bar.", "Right idea, heavy hand. They drink it, slowly, and wince at the end.", "You drop the first glass. The second one's fine."];
const WRONG_NAMED = ["A sip, and a long look. \"I don't know what this is. It isn't what I asked for.\"", "They push it back across the bar with one finger.", "\"Somebody's told you wrong,\" they say, quite kindly, and leave it."];
const WRONG_MOOD = ["They're polite about it. It's still mostly there when they go.", "They look at it the way you'd look at somebody else's hat.", "\"Did you hear a word I said?\""];

/** Fixed for each bar: the card is the same every night. */
export function cardFor(area: string): Drink[] {
  let h = 7;
  for (const c of area) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return SORTS.map((sort, i) => {
    const of = DRINKS.filter((x) => x.sort === sort);
    return of[Math.floor(h / 3 ** i) % of.length]!;
  });
}

const mix = (base: string, w: string) => `${base} with ${w}`;
export const cardText = (area: string): string =>
  ["The card behind the bar:", ...cardFor(area).map((x) => `  ${x.name[0]!.toUpperCase()}${x.name.slice(1)}: ${mix(x.base, x.with)}.`)].join("\n");

function shuffled<T>(rng: Rng, list: T[]): T[] {
  const left = [...list], out: T[] = [];
  while (left.length) out.push(left.splice(Math.min(left.length - 1, Math.floor(rng.next() * left.length)), 1)[0]!);
  return out;
}

/** One customer. `served` is what's been asked for this shift, so nobody orders the same thing twice running. */
export function order(area: string, rng: Rng, served: string[], people: string[]): ShiftTask {
  const card = cardFor(area), open = card.filter((x) => !served.includes(`drink:${x.sort}`));
  const want = rng.pick(open.length ? open : card)!;
  const who = people.length && rng.next() < 0.35 ? rng.pick(people)! : rng.pick(PATRONS)!;
  const others = shuffled(rng, card.filter((x) => x !== want));
  const good = rng.pick(RIGHT)!, bad = rng.pick(SLOPPY)!;
  const way = (label: string, right: boolean, id: string, no: string[]): Way => ({ id, label, skill: "cooking", fit: 1, good, bad: right ? bad : rng.pick(no)!, ...(right ? {} : { wrong: true }) });
  const byName = rng.next() < 0.5;
  const ways = byName
    ? [way(mix(want.base, want.with), true, "right", WRONG_NAMED),
      way(mix(want.base, others[0]!.with), false, "a", WRONG_NAMED),
      way(mix(others[0]!.base, want.with), false, "b", WRONG_NAMED),
      way(mix(others[1]!.base, others[1]!.with), false, "c", WRONG_NAMED)]
    : [want, ...others.slice(0, 3)].map((x) => way(x.name, x === want, x.sort, WRONG_MOOD));
  const line = byName ? rng.pick(NAMED)!.replaceAll("{drink}", want.name.replace(/^t/, "T")) : rng.pick(ASKS[want.sort])!;
  return { id: `drink:${want.sort}`, say: `${who} ${line}`, ways: shuffled(rng, ways) };
}

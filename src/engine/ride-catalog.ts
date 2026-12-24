/**
 * What there is to ride, row and drive (transport.ts has the rules). Each kind has a few looks, so
 * two pickups on the same road aren't the same pickup. The parts they break are ordinary items.
 */
import { TEMPLATES, type Template } from "./content";
import { FIND_TABLES } from "./scavenge";
import type { Rideable } from "./types";

export interface RideKind {
  /** What it is, for short: "the pickup". */
  noun: string;
  on: "land" | "water";
  /** What makes it go: a tank, a horse's wind, or whoever's holding the paddles. */
  power: "fuel" | "stamina" | "arms";
  seats: number;
  /** Goes where the road doesn't: footpaths, and off through the trees. */
  trails?: true;
  /** Share of the hours and the effort of doing it on foot. */
  hours: number; effort: number;
  /** Out of a tank of 100: each step, each hour it would have been on foot, and each journey ('travel'). */
  step: number; hour: number; trek: number;
  /** Share of the usual wait between journeys. */
  wait: number;
  /** Help in getting away from a fight. */
  flee: number;
  /** Chance each step that next door hears it. */
  noise: number;
  /** Holds this much besides people. */
  cargo: number;
  /** What can go wrong with it. */
  parts: readonly string[];
  /** "You ... north.", "Ana ... off north". */
  go: readonly [string, string];
  /** How you're with it: "in", "on". And who's in charge of it. */
  at: "in" | "on"; lead: string;
  words: string[];
  looks: [name: string, desc: string][];
}

const motor = { on: "land", power: "fuel", effort: 0.05, step: 0.5, hour: 2.5, trek: 25, wait: 0.25, flee: 8, noise: 0.3, at: "in", lead: "at the wheel", go: ["drive", "drives"] } as const;
const rowed = { on: "water", power: "arms", hours: 1, effort: 1 / 3, step: 0, hour: 0, trek: 0, wait: 0.75, flee: 5, noise: 0, parts: ["duct_tape"], at: "in" } as const;

export const RIDES: Record<Rideable, RideKind> = {
  canoe: {
    ...rowed, noun: "canoe", seats: 2, cargo: 60, go: ["paddle", "paddles"], lead: "with the paddle", words: ["canoe", "boat", "paddle"],
    looks: [
      ["a green canoe", "Eighteen feet of dented green plastic with a wooden yoke, and two paddles that don't match."],
      ["a patched canoe", "Fibreglass, once red. Somebody has patched it, then patched the patches."],
      ["an aluminium canoe", "It has SUMMER CAMP 14 stencilled on the bow, and it booms like a drum when you knock it."],
    ],
  },
  rowboat: {
    ...rowed, noun: "rowboat", seats: 4, cargo: 150, go: ["row", "rows"], lead: "at the oars", words: ["rowboat", "boat", "dinghy", "oars"],
    looks: [
      ["a tarred rowboat", "A heavy wooden boat, black with tar, with a coffee tin wedged under the seat for bailing."],
      ["a blue rowboat", "Broad and slow, painted blue so many times that the oarlocks have gone soft."],
      ["a tin rowboat", "Flat-bottomed and light. There are fish scales stuck to everything."],
    ],
  },
  skiff: {
    ...rowed, noun: "skiff", power: "fuel", seats: 4, hours: 0.3, effort: 0.05, step: 1, hour: 4, trek: 25, wait: 0.25, flee: 8, noise: 0.3, cargo: 200,
    parts: ["pdx_spark_plugs", "duct_tape"], go: ["steer", "steers"], lead: "at the tiller", words: ["skiff", "boat", "motorboat", "outboard"],
    looks: [
      ["an aluminium skiff", "A flat-bottomed work skiff with an outboard on the back, its cowling held down with a bungee cord."],
      ["a crabber's skiff", "Wide, white and scarred, with a small outboard and a smell that will outlive everyone."],
    ],
  },
  horse: {
    noun: "horse", on: "land", power: "stamina", trails: true, seats: 2, hours: 0.5, effort: 0.25, step: 0.5, hour: 4, trek: 40, wait: 0.5, flee: 6, noise: 0, cargo: 50, parts: [],
    go: ["ride", "rides"], at: "on", lead: "in the saddle", words: ["horse", "mare", "pony"],
    looks: [
      ["a bay horse", "Brown, with a black mane full of burrs. The halter has been on so long it's left its shape."],
      ["a grey horse", "Tall, flea-bitten grey and unhurried. It looks at you the way a doorman would."],
      ["a spotted horse", "White, with brown spots thrown over its rump. It has opinions about puddles."],
      ["a black horse", "Black all over but for one white sock, and quick to turn its ears toward you."],
      ["a dun horse", "Sand-coloured, short in the leg and solid as a cupboard. It has pulled something heavy in its time."],
    ],
  },
  motorbike: {
    ...motor, noun: "motorbike", trails: true, seats: 2, hours: 0.12, hour: 1.5, step: 0.25, trek: 15, cargo: 15, parts: ["pdx_spark_plugs", "drive_chain", "car_tire"],
    go: ["ride", "rides"], at: "on", lead: "at the handlebars", words: ["motorbike", "motorcycle", "motor"],
    looks: [
      ["a mud-brown motorbike", "A trail bike with knobbly tyres. The colour may be paint, and may be mud."],
      ["a stripped motorbike", "Everything that didn't make it go has been taken off and left in a ditch somewhere."],
      ["a police motorbike", "Big, white and dented, with a hole in the fairing where the radio used to be."],
    ],
  },
  car: {
    ...motor, noun: "car", seats: 4, hours: 0.12, cargo: 120, parts: ["car_battery", "fan_belt", "car_tire", "pdx_spark_plugs"], words: ["car", "sedan", "hatchback", "wagon"],
    looks: [
      ["a brown station wagon", "Long, square and brown, with fake wood down the sides. There's a child's drawing of it taped to the dash."],
      ["a dented hatchback", "Small and grey, with one green door. The wipers come on when you brake."],
      ["a faded taxi", "Yellow, once. The meter still works, and it has been running for years."],
    ],
  },
  pickup: {
    ...motor, noun: "pickup", seats: 3, hours: 0.15, cargo: 350, parts: ["car_battery", "fan_belt", "car_tire", "pdx_spark_plugs"], words: ["pickup", "truck"],
    looks: [
      ["a rusted pickup", "More rust than truck. Somebody has welded a rail round the bed and hung a horseshoe from the mirror."],
      ["a primer-grey pickup", "Grey primer from nose to tail, a cracked windscreen, and a good deep bed."],
      ["a farm pickup", "Tall, pale blue and full of baling twine. The bench seat has been mended with a feed sack."],
    ],
  },
  van: {
    ...motor, noun: "van", seats: 6, hours: 0.15, cargo: 250, parts: ["car_battery", "fan_belt", "car_tire", "pdx_spark_plugs"], words: ["van", "minibus"],
    looks: [
      ["a bakery van", "White, with a loaf painted on the side. On warm days it still smells of it."],
      ["a painted van", "Every inch has been painted, by at least three people who didn't agree. The back has a mattress in it."],
      ["a church van", "Six seats left out of twelve, and the name of a church in blue letters. RIDES GIVEN, it says."],
    ],
  },
};

/** What they need, by a name people would use. */
export const PART_NAMES: Record<string, string> = {
  duct_tape: "duct tape", pdx_spark_plugs: "spark plugs", drive_chain: "a drive chain", car_tire: "a tyre", car_battery: "a battery", fan_belt: "a fan belt",
};

/** What goes in a tank, and how much of it that is. */
export const TANK_FUEL: Record<string, number> = { fuel_can: 45, camp_spirit: 12, orchard_spirit: 12 };

/** What a horse will take from your hand, and how much good it does. */
export const HORSE_FEED: Record<string, number> = {
  grain: 30, apple: 25, orchard_apple: 25, orchard_pear: 25, dried_apples: 20, carrot: 25, turnip: 20, beet: 20, corn: 25, cabbage: 20, wild_greens: 12, blackberries: 10,
};

const part = (name: string, keywords: string[], desc: string, weight: number, value: number): Template => ({ kind: "item", name, keywords, desc, item: { weight, value }, attrs: { tags: ["material"] } });

export const RIDE_PARTS: Record<string, Template> = {
  car_battery: part("a car battery", ["car battery", "battery"], "Heavy, square and furred with white at the terminals. It still has something in it.", 12, 14),
  fan_belt: part("a fan belt", ["fan belt", "belt"], "A loop of black rubber. Whoever kept it wrote the size on in chalk, and the chalk has gone.", 0.4, 6),
  car_tire: part("a spare tyre", ["tyre", "tire", "spare"], "Some tread, some cracks, and it holds air. There's a year stamped in it that nobody needs reminding of.", 9, 10),
  drive_chain: part("a drive chain", ["drive chain", "chain"], "A greasy length of roller chain in a bread bag.", 1.5, 7),
};

export const rideTemplate = (kind: string) => `ride_${kind}`;

const RIDE_TEMPLATES: Record<string, Template> = Object.fromEntries(Object.entries(RIDES).map(([id, k]): [string, Template] => {
  const [name, desc] = k.looks[0]!;
  const shared = { name, desc, keywords: [...k.words], container: { capacity: k.cargo } };
  return [rideTemplate(id), id === "horse"
    ? {
      ...shared, kind: "npc", stats: { hp: 24, maxHp: 24, str: 16, agi: 13, end: 15, wits: 5 },
      npc: {
        temper: "passive", role: "livestock", roams: false, attack: { damage: "1d8", verb: "kicks", styles: ["bash"] },
        idle: ["swishes its tail", "blows down its nose", "crops at the weeds", "stamps a foot at a fly", "swings its head round to look at you", "scratches its neck on whatever's nearest"],
      },
      attrs: { ride: id, yields: { raw_meat: 5, hide: 3, bone: 3 }, weight: 450 },
    }
    : { ...shared, kind: "item", fixed: true, item: { weight: k.on === "water" ? 60 : 900, value: 0 }, attrs: { ride: id, tags: ["wheels"] } }];
}));

Object.assign(TEMPLATES, RIDE_PARTS, RIDE_TEMPLATES);

FIND_TABLES.tools!.hard.push("fuel_can", "car_battery", "car_tire");
FIND_TABLES.tools!.medium.push("fan_belt", "drive_chain", "pdx_spark_plugs");
FIND_TABLES.scrap!.hard.push("car_battery", "car_tire", "fan_belt");

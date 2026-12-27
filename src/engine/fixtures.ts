/**
 * More kinds of ordinary scenery (see affordances.ts, which decides what a thing is and calls
 * these): roll-up doors that want two pairs of hands, rails you can listen along, edges you can
 * lean over, chandeliers.
 */
import { check, dark, did, effort, found, had, hurt, keptUp, minded, noise, OBJECT, pickLine, room, tell, trace, type Act } from "./affordances";
import { barrierOn } from "./building";
import { HOUR } from "./config";
import { fireHere } from "./interact";
import { lightHere, shortName, toolsFor, wear } from "./interact";
import { practice } from "./progression";
import { isAlive, isAwake, type Out } from "./state";
import { recordDeed } from "./reputation";
import { addStatus, removeStatus } from "./statuses";
import { lookAbroad, sightRange } from "./vantage";

export const FIXTURES = {
  dockDays: 10, rackDays: 3, counterDays: 6, cartDays: 4, stationDays: 8, chestDays: 7, signDays: 30, crystalDays: 45,
  recordDays: 5, records: 2, respectHours: 24, offeringDays: 5,
};

type Loot = [string, number][][];
const DOCK: Loot = [[["canned_food", 2]], [["tarp", 1], ["rope", 1]], [["duct_tape", 1], ["nails", 5]], [["canvas_coat", 1]], [["sparkling_water", 2]], [["canned_soup", 2]], [["fasteners", 2], ["metal_plate", 1]]];
const RACK: Loot = [[["flannel_shirt", 1]], [["wool_scarf", 1]], [["wool_beanie", 1]], [["cargo_trousers", 1]], [["rag", 2]], [["rag", 1]], [["denim_jacket", 1]], [["wool_gloves", 1]]];
const COUNTER: Loot = [[["paper", 1], ["marker", 1]], [["dollars", 6]], [["matches", 1]], [["calcium_carbonate", 1]], [["dollars", 3]], [["lighter", 1]]];
const CART: Loot = [[["cooking_fat", 1]], [["grain", 1]], [["knife", 1]], [["canned_food", 1]], [["glass_jar", 1]], [["pdx_cart_noodles", 1]]];
const STATION: Loot = [[["crackers", 1]], [["energy_drink", 1]], [["lighter_fluid", 1]], [["gun_oil", 1]], [["oil_can", 1]], [["pdx_transit_map", 1]], [["rubber_sheet", 1]]];
const CHEST: Loot = [[["nails", 6]], [["crowbar", 1]], [["whetstone", 1]], [["wire", 1]], [["oil_can", 1]], [["duct_tape", 1]], [["fasteners", 2]], [["pdx_bike_tube", 1]]];

/** Go through something once, then leave it time to be worth it again. */
function rifle(a: Act, days: number, loot: Loot, luck: number, text: { look: string; done: string; none: string; got: string }): Out {
  if (dark(a)) return a.out;
  if (had(a, "searched")) return tell(a, text.done);
  if (keptUp(a) || !effort(a, 3)) return a.out;
  trace(a, "searched", days * 24, { look: text.look });
  room(a, `${a.me.name} goes through ${a.the}.`);
  did(a, `searched ${a.key}`);
  minded(a, "going through their things", OBJECT);
  if (a.s.rng.next() >= luck) return tell(a, text.none);
  tell(a, text.got);
  found(a, a.s.rng.pick(loot)!, `From ${a.the}`);
  return a.out;
}

export const searchRack = (a: Act) => rifle(a, FIXTURES.rackDays, RACK, 0.6, {
  look: "Somebody has been along the rails, and the hangers are all pushed to one end.", done: "Sequins. Silk ties. A great deal of beige.",
  none: "You try on a sequinned jacket. For a moment you're somebody else. You put it back.", got: "Right at the back, behind a wedding dress, something you'd actually wear." });
export const searchCounter = (a: Act) => rifle(a, FIXTURES.counterDays, COUNTER, 0.6, {
  look: "The drawers behind it have been pulled out and left.", done: "Paperclips. A drawer full of drawer.",
  none: "Forms, in triplicate, for things nobody will ever need again.", got: "The bottom drawer sticks. Something has fallen down behind it." });
export const searchCart = (a: Act) => rifle(a, FIXTURES.cartDays, CART, 0.65, {
  look: "One of the dead carts has had its hatch forced.", done: "Napkins, and a tip jar with a button in it.",
  none: "Grease, and a menu that makes you want to cry.", got: "In the last cupboard, behind the paper hats." });
export const searchStation = (a: Act) => rifle(a, FIXTURES.stationDays, STATION, 0.6, {
  look: "The kiosk door hangs open.", done: "Air fresheners. Dozens and dozens of air fresheners.",
  none: "The kiosk has been emptied by experts.", got: "Under the till, where the cashier kept things." });
export const searchChest = (a: Act) => rifle(a, FIXTURES.chestDays, CHEST, 0.8, {
  look: "Some of the drawers have been left open.", done: "What's left is the wrong size.",
  none: "Eleven identical spanners, and a space where the useful one was.", got: "The third drawer down, wrapped in an oily cloth." });

/** Too heavy for most people alone. Friends count for a lot, and so does a bar. */
export function openDock(a: Act): Out {
  if (had(a, "opened")) return tell(a, "The door's up. There's nothing behind it now but an echo.");
  if (keptUp(a) || !effort(a, 6)) return a.out;
  const bar = a.tool ?? toolsFor(a.s, a.me, "pry")[0];
  const hands = a.s.groupmatesHere(a.me).length;
  if (bar) wear(a.s, a.me, bar, a.out);
  if (!check(a, "str", "athletics", 19 - (bar ? 5 : 0) - Math.min(3, hands) * 3)) {
    room(a, `${a.me.name} heaves at the roll-up door. It rattles.`);
    return tell(a, hands ? "It comes up a foot, all of you swearing, and then it comes down again." : bar ? `You get the ${shortName(bar)} under it. It lifts an inch, and your arms give out before it does.` : "You get your fingers under the edge and heave. An inch. It weighs what two of you weigh.");
  }
  trace(a, "opened", FIXTURES.dockDays * 24, { look: "The roll-up door has been forced, and sits crooked on its track." });
  tell(a, hands ? "All together. It screams on its track, and goes up." : "Something in your back complains, something in the door gives, and it screams up its track.");
  room(a, `${a.me.name} forces up a roll-up door with a shriek of metal.`);
  did(a, `forced open ${a.key}`);
  noise(a, "crash", "crash");
  found(a, a.s.rng.pick(DOCK)!, "Behind the door");
  if (hands) found(a, a.s.rng.pick(DOCK)!, "Behind the door");
  return a.out;
}

/** Who's about on the other side of every way out that can be seen (or heard) from here. */
function askNextDoor(a: Act, how: "look" | "listen"): void {
  const known = (a.me.attrs?.foundExits as string[] | undefined) ?? [];
  const ways = a.s.area.exits.filter((x) => (!x.hidden || known.includes(`${a.s.area.id}:${x.dir}`)) && !x.overland && !(how === "look" && barrierOn(a.s, x) && !a.s.area.outdoor));
  if (ways.length) a.out.host.push({ type: "lookout", player: a.me.name, areas: ways.map((x) => ({ id: x.to, dir: x.dir })), ...(how === "listen" ? { how } : {}) });
}

export function leanOver(a: Act): Out {
  if (a.s.weather?.condition === "fog") return tell(a, "Fog. It could be a mile down, or a foot.");
  const high = sightRange(a.s, a.me) > 0;
  if (!high && !lightHere(a.s, a.now) && a.s.area.outdoor) return tell(a, "You lean out over a great deal of darkness.");
  tell(a, pickLine(a, "lean", ["You lean out as far as you dare, and a bit further.", "You look for a while. The city goes on being there.", a.kind === "glass" ? "You put your forehead against the glass and look out." : "The wind has a good try at your hat."]));
  room(a, `${a.me.name} looks out from ${a.the}.`);
  if (high) a.out.merge(lookAbroad(a.s, a.me, a.now));
  else askNextDoor(a, "look");
  return a.out;
}

export function listenAt(a: Act): Out {
  if (!effort(a, 1)) return a.out;
  const rails = a.kind === "rails";
  tell(a, rails ? "You kneel and put your ear to the cold steel. It carries things a long way." : "You put your ear to it and hold your breath.");
  room(a, `${a.me.name} ${rails ? "kneels with an ear to the rail" : `listens at ${a.the}`}.`);
  askNextDoor(a, "listen");
  return a.out;
}

export function walkRail(a: Act): Out {
  if (!effort(a, 1)) return a.out;
  if (check(a, "agi", "athletics", 10)) {
    room(a, `${a.me.name} walks along a rail with both arms out, and doesn't fall off.`);
    return tell(a, pickLine(a, "rail:on", ["Arms out, one foot in front of the other. You're nine years old. You make it the whole way.", "You don't look down. It's only six inches, but you don't look down."]));
  }
  room(a, `${a.me.name} walks along a rail, waves both arms about, and steps off.`);
  return tell(a, pickLine(a, "rail:off", ["Four steps, a wobble, and the ground.", "You were doing so well."]));
}

export function drinkTap(a: Act): Out {
  if (/kettles|taps that pour nothing/.test(a.sc.desc) && !/brewing/.test(a.sc.desc)) return tell(a, "Dry. It still smells of better days.");
  if (had(a, "tapped")) return tell(a, "It runs to foam, then to nothing. It wants time.");
  if (minded(a, "helping yourself to the brew", ['says, "That\'s not ready. And it\'s not yours."', 'moves between you and the tap.'])) return a.out;
  trace(a, "tapped", 12);
  if (a.me.needs) a.me.needs.thirst = Math.max(0, a.me.needs.thirst - 15);
  tell(a, "You find the little brass sampling tap, and your hand for a cup. It's young, sour, and better than it has any right to be.");
  room(a, `${a.me.name} helps themself at ${a.the}.`);
  addStatus(a.s, a.me, "tipsy", a.now, a.out);
  did(a, `drank from ${a.key}`);
  return a.out;
}

export function bang(a: Act): Out {
  if (!effort(a, 1)) return a.out;
  tell(a, "BONGGG. It goes on for much longer than you expected.");
  room(a, `${a.me.name} thumps ${a.the}. BONGGG.`);
  noise(a, "crash", "crash");
  return a.out;
}

export function swingOn(a: Act): Out {
  if (had(a, "fallen")) return tell(a, "It's on the floor. You did that, or somebody like you.");
  if (keptUp(a) || !effort(a, 4)) return a.out;
  if (check(a, "agi", "athletics", 13)) {
    tell(a, "A run, a jump, and you've got it. The whole room swings underneath you, chiming. You land like you meant to.");
    room(a, `${a.me.name} swings clean across the room on ${a.the}.`);
    did(a, `swung on ${a.key}`);
    for (const e of a.s.here()) if (e.kind === "player" && e.player?.online && isAwake(e, a.now) && isAlive(e)) addStatus(a.s, e, "heartened", a.now, a.out);
    return a.out;
  }
  hurt(a, 2 + a.s.rng.die(3));
  return bringDown(a, "You've got it. Then you've got all of it, ceiling included.");
}

export function bringDown(a: Act, line = "One good heave on the chain. It comes down in slow motion, and then all at once."): Out {
  if (had(a, "fallen")) return tell(a, "It's as down as it's going to get.");
  if (keptUp(a)) return a.out;
  trace(a, "fallen", FIXTURES.crystalDays * 24, { look: "It lies in the middle of the floor where it fell.", note: "A chandelier lies smashed across the floor, crystal everywhere." });
  tell(a, line);
  room(a, `${a.the.replace(/^t/, "T")} comes down with a crash that shakes the walls.`);
  a.s.spawn("glass_shard", { area: a.s.area.id }, a.now);
  a.s.spawn("wire", { area: a.s.area.id }, a.now);
  did(a, `brought down ${a.key}`);
  minded(a, "bringing the chandelier down", ['looks at the chandelier, then at you, for some time.']);
  noise(a, "crash", "crash");
  return a.out;
}

export function slideDown(a: Act): Out {
  if (!effort(a, 1)) return a.out;
  if (check(a, "agi", "athletics", 7)) {
    room(a, `${a.me.name} slides down the banister.`);
    return tell(a, pickLine(a, "slide", ["Wheeee.", "Faster than you remember. The post at the bottom is exactly where you remember."]));
  }
  room(a, `${a.me.name} slides down the banister, and off it.`);
  tell(a, "Halfway down you and the banister disagree.");
  hurt(a, 1);
  return a.out;
}

/** Stand there a minute. Once a day it does some good. */
export function payRespects(a: Act): Out {
  room(a, `${a.me.name} stands quietly at ${a.the} for a while.`);
  const last = a.me.attrs?.respectsAt as number | undefined;
  tell(a, pickLine(a, "respects", ["You stand there a while. You say a name, not very loud.", "You don't know what you'd say, so you don't say it. It's quiet. That's enough.", "You think about the ones who aren't here."]));
  if (last !== undefined && a.now - last < FIXTURES.respectHours * HOUR) return a.out;
  (a.me.attrs ??= {}).respectsAt = a.now;
  a.s.touch(a.me);
  addStatus(a.s, a.me, "soothed", a.now, a.out);
  return a.out;
}

export function robOfferings(a: Act): Out {
  if (had(a, "robbed")) return tell(a, "Only wax and ribbon left.");
  if (minded(a, "stealing from the offerings", ['says quietly, "Put it back."', "watches you do it, and will remember your face."], -15)) {
    recordDeed(a.s, a.me, "theft", "tried to steal offerings", -6, a.now);
    return a.out;
  }
  trace(a, "robbed", FIXTURES.offeringDays * 24, { look: "There are clean circles in the dust where things used to stand." });
  tell(a, "Nobody's looking. You help yourself. It feels exactly like you thought it would.");
  practice(a.s, a.me, "sleight", a.now, a.out);
  did(a, `robbed ${a.key}`);
  found(a, [["dollars", 2 + a.s.rng.die(4)], ["matches", 1]], "From the offerings");
  addStatus(a.s, a.me, "unlucky", a.now, a.out);
  return a.out;
}

export function takeRecord(a: Act): Out {
  if (dark(a)) return a.out;
  const n = had(a, "taken")?.n ?? 0;
  if (n >= FIXTURES.records) return tell(a, "You flip through a few hundred more. Christmas albums.");
  if (minded(a, "pocketing records", OBJECT)) return a.out;
  trace(a, "taken", FIXTURES.recordDays * 24, { n: n + 1 });
  tell(a, "You flip, and flip, and stop. You used to know every word of this.");
  found(a, [["pdx_record", 1]], `From ${a.the}`);
  return a.out;
}

/** The names off the corner. Everybody will be lost, and you'll have a sign. */
export function takeSign(a: Act): Out {
  if (had(a, "taken")) return tell(a, "Only the bracket's left.");
  const names = /: (.+?)(?: and (.+?))?\.?$/.exec(a.sc.desc);
  const tool = a.tool ?? toolsFor(a.s, a.me, "pry")[0];
  if (!tool) return tell(a, "Rusted solid to the pole. It laughs at your fingers.");
  if (keptUp(a) || !effort(a, 5)) return a.out;
  wear(a.s, a.me, tool, a.out);
  if (!check(a, "agi", "athletics", 11)) { tell(a, "Up the pole, one hand for you and one for the sign. The one for you lets go."); hurt(a, 1 + a.s.rng.die(2)); return a.out; }
  trace(a, "taken", FIXTURES.signDays * 24, { look: "One of the blades is gone. Somebody has a sign on their wall." });
  const sign = a.s.spawn("street_sign", { in: a.me.id }, a.now);
  const name = names?.[1] ? (names[2] && a.s.rng.next() < 0.5 ? names[2] : names[1]) : undefined;
  if (name) { sign.name = `a green ${name} street sign`; sign.keywords = ["sign", "street sign", name.toLowerCase()]; a.s.touch(sign); }
  tell(a, `Up the pole, a wrench, a squeal of rust, and it's yours: ${sign.name}.`);
  room(a, `${a.me.name} shins up the pole and comes down with a street sign.`);
  did(a, `took ${sign.name}`);
  return a.out;
}

export function warmHands(a: Act): Out {
  if (!/always going|marked fires|smok/.test(a.sc.desc) && !fireHere(a.s)) return tell(a, "You hold your hands out to it. It's stone cold.");
  tell(a, "You hold your hands out until your fingers remember what they're for.");
  room(a, `${a.me.name} warms their hands.`);
  addStatus(a.s, a.me, "warm", a.now, a.out);
  removeStatus(a.s, a.me, "wet", a.out);
  removeStatus(a.s, a.me, "chilled", a.out);
  return a.out;
}

/** One more stroke on the wall. */
export function addMark(a: Act): Out {
  const n = (had(a, "marks")?.n ?? 0) + 1;
  trace(a, "marks", 90 * 24, { n, look: n === 1 ? "There's one fresh mark at the end." : `There are ${n} fresh marks at the end, not all in the same hand.` });
  room(a, `${a.me.name} scratches something on the wall.`);
  return tell(a, n === 1 ? "You find a stub of chalk on the floor, and add one." : "You find the stub of chalk, and add one to the others.");
}

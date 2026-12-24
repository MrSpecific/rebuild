/**
 * Hacking: getting the old machines to give something up.
 *
 * 'hack <machine>' works on computers, ticket and vending machines, dead screens, cameras and
 * transmitters in the scenery, and on a laptop you carry. Nothing has mains power any more, so it
 * takes a battery pack (used up) or a charged solar panel; once running, a machine stays up a while.
 * One roll: d20 + wits + the skill, and company or an unlocked laptop helps. What's inside depends
 * on the machine: money in the ones that took it, places for your map, a look through the cameras,
 * and now and then a data stick somebody will pay for. A bad miss locks it, and some of them scream.
 */
import { affordanceTools, effort, keptUp, minded, noise, room, tell, trace, had, did, OBJECT, type Act, type Hooks } from "./affordances";
import { atHand } from "./carry";
import { HOUR } from "./config";
import { GEAR } from "./gear-uses";
import { knowsOf, learnPlaces, placeAt, regionPlaces } from "./hearsay";
import { t as mk } from "./markup";
import { lightNow } from "./light";
import { varyLine } from "./narration";
import { practice, skillPower, skillEdge } from "./progression";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { AreaState, Out, capitalize, matchTier } from "./state";
import type { Entity, Scenery } from "./types";

export const HACKING = {
  energy: 3,
  /** A machine stays powered this long, stays locked this long, and has nothing new for this long (game hours). */
  powered: 2, locked: 8, empty: 7 * 24,
  charge: 15,
  /** Missing by this much, or this many misses, locks it. */
  fumble: 6, tries: 3,
  laptop: 3, helper: 2,
  dc: { money: 14, records: 12, camera: 13, radio: 14, laptop: 12 },
  stickChance: 0.35, places: 2,
};
type Sort = keyof typeof HACKING.dc;

const MACHINES: [Sort, RegExp][] = [
  ["money", /\b(ticket machine|vending machines?|pay booth|cash machines?|atm)\b/],
  ["camera", /\b(cameras?|cctv|security monitors?)\b/],
  ["radio", /\b(transmitters?)\b/],
  ["records", /\b(computers?|terminals?|servers?|screens?|monitors?|consoles?|control panel|kiosk|departures? boards?|mainframe)\b/],
];
const NOT = /torn screen|sliding|cinema|theat|ferry|airport terminal/;
const VERB = /^(hack|crack|bypass|boot up|boot|log in ?to|log on to|power up|break into)(?:\s+(?:into\s+)?(?:the |a |an |my |that |this )?(.+))?$/;

const sortOf = (sc: Scenery): Sort | undefined => (sc.talk?.length || NOT.test(sc.name.toLowerCase()) ? undefined : MACHINES.find(([, re]) => re.test(sc.name.toLowerCase()))?.[0]);
/** Machines here worth plugging something into. */
export const machinesHere = (s: AreaState): Scenery[] => (s.area.scenery ?? []).filter(sortOf);

export function hack(s: AreaState, me: Entity, line: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const m = VERB.exec(line.trim().toLowerCase().replace(/[.!?]+$/, ""));
  if (!m) return undefined;
  const q = m[2] ?? "";
  const laptops = atHand(s, me).filter((e) => e.template === "laptop");
  const machines = machinesHere(s);
  const laptop = q ? laptops.find((e) => e.id === q.slice(1) || matchTier(e, q) >= 3 || (q === "computer" && !machines.length)) : machines.length ? undefined : laptops.find((e) => !e.attrs?.unlocked);
  const sc = laptop ? undefined : q ? machines.map((x) => ({ x, tier: matchTier(x, q) })).filter((x) => x.tier >= 2).sort((a, b) => b.tier - a.tier)[0]?.x : machines.length === 1 ? machines[0] : undefined;
  if (!laptop && !sc) {
    if (/^hack$/i.test(line.trim())) return new Out().to(me.id, machines.length ? `Hack which: ${machines.map((x) => x.name).join(", ")}?` : "There's nothing here to get into.");
    // Other things get hacked too, with an axe.
    const any = affordanceTools.bestScenery(s, me, q);
    return m[1] === "hack" && any === undefined && (MACHINES.some(([, re]) => re.test(q)) || q === "laptop") ? new Out().to(me.id, "There's nothing like that here to get into.") : undefined;
  }
  const no = hooks.blocked() ?? (hooks.fighting() ? "Not now!" : undefined);
  if (no) return new Out().to(me.id, no);
  if (sc && lightNow(s, now).level === "dark") return new Out().to(me.id, "It's too dark to find where anything plugs in.");
  return laptop ? openLaptop(s, me, laptop, now) : machine(affordanceTools.act(s, me, sc!, "machine", now, realNow, q, hooks), sortOf(sc!)!);
}

/** What a solar charger has in it now (it's also used up by 'charge', gear-uses.ts). */
function stored(panel: Entity, now: number): number {
  const a = panel.attrs ?? {};
  return a.storedAt === undefined ? GEAR.solarNew : Math.min(100, Number(a.stored ?? 0) + (now - Number(a.storedAt)) / HOUR * GEAR.solarPerHour);
}

/** Batteries, or a panel with something in it. False says what's missing. */
function power(s: AreaState, me: Entity, now: number, out: Out): boolean {
  const panel = atHand(s, me).find((e) => e.template === "solar_charger" && stored(e, now) >= HACKING.charge);
  if (panel) {
    Object.assign((panel.attrs ??= {}), { stored: stored(panel, now) - HACKING.charge, storedAt: now });
    s.touch(panel);
    out.to(me.id, "You clip the solar leads on.");
    return true;
  }
  const cells = atHand(s, me).find((e) => e.template === "battery_cells" || e.template === "radio_battery");
  if (!cells) { out.to(me.id, "Dead. It would need a battery pack, or something else to run on."); return false; }
  s.consumeItem(cells.loc.in ?? me.id, cells);
  out.to(me.id, "You wire a battery pack in where the mains used to be.");
  return true;
}

function roll(s: AreaState, me: Entity, now: number, sort: Sort): number {
  const helped = sort !== "laptop" && atHand(s, me).some((e) => e.template === "laptop" && e.attrs?.unlocked);
  return s.rng.die(20) + mod((me.stats?.wits ?? 10) + statusMod(me, "wits", now)) + skillPower(s, me, "hacking") + (helped ? HACKING.laptop : 0)
    + Math.min(2, s.groupmatesHere(me).length) * HACKING.helper - HACKING.dc[sort];
}

/** Up to a couple of real places nearby that aren't on their map yet. */
function records(s: AreaState, me: Entity, by: string): Out {
  const at = placeAt(s.area.id);
  const fresh = at ? regionPlaces(at.region).filter((x) => !x.minor && x.id !== at.id && !knowsOf(me, x)) : [];
  const picks = [];
  while (fresh.length && picks.length < HACKING.places) picks.push(fresh.splice(Math.floor(s.rng.next() * fresh.length), 1)[0]!);
  return learnPlaces(s, me, picks, by);
}

const LOST = [
  "The last message in the queue is a birthday reminder.",
  "Somebody's draft resignation letter, never sent. It's very funny, and then it isn't.",
  "Four hundred unread messages, all from the last two days. You read three of them. You don't read any more.",
  "A photograph of a dog, set as the background. Nobody could bring themselves to change it.",
  "The log just stops. Mid-word.",
];

function machine(a: Act, sort: Sort): Out {
  const { s, me, now } = a;
  if (had(a, "hacked")) return tell(a, "You've had everything out of this one that you're going to.");
  if (had(a, "locked")) return tell(a, "TOO MANY ATTEMPTS, it says, over and over.");
  if (sort === "money" && keptUp(a)) return a.out;
  if ((me.needs?.energy ?? 100) < HACKING.energy) return tell(a, "The keys swim in front of you. Rest first.");
  if (!had(a, "powered")) {
    if (!power(s, me, now, a.out)) return a.out;
    trace(a, "powered", HACKING.powered, { look: "It's running off a battery somebody wired in, a cursor blinking." });
  }
  effort(a, HACKING.energy);
  if (sort === "money" && minded(a, `break into ${a.the}`, OBJECT)) { /* Said. Carry on, if you like. */ }
  const margin = roll(s, me, now, sort);
  practice(s, me, "hacking", now, a.out, margin >= 0);
  if (margin < 0) {
    const n = (had(a, "missed")?.n ?? 0) + 1;
    if (margin <= -HACKING.fumble || n >= HACKING.tries) {
      trace(a, "locked", HACKING.locked, { look: "TOO MANY ATTEMPTS, says the screen." });
      tell(a, mk("bad", "The screen goes red. TOO MANY ATTEMPTS."));
      if (sort === "money" || sort === "camera") {
        a.out.room("Somewhere in the wall, against all odds, an alarm still works.");
        noise(a, "alarm", "the alarm");
      }
      return a.out;
    }
    trace(a, "missed", HACKING.powered, { n });
    return tell(a, varyLine(s, me, "hack-no", ["ACCESS DENIED. It seems almost sorry.", "You get as far as a menu in a language you don't speak, and it throws you out.", "You try the word on the sticky note. Everyone tries the word on the sticky note."]));
  }
  trace(a, "hacked", HACKING.empty, { look: "Someone has been through it. The screen says THANK YOU, HAVE A NICE DAY." });
  room(a, `${me.name} gets ${a.the} working. Nobody asked it to, for a long time.`);
  did(a, `hacked ${a.the}`);
  if (sort === "money") {
    const n = 6 + s.rng.die(8) + skillPower(s, me, "hacking");
    s.give(me, "dollars", now, n);
    return tell(a, mk("good", `The service menu asks if you'd like to empty the cash box. You would. $${n}.`));
  }
  if (sort === "camera" || sort === "radio") {
    const ways = s.area.exits.filter((x) => !x.overland && !x.hidden);
    tell(a, mk("good", sort === "camera" ? "One by one, grey and rolling, the pictures come back." : "You bring the receiver side up. There's more out there than static."));
    if (ways.length) a.out.host.push({ type: "lookout", player: me.name, areas: ways.map((x) => ({ id: x.to, dir: x.dir })), ...(sort === "radio" ? { how: "listen" as const } : {}) });
    if (sort === "camera") return a.out;
  } else tell(a, mk("good", `You're in. ${varyLine(s, me, "hack-lost", LOST)}`));
  a.out.merge(records(s, me, a.the));
  stick(s, me, now, a.out);
  return a.out;
}

function stick(s: AreaState, me: Entity, now: number, out: Out): void {
  if (s.rng.next() >= HACKING.stickChance + skillEdge(s, me, "hacking") * 0.03) return;
  out.to(me.id, `Some of it looks worth something to someone. You copy it onto ${s.give(me, "data_stick", now).name}.`);
}

/** A laptop is a puzzle once, and after that it's a tool. */
function openLaptop(s: AreaState, me: Entity, it: Entity, now: number): Out {
  const out = new Out();
  const say = (text: string) => out.to(me.id, text);
  const at = (it.attrs ??= {});
  if (at.unlocked) return say(`${capitalize(it.name)} opens on somebody else's desktop. It'll talk to other machines for you.`);
  if (Number(at.lockedUntil ?? 0) > now) return say("It wants you to wait before trying again. It's counting down. It's in no hurry.");
  if ((me.needs?.energy ?? 100) < HACKING.energy) return say("The keys swim in front of you. Rest first.");
  if (Number(at.poweredUntil ?? 0) <= now) {
    if (!power(s, me, now, out)) return out;
    at.poweredUntil = now + HACKING.powered * HOUR;
  }
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - HACKING.energy);
  s.touch(me);
  s.touch(it);
  const margin = roll(s, me, now, "laptop");
  practice(s, me, "hacking", now, out, margin >= 0);
  if (margin < 0) {
    if (margin <= -HACKING.fumble) at.lockedUntil = now + HOUR;
    return say(margin <= -HACKING.fumble ? "It locks you out, politely, for an hour." : "Not the owner's birthday, then. Nor their dog.");
  }
  at.unlocked = true;
  delete at.lockedUntil;
  say(mk("good", `You're in. ${varyLine(s, me, "hack-lost", LOST)}`));
  out.event({ type: "use", at: now, actor: me.id, target: it.id, text: `${me.name} unlocked a laptop` });
  out.merge(records(s, me, "a laptop's files"));
  stick(s, me, now, out);
  return out;
}

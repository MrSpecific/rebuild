/**
 * Going, when somebody's talking to you.
 *
 * An NPC that means to move on (wandering, going home, off to see what's over there) doesn't walk
 * out of a conversation. It says where it's headed, and the player answers: goodbye, good riddance,
 * wait, or I'll come with you. Then it goes. Left hanging, it says so and goes anyway.
 *
 * minds.ts asks setOff() instead of moving straight away, and stillLeaving() while the goodbye is
 * going on. Running from a fight, bolting at a noise and being sent off go to moveNpc() directly:
 * nobody stops to be polite.
 */
import { lookupArea } from "./bookmarks";
import { barrierOn, mayPass } from "./building";
import { MINUTE } from "./config";
import { logTalk, optionLine, type DialogState } from "./dialog";
import { toneOf } from "./tones";
import { t as mk } from "./markup";
import { exitsFor, feel, moodWord, moveNpc } from "./minds";
import { attitudeOf, opinionOf, relationship } from "./relationships";
import { fits, moment } from "./scenes";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { TALK_POOL, fresh, wording } from "./talk";
import type { Entity, Exit } from "./types";

/** Game time: four of these minutes to a real one. */
export const LEAVING = {
  /** Nobody makes their excuses this soon after you've started talking. */
  settle: 5 * MINUTE,
  /** Quiet this long, and the conversation was over anyway. */
  stale: 12 * MINUTE,
  /** How long they'll stand there waiting for an answer. */
  grace: 8 * MINUTE,
  /** How much longer "one more thing" is worth, once. */
  extra: 16 * MINUTE,
  /** How often somebody who's gone off you skips the goodbye. */
  curt: 0.5,
  /** What telling them to get lost costs. */
  rude: 4,
};

export type Parting = "bye" | "rude" | "wait" | "along";

const dialogOf = (p: Entity) => p.attrs?.dialog as DialogState | undefined;

/** Whoever here has a conversation open with them, and is still paying attention to it. */
export function talkingTo(s: AreaState, npc: Entity, now: number): Entity[] {
  return s.onlinePlayers().filter((p) => {
    const d = dialogOf(p);
    return d?.with === npc.id && d.area === s.area.id && p.loc.area === s.area.id && isAlive(p) && isAwake(p, now) && now - d.at < LEAVING.stale;
  });
}

/** Of those, the ones who'd be left standing there. */
const leftBehind = (s: AreaState, npc: Entity, now: number) => talkingTo(s, npc, now).filter((p) => p.player?.followingNpc !== npc.id);

// ---------- What they say ----------

const PLACE = {
  home: ["I'm headed home now. {place}, if you need me.", "That's me for home. I'm over at {place}.", "I should be getting back to {place}."],
  on: ["I'm headed to {place} now.", "Well. I'm off to {place}.", "I've got to get going. I want to have a look at {place}.", "I can't stand here all day. {place} next, for me.",
    "Right. I told myself I'd get to {place}, and I'm not there.", "I'm going to try my luck at {place}."],
};
const WAY: Record<string, string[]> = {
  up: ["I'm headed up now."], down: ["I'm headed down now."], in: ["I'm headed inside now."], out: ["I'm headed outside now."],
};
const SOMEWHERE = ["I'm headed {way} now.", "I'm off. It's {way}, for me.", "I'd better get moving. I'm going {way}."];
const BECAUSE: { when: string; says: string[] }[] = [
  { when: "dusk", says: ["I want to be there before dark.", "The light's going."] },
  { when: "night", says: ["It's late, and I'm no good at this hour.", "I don't like standing still at night."] },
  { when: "drizzle|rain|storm out", says: ["I'm soaked through as it is.", "I'm not standing in this any longer."] },
  { when: "cold out", says: ["I've got to keep moving, or I'll freeze to the spot."] },
  { when: "heatwave out", says: ["There might be some shade."] },
];
const HELD = ["I really do have to go.", "Well. I'm going, then.", "I'll leave you to it."];
const ENOUGH = ["We're done here.", "That's enough talk.", "I've got better places to be."];

const speaker = (npc: Entity, p: Entity) => `${mk(attitudeOf(npc, p) === "hostile" ? "hostile" : "friendly", capitalize(npc.name))}${npc.npc?.mind ? ` (${moodWord(npc.npc.mind.mood)})` : ""}`;
const says = (npc: Entity, p: Entity, line: string) => {
  logTalk(p, `${npc.name}: "${line}"`);
  return `${speaker(npc, p)}: "${line}"`;
};

/** "Foot of the Water Tower" on a sign is "the foot of the Water Tower" out loud, give or take a capital. */
export function inSpeech(name: string): string {
  if (/^The\s/.test(name)) return `the ${name.slice(4)}`;
  if (/'s\b/.test(name)) return name;
  return /^(?:Foot|Top|Edge|Back|Bottom|End|Corner|Mouth|Head) of\b/.test(name)
    || /\b(?:Store|Station|Depot|Warehouse|Clinic|Hospital|Library|Museum|Tower|Docks?|Mill|Barn|Shed|Camp|Shelter|Diner|Garage|Tunnel|Yard|Bridge|Overpass|Greenhouse|Pump House|Ferry|Terminal|Motel|Hotel|Theater|Church|Orchard|Quarry|Marina|Lighthouse|Dam)$/.test(name)
    ? `the ${name}` : name;
}

function announcement(s: AreaState, p: Entity, npc: Entity, exit: Exit, now: number): string {
  const there = lookupArea(exit.to)?.name;
  // Rooms of one place often share its name, and nobody says "I'm headed to the shop" in the shop.
  const lines = WAY[exit.dir] ?? (!there || there === s.area.name ? SOMEWHERE : npc.npc!.mind!.home === exit.to ? PLACE.home : PLACE.on);
  const line = fresh(s, p, npc, lines).replace("{place}", inSpeech(there ?? "")).replace("{way}", exit.dir);
  const m = moment(s, now);
  const because = BECAUSE.filter((x) => fits(m, x.when)).flatMap((x) => x.says);
  return because.length && s.rng.next() < 0.5 ? `${line} ${fresh(s, p, npc, because)}` : line;
}

/** What there is to say to that. "Goodbye." is always there as 0. */
function partings(npc: Entity, p: Entity, now: number): { text: string; intent: string }[] {
  const friendly = attitudeOf(npc, p, now) === "friendly", cool = opinionOf(npc, p, now) <= TALK_POOL.cool;
  const pick = (id: string, xs: string[]) => wording(npc, `leave:${id}`, xs);
  return [
    { text: pick("bye", friendly ? ["Take care of yourself.", "Come back in one piece.", "Safe travels, friend."] : cool ? ["Go on, then.", "Don't let me keep you."] : ["Safe travels.", "See you around.", "Mind how you go."]), intent: "leave:bye" },
    ...(!npc.npc!.mind!.heldUp && !cool ? [{ text: pick("wait", ["Wait. One more thing.", "Before you go...", "Hold on a minute."]), intent: "leave:wait" }] : []),
    ...(!cool && npc.npc!.temper !== "aggressive" && npc.npc!.mind!.mood > -25 ? [{ text: pick("along", ["Mind if I come along?", "I'll walk with you.", "I'm coming with you."]), intent: "leave:along" }] : []),
    { text: pick("rude", friendly ? ["Good. I was getting bored.", "Finally.", "Get lost, then."] : ["Get lost.", "Good riddance.", "Don't hurry back."]), intent: "leave:rude" },
  ];
}

// ---------- Going ----------

function go(s: AreaState, npc: Entity, exit: Exit, now: number, verb: string, lines?: string[]): Out {
  const out = new Out();
  const left = lines ? leftBehind(s, npc, now).map((p) => ({ p, text: says(npc, p, fresh(s, p, npc, lines)) })) : [];
  const gone = moveNpc(s, npc, exit, now, verb);
  if (gone.transfers.length) for (const x of left) out.to(x.p.id, x.text);
  return out.merge(gone);
}

/** They've decided to move on, in no particular hurry. */
export function setOff(s: AreaState, npc: Entity, exit: Exit, now: number, verb: string): Out {
  const m = npc.npc!.mind!;
  // Not while somebody's looking over their goods.
  if (s.onlinePlayers().some((p) => { const b = p.attrs?.business as { with: string; at: number } | undefined; return b?.with === npc.id && now - b.at < LEAVING.stale; })) return new Out();
  const here = leftBehind(s, npc, now);
  if (!here.length) return go(s, npc, exit, now, verb);
  const bar = barrierOn(s, exit);
  if (bar && !mayPass(s, npc, bar.b)) return new Out();
  if ((m.stayUntil ?? 0) > now || here.some((p) => now - (dialogOf(p)!.since ?? 0) < LEAVING.settle)) return new Out();
  if (here.every((p) => opinionOf(npc, p, now) <= TALK_POOL.cool) && s.rng.next() < LEAVING.curt) return go(s, npc, exit, now, verb, ENOUGH);
  m.leaving = { to: exit.to, until: now + LEAVING.grace };
  s.touch(npc);
  const out = new Out();
  for (const p of here) {
    const before = dialogOf(p)!, choices = partings(npc, p, now);
    const line = says(npc, p, announcement(s, p, npc, exit, now));
    // Their usual replies come back if they're talked into staying.
    p.attrs!.dialog = { char: "", node: "", with: npc.id, area: s.area.id, at: now, since: before.since, choices, log: before.log } satisfies DialogState;
    s.touch(p);
    out.to(p.id, [line, ...choices.map((c, i) => `  ${optionLine(i + 1, c.text, false, toneOf(c.intent))}`), `  ${mk("opt", "0) Goodbye.")}`].join("\n"));
  }
  return out;
}

/** The way they were going, if it's still open to them. */
function wayOut(s: AreaState, npc: Entity): Exit | undefined {
  const to = npc.npc?.mind?.leaving?.to;
  return exitsFor(s, npc).find((x) => x.to === to);
}

/** Halfway through a goodbye: wait for the answer, or go. Undefined if they've thought better of it. */
export function stillLeaving(s: AreaState, npc: Entity, now: number): Out | undefined {
  const m = npc.npc!.mind!, exit = wayOut(s, npc);
  if (!m.leaving) return undefined;
  if (!exit) {
    delete m.leaving;
    s.touch(npc);
    return undefined;
  }
  if (now < m.leaving.until && leftBehind(s, npc, now).length) return new Out();
  const out = go(s, npc, exit, now, "heads", HELD);
  delete m.leaving;
  return out;
}

/** The player's answer. "wait" says whether they will; the conversation carries on from there. */
export function partWith(s: AreaState, p: Entity, npc: Entity, how: Parting, now: number): { out?: Out; run?: string; stays?: string } {
  const m = npc.npc!.mind!;
  if (how === "wait") {
    if (!m.heldUp && opinionOf(npc, p, now) > TALK_POOL.cool) {
      delete m.leaving;
      m.heldUp = true;
      m.stayUntil = now + LEAVING.extra;
      s.touch(npc);
      return { stays: fresh(s, p, npc, ["All right. Quickly, though.", "Go on. I've got a minute.", "One thing. Then I'm going.", "What is it?"]) };
    }
    const line = says(npc, p, fresh(s, p, npc, ["It'll have to keep.", "No. I've stood here long enough.", "Next time."]));
    delete p.attrs!.dialog;
    s.touch(p);
    return { out: new Out().to(p.id, line).merge(offNow(s, npc, now)) };
  }
  if (how === "along") {
    delete p.attrs!.dialog;
    s.touch(p);
    m.thoughtAt = undefined; // Off as soon as you've fallen in.
    s.touch(npc);
    return { run: `follow #${npc.id}` };
  }
  let line: string;
  if (how === "rude") {
    const rel = relationship(npc, p);
    if (rel) rel.opinion -= LEAVING.rude;
    feel(s, npc, -LEAVING.rude, `${p.name} told me to get lost`, now);
    line = fresh(s, p, npc, ["Charming.", "I was going anyway.", "And there I was, thinking we were getting on.", "Same to you.", "I'll remember that."]);
  } else line = fresh(s, p, npc, attitudeOf(npc, p, now) === "friendly" ? ["You too. I mean it.", "I'll be back this way. Look for me.", "Look after yourself till then.", "Don't do anything I'd enjoy."] : ["And you.", "You too.", "I will. You do the same.", "Be seeing you.", "Till next time."]);
  const said = says(npc, p, line);
  delete p.attrs!.dialog;
  s.touch(p);
  return { out: new Out().to(p.id, said).merge(offNow(s, npc, now)) };
}

/** Off they go, unless somebody else is still saying goodbye. */
function offNow(s: AreaState, npc: Entity, now: number): Out {
  const exit = wayOut(s, npc);
  if (leftBehind(s, npc, now).length) return new Out();
  const out = exit ? go(s, npc, exit, now, "heads") : new Out();
  delete npc.npc!.mind!.leaving;
  s.touch(npc);
  return out;
}

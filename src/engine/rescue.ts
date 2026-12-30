/**
 * What becomes of a player who's been knocked out.
 *
 * - Down alone: after a moment somebody finds them, and they come round in the nearest safe place
 *   with whoever it was sitting by them (config `knockout.rescue`).
 * - With another player there who's on their feet, nobody else steps in: friends can `revive` them,
 *   or `drag` them out a room at a time. Get them somewhere safe and they come round.
 * - Party members elsewhere hear about it, and get longer to come before a stranger does.
 *
 * The move itself is an ordinary transfer (`how: "rescued"`), and the player stays out cold until
 * the far end takes them in, so a failed one can simply be tried again. What they're told waits on
 * the player (`attrs.woke`), because their connection moves house along with them.
 */
import { escortedBy } from "./escorts";
import { lookupArea, stepCost } from "./bookmarks";
import { inBattle } from "./battles";
import { MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { FACTIONS, standingOf } from "./factions";
import { letGo } from "./grappling";
import { floodShut } from "./ground";
import { jot } from "./journal";
import { person, t as mk } from "./markup";
import { varyLine } from "./narration";
import { commonName } from "./naming";
import { pronoun } from "./pronouns";
import { attitudeOf, regard } from "./relationships";
import { isGone } from "./ruins";
import { Out, capitalize, isAlive, isAwake, type AreaState } from "./state";
import { canSee } from "./stealth";
import { removeStatus, STATUSES } from "./statuses";
import { mindedPerson } from "./theft";
import { dismount } from "./transport";
import { endTrip, onJourney, ownTrip } from "./trips";
import type { AreaDef, AreaId, Entity, Exit } from "./types";

/** Somewhere with nobody in it is this many rooms further off, when choosing where to take someone. */
const LONELY = 3;
/** Moves that didn't come off before they're left to come round where they are. */
const TRIES = 3;

interface Rescue { from: string; fromId: AreaId; tries: number; /** Somebody who was there, and has gone back. */ by?: string }
const rescueOf = (p: Entity) => p.attrs?.rescue as Rescue | undefined;
export const isDown = (p: Entity | undefined, now: number): boolean => !!p && p.kind === "player" && isAlive(p) && !isAwake(p, now);

/** Who this player is hauling out of here, if they've got hold of someone. */
export const hauling = (s: AreaState, me: Entity): Entity | undefined =>
  ownTrip(s, me)?.goal.kind === "way" && (ownTrip(s, me)!.goal as { verb: string }).verb === "haul" ? s.get(me.attrs?.hauling as string | undefined) : undefined;

/** Another player here and on their feet: it's up to them. */
export function company(s: AreaState, p: Entity, now: number): Entity[] {
  return s.onlinePlayers().filter((o) => o.id !== p.id && !o.attrs?.afar && isAlive(o) && isAwake(o, now) && (!onJourney(s, o) || hauling(s, o)?.id === p.id));
}

// ---------- Where to ----------

const isPerson = (template: string) => {
  const n = TEMPLATES[template]?.npc;
  return !!n && n.temper !== "aggressive" && !["prey", "predator", "livestock"].includes(n.role ?? "");
};
const residents = (a: AreaDef) => [...(a.fixtures ?? []), ...(a.spawns ?? []).map((x) => x.template)];
/** People there would sooner see them stay down. */
const unwelcome = (p: Entity, a: AreaDef, now: number) => residents(a).some((t) => {
  const f = FACTIONS[String(TEMPLATES[t]?.attrs?.faction ?? "")];
  return !!f && standingOf(p, f.id, now) <= f.strikesAt;
});

/** The nearest safe place, and the first step towards it. Ways anybody could walk back by come before any others. */
export function nearestSafe(s: AreaState, p: Entity, now: number): { area: AreaDef; first?: Exit } | undefined {
  const stop = s.area.journeyStop && lookupArea(s.area.journeyStop.origin);
  const start = stop || s.area;
  for (const easy of [true, false]) {
    const cost = new Map<AreaId, number>([[start.id, 0]]), first = new Map<AreaId, Exit>(), done = new Set<AreaId>();
    let best: { area: AreaDef; first?: Exit; cost: number } | undefined;
    for (;;) {
      let at: AreaId | undefined;
      for (const [id, n] of cost) if (!done.has(id) && (at === undefined || n < cost.get(at)! || (n === cost.get(at)! && id < at))) at = id;
      if (at === undefined || (best && cost.get(at)! >= best.cost)) break;
      done.add(at);
      const a = at === start.id ? start : lookupArea(at);
      if (!a) continue;
      if (a.safe && a.id !== s.area.id && !(easy && unwelcome(p, a, now))) {
        const total = cost.get(at)! + (residents(a).some(isPerson) ? 0 : LONELY);
        if (!best || total < best.cost) best = { area: a, first: stop ? undefined : first.get(at), cost: total };
      }
      for (const x of a.exits) {
        if (done.has(x.to) || isGone(s.worldFlags, x.to) || !lookupArea(x.to)) continue;
        if (easy && (x.hidden || x.requires || x.needsPeople || x.opensWhen || x.guarded || x.fare || (a === s.area && floodShut(s, x)))) continue;
        const n = cost.get(at)! + stepCost(x);
        if (n >= (cost.get(x.to) ?? Infinity)) continue;
        cost.set(x.to, n);
        first.set(x.to, first.get(at) ?? x);
      }
    }
    if (best) return best;
  }
  return undefined;
}

// ---------- Being found ----------

const helpful = (s: AreaState, npc: Entity, p: Entity, now: number) =>
  mindedPerson(npc) && !npc.npc!.owner && npc.npc!.temper !== "aggressive" && npc.npc!.role !== "raider" && isAlive(npc) && isAwake(npc, now)
  && !npc.conditions?.bound && npc.conditions?.resting !== "sleep" && !npc.attrs?.target && !inBattle(npc) && attitudeOf(npc, p, now) !== "hostile" && canSee(s, p, npc, now);

/** Take them to the nearest safe place. False when there's nowhere to go, or it keeps not working. */
export function carryOff(s: AreaState, p: Entity, now: number, out: Out): boolean {
  if (out.transfers.some((t) => t.entity === p.id)) return true;
  const was = rescueOf(p);
  if (s.area.safe || !p.player?.online || company(s, p, now).length || (was && was.fromId === s.area.id && was.tries >= TRIES)) return false;
  const to = nearestSafe(s, p, now)?.area;
  if (!to) return false;
  const witness = s.here().find((e) => e.kind === "npc" && helpful(s, e, p, now));
  (p.attrs ??= {}).rescue = {
    from: s.area.journeyStop ? "the side of the road" : s.area.name, fromId: s.area.id,
    tries: was?.fromId === s.area.id ? was.tries + 1 : 1, ...(witness ? { by: witness.name } : {}),
  } satisfies Rescue;
  if (witness) regard(s, witness, p, `carried them out of ${s.area.name}`, 2, now);
  // Out for the whole way there, whatever they try in the meantime.
  p.conditions = { ...p.conditions, unconsciousUntil: Math.max(p.conditions?.unconsciousUntil ?? 0, now + 2 * MINUTE) };
  dismount(s, p, now);
  endTrip(s, p);
  s.touch(p);
  // An animal at their heel isn't going to be left behind.
  for (const e of s.here()) {
    if (e.kind === "npc" && e.npc?.mind?.goal?.kind === "follow" && e.npc.mind.goal.target === p.id && (e.npc.owner === p.name || escortedBy(e, p)) && isAlive(e) && isAwake(e, now) && !e.conditions?.bound) out.transfers.push({ entity: e.id, to: to.id });
  }
  out.transfers.push({ entity: p.id, to: to.id, how: "rescued" });
  out.event({ type: "leave", at: now, target: p.id, text: `${p.name} was carried off to ${to.name}`, data: { to: to.id, rescued: true } });
  return true;
}

/** Each tick: anybody lying here with no one to help them gets found before long. */
export function rescues(s: AreaState, now: number, out: Out): void {
  const cfg = s.config.knockout.rescue;
  for (const p of s.onlinePlayers()) {
    if (!isDown(p, now) || p.attrs?.transitAt !== undefined) continue;
    const attrs = (p.attrs ??= {});
    if (company(s, p, now).length) {
      if (attrs.downAlone !== undefined) { delete attrs.downAlone; s.touch(p); }
      continue;
    }
    if (typeof attrs.downAlone !== "number") { attrs.downAlone = now; s.touch(p); }
    const wait = attrs.mateNear ? cfg.partyMinutes : cfg.aloneMinutes;
    if (now - (attrs.downAlone as number) >= wait * MINUTE) carryOff(s, p, now, out);
  }
}

// ---------- Coming round ----------

/** Up again somewhere safe: patched up, untied, and given something to drink. */
export function comeRound(s: AreaState, p: Entity, now: number, fraction: number): void {
  letGo(s, p);
  const c = (p.conditions ??= {});
  delete c.unconsciousUntil; delete c.bleeding; delete c.stunnedUntil; delete c.resting;
  delete c.bound; delete c.boundBy; delete c.boundTo; delete c.boundAt;
  for (const id of Object.keys(p.statuses ?? {})) if (STATUSES[id]?.kind === "debuff" && (STATUSES[id]!.stopsHealing || STATUSES[id]!.blocks?.length)) removeStatus(s, p, id);
  p.stats!.hp = Math.max(p.stats!.hp, Math.ceil(p.stats!.maxHp * fraction));
  p.stats!.hpCarry = 0;
  if (p.needs) {
    const most = s.config.knockout.rescue.needsAtMost;
    p.needs.hunger = Math.min(p.needs.hunger, most);
    p.needs.thirst = Math.min(p.needs.thirst, most);
  }
  const attrs = (p.attrs ??= {});
  for (const k of ["target", "downAlone", "mateNear", "rescue", "searching", "backDir", "journeyRest"]) delete attrs[k];
  if (p.player) delete p.player.combatTarget;
  s.touch(p);
}

/** Back after leaving while they were down: that was long enough lying there. */
export function foundAtLogin(s: AreaState, p: Entity, now: number, out: Out): void {
  const until = p.conditions?.unconsciousUntil;
  if (until !== undefined && until <= now) carryOff(s, p, now, out);
}

const DRIFTING = [
  "You come and go. Boots on gravel. The sky moving, which it shouldn't be.",
  "Somebody has you under the arms. Your heels are drawing two lines behind you, and it seems very important to keep them straight.",
  "A wheelbarrow, you think. There's a squeak in it, and someone keeps telling it to shut up.",
  "Someone is counting steps under their breath. They get to forty, stop, swear, and start again from one.",
  "There's a coat over you that isn't yours. It smells of smoke and dog. Everything goes away again.",
  "You're over somebody's shoulder, watching the ground go by. You try to say you can walk. It comes out as something else.",
  "A voice says, \"Don't you dare.\" You don't think it's talking to you, and then you think it might be.",
  "You remember a door being held open with a foot, and somebody saying mind the head, too late.",
];
const WAKING = [
  "You wake with a rolled-up coat under your head and {who} sitting beside you.",
  "You wake to cold water on your face. {Who} is holding the cup.",
  "You wake up all at once. {Who} puts a hand flat on your chest until you stop trying to get up.",
  "When you open your eyes, {who} is tying off a bandage, and doesn't look up until it's done.",
  "You wake. Somebody has taken your boots off and stood them neatly side by side. {Who} is leaning on the wall by them.",
];
const SAID = [
  "\"Found you at {from},\" {they} said. \"I nearly walked past. I thought you were a coat.\"",
  "\"You were lying at {from} with nobody near you,\" {they} said. \"So I dragged you. You're heavier than you look.\"",
  "\"{From},\" {they} said, before you could ask. \"On your face. You talked the whole way here and none of it was any use.\"",
  "\"Whoever did that had gone by the time I got to {from},\" {they} said. \"I wasn't sorry to miss them.\"",
  "\"You don't owe me anything,\" {they} said. \"Someone pulled me out once. I never got a name either.\"",
  "\"I had to stop four times between here and {from},\" {they} said. \"I'd like you to know that I thought about it, the third time.\"",
  "\"It's all still in your pockets,\" {they} said. \"I'd rather you checked. People like to check.\"",
  "\"Slowly,\" {they} said. \"You left a fair bit of yourself at {from}.\"",
];
const MEDIC = [
  "\"Follow my finger,\" {they} said. \"No, this one. You were out cold at {from}. You'll have a headache, and you'll have earned it.\"",
  "\"I've patched what I could,\" {they} said. \"It's a long way from {from} with somebody your size. Don't lift anything. You're going to lift something, aren't you?\"",
];
const GUARD = [
  "\"I'm not meant to go as far as {from},\" {they} said. \"So you were just outside, if anybody asks.\"",
  "\"Somebody shouted that there was a body at {from},\" {they} said. \"I brought a shovel. You can imagine how pleased I was.\"",
];
const AGAIN = [
  "\"You again,\" {they} said. \"{From}, this time. I'm starting to know what you weigh.\"",
  "\"I'll put a handle on you,\" {they} said, \"if we're going to keep doing this.\"",
  "\"Same as before,\" {they} said. \"Different floor, same expression. You were at {from}.\"",
];
const WENT_BACK = [
  "They tell you it was {who} who brought you in from {from}, set you down, had some water and went back.",
  "It was {who}, you're told, all the way from {from}. {They} wouldn't stop for a thank you.",
];
const NOBODY = [
  "There's nobody about. Somebody brought you here from {from}, put a blanket over you, and left a cup of water where you'd find it.",
  "Whoever carried you here from {from} has gone. They've wedged your pack under your feet, the way you're supposed to.",
];

const the = (place: string) => place.replace(/^(The|A|An) /, (w) => w.toLowerCase());
function fill(text: string, from: string, who?: Entity | string): string {
  const name = typeof who === "string" ? who : who ? commonName(who) : "";
  const tagged = typeof who === "object" ? person("npc", name, who.id) : name;
  const Tagged = typeof who === "object" ? person("npc", capitalize(name), who.id) : capitalize(name);
  const they = typeof who === "object" ? pronoun(who, "subject") : "they";
  return text.replace(/\{who\}/g, tagged).replace(/\{Who\}/g, Tagged).replace(/\{they\}/g, they).replace(/\{They\}/g, capitalize(they)).replace(/\{from\}/g, the(from)).replace(/\{From\}/g, from)
    .replace(/\bat (under|behind|beneath|below|above|outside|inside|on|in)\b/gi, "$1");
}

/** Set down somewhere safe by whoever found them. */
export function broughtIn(s: AreaState, p: Entity, now: number): Out {
  const out = new Out(), was = rescueOf(p), from = was?.from ?? "the road";
  const people = s.here().filter((e) => e.kind === "npc" && helpful(s, e, p, now));
  // Shopkeepers mostly mind the shop.
  const free = people.filter((e) => e.npc!.role !== "trader");
  const who = was?.by ? undefined : s.rng.pick(free.length ? free : people);
  comeRound(s, p, now, s.config.knockout.rescue.hpFraction);
  const lines = [varyLine(s, p, "rescue-drift", DRIFTING)];
  if (who) {
    const before = (p.attrs!.carriedBy as string[] | undefined) ?? [];
    const own = who.npc!.role === "guard" ? GUARD : /medic|nurse|doctor|surgeon/i.test(`${who.template} ${who.name}`) ? MEDIC : [];
    lines.push(`${fill(varyLine(s, p, "rescue-wake", WAKING), from, who)} ${fill(before.includes(who.id) ? varyLine(s, p, "rescue-again", AGAIN) : varyLine(s, p, "rescue-said", [...own, ...SAID]), from, who)}`);
    p.attrs!.carriedBy = [who.id, ...before.filter((id) => id !== who.id)].slice(0, 8);
    regard(s, who, p, `dragged them in from ${from}`, 4, now);
    out.room(`${capitalize(who.name)} comes in backwards, dragging ${p.name} by the arms, and sits down hard next to them.`, p.id);
  } else {
    lines.push(was?.by ? `You wake up on the floor. ${fill(varyLine(s, p, "rescue-back", WENT_BACK), from, was.by)}` : fill(varyLine(s, p, "rescue-nobody", NOBODY), from));
    out.room(was?.by ? `${capitalize(was.by)} comes in with ${p.name} over one shoulder, puts them down, and heads out again.` : `Somebody carries ${p.name} in, sets them down, and is gone before you can ask.`, p.id);
  }
  p.attrs!.woke = lines.join("\n");
  const by = who ? commonName(who) : was?.by;
  jot(p, { at: now, kind: "self", text: `Woke up at ${s.area.name}. ${by ? capitalize(by) : "Somebody"} had brought me in from ${the(from)}`, area: s.area.id });
  return out.event({ type: "wake", at: now, actor: who?.id, target: p.id, text: `${p.name} came round at ${s.area.name}, brought in by ${by ?? "a stranger"}` });
}

/** Dragged in by another player. Somewhere safe, that's the end of it. */
export function draggedIn(s: AreaState, p: Entity, by: string | undefined, now: number): Out {
  const out = new Out();
  // Every room is a little more time before anybody else would step in.
  delete p.attrs?.downAlone;
  s.touch(p);
  if (!s.area.safe || !isDown(p, now)) return out;
  comeRound(s, p, now, s.config.knockout.reviveFraction);
  const who = by ?? "Somebody";
  p.attrs!.woke = varyLine(s, p, "dragged-safe", [
    `You come round on the floor at ${the(s.area.name)}. ${who} is bent double beside you, getting ${by ? "their" : "a"} breath back.`,
    `The ground has stopped moving. ${who} has let go of your collar, and is looking at you as if you might say something clever.`,
    `You wake up at ${the(s.area.name)}, with ${who}'s hands still under your arms.`,
  ]);
  jot(p, { at: now, kind: "self", text: `${who} dragged me to safety at ${s.area.name}`, area: s.area.id });
  const helper = by ? s.playerByName(by) : undefined;
  out.room(`${p.name} coughs, and opens ${pronoun(p, "determiner")} eyes.`, p.id);
  return out.event({ type: "wake", at: now, actor: helper?.id, target: p.id, text: `${who} dragged ${p.name} to safety` });
}

/** What they come round to, said once they're connected here. */
export function wokeTo(s: AreaState, p: Entity | undefined): string | undefined {
  const text = p?.attrs?.woke as string | undefined;
  if (!text) return undefined;
  delete p!.attrs!.woke;
  s.touch(p!);
  return text;
}

/** Whoever's standing there can do something about it. */
export function downedChoices(p: Entity): string {
  return `${mk("cmd", `revive ${p.name}`)} ${mk("cmd", `drag ${p.name}`)}`;
}

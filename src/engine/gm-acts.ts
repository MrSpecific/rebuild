/**
 * What the game master can do on a player's behalf beyond telling the story: run ordinary commands,
 * get them past a shut way, have somebody hand something over or change sides, put something useful
 * up, turn something up from what a place really has. Every one of these goes through rules the
 * engine already has; this file decides when the answer is no. gm.ts calls them.
 */
import { barrierOn, isBarrier, placeStructure, structuresHere } from "./building";
import { capitalize, isAlive, isAwake, matchTier, newId, type AreaState, type Out } from "./state";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { currencyOfTemplate } from "./currencies";
import { FACTIONS, factionBrief, guardAt, shiftStanding } from "./factions";
import { feel } from "./minds";
import { exitOpen, toolsFor } from "./interact";
import { floodShut } from "./ground";
import { jot } from "./journal";
import { offerLoot } from "./loot";
import { t } from "./markup";
import { discoverPortions, displayItem } from "./portions";
import { gradeDiscovery, playerLevel } from "./quality";
import { opinionOf, relationship, remember } from "./relationships";
import { DC, RESOURCES, TIERS, findsOf, left, resourceFromWords, resourcesOf, takeFromPool } from "./scavenge";
import { healingStopped, removeStatus } from "./statuses";
import type { Direction, Entity, Exit, HostRequest } from "./types";

export type GmAct =
  /** Do something for the actor exactly as if they had typed it. */
  | { type: "do"; command: string }
  /** Small changes to how a body feels: hp, energy, hunger, thirst. */
  | { type: "vitals"; target: string; hp?: number; energy?: number; hunger?: number; thirst?: number; why: string }
  /** End a passing state early. */
  | { type: "relieve"; target: string; status: string }
  /** The actor gets through a way that is shut to them, this once. */
  | { type: "pass_way"; dir: Direction }
  /** Somebody hands the actor something they carry. */
  | { type: "npc_give"; npc: string; item: string; qty?: number }
  /** Somebody goes for the actor or another NPC, or leaves off. */
  | { type: "npc_stance"; npc: string; stance: "attack" | "stand_down"; target?: string; why?: string }
  /** Something with a use, made of what was to hand. */
  | { type: "put_up"; template: string; name: string; desc: string }
  /** Turn something up from what this place has left to find. */
  | { type: "find"; what?: string }
  /** A noise that carries next door. */
  | { type: "noise"; kind: NoiseKind }
  /** What a faction here makes of the actor from now on. */
  | { type: "standing"; faction: string; delta: number; why: string }
  /** A line in the actor's journal. */
  | { type: "journal"; text: string };

export const NOISES = ["crash", "alarm", "horn", "birds", "cry"] as const;
export type NoiseKind = (typeof NOISES)[number];

/** How far one answer has got: what it has earned so far decides what it may do next. */
export interface Tally {
  /** The difficulty of the roll whose success is being applied, or 0. */
  won: number;
  /** Things used up in this answer. */
  spent: number;
  /** What each NPC has been handed in this answer, in dollars. */
  paid: Record<string, number>;
  /** The effects of a finished effort: the work has been done. */
  finishing: boolean;
  /** Commands run, and whether one didn't come off (what follows it no longer makes sense). */
  commands: number;
  stopped: boolean;
  /** A command has already told them what happened. */
  spoke: boolean;
  once: Set<string>;
}
export const tally = (): Tally => ({ won: 0, spent: 0, paid: {}, finishing: false, commands: 0, stopped: false, spoke: false, once: new Set() });

/** Runs a line for the actor. engine.ts supplies it, so that this side never needs to know the commands. */
export type RunLine = (line: string) => Out;

/** Part of a stack as a thing of its own; the whole of it if they asked for all or didn't say. */
export function part(s: AreaState, item: Entity, qty: number | undefined): Entity {
  const have = item.item?.qty ?? 1, n = Math.floor(Number(qty) || 0);
  if (n < 1 || n >= have) return item;
  item.item!.qty = have - n;
  s.touch(item);
  const some = structuredClone(item);
  some.id = newId("i");
  some.item!.qty = n;
  return s.add(some);
}

/** Put something somewhere. Money joins the money already there. */
export function hand(s: AreaState, item: Entity, to: Entity["loc"]): Entity {
  if (item.loc.in) s.unequipIfNeeded(item.loc.in, item.id);
  const pile = to.in && currencyOfTemplate(item.template) ? s.contents(to.in).find((x) => x.id !== item.id && x.template === item.template) : undefined;
  if (pile) {
    pile.item!.qty = (pile.item!.qty ?? 1) + (item.item?.qty ?? 1);
    s.remove(item.id);
    s.touch(pile);
    return pile;
  }
  item.loc = to;
  s.touch(item);
  return item;
}

export const worth = (e: Entity): number => (e.item?.value ?? 0) * (e.item?.qty ?? 1);

// ---------- Ordinary commands ----------

/** Commands that only make sense against somebody: never against another player. */
const FIGHTING = new Set("attack hit subdue shoot stab throw threaten steal pickpocket distract trip tie bind".split(" "));
/** Fine to do to a friend. */
const HELPING = new Set("bandage free untie revive".split(" "));
const WAYS = /^(?:(?:go|sneak|rush|climb|walk)\s+)?(north|south|east|west|northeast|northwest|southeast|southwest|up|down|in|out)$/;

/** Everything a command can change, near enough: if none of it moved, the command didn't come off. */
function snapshot(s: AreaState, me: Entity): string {
  const thing = (e: Entity) => [e.id, e.loc, e.item?.qty, e.durability, e.conditions, e.concealment, e.statuses, e.lamp?.on, e.trap?.armed, e.attrs?.lit, e.attrs?.open, e.attrs?.target, e.stats?.hp];
  return JSON.stringify([thing(me), me.equipment, me.needs, s.scene, s.tree(me.id).map(thing), s.here().map(thing)]);
}

export function carryOut(s: AreaState, me: Entity, command: string, run: RunLine | undefined, got: Tally, out: Out): string | undefined {
  if (!run) return "only while the actor is acting";
  if (got.commands >= s.config.gm.maxCommands) return "enough done for one answer";
  const line = command.toLowerCase().replace(/[.!]+$/, "").trim();
  const [verb = "", ...rest] = line.split(" ");
  const args = rest.join(" ");
  const way = WAYS.exec(line);
  const stop = (why: string) => { got.stopped = true; return why; };
  if (!way && (!s.config.gm.commands.includes(verb) || !/^[a-z]+$/.test(verb))) return stop(`'${verb}' isn't something to do for them`);
  const others = s.here().filter((e) => e.kind === "player" && e.id !== me.id);
  if (others.some((p) => ` ${args} `.includes(` ${p.name.toLowerCase()} `)) && !HELPING.has(verb)) return stop("that's between players");
  if (FIGHTING.has(verb)) {
    const people = s.here().filter((e) => e.kind === "npc" && isAlive(e));
    const about = verb === "throw" ? /\s(?:at|to)\s+(.+)$/.exec(args)?.[1] ?? "" : args.replace(/\s+(?:with|from|to|for|using)\s.*$/, "");
    if (!s.find(about, people) && !(verb === "throw" && !about) && !(verb === "steal" && people.some((p) => args.includes(p.name.toLowerCase())))) return stop("nobody like that here");
  }
  got.commands++;
  // What they were in the middle of saying is still there afterwards.
  const { dialog, menu } = me.attrs ?? {};
  if (me.attrs) { delete me.attrs.dialog; delete me.attrs.menu; delete me.attrs.pending; }
  const before = snapshot(s, me);
  const did = run(line);
  const asked = !!me.attrs?.menu || !!me.attrs?.pending;
  if (dialog && me.attrs && !me.attrs.dialog) me.attrs.dialog = dialog;
  if (menu && me.attrs && !asked) me.attrs.menu = menu;
  // Never back to the game master: that is where this came from.
  const lost = did.host.some((h) => h.type === "gm" && !h.beat);
  did.host = did.host.filter((h) => h.type !== "gm" || h.beat);
  out.merge(did);
  got.spoke ||= did.messages.length > 0;
  if (lost) return stop("the engine doesn't know that command");
  if (did.transfers.some((x) => x.entity === me.id)) got.stopped = true;
  else if (asked || (!did.events.length && !did.transfers.length && !did.host.length && snapshot(s, me) === before)) return stop("it didn't come off");
  return undefined;
}

// ---------- Ways ----------

/** What stands in the actor's way there, in a word or two. */
function barred(s: AreaState, me: Entity, x: Exit, now: number): string[] {
  const bar = barrierOn(s, x);
  return [
    floodShut(s, x) ? "flooded" : !exitOpen(s, x, me) ? "shut" : "",
    bar && bar.b.by !== me.name ? (bar.b.door ? "locked door" : "barricaded") : "",
    x.requires && !toolsFor(s, me, x.requires).length ? `needs ${TEMPLATES[x.requires]?.name ?? x.requires}` : "",
    x.needsPeople && s.groupmatesHere(me).length + 1 < x.needsPeople ? `takes ${x.needsPeople} people` : "",
    guardAt(s, me, x, now) ? "guarded" : "",
  ].filter(Boolean);
}

/** The ways out the actor knows of. Ones still to be found are left out, so nobody is told by accident. */
export function waysFor(s: AreaState, me: Entity, now: number): string[] {
  const found = (me.attrs?.foundExits as string[] | undefined) ?? [];
  return s.area.exits.filter((x) => !x.hidden || found.includes(`${s.area.id}:${x.dir}`)).map((x) => {
    const about = [...barred(s, me, x, now), x.fare ? `fare ${x.fare.qty} ${x.fare.template}` : "", x.overland ? `${x.overland.hours}h away` : ""].filter(Boolean);
    return about.length ? `${x.dir} (${about.join(", ")})` : x.dir;
  });
}

/** For the length of one step, nothing is in the way there. Everyone else finds it as it was. */
function asIfOpen(s: AreaState, x: Exit, step: () => Out): Out {
  const exits = s.area.exits, flags: [string, AreaState["worldFlags"][string]][] = [];
  for (let bar = barrierOn(s, x); bar; bar = barrierOn(s, x)) {
    flags.push([bar.key, s.worldFlags[bar.key]!]);
    s.worldFlags[bar.key] = "";
  }
  s.area.exits = exits.map((e) => (e === x ? { ...e, requires: undefined, guarded: undefined, needsPeople: undefined, water: undefined } : e));
  try {
    return step();
  } finally {
    s.area.exits = exits;
    for (const [k, v] of flags) s.worldFlags[k] = v;
  }
}

export function passWay(s: AreaState, me: Entity, dir: Direction, now: number, run: RunLine | undefined, got: Tally, out: Out): string | undefined {
  if (!run) return "only while the actor is acting";
  const x = s.area.exits.find((e) => e.dir === dir);
  const found = (me.attrs?.foundExits as string[] | undefined) ?? [];
  if (!x || (x.hidden && !found.includes(`${s.area.id}:${dir}`))) return "no way there that they know of";
  const cfg = s.config.gm;
  const what = barred(s, me, x, now);
  if (!what.length) return "nothing in the way: they can just go";
  if (barrierOn(s, x)?.b.base) return "that's somebody's home";
  // The larger story opens and shuts some ways itself, and a puzzle's far side may have no other way back.
  if (what.includes("shut")) return "that way opens in its own time";
  const need = what.includes("guarded") ? cfg.passGuardDc : cfg.passDc;
  if (got.won < need) return `getting past that takes a roll of at least ${need}`;
  const did = asIfOpen(s, x, () => run(dir));
  out.merge(did);
  got.stopped = true;
  got.spoke ||= did.messages.length > 0;
  return did.transfers.some((m) => m.entity === me.id) ? undefined : "they couldn't go";
}

// ---------- People ----------

const people = ["raider", "survivor", "trader", "guard"];
function personHere(s: AreaState, id: string, now: number): Entity | string {
  const npc = s.get(id);
  if (!npc?.npc || npc.kind !== "npc" || npc.loc.area !== s.area.id || !isAlive(npc)) return "no such NPC here";
  if (npc.conditions?.bound || !isAwake(npc, now)) return "they're in no state to";
  return npc;
}

export function npcGive(s: AreaState, me: Entity, fx: { npc: string; item: string; qty?: number }, now: number, got: Tally, out: Out): string | undefined {
  const npc = personHere(s, fx.npc, now);
  if (typeof npc === "string") return npc;
  if (!people.includes(npc.npc!.role ?? "")) return "not somebody who gives things";
  const item = s.held(npc.id).find((e) => e.id === fx.item);
  if (!item || item.kind !== "item") return "they aren't carrying that";
  const eq = npc.equipment;
  if ([eq?.weapon, eq?.offhand, eq?.armor, ...Object.values(eq?.gear ?? {})].includes(item.id)) return "they're using that";
  if (((npc.attrs?.sells as string[] | undefined) ?? []).includes(item.template ?? "")) return "that's for sale, not for giving";
  if (s.contents(item.id).length) return "it has things inside";
  const cfg = s.config.gm;
  const last = relationship(npc, me)?.gaveAt;
  if (last !== undefined && now - last < cfg.giveHours * HOUR) return "they've given enough lately";
  const qty = Math.max(0, Math.floor(Number(fx.qty) || 0)) || (item.item?.qty ?? 1);
  const value = (item.item?.value ?? 0) * Math.min(qty, item.item?.qty ?? 1);
  const opinion = opinionOf(npc, me, now);
  const cap = (opinion >= 30 ? cfg.giveFriend : opinion > -20 && npc.attrs?.target !== me.id ? cfg.giveStranger : 0)
    + (got.won >= cfg.persuadeDc ? cfg.givePersuaded : 0) + (got.paid[npc.id] ?? 0);
  if (value > cap) return "worth more to them than that";
  const given = part(s, item, qty);
  const room = s.carried(me.id) + (given.item?.weight ?? 0) * (given.item?.qty ?? 1) <= s.capacity(me);
  const name = given.name;
  const held = hand(s, given, room ? { in: me.id } : { area: s.area.id });
  remember(s, npc, me, now, "conversation", `gave ${me.name} ${name}`, 0).gaveAt = now;
  out.event({ type: "take", at: now, actor: me.id, target: held.id, text: `${npc.name} gave ${me.name} ${name}`, data: { gm: true } });
  return undefined;
}

export function npcStance(s: AreaState, me: Entity | undefined, fx: { npc: string; stance: string; target?: string; why?: string }, now: number, got: Tally, out: Out): string | undefined {
  const npc = personHere(s, fx.npc, now);
  if (typeof npc === "string") return npc;
  if (s.area.safe) return "nobody fights here";
  const cfg = s.config.gm;
  const foe = !fx.target || fx.target === "actor" ? me : s.get(fx.target);
  if (!foe || foe.loc.area !== s.area.id || !isAlive(foe) || foe.id === npc.id) return "nobody like that here";
  if (foe.kind === "player" && foe.id !== me?.id) return "can't set anyone on another player";
  if (foe.kind === "item") return "nobody like that here";
  if (fx.stance === "attack") {
    if (npc.npc!.temper === "passive" || npc.npc!.skittish) return "not one for fighting";
    if (foe.kind === "npc") {
      if (npc.npc!.owner || foe.npc?.owner) return "that one belongs to someone";
      if (got.won < cfg.persuadeDc) return `turning people on each other takes a roll of at least ${cfg.persuadeDc}`;
    }
    (npc.attrs ??= {}).target = foe.id;
    const rel = relationship(npc, foe);
    if (rel) delete rel.truceUntil;
    out.room(`${capitalize(npc.name)} goes for ${foe.name}!`);
    out.event({ type: "emote", at: now, actor: npc.id, target: foe.id, text: `${npc.name} went for ${foe.name} (gm)` });
  } else {
    const after = npc.attrs?.target === foe.id;
    if (!after && npc.npc!.temper !== "aggressive") return "they aren't after anyone";
    if (after && got.won < cfg.persuadeDc && (got.paid[npc.id] ?? 0) < cfg.bribe) return `calling them off takes a roll of at least ${cfg.persuadeDc}, or something for their trouble`;
    if (after) delete npc.attrs!.target;
    if (npc.npc!.mind) delete npc.npc!.mind.stand;
    const rel = remember(s, npc, foe, now, "conversation", String(fx.why ?? "").slice(0, 80) || `let ${foe.name} be`, 0);
    rel.truceUntil = now + cfg.truceHours * HOUR;
    delete rel.lastAttackedAt;
    feel(s, npc, 5, "it's over", now);
    out.event({ type: "emote", at: now, actor: npc.id, target: foe.id, text: `${npc.name} left ${foe.name} alone (gm)` });
  }
  s.touch(npc);
  return undefined;
}

export function gainStanding(s: AreaState, me: Entity, fx: { faction: string; delta: number; why: string }, now: number, got: Tally, out: Out): string | undefined {
  if (!me.player) return "nobody to credit";
  if (got.once.has("standing")) return "one faction per answer";
  const q = String(fx.faction ?? "").toLowerCase().replace(/^the /, "");
  const f = Object.values(FACTIONS).find((x) => x.id === q || x.name.toLowerCase().replace(/^the /, "") === q);
  if (!f || !factionBrief(s, me, now).some((x) => x.name === f.name)) return "none of them are here to see it";
  const last = me.attrs?.standingAt;
  if (typeof last === "number" && now - last < s.config.gm.standingHours * HOUR) return "word of the last thing is still going round";
  const most = s.config.gm.maxStanding;
  const delta = Math.max(-most, Math.min(most, Math.round(Number(fx.delta) || 0)));
  if (!delta) return "no change";
  got.once.add("standing");
  shiftStanding(s, me, f.id, delta, now);
  (me.attrs ??= {}).standingAt = now;
  out.event({ type: "gm", at: now, actor: me.id, text: `${f.name} think ${delta > 0 ? "better" : "worse"} of ${me.name}: ${String(fx.why ?? "").slice(0, 80)}` });
  return undefined;
}

// ---------- Bodies ----------

export function vitals(s: AreaState, e: Entity, fx: { hp?: number; energy?: number; hunger?: number; thirst?: number }, now: number, out: Out): string | undefined {
  const cfg = s.config.gm;
  const by = (n: unknown, most: number) => Math.max(-most, Math.min(most, Math.round(Number(n) || 0)));
  const hp = Math.min(cfg.maxHeal, by(fx.hp, 100)), energy = by(fx.energy, cfg.maxVitals), hunger = by(fx.hunger, cfg.maxVitals), thirst = by(fx.thirst, cfg.maxVitals);
  if (hp < 0) return "use damage to hurt someone";
  if (!hp && !energy && !hunger && !thirst) return "no change";
  if (hp && healingStopped(e, now)) return "that won't heal yet";
  if (hp > 0 || energy > 0 || hunger < 0 || thirst < 0) {
    const last = e.attrs?.easedAt;
    if (typeof last === "number" && now - last < cfg.easeHours * HOUR) return "too soon after the last time";
    (e.attrs ??= {}).easedAt = now;
  }
  if (hp && e.stats) e.stats.hp = Math.min(e.stats.maxHp, e.stats.hp + hp);
  if (e.needs) {
    // Uncomfortable at worst: this never starves anybody.
    const worse = (was: number, d: number) => (d > 0 ? Math.max(was, Math.min(cfg.worstNeed, was + d)) : Math.max(0, was + d));
    e.needs.energy = Math.max(0, Math.min(100, (e.needs.energy ?? 100) + energy));
    e.needs.hunger = worse(e.needs.hunger, hunger);
    e.needs.thirst = worse(e.needs.thirst, thirst);
  }
  s.touch(e);
  if (hp) out.event({ type: "gm", at: now, target: e.id, text: `${e.name} mended a little (gm)` });
  return undefined;
}

export function relieve(s: AreaState, e: Entity, status: string, got: Tally, out: Out): string | undefined {
  if (!s.config.gm.relieves.includes(status)) return `status ${status} not allowed`;
  if (!e.statuses?.[status]) return "they haven't got that";
  if (!got.won && !got.spent) return "it takes a roll, or something used up";
  return removeStatus(s, e, status, out) ? undefined : "it won't shift";
}

// ---------- Things ----------

const TRAPS = ["caltrops", "noise_trap"];

export function putUp(s: AreaState, me: Entity, fx: { template: string; name: string; desc: string }, now: number, got: Tally, out: Out): string | undefined {
  const cost = s.config.gm.structures[fx.template];
  if (cost === undefined || !TEMPLATES[fx.template]) return `template ${fx.template} not allowed`;
  if (got.once.has("put_up")) return "one at a time";
  if (!got.finishing && got.spent < cost) return `it has to be made of something: use up ${cost} thing${cost > 1 ? "s" : ""} here first, or make it an effort`;
  const trap = TRAPS.includes(fx.template);
  if (s.area.safe && trap) return "no traps where people live";
  if (fx.template === "snare" && !s.area.outdoor) return "nothing to catch indoors";
  if (trap && s.here().some((e) => e.trap?.armed && e.trap.owner === me.id)) return "they already have a trap set here";
  if (s.here().some((e) => e.template === fx.template && e.attrs?.by === me.name)) return "they already have one here";
  if (structuresHere(s).filter((e) => !isBarrier(e)).length >= s.config.gm.maxStructures) return "there's no room for another";
  const made = trap ? s.spawn(fx.template, { area: s.area.id }, now) : placeStructure(s, me, fx.template, undefined, now, out);
  // Nothing to get back out of it by taking it apart.
  Object.assign((made.attrs ??= {}), { by: me.name, improvised: true });
  if (trap) { made.fixed = true; made.trap = { ...made.trap!, owner: me.id, armed: true }; }
  if (fx.name) { made.name = fx.name; made.keywords = [...new Set([...fx.name.toLowerCase().replace(/[^a-z ]/g, "").split(" ").filter((w) => w.length > 2), ...made.keywords])]; }
  if (fx.desc) made.desc = fx.desc;
  got.once.add("put_up");
  s.touch(made);
  out.event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} put up ${made.name}` });
  return undefined;
}

/** What somebody's own idea of where to look turns up: the better the idea, the better the find. Spends the same pools as searching. */
function turnUp(s: AreaState, me: Entity, what: string, dc: number, now: number, out: Out): Entity | undefined {
  const tables = findsOf(s.area), r = what ? resourceFromWords(what) : undefined;
  const own = r && r !== "food" && resourcesOf(s.area).includes(r) ? RESOURCES[r]!.finds.map((f) => ({ ...f, key: `res:${r}` })) : undefined;
  const all = own ?? TIERS.flatMap((tier) => tables[tier].map((template) => ({ template, tier, key: `tier:${tier}` })));
  const fits = all.filter(({ template }) => {
    const kind = TEMPLATES[template];
    return !what || own || (r === "food" ? !!kind?.food : !!kind && matchTier({ name: kind.name, keywords: kind.keywords }, what) > 0);
  });
  // Nothing of that kind here: whatever else was there.
  const open = (fits.length ? fits : all).filter((c) => (c.tier === "easy" || dc >= DC[c.tier]) && left(s, c.key, now) >= 1);
  const tier = TIERS.find((t) => open.some((c) => c.tier === t));
  const hit = s.rng.pick(open.filter((c) => c.tier === tier));
  if (!hit) return undefined;
  takeFromPool(s, hit.key, now);
  const got = s.spawn(hit.template, { area: s.area.id }, now);
  if (got.item?.qty !== undefined) got.item.qty = 1 + s.rng.die(3);
  gradeDiscovery(s, got, playerLevel(s, me), "search");
  discoverPortions(s, got);
  out.to(me.id, t("good", `You come away with ${(got.item?.qty ?? 1) > 1 ? `${got.item!.qty} ` : ""}${displayItem(got)}!`));
  offerLoot(s, me, [got], out, "Finds");
  return got;
}

export function find(s: AreaState, me: Entity, what: string, now: number, got: Tally, out: Out): string | undefined {
  if (got.once.has("find")) return "one find per answer";
  if (!got.won) return "finding something takes a roll";
  const cost = s.config.gm.findEnergy;
  if ((me.needs?.energy ?? 100) < cost) return "too tired to go on looking";
  const item = turnUp(s, me, what, got.won, now, out);
  if (!item) return "there's nothing like that left here";
  got.once.add("find");
  if (me.needs) me.needs.energy = (me.needs.energy ?? 100) - cost;
  s.touch(me);
  out.event({ type: "take", at: now, actor: me.id, target: item.id, text: `${me.name} turned up ${item.name}` });
  return undefined;
}

export function makeNoise(s: AreaState, kind: NoiseKind, now: number, out: Out): string | undefined {
  if (!NOISES.includes(kind)) return "no such noise";
  if (now - (s.interactionClock.gmNoise ?? -Infinity) < s.config.gm.noiseMinutes * MINUTE) return "it's hardly been quiet since the last one";
  const areas = [...new Set(s.area.exits.map((x) => x.to))];
  if (!areas.length) return "nobody near enough to hear";
  s.interactionClock.gmNoise = now;
  out.host.push({ type: "noise", kind, from: s.area.id, areas } satisfies HostRequest);
  return undefined;
}

export function writeDown(s: AreaState, me: Entity, text: string, now: number, got: Tally): string | undefined {
  if (!me.player || !text) return "nothing to write";
  if (got.once.has("journal")) return "one line per answer";
  got.once.add("journal");
  jot(me, { at: now, kind: "self", text, area: s.area.id });
  s.touch(me);
  return undefined;
}


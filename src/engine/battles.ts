/**
 * Battles between factions, that a player can walk into.
 *
 * Two or three a side, already at it (or about to be, or just finished) when somebody comes into one
 * of the rooms a battle can happen in (world/factions/battles.ts). They fight each other by the
 * ordinary combat rules, more slowly, and have things to say while they do it. Nobody has to join in:
 * a player can walk away, watch, talk to anyone in it, take a side by striking the other one, patch
 * people up, or try to talk both sides into stopping.
 *
 * - battleTurn: what a fighter does with its turn (combat.ts npcTurn asks).
 * - battleNews: who fell and whose side players took, from what just happened (engine.ts postprocess).
 * - runBattle: holding on, breaking off, winning, and going home (engine.ts tick).
 * - battleWords, answerBattle: talking to them (conversation.ts).
 *
 * What a fighter is in is on the fighter (attrs.battle), and what a player did about it is on the
 * player, so a battle needs nothing of its own saved.
 */
import { MINUTE } from "./config";
import { FACTIONS, regionHere, shiftStanding, standingOf } from "./factions";
import { jot } from "./journal";
import { makeCorpse } from "./combat";
import { t as mk } from "./markup";
import { varyLine } from "./narration";
import { lend, powerLevel } from "./power";
import { grantXp, practice, skillPower } from "./progression";
import { stageFlag } from "./quests";
import { playerLevel } from "./quality";
import { regard, relationship } from "./relationships";
import { mod } from "./rng";
import { canSee } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { aid } from "./story";
import type { Entity, GameEvent } from "./types";

const HOUR = 60 * MINUTE;

export const BATTLE = {
  /** Chance on walking into a place where one could be, before anything makes it likelier. */
  chance: 0.16,
  /** Times likelier: the place they're fighting over is anybody's; one of them is riding high. */
  contested: 1.6, strong: 1.25,
  /** Game time before the same place, and the same player, can have another. */
  areaGap: 36 * HOUR, playerGap: 14 * HOUR,
  /** Players below this aren't ready to walk into one. */
  minLevel: 2,
  /** How often it's all over but for somebody left on the ground, and how often you're there for the first shot. */
  found: 0.2, fresh: 0.3,
  /** How often a fighter spends a turn keeping their head down, and the gap between things shouted. */
  pause: 0.83, pauseFists: 0.62, shoutGap: MINUTE,
  /** What aiming at somebody who's keeping low, and shooting back, does to a blow between fighters. */
  aim: -4,
  /** How often a knockout blow between them is a death instead. */
  deadly: 0.2,
  /** Chance each turn that the last one standing of several has had enough; and how long before the losing side has. */
  breaks: 0.25, longest: 16 * MINUTE,
  /** How long the winners stay, the hurt lie there, and before it's all been cleared away. */
  linger: 12 * MINUTE, wounded: 3 * HOUR, stale: 45 * MINUTE,
  /** Everybody gets this long before the winners take an interest in them. */
  grace: 6 * MINUTE,
  /** For seeing it through beside them, whichever way it went; and for talking them out of it. */
  won: 6, lost: 3, peace: 5,
  xp: 50, peaceXp: 70,
  /** Points toward the place they're fighting over, and what it does to each side's strength. */
  aid: 3, power: 2,
  /** Talking both sides down: how hard, how much easier each time somebody falls, and how long before they'll hear it again. */
  peaceDc: 17, perFallen: 2, liked: 2, again: 5 * MINUTE,
};

/** Lines about a fighter follow their name, and carry their own full stop: `yells, "Down!"`. Answers are what's said. */
export interface BattleSide {
  faction: string;
  /** Mid-sentence: "the Workers' Council". */
  name: string;
  templates: string[];
  /** Shouted now and then while it's going on. */
  shouts: string[];
  /** To a player who's just walked into it. */
  plea: string;
  /** "What's this about?" */
  why: string[];
  /** "I'm with you." */
  join: string;
  /** "Leave me out of it." */
  out: string;
  /** Told to stop, and not having it. */
  wont: string[];
  /** The first time you strike somebody on the other side, and the first time you strike one of them. */
  thanks: string;
  turned: string;
  /** One of theirs goes down. */
  falls: string[];
  /** The last of them has had enough. */
  breaks: string;
  /** What it looks like when they've won. */
  won: string;
  /** To somebody who fought beside them, and to somebody who didn't. */
  wonWith: string;
  wonStranger: string;
  /** Afterwards: "Are you all right?" and "What happens now?", from those who won it and those who lost. */
  hurt: { won: string[]; lost: string[] };
  next: { won: string[]; lost: string[] };
  /** Packing up. */
  leaves: string;
}

export interface BattleDef {
  id: string;
  /** For the journal: "the fight over the freight cart". */
  title: string;
  region: string;
  at: string[];
  a: BattleSide;
  b: BattleSide;
  /** Nobody dares fire a gun, or nobody wants to: they use whatever's in their hands, and nobody means to kill. */
  fists?: true;
  /** The contest it's part of, and which track is whose. */
  over?: { plot: string; a: string; b: string };
  /** What you see walking in: as it starts, in the middle of it, and once it's finished (by whose wounded are left). */
  opens: string;
  underway: string;
  found: { a: string; b: string };
  /** Both sides have agreed to stop. */
  truce: string;
}

export const BATTLES: Record<string, BattleDef> = {};

type Key = "a" | "b";
/** On a fighter. `over`: how it went for them. */
interface Fighting { id: string; side: Key; of: number; at: number; over?: "won" | "lost" | "truce"; until?: number; said?: true; with?: string[] }
/** On a player: the one they're in, or were in last. */
interface Involved { at: number; area: string; id: string; side?: Key; asked?: number }

const other = (k: Key): Key => (k === "a" ? "b" : "a");
export const fighting = (e: Entity | undefined): Fighting | undefined => (e?.kind === "npc" ? (e.attrs?.battle as Fighting | undefined) : undefined);
/** Still at it, as opposed to standing about afterwards. */
export const inBattle = (e: Entity | undefined): boolean => { const f = fighting(e); return !!f && !f.over; };
const involved = (p: Entity) => p.attrs?.battle as Involved | undefined;
const up = (e: Entity, now: number) => isAlive(e) && isAwake(e, now) && !e.conditions?.bound;
const line = (e: Entity, text: string) => `${capitalize(e.name)} ${text}`;

const everyone = (s: AreaState) => s.here().filter((e) => fighting(e) && BATTLES[fighting(e)!.id]);
const side = (s: AreaState, k: Key, now: number) => everyone(s).filter((e) => fighting(e)!.side === k && !fighting(e)!.over && up(e, now));

/** The battle going on here, if there is one. */
export function battleHere(s: AreaState): { def: BattleDef; at: number } | undefined {
  const f = everyone(s).map((e) => fighting(e)!).find((x) => !x.over);
  return f && { def: BATTLES[f.id]!, at: f.at };
}

// ---------- Walking into one ----------

function likely(s: AreaState, def: BattleDef): number {
  const R = BATTLE;
  const open = def.over && String(s.worldFlags[stageFlag(def.over.plot)] ?? "") === "open";
  return R.chance * (open ? R.contested : 1) * ([def.a, def.b].some((x) => powerLevel(s, x.faction) >= 2) ? R.strong : 1);
}

/** Somebody has come in. There may be a battle here to come in on: what they see is for after the room's own description. */
export function stumble(s: AreaState, p: Entity, now: number): Out {
  const out = new Out(), R = BATTLE;
  clearField(s, now);
  const on = battleHere(s);
  if (on) { out.to(p.id, mk("warn", on.def.underway)); beg(s, p, on.def, now, out); return out; }
  if (!p.player?.online || s.area.safe || !s.area.outdoor || playerLevel(s, p) < R.minLevel || everyone(s).length || s.here().some((e) => e.attrs?.target === p.id)) return out;
  if (now - (s.interactionClock.battle ?? -Infinity) < R.areaGap || now - (involved(p)?.at ?? -Infinity) < R.playerGap) return out;
  const region = regionHere(s);
  const all = Object.values(BATTLES).filter((x) => x.at.includes(s.area.id) && (!region || x.region === region));
  if (!all.length) return out;
  const def = s.rng.pick(all)!;
  if (s.rng.next() >= likely(s, def)) return out;
  return out.merge(startBattle(s, p, def, now));
}

/** `how`: from the first shot, part way in, or once it's over. */
export function startBattle(s: AreaState, p: Entity, def: BattleDef, now: number, how?: "opens" | "underway" | "found"): Out {
  const out = new Out(), R = BATTLE, roll = s.rng.next();
  how ??= roll < R.found ? "found" : roll < R.found + R.fresh ? "opens" : "underway";
  s.interactionClock.battle = now;
  (p.attrs ??= {}).battle = { at: now, area: s.area.id, id: def.id } satisfies Involved;
  s.touch(p);
  const add = (k: Key, template: string, more: Partial<Fighting> = {}) => {
    const e = s.spawn(template, { area: s.area.id }, now);
    e.attrs = { ...e.attrs, battle: { id: def.id, side: k, of: def[k].templates.length, at: now, ...more } satisfies Fighting };
    return e;
  };
  if (how === "found") {
    const k: Key = s.rng.next() < 0.5 ? "a" : "b";
    const left = add(k, def[k].templates[0]!, { over: "lost", until: now + R.wounded });
    left.stats!.hp = Math.max(2, Math.round(left.stats!.maxHp * 0.25));
    left.conditions = { ...left.conditions, resting: "rest" };
    const gone = def[other(k)].templates.at(-1)!;
    makeCorpse(s, add(other(k), gone), now);
    return out.to(p.id, mk("warn", def.found[k]));
  }
  for (const k of ["a", "b"] as const) {
    const who = def[k].templates.map((x) => add(k, x));
    if (how === "underway") for (const e of who) e.stats!.hp = Math.max(5, Math.round(e.stats!.maxHp * (0.6 + s.rng.next() * 0.4)));
  }
  out.to(p.id, mk("warn", def[how]));
  const areas = [...new Set(s.area.exits.map((x) => x.to))];
  if (areas.length) out.host.push({ type: "noise", kind: "battle", from: s.area.id, areas });
  beg(s, p, def, now, out);
  return out;
}

/** Somebody on one side sees you, and has something to say about it. */
function beg(s: AreaState, p: Entity, def: BattleDef, now: number, out: Out): void {
  const ks: Key[] = s.rng.next() < 0.5 ? ["a", "b"] : ["b", "a"];
  // Whoever thinks better of you speaks first.
  ks.sort((x, y) => standingOf(p, def[y].faction, now) - standingOf(p, def[x].faction, now));
  for (const k of ks) {
    const who = side(s, k, now).find((e) => canSee(s, e, p, now));
    if (who) { out.to(p.id, line(who, def[k].plea)); return; }
  }
}

// ---------- Fighting ----------

/** What a fighter does with a turn: go for somebody, or keep their head down. Undefined: whatever anybody would. */
export function battleTurn(s: AreaState, npc: Entity, target: Entity | undefined, now: number, valid: (e: Entity | undefined) => boolean): { foe: Entity } | { out: Out } | undefined {
  const f = fighting(npc);
  if (!f || f.over || target?.kind === "player") return undefined;
  const foes = side(s, other(f.side), now).filter((e) => valid(e));
  if (!foes.length) return { out: new Out() };
  const foe = target && foes.includes(target) ? target : s.rng.pick(foes)!;
  if (s.rng.next() >= (BATTLES[f.id]!.fists ? BATTLE.pauseFists : BATTLE.pause)) return { foe };
  const out = new Out();
  if (now - (s.interactionClock.battleSaid ?? -Infinity) >= BATTLE.shoutGap) {
    s.interactionClock.battleSaid = now;
    out.room(line(npc, unsaid(s, BATTLES[f.id]![f.side].shouts)));
  }
  return { out };
}

/** Each thing shouted once before any comes round again, whoever's shouting. */
const heard = new WeakMap<AreaState, string[]>();
function unsaid(s: AreaState, lines: string[]): string {
  const past = heard.get(s) ?? [], left = lines.filter((x) => !past.includes(x));
  const pick = s.rng.pick(left.length ? left : lines)!;
  heard.set(s, [...past, pick].slice(-(lines.length * 2 - 2)));
  return pick;
}

/** How a fighter goes for another: badly, mostly not to kill, and without guns where nobody's using them. */
export function battleBlow(s: AreaState, npc: Entity, foe: Entity, code: string): { bonus?: number; subdue?: boolean; style?: "bash" } {
  if (!inBattle(npc) || !inBattle(foe)) return {};
  const fists = BATTLES[fighting(npc)!.id]!.fists;
  return {
    bonus: BATTLE.aim, subdue: !!fists || code === "peaceful" || s.rng.next() >= BATTLE.deadly,
    ...(fists && s.get(npc.equipment?.weapon)?.weapon?.ranged ? { style: "bash" as const } : {}),
  };
}

/** Who went down, and what the players have been doing about it. */
export function battleNews(s: AreaState, events: GameEvent[], now: number): Out {
  const out = new Out(), on = events.length ? battleHere(s) : undefined;
  if (!on) return out;
  for (const ev of events) {
    if (!ev.target || !["attack", "miss", "knockout", "death"].includes(ev.type)) continue;
    // Somebody who's died is gone already: the event says whose they were.
    const hit = s.get(ev.target), k: Key | undefined = fighting(hit)?.side ?? (ev.type === "death" ? (["a", "b"] as const).find((x) => on.def[x].faction === ev.data?.faction && on.def[x].templates.includes(String(ev.data?.template))) : undefined);
    if (!k) continue;
    const p = s.get(ev.actor);
    if (p?.player) takeSide(s, p, on, other(k), now, out);
    if (ev.type === "knockout" || ev.type === "death") {
      const mate = side(s, k, now).find((e) => !fighting(e)!.said);
      if (mate) { fighting(mate)!.said = true; s.touch(mate); out.room(line(mate, s.rng.pick(on.def[k].falls)!)); }
    }
  }
  return out;
}

function takeSide(s: AreaState, p: Entity, on: { def: BattleDef; at: number }, k: Key, now: number, out: Out): void {
  const was = involved(p);
  if (was?.id === on.def.id && was.area === s.area.id && was.side === k) return;
  (p.attrs ??= {}).battle = { ...(was?.id === on.def.id && was.area === s.area.id ? was : { at: now, area: s.area.id, id: on.def.id }), side: k } satisfies Involved;
  s.touch(p);
  const mate = side(s, k, now)[0], foe = side(s, other(k), now)[0];
  if (foe) out.to(p.id, line(foe, on.def[other(k)].turned));
  if (mate) out.to(p.id, line(mate, on.def[k].thanks));
}

/** Which side of the battle here this player has taken, if any. */
const sideOf = (s: AreaState, p: Entity, def: BattleDef): Key | undefined => {
  const b = involved(p);
  return b?.id === def.id && b.area === s.area.id ? b.side : undefined;
};

/** Is this fighter with the side a player has taken, or against it? */
export function battleStance(s: AreaState, p: Entity, e: Entity): "friendly" | "hostile" | undefined {
  if (!inBattle(e)) return undefined;
  const mine = sideOf(s, p, BATTLES[fighting(e)!.id]!);
  return mine && (mine === fighting(e)!.side ? "friendly" : "hostile");
}

/** Who "attack" and "attack soldier" mean when half the room answers to it: somebody still on their feet, on the side you're against. */
export function battleFoe(s: AreaState, p: Entity, t: Entity | undefined, now: number): Entity | undefined {
  const on = battleHere(s), mine = on && sideOf(s, p, on.def);
  if (!on || (t && (!inBattle(t) || up(t, now)))) return t;
  const k = t ? fighting(t)!.side : mine && other(mine);
  return (k && side(s, k, now).find((e) => canSee(s, p, e, now) && (!t || e.name === t.name))) ?? t;
}

// ---------- How it ends ----------

const drop = (s: AreaState, e: Entity, now: number, out: Out) => {
  out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} left the fight` });
  s.remove(e.id);
};

export function runBattle(s: AreaState, now: number): Out {
  const out = new Out(), R = BATTLE, on = battleHere(s);
  if (!on) return out.merge(goHome(s, now));
  const standing = { a: side(s, "a", now), b: side(s, "b", now) };
  for (const k of ["a", "b"] as const) {
    const mine = standing[k], theirs = standing[other(k)];
    if (!mine.length || !theirs.length) continue;
    const alone = mine.length === 1 && theirs.length > 1 && fighting(mine[0])!.of > 1;
    const late = now - on.at >= R.longest && (mine.length < theirs.length || (mine.length === theirs.length && k === weaker(standing)));
    if (!(alone && s.rng.next() < R.breaks) && !late) continue;
    out.room(line(mine[0]!, on.def[k].breaks));
    for (const e of mine) drop(s, e, now, out);
    standing[k] = [];
  }
  const won = !standing.a.length && standing.b.length ? "b" : !standing.b.length && standing.a.length ? "a" : undefined;
  if (won) out.merge(settleBattle(s, on.def, won, now));
  else if (!standing.a.length) for (const e of everyone(s)) lie(s, e, "lost", now); // Nobody left standing on either side.
  return out;
}

const weaker = (x: Record<Key, Entity[]>): Key => { const hp = (k: Key) => x[k].reduce((n, e) => n + e.stats!.hp, 0); return hp("a") <= hp("b") ? "a" : "b"; };

function lie(s: AreaState, e: Entity, over: "won" | "lost" | "truce", now: number): void {
  const f = fighting(e)!;
  f.over = over;
  f.until = now + (over === "lost" ? BATTLE.wounded : BATTLE.linger);
  // It's between them and whoever hurt them, not everybody.
  if (e.attrs?.target && !s.get(e.attrs.target as string)?.player) delete e.attrs.target;
  if (e.npc?.mind) delete e.npc.mind.stand;
  s.touch(e);
}

function settleBattle(s: AreaState, def: BattleDef, won: Key, now: number): Out {
  const out = new Out(), R = BATTLE, us = def[won], them = def[other(won)];
  for (const e of everyone(s)) lie(s, e, fighting(e)!.side === won ? "won" : "lost", now);
  const winners = everyone(s).filter((e) => fighting(e)!.side === won && up(e, now)), speaker = winners[0]!;
  // Victory leaves an actual holding force; it can subsequently be driven out or relieved.
  for (const e of winners) {
    (e.attrs ??= {}).presenceUnit = { operation: `battle:${def.id}:${now}`, faction: us.faction, role: "garrison", route: [], nextAt: now + 6 * HOUR, until: now + 6 * HOUR, home: s.area.id };
    s.touch(e);
  }
  out.room(mk("warn", us.won));
  for (const p of s.onlinePlayers()) {
    if (p.loc.area !== s.area.id || !isAlive(p)) continue;
    const b = involved(p), mine = b?.id === def.id && b.area === s.area.id ? b.side : undefined;
    for (const e of winners) if (mine !== other(won)) {
      regard(s, e, p, mine ? "fought beside us" : "was there when we fought", mine ? 35 : 0, now);
      relationship(e, p)!.truceUntil = now + (mine ? R.linger * 3 : R.grace);
      if (e.attrs?.target === p.id) delete e.attrs.target;
    }
    if (!isAwake(p, now)) continue;
    if (mine) {
      const helped = def[mine], hurt = def[other(mine)];
      shiftStanding(s, p, helped.faction, mine === won ? R.won : R.lost, now);
      lend(p, { [helped.faction]: 1, [hurt.faction]: -0.6 }, mine === won ? R.power : R.power / 2, out, now);
      if (def.over) aid(s, p, def.over[mine], mine === won ? R.aid : 1, out, now, false, true);
      out.merge(grantXp(s, p, mine === won ? R.xp : R.xp / 2));
      jot(p, { at: now, kind: "news", text: `${mine === won ? "Won" : "Lost"} ${def.title}, beside ${helped.name}`, area: s.area.id });
    }
    if (mine !== other(won)) out.to(p.id, line(speaker, mine ? us.wonWith : us.wonStranger));
    else out.to(p.id, varyLine(s, p, "battle:lost", ["You backed the ones who lost. Nobody left standing here is going to thank you for it.", "It didn't come out the way you wanted. You're still on your feet, and most of the people you stood next to aren't.", "You did what you could for them, and it wasn't enough."]));
  }
  out.event({ type: "emote", at: now, actor: speaker.id, text: `${us.name} beat ${them.name} in ${def.title}` });
  return out;
}

/** Winners pack up and take their hurt with them. The other side's go when they can. */
function goHome(s: AreaState, now: number): Out {
  // A victorious holding force leaves the battle encounter but remains physically present.
  for (const e of everyone(s)) if (fighting(e)!.over === "won" && e.attrs?.presenceUnit && now >= (fighting(e)!.until ?? Infinity)) {
    delete e.attrs.battle; s.touch(e);
  }
  const out = new Out(), due = everyone(s).filter((e) => now >= (fighting(e)!.until ?? 0) && !(e.attrs?.target && s.get(e.attrs.target as string)?.loc.area === s.area.id));
  const first = due.find((e) => up(e, now) && fighting(e)!.over !== "lost");
  if (first) {
    const f = fighting(first)!, all = everyone(s).filter((e) => fighting(e)!.side === f.side && (fighting(e)!.over !== "lost"));
    out.room(line(first, BATTLES[f.id]![f.side].leaves));
    for (const e of all) drop(s, e, now, out);
  }
  for (const e of due) if (s.get(e.id) && fighting(e)!.over === "lost" && up(e, now)) {
    out.room(line(e, "gets up, finds that both legs work, and goes."));
    drop(s, e, now, out);
  }
  return out;
}

/** Nobody's been here since: whatever happened has happened. */
function clearField(s: AreaState, now: number): void {
  const R = BATTLE;
  for (const e of everyone(s)) {
    const f = fighting(e)!;
    if (f.over === "won" && e.attrs?.presenceUnit && now >= (f.until ?? Infinity)) { delete e.attrs.battle; s.touch(e); continue; }
    if (now >= (f.until ?? f.at + R.stale) + (f.over ? 10 * MINUTE : 0)) s.remove(e.id);
  }
}

// ---------- Talking ----------

export interface BattleTalk { line: string; choices: { text: string; intent: string }[] }

/** What there is to say to a fighter, during and after. */
function choices(s: AreaState, p: Entity, npc: Entity, now: number): BattleTalk["choices"] {
  const f = fighting(npc)!, b = involved(p);
  if (f.over) return [{ text: "Are you all right?", intent: "battle:hurt" }, { text: "What was that about?", intent: "battle:why" }, { text: "What happens now?", intent: "battle:next" }];
  const again = b?.asked !== undefined && now - b.asked < BATTLE.again;
  return [
    ...(b?.side ? [] : [{ text: "I'm with you. What do you need?", intent: "battle:with" }]),
    { text: "What's this about?", intent: "battle:why" },
    ...(again ? [] : [{ text: BATTLES[f.id]!.fists ? "Stop. Both of you, stop it." : "Stop. Both of you, stop shooting.", intent: "battle:stop" }]),
    ...(b?.side ? [] : [{ text: "Leave me out of it.", intent: "battle:out" }]),
  ];
}

/** Starting to talk to somebody who's in a battle, or has just been in one. */
export function battleWords(s: AreaState, p: Entity, npc: Entity, now: number): BattleTalk | undefined {
  const f = fighting(npc), def = f && BATTLES[f.id];
  if (!f || !def || npc.attrs?.target === p.id) return undefined;
  const us = def[f.side], how = f.over === "lost" ? "lost" : "won";
  return { line: varyLine(s, p, `battle:${f.id}:${f.side}:${f.over ?? "on"}`, f.over ? us.hurt[how] : us.why), choices: choices(s, p, npc, now) };
}

export function answerBattle(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): { talk?: BattleTalk; out?: Out } | undefined {
  const f = fighting(npc), def = f && BATTLES[f.id];
  if (!f || !def) return undefined;
  const us = def[f.side], how = f.over === "lost" ? "lost" : "won", what = intent.slice("battle:".length);
  const say = (text: string) => ({ talk: { line: text, choices: choices(s, p, npc, now) } });
  if (what === "why") return say(varyLine(s, p, `battle:why:${f.id}:${f.side}`, us.why));
  if (what === "hurt" || what === "next") return say(varyLine(s, p, `battle:${what}:${f.id}:${f.side}:${how}`, us[what][how]));
  if (f.over) return battleWords(s, p, npc, now) && { talk: battleWords(s, p, npc, now)! };
  if (what === "with") return say(us.join);
  if (what === "out") return say(us.out);
  if (what === "stop") {
    const out = callTruce(s, p, now);
    return battleHere(s) ? { ...say(s.rng.pick(us.wont)!), out } : { out };
  }
  return undefined;
}

/** Shouted at a battle, by somebody who'd like it to stop. */
export const CEASEFIRE = /\b(cease ?-?fire|stop (?:it|this|fighting|shooting|the fight(?:ing)?)|hold your fire|stop!? both of you|both of you,? stop|put (?:the|your|those) (?:guns?|weapons?) down|that's enough)\b/i;

/** Try to talk both sides down. Harder early on, easier once people have seen somebody fall. */
export function callTruce(s: AreaState, p: Entity, now: number): Out {
  const out = new Out(), R = BATTLE, on = battleHere(s);
  if (!on) return out;
  const b = involved(p), mine: Involved = b?.id === on.def.id && b.area === s.area.id ? b : { at: now, area: s.area.id, id: on.def.id };
  if (mine.asked !== undefined && now - mine.asked < R.again) return out.to(p.id, "They've heard you. Nobody's ready to be the first.");
  (p.attrs ??= {}).battle = { ...mine, asked: now } satisfies Involved;
  s.touch(p);
  const fallen = (["a", "b"] as const).reduce((n, k) => n + on.def[k].templates.length - side(s, k, now).length, 0);
  const friends = (["a", "b"] as const).filter((k) => standingOf(p, on.def[k].faction, now) >= 20).length;
  const dc = R.peaceDc - fallen * R.perFallen - friends * R.liked + (mine.side ? 4 : 0);
  const ok = s.rng.die(20) + mod(p.stats?.wits ?? 10) + skillPower(s, p, "persuasion") + 2 * Math.min(2, s.groupmatesHere(p).length) >= dc;
  practice(s, p, "persuasion", now, out, ok);
  out.to(p.id, "You put both hands up where everyone can see them, and shout for them to stop.");
  out.room(`${p.name} stands up with both hands in the air, shouting for everyone to stop.`, p.id);
  if (!ok) {
    const k: Key = s.rng.next() < 0.5 ? "a" : "b", who = side(s, k, now)[0];
    if (who) out.room(line(who, `shouts back, "${s.rng.pick(on.def[k].wont)!}"`));
    return out;
  }
  for (const e of everyone(s)) { lie(s, e, "truce", now); if (e.attrs) delete e.attrs.target; }
  out.room(mk("good", on.def.truce));
  for (const k of ["a", "b"] as const) shiftStanding(s, p, on.def[k].faction, R.peace, now, false);
  out.merge(grantXp(s, p, R.peaceXp));
  jot(p, { at: now, kind: "news", text: `Talked both sides out of ${on.def.title}`, area: s.area.id });
  out.event({ type: "emote", at: now, actor: p.id, text: `${p.name} stopped ${on.def.title}` });
  return out;
}

/** Battles whose sides aren't at odds, or that nobody could walk into (validate.ts). */
export function battleProblems(areaOf: (id: string) => { outdoor?: boolean; safe?: boolean } | undefined, hasTemplate: (id: string) => boolean): string[] {
  return Object.values(BATTLES).flatMap((d) => [
    ...d.at.flatMap((id) => { const a = areaOf(id); return !a ? [`battle ${d.id}: no room ${id}`] : !a.outdoor || a.safe ? [`battle ${d.id}: ${id} is ${a.safe ? "safe" : "indoors"}`] : []; }),
    ...[d.a, d.b].flatMap((x) => [...(FACTIONS[x.faction] ? [] : [`battle ${d.id}: no faction ${x.faction}`]), ...x.templates.filter((t) => !hasTemplate(t)).map((t) => `battle ${d.id}: no template ${t}`)]),
    ...((FACTIONS[d.a.faction]?.ties[d.b.faction] ?? 0) < 0 || (FACTIONS[d.b.faction]?.ties[d.a.faction] ?? 0) < 0 ? [] : [`battle ${d.id}: ${d.a.faction} and ${d.b.faction} have no quarrel`]),
  ]);
}

/**
 * How enemies fight, alone and together, and how a fight turns.
 *
 * - Coordination ("drill", threat.ts): 0 is a crowd that gets in its own way, 3 a trained squad that covers its wounded.
 * - Moves: a big one is always shown a turn ahead (an *intent*), so there's something to do about it. `aim`: hurt them,
 *   get behind something or close in. `windup`: back off, stun or trip them. `flank`: go for that one, or back off.
 *   `fallback`: don't let them get their breath. `drag`: hit whoever is doing the dragging.
 * - Turns: only so many blows land on one player at once (`crowd`), however many are waiting their turn.
 * - Swing: who's winning (`swingFor`), and what it does to people: a crowd breaks and runs, leaving whoever's down;
 *   a drilled group pulls back together and takes its own with it.
 * - Ways out: enemies who are up and looking stand in some of them (`blockedExits`). There is always one left open.
 *
 * Enemies between battles only: fighters in a walk-in battle (battles.ts) have their own rules. What's said is kept to
 * one plain line for each thing, in SAY.
 */
import { inBattle } from "./battles";
import { barrierOn, mayPass } from "./building";
import { creditFor, defeatXp, weaponOf, type AttackOptions } from "./combat";
import { MINUTE } from "./config";
import { exitOpen } from "./interact";
import { beat, t as mk } from "./markup";
import { exitsFor, moveNpc, profileOf } from "./minds";
import { levelFor, skillBonus } from "./progression";
import { personText } from "./pronouns";
import { attitudeOf, moralsOf, relationship } from "./relationships";
import { mod } from "./rng";
import { canSee } from "./stealth";
import { addHp, AreaState, capitalize, isAlive, isAwake, Out } from "./state";
import { addStatus, hasStatus } from "./statuses";
import { attackRecoveryMs } from "./switching";
import { coverHere, coverOf, enterCover, leaveCover, opponents, rangeBetween, setRange } from "./tactics";
import { averageBlow, drillOf, leads, styleOf, threatOf, threatWord, type Drill, type Threat, type ThreatWord } from "./threat";
import type { Direction, Entity, Exit, GameEvent } from "./types";

export const SQUADS = {
  /** Times the usual wait between an NPC's blows, by threat. */
  pace: [0.9, 0.8, 0.7, 0.6, 0.5],
  /** Nobody shoots faster than this, however good. */
  gunPace: 0.75,
  /** What experience adds, by threat, against a player: to hitting, to how hard, and to not being hit. */
  training: [{ attack: 1, damage: 0, defense: 0 }, { attack: 3, damage: 1, defense: 0 }, { attack: 4, damage: 2, defense: 1 }, { attack: 5, damage: 4, defense: 2 }, { attack: 7, damage: 5, defense: 3 }],
  /** How often somebody uses a move of theirs instead of a plain blow, by threat. */
  tricks: [0, 0.15, 0.3, 0.38, 0.45],
  /** Blows from different people that can land on one player in this many real ms: usually, on somebody new, and from the best. */
  crowd: { ms: 4000, usual: 2, isNew: 1, newBelow: 3, drilled: 2 },
  /** Teamwork bonus on a blow for each ally who hit the same target lately, by drill; and what a crowd loses by crowding. */
  assist: [0, 1, 1, 2],
  jostle: -2,
  /** Real ms an intent stands if they don't get to it. */
  stands: 12_000,
  flank: 3,
  heavyStun: 0.35,
  rallyEvery: 45_000,
  pinEvery: 20_000,
  patchEvery: 12_000,
  patches: 3,
  patch: 0.2,
  fallbackBelow: 0.4,
  /** Breaking: how likely when somebody goes down, and what moves it. */
  nerve: { base: 0.2, leader: 0.35, each: 0.12, losing: 0.25, winning: -0.2, bravery: 0.55 },
  /** How likely a group is to take its fallen with it, by drill; people with no scruples, half as likely below 3. */
  drags: [0.05, 0.2, 0.8, 1],
  /** Share of the usual XP for seeing somebody off. */
  routed: 0.5,
  drops: 0.4,
  /** A fight's tally is forgotten this many game minutes after the last of it. */
  tally: 6,
  /** Getting past somebody in the way: d20 + agility + athletics against this, more for the drilled, less for every go you've had. */
  past: { dc: 9, drill: 2, fighting: 1, second: 2, again: 4, rush: 3 },
};

export type Kind = "aim" | "windup" | "flank" | "fallback" | "drag" | "pin" | "rally" | "grit" | "spring" | "patch" | "withdraw" | "run" | "falter" | "abandon";
export interface Intent { kind: "aim" | "windup" | "flank" | "fallback" | "drag"; target: string; until: number }
interface Leaving { why: Why; dir?: Direction; at: number }
export type Why = "leader" | "friends" | "hurt";

const HUMAN = ["raider", "survivor", "trader", "guard"];
/** People, as opposed to animals. */
export const isPerson = (e: Entity) => e.kind === "npc" && HUMAN.includes(e.npc?.role ?? "");
const up = (e: Entity | undefined, now: number): e is Entity => !!e?.stats && isAlive(e) && isAwake(e, now) && !e.conditions?.bound;
const hpShare = (e: Entity) => (e.stats ? Math.max(0, e.stats.hp) / e.stats.maxHp : 1);
/** The same number for the same words, below `n`. */
const spot = (words: string, n: number) => [...words].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % n;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// ---------- Who's with whom ----------

/** Would these two call themselves a side? */
export function sameSide(a: Pick<Entity, "id" | "template" | "attrs">, b: Entity): boolean {
  if (a.id === b.id || !isPerson(b)) return false;
  const mine = a.attrs?.faction, theirs = b.attrs?.faction;
  return mine && mine !== "independent" ? mine === theirs : !!a.template && a.template === b.template;
}

/** The people fighting beside this one here. */
function matesOf(s: AreaState, npc: Entity, now: number): Entity[] {
  return s.here().filter((e) => up(e, now) && sameSide(npc, e) && !inBattle(e) && !!s.get(e.attrs?.target as string | undefined)?.player);
}

/** Whoever the rest look to. Only among people with somebody to look to. */
export function leaderOf(squad: Entity[]): Entity | undefined {
  if (squad.length < 2) return undefined;
  return [...squad].sort((a, b) => Number(leads(b)) - Number(leads(a)) || threatOf(b) - threatOf(a) || drillOf(b) - drillOf(a) || (a.id < b.id ? -1 : 1)).find((e) => leads(e) || threatOf(e) >= 3);
}

// ---------- What's said ----------

const he = (npc: Entity, line: string) => personText(npc, line);
const SAY: Record<Kind, (n: Entity, who?: string) => [you: string, room: string]> = {
  aim: (n, w) => [he(n, `steadies {their} weapon on you, taking careful aim.`), he(n, `takes careful aim at ${w}.`)],
  windup: (n, w) => [he(n, `draws back for a huge swing at you.`), he(n, `draws back for a huge swing at ${w}.`)],
  flank: (n, w) => [he(n, `slips round to get behind you.`), he(n, `slips round behind ${w}.`)],
  fallback: (n) => [he(n, `falls back behind the others, bleeding.`), he(n, `falls back behind the others.`)],
  drag: (n, w) => [he(n, `gets ${w} under the arms and starts to drag.`), he(n, `gets ${w} under the arms and starts to drag.`)],
  pin: (n, w) => [he(n, `fires past you, again and again, keeping your head down.`), he(n, `keeps ${w} pinned down with shot after shot.`)],
  rally: (n) => [he(n, `shouts the others back into line.`), he(n, `shouts the others back into line.`)],
  grit: (n, w) => [he(n, `flings a handful of grit in your face!`), he(n, `flings a handful of grit in ${w}'s face.`)],
  spring: (n) => [he(n, `springs back out of reach.`), he(n, `springs back out of reach.`)],
  patch: (n, w) => [he(n, w ? `ties off ${w}'s wound.` : `gets a dressing on {their} own wound.`), he(n, w ? `ties off ${w}'s wound.` : `gets a dressing on {their} own wound.`)],
  withdraw: (n) => [he(n, `signals the others to pull back.`), he(n, `signals the others to pull back.`)],
  run: (n) => [he(n, `has had enough, and runs for it.`), he(n, `has had enough, and runs for it.`)],
  falter: (n) => [he(n, `looks for a way out, finds none, and falters.`), he(n, `looks for a way out, finds none, and falters.`)],
  abandon: (n, w) => [he(n, `leaves ${w} lying there.`), he(n, `leaves ${w} lying there.`)],
};
function tell(s: AreaState, out: Out, npc: Entity, kind: Kind, target?: Entity, about = target?.name): void {
  const [you, room] = SAY[kind](npc, about), name = capitalize(npc.name), warn = ["aim", "windup", "flank", "grit", "pin"].includes(kind);
  if (target?.player) out.to(target.id, warn ? mk("warn", `${name} ${you}`) + beat("warn") : `${name} ${you}`);
  out.room(`${name} ${room}`, ...(target?.player ? [target.id] : []));
}

// ---------- Intents ----------

export function intentOf(e: Entity, realNow: number): Intent | undefined {
  const i = e.attrs?.intent as Intent | undefined;
  return i && i.until > realNow ? i : undefined;
}
function intend(s: AreaState, npc: Entity, kind: Intent["kind"], target: string, realNow: number, stands = SQUADS.stands): void {
  (npc.attrs ??= {}).intent = { kind, target, until: realNow + stands } satisfies Intent;
  s.touch(npc);
}
function forget(s: AreaState, npc: Entity): void {
  if (npc.attrs?.intent) { delete npc.attrs.intent; s.touch(npc); }
}

/** They've been hit: it spoils whatever took care. */
export function spoilIntent(s: AreaState, npc: Entity, out: Out): void {
  const i = npc.attrs?.intent as Intent | undefined;
  if (!i || i.kind === "windup") return;
  forget(s, npc);
  if (npc.stats!.hp <= 0) return;
  const lost = { aim: "loses {their} aim.", flank: "gives up on getting round you.", fallback: "can't get clear.", drag: `lets go of ${s.get(i.target)?.name ?? "them"}.` }[i.kind];
  out.room(he(npc, `${capitalize(npc.name)} ${lost.replace("round you", "round the side")}`));
}

/** Real ms this one waits between blows. */
export function paceOf(s: AreaState, npc: Entity): number {
  return Math.round(s.config.combat.npcAttackCooldownMs * (isPerson(npc) && !inBattle(npc) ? Math.max(SQUADS.pace[threatOf(npc) - 1]!, weaponOf(s, npc).w.ranged ? SQUADS.gunPace : 0) : 1));
}

/** Somebody with a gun and some sense opens from a little way off. */
export function squareUp(s: AreaState, npc: Entity, target: Entity, now: number, out: Out): void {
  if (!target.player || !isPerson(npc) || inBattle(npc)) return;
  const w = weaponOf(s, npc).w;
  if (!w.ranged || drillOf(npc) < 2 && threatOf(npc) < 3) return;
  setRange(s, npc, target, "near", now);
  const behind = drillOf(npc) >= 2 ? coverHere(s) : undefined;
  if (behind) { enterCover(s, npc, behind); out.room(`${capitalize(npc.name)} gets behind ${behind.name}.`); }
}

/** Trained people all go for the same one. */
export function calledTarget(s: AreaState, npc: Entity, now: number): Entity | undefined {
  if (!isPerson(npc) || drillOf(npc) < 3 || inBattle(npc)) return undefined;
  const lead = leaderOf([npc, ...matesOf(s, npc, now)]);
  return lead && lead !== npc ? s.get(lead.attrs?.target as string | undefined) : undefined;
}

export interface SquadTurn { out?: Out; blow?: AttackOptions; after?: (out: Out) => void }

/**
 * What an enemy does with a turn against a player: something of its own (`out`), or a blow with something extra.
 * Undefined is an ordinary blow. Never asks the dice anything for people with no moves of their own.
 */
export function squadTurn(s: AreaState, npc: Entity, target: Entity, now: number, realNow: number): SquadTurn | undefined {
  if (!target.player || !isPerson(npc) || inBattle(npc)) return undefined;
  const threat = threatOf(npc), drill = drillOf(npc), style = styleOf(npc), mates = matesOf(s, npc, now), a = (npc.attrs ??= {});
  const out = new Out(), spent = (): SquadTurn => { s.touch(npc); return { out }; };
  const together = mates.filter((m) => m.attrs?.target === target.id);
  const band = rangeBetween(s, npc, target, now), w = weaponOf(s, npc).w, gun = !!w.ranged && (!w.ammo || s.countOf(npc.id, w.ammo) > 0);

  if (a.leaving) return { out: leave(s, npc, now) };

  // What they'd set up last turn.
  const i = intentOf(npc, realNow);
  if (a.intent) forget(s, npc);
  if (i?.kind === "aim" && gun && band !== "close" && i.target === target.id) return { blow: { aim: 1 }, after: () => struck(s, npc, realNow) };
  if (i?.kind === "windup" && i.target === target.id) {
    if (band !== "close") {
      out.to(target.id, mk("good", `${capitalize(npc.name)} swings at where you were, and staggers after it.`)).room(`${capitalize(npc.name)} swings at nothing, and staggers after it.`, target.id);
      addStatus(s, npc, "off_balance", now, undefined, { quiet: true });
      return spent();
    }
    return { blow: { heavy: true, bonus: 1 }, after: () => struck(s, npc, realNow) };
  }
  if (i?.kind === "flank" && i.target === target.id && band === "close") return { blow: { bonus: SQUADS.flank }, after: () => struck(s, npc, realNow) };
  if (i?.kind === "fallback") { heal(s, npc); tell(s, out, npc, "patch"); return spent(); }

  const since = (key: string) => realNow - ((a[key] as number | undefined) ?? -Infinity);
  // Looking after their own.
  if (style === "medic" && since("patchedAt") >= SQUADS.patchEvery && ((a.patches as number | undefined) ?? 0) < SQUADS.patches) {
    const worst = [npc, ...mates].filter((m) => hpShare(m) < 0.6).sort((x, y) => hpShare(x) - hpShare(y))[0];
    if (worst) {
      a.patchedAt = realNow; a.patches = ((a.patches as number | undefined) ?? 0) + 1;
      heal(s, worst); tell(s, out, npc, "patch", undefined, worst === npc ? undefined : worst.name);
      return spent();
    }
  }
  if (drill >= 2 && hpShare(npc) < SQUADS.fallbackBelow && together.length && !a.fellBack) {
    a.fellBack = true;
    setRange(s, npc, target, "near", now);
    const behind = coverHere(s); if (behind) enterCover(s, npc, behind);
    intend(s, npc, "fallback", npc.id, realNow); tell(s, out, npc, "fallback", target);
    return spent();
  }
  if (drill >= 2 && mates.length && since("ralliedAt") >= SQUADS.rallyEvery && leaderOf([npc, ...mates]) === npc && leads(npc)) {
    a.ralliedAt = realNow;
    for (const m of [npc, ...mates]) { addStatus(s, m, "rallied", now, undefined, { quiet: true }); if (m.npc?.mind) m.npc.mind.fear = Math.max(0, m.npc.mind.fear - 25); }
    tell(s, out, npc, "rally", target);
    return spent();
  }

  // Tricks of their own.
  const moves: Kind[] = [];
  const others = (kind: Intent["kind"]) => mates.some((m) => intentOf(m, realNow)?.kind === kind);
  if (gun && band !== "close" && (style === "shooter" || drill >= 2) && threat >= 3) moves.push("aim");
  if (gun && w.ammo && band !== "close" && drill >= 2 && together.length && since("pinnedAt") >= SQUADS.pinEvery && !hasStatus(target, "pinned", now) && !coverOf(s, target) && s.countOf(npc.id, w.ammo) > 2) moves.push("pin");
  if (!w.ranged && band === "close" && together.length && (drill >= 2 || style === "trickster") && !others("flank")) moves.push("flank");
  if (!w.ranged && band === "close" && style === "brute") moves.push("windup");
  if (band === "close" && style === "trickster" && !hasStatus(target, "gritty", now)) moves.push("grit");
  if (!w.ranged && band === "close" && (style === "skirmisher" || style === "trickster")) moves.push("spring");
  if (moves.length && s.rng.next() < SQUADS.tricks[threat - 1]!) {
    const kind = moves.length > 1 ? s.rng.pick(moves)! : moves[0]!;
    if (kind === "aim" || kind === "windup" || kind === "flank") { intend(s, npc, kind, target.id, realNow); tell(s, out, npc, kind, target); return spent(); }
    if (kind === "pin") {
      a.pinnedAt = realNow; s.consume(npc.id, w.ammo!, 2);
      addStatus(s, target, "pinned", now, undefined, { quiet: true }); tell(s, out, npc, "pin", target);
      return spent();
    }
    if (kind === "grit") { addStatus(s, target, "gritty", now, undefined, { quiet: true }); tell(s, out, npc, "grit", target); return spent(); }
    if (kind === "spring" && turnFree(s, npc, target, drill, realNow)) return { after: (o) => {
      struck(s, npc, realNow);
      if (!up(npc, now) || !up(target, now)) return;
      setRange(s, npc, target, "near", now); tell(s, o, npc, "spring", target);
    } };
  }

  // There's only so much room round one person.
  if (!turnFree(s, npc, target, drill, realNow)) return spent();
  const elbows = !w.ranged && band === "close" && drill === 0 && together.filter((m) => drillOf(m) === 0 && !weaponOf(s, m).w.ranged && rangeBetween(s, m, target, now) === "close").length >= 2;
  return { blow: elbows ? { bonus: SQUADS.jostle } : {}, after: () => struck(s, npc, realNow) };
}

function struck(s: AreaState, npc: Entity, realNow: number): void { (npc.attrs ??= {}).struckAt = realNow; s.touch(npc); }

/** Is there room for one more blow at this player just now? */
function turnFree(s: AreaState, npc: Entity, target: Entity, drill: Drill, realNow: number): boolean {
  const c = SQUADS.crowd, isNew = levelFor(s, target.player!.xp) < c.newBelow;
  const busy = s.here().filter((e) => e !== npc && e.npc && e.attrs?.target === target.id && realNow - ((e.attrs.struckAt as number | undefined) ?? -Infinity) < c.ms).length;
  return busy < (isNew ? c.isNew : drill >= 3 ? c.drilled : c.usual);
}

function heal(s: AreaState, e: Entity): void {
  addHp(e, Math.ceil(e.stats!.maxHp * SQUADS.patch));
  if (e.conditions?.bleeding) delete e.conditions.bleeding;
  s.touch(e);
}

// ---------- Who's winning ----------

/** Rough damage a second, and what they can still take. */
function weight(s: AreaState, e: Entity): { hp: number; dps: number } {
  const w = weaponOf(s, e), blow = averageBlow(w.w) + (w.w.ranged ? 0 : mod(e.stats!.str));
  return { hp: Math.max(1, e.stats!.hp), dps: Math.max(1, blow) * 0.6 / ((e.player ? attackRecoveryMs(s, e) : Math.max(5000, paceOf(s, e))) / 1000) };
}
/** Over 1: the first lot are winning. */
function odds(s: AreaState, us: Entity[], them: Entity[]): number {
  const sum = (xs: Entity[]) => xs.map((e) => weight(s, e)).reduce((n, x) => ({ hp: n.hp + x.hp, dps: n.dps + x.dps }), { hp: 0, dps: 0 });
  const a = sum(us), b = sum(them);
  return b.hp * b.dps ? (a.hp * a.dps) / (b.hp * b.dps) : Infinity;
}

interface Tally { at: number; won: number; lost: number }
const tallyOf = (p: Entity, now: number): Tally | undefined => {
  const x = p.attrs?.fight as Tally | undefined;
  return x && now >= x.at && now - x.at <= SQUADS.tally * MINUTE ? x : undefined;
};

/** Everybody in this fight on a player's side and against them. */
function sides(s: AreaState, me: Entity, now: number): { us: Entity[]; them: Entity[] } {
  const them = opponents(s, me, now).filter((e) => e.npc);
  const ids = new Set(them.map((e) => e.id));
  const us = s.here().filter((e) => e === me || !ids.has(e.id) && up(e, now) && (e.player ? e.player.online && (ids.has(e.player.combatTarget?.id ?? "") || them.some((f) => f.attrs?.target === e.id)) : ids.has(String(e.attrs?.target))));
  return { us, them };
}

export interface Swing { /** -2 (losing badly) to 2 (as good as won). */ tide: -2 | -1 | 0 | 1 | 2; /** Time to think about leaving. */ dire?: true }
/** How the fight here is going, for one player. Undefined when they aren't in one. */
export function swingFor(s: AreaState, me: Entity, now: number): Swing | undefined {
  if (!me.stats || !up(me, now)) return undefined;
  const { us, them } = sides(s, me, now);
  if (!them.length) return undefined;
  const t = tallyOf(me, now), r = odds(s, us, them) * 1.2 ** ((t?.won ?? 0) - (t?.lost ?? 0));
  const tide = r >= 4 ? 2 : r >= 1.5 ? 1 : r >= 0.75 ? 0 : r >= 0.35 ? -1 : -2, hp = hpShare(me);
  const dire = tide === -2 && hp < 0.8 || tide === -1 && hp < 0.5 || tide === 0 && hp < 0.25;
  return { tide, ...(dire ? { dire: true as const } : {}) };
}

// ---------- Losing heart ----------

/** After what just happened: keep the tally, and see who loses heart. `moving` is what's happening already. */
export function battleSwings(s: AreaState, events: GameEvent[], now: number, realNow: number, moving: Out): Out {
  const out = new Out();
  for (const ev of events) {
    if (ev.type !== "death" && ev.type !== "knockout" || !ev.target || ev.type === "death" && ev.data?.cause !== "killed") continue;
    const who = s.get(ev.target), by = s.get(ev.actor), again = !!ev.data?.beaten;
    if (inBattle(who ?? {} as Entity) || again) continue;
    const fallen = who ?? { id: ev.target, template: ev.data?.template as string | undefined, attrs: { faction: ev.data?.faction } } as unknown as Entity;
    for (const p of s.onlinePlayers()) {
      if (p.loc.area !== s.area.id || p.id === ev.target) continue;
      const mine = who?.player ? !!p.player!.group && p.player!.group === who.player.group : false;
      const theirs = !who?.player && (by === p || by?.player && p.player!.group && by.player.group === p.player!.group || (who?.attrs?.hitBy as Record<string, number> | undefined)?.[p.id] !== undefined);
      if (!mine && !theirs) continue;
      const t = tallyOf(p, now) ?? { at: now, won: 0, lost: 0 };
      (p.attrs ??= {}).fight = { at: now, won: t.won + Number(!!theirs), lost: t.lost + Number(mine) } satisfies Tally;
      s.touch(p);
    }
    if (who?.player || !by) continue;
    const gone = new Set([...moving.transfers, ...out.transfers].map((t) => t.entity));
    const left = s.here().filter((e) => up(e, now) && sameSide(fallen, e) && !inBattle(e) && !gone.has(e.id) && !e.attrs?.leaving && !!s.get(e.attrs?.target as string | undefined)?.player);
    if (left.length) out.merge(shaken(s, fallen, left, now, realNow));
  }
  return out;
}

/** One of theirs has gone down. */
function shaken(s: AreaState, fallen: Entity, left: Entity[], now: number, realNow: number): Out {
  const out = new Out(), N = SQUADS.nerve, foes = s.onlinePlayers().filter((p) => p.loc.area === s.area.id && up(p, now) && left.some((e) => e.attrs?.target === p.id));
  const lead = leads(fallen), why: Why = lead ? "leader" : "friends", r = foes.length ? odds(s, left, foes) : 1;
  const down = Math.max(1, ...foes.map((p) => tallyOf(p, now)?.won ?? 1));
  const breaks = (e: Entity) => {
    const b = profileOf(e).personality.bravery;
    return b < 1 && s.rng.next() < clamp(N.base + (lead ? N.leader : 0) + N.each * (down - 1) + (r < 0.7 ? N.losing : r > 1.8 ? N.winning : 0) - (b - 0.5) * N.bravery + (1 - hpShare(e)) * 0.2, 0, 0.9);
  };
  const team = left.filter((e) => drillOf(e) >= 2), rest = left.filter((e) => drillOf(e) < 2);
  const head = leaderOf(team) ?? team[0];
  if (head && breaks(head)) out.merge(pullBack(s, team, head, why, now, realNow));
  // Everybody else decides for themselves. One runner is often enough to start the rest.
  for (const e of rest) if (breaks(e)) out.merge(run(s, e, why, now));
  return out;
}

const waysOut = (s: AreaState, npc: Entity): Exit[] => exitsFor(s, npc).filter((x) => { const bar = barrierOn(s, x); return !bar || mayPass(s, npc, bar.b); });

/** A drilled group goes together, next turn, with anybody who can't walk. */
function pullBack(s: AreaState, team: Entity[], head: Entity, why: Why, now: number, realNow: number): Out {
  const out = new Out(), exit = s.rng.pick(waysOut(s, head));
  if (!exit) {
    for (const e of team) addStatus(s, e, "shaken", now, undefined, { quiet: true });
    tell(s, out, head, "falter"); return out;
  }
  if (team.length > 1) tell(s, out, head, "withdraw");
  else out.room(he(head, `${capitalize(head.name)} starts backing toward the way out, still facing you.`));
  const hands = [...team].sort((a, b) => hpShare(b) - hpShare(a));
  for (const e of team) { (e.attrs ??= {}).leaving = { why, dir: exit.dir, at: now } satisfies Leaving; forget(s, e); s.touch(e); }
  for (const mate of fallenHere(s, head, now)) {
    const e = hands.find((h) => !h.attrs!.intent);
    if (!e || s.rng.next() >= dragsChance(e)) continue;
    intend(s, e, "drag", mate.id, realNow, 60_000);
    tell(s, out, e, "drag", undefined, mate.name);
  }
  return out;
}

const fallenHere = (s: AreaState, npc: Entity, now: number) => s.here().filter((e) => sameSide(npc, e) && isAlive(e) && !isAwake(e, now) && !e.conditions?.bound && !inBattle(e));
const dragsChance = (e: Entity) => SQUADS.drags[drillOf(e)]! * (moralsOf(e) === "ruthless" && drillOf(e) < 3 ? 0.5 : 1);

/** Off, with whoever they've got hold of. */
function leave(s: AreaState, npc: Entity, now: number): Out {
  const plan = npc.attrs!.leaving as Leaving, i = npc.attrs!.intent as Intent | undefined;
  const mate = i?.kind === "drag" ? s.get(i.target) : undefined;
  delete npc.attrs!.leaving; forget(s, npc);
  const ways = waysOut(s, npc), exit = ways.find((x) => x.dir === plan.dir) ?? s.rng.pick(ways);
  if (!exit) return new Out();
  return go(s, npc, exit, plan.why, now, "pulls back", mate && !isAwake(mate, now) && mate.loc.area === s.area.id ? mate : undefined);
}

/** Everybody for themselves. */
export function run(s: AreaState, npc: Entity, why: Why, now: number): Out {
  const out = new Out(), exit = s.rng.pick(waysOut(s, npc));
  if (!exit) { addStatus(s, npc, "shaken", now, undefined, { quiet: true }); tell(s, out, npc, "falter"); return out; }
  tell(s, out, npc, "run");
  const down = fallenHere(s, npc, now)[0], takes = !!down && s.rng.next() < dragsChance(npc);
  if (down && !takes) tell(s, out, npc, "abandon", undefined, down.name);
  // Running, you drop things.
  const loose = s.contents(npc.id).filter((x) => x.item && !Object.values(npc.equipment ?? {}).includes(x.id) && !Object.values(npc.equipment?.gear ?? {}).includes(x.id));
  if (loose.length && s.rng.next() < SQUADS.drops) {
    const x = s.rng.pick(loose)!;
    x.loc = { area: s.area.id }; s.touch(x);
    out.room(`${capitalize(npc.name)} drops ${x.name}.`);
  }
  return out.merge(go(s, npc, exit, why, now, "runs", takes ? down : undefined));
}

function go(s: AreaState, npc: Entity, exit: Exit, why: Why, now: number, verb: string, mate?: Entity): Out {
  const out = new Out(), foe = s.get(npc.attrs?.target as string | undefined), was = npc.attrs?.target;
  leaveCover(s, npc);
  delete npc.attrs!.target;
  const moved = moveNpc(s, npc, exit, now, verb);
  if (!moved.transfers.some((t) => t.entity === npc.id)) { if (was) npc.attrs!.target = was; return out; }
  const credit = creditFor(s, npc, now, foe?.player ? foe : undefined);
  out.merge(moved);
  defeatXp(s, npc, credit, SQUADS.routed, out, "seeing them off");
  out.event({ type: "rout", at: now, actor: npc.id, target: foe?.id, text: `${npc.name} broke off the fight`, data: { why, together: verb === "pulls back", dragging: mate?.id } });
  if (mate) {
    const sp = mate.npc?.spawnedBy;
    if (sp?.startsWith(`${s.area.id}:`)) s.away[mate.id] = { key: sp, at: now };
    s.touch(mate);
    out.room(`${capitalize(npc.name)} drags ${mate.name} away ${exit.dir}.`);
    out.event({ type: "leave", at: now, actor: mate.id, text: `${mate.name} was dragged ${exit.dir}`, data: { to: exit.to } });
    out.transfers.push({ entity: mate.id, to: exit.to, dir: exit.dir, how: "dragged", by: npc.name });
  }
  return out;
}

// ---------- Ways out ----------

export interface Blocked { by: string; odds: number }
/** Who'd stop this player leaving, and which of them is standing where. */
function holding(s: AreaState, me: Entity, now: number, exits: Exit[], back: Exit | undefined): Map<Exit, { who: Entity[]; dc: number }> {
  const held = new Map<Exit, { who: Entity[]; dc: number }>();
  if (s.area.safe || exits.length < 2) return held;
  const foes = s.here().filter((e) => isPerson(e) && up(e, now) && !inBattle(e) && !e.attrs?.leaving && !hasStatus(e, "knocked_down", now) && (e.conditions?.stunnedUntil ?? 0) <= now
    && (e.attrs?.target === me.id || e.npc!.temper === "aggressive" && attitudeOf(e, me, now) === "hostile" && (relationship(e, me)?.truceUntil ?? 0) <= now)
    && canSee(s, e, me, now)).sort((a, b) => drillOf(b) - drillOf(a) || (a.id < b.id ? -1 : 1));
  if (!foes.length) return held;
  const drill = drillOf(foes[0]!), spare = foes.length - (levelFor(s, me.player!.xp) < SQUADS.crowd.newBelow + 1 ? 1 : 0);
  // A crowd blocks a way by standing in it. People who've done this before cover them on purpose.
  const count = Math.min(exits.length - 1, drill >= 3 ? spare : drill === 2 ? spare - 1 : Math.floor(spare / (drill ? 2 : 3)));
  if (count <= 0) return held;
  // The way they came in is behind them, and stays open. Which of the others: the same ones for as long as it's the same people.
  const open = back && exits.includes(back) ? back : exits[spot(`${s.area.id}:open`, exits.length)]!;
  const ways = exits.filter((x) => x !== open).sort((a, b) => spot(`${s.area.id}:${a.dir}`, 997) - spot(`${s.area.id}:${b.dir}`, 997));
  const guards = [...foes].reverse().slice(0, Math.max(count, foes.length)), P = SQUADS.past;
  for (let i = 0; i < count; i++) held.set(ways[i]!, { who: [guards[i % guards.length]!], dc: 0 });
  for (const [, h] of held) {
    const g = h.who[0]!;
    h.dc = P.dc + P.drill * drillOf(g) + mod(g.stats!.agi) + (g.attrs?.target === me.id ? P.fighting : 0) + (foes.length > count + 1 ? P.second : 0);
  }
  return held;
}

const tries = (s: AreaState, me: Entity, now: number): number => {
  const x = me.attrs?.shoved as { area: string; at: number; n: number } | undefined;
  return x && x.area === s.area.id && now - x.at < SQUADS.tally * MINUTE ? x.n : 0;
};
const edge = (s: AreaState, me: Entity, now: number, rush = false) => mod(me.stats!.agi) + skillBonus(s, me, "athletics") + tries(s, me, now) * SQUADS.past.again + (rush ? SQUADS.past.rush : 0);

/** Which ways out have somebody standing in them, and the chance of getting past. Pass the ways this player knows and the one they came in by. */
export function blockedWays(s: AreaState, me: Entity, now: number, exits: Exit[], back?: Exit): Partial<Record<Direction, Blocked>> {
  const res: Partial<Record<Direction, Blocked>> = {};
  if (!me.player) return res;
  for (const [x, h] of holding(s, me, now, exits, back)) if (exitOpen(s, x, me)) res[x.dir] = { by: h.who[0]!.name, odds: clamp((21 - (h.dc - edge(s, me, now))) / 20, 0.1, 0.95) };
  return res;
}

/** Try to get past whoever's in the way. `failed`: they didn't. Undefined when nobody is. */
export function pushPast(s: AreaState, me: Entity, exit: Exit, now: number, exits: Exit[], back: Exit | undefined, rush: boolean): { failed: boolean; by: Entity } | undefined {
  const h = holding(s, me, now, exits, back).get(exit);
  if (!h) return undefined;
  const by = h.who[0]!, roll = s.rng.die(20), failed = roll !== 20 && (roll === 1 || roll + edge(s, me, now, rush) < h.dc);
  if (failed) {
    (me.attrs ??= {}).shoved = { area: s.area.id, at: now, n: tries(s, me, now) + 1 };
    if (!by.attrs?.target) (by.attrs ??= {}).target = me.id;
    s.touch(by);
  } else if (me.attrs?.shoved) delete me.attrs.shoved;
  s.touch(me);
  return { failed, by };
}

// ---------- For the screen ----------

export interface FoeView { threat: Threat; word: ThreatWord; squad?: number; leader?: true; drill: Drill; intent?: Intent; leaving?: true }
/** What a player can tell about somebody they're up against. */
export function foeView(s: AreaState, me: Entity, foe: Entity, now: number, realNow: number): FoeView {
  const threat = threatOf(foe), mates = isPerson(foe) ? matesOf(s, foe, now) : [], squad = [foe, ...mates], i = intentOf(foe, realNow);
  return {
    threat, word: threatWord(threat, me.player ? levelFor(s, me.player.xp) : 1), drill: drillOf(foe),
    ...(mates.length ? { squad: squad.length } : {}), ...(leaderOf(squad) === foe ? { leader: true as const } : {}),
    ...(i ? { intent: i } : {}), ...(foe.attrs?.leaving ? { leaving: true as const } : {}),
  };
}

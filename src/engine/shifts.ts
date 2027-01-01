/**
 * Paid work: a shift behind a bar, in the fields, on the docks.
 *
 * A shift is a handful of small jobs. Each is a situation and a few ways to deal with it; how it goes
 * depends on picking a sensible one and on the skill it takes, and that sets the pay. Each takes a moment
 * of real time, shown on the bar over the command line (trips.ts). Whoever's working beside you makes it
 * go better and pays you both a little more. What work there is, and where, is in shift-catalog.ts.
 *
 * `work` starts a shift or shows where you'd got to; picking a number stands for `shift <way>`.
 */
import { spendEnergy, type Ctx } from "./commands";
import { HOUR } from "./config";
import { CURRENCIES, fmt, payoutCurrency, receive, worthHere } from "./currencies";
import { factionOf, shiftStanding } from "./factions";
import { POWER, lend } from "./power";
import { toolsFor } from "./interact";
import { t as mk } from "./markup";
import { showMenu } from "./menus";
import { strenuousNeedProblem } from "./need-pressure";
import { shortName } from "./naming";
import { grantXp, levelFor, practice, skillPower, SKILLS } from "./progression";
import { attitudeOf, refusingGifts, regard } from "./relationships";
import { mod } from "./rng";
import { fits, moment } from "./scenes";
import { SHIFT_KINDS } from "./shift-catalog";
import { cardText, order } from "./shift-drinks";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { statusMod } from "./statuses";
import { canSee } from "./stealth";
import { startTrip } from "./trips";
import type { AreaDef, Entity, Skill } from "./types";

/** One way of dealing with something. */
export interface Way {
  id: string;
  label: string;
  skill: Skill;
  /** How well it suits: 1 the sensible thing, 0 it'll do, -1 asking for trouble. */
  fit: 1 | 0 | -1;
  /** Having something that can do this (interact.ts) helps. */
  tool?: string;
  good: string;
  bad: string;
  /** Can't come out well, however it's done: the wrong drink. */
  wrong?: boolean;
}
export interface ShiftTask {
  id: string;
  /** Only at such times, in the words of scenes.ts: "night", "wet", "!snow". */
  when?: string;
  say: string;
  ways: Way[];
}
export interface ShiftKind {
  id: string;
  /** "tend bar", for menus and "a shift of ...". */
  name: string;
  /** What people type for it. */
  words: string[];
  /** Rooms it's done in: by id, or by what the room is like. */
  areas: string[];
  at?: (a: AreaDef) => boolean;
  /** Whose shift it is, if one of them is about (templates), and otherwise. */
  bosses: string[];
  boss: string;
  /** Seen by whoever looks round the room. */
  notice?: string;
  start: string;
  /** What everyone else here sees. */
  room: string;
  /** Said now and then when something goes very well. */
  great: string[];
  end: string;
  /** Times the usual wage. */
  pay: number;
  /** Customers leave money too: more of it at these times. */
  tips?: { busy: string };
  /** One of these to take home after a good shift. */
  goods?: string[];
  /** Orders come in between the tasks (shift-drinks.ts). */
  orders?: boolean;
  tasks: ShiftTask[];
}

interface Shift {
  kind: string; area: string; at: number;
  /** What a unit of value is in the money they pay in: settled at the start, so it holds wherever you've wandered off to. */
  cur: string; rate: number;
  boss?: string; done: number; points: number; tips: number; mates: number; greats?: number;
  seen: string[]; peeked?: boolean; step: ShiftTask;
}
interface Past { n: number; at: number; seen: string[] }

/** Names dropped into the middle of things: a capital wherever one starts a sentence. */
const sentences = (text: string) => text.replace(/(^|[.!?]"? +)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());

export const shiftOf = (p: Entity | undefined): Shift | undefined => p?.attrs?.shift as Shift | undefined;
const pastOf = (p: Entity, area: string): Past | undefined => (p.attrs?.worked as Record<string, Past> | undefined)?.[area];

/** The kinds of work going in a place, the particular before the general. */
export function workAt(a: AreaDef): ShiftKind[] {
  return SHIFT_KINDS.filter((k) => k.areas.includes(a.id) || k.at?.(a));
}
export const workNotices = (a: AreaDef): string[] => workAt(a).flatMap((k) => (k.notice ? [k.notice] : []));

function bossHere(s: AreaState, me: Entity, k: ShiftKind, now: number): Entity | undefined {
  return s.here().find((e) => e.kind === "npc" && k.bosses.includes(e.template ?? "") && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && canSee(s, me, e, now));
}
/** Others on the same shift, here and now. */
function mates(s: AreaState, me: Entity, kind: string): Entity[] {
  return s.onlinePlayers().filter((p) => p.id !== me.id && isAwake(p, s.now) && shiftOf(p)?.kind === kind && shiftOf(p)?.area === s.area.id);
}

/** The next thing that wants doing: something suited to the hour, and not what they did lately if it can be helped. */
function nextTask(s: AreaState, me: Entity, k: ShiftKind, seen: string[], done: number, now: number): ShiftTask {
  if (k.orders && done !== s.config.work.tasks - 2) {
    const people = s.here().filter((e) => e.kind === "npc" && ["survivor", "trader"].includes(e.npc?.role ?? "") && isAlive(e) && isAwake(e, now)
      && !e.conditions?.bound && canSee(s, me, e, now) && attitudeOf(e, me, now) !== "hostile").map((e) => capitalize(e.name));
    return order(s.area.id, s.rng, seen, people);
  }
  const m = moment(s, now), lately = pastOf(me, s.area.id)?.seen ?? [];
  const now_ = k.tasks.filter((x) => !x.when || fits(m, x.when)), fresh = now_.filter((x) => !seen.includes(x.id));
  const unseen = fresh.filter((x) => !lately.includes(x.id));
  return named(k, s.rng.pick(unseen.length ? unseen : fresh.length ? fresh : now_)!);
}

/** The boss, wherever a task mentions them. */
const called = (k: ShiftKind, text: string) => text.includes("{boss}") ? sentences(text.replaceAll("{boss}", k.boss)) : text;
const named = (k: ShiftKind, x: ShiftTask): ShiftTask =>
  ({ ...x, say: called(k, x.say), ways: x.ways.map((w) => ({ ...w, label: w.label.replaceAll("{boss}", k.boss), good: called(k, w.good), bad: called(k, w.bad) })) });

function ask(me: Entity, sh: Shift, before = ""): string {
  return (before ? `${before}\n` : "") + showMenu(me, { title: sh.step.say, options: sh.step.ways.map((w) => ({ label: capitalize(w.label), cmd: `shift =${w.id}` })) });
}

/** 'work', 'work farm', 'tend bar', 'work done'. */
export function work(s: AreaState, me: Entity, args: string, ctx: Ctx, stopped: string | undefined): Out {
  const { now } = ctx, q = args.trim().toLowerCase().replace(/^(?:at|in|on|as|the|a|some|with)\s+/, ""), out = new Out();
  const say = (text: string) => out.to(me.id, text);
  const going = shiftOf(me);
  if (/^(?:done|stop|quit|finish|off|over|end)$/.test(q)) return going ? settle(s, me, now) : say("You aren't on a shift.");
  // One nobody came back to finished some time ago.
  if (going && (going.area !== s.area.id || now - going.at > s.config.work.lapseHours * HOUR)) out.merge(settle(s, me, now));
  const kinds = workAt(s.area), sh = shiftOf(me);
  if (stopped) return say(stopped);
  if (sh) {
    if (sh.kind === "bar" && /^(?:card|menu|list|recipes|drinks)$/.test(q)) {
      sh.peeked = true;
      s.touch(me);
      return say(`${cardText(sh.area)}\n${ask(me, sh)}`);
    }
    return q ? pick(s, me, q, ctx, stopped) : say(ask(me, sh));
  }
  const strain = strenuousNeedProblem(s, me); if (strain) return say(strain);
  if (!kinds.length) return say("There's no work going here. Try a camp, or anywhere with more to do than hands to do it.");
  const wanted = q ? kinds.filter((k) => k.words.some((w) => ` ${q} `.includes(` ${w} `))) : kinds;
  if (q && !wanted.length) return say(`There's no work like that going here. They could use somebody to ${kinds.map((k) => k.name).join(", or to ")}.`);
  if (wanted.length > 1) return say(showMenu(me, { title: "There's more than one sort of work going:", options: wanted.map((k) => ({ label: capitalize(k.name), cmd: `work ${k.words[0]}` })) }));
  return out.merge(start(s, me, wanted[0]!, now));
}

function start(s: AreaState, me: Entity, k: ShiftKind, now: number): Out {
  const cfg = s.config.work, out = new Out(), say = (text: string) => out.to(me.id, text);
  const here = pastOf(me, s.area.id), last = me.attrs?.workedAt as number | undefined;
  const wait = Math.max(here ? here.at + cfg.cooldownHours * HOUR - now : 0, last === undefined ? 0 : last + cfg.restHours * HOUR - now);
  if (wait > 0) return say(`You've done a shift recently. Give it ${wait < HOUR ? "a little while" : wait < 1.5 * HOUR ? "another hour" : `another ${Math.round(wait / HOUR)} hours`}${here && now - here.at < cfg.cooldownHours * HOUR ? ", or try somewhere else" : ""}.`);
  if ((me.needs?.energy ?? 100) < cfg.energy + s.config.energy.minToMove) return say("You're too tired to work. Rest first.");
  const boss = bossHere(s, me, k, now), name = boss ? shortName(s, me, boss, now) : k.boss;
  if (boss && (attitudeOf(boss, me, now) === "hostile" || refusingGifts(boss, me, now))) return say(`${capitalize(name)} looks you over. "Not you."`);
  const cur = payoutCurrency(s), seen: string[] = [];
  const sh: Shift = { kind: k.id, area: s.area.id, at: now, cur, rate: worthHere(s, cur, now) || CURRENCIES[cur]!.rate, ...(boss ? { boss: boss.id } : {}),
    done: 0, points: 0, tips: 0, mates: 0, seen, step: nextTask(s, me, k, seen, 0, now) };
  seen.push(sh.step.id);
  (me.attrs ??= {}).shift = sh;
  const with_ = mates(s, me, k.id);
  const known = here && here.n >= 3 ? `${capitalize(name)} is glad to see you. ` : "";
  const lines = [sentences(known + k.start.replaceAll("{boss}", known ? "they" : name))];
  if (with_.length) lines.push(`${with_.map((p) => p.name).join(" and ")} ${with_.length > 1 ? "are already at it, and make" : "is already at it, and makes"} room for you.`);
  if (k.orders) lines.push(cardText(s.area.id));
  say(ask(me, sh, lines.join("\n")));
  s.touch(me);
  return out.room(`${me.name} ${k.room}.`, me.id).event({ type: "use", at: now, actor: me.id, text: `${me.name} started a shift (${k.name})` });
}

/** 'shift =id', or the words of one of the ways. It takes a moment; `finishTask` is what comes of it. */
export function pick(s: AreaState, me: Entity, args: string, ctx: Ctx, stopped: string | undefined): Out {
  const sh = shiftOf(me), out = new Out();
  if (stopped) return out.to(me.id, stopped);
  if (!sh || sh.area !== s.area.id) return work(s, me, "", ctx, stopped);
  const q = args.trim().toLowerCase(), words = q.split(/\s+/).filter((w) => w.length > 2 && !["the", "and", "with"].includes(w));
  const matching = sh.step.ways.filter((w) => q === `=${w.id}` || words.length > 0 && words.every((x) => w.label.toLowerCase().includes(x)));
  if (matching.length !== 1) return out.to(me.id, ask(me, sh, matching.length ? "Which?" : "That's not one of the things that would help."));
  const way = matching[0]!;
  if (ctx.trips !== "start") return finishTask(s, me, way.id, ctx.now);
  startTrip(s, me, { kind: "shift", way: way.id, task: sh.seen.length }, s.config.work.taskMs, ctx.realNow);
  // The numbers still mean the same thing until it's done: picking twice changes nothing, and picking another changes your mind.
  ask(me, sh);
  return out;
}

/** What came of it, and what's next. */
export function finishTask(s: AreaState, me: Entity, id: string, now: number, task?: number): Out {
  const sh = shiftOf(me), k = SHIFT_KINDS.find((x) => x.id === sh?.kind), way = sh?.step.ways.find((w) => w.id === id), out = new Out();
  if (!sh || !k || !way || sh.area !== s.area.id || (task !== undefined && task !== sh.seen.length)) return out;
  const cfg = s.config.work, with_ = mates(s, me, k.id).length;
  sh.mates = Math.max(sh.mates, with_);
  const stat = SKILLS[way.skill].stat, bonus = mod(me.stats?.[stat] ?? 10) + statusMod(me, stat, now) + skillPower(s, me, way.skill)
    + Math.min(cfg.mateMost, with_) * cfg.mateRoll + (way.tool && toolsFor(s, me, way.tool).length ? cfg.toolRoll : 0);
  const over = s.rng.die(20) + bonus - (cfg.dc - way.fit * cfg.fitDc);
  const points = way.wrong || over < 0 ? 0 : over >= cfg.greatBy && way.fit > 0 ? 2 : 1;
  const lines = [points ? way.good : way.bad];
  if (points === 2 && k.great.length > (sh.greats ?? 0)) {
    lines.push(called(k, k.great[(Math.floor(sh.at / HOUR) + (sh.greats ?? 0)) % k.great.length]!));
    sh.greats = (sh.greats ?? 0) + 1;
  }
  if (k.tips && points) sh.tips += cfg.tip * points * (fits(moment(s, now), k.tips.busy) ? cfg.busyTips : 1) * (sh.peeked ? 0.5 : 1);
  sh.points += points;
  sh.done++;
  delete sh.peeked;
  practice(s, me, way.skill, now, out, points > 0);
  spendEnergy(s, me, cfg.energy / cfg.tasks, out);
  s.touch(me);
  if (sh.done >= cfg.tasks) return out.to(me.id, lines.join(" ")).merge(settle(s, me, now));
  sh.step = nextTask(s, me, k, sh.seen, sh.done, now);
  sh.seen.push(sh.step.id);
  return out.to(me.id, ask(me, sh, `${lines.join(" ")}\n`));
}

/** Paid for what's been done, whether that's all of it or not, and wherever they've got to. */
export function settle(s: AreaState, me: Entity, now: number): Out {
  const sh = shiftOf(me), k = SHIFT_KINDS.find((x) => x.id === sh?.kind), out = new Out();
  if (!sh) return out;
  delete me.attrs!.shift;
  s.touch(me);
  if (!k) return out;
  const cfg = s.config.work, here = sh.area === s.area.id, whole = sh.done >= cfg.tasks;
  if (!sh.done) return out.to(me.id, here ? "You hand it back before you've started. No harm done." : "You left before you'd done anything, and nobody noticed.");
  const book = (me.attrs!.worked ??= {}) as Record<string, Past>, was = book[sh.area];
  const quality = sh.points / sh.done, wage = (cfg.wage + cfg.wagePerLevel * Math.min(cfg.levelMost, levelFor(s, me.player?.xp ?? 0) - 1)) * k.pay * (sh.done / cfg.tasks)
    * (cfg.poorest + (1 - cfg.poorest) * quality) * (1 + cfg.regular * Math.min(cfg.regularMost, was?.n ?? 0)) * (1 + cfg.mateWage * Math.min(cfg.mateMost, sh.mates));
  const money = (value: number) => Math.floor(value / sh.rate + 0.05);
  const total = Math.max(1, money(wage + sh.tips)), tips = Math.min(total - 1, money(sh.tips));
  receive(s, me, sh.cur, total, now);
  book[sh.area] = { n: (was?.n ?? 0) + (whole ? 1 : 0), at: now, seen: sh.seen.filter((x) => !x.startsWith("drink:")).concat(was?.seen ?? []).slice(0, 4) };
  me.attrs!.workedAt = now;
  const paid = `${mk("item", fmt(sh.cur, total))}${tips > 0 ? `, ${fmt(sh.cur, tips)} of it in tips` : ""}`;
  const boss = s.get(sh.boss), about = here && boss?.loc.area === s.area.id && isAlive(boss) && isAwake(boss, now) ? boss : undefined;
  const name = about ? shortName(s, me, about, now) : k.boss;
  out.to(me.id, !here ? `You left in the middle of a shift. You've got ${paid} to show for it.`
    : whole ? `${sentences(k.end.replaceAll("{boss}", name))} You get paid ${paid}.` : `You knock off early, and get paid ${paid}.`);
  if (here) out.room(`${me.name} finishes a shift.`, me.id);
  out.event({ type: "give", at: now, actor: me.id, text: `${me.name} worked a shift (${k.name}) for ${fmt(sh.cur, total)}`, data: { wage: total, currency: sh.cur, kind: k.id } });
  if (whole && quality >= 1) {
    if (here && k.goods?.length) {
      const got = s.give(me, s.rng.pick(k.goods)!, now);
      out.to(me.id, `You're sent off with ${mk("item", got.name)} as well.`);
    }
    if (about) {
      regard(s, about, me, "worked hard for me", cfg.regard, now);
      const side = factionOf(about);
      if (side) {
        shiftStanding(s, me, side.id, cfg.standing, now);
        lend(me, { [side.id]: 1 }, POWER.shift, out, now);
      }
    }
  }
  return out.merge(grantXp(s, me, Math.round(cfg.xp * sh.done / cfg.tasks), " for honest work"));
}

/**
 * Shooting into the next place over.
 *
 * From somewhere high (a roof, a tower, a tree you've climbed) you can shoot at people in the open in
 * any place your weapon carries to. On the ground it has to be the next place along, down a clear
 * street, and it's harder. A pistol barely makes a block; a scoped rifle covers half a neighbourhood.
 *
 * The people being shot at live in another area's state, so a shot goes there and back. `aimAt` checks
 * what can be checked here and makes the request; `takeShot` runs over there, with the shooter standing
 * in for a moment so the ordinary rules of combat, reputation and bystanders all apply; `shotLanded`
 * brings home what it cost and what was learned. The host only carries the messages.
 *
 * Whoever sees where it came from comes for the shooter, a place at a time (`onTheWay`), unless they're
 * scared off or have reason to stay. Whoever doesn't, looks for something to hide behind.
 */
import { aimOf, dropAim, useAim } from "./aiming";
import { yours } from "./item-names";
import { isAnimal } from "./world-actions";
import { lookupArea } from "./bookmarks";
import { attack, isStunned, queueNext, weaponOf } from "./combat";
import { MINUTE } from "./config";
import { can } from "./capabilities";
import { dayCycle } from "./daylight";
import { exitOpen } from "./interact";
import { around, t as mk } from "./markup";
import { ensureMind, exitsFor, fleeThreat, moveNpc, profileOf } from "./minds";
import { modSum, silenced } from "./gear-mods";
import { attitudeOf, responseOf } from "./relationships";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { concealed, noticesShot, reveal, shooterStealth, type ShooterStealth } from "./stealth";
import { leavePerch, perchOf } from "./perch";
import { coverHere, coverOf, enterCover, gunshot, leaveCover, loadedIn, rangedKind, setRange, weaponTraits } from "./tactics";
import { VANTAGE, canLookOut, distanceWords, heightOf, inSight } from "./vantage";
import { scatterWildlife, wildlifeProfile } from "./wildlife";
import type { AreaDef, AreaId, Direction, Entity, HostRequest, Weapon } from "./types";

export const LONGSHOT = {
  /** Metres a weapon carries, by what it's chambered for, else by its kind. A city block is about 80. */
  reach: { ammo_22lr: 200, ammo_3030: 320, ammo_556: 500, ammo_308: 700, ammo_3006: 650, ammo_76239: 350, bow: 130, rifle: 300, pistol: 90, revolver: 90, shotgun: 50, sling: 60 } as Record<string, number>,
  /** To hit: past half its reach, past three quarters, from up high (one storey, four), and along the ground. */
  past: -2, far: -4, high: 1, higher: 2, ground: -2,
  /** Harder to see where it came from (stealth.ts noticesShot): one for every so many metres, and for being up one storey, or four. */
  notice: { everyM: 100, high: 2, higher: 5 },
  /** Game minutes somebody shot at from nowhere stays on their guard: no more shots they never expected. */
  wary: 10,
  /** Most places considered in one direction, and altogether. */
  eachWay: 3, places: 14,
  /** Real ms to cover a metre, and the least and most a place takes to cross. */
  run: { perM: 45, least: 3500, most: 12_000 },
  /** Most places someone will cross to get at you. */
  hops: 14,
  /** This frightened, they run (see `score` in minds.ts). */
  nerve: 0.5,
};

const heightHere = (s: AreaState, e: Entity) => heightOf(s.area) + (perchOf(s, e)?.height ?? 0);

// ---------- What a weapon carries to ----------

export function reachOf(w: Weapon, item?: Entity): number {
  if (!w.ranged) return 0;
  const base = LONGSHOT.reach[w.ammo ?? ""] ?? LONGSHOT.reach[rangedKind(w, item) ?? ""] ?? 60;
  // The same .22 goes nowhere near as far out of a pistol.
  const short = ["pistol", "revolver"].includes(rangedKind(w, item) ?? "") ? Math.min(base, LONGSHOT.reach.pistol!) : base;
  return Math.round(short * (1 + modSum(item, "reach")));
}

export interface Mark { id: AreaId; dir: Direction; m: number }

/** The places somebody here could shoot into, nearest first: a few each way. */
export function marks(s: AreaState, me: Entity, reach: number): Mark[] {
  const height = heightHere(s, me);
  if (!reach || s.weather?.condition === "fog" || !canLookOut(s.area) || (!s.area.outdoor && height < 1)) return [];
  const open = (a: AreaDef | undefined): a is AreaDef => !!a && a.outdoor && !a.dark;
  const known = (me.attrs?.foundExits as string[] | undefined) ?? [];
  const out: Mark[] = [];
  const add = (x: Mark) => { if (x.m <= reach && !out.some((o) => o.id === x.id) && out.filter((o) => o.dir === x.dir).length < LONGSHOT.eachWay) out.push(x); };
  if (s.area.outdoor) for (const x of s.area.exits) {
    const a = lookupArea(x.to);
    if (["up", "down", "in", "out"].includes(x.dir) || (x.hidden && !known.includes(`${s.area.id}:${x.dir}`)) || !exitOpen(s, x, me) || !open(a) || Math.abs(heightOf(a) - heightOf(s.area)) > 3 && height < heightOf(a)) continue;
    add({ id: a.id, dir: x.dir, m: x.overland && !(a.coords && s.area.coords) ? Infinity : metres(s.area, a) });
  }
  if (height >= 1) for (const x of inSight(s.area, reach)) if (open(x.a)) add({ id: x.a.id, dir: x.dir, m: x.m });
  return out.sort((a, b) => a.m - b.m).slice(0, LONGSHOT.places);
}

function metres(a: AreaDef, b: AreaDef): number {
  if (!a.coords || !b.coords) return VANTAGE.step;
  return Math.hypot((b.coords.lon - a.coords.lon) * 111_320 * Math.cos((a.coords.lat * Math.PI) / 180), (b.coords.lat - a.coords.lat) * 110_540);
}

// ---------- Taking aim ----------

const SHORT: Record<string, Direction> = { n: "north", s: "south", e: "east", w: "west", ne: "northeast", nw: "northwest", se: "southeast", sw: "southwest", d: "down", below: "down" };
const WAYS = ["north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest", "down"];
const wayOf = (word: string | undefined) => (word === undefined ? undefined : SHORT[word] ?? (WAYS.includes(word) ? word as Direction : undefined));

/** "raider north", "north at the raider", "at raider to the north". */
export function parseAim(args: string): { who: string; dir?: Direction; /** The way was the last thing they said. */ last?: boolean } {
  const words = args.trim().toLowerCase().replace(/[.!]+$/, "").split(/\s+/).filter(Boolean);
  let dir = wayOf(words.at(-1));
  const last = !!dir;
  if (dir) words.pop(); else if ((dir = wayOf(words[0]))) words.shift();
  return { who: words.join(" ").replace(/\s+(?:to|in|on|toward|towards)(?:\s+the)?$|^(?:to|in|toward|towards) the$/, "").replace(/^(?:at|on|into|to)\s+/, "").replace(/^the\s+/, "").trim(), dir, last };
}

/** One shot, on its way to somewhere else. Plain data: it crosses between areas. */
export interface Shot {
  from: AreaId;
  /** Safe origin still protects people when the destination resolves the target. */
  safeFrom?: boolean;
  /** Which way they're shooting, how far, how high up they are, and how far the weapon carries. */
  dir: Direction; m: number; height: number; reach: number;
  who: string;
  subdue?: boolean;
  /** How steady they were (aiming.ts). */
  aim?: number;
  /** How hard they are to spot, hidden or not, and whether the shot itself gives them away. */
  stealth: ShooterStealth; silenced?: boolean;
  /** The shooter, their weapon and its ammunition. */
  bundle: Entity[];
}

export type LongshotRequest = Extract<HostRequest, { type: "longshot" }>;

function inHand(s: AreaState, me: Entity): { w: Weapon; item: Entity } | undefined {
  const { w, item } = weaponOf(s, me);
  return w.ranged && item ? { w, item } : undefined;
}

/** Someone here with something to shoot and somewhere to shoot into. */
export function reachable(s: AreaState, me: Entity): Mark[] {
  const held = inHand(s, me);
  return held ? marks(s, me, reachOf(held.w, held.item)) : [];
}

/** Shoot at somebody in another place. Undefined if that isn't what this is; "reload" if that has to come first. */
export function aimAt(s: AreaState, me: Entity, args: string, ctx: { now: number; realNow: number }, verb: string): Out | "reload" | undefined {
  const { who, dir } = parseAim(args);
  const say = (text: string) => new Out().to(me.id, text);
  const held = inHand(s, me);
  if (!held) return dir ? say("You've nothing in your hands that reaches that far.") : undefined;
  const all = reachable(s, me);
  if (!dir && !all.length) return undefined;
  const areas = dir ? all.filter((x) => x.dir === dir) : all;
  if (!areas.length) return say(s.area.safe ? "This is a safe place. No fighting here." : noShot(s, me, dir!));
  if (isStunned(me, ctx.now)) return say("You're still reeling and can't fight back yet.");
  const line = `${verb} ${args}`.trim();
  const busy = queueNext(s, me, ctx.realNow, line, "take the shot");
  if (busy) return busy;
  if (held.w.ammo && !s.countOf(me.id, held.w.ammo)) return say(`You've nothing left to load ${yours(held.item)} with.`);
  if (weaponTraits(held.w, held.item).magazine && !loadedIn(s, me, held.item, held.w)) return "reload";
  (me.attrs ??= {}).lastAttackAt = ctx.realNow; // Given back if there's nobody there.
  s.touch(me);
  // Aim is taken one way, and spent whichever way they shoot.
  const aimed = aimOf(s, me, ctx.realNow)?.dir, aim = aimed ? useAim(s, me, { dir: aimed, by: held.item.id }, ctx.realNow) : 0;
  dropAim(s, me);
  const out = new Out();
  out.host.push({ type: "longshot", player: me.id, line, areas: areas.map((x) => ({ id: x.id, shot: { ...shotFrom(s, me, held, x, who, ctx.now, ["subdue", "knock"].includes(verb)), ...(aim && x.dir === aimed ? { aim } : {}) } })) } satisfies LongshotRequest);
  return out;
}

function noShot(s: AreaState, me: Entity, dir: Direction): string {
  if (s.weather?.condition === "fog") return "Fog. You'd be shooting at nothing.";
  if (!canLookOut(s.area) || (!s.area.outdoor && heightHere(s, me) < 1)) return "There's no shooting out of here.";
  if (marks(s, me, VANTAGE.most).some((x) => x.dir === dir)) return "You'd never hit anything that far off with this.";
  return "You've no clear shot that way.";
}

/** The shooter as they'd be seen from over there: themselves, what they're shooting with, and what goes in it. */
function shotFrom(s: AreaState, me: Entity, held: { w: Weapon; item: Entity }, x: Mark, who: string, now: number, subdue: boolean): Shot {
  const ammo = s.held(me.id).filter((e) => e.template === held.w.ammo);
  return {
    from: s.area.id, safeFrom: !!s.area.safe, dir: x.dir, m: x.m, height: heightHere(s, me), reach: reachOf(held.w, held.item), who, ...(subdue ? { subdue } : {}),
    stealth: shooterStealth(s, me, now), ...(silenced(held.item) ? { silenced: true } : {}),
    bundle: structuredClone([me, held.item, ...ammo]),
  };
}

// ---------- Over there ----------

/** Who can be made out here from a way off: people in the open, and after dark only by what light there is. */
export function inView(s: AreaState, now: number): Entity[] {
  if (!s.area.outdoor || s.weather?.condition === "fog") return [];
  const lit = !dayCycle(now).dark || !!s.area.tags?.includes("lit") || !!s.area.tags?.includes("fire") || s.here().some((e) => e.attrs?.fire);
  return s.here().filter((e) => e.stats && (e.kind === "npc" || e.player?.online) && isAlive(e) && !concealed(s, e, now)
    && (lit || s.outOrWorn(e.id).some((i) => can(i, "light"))));
}

/** They'd shoot first. */
const enemy = (e: Entity, me: Entity) => e.kind === "npc" && (e.npc?.temper === "aggressive" || attitudeOf(e, me) === "hostile" || e.attrs?.target === me.id);

export interface Sighted { id: string; name: string; enemy: boolean }

/** For somebody up high with a weapon in their hands: who's here to shoot at. */
export function sighted(s: AreaState, shooter: Entity, now: number): Sighted[] {
  const safe = s.area.safe || !!lookupArea(shooter.loc.area ?? "")?.safe;
  return inView(s, now).filter((e) => (!safe || isAnimal(e)) && e.kind === "npc" && e.npc?.owner !== shooter.name).map((e) => ({ id: e.id, name: e.name, enemy: enemy(e, shooter) }));
}

/** The same, as they'd read it: each enemy a button that takes the shot. */
export function sightedText(seen: { dir: Direction; m: number; who: Sighted[] }[]): string | undefined {
  const lines = seen.flatMap(({ dir, m, who }) => {
    const foes = who.filter((x) => x.enemy);
    if (!foes.length) return [];
    const names = [...new Set(foes.map((x) => x.name))].slice(0, 4).map((n) => mk("cmd", `shoot ${n.replace(/^(?:an?|the|some) /i, "")} ${dir}`));
    return [`${dir === "down" ? "Straight down" : `${capitalize(distanceWords(m).replace(/,$/, ""))} ${dir}`}: ${names.join(", ")}`];
  });
  return lines.length ? `You could hit:\n${lines.join("\n")}` : undefined;
}

export interface Landed {
  /** Nobody there by that name, or nobody they'd obviously want to shoot. */
  miss?: "nobody" | "whom" | "no";
  text?: string;
  /** What the shooter sees and hears of it, and themselves and their things as it left them. */
  lines: string[];
  after: Entity[];
  fired: boolean;
  /** Somebody there knows where it came from. */
  seen: boolean;
  target?: { id: string; name: string; player?: boolean; up: boolean };
}
const nothing = (miss: Landed["miss"], text?: string): Landed => ({ miss, text, lines: [], after: [], fired: false, seen: false });

/**
 * The shot arrives. `settle` is what the engine does after anything happens (bystanders, quests,
 * plots); it runs while the shooter is still standing in. The outcome is for whoever's here.
 */
export function takeShot(s: AreaState, shot: Shot, now: number, realNow: number, settle: (out: Out) => void): { out: Out; landed: Landed } {
  const out = new Out();
  const [sent, ...things] = structuredClone(shot.bundle);
  const me = sent!, back = (landed: Landed) => ({ out, landed });
  if (s.get(me.id)) return back(nothing("nobody"));
  const safe = s.area.safe || shot.safeFrom || !!lookupArea(shot.from)?.safe;
  const visible = inView(s, now);
  const there = shot.who ? visible : visible.filter(e => !safe || isAnimal(e));
  let target = shot.who.startsWith("#") ? there.find((e) => e.id === shot.who.slice(1)) : shot.who ? s.find(shot.who, there) : undefined;
  if (!target && !shot.who) {
    target = there.filter((e) => enemy(e, me) && !e.conditions?.bound && isAwake(e, now))[0];
    const others = there.filter((e) => e.kind === "npc" && e.npc?.owner !== me.name);
    if (!target && others.length) return back(nothing("whom", [...new Set(others.map((e) => e.name))].slice(0, 5).join(", ")));
  }
  if (!target) return back(nothing("nobody"));
  if (safe && !isAnimal(target)) return back(nothing("no", "This is a safe place. No fighting here."));
  if (target.npc?.owner === me.name) return back(nothing("no", "That's your own animal!"));
  if (target.player) {
    if (!me.player?.pvp) return back(nothing("no", "You haven't opted into PvP. Type 'pvp on' if you really want to fight other players."));
    if (!target.player.pvp) return back(nothing("no", `${target.name} hasn't opted into PvP.`));
    if (me.player.group && me.player.group === target.player.group) return back(nothing("no", "They're in your group!"));
  }

  const { w, item } = { w: things[0]!.weapon!, item: things[0]! };
  const loud = weaponTraits(w, item).loud;
  const witnesses = s.here().filter((e) => e.stats && (e.kind === "npc" || e.player?.online) && isAlive(e));
  const n = LONGSHOT.notice, modifier = -Math.floor(shot.m / n.everyM) - (shot.height >= 4 ? n.higher : shot.height >= 1 ? n.high : 0);
  const saw = witnesses.filter((e) => noticesShot(s, e, shot.stealth, now, { silenced: shot.silenced || !loud, modifier })).map((e) => e.id);
  const seen = saw.includes(target.id);
  // Nobody expects the first shot from somebody they never saw. After that they do.
  const wary = target.attrs?.shotAt as number | undefined;
  const surprise = !seen && shot.stealth.hidden && !(wary !== undefined && now >= wary && now - wary < LONGSHOT.wary * MINUTE);

  // The shooter stands in, hidden from everybody who hasn't spotted them.
  const trueName = me.name;
  me.loc = { area: s.area.id };
  me.attrs = { ...me.attrs, afar: true };
  delete me.attrs.cover;
  delete me.attrs.perch;
  me.concealment = { mode: "hiding", area: s.area.id, until: now + 10 * MINUTE, score: 99, observers: Object.fromEntries(saw.map((id) => [id, { at: now, detected: true }])) };
  if (!saw.length || (target.player && !seen)) me.name = "somebody";
  const rounds = () => s.held(me.id).filter((e) => e.template === w.ammo).reduce((n, e) => n + (e.item?.qty ?? 1), 0);
  for (const e of [me, ...things]) s.entities.set(e.id, e);
  // Whatever they carried their rounds in stayed behind.
  for (const e of things) if (e.loc.in !== me.id) e.loc = { in: me.id };
  const had = rounds();
  s.threatFrom = routeTo(s, shot.from)?.[0];

  const towards = OPPOSITE[shot.dir];
  const where = towards === "up" ? "above" : `the ${towards}`;
  // Only for those who saw where it came from. The rest hear a gun, or nothing at all until it lands.
  const incoming = around("warn", `${loud ? "A shot cracks" : "Something whips in"} from ${where}${shot.height >= 1 && towards !== "up" ? ", from high up" : ""}.`);
  const lost = witnesses.filter((e) => e.player && !saw.includes(e.id)).map((e) => e.id);
  const fight = attack(s, me, target, now, { afar: { bonus: aimBonus(shot), seen, surprise }, aim: shot.aim, subdue: shot.subdue, style: "shoot" });
  const fired = rounds() < had;
  if (fired) {
    out.room(incoming, me.id, ...lost);
    if (loud && lost.length) out.to(lost, around("warn", "A gun goes off somewhere, and the echo comes back from every side at once."));
  }
  out.merge(fight);
  if (fired) { (target.attrs ??= {}).shotAt = now; settle(out); }

  // Now everybody who's found out who did it does something about it.
  if (fired) for (const e of s.here()) {
    if (e.kind !== "npc" || !e.npc || !isAlive(e) || !isAwake(e, now) || e.conditions?.bound || out.transfers.some((x) => x.entity === e.id)) continue;
    const bolts = loud && ["prey", "livestock"].includes(e.npc.role ?? "");
    if (e.id === target.id || e.attrs?.target === me.id || bolts) out.merge(answer(s, e, me, trueName, shot, saw.includes(e.id), now, realNow));
  }
  const alive = s.get(target.id);
  const left = out.transfers.some((x) => x.entity === target.id);

  // And they're gone again, with what they saw of it.
  const lines = out.messages.filter((m) => (m.to === "room" ? !m.except?.includes(me.id) : m.to.includes(me.id))).map((m) => m.text);
  // A gun that jammed over there says nothing over here.
  // Players who missed where it came from don't pick up a name from what anybody else does about it.
  const named = new RegExp(`(?<![\\w'-])${trueName.replace(/[^\w ]/g, "\\$&")}(?![\\w-])`, "g");
  const masked = (m: (typeof out.messages)[number]) => {
    const to = lost.filter((id) => m.to === "room" && !m.except?.includes(id));
    return to.length && m.text.search(named) >= 0 ? [{ ...m, except: [...(m.except ?? []), ...to] }, { to, text: m.text.replace(named, (_x, at: number) => (at ? "somebody" : "Somebody")) }] : [m];
  };
  out.messages = !fired ? [] : out.messages.flatMap((m) => (m.to === "room" ? masked(m) : m.to.some((id) => id !== me.id) ? [{ ...m, to: m.to.filter((id) => id !== me.id) }] : []));
  delete s.threatFrom;
  const after = s.tree(me.id).map((e) => structuredClone(e));
  for (const e of after) { s.entities.delete(e.id); s.dirty.delete(e.id); s.removed.delete(e.id); }
  for (const e of things) s.removed.delete(e.id);
  // Nobody keeps a range to somebody who isn't here.
  for (const e of s.here()) if ((e.attrs?.ranges as Record<string, unknown> | undefined)?.[me.id]) delete (e.attrs!.ranges as Record<string, unknown>)[me.id];
  return { out, landed: { lines, after, fired, seen: saw.length > 0, target: { id: target.id, name: target.name, player: target.kind === "player" || undefined, up: !!alive && isAlive(alive) && isAwake(alive, now) && !left } } };
}

const OPPOSITE: Record<Direction, Direction> = { north: "south", south: "north", east: "west", west: "east", northeast: "southwest", southwest: "northeast", northwest: "southeast", southeast: "northwest", up: "down", down: "up", in: "out", out: "in" };

function aimBonus(shot: Shot): number {
  const share = shot.m / Math.max(1, shot.reach);
  return (share > 0.75 ? LONGSHOT.far : share > 0.5 ? LONGSHOT.past : 0) + (shot.height >= 4 ? LONGSHOT.higher : shot.height >= 1 ? LONGSHOT.high : LONGSHOT.ground);
}

/** Come and get them, run for it, or keep down. */
function answer(s: AreaState, e: Entity, me: Entity, name: string, shot: Shot, knows: boolean, now: number, realNow: number): Out {
  const out = new Out(), who = capitalize(e.name), m = ensureMind(s, e, now), p = profileOf(e);
  if (["prey", "livestock"].includes(e.npc!.role ?? "") || e.npc!.skittish) return wildlifeProfile(e) ? scatterWildlife(s, e, now, realNow) : fleeThreat(s, e, now, realNow);
  delete e.attrs?.target;
  delete m.stand;
  s.touch(e);
  const hurt = e.stats!.hp / e.stats!.maxHp;
  const fright = (m.fear / 100) * (1.2 - p.personality.bravery) + (hurt < 0.35 ? 0.8 - p.personality.bravery * 0.5 : 0);
  if (responseOf(e) === "flee" || fright >= LONGSHOT.nerve) return fleeThreat(s, e, now, realNow);
  const path = knows ? routeTo(s, shot.from) : undefined;
  const stays = responseOf(e) === "guard" || e.npc!.role === "trader" || e.npc!.roams === false;
  if (path?.length && !stays && exitsFor(s, e).some((x) => x.to === path[0])) {
    m.chase = { who: me.id, area: shot.from, at: realNow + runMs(shot.m, path.length) };
    delete m.goal;
    leaveCover(s, e);
    out.room(`${who} has seen where it came from, and goes after ${name}.`, me.id);
    return out.to(me.id, mk("bad", `${who} has seen you, and is coming for you!`));
  }
  const spot = coverOf(s, e) ? undefined : coverHere(s);
  if (spot) enterCover(s, e, spot);
  return out.room(`${who} ${spot ? `gets down behind ${spot.name}` : "keeps low"}${knows ? `, watching where ${name === "somebody" ? "it came from" : `${name} is`}` : ", looking everywhere at once"}.`);
}

// ---------- Coming for you ----------

const runMs = (m: number, hops: number) => Math.min(LONGSHOT.run.most, Math.max(LONGSHOT.run.least, (m * LONGSHOT.run.perM) / Math.max(1, hops)));

/** The ordinary ways from here to there, place by place, or undefined if there isn't one short enough. */
export function routeTo(s: AreaState, to: AreaId): AreaId[] | undefined {
  const came = new Map<AreaId, AreaId>([[s.area.id, ""]]);
  let edge = [s.area.id];
  for (let n = 0; n < LONGSHOT.hops && edge.length; n++) {
    const next: AreaId[] = [];
    for (const id of edge) for (const x of (id === s.area.id ? s.area : lookupArea(id))?.exits ?? []) {
      if (came.has(x.to) || x.hidden || x.requires || x.fare || x.needsPeople || x.overland) continue;
      came.set(x.to, id);
      if (x.to === to) {
        const path = [to];
        for (let at = id; at !== s.area.id; at = came.get(at)!) path.unshift(at);
        return path;
      }
      if (!lookupArea(x.to)?.safe) next.push(x.to);
    }
    edge = next;
  }
  return undefined;
}

export const chasing = (e: Entity) => e.npc?.mind?.chase;

/** Real ms until somebody here has somewhere to be, for the host's clock. */
export function nextChase(s: AreaState, realNow: number): number | undefined {
  const due = s.here().flatMap((e) => { const c = chasing(e); return c ? [c.at - realNow] : []; });
  return due.length ? Math.max(0, Math.min(...due)) : undefined;
}

/** Everybody on their way to someone who shot at them takes the next step when it's time. */
export function onTheWay(s: AreaState, now: number, realNow: number): Out {
  const out = new Out();
  for (const e of s.here()) {
    const c = chasing(e);
    if (!c) continue;
    const m = e.npc!.mind!, stop = () => { delete m.chase; s.touch(e); };
    const quarry = s.get(c.who);
    if (!isAlive(e) || !isAwake(e, now) || e.conditions?.bound) { stop(); continue; }
    if (quarry?.loc.area === s.area.id) { stop(); out.merge(found(s, e, quarry, now)); continue; }
    // Somebody nearer to hand has given them something else to think about.
    const other = s.get(e.attrs?.target as string | undefined);
    if (other?.loc.area === s.area.id && isAlive(other) && isAwake(other, now)) { stop(); continue; }
    if (realNow < c.at) continue;
    const step = routeTo(s, c.area)?.[0], exit = step && exitsFor(s, e).find((x) => x.to === step);
    if (!exit) { stop(); continue; }
    c.at = realNow + LONGSHOT.run.least;
    const went = moveNpc(s, e, exit, now, "runs");
    if (!went.transfers.length) stop(); // Somebody's barricade.
    out.merge(went);
  }
  return out;
}

/** They've got to where the shot came from. */
export function chaseArrives(s: AreaState, e: Entity, now: number): Out {
  const c = chasing(e), out = new Out();
  if (!c || c.area !== s.area.id) return out;
  delete e.npc!.mind!.chase;
  s.touch(e);
  const quarry = s.get(c.who);
  return quarry?.loc.area === s.area.id ? out.merge(found(s, e, quarry, now)) : out;
}

function found(s: AreaState, e: Entity, quarry: Entity, now: number): Out {
  const out = new Out();
  (e.attrs ??= {}).target = quarry.id;
  setRange(s, e, quarry, "near", now);
  return out.to(quarry.id, mk("bad", `${capitalize(e.name)} has come for you!`)).room(`${capitalize(e.name)} makes straight for ${quarry.name}.`, quarry.id);
}

// ---------- Back here ----------

/** Up high with something that carries: ask who's about in the places it carries to. */
export function askSights(s: AreaState, me: Entity): Out {
  const out = new Out(), areas = reachable(s, me);
  if (areas.length) out.host.push({ type: "sights", player: me.id, shooter: structuredClone(me), areas });
  return out;
}

/** What nothing over there can have changed, or has any business changing. */
const MINE = new Set(["id", "loc", "name", "concealment", "updatedAt", "conditions", "needs", "equipment", "statuses"]);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Put what changed between `was` and `is` onto the live thing, leaving alone whatever else has happened to it since. */
function carry(live: Entity, was: Entity, is: Entity): void {
  const L = live as unknown as Record<string, unknown>, W = was as unknown as Record<string, unknown>, I = is as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(W), ...Object.keys(I)])) {
    if (MINE.has(k) || same(W[k], I[k])) continue;
    const w = W[k], i = I[k], l = L[k];
    if ([w ?? {}, i ?? {}, l ?? {}].every((x) => typeof x === "object" && !Array.isArray(x))) {
      const a = (w ?? {}) as Record<string, unknown>, b = (i ?? {}) as Record<string, unknown>, into = (L[k] = { ...(l as object) }) as Record<string, unknown>;
      for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (same(a[f], b[f]) || (k === "attrs" && ["afar", "ranges", "cover", "perch"].includes(f))) continue;
        if (typeof a[f] === "number" && typeof b[f] === "number" && typeof into[f] === "number") into[f] = (into[f] as number) + (b[f] as number) - (a[f] as number);
        else if (b[f] === undefined) delete into[f];
        else into[f] = b[f];
      }
    } else if (i === undefined) delete L[k];
    else L[k] = i;
  }
}

/** The shot's been and gone: what it used up, what it taught, what they saw, and the noise of it. */
export function shotLanded(s: AreaState, me: Entity, there: AreaId, shot: Shot, r: Landed, now: number, realNow: number): Out {
  const out = new Out();
  const [was, ...things] = shot.bundle;
  const is = r.after.find((e) => e.id === me.id);
  if (is) carry(me, was!, is);
  for (const t of things) {
    const live = s.get(t.id), after = r.after.find((e) => e.id === t.id);
    if (!live) continue;
    if (!after) { s.remove(live.id); if (me.equipment?.weapon === t.id) delete me.equipment.weapon; } else { carry(live, t, after); s.touch(live); }
  }
  // What was saved off a gun that finally gave out.
  for (const e of r.after) if (e.id !== me.id && !things.some((t) => t.id === e.id)) s.add({ ...e, loc: e.loc.in === me.id || !s.get(e.loc.in) ? { in: me.id } : e.loc });
  if (me.conditions?.resting) delete me.conditions.resting;
  for (const text of r.lines) out.to(me.id, text);
  const loud = weaponTraits(things[0]!.weapon!, things[0]).loud;
  out.room(`${capitalize(me.name)} ${r.fired ? `shoots at something ${shot.dir === "down" ? "below" : `to the ${shot.dir}`}` : "takes aim, and curses"}.`, me.id);
  if (r.fired && loud) out.merge(gunshot(s, me, now, (npc) => fleeThreat(s, npc, now, realNow), there));
  // A quiet shot nobody traced leaves them as hidden as they were.
  if (r.fired && (!shot.silenced || r.seen)) reveal(s, me);
  if (r.target?.player) me.player!.hostileUntil = now + s.config.pvp.hostileMinutes * MINUTE;
  if (r.target?.up) me.player!.repeatAction = { line: `shoot #${r.target.id} ${shot.dir}`, label: `Shoot ${r.target.name}`, area: s.area.id };
  else if (r.target && me.player!.repeatAction?.line.startsWith(`shoot #${r.target.id} `)) delete me.player!.repeatAction;
  s.touch(me);
  return out;
}

/** Nothing there to shoot at. */
export function noneThere(s: AreaState, me: Entity, areas: { shot: Shot }[], found: Landed[]): Out {
  delete me.attrs?.lastAttackAt;
  s.touch(me);
  const no = found.find((x) => x.miss === "no"), whom = found.findIndex((x) => x.miss === "whom");
  if (no) return new Out().to(me.id, no.text!);
  if (whom >= 0) return new Out().to(me.id, `Nobody there looks like trouble. Shoot whom? (${found[whom]!.text})`);
  const { who, dir } = areas[0]!.shot;
  const way = areas.every((x) => x.shot.dir === dir) ? (dir === "down" ? " down there" : ` to the ${dir}`) : " within reach";
  return new Out().to(me.id, who && !who.startsWith("#") ? `You can't make out any ${who}${way}.` : `Nobody in your sights${way}.`);
}

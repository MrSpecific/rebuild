/**
 * Bystanders: what everybody else in the room does when a fight breaks out.
 *
 * Whoever sees a blow land (or miss) makes up their mind about it once per fight, and again if somebody goes
 * down. Three things decide it:
 * - whose side they're on: friendship, faction and pack, and who started it, by their own moral code;
 * - how much nerve they have: bravery, wounds, fright, and how many are on each side already;
 * - what they've seen: gunfire and bodies send people running who'd have stood about for a scuffle.
 *
 * So they join in, run, get down behind something, or stand and watch. People come in one at a time, with a
 * breath before their first blow, and never more than a few on the same opponent. When it's over they come out
 * again. Fighters who were already committed lose heart too (`outnumbered`, used by minds.ts).
 *
 * This runs on what just happened (engine.ts postprocess), so it doesn't matter how the blow was struck.
 * Farm animals and wildlife have their own ways of taking fright (wildlife.ts, tactics.ts gunshot).
 */
import { inBattle } from "./battles";
import { MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { factionOf } from "./factions";
import { t as mk } from "./markup";
import { ensureMind, exitsFor, fleeThreat, profileOf } from "./minds";
import { ambientAction, varyLine } from "./narration";
import { playerLevel } from "./quality";
import { mod } from "./rng";
import { skillPower } from "./progression";
import { moralsOf, opinionOf, relationship } from "./relationships";
import { kinBond } from "./kin";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { canSee } from "./stealth";
import { coverHere, enterCover, leaveCover, opponents, setRange } from "./tactics";
import { waiting } from "./deals";
import type { Entity, GameEvent, MoralCode, Stand } from "./types";

export const BYSTANDERS = {
  /** Side, nerve and luck have to add up to this before somebody wades in. */
  joinAt: 90,
  /** Fright has to reach this before somebody runs or hides. */
  scareAt: 65,
  /** What each code makes of whoever started it; the one set upon gets the same in sympathy. */
  justice: { peaceful: 25, honorable: 30, pragmatic: 10, ruthless: 0, feral: 0 } as Record<MoralCode, number>,
  faction: 40,
  pack: 30,
  neighbour: 15,
  bravery: 60,
  guard: 25,
  /** Traders have a stall to think of. */
  trader: -20,
  /** Nerve gained or lost for each fighter more on their side than the other, up to three. */
  odds: 8,
  luck: 15,
  /** Added fright: gunfire, somebody knocked down, somebody killed. */
  gunfire: 20, down: 10, death: 25,
  /** Most people who'll pile onto one opponent by joining in. */
  crowd: 3,
  /** Somebody still finding their feet (below this level) gets fewer, and slower to make up their minds. */
  newBelow: 4, crowdNew: 2, joinNew: 45,
  /** Somebody asked for help out loud. */
  asked: 20,
  /** Game minutes a mind stays made up, and how long after the last blow it's over. */
  minded: 10, calm: 3,
  /** Game minutes between cries carried next door, and between a player's calls for help. */
  cryEvery: 4, callEvery: 4,
};

const PEOPLE = ["raider", "survivor", "trader", "guard"];
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

const isPerson = (e: Entity) => e.kind === "npc" && PEOPLE.includes(e.npc?.role ?? "");
const up = (e: Entity | undefined, now: number): e is Entity =>
  !!e && !!e.stats && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && (e.kind !== "player" || !!e.player?.online);

export function standOf(npc: Entity): Stand | undefined {
  return npc.npc?.mind?.stand;
}

/** Keeping out of the way of a fight: no use trying to do business. */
export function hiding(npc: Entity): boolean {
  return standOf(npc)?.as === "hide";
}

/** Is anybody here still going at it? */
function fightOn(s: AreaState, now: number): boolean {
  return s.here().some((e) => e.kind === "npc" && up(e, now) && inFight(s, e, now));
}

function inFight(s: AreaState, e: Entity, now: number): boolean {
  const foe = s.get(e.attrs?.target as string | undefined);
  return up(foe, now) && foe.loc.area === s.area.id;
}

/** Which of these two began it, going by what each remembers. `a` has just gone for `b`. */
export function whoStarted(s: AreaState, a: Entity, b: Entity, now: number): Entity {
  // Somebody who stepped in did it because of what the other was doing.
  for (const [x, y] of [[a, b], [b, a]] as const) {
    const st = standOf(x);
    if (st?.as === "join" && st.against === y.id && st.blames) return st.blames === y.id ? y : x;
  }
  if (b.kind === "npc") {
    if (relationship(b, a)?.theyStarted || (b.npc?.temper === "aggressive" && a.npc?.temper !== "aggressive")) return b;
    return a;
  }
  if (a.kind === "npc") {
    const rel = relationship(a, b);
    return rel?.lastAttackedAt !== undefined && !rel.theyStarted && a.npc?.temper !== "aggressive" ? b : a;
  }
  // Two players: whoever was hit first.
  return a.player?.recentAttackers?.some((x) => x.id === b.id && x.area === s.area.id && now - x.at <= BYSTANDERS.minded * MINUTE) ? b : a;
}

/** What `w` feels for somebody, before asking who started it. */
function bond(w: Entity, x: Entity, now: number): number {
  let n = clamp(opinionOf(w, x, now), -60, 60);
  if (x.kind !== "npc") return n;
  n += kinBond(w, x);
  const mine = factionOf(w), theirs = factionOf(x);
  if (mine && theirs) n += mine.id === theirs.id ? BYSTANDERS.faction : (mine.ties[theirs.id] ?? 0) * BYSTANDERS.faction;
  if (moralsOf(w) === "ruthless" && moralsOf(x) === "ruthless" && w.npc?.role === x.npc?.role) n += BYSTANDERS.pack;
  else if (isPerson(x) && moralsOf(w) !== "ruthless" && moralsOf(x) !== "ruthless" && w.npc?.mind?.home && w.npc.mind.home === x.npc?.mind?.home) n += BYSTANDERS.neighbour;
  return n;
}

/** Everyone awake here who's going for this one. */
const after = (s: AreaState, x: Entity, now: number) => s.here().filter((e) => e.id !== x.id && up(e, now)
  && (e.attrs?.target === x.id || (e.player?.combatTarget?.id === x.id && e.player.combatTarget.area === s.area.id)));

/** More people after this one than it has beside it. */
export function outnumbered(s: AreaState, e: Entity, now: number): number {
  const foes = after(s, e, now);
  if (!foes.length) return 0;
  const friends = new Set(foes.flatMap((f) => after(s, f, now)).map((f) => f.id));
  friends.add(e.id);
  return Math.max(0, foes.length - friends.size);
}

interface Fight { a: Entity; b: Entity; blames: Entity; shots: boolean; what: "blow" | "down" | "death" }

/** Whose side, and how much they mean it (over joinAt: enough to fight). */
function leaning(s: AreaState, w: Entity, f: Fight, now: number, extra = 0, calledBy?: string): { side: Entity; foe: Entity; will: number; lean: number } {
  const code = moralsOf(w), p = profileOf(w).personality, just = BYSTANDERS.justice[code];
  const feel = (x: Entity) => bond(w, x, now) + (f.blames === x ? -just : just) + (x.id === calledBy ? extra : 0);
  const lean = feel(f.b) - feel(f.a);
  const [side, foe] = lean >= 0 ? [f.b, f.a] : [f.a, f.b];
  const odds = clamp(after(s, foe, now).length - after(s, side, now).length, -3, 3);
  const hurt = w.stats ? 1 - w.stats.hp / w.stats.maxHp : 0;
  const nerve = p.bravery * BYSTANDERS.bravery + (w.npc?.role === "guard" ? BYSTANDERS.guard : w.npc?.role === "trader" ? BYSTANDERS.trader : 0)
    + odds * BYSTANDERS.odds - (w.npc?.mind?.fear ?? 0) * 0.4 - hurt * 50;
  return { side, foe, lean: Math.abs(lean), will: Math.abs(lean) + nerve };
}

const isNew = (s: AreaState, e: Entity) => !!e.player && playerLevel(s, e) < BYSTANDERS.newBelow;

function ableToFight(w: Entity): boolean {
  return w.npc?.temper !== "passive" && moralsOf(w) !== "peaceful" && !w.npc?.skittish;
}

/** Everyone here who might do something about a fight they're not in. */
function audience(s: AreaState, f: Fight, now: number, out: Out): Entity[] {
  return s.here().filter((w) => isPerson(w) && w.id !== f.a.id && w.id !== f.b.id && up(w, now) && !w.npc!.owner
    && !out.transfers.some((x) => x.entity === w.id) && (w.conditions?.stunnedUntil ?? 0) <= now && !w.statuses?.knocked_down
    && !inFight(s, w, now) && !inBattle(w) && (canSee(s, w, f.a, now) || canSee(s, w, f.b, now)));
}

/** Take a side: from their next turn on, the ordinary combat rules have them. */
function join(s: AreaState, w: Entity, f: Fight, side: Entity, foe: Entity, now: number, realNow: number, out: Out): void {
  const m = ensureMind(s, w, now), attrs = (w.attrs ??= {});
  leaveCover(s, w);
  delete w.conditions?.resting;
  delete w.concealment;
  attrs.target = foe.id;
  attrs.lastAttackAt = realNow; // A breath for everybody to see who's coming.
  m.goal = undefined;
  m.stand = { as: "join", with: side.id, against: foe.id, blames: f.blames.id, at: now, since: now };
  const rel = relationship(w, foe);
  if (rel) delete rel.truceUntil;
  // Somebody with a gun out hangs back; the rest are already in among it.
  if (moralsOf(w) !== "honorable" && s.get(w.equipment?.weapon)?.weapon?.ranged) setRange(s, w, foe, "near", now);
  s.touch(w);
  const name = capitalize(w.name);
  const guard = ["honorable", "peaceful"].includes(moralsOf(w)) && f.blames.id === foe.id;
  const how = varyLine(s, w, guard ? "join:guard" : "join", guard
    ? ["has seen enough, and steps in", "steps right into the middle of it", "says, \"That's enough,\" and means it. They step in"]
    : ["wades in", "doesn't stop to ask what it's about, and piles in", "comes in swinging"]);
  out.to(side.id, `${name} ${how} on your side.`);
  out.to(foe.id, mk("bad", `${name} ${how} on ${side.name}'s side, against you!`));
  out.room(`${name} ${how} on ${side.name}'s side.`, side.id, foe.id);
  out.event({ type: "emote", at: now, actor: w.id, target: foe.id, text: `${w.name} joined the fight on ${side.name}'s side against ${foe.name}` });
}

/** Out by the nearest door for those who move about; the rest get down behind something. */
function takeFright(s: AreaState, w: Entity, f: Fight, now: number, realNow: number, out: Out): void {
  const m = ensureMind(s, w, now);
  m.fear = clamp(m.fear + 25, 0, 100);
  delete w.conditions?.resting;
  s.touch(w);
  const leaves = profileOf(w).roams && w.npc!.role !== "trader" && !waiting(w, now) && exitsFor(s, w).length > 0;
  if (leaves) {
    const gone = fleeThreat(s, w, now, realNow);
    if (gone.transfers.some((x) => x.entity === w.id)) {
      delete m.stand;
      out.merge(gone);
      return;
    }
  }
  const spot = coverHere(s);
  if (spot) enterCover(s, w, spot);
  m.stand = { as: "hide", at: now, since: now, ...(spot ? { behind: spot.name } : {}) };
  out.room(`${capitalize(w.name)} ${varyLine(s, w, "fight:hide", spot
    ? [`gets down behind ${spot.name}`, `scrambles behind ${spot.name}`, `drops out of sight behind ${spot.name}`]
    : ["backs off as far as there is to go", "gets down on the ground, hands over their head", "flattens themselves out of the way"])}.`);
  cry(s, w, f, now, out);
}

/** A shout for help carries next door, now and then. */
function cry(s: AreaState, w: Entity, f: Fight, now: number, out: Out): void {
  if (moralsOf(w) === "ruthless" || now - (s.interactionClock.cry ?? -Infinity) < BYSTANDERS.cryEvery * MINUTE) return;
  const areas = [...new Set(s.area.exits.map((x) => x.to))];
  if (!areas.length) return;
  s.interactionClock.cry = now;
  out.room(`${capitalize(w.name)} ${varyLine(s, w, "fight:cry", ["shouts for help.", "yells, \"Somebody! Over here!\"", f.shots ? "screams, \"They're shooting!\"" : "screams, \"Stop it! Somebody stop them!\""])}`);
  out.host.push({ type: "noise", kind: "cry", from: s.area.id, areas });
}

function watch(s: AreaState, w: Entity, f: Fight, lean: { side: Entity; foe: Entity; lean: number }, now: number, realNow: number, out: Out): void {
  ensureMind(s, w, now).stand = { as: "watch", at: now, since: now };
  s.touch(w);
  const code = moralsOf(w), keen = lean.lean >= 30;
  const line = ambientAction(s, w, f.what === "death" ? code === "ruthless"
    ? ["looks at the body, and then at its boots", "spits, and says nothing"]
    : ["stares at the body", "says something under their breath, and looks away", "takes their hat off, or would if they had one"]
    : code === "ruthless"
    ? ["whistles, and settles back to watch", "laughs and calls out odds", keen ? `shouts at ${lean.side.name} to finish it` : "watches to see who'll be worth robbing"]
    : keen && code !== "pragmatic"
      ? [`shouts at ${lean.foe.name} to leave ${lean.side.name} alone`, `calls out to ${lean.side.name} to get away from there`, "takes half a step forward, and stops"]
      : ["backs up against the wall, watching both of them", "edges out of reach, eyes on the way out", "stops what they're doing and stands very still"], realNow);
  if (line) out.room(line);
}

/** Everyone who saw that makes up their mind. */
function react(s: AreaState, f: Fight, now: number, realNow: number, out: Out, call?: { by: string; extra: number }): number {
  let joined = 0;
  for (const w of audience(s, f, now, out)) {
    const m = ensureMind(s, w, now), st = m.stand;
    if (st) { st.at = now; s.touch(w); }
    // Made up already, unless it has got worse or somebody's asking.
    if (st?.as === "hide") continue;
    const worse = f.what !== "blow" || (f.shots && !st?.shots);
    if (st?.as === "watch" && now - st.since < BYSTANDERS.minded * MINUTE && !worse && !call) continue;
    const p = profileOf(w).personality;
    const lean = leaning(s, w, f, now, call?.extra, call?.by);
    const sees = canSee(s, w, lean.foe, now), easy = isNew(s, lean.foe);
    // Only one comes in at a time; whoever else would have looks again at the next blow.
    if (f.what !== "death" && ableToFight(w) && sees && !(lean.side.attrs?.afar && !canSee(s, w, lean.side, now)) && up(lean.foe, now) && lean.lean > 0
      && lean.will + (s.rng.next() * 2 - 1) * BYSTANDERS.luck >= BYSTANDERS.joinAt + (easy && moralsOf(w) === "ruthless" ? BYSTANDERS.joinNew : 0)
      && after(s, lean.foe, now).filter((e) => e.kind === "npc").length < (easy ? BYSTANDERS.crowdNew : BYSTANDERS.crowd)) {
      if (joined) continue;
      join(s, w, f, lean.side, lean.foe, now, realNow, out);
      joined++;
      continue;
    }
    if (call) continue;
    const scare = (1 - p.bravery) * BYSTANDERS.bravery + m.fear * 0.5 + (f.shots ? BYSTANDERS.gunfire : 0) + (moralsOf(w) === "peaceful" ? 10 : 0)
      + (f.what === "death" ? BYSTANDERS.death : f.what === "down" ? BYSTANDERS.down : 0) - (w.npc!.role === "guard" ? 40 : 0);
    if (scare + s.rng.next() * 20 >= BYSTANDERS.scareAt) takeFright(s, w, f, now, realNow, out);
    else watch(s, w, f, lean, now, realNow, out);
    if (m.stand && f.shots) m.stand.shots = true;
  }
  return joined;
}

/** Does this count as a fight, to anyone looking on? Hunting doesn't. */
function brawl(a: Entity, b: Entity): boolean {
  const animal = (e: Entity) => e.kind === "npc" && !isPerson(e);
  if (animal(b)) return !!b.npc?.owner || (b.npc?.temper === "aggressive" && !animal(a));
  return true;
}

/** Look back over what just happened, and let whoever saw it do something about it. */
export function bystanders(s: AreaState, events: GameEvent[], now: number, realNow: number, moving: Out): Out {
  const out = new Out();
  if (s.area.safe) return out;
  const order = { blow: 0, down: 1, death: 2 };
  let worst: Fight | undefined;
  for (const ev of events) {
    if (!ev.actor || !ev.target || ev.actor === ev.target || !["attack", "miss", "knockout", "death"].includes(ev.type)) continue;
    const a = s.get(ev.actor), b = s.get(ev.target) ?? s.get(ev.data?.corpse as string | undefined);
    if (!a?.stats || !b || a.loc.area !== s.area.id) continue;
    const what = ev.type === "death" ? "death" : ev.type === "knockout" ? "down" : "blow";
    if (what === "death" ? !personDied(b, ev) : !b.stats || !brawl(a, b)) continue;
    const shots = ev.data?.style === "shoot" || !!worst?.shots;
    if (!worst || order[what] >= order[worst.what]) worst = { a, b, blames: what === "death" ? a : whoStarted(s, a, b, now), shots, what };
    else worst.shots = shots;
  }
  if (!worst) return out;
  // Whoever has already left in this same breath can't do anything about it.
  out.transfers.push(...moving.transfers);
  const already = out.transfers.length;
  react(s, worst, now, realNow, out);
  out.transfers.splice(0, already);
  return out;
}

/** Somebody was killed, and not somebody who'd have robbed the rest of them: nobody runs from a dead raider. */
const personDied = (corpse: Entity, ev: GameEvent) => ev.data?.cause === "killed" && !/^the carcass /.test(corpse.name)
  && TEMPLATES[ev.data.template as string]?.npc?.temper !== "aggressive";

/** Shouting for help with somebody after you: anyone who might have stayed out of it thinks again. */
export function callForHelp(s: AreaState, me: Entity, now: number, realNow: number): Out {
  const out = new Out();
  if (s.area.safe || !up(me, now)) return out;
  const last = me.attrs?.calledAt as number | undefined;
  if (last !== undefined && now >= last && now - last < BYSTANDERS.callEvery * MINUTE) return out;
  const foe = opponents(s, me, now).find((e) => e.attrs?.target === me.id || e.player?.combatTarget?.id === me.id);
  if (!foe) return out;
  (me.attrs ??= {}).calledAt = now;
  s.touch(me);
  const blames = whoStarted(s, foe, me, now);
  react(s, { a: foe, b: me, blames, shots: false, what: "blow" }, now, realNow, out,
    { by: me.id, extra: BYSTANDERS.asked + 3 * (mod(me.stats?.wits ?? 10) + skillPower(s, me, "persuasion")) });
  return out;
}

/** When it has been quiet a little while, people come out and get on with things. */
export function settleDown(s: AreaState, now: number): Out {
  const out = new Out();
  const minded = s.here().filter((e) => e.kind === "npc" && standOf(e));
  if (!minded.length) return out;
  const on = fightOn(s, now);
  let said = false;
  for (const w of minded) {
    const m = w.npc!.mind!, st = m.stand!;
    if (now - st.at < BYSTANDERS.calm * MINUTE && now >= st.at) continue;
    if (on && now - st.at < BYSTANDERS.minded * MINUTE) continue;
    if (inFight(s, w, now)) continue;
    delete m.stand;
    s.touch(w);
    if (st.as === "hide") leaveCover(s, w);
    // Long over: they got up again while nobody was here to see.
    if (said || now - st.at > 2 * BYSTANDERS.minded * MINUTE || !up(w, now)) continue;
    const friend = st.with ? s.get(st.with) : undefined;
    if (st.as === "hide") {
      said = true;
      out.room(`${capitalize(w.name)} ${varyLine(s, w, "fight:over", [st.behind ? `looks out from behind ${st.behind}, and then comes the rest of the way` : "gets up, and brushes themselves down", "comes out slowly, looking at everybody's hands"])}.`);
    } else if (st.as === "join" && friend?.player && friend.loc.area === s.area.id && isAwake(friend, now)) {
      said = true;
      const line = varyLine(s, w, "fight:after", ["\"You in one piece?\"", "\"Well. That's that.\"", "\"You'd have done the same.\""]);
      out.to(friend.id, `${capitalize(w.name)} looks you over. ${line}`).room(`${capitalize(w.name)} looks ${friend.name} over. ${line}`, friend.id);
    }
  }
  return out;
}

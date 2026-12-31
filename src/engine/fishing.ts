import { tideLine, tideFishingBonus } from "./tides";
/**
 * A server-owned cast, bite and landing loop. The page plays the fight by itself from `FishingFight`,
 * so a move shows at once; every move still comes here, and what this decides is what happened.
 */
import { atHand } from "./carry";
import { findWith, qualityOf } from "./capabilities";
import { HOUR, MINUTE } from "./config";
import { conditions } from "./conditions";
import { recordActivity } from "./idle";
import { practice, skillBonus } from "./progression";
import { mod } from "./rng";
import { fishingHabitat, fishingWater, HABITAT_NAMES, speciesFor, type FishingWater } from "./fishing-habitat";
import { fishingProse } from "./fishing-prose";
export { fishingWater } from "./fishing-habitat";
import { Out, isAlive, isAwake, newId, type AreaState } from "./state";
import { onJourney } from "./trips";
import type { Entity } from "./types";

type Phase = "waiting" | "bite" | "hooked" | "landed" | "done";
type Pull = "running" | "turning" | "tiring";
export interface FishingCatch { name: string; lengthCm: number; waters: FishingWater; place: string; species?: string; description?: string; }
export interface FishingSession {
  id: string; revision: number; area: string; gear: string; phase: Phase; cast: "near" | "deep";
  biteAt: number; until: number; readyAt: number; willBite: boolean;
  /** A quiet cast keeps checking until this real-time limit. Optional for saved older casts. */
  waitUntil?: number; empty?: boolean;
  tension: number; progress: number; pull: Pull; note: string; catch: FishingCatch;
  /** What the fish does after this, rolled early so the page needn't ask after each move. Unset on older saved casts. */
  ahead?: Pull[];
}
type Move = "reel" | "steady" | "ease";
/** Everything the page needs to play out a fight move without waiting: sent from the bite on. */
export interface FishingFight {
  pull: Pull; ahead: Pull[]; cues: Record<Pull, string>;
  moves: Record<Move, { progress: number; tension: Record<Pull, number> }>;
  beatMs: number; limitMs: number; actions: { id: Move; label: string; hint: string }[];
}
interface FishingLog { kept: number; released: number; bestCm: number }
export interface FishingView {
  area: string; place: string; open: boolean; serverNow: number; stage: Phase | "ready";
  session?: string; revision: number; gear?: string; habitat: string; cast?: "near" | "deep"; water: string; conditions: string;
  note: string; cue: string; tension: number; progress: number; waitMs: number; actionWaitMs: number;
  deadlineMs: number; cooldownMs: number; /** Nothing but that keeps them from casting. */ cooling?: true; blocked?: string; catch?: FishingCatch; record?: FishingLog;
  actions: { id: string; label: string; hint: string; command: string; enabled: boolean }[];
  fight?: FishingFight;
}
export const fishingSession = (p: Entity): FishingSession | undefined => p.attrs?.fishing as FishingSession | undefined;
export const activeFishing = (p: Entity): boolean => !!fishingSession(p) && fishingSession(p)!.phase !== "done";

const gearOf = (s: AreaState, p: Entity) => findWith(atHand(s, p), "fishing");
export function fishingPressure(s: AreaState, now: number): number {
  const stock = s.fishery;
  return Math.max(0, Math.min(6, (stock?.pressure ?? 0) - Math.max(0, now - (stock?.at ?? now)) / HOUR));
}
export function noteFishTaken(s: AreaState, now: number): void {
  s.fishery = { pressure: Math.min(6, fishingPressure(s, now) + 1), at: now };
}
export function fishingBlocked(s: AreaState, p: Entity, now: number): string | undefined {
  if (p.loc.area !== s.area.id || p.attrs?.afar || onJourney(s, p)) return "Stop at the water before casting.";
  if (!isAlive(p) || !isAwake(p, now) || p.conditions?.bound) return "You can't handle a line right now.";
  if (p.conditions?.resting === "sleep") return "Wake up before handling the fishing line.";
  if (!fishingWater(s.area) || !speciesFor(s.area).length) return "There's no water suitable for fishing here. Look for a river, lake or shore.";
  if (s.ground?.ice && (s.weather?.tempC ?? 0) <= 0) return "The water's edge is iced over. You can't cast here just now.";
  const target = s.get(p.player?.combatTarget?.id);
  if (s.here().some(e => e.id !== p.id && isAlive(e) && (e.attrs?.target === p.id || e.player?.combatTarget?.id === p.id))
    || target && isAlive(target)) return "Deal with the fight before fishing.";
}
const cooldown = (s: AreaState, p: Entity, now: number) => {
  const last = (p.attrs?.fished as Record<string, number> | undefined)?.[s.area.id];
  return last === undefined ? 0 : Math.max(0, last + s.config.fishing.cooldownMinutes * MINUTE - now);
};
function end(s: AreaState, p: Entity, f: FishingSession, note: string, out: Out): void {
  f.phase = "done"; f.note = note; f.revision++; s.touch(p); out.to(p.id, note);
}

function biteRoll(s: AreaState, p: Entity, depth: "near" | "deep", now: number): boolean {
  const gear = gearOf(s, p);
  return s.rng.die(20) + mod(p.stats?.wits ?? 10) + skillBonus(s, p, "survival") + (gear ? qualityOf(gear, "fishing") >= 3 ? 8 : 5 : 0)
    + conditions(s, now).fish + (fishingWater(s.area) === "coast" ? tideFishingBonus(s) : 0) - Math.floor(fishingPressure(s, now))
    - (depth === "deep" ? 3 : 0) - ((s.ground?.stream ?? 0) >= 1 ? 4 : 0) >= s.config.fishing.dc;
}

/** Runs on ticks and commands. Idle/disconnected time can lose a bite, never award a fish. */
export function advanceFishing(s: AreaState, now: number, realNow: number, out: Out): void {
  for (const p of s.entities.values()) {
    const f = fishingSession(p);
    if (!f || f.phase === "done") continue;
    const leaving = out.transfers.some(t => t.entity === p.id && t.to !== f.area);
    const blocked = f.area !== s.area.id || leaving ? "You leave the water and draw in the line. Anything on the hook slips free."
      : fishingBlocked(s, p, now);
    if (blocked) { end(s, p, f, blocked, out); continue; }
    if (!atHand(s, p).some(e => e.id === f.gear)) { end(s, p, f, "Your fishing gear is no longer at hand. The cast is over.", out); continue; }
    if (realNow >= f.until) {
      f.empty = f.phase === "waiting" && !f.willBite;
      end(s, p, f, f.phase === "landed" ? "The fish wriggles back into the water while you hesitate." : f.empty ? "The water has stayed quiet for a long while. You reel in the empty line; try another cast when you're ready." : "The line goes slack. The fish is gone.", out); continue;
    }
    if (f.phase === "waiting" && realNow >= f.biteAt) {
      if (!f.willBite) {
        // Never replay missed checks on reconnect or let 'wait' reroll before its deadline.
        f.waitUntil ??= realNow + s.config.fishing.waitSeconds * 1000;
        f.biteAt = realNow + (s.config.fishing.retrySeconds + s.rng.die(8)) * 1000;
        f.willBite = biteRoll(s, p, f.cast, now);
        if (f.willBite) f.catch = catchFor(s, f.cast);
        f.until = f.willBite ? Math.min(f.waitUntil, f.biteAt + s.config.fishing.hookSeconds * 1000) : f.waitUntil;
        f.note = fishingProse(s, p, "wait"); f.revision++; s.touch(p);
        if (p.player?.online) out.to(p.id, f.note);
      }
      else {
        f.phase = "bite"; f.pull = pullOf(s); lookAhead(s, f); f.revision++; f.note = fishingProse(s, p, "bite");
        s.touch(p); out.to(p.id, `${f.note} Use 'fish hook'.`);
      }
    }
  }
}

export function catchFor(s: AreaState, depth: "near" | "deep"): FishingCatch {
  const waters = fishingWater(s.area)!;
  const pool = speciesFor(s.area), species = pool[s.rng.die(pool.length) - 1];
  if (!species) throw new Error(`No fishing habitat at ${s.area.id}`);
  const span = species.max - species.min;
  const low = species.min + (depth === "deep" ? Math.floor(span * 0.4) : 0), high = depth === "deep" ? species.max : species.min + Math.floor(span * 0.65);
  const lengthCm = low + s.rng.die(high - low + 1) - 1;
  const size = lengthCm >= species.min + span * 0.75 ? "large " : lengthCm <= species.min + span * 0.25 ? "small " : "";
  return { name: `a ${size}${species.name}`, lengthCm, waters, place: s.area.name, species: species.id, description: species.marks };
}
/** Keep the ordinary fish ingredient, but preserve the actual species through inventory and trade. */
export function giveCaughtFish(s: AreaState, p: Entity, caught: FishingCatch, now: number): Entity {
  const fish = s.give(p, "fish", now);
  fish.name = caught.name; fish.desc = `${caught.description ? `${caught.description} ` : ""}${caught.lengthCm} cm from ${caught.place}. Freshly caught; better cooked.`;
  fish.keywords = [...new Set(["fish", ...caught.name.replace(/^a (?:small |large )?/, "").toLowerCase().split(" "), caught.name.replace(/^a (?:small |large )?/, "").toLowerCase()])];
  fish.attrs = { ...fish.attrs, catch: { ...caught, at: now } }; s.touch(fish);
  return fish;
}
const pullOf = (s: AreaState): Pull => (["running", "turning", "tiring"] as const)[s.rng.die(3) - 1]!;
/** How many of the fish's turns are settled in advance: the page can run this many moves ahead of a slow connection. */
const AHEAD = 8;
/** Moves the page made on its own clock may arrive bunched together. Over a fight they still can't outrun the clock. */
const BUNCHED_MS = 3000;
function lookAhead(s: AreaState, f: FishingSession): void {
  f.ahead ??= [];
  while (f.ahead.length < AHEAD) f.ahead.push(pullOf(s));
}
/** What each move does, by what the fish is doing. The page works from this same table. */
function movesFor(f: FishingSession): FishingFight["moves"] {
  const deep = f.cast === "deep" ? 4 : 0;
  return {
    reel: { progress: 24, tension: { running: 26 + deep, turning: 14 + deep, tiring: 6 + deep } },
    steady: { progress: 11, tension: { running: 9, turning: -6, tiring: -10 } },
    ease: { progress: -6, tension: { running: -25, turning: -25, tiring: -25 } },
  };
}
const PULL_CUES: Record<Pull, string> = { running: "Running — pressure rising", turning: "Turning — work the line", tiring: "Tiring — gain some ground" };
const FIGHT_ACTIONS: FishingFight["actions"] = [
  { id: "reel", label: "Reel in", hint: "Gain line, but add tension. A running fish pulls hardest. Hold to keep reeling." },
  { id: "steady", label: "Hold steady", hint: "Make slower progress; a tired fish can leave too much slack." },
  { id: "ease", label: "Ease off", hint: "Lower tension at the cost of progress. Too much slack loses the fish." },
];
/** Milliseconds until something next happens to a line in the water, so a strike isn't kept waiting for the next tick. */
export function nextStrike(s: AreaState, realNow: number): number | undefined {
  const due = s.onlinePlayers().flatMap(p => {
    const f = fishingSession(p);
    return f?.phase === "waiting" && f.area === s.area.id ? [f.biteAt - realNow] : [];
  });
  return due.length ? Math.max(0, Math.min(...due)) : undefined;
}
const cueFor = (f: FishingSession | undefined) => !f || f.phase === "done" ? "Choose a cast" : f.phase === "waiting" ? "Watching the float"
  : f.phase === "bite" ? "Bite — set the hook" : f.phase === "landed" ? "Landed — keep or release"
  : PULL_CUES[f.pull];

export function fishingView(s: AreaState, p: Entity, now: number, realNow = now): FishingView | undefined {
  const water = fishingWater(s.area), f = fishingSession(p);
  if (!water) return;
  const block = fishingBlocked(s, p, now), gear = gearOf(s, p), waiting = cooldown(s, p, now);
  const current = f?.area === s.area.id ? f : undefined, phase = current?.phase ?? "ready";
  const active = !!current && phase !== "done", ready = !block;
  const canRecast = current && (phase === "waiting" || phase === "done" && current.empty);
  const castBlocked = block ?? (!gear ? "Bring fishing gear: 'craft line' makes a simple handline." : waiting && !canRecast ? "The fish here have gone quiet. Give it a little while." : (p.needs?.energy ?? 100) < s.config.fishing.energyCost ? "Rest a little before casting." : undefined);
  const cooling = !active && !block && !!gear && waiting > 0 && !canRecast && (p.needs?.energy ?? 100) >= s.config.fishing.energyCost;
  const actions: FishingView["actions"] = [];
  const action = (id: string, label: string, hint: string, enabled = ready) => actions.push({ id, label, hint, enabled,
    command: current && active ? `fish @${current.id}:${current.revision} ${id}` : `fish ${id}` });
  if (!active) for (const [id, label, hint] of [["near", "Cast nearby", "A gentler cast; smaller fish, less strain."], ["deep", "Cast farther", "Larger fish are possible, but bites are less certain and the fight is harder."]]) {
    actions.push({ id: id!, label: label!, hint: hint!, enabled: !castBlocked, command: `fish cast ${id} @${encodeURIComponent(s.area.id)}` });
  }
  if (phase === "waiting") {
    action("wait", "Wait for a strike", "Leave the line out. Quiet water can produce a later bite without another cast.");
    action("reel", "Reel in", "Bring the empty hook back; the panel stays open.");
    action("recast", "Recast", "Reel in and cast again at the same distance. Costs a little energy.", !castBlocked);
  }
  if (phase === "bite") action("hook", "Set hook", "Lift the line while the float is under.");
  if (phase === "hooked") for (const a of FIGHT_ACTIONS) action(a.id, a.label, a.hint);
  if (phase === "landed") { action("keep", "Keep catch", "Put this fish in your pack; it works in ordinary fish recipes."); action("release", "Release", "Return it to the water; it counts in your fishing record."); }
  const pressure = fishingPressure(s, now), sky = s.weather;
  return { area: s.area.id, place: s.area.name, open: !!p.attrs?.fishingOpen, serverNow: realNow, stage: phase,
    session: current?.id, revision: current?.revision ?? 0, gear: gear?.name, habitat: fishingHabitat(s.area)!, cast: active ? current!.cast : undefined,
    water: `${HABITAT_NAMES[fishingHabitat(s.area)!]} · ${pressure >= 3 ? "fish disturbed" : pressure >= 1 ? "recently fished" : "water settled"}`,
    conditions: [sky ? `${sky.condition} · ${Math.round(sky.windKph)} km/h wind` : "Watch the water for a bite.", tideLine(s)].filter(Boolean).join(" "),
    note: current?.note ?? "Cast nearby for an easier fight, or farther out for a larger catch. You can sit and rest while watching the line; a quiet cast may draw a later strike.",
    cue: cueFor(current), tension: current?.tension ?? 0, progress: current?.progress ?? 0,
    waitMs: phase === "waiting" ? Math.max(0, current!.biteAt - realNow) : 0,
    actionWaitMs: active ? Math.max(0, current!.readyAt - realNow) : 0,
    deadlineMs: active ? Math.max(0, current!.until - realNow) : 0,
    cooldownMs: canRecast ? 0 : waiting / s.config.time.scale, cooling: cooling || undefined, blocked: active ? block : castBlocked,
    catch: phase === "landed" ? current!.catch : undefined, record: p.attrs?.fishingLog as FishingLog | undefined, actions,
    ...(current && (phase === "bite" || phase === "hooked") ? { fight: { pull: current.pull, ahead: [...(current.ahead ?? [])], cues: PULL_CUES, moves: movesFor(current),
      beatMs: s.config.fishing.actionSeconds * 1000, limitMs: s.config.fishing.fightSeconds * 1000, actions: FIGHT_ACTIONS } } : {}) };
}

export function fishingCommand(s: AreaState, p: Entity, args: string, now: number, realNow: number): Out {
  const out = new Out(); advanceFishing(s, now, realNow, out);
  let q = args.trim().toLowerCase(), token: { id: string; revision: number } | undefined;
  const match = /^@([^:\s]+):(\d+)\s+(.+)$/.exec(q);
  if (match) { token = { id: match[1]!, revision: Number(match[2]) }; q = match[3]!; }
  const f = fishingSession(p);
  const isMove = q === "reel" || q === "steady" || q === "ease";
  // The panel shows its own moves as they're made, so the story only tells how the fight comes out.
  const fromPanel = !!token;
  if (token && (!f || token.id !== f.id || token.revision !== f.revision)) {
    return isMove && f?.phase !== "waiting" ? out : out.to(p.id, "That fishing action is out of date. Check the line again.");
  }
  if (["stop", "close", "cancel"].includes(q)) {
    if (f && f.phase !== "done") end(s, p, f, "You draw in the line and let anything on it slip free.", out);
    (p.attrs ??= {}).fishingOpen = false; s.touch(p); return out;
  }
  const block = fishingBlocked(s, p, now);
  if (block) return out.to(p.id, block);
  (p.attrs ??= {}).fishingOpen = true; s.touch(p);
  if (["spot", "status", "wait", ""].includes(q)) {
    recordActivity(s, p, now, true);
    const v = fishingView(s, p, now, realNow)!;
    return out.to(p.id, `${v.place} — ${v.water}. ${v.note}\n${v.actions.map(a => `'fish ${["near", "deep"].includes(a.id) ? `cast ${a.id}` : a.id}' — ${a.label}`).join("; ")}. 'fish stop' to put the line away.`);
  }
  const cast = /^(cast|recast)(?:\s+(near|deep))?(?:\s+@(\S+))?$/.exec(q);
  if (cast) {
    if (cast[3] && cast[3] !== encodeURIComponent(s.area.id).toLowerCase()) return out.to(p.id, "You've moved away from that fishing spot.");
    if (activeFishing(p) && (cast[1] !== "recast" || f?.phase !== "waiting")) return out.to(p.id, "Your line is already out. Finish this cast, 'fish reel' to retrieve it, or 'fish recast' while waiting.");
    if (f?.area === s.area.id && realNow < f.readyAt) return out.to(p.id, "Let the line settle before your next move.");
    const gear = gearOf(s, p), v = fishingView(s, p, now, realNow)!;
    if (v.blocked) return out.to(p.id, v.blocked);
    const depth = cast[2] === "deep" || !cast[2] && cast[1] === "recast" && f?.cast === "deep" ? "deep" : "near";
    const willBite = biteRoll(s, p, depth, now);
    const biteAt = realNow + (s.config.fishing.biteSeconds + s.rng.die(5)) * 1000;
    const waitUntil = realNow + s.config.fishing.waitSeconds * 1000;
    const session: FishingSession = { id: newId("cast"), revision: 0, area: s.area.id, gear: gear!.id, phase: "waiting", cast: depth,
      biteAt, waitUntil, until: willBite ? biteAt + s.config.fishing.hookSeconds * 1000 : waitUntil, readyAt: realNow + s.config.fishing.actionSeconds * 1000, willBite,
      tension: depth === "deep" ? 45 : 35, progress: 0, pull: "turning", note: fishingProse(s, p, "cast", depth === "deep"), catch: catchFor(s, depth) };
    p.attrs.fishing = session;
    ((p.attrs.fished ??= {}) as Record<string, number>)[s.area.id] = now;
    if (p.needs) p.needs.energy = (p.needs.energy ?? 100) - s.config.fishing.energyCost;
    recordActivity(s, p, now); s.touch(p);
    return out.to(p.id, `${session.note} Watch for a bite; 'fish hook' when it dips.`).room(`${p.name} casts a fishing line and settles in to watch the water.`, p.id);
  }
  if (!f || f.phase === "done") return out.to(p.id, "Cast a line first: 'fish cast near' or 'fish cast deep'.");
  if (realNow < f.readyAt - (fromPanel && isMove && f.phase === "hooked" ? BUNCHED_MS : 0)) return out.to(p.id, "Let the line settle before your next move.");
  if (q === "reel" && f.phase === "waiting") {
    f.empty = true; f.readyAt = realNow + s.config.fishing.actionSeconds * 1000;
    end(s, p, f, fishingProse(s, p, "empty"), out); return out;
  }
  if (q === "hook") {
    if (f.phase !== "bite") return out.to(p.id, f.phase === "waiting" ? "The float hasn't dipped yet. Wait for a bite." : "The hook is already set.");
    f.phase = "hooked"; f.revision++; lookAhead(s, f); f.until = realNow + s.config.fishing.fightSeconds * 1000;
    f.note = `${fishingProse(s, p, "hook")} Keep the line between slack and breaking point.`; s.touch(p);
    if (fromPanel) return out;
    return out.to(p.id, `${f.note} ${cueFor(f)}. 'fish reel', 'fish steady', or 'fish ease'.`);
  }
  if (["reel", "steady", "ease"].includes(q)) {
    if (f.phase !== "hooked") return out.to(p.id, "Wait for a bite and set the hook first.");
    const move = movesFor(f)[q as Move];
    f.progress = Math.max(0, f.progress + move.progress); f.tension += move.tension[f.pull];
    f.revision++; f.readyAt = Math.max(realNow, f.readyAt) + s.config.fishing.actionSeconds * 1000; recordActivity(s, p, now); s.touch(p);
    if (f.tension >= 100 || f.tension <= 0) {
      practice(s, p, "survival", now, out, false);
      end(s, p, f, f.tension >= 100 ? "The fish tears free under the strain. The line springs back, empty." : "Too much slack. The fish shakes the hook and disappears.", out); return out;
    }
    if (f.progress >= 100) {
      f.progress = 100; f.phase = "landed"; f.until = realNow + 120_000; f.readyAt = realNow;
      f.note = `You bring ${f.catch.name} to hand — ${f.catch.lengthCm} cm. ${f.catch.description ? `${f.catch.description} ` : ""}Keep it, or release it?`;
      return out.to(p.id, `${f.note} 'fish keep' or 'fish release'.`);
    }
    lookAhead(s, f); f.pull = f.ahead!.shift()!; lookAhead(s, f);
    const felt = fishingProse(s, p, q as Move);
    if (fromPanel) { f.note = felt; return out; } // the panel has the cue already
    f.note = `${felt} ${cueFor(f)}.`;
    return out.to(p.id, `${f.note} Tension ${f.tension}/100; progress ${f.progress}/100.`);
  }
  if (["keep", "release"].includes(q)) {
    if (f.phase !== "landed") return out.to(p.id, "Bring the fish to hand first.");
    const log = (p.attrs.fishingLog ??= { kept: 0, released: 0, bestCm: 0 }) as FishingLog;
    log.bestCm = Math.max(log.bestCm, f.catch.lengthCm);
    if (q === "keep") {
      log.kept++; noteFishTaken(s, now);
      const fish = giveCaughtFish(s, p, f.catch, now);
      out.event({ type: "take", at: now, actor: p.id, target: fish.id, text: `${p.name} caught ${fish.name}`, data: { action: "fish", lengthCm: f.catch.lengthCm } });
    } else log.released++;
    practice(s, p, "survival", now, out);
    end(s, p, f, q === "keep" ? `You keep ${f.catch.name} (${f.catch.lengthCm} cm). It's in your pack.` : `You lower ${f.catch.name} into the water. One flick of its tail, and it's gone.`, out);
    return out;
  }
  return out.to(p.id, "Fishing: 'fish cast near', 'fish cast deep', 'fish wait', 'fish reel', 'fish recast', 'fish hook', 'fish steady', 'fish ease', 'fish keep', 'fish release', or 'fish stop'.");
}

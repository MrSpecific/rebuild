import { protectedPickup } from "./loot";
import { inBattle } from "./battles";
import { cancelCompression } from "./bleeding";
import { needsUrination } from "./urination";
/**
 * NPC minds: personality, drives, mood and goals, so NPCs act on their own.
 *
 * Cheap by design: an NPC only thinks during an area tick (which only runs while players are
 * there), at most every config.minds.thinkEveryMs, and drives are updated lazily from elapsed
 * game time. Each thought scores the goals its role allows, keeps the current goal unless a new
 * one is clearly better, and takes one small step (move, pick something up, eat, chat, rest).
 * Everything it does is an ordinary message and event, so players see it and the area remembers.
 *
 * The game master reads describeMind() and nudges NPCs with setGoal() and feel().
 */
import { outnumbered } from "./bystanders";
import { waiting } from "./deals";
import { barrierOn, mayPass } from "./building";
import { HOUR, MINUTE } from "./config";
import { attitudeOf, moralsOf, rememberConversation } from "./relationships";
import { exitOpen } from "./interact";
import { setOff, stillLeaving, talkingTo } from "./leaving";
import { attack } from "./combat";
import { t } from "./markup";
import { ambientAction, varyLine } from "./narration";
import { personText } from "./pronouns";
import { npcConversation } from "./npc-conversations";
import { cancelNpcFood, npcFoodPlan, provisionNpc, readyNpcFood } from "./npc-provisions";
import { consumePortions, portionCount } from "./portions";
import { recordWildlifeSign } from "./wildlife";
import { beginConcealment, canSee, checkObservers, concealed } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import type { Entity, Exit, Goal, GoalKind, Mind, Personality } from "./types";

export const GOALS: GoalKind[] = ["idle", "wander", "patrol", "scavenge", "eat", "rest", "flee", "hunt", "trade", "socialize", "follow", "go_home"];

export interface Profile {
  personality: Personality;
  roams: boolean;
  goals: GoalKind[];
}

/** Behaviour by role. Templates can override with npc.personality, npc.roams and npc.idle. */
export const PROFILES: Record<string, Profile> = {
  raider: {
    personality: { bravery: 0.7, greed: 0.8, sociability: 0.6, wanderlust: 0.5, aggression: 0.8, baseMood: -10 },
    roams: true, goals: ["idle", "patrol", "scavenge", "follow", "rest", "flee", "eat", "go_home"],
  },
  survivor: {
    personality: { bravery: 0.3, greed: 0.4, sociability: 0.7, wanderlust: 0.4, aggression: 0.1, baseMood: 0 },
    roams: true, goals: ["idle", "wander", "scavenge", "socialize", "rest", "flee", "eat", "go_home"],
  },
  trader: {
    personality: { bravery: 0.4, greed: 0.9, sociability: 0.8, wanderlust: 0.6, aggression: 0.1, baseMood: 20 },
    roams: true, goals: ["idle", "trade", "wander", "socialize", "rest", "flee", "eat", "go_home"],
  },
  guard: {
    personality: { bravery: 0.9, greed: 0.2, sociability: 0.5, wanderlust: 0, aggression: 0.4, baseMood: 10 },
    roams: false, goals: ["idle", "socialize", "rest", "eat"],
  },
  predator: {
    personality: { bravery: 0.6, greed: 0.2, sociability: 0.5, wanderlust: 0.3, aggression: 0.7, baseMood: -20 },
    roams: true, goals: ["idle", "hunt", "wander", "follow", "rest", "flee", "eat", "go_home"],
  },
  prey: {
    personality: { bravery: 0.1, greed: 0, sociability: 0.3, wanderlust: 0, aggression: 0, baseMood: 0 },
    roams: false, goals: ["idle", "eat", "rest", "flee"],
  },
  livestock: {
    personality: { bravery: 0.1, greed: 0, sociability: 0.5, wanderlust: 0, aggression: 0, baseMood: 10 },
    roams: false, goals: ["idle", "eat", "rest"],
  },
};

const DEFAULT_PROFILE = PROFILES.survivor!;

/** Things people say or do when idle, by role (templates can add their own with npc.idle). */
const IDLE: Record<string, string[]> = {
  raider: ["spits on the ground", "studies a fresh scrape on {their} knuckles", "laughs at something only {subject} heard", "eyes your pack", "rolls {their} shoulders", "scans the way in"],
  survivor: ["hums tunelessly", "checks {their} boots for holes", "rubs a tired shoulder", "reties a stubborn bootlace", "brushes dust from a sleeve", "pauses to listen"],
  trader: ["rearranges {their} wares", "polishes a tin can until it shines", "checks a price scratched on a label", "straightens a leaning pile of goods", "counts stock under {their} breath", "folds a scrap of wrapping paper"],
  guard: ["watches the approach", "shifts {their} weight from one foot to the other", "adjusts {their} armband", "checks the way behind {object}", "works a stiff shoulder", "tilts {their} head toward a distant sound"],
  predator: ["sniffs the air", "growls low", "circles restlessly", "goes still, listening", "tests a scent near the ground", "shakes dust from its coat"],
  prey: ["nibbles at weeds", "freezes, ears up", "grooms itself", "sniffs the ground", "takes a few cautious steps", "looks up sharply, then settles"],
  livestock: ["pecks at the dirt", "clucks contentedly", "fluffs up", "scratches at the ground", "tilts its head to inspect a speck", "shakes out its feathers"],
};

const SOCIAL_PLAYER = ["nods to {other}", "raises a hand in greeting to {other}", "gives {other} a brief, tired smile", "asks {other} how the road has been", "remarks to {other} that it's good to have company", "offers {other} a few words of encouragement"];
const TRADE_CALLS = [
  "calls out, \"I've got supplies to trade. Come and have a look.\"",
  "says, \"You're welcome to look through the stock before you move on.\"",
  "calls out, \"Buying salvage. Selling supplies. We can work something out.\"",
  "waves toward the stock. \"Something useful for the road?\"",
];

const GOAL_SAYS: Partial<Record<GoalKind, string[]>> = {
  patrol: ["\"Making my rounds. I can talk for a moment.\"", "\"Keeping an eye on the approaches. It's my turn on watch.\"", "\"Checking whether anything has changed since I last came through.\""],
  scavenge: ["\"Looking for anything worth keeping.\"", "\"Someone always misses something on the first pass.\""],
  wander: ["\"Thinking of moving on. I haven't settled on a direction yet.\"", "\"Taking a walk to see what's nearby.\"", "\"I've been here a while. I'd like a change of scene.\""],
  trade: ["\"Trading supplies. You're welcome to look through the stock.\"", "\"Looking for buyers, and anything useful I can trade for.\"", "\"Selling what I've brought. Did you have something in mind?\""],
  rest: ["\"Taking a break before I do anything else.\"", "\"Just getting my breath back.\"", "\"Resting for a little while. I needed a quiet moment.\""],
  eat: ["\"Could use something to eat.\"", "\"Let me get a mouthful first.\""],
  go_home: ["\"Heading back to where I'm staying.\"", "\"Time I made my way back.\"", "\"I've been away long enough. I'm ready to go home.\""],
  socialize: ["\"I felt like some company. It's good to stop and talk.\"", "\"Catching up with people while I have the chance.\"", "\"Taking a little time to talk. How are you holding up?\""],
  flee: ["\"Not now! Not here!\"", "\"We need to get away from this.\""],
};

export function profileOf(npc: Entity): Profile {
  const base = PROFILES[npc.npc?.role ?? ""] ?? DEFAULT_PROFILE;
  return {
    personality: { ...base.personality, ...npc.npc?.personality },
    roams: npc.npc?.roams ?? base.roams,
    goals: base.goals,
  };
}

function homeOf(npc: Entity, state: AreaState): string {
  const sp = npc.npc?.spawnedBy;
  return sp ? sp.split(":")[0]! : state.area.id;
}

export function ensureMind(state: AreaState, npc: Entity, now: number): Mind {
  const n = npc.npc!;
  if (!n.mind) {
    const p = profileOf(npc).personality;
    n.mind = { mood: p.baseMood, fear: 0, hunger: 20, boredom: Math.round(state.rng.next() * 40), home: homeOf(npc, state), trail: [], updatedAt: now };
    state.touch(npc);
  }
  return n.mind;
}

/** Drives drift with game time: hunger and boredom rise, fear fades, mood returns to normal. */
export function updateDrives(state: AreaState, npc: Entity, now: number): void {
  const m = ensureMind(state, npc, now);
  const cfg = state.config.minds;
  const p = profileOf(npc).personality;
  const hours = Math.max(0, (now - (m.updatedAt ?? now)) / HOUR);
  if (hours <= 0) return;
  m.hunger = clamp(m.hunger + cfg.hungerPerHour * hours, 0, 100);
  m.boredom = clamp(m.boredom + cfg.boredomPerHour * hours * (0.3 + p.wanderlust), 0, 100);
  m.fear = clamp(m.fear - cfg.fearDecayPerHour * hours, 0, 100);
  const pull = cfg.moodRecoverPerHour * hours;
  m.mood = m.mood > p.baseMood ? Math.max(p.baseMood, m.mood - pull) : Math.min(p.baseMood, m.mood + pull);
  m.updatedAt = now;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

/** Shift an NPC's mood (and remember why). Used by the engine and the game master. */
export function feel(state: AreaState, npc: Entity, delta: number, why: string, now: number): void {
  if (!npc.npc) return;
  const m = ensureMind(state, npc, now);
  m.mood = clamp(Math.round(m.mood + delta), -100, 100);
  m.memories = [...(m.memories ?? []), { at: now, text: why, delta }].slice(-5);
  state.touch(npc);
}

/** Called when an NPC is hit: mood drops, fear rises (less for the brave). */
export function onHurt(state: AreaState, npc: Entity, by: Entity, now: number): void {
  if (!npc.npc) return;
  const m = ensureMind(state, npc, now);
  const p = profileOf(npc).personality;
  m.fear = clamp(m.fear + state.config.minds.fearPerHit * (1.2 - p.bravery), 0, 100);
  feel(state, npc, state.config.minds.moodHurt, `hurt by ${by.name}`, now);
}

/** Called when an NPC dies: others of its kind here take it badly. */
export function onDeath(state: AreaState, dead: Entity, now: number): void {
  for (const o of state.here()) {
    if (o.id === dead.id || o.kind !== "npc" || !isAlive(o) || !o.npc) continue;
    if (o.npc.role !== dead.npc?.role) continue;
    const m = ensureMind(state, o, now);
    m.fear = clamp(m.fear + 20 * (1.2 - profileOf(o).personality.bravery), 0, 100);
    feel(state, o, state.config.minds.moodAllyDied, `saw ${dead.name} die`, now);
  }
}

export function moodWord(mood: number): string {
  if (mood <= -60) return "furious";
  if (mood <= -25) return "sullen";
  if (mood < -5) return "wary";
  if (mood < 15) return "calm";
  if (mood < 50) return "content";
  return "cheerful";
}

/** Set a goal from outside the engine's own choice (game master or admin). Held for `hours` of game time. */
export function setGoal(state: AreaState, npc: Entity, kind: GoalKind, now: number, opts: { target?: string; hours?: number; by?: Goal["by"]; note?: string } = {}): boolean {
  if (!npc.npc) return false;
  const m = ensureMind(state, npc, now);
  m.goal = { kind, target: opts.target, since: now, until: opts.hours ? now + opts.hours * HOUR : undefined, by: opts.by ?? "engine", note: opts.note };
  state.touch(npc);
  return true;
}

/** A compact, readable summary for admins and the game master. */
export function describeMind(state: AreaState, npc: Entity, now: number): Record<string, unknown> {
  const m = ensureMind(state, npc, now);
  updateDrives(state, npc, now);
  return {
    id: npc.id, name: npc.name, role: npc.npc?.role, mood: Math.round(m.mood), feels: moodWord(m.mood),
    fear: Math.round(m.fear), hunger: Math.round(m.hunger), boredom: Math.round(m.boredom),
    goal: m.goal ? `${m.goal.kind}${m.goal.target ? ` → ${m.goal.target}` : ""}${m.goal.by && m.goal.by !== "engine" ? ` (set by ${m.goal.by})` : ""}` : "none",
    home: m.home, trail: m.trail ?? [], personality: profileOf(npc).personality,
    moralCode: moralsOf(npc), relationships: m.relationships ?? {}, reaction: m.reaction, stand: m.stand,
    memories: (m.memories ?? []).map((x) => `${x.text} (${x.delta > 0 ? "+" : ""}${x.delta})`),
  };
}

/** What someone says they're up to just now. */
export function doingLine(state: AreaState, npc: Entity, now: number): string | undefined {
  if (!npc.npc || !isPerson(npc)) return undefined;
  const m = ensureMind(state, npc, now);
  const options = m.goal ? GOAL_SAYS[m.goal.kind] : undefined;
  return options ? varyLine(state, npc, `goal:${m.goal!.kind}`, options) : undefined;
}

function isPerson(npc: Entity): boolean {
  return ["raider", "survivor", "trader", "guard"].includes(npc.npc?.role ?? "");
}

// ---------------------------------------------------------------------------
// Thinking

interface Seen {
  hpFrac: number;
  /** How many more are after them than are with them. */
  outnumbered: number;
  threatened: boolean;
  food?: Entity;
  provisions?: ReturnType<typeof npcFoodPlan>;
  loot?: Entity;
  prey?: Entity;
  leader?: Entity;
  company: Entity[];
  playersHere: number;
  atHome: boolean;
  trail: number;
  canMove: boolean;
  promised: boolean;
}

function look(state: AreaState, npc: Entity, now: number): Seen {
  const m = npc.npc!.mind!;
  const prof = profileOf(npc);
  const here = state.here().filter((e) => e.id !== npc.id && canSee(state, npc, e, now));
  const awake = (e: Entity) => isAlive(e) && isAwake(e, now);
  const hp = npc.stats ? npc.stats.hp / npc.stats.maxHp : 1;
  const threatened = here.some((e) => awake(e) && e.attrs?.target === npc.id) ||
    (prof.personality.bravery < 0.5 && here.some((e) => e.kind === "npc" && awake(e) && attitudeOf(e, npc) === "hostile" && e.npc?.role !== npc.npc?.role && !e.conditions?.bound));
  const person = isPerson(npc);
  const food = state.held(npc.id).find(i => person ? readyNpcFood(i) : i.food && portionCount(i) > 0);
  const provisions = person && !food && m.hunger > 40 && !threatened ? npcFoodPlan(state, npc, now) : undefined;
  const loot = here.find((e) => e.kind === "item" && !e.fixed && !e.container && (e.item?.weight ?? 1) <= 10 && !e.attrs?.yields && !protectedPickup(state, e, now));
  const prey = npc.npc?.role === "predator" ? here.find((e) => e.kind === "npc" && awake(e) && e.npc?.role === "prey") : undefined;
  const leader = here.find((e) => e.kind === "npc" && awake(e) && !e.conditions?.bound && e.npc?.template === npc.npc?.template &&
    e.id < npc.id && e.npc?.mind?.goal?.kind !== "follow" && profileOf(e).roams);
  const company = here.filter((e) => attitudeOf(npc, e) !== "hostile" && awake(e) && (e.kind === "player" ? !!e.player?.online : e.kind === "npc" && isPerson(e) && e.npc?.temper !== "aggressive"));
  const minStay = state.config.minds.minStayMinutes * MINUTE;
  // Someone who's been promised something waits where it was agreed, or makes their way back.
  const promised = waiting(npc, now);
  const holding = !!promised && (promised.area ? promised.area === state.area.id : m.home === state.area.id);
  return {
    hpFrac: hp, outnumbered: outnumbered(state, npc, now), threatened, food, provisions, loot, prey, leader, company,
    playersHere: state.onlinePlayers().filter((p) => p.loc.area === state.area.id && canSee(state, npc, p, now)).length,
    atHome: m.home === state.area.id, trail: m.trail?.length ?? 0, promised: !!promised,
    canMove: prof.roams && !npc.npc?.owner && !holding && now - (m.movedAt ?? -Infinity) >= minStay && exitsFor(state, npc).length > 0,
  };
}

export function exitsFor(state: AreaState, npc: Entity): Exit[] {
  const hostile = npc.npc?.temper === "aggressive";
  // NPCs keep to ordinary ways: no secret passages, locked doors, ferries or long overland roads.
  return state.area.exits.filter((x) => !x.needsPeople && !x.hidden && !x.requires && !x.fare && !x.overland && exitOpen(state, x, npc) && !(hostile && state.neighbourSafe[x.to]));
}

function score(kind: GoalKind, s: Seen, m: Mind, p: Personality, npc: Entity, maxTrail: number): number {
  switch (kind) {
    case "flee": return (m.fear / 100) * (1.2 - p.bravery) + (s.hpFrac < 0.35 ? 0.8 - p.bravery * 0.5 : 0) + (s.threatened ? 0.2 * (1 - p.bravery) : 0)
      + Math.min(2, s.outnumbered) * 0.15;
    case "rest": return s.hpFrac < 0.7 ? (1 - s.hpFrac) * 0.8 : 0.02;
    case "eat": return (s.food || s.provisions || ["prey", "livestock"].includes(npc.npc?.role ?? "")) && m.hunger > 40 ? m.hunger / 100 : 0;
    case "scavenge": return s.loot ? 0.3 + p.greed * 0.5 : (m.hunger > 60 && !s.food ? 0.45 : 0);
    case "wander": return s.canMove && !s.promised ? p.wanderlust * (m.boredom / 100) : 0;
    case "patrol": return s.canMove && !s.promised ? p.aggression * 0.2 + p.wanderlust * (m.boredom / 120) : 0;
    case "hunt": return s.prey ? p.aggression * 0.6 + m.hunger / 200 : 0;
    case "trade": return s.playersHere ? 0.55 : 0;
    case "socialize": return s.company.length ? p.sociability * (0.2 + m.boredom / 200) : 0;
    case "follow": return s.leader && !s.promised && p.sociability > 0.4 ? p.sociability * 0.5 : 0;
    case "go_home": return !s.atHome && s.canMove ? (s.promised ? 0.8 : (s.trail / Math.max(1, maxTrail)) * 0.8) + (s.hpFrac < 0.5 ? 0.3 : 0) : 0;
    case "idle": return 0.15;
  }
}

/** One thought: maybe update the goal, then take one step toward it. */
export function think(state: AreaState, npc: Entity, now: number, realNow: number): Out {
  if (npc.attrs?.presenceUnit) return new Out();
  const out = new Out();
  const cfg = state.config.minds;
  if (!cfg.enabled || !npc.npc || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.bound) { cancelNpcFood(state, npc); return out; }
  if (inBattle(npc)) { cancelNpcFood(state, npc); return out; } // Later.
  const m = ensureMind(state, npc, now);
  if (m.thoughtAt !== undefined && realNow - m.thoughtAt < cfg.thinkEveryMs) return out;
  m.thoughtAt = realNow + Math.round(state.rng.next() * cfg.thinkEveryMs * 0.5);
  updateDrives(state, npc, now);
  state.touch(npc);

  const prof = profileOf(npc);
  const seen = look(state, npc, now);
  const inFight = !!state.get(npc.attrs?.target as string | undefined)?.loc && state.get(npc.attrs?.target as string)!.loc.area === state.area.id;
  if (inFight || seen.threatened) cancelNpcFood(state, npc);

  if (m.leaving) {
    // Trouble cuts a goodbye short.
    const going = inFight || m.stand || seen.threatened ? undefined : stillLeaving(state, npc, now);
    if (going) return out.merge(going);
    delete m.leaving;
  }

  // Keep an imposed goal (GM, admin) until it runs out.
  const held = m.goal && m.goal.until !== undefined && m.goal.until > now;
  if (!held) {
    let best: GoalKind = "idle";
    let bestScore = -1;
    for (const g of prof.goals) {
      if (inFight && g !== "flee") continue;
      const sc = score(g, seen, m, prof.personality, npc, cfg.maxTrail) + state.rng.next() * 0.05;
      if (sc > bestScore) { best = g; bestScore = sc; }
    }
    // In a fight, only a real scare makes it run; otherwise fighting is npcTurn's job.
    if (inFight && (best !== "flee" || bestScore < 0.5)) return out;
    const cur = m.goal?.kind;
    const curScore = cur && prof.goals.includes(cur) ? score(cur, seen, m, prof.personality, npc, cfg.maxTrail) : -1;
    if (!cur || best === cur || bestScore > curScore + cfg.stickiness || curScore <= 0) {
      if (best !== cur) {
        m.goal = { kind: best, since: now, target: best === "follow" ? seen.leader?.id : best === "hunt" ? seen.prey?.id : undefined };
        out.event({ type: "goal", at: now, actor: npc.id, text: `${npc.name} decided to ${best.replace("_", " ")}`, data: { goal: best } });
      }
    }
  }
  if (m.goal?.kind !== "eat") cancelNpcFood(state, npc);
  return out.merge(act(state, npc, m.goal?.kind ?? "idle", seen, now, realNow));
}

function act(state: AreaState, npc: Entity, goal: GoalKind, seen: Seen, now: number, realNow: number): Out {
  const out = new Out();
  if (concealed(state, npc, now)) return out;
  const m = npc.npc!.mind!;
  // Nobody hums or haggles through a fight.
  if (m.stand && goal !== "flee") return out;
  const name = capitalize(npc.name);
  const cfg = state.config.minds;
  switch (goal) {
    case "flee": {
      const exits = exitsFor(state, npc);
      const exit = state.rng.pick(exits);
      if (!exit || !profileOf(npc).roams) {
        const line = ambientAction(state, npc, ["cowers, looking for a way out", "cowers with {their} arms held close", "cowers, keeping a wary eye on the threat"], realNow);
        if (line) out.room(line);
        return out;
      }
      if (npc.attrs) delete npc.attrs.target;
      return out.merge(moveNpc(state, npc, exit, now, "flees"));
    }
    case "eat": {
      if (seen.threatened || npc.attrs?.target && state.get(npc.attrs.target as string)?.loc.area === state.area.id) return out;
      if (seen.food) {
        cancelNpcFood(state, npc);
        const drinks = !!seen.food.food && (seen.food.food.drink || !seen.food.food.nutrition);
        const meal = seen.food.name, nutrition = seen.food.food?.nutrition ?? 0;
        if (!consumePortions(state, seen.food)) return out;
        m.hunger = isPerson(npc) ? Math.max(0, m.hunger - nutrition) : 0;
        feel(state, npc, cfg.moodEat, `ate ${meal}`, now);
        if (isPerson(npc)) {
          const line = ambientAction(state, npc, [`eats ${meal}`], realNow);
          if (line) out.room(line);
        } else out.room(`${name} ${drinks ? "drinks" : "eats"} ${meal}.`);
        out.event({ type: "eat", at: now, actor: npc.id, text: `${npc.name} ate ${meal}` });
      } else if (seen.provisions) {
        return out.merge(provisionNpc(state, npc, seen.provisions, now, realNow));
      } else if (["prey", "livestock"].includes(npc.npc?.role ?? "")) {
        m.hunger = 0;
        if (state.rng.next() < 0.5) {
          const line = ambientAction(state, npc, ["grazes", "searches the ground for another mouthful", "eats a little, then looks around"], realNow);
          if (line) out.room(line);
        }
      }
      return out;
    }
    case "scavenge": {
      if (seen.loot) {
        state.touch(seen.loot);
        seen.loot.loc = { in: npc.id };
        state.touch(seen.loot);
        m.boredom = Math.max(0, m.boredom - 10);
        out.room(`${name} picks up ${seen.loot.name}.`);
        out.event({ type: "take", at: now, actor: npc.id, target: seen.loot.id, text: `${npc.name} took ${seen.loot.name}` });
        return out;
      }
      return seen.canMove ? out.merge(wanderStep(state, npc, now, "heads")) : out;
    }
    case "wander":
    case "patrol":
      if (!seen.canMove) return out;
      return out.merge(wanderStep(state, npc, now, goal === "patrol" ? "stalks off" : "wanders"));
    case "go_home": {
      const back = m.trail?.[m.trail.length - 1];
      const exit = state.area.exits.find((x) => x.to === back) ?? state.area.exits.find((x) => x.to === m.home);
      if (!exit || !seen.canMove) return out;
      return out.merge(setOff(state, npc, exit, now, "heads"));
    }
    case "hunt": {
      const prey = state.get(m.goal?.target) ?? seen.prey;
      if (!prey || prey.loc.area !== state.area.id || !isAlive(prey)) {
        if (m.goal) m.goal.target = undefined;
        return out;
      }
      const o = attack(state, npc, prey, now);
      if (!isAlive(prey) || !state.entities.has(prey.id)) {
        m.hunger = 0;
        feel(state, npc, cfg.moodEat, `caught ${prey.name}`, now);
      }
      return out.merge(o);
    }
    case "trade":
      if (state.rng.next() < cfg.idleChatter * 2) {
        const line = ambientAction(state, npc, TRADE_CALLS, realNow);
        if (line) out.room(line);
      }
      return out;
    case "socialize": {
      const alternatives = seen.company.filter((e) => e.id !== m.socialTarget);
      const other = state.rng.pick(alternatives.length ? alternatives : seen.company);
      if (!other) return out;
      m.boredom = Math.max(0, m.boredom - 15);
      feel(state, npc, cfg.moodChat, `talked with ${other.name}`, now);
      if (state.rng.next() < 0.5) {
        // A newly spawned listener may not have had their first turn yet.
        if (other.npc) ensureMind(state, other, now);
        const line = other.kind === "player" ? ambientAction(state, npc, SOCIAL_PLAYER, realNow, other)
          : npcConversation(state, npc, other, now, realNow);
        if (line) {
          m.socialTarget = other.id;
          rememberConversation(state, npc, other, now);
          if (other.npc) rememberConversation(state, other, npc, now);
          out.room(line);
          out.event({ type: "emote", at: now, actor: npc.id, target: other.id, text: line });
        }
      }
      return out;
    }
    case "follow":
      // Followers move with their leader (see moveNpc); nothing to do on their own.
      return out;
    case "rest":
      if (!m.goal?.note) {
        out.room(`${name} ${personText(npc, varyLine(state, npc, "rest", ["sits down to catch {their} breath", "settles down and rests {their} tired legs", "sits carefully, easing a sore shoulder"]))}.`);
        if (m.goal) m.goal.note = "resting";
      }
      return out;
    case "idle": {
      if (state.rng.next() >= cfg.idleChatter) return out;
      if (npc.npc?.role === "raider" && !state.area.safe && !npc.attrs?.target && now - (npc.stealthAttemptAt ?? -Infinity) >= state.config.stealth.durationMinutes * MINUTE) {
        beginConcealment(state, npc, "hiding", now);
        checkObservers(state, npc, now, out);
        out.room("Something shifts among the nearby cover.");
        return out;
      }
      const lines = [...(npc.npc?.idle ?? []), ...(npc.attrs?.ride ? [] : IDLE[npc.npc?.role ?? ""] ?? [])];
      const line = ambientAction(state, npc, lines, realNow);
      if (line) out.room(t("npc", line));
      return out;
    }
  }
}

function wanderStep(state: AreaState, npc: Entity, now: number, verb: string): Out {
  const m = npc.npc!.mind!;
  const cfg = state.config.minds;
  let exits = exitsFor(state, npc);
  // Don't stray too far: past maxTrail, only head back.
  if ((m.trail?.length ?? 0) >= cfg.maxTrail) exits = exits.filter((x) => x.to === m.trail![m.trail!.length - 1]);
  const exit = state.rng.pick(exits);
  return exit ? setOff(state, npc, exit, now, verb) : new Out();
}

/** A threatened NPC can abandon even a stationary post; blocked exits leave it guarding. */
export function fleeThreat(state: AreaState, npc: Entity, now: number, realNow: number): Out {
  const options = exitsFor(state, npc).filter((exit) => {
    const bar = barrierOn(state, exit);
    return !bar || mayPass(state, npc, bar.b);
  });
  // Not towards whoever's shooting, if there's another way.
  const away = options.filter((x) => x.to !== state.threatFrom);
  const exit = state.rng.pick(away.length ? away : options);
  if (exit) {
    if (npc.attrs) delete npc.attrs.target;
    return moveNpc(state, npc, exit, now, "flees");
  }
  const out = new Out();
  const animal = ["prey", "predator", "livestock"].includes(npc.npc?.role ?? "");
  const line = ambientAction(state, npc, animal
    ? ["backs into a corner, looking for a way out", "cowers low; the escape route is blocked", "paces nervously, unable to get away"]
    : ["cowers behind a raised guard, unable to escape", "backs away and shields {self}; the way out is blocked", "looks for an escape while keeping a guard raised"], realNow);
  if (line) out.room(line);
  return out;
}

/** Send an NPC off by an ordinary way (this one, if they can take it). No transfer if there's none. */
export function sendAway(state: AreaState, npc: Entity, now: number, dir?: string): Out {
  const open = exitsFor(state, npc).filter((x) => {
    const bar = barrierOn(state, x);
    return !bar || mayPass(state, npc, bar.b);
  });
  const exit = open.find((x) => x.dir === dir) ?? state.rng.pick(open);
  if (!exit) return new Out();
  if (npc.attrs) delete npc.attrs.target;
  return moveNpc(state, npc, exit, now, "leaves");
}

/** Move an NPC (and anyone following it) through an exit. */
export function moveNpc(state: AreaState, npc: Entity, exit: Exit, now: number, verb: string): Out {
  const out = new Out();
  // A barricade stops anyone who isn't with its builder (and their animals).
  const bar = barrierOn(state, exit);
  if (bar && !mayPass(state, npc, bar.b)) return out;
  const m = ensureMind(state, npc, now);
  const movers = [npc, ...state.here().filter((e) => e.kind === "npc" && e.npc?.mind?.goal?.kind === "follow" && e.npc.mind.goal.target === npc.id && isAwake(e, now) && !e.conditions?.bound && !talkingTo(state, e, now).length)];
  for (const e of movers) {
    const em = ensureMind(state, e, now);
    delete em.leaving;
    delete em.stayUntil;
    delete em.heldUp;
    // However they left, that's the end of the conversation.
    for (const p of state.onlinePlayers()) if ((p.attrs?.dialog as { with?: string } | undefined)?.with === e.id) { delete p.attrs!.dialog; state.touch(p); }
    const trail = em.trail ?? [];
    if (trail[trail.length - 1] === exit.to) trail.pop();
    else trail.push(state.area.id);
    em.trail = trail.slice(-6);
    em.movedAt = now;
    em.boredom = Math.max(0, em.boredom - 30);
    if (em.goal?.kind === "rest") em.goal.note = undefined;
    const sp = e.npc?.spawnedBy;
    if (sp && sp.startsWith(`${state.area.id}:`)) state.away[e.id] = { key: sp, at: now };
    state.touch(e);
    recordWildlifeSign(state, e, now, "leaving", exit.dir);
    out.room(e === npc ? `${capitalize(e.name)} ${verb} ${exit.dir}.` : `${capitalize(e.name)} follows ${npc.name} ${exit.dir}.`);
    out.event({ type: "leave", at: now, actor: e.id, text: `${e.name} left ${exit.dir}`, data: { to: exit.to } });
    out.transfers.push({ entity: e.id, to: exit.to, dir: exit.dir });
  }
  // Players tagging along behind it.
  const en = state.config.energy;
  for (const p of state.onlinePlayers()) {
    if (p.player?.followingNpc !== npc.id) continue;
    const n = p.needs;
    const tired = !!n && ((n.energy ?? 100) < en.minToMove || n.hunger >= en.tooHungryToMove || n.thirst >= en.tooHungryToMove);
    const down = (p.statuses?.knocked_down?.until ?? 0) > now;
    if (!isAwake(p, now) || p.conditions?.bound || tired || needsUrination(p, now) || down || exit.fare || exit.requires || exit.needsPeople) {
      out.to(p.id, `${capitalize(npc.name)} goes ${t("dir", exit.dir)}, but you can't follow right now.`);
      continue;
    }
    cancelCompression(state, p, out, now);
    if (n) n.energy = Math.max(0, (n.energy ?? 100) - en.perMove);
    delete p.conditions?.resting;
    state.touch(p);
    out.to(p.id, `You follow ${npc.name} ${exit.dir}.`);
    out.room(`${p.name} follows ${npc.name} ${exit.dir}.`, p.id);
    out.event({ type: "leave", at: now, actor: p.id, text: `${p.name} left ${exit.dir}`, data: { to: exit.to } });
    out.transfers.push({ entity: p.id, to: exit.to, dir: exit.dir });
  }
  void m;
  return out;
}

/** An NPC arrived here: if it's home, it stops counting as away. */
export function onArrive(state: AreaState, npc: Entity): void {
  const m = npc.npc?.mind;
  if (!m) return;
  if (m.home === state.area.id) {
    delete state.away[npc.id];
    m.trail = [];
    if (m.goal?.kind === "go_home") m.goal = undefined;
  }
}

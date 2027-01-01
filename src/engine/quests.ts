// Stories at two scales, both as data-driven state machines fed by game events.
//
// - Quests are local: a giver NPC offers them, progress is stored on the
//   player (so it travels with them between areas), and group members present
//   share kill credit.
// - World plots are global: the host keeps one PlotState per plot (in the
//   World Durable Object) and feeds it events from every area. Stage changes
//   announce to everyone and set world flags that areas read (spawn rates,
//   descriptions, prices). A later LLM game master can author new plot
//   definitions or nudge stages through the same interface.

import { HOUR } from "./config";
import { jot } from "./journal";
import { powerOf, push, settle, startPower, type PowerState } from "./power";
import type { Entity, GameEvent, Scenery, Spawner } from "./types";

export type Objective =
  | { type: "kill"; template: string; count: number; label: string }
  | { type: "collect"; template: string; count: number; label: string }
  | { type: "visit"; area: string; label: string }
  /** Clean thefts from NPCs (theft.ts), yours or ones you distracted for: only from these templates, if given. */
  | { type: "steal"; from?: string[]; count: number; label: string }
  | { type: "world_flag"; flag: string; label: string }
  /** Something found out, said or done, by this player or a party member beside them: a flag set by a reply or by scenery. `at`: where. */
  | { type: "learn"; flag: string; at?: string; label: string }
  /** Somebody to walk there safely (escorts.ts). `arrive`: said when they get there, before they go their own way. */
  | { type: "escort"; who: string; to: string; arrive: string; label: string };

/** Things you do once, rather than so many of. */
export const isOnce = (o: Objective): o is Exclude<Objective, { count: number }> => !("count" in o);

export interface QuestDef {
  id: string;
  title: string;
  /** Template id of the NPC who gives and accepts this quest. */
  giver: string;
  requires?: string[];
  offer: string;
  /** Said by the giver when you return without everything done. */
  reminder: string;
  complete: string;
  objectives: Objective[];
  /**
   * A job in steps, done in this order as far as the player can see: only the one they're on, and
   * what's behind them, is shown. One hint for each, in place of the reminder. A later step done early still counts.
   */
  steps?: string[];
  /** Escorts: what's said if they die on the way. The job's over. */
  lost?: string;
  /** flags: player flags set on completion (e.g. a free ferry pass). aid: counts toward a world plot's shared effort. */
  rewards: { xp: number; scrap?: number; /** Dollars, shared between those who did it. */ usd?: number; items?: string[]; flags?: string[]; aid?: { track: string; points: number }; /** Who thinks better or worse of you for it (factions.ts). Unset: the giver's own people, a little better. */ standing?: Record<string, number>; /** What people hear you did, instead of helping the giver out. Empty: nothing. */ deed?: string; /** Something people think worse of you for. */ misdeed?: { text: string; delta: number };
    /** What the world looks like for it from now on: the last to finish decides. Read as "flag:<key>=<value>". `rooms`: where it shows. */ world?: { key: string; value: string; rooms: string[] };
    /** What came of it: a note that finds the player some game hours later. */ later?: { hours: number; from: string; text: string } };
  /** Other ways to finish it: somebody else to hand it to, or something else to say. Chosen by the reply that turns it in. */
  endings?: Record<string, { complete: string; rewards: QuestDef["rewards"] }>;
  /**
   * Only offered while a world plot is in one of these stages, once each time the story comes
   * round. Reaching a stage in `over` (or a new round) ends it unfinished, with the `lapse` line.
   */
  during?: { plot: string; stages: string[]; over: string[]; lapse: string; /** A new round doesn't end it: only `over` does. */ keeps?: true };
  /** Who gives it, for quests given in dialogue (a character id). Informational. */
  givenBy?: string;
  /** Player-facing directions for reporting back, used by the journal and dialogue. */
  returnTo?: string;
  /** Something to carry from the giver to somebody else (runs.ts). */
  run?: RunTerms;
  /** An independently financed lot: buy here, then sell to a named buyer elsewhere. */
  trade?: TradeTerms;
}

export interface TradeTerms {
  from: string;
  to: string;
  toName: string;
  at: string;
  template: string;
  count: number;
  /** Agreed dollar totals for the whole lot, not per-item prices. */
  buy: number;
  sell: number;
}

/** Carrying something for somebody: what it is, who it's for, and what might go wrong with it. */
export interface RunTerms {
  /** Whose hands it's for (a template), what to call them, and the room they're in. */
  to: string;
  toName: string;
  at: string;
  /** Game hours before it's late. It's written off after RUNS.lapse times as long. */
  hours: number;
  /** Game hours on the road by the usual way, told to whoever's asked to take it. 0: no road to speak of. */
  road: number;
  /** What you say to whoever sends it, to hear about it. */
  ask: string;
  /** What you say to whoever it's for. */
  hand: string;
  /** What they say is in it, if you ask. Not always the truth. */
  what: string;
  /** Closed up: what's really in it, and what that comes to for somebody who keeps it. `sealed` shows if it's been opened clumsily. */
  inside?: { text: string; sealed?: boolean; items?: Record<string, number>; usd?: number };
  /** Factions who'd take it off you if they looked. */
  wanted?: string[];
  /** Runs you need to have finished before they'd trust you with this one. */
  proven?: number;
  /** Game hours before there's another to take. Unset: it's a one-off. */
  every?: number;
  /** Somebody else who'd take it: by ending. `opened`: only once you know what's in it. */
  others?: Record<string, { who: string; hand: string; opened?: boolean }>;
  /** What you hear about it afterwards: by ending, "" when it went where it was meant to. */
  after?: Record<string, { hours: number; from: string; text: string }>;
  /** Ordinary post, offered beside whatever else they have (world/runs/post.ts). */
  post?: boolean;
}

export interface QuestProgress {
  /** Count per objective, by index. */
  counts: number[];
  done?: boolean;
  /** Over, and not well: whoever it was about didn't make it. */
  failed?: boolean;
  /** Deliberately closed without completing it; never prerequisite or reward credit. */
  abandoned?: boolean;
  /** Which round of its world plot it was taken in, for quests with `during`. */
  round?: number;
  /** The room it was taken on in: whoever gave it is usually still there. */
  from?: string;
  /** Runs: when it's late, and when it was handed over. */
  due?: number;
  doneAt?: number;
}

export const QUESTS: Record<string, QuestDef> = {
  rats_in_the_pumphouse: {
    id: "rats_in_the_pumphouse",
    title: "Rats in the Pump House",
    giver: "mara",
    returnTo: "Talk to Mara at the Pump House Yard ('talk mara').",
    offer:
      "Mara wipes her hands on a rag. \"Rats got into the pump house again. Chewing the hoses. " +
      "Clear out three swarms for me and I'll make it worth your while. Bring friends, they bite.\"",
    reminder: "\"Still hearing squeaking down there,\" Mara says.",
    complete: "Mara grins. \"Quiet as a church. Here, you earned this.\"",
    objectives: [{ type: "kill", template: "rat_swarm", count: 3, label: "Clear rat swarms from the pump house" }],
    rewards: { xp: 40, scrap: 10, items: ["water_bottle", "water_bottle"] },
  },
  clean_water: {
    id: "clean_water",
    title: "Clean Water",
    giver: "mara",
    returnTo: "Talk to Mara at the Pump House Yard ('talk mara').",
    requires: ["rats_in_the_pumphouse"],
    offer:
      "\"The pump runs, but the filter's shot. I need a new cartridge. You can pack one from a water " +
      "bottle, a rag and some scrap, but it takes two pairs of hands. Find someone to help you 'craft filter'.\"",
    reminder: "\"No cartridge yet? Grab a friend and 'craft filter'.\"",
    complete: "Mara slots the cartridge in and the pump coughs clean water. \"The whole camp owes you.\"",
    objectives: [{ type: "collect", template: "filter_cartridge", count: 1, label: "Bring Mara a filter cartridge" }],
    rewards: { xp: 80, usd: 95, items: ["backpack"] },
  },
  the_rust_gang: {
    id: "the_rust_gang",
    title: "The Rust Gang",
    giver: "old_tom",
    returnTo: "Talk to Old Tom at Camp Square ('talk tom').",
    offer:
      "Old Tom spits. \"Rust Gang's been picking off scavengers out by the overpass. Thin their " +
      "numbers. Three of 'em. Don't go alone, they travel in packs.\"",
    reminder: "\"They're still out there,\" Tom grunts.",
    complete: "Tom nods slowly and hands you something heavy. \"Took it off a cop, years back. Wear it.\"",
    objectives: [
      { type: "visit", area: "overpass", label: "Scout the overpass" },
      { type: "kill", template: "raider", count: 3, label: "Defeat Rust Gang raiders" },
    ],
    rewards: { xp: 120, scrap: 25, items: ["riot_vest"] },
  },
  // ---- Small missions given in dialogue ----
  ferry_nets: {
    id: "ferry_nets",
    title: "Rope for the Nets",
    giver: "", givenBy: "ferryman",
    returnTo: "Talk to the ferryman at River Landing ('talk ferryman').",
    offer: "The ferryman holds up a torn net. \"Rats chewed through my rigging. Bring me two coils of rope and you ride free, any time.\"",
    reminder: "\"Two coils of rope. Feed store had some, once.\"",
    complete: "He splices the rope in with quick, ugly knots. \"Free ferry for you, friend. Tell no one.\"",
    objectives: [{ type: "collect", template: "rope", count: 2, label: "Bring the ferryman two coils of rope" }],
    rewards: { xp: 30, scrap: 4, flags: ["ferry_pass"] },
  },
  bridge_dogs: {
    id: "bridge_dogs",
    title: "Dogs on the Bridge",
    giver: "", givenBy: "ferryman",
    returnTo: "Talk to the ferryman at River Landing ('talk ferryman').",
    offer: "\"The pack on the bridge took a kid's dog last week, and nearly the kid. Thin them out. Two will do.\"",
    reminder: "\"Still hear them howling up there.\"",
    complete: "\"Quieter already. Here, for your trouble.\"",
    objectives: [{ type: "kill", template: "feral_dog", count: 2, label: "Deal with feral dogs (the Old Bridge)" }],
    rewards: { xp: 50, scrap: 12 },
  },
  word_from_the_marsh: {
    id: "word_from_the_marsh",
    title: "Word from the Marsh",
    giver: "", givenBy: "old_tom",
    returnTo: "Talk to Old Tom at Camp Square ('talk tom').",
    offer: "Tom lowers his voice. \"Haven't heard from the stilt village in a month. Go see they're still standing. Ferry from Umatilla, or the long levee path.\"",
    reminder: "\"Stilt village. South of Umatilla. Go look.\"",
    complete: "\"Still there? Good. Good.\" He looks older and younger at once. \"That's worth something.\"",
    objectives: [{ type: "visit", area: "stilt_village", label: "Reach the Stilt Village in the Marshes" }],
    rewards: { xp: 60, scrap: 15 },
  },
  grill_supplies: {
    id: "grill_supplies",
    title: "Meat for the Grill",
    giver: "", givenBy: "cook",
    returnTo: "Talk to the cook at the Stanfield truck stop ('talk cook').",
    offer: "\"I'm down to boiling boots. Bring me three cuts of raw meat and I'll make it worth your while.\"",
    reminder: "\"Three raw cuts. Rabbits, deer, I'm not fussy.\"",
    complete: "The grill hisses. \"Now that's a smell. Take these for the road.\"",
    objectives: [{ type: "collect", template: "raw_meat", count: 3, label: "Bring the cook three cuts of raw meat" }],
    rewards: { xp: 40, scrap: 12, items: ["cooked_meat", "cooked_meat"] },
  },
  the_sealed_trailer: {
    id: "the_sealed_trailer",
    title: "The Sealed Trailer",
    giver: "", givenBy: "cook",
    returnTo: "Talk to the cook at the Stanfield truck stop ('talk cook').",
    offer: "\"Check the jack-knifed truck east of here. If the trailer's shut, pry the hasp or pick the lock. If it's already open, go straight 'in'. Tell me what was stored inside, even if someone has already taken the supplies. Keep what you can carry, then come back and 'talk cook'.\"",
    reminder: "\"East to the jack-knifed truck, then 'in' to inspect the trailer. If it's locked, use a crowbar or lockpick. You don't need to open it again or bring back loot. After looking inside, go 'out', then 'west' to the rest stop and 'talk cook'.\"",
    complete: "\"Water and tins. Relief supplies, then. Even empty cartons tell us where to look next. Here, for checking.\"",
    objectives: [{ type: "visit", area: "i_trailer", label: "Inspect inside the trailer (east of the rest stop, then 'in')" }],
    rewards: { xp: 40, scrap: 15 },
  },
};

export function questLog(p: Entity): Record<string, QuestProgress> {
  const attrs = (p.attrs ??= {});
  return ((attrs.quests as Record<string, QuestProgress> | undefined) ??= {});
}

type Flags = Record<string, number | string | boolean>;

/** World flags that say where a plot stands, for areas to read. */
export const stageFlag = (plot: string) => `plot:${plot}`;
export const roundFlag = (plot: string) => `plot:${plot}:round`;

export function canOffer(def: QuestDef, p: Entity, flags: Flags = {}): boolean {
  const log = questLog(p);
  const old = log[def.id];
  if (def.run) return runOpen(def, p);
  if (def.during) {
    if (!def.during.stages.includes(String(flags[stageFlag(def.during.plot)] ?? ""))) return false;
    if (old && (!old.done || (old.round ?? 0) === Number(flags[roundFlag(def.during.plot)] ?? 0))) return false;
  } else if (old) return false;
  return (def.requires ?? []).every((r) => log[r]?.done && !log[r]!.failed);
}

/** Put a quest in a player's log. */
export function startQuest(def: QuestDef, p: Entity, flags: Flags = {}): QuestProgress {
  const prog: QuestProgress = { counts: def.objectives.map(() => 0) };
  if (def.during) prog.round = Number(flags[roundFlag(def.during.plot)] ?? 0);
  return questLog(p)[def.id] = prog;
}

/** The world plot this job belonged to has moved on without it. */
function lapsed(def: QuestDef, prog: QuestProgress, flags: Flags): boolean {
  const stage = def.during && flags[stageFlag(def.during.plot)];
  if (!def.during || stage === undefined) return false;
  return def.during.over.includes(String(stage)) || !def.during.keeps && (prog.round ?? 0) !== Number(flags[roundFlag(def.during.plot)] ?? 0);
}

/** Does this job wait for this player to find that out? Such flags are shared with party members on the same job. */
export const awaits = (def: QuestDef, flag: string) => def.objectives.some((o) => o.type === "learn" && o.flag === flag);

/** The objectives a player can see so far, by index. */
export function inSight(def: QuestDef, met: (i: number) => boolean): number[] {
  const all = def.objectives.map((_, i) => i);
  if (!def.steps) return all;
  const now = all.find((i) => !met(i)) ?? all.length;
  return all.filter((i) => i <= now || met(i));
}

/** Recover durable exploration and world changes; never invent kill credit or replenish collected items. */
export function reconcileQuestProgress(defs: Record<string, QuestDef>, p: Entity, areaId: string, worldFlags: Record<string, number | string | boolean> = {}, now?: number): string[] {
  const visited = new Set([...((p.attrs?.visited as string[] | undefined) ?? []), areaId]);
  const lines: string[] = [];
  for (const [id, prog] of Object.entries(questLog(p))) {
    const def = defs[id];
    if (!def || prog.done) continue;
    if (lapsed(def, prog, worldFlags)) {
      delete questLog(p)[id];
      if (now !== undefined) jot(p, { at: now, kind: "job", text: def.title, more: def.during!.lapse, area: areaId });
      lines.push(`[${def.title}] ${def.during!.lapse}`);
      continue;
    }
    let moved = false;
    def.objectives.forEach((o, i) => {
      // Jobs that come round again ask you to go and look now, not to have been there once.
      const met = o.type === "visit" ? (def.during ? o.area === areaId : visited.has(o.area)) : o.type === "world_flag" ? !!worldFlags[o.flag] : o.type === "learn" && !!(p.attrs?.flags as string[] | undefined)?.includes(o.flag);
      if (!met || (prog.counts[i] ?? 0) >= 1) return;
      prog.counts[i] = 1;
      moved = true;
      lines.push(`[${def.title}] ${o.label}: done${o.type === "visit" ? " (you've been there)" : ""}`);
    });
    if (moved) lines.push(...nextStep(def, prog));
  }
  return lines;
}

/** What a job in steps wants next, once a step's behind you. */
export function nextStep(def: QuestDef, prog: QuestProgress): string[] {
  if (!def.steps) return [];
  const i = def.objectives.findIndex((o, n) => (prog.counts[n] ?? 0) < (isOnce(o) ? 1 : o.count));
  return i >= 0 ? [`[${def.title}] Next: ${def.objectives[i]!.label}.`] : def.returnTo ? [`[${def.title}] ${def.returnTo}`] : [];
}

/** Current objectives and a concrete next step, shared by the journal and quest givers. */
export function questStatus(def: QuestDef, prog: QuestProgress, countHeld: (t: string) => number): string[] {
  const lines = [`${def.title}:`];
  if (def.trade) {
    const t = def.trade, have = Math.min(t.count, countHeld(t.template));
    return [...lines, `  [${have >= t.count ? "x" : " "}] ${def.objectives[0]!.label} (${have}/${t.count})`,
      `Paid $${t.buy}; buyer offers $${t.sell}. Potential profit: $${t.sell - t.buy}.`, def.returnTo ?? def.reminder];
  }
  if (def.run) return [...lines, `  [ ] ${def.objectives[0]!.label}`, objectivesMet(def, prog, countHeld) ? def.returnTo! : def.reminder];
  const have = (i: number) => { const o = def.objectives[i]!; return o.type === "collect" ? countHeld(o.template) : prog.counts[i] ?? 0; };
  const needs = (i: number) => { const o = def.objectives[i]!; return isOnce(o) ? 1 : o.count; };
  inSight(def, (i) => have(i) >= needs(i)).forEach((i) => {
    const o = def.objectives[i]!, n = have(i), need = needs(i);
    lines.push(`  ${n >= need ? "[x]" : "[ ]"} ${o.label} (${Math.min(n, need)}/${need})`);
  });
  lines.push(objectivesMet(def, prog, countHeld)
    ? `Ready to report back. ${def.returnTo ?? "Talk to the quest giver."}`
    : def.steps?.[def.objectives.findIndex((_, i) => have(i) < needs(i))] ?? def.reminder);
  return lines;
}

/** Apply one event to a player's active quests. Returns lines to tell the player. */
export function questProgress(
  defs: Record<string, QuestDef>,
  p: Entity,
  ev: GameEvent,
  areaId: string,
): string[] {
  const lines: string[] = [];
  const log = questLog(p);
  for (const [id, prog] of Object.entries(log)) {
    const def = defs[id];
    if (!def || prog.done) continue;
    def.objectives.forEach((o, i) => {
      const have = prog.counts[i] ?? 0;
      if (o.type === "kill" && (ev.type === "death" || ev.type === "knockout") && !ev.data?.beaten && ev.data?.template === o.template && have < o.count) {
        const credited = (ev.data?.credit as string[] | undefined) ?? [];
        if (credited.includes(p.id)) {
          prog.counts[i] = have + 1;
          lines.push(`[${def.title}] ${o.label}: ${prog.counts[i]}/${o.count}`);
        }
      }
      if (o.type === "steal" && ev.type === "take" && ev.data?.theft && ev.data.mark && (!o.from || o.from.includes(String(ev.data.mark))) && have < o.count
        && ((ev.data.credit as string[] | undefined) ?? []).includes(p.id)) {
        prog.counts[i] = have + 1;
        lines.push(`[${def.title}] ${o.label}: ${prog.counts[i]}/${o.count}`);
      }
      if (o.type === "visit" && ev.type === "enter" && ev.actor === p.id && areaId === o.area && have < 1) {
        prog.counts[i] = 1;
        lines.push(`[${def.title}] ${o.label}: done`, ...nextStep(def, prog));
      }
    });
  }
  return lines;
}

/** Recorded objectives done; collected items must still be held at turn-in. */
export function objectivesMet(def: QuestDef, prog: QuestProgress, countHeld: (t: string) => number): boolean {
  const supplies = new Map<string, number>();
  for (const o of def.objectives) if (o.type === "collect") supplies.set(o.template, (supplies.get(o.template) ?? 0) + o.count);
  if ([...supplies].some(([template, count]) => countHeld(template) < count)) return false;
  return def.objectives.every((o, i) => {
    if (o.type === "collect") return true;
    if (isOnce(o)) return (prog.counts[i] ?? 0) >= 1;
    return (prog.counts[i] ?? 0) >= o.count;
  });
}

// ---------- World plots ----------

export type PlotTrigger =
  /** Advance after `count` matching events anywhere in the world. Players credited with them count as helpers ("fight"). */
  | { type: "count"; event: GameEvent["type"]; template?: string; faction?: string; count: number }
  /** Advance after this many game hours in the stage. */
  | { type: "time"; hours: number }
  /**
   * Advance once everyone's help on this track adds up to `need` points (see story.ts). With `over`,
   * it has to be that far ahead of the help on another track: two sides pulling against each other.
   */
  | { type: "aid"; track: string; need: number; over?: string }
  /** Advance when the faction this plot is about is this strong, or no longer is (power.ts). */
  | { type: "power"; atLeast: number }
  | { type: "power"; below: number };

/** Someone collecting for a shared effort: gifts of these items count toward it and are used up. */
export interface PlotTake {
  /** NPC templates who take them. */
  to: string[];
  track: string;
  /** Item template → points each. */
  items: Record<string, number>;
  /** What they do with it, after their name: "adds it to the shelf." */
  thanks: string;
}

export interface PlotStage {
  id: string;
  /** Shown by the 'news' command. Empty: nothing to tell. */
  text: string;
  /** Nothing new in it: not in the news, only in the journal of those who've had a hand in it. */
  quiet?: true;
  /** Added to the news as a track fills up, from hardly started to nearly there. */
  measure?: { track: string; lines: string[] };
  /** Broadcast to every online player on entering this stage. */
  announce?: string;
  /** World flags that hold during this stage. */
  flags?: Record<string, number | string | boolean>;
  /** Thanks for everyone who helped on this track, wherever they are, on entering this stage. */
  credit?: { track: string; from: string; line: string; deed: string; xp: number; items?: string[] };
  /** What factions gain, or lose, in strength for as long as this lasts (power.ts). */
  holds?: Record<string, number>;
  takes?: PlotTake[];
  /** What the place looks like meanwhile: a sentence added to a room's description. */
  signs?: Record<string, string>;
  /** Things in a room only during this stage. */
  props?: Record<string, Scenery[]>;
  /** Who else turns up in a room during this stage. */
  spawns?: Record<string, Spawner[]>;
  /** What people nearby say when asked for news. */
  talk?: string[];
  /** What particular people (NPC templates) bring up themselves. */
  asks?: Record<string, string[]>;
  /** Possible ways out of this stage; the first to fire wins. */
  /**
   * `quiet`: no announcement and no thanks, for going back the way it came. `loss`: told to everyone
   * who had helped on that track, wherever they are, because this way undoes it.
   */
  next: { to: string; when: PlotTrigger; quiet?: true; loss?: { track: string; from: string; line: string } }[];
}

export interface PlotDef {
  id: string;
  title: string;
  /** Entering this stage again begins a new round of the story. */
  start: string;
  /** Zones where people talk about it. Unset: everywhere. */
  zones?: string[];
  /** The region (atlas.ts) whose news it is, and whose prices and wildlife it moves. Unset: the whole world's. */
  region?: string;
  /** Whose side each track is on: standing with factions for every point of help on it. */
  sides?: Record<string, Record<string, number>>;
  /** Two sides after the same thing: their tracks, and what to call them. */
  contest?: { track: string; name: string }[];
  /** The faction whose strength this is, for the plots that keep it (power.ts). */
  power?: string;
  stages: Record<string, PlotStage>;
}

export interface PlotState {
  stage: string;
  since: number;
  /** Count per transition index in the current stage. */
  counts: number[];
  /** Points per track in the current stage. */
  aid?: Record<string, number>;
  /** Who has helped on each track since it was last thanked (player name → points). */
  helpers?: Record<string, Record<string, number>>;
  round?: number;
  /** Contests: who won it for each track, until it's lost again. */
  stood?: Record<string, string[]>;
  power?: PowerState;
}

export const PLOTS: Record<string, PlotDef> = {
  rust_gang: {
    id: "rust_gang",
    title: "The Rust Gang",
    start: "rising",
    stages: {
      rising: {
        id: "rising",
        text: "The Rust Gang is growing bolder, raiding the roads around the overpass.",
        flags: { "spawn:raider": 1.5 },
        talk: ["The Rust Gang's getting bold. Somebody ought to do something, before they get bolder."],
        next: [
          { to: "scattered", when: { type: "count", event: "death", template: "raider", count: 10 } },
          { to: "tolls", when: { type: "time", hours: 120 } },
        ],
      },
      tolls: {
        id: "tolls",
        text: "Nobody stopped the Rust Gang, so now they charge tolls. Traders are staying home, and prices are up.",
        announce: "The Rust Gang has closed the roads and put a toll on them. Traders are turning back.",
        flags: { "spawn:raider": 1.75, "economy:prices": 1.2 },
        signs: {
          overpass: "A chain hangs across the road between two burnt cars, with a coffee can wired to the middle of it.",
          pdx_steel_bridge: "Shopping carts chained in a row narrow the deck to one lane, and a coffee can hangs from the last one.",
        },
        talk: ["They want paying just to walk down the road. My grandmother paid less to cross into Canada."],
        next: [
          { to: "scattered", when: { type: "count", event: "death", template: "raider", count: 12 } },
          { to: "rising", when: { type: "time", hours: 168 } },
        ],
      },
      scattered: {
        id: "scattered",
        text: "Survivors drove the Rust Gang back. The roads are quieter, for now.",
        announce: "Word spreads from camp to camp: the Rust Gang has been scattered!",
        flags: { "spawn:raider": 0.5 },
        credit: {
          track: "fight", from: "The camps", xp: 40, deed: "helped break the Rust Gang",
          line: "The roads are open again, and people know who opened them.",
        },
        talk: ["Walked here from two camps over and nobody robbed me. First time in a year."],
        next: [{ to: "regrouping", when: { type: "time", hours: 72 } }],
      },
      regrouping: {
        id: "regrouping",
        text: "Smoke signals rise in the east. The Rust Gang has a new leader.",
        announce: "Smoke rises in the east. The Rust Gang is regrouping.",
        flags: { "spawn:raider": 1 },
        talk: ["Smoke in the east again. That's how it started last time."],
        next: [
          { to: "rising", when: { type: "time", hours: 48 } },
          { to: "scattered", when: { type: "count", event: "death", template: "raider", count: 6 } },
        ],
      },
    },
  },
};

export function startPlot(def: PlotDef, now: number): PlotState {
  return { stage: def.start, since: now, counts: [], ...(def.power ? { power: startPower(now) } : {}) };
}

export interface PlotChange {
  state: PlotState;
  changed: boolean;
  announce?: string;
  flags?: Record<string, number | string | boolean>;
  /** Who to thank, and how. */
  credit?: { names: string[]; how: NonNullable<PlotStage["credit"]> };
  /** Who to tell that what they'd built has come undone. */
  loss?: { names: string[]; how: NonNullable<PlotStage["next"][number]["loss"]> };
}

/** Is help on this track any use in this stage, for it or against it? */
export const wantsAid = (stage: PlotStage, track: string) => stage.next.some(({ when }) => when.type === "aid" && (when.track === track || when.over === track));

/** How far along an effort is: what's been done, less what the other side has. */
export const aheadBy = (st: PlotState, when: Extract<PlotTrigger, { type: "aid" }>) => (st.aid?.[when.track] ?? 0) - (when.over ? st.aid?.[when.over] ?? 0 : 0);

/** Each new person who joins an effort others have started is worth this much on top. */
const NEW_HAND = 1;

/** Feed an event (or just the passage of time, with ev undefined) to a plot. `backing`: what its faction can count on (power.ts). Pure. */
export function advancePlot(def: PlotDef, state: PlotState, now: number, ev?: GameEvent, backing = 0): PlotChange {
  const stage = def.stages[state.stage];
  if (!stage) return { state, changed: false };
  const counts = [...state.counts];
  const aid = { ...state.aid };
  const helpers = Object.fromEntries(Object.entries(state.helpers ?? {}).map(([k, v]) => [k, { ...v }]));
  let touched = false;
  const help = (track: string, name: string, points: number) => {
    const list = (helpers[track] ??= {});
    list[name] = (list[name] ?? 0) + points;
    touched = true;
  };
  if (ev?.type === "aid") {
    const track = String(ev.data?.track ?? ""), points = Number(ev.data?.points ?? 0), name = String(ev.data?.name ?? "");
    if (name && points > 0 && wantsAid(stage, track)) {
      const others = Object.keys(helpers[track] ?? {});
      aid[track] = (aid[track] ?? 0) + points + (others.length && !others.includes(name) ? NEW_HAND : 0);
      help(track, name, points);
    }
  }
  let power = state.power;
  if (def.power) {
    power ??= startPower(state.since);
    // Written down now and then, so that a change in what it can count on starts from when it happened.
    if (now - power.at >= HOUR) touched = true;
    power = settle(power, now, backing);
    const did = powerOf(ev, def.power);
    if (did) {
      const res = push(power, did.name, did.points);
      power = res.power;
      touched = true;
      if (res.came > 0) help("power", did.name, res.came);
    }
  }
  let matched = false;
  for (let i = 0; i < stage.next.length; i++) {
    const { when } = stage.next[i]!;
    if (when.type !== "count" || !ev || counted(ev) !== when.event) continue;
    if (when.template && ev.data?.template !== when.template) continue;
    if (when.faction && ev.data?.faction !== when.faction) continue;
    counts[i] = (counts[i] ?? 0) + 1;
    matched = true;
  }
  if (matched) for (const id of (ev?.data?.credit as string[] | undefined) ?? []) help("fight", id.replace(/^p:/, ""), 1);
  const way = stage.next.find(({ when }, i) =>
    when.type === "time" ? now - state.since >= when.hours * 3_600_000
      : when.type === "aid" ? aheadBy({ ...state, aid }, when) >= when.need
        : when.type === "power" ? ("below" in when ? power!.n < when.below : power!.n >= when.atLeast)
          : (counts[i] ?? 0) >= when.count);
  const kept = power ? { power } : {};
  if (!way) return { state: { ...state, counts, aid, helpers, ...kept }, changed: matched || touched };
  const next = def.stages[way.to];
  const how = way.quiet ? undefined : next?.credit;
  const names = how ? Object.keys(helpers[how.track] ?? {}) : [];
  if (how) delete helpers[how.track];
  const stood = { ...state.stood };
  if (def.contest && how) stood[how.track] = [...new Set([...(stood[how.track] ?? []), ...names])];
  const lost = way.loss;
  const sorry = lost ? [...new Set([...(stood[lost.track] ?? []), ...Object.keys(helpers[lost.track] ?? {})])] : [];
  if (lost) { delete stood[lost.track]; delete helpers[lost.track]; }
  const again = way.to === def.start;
  // In a contest, whoever loosened one side's hold is still owed for it when their own side wins.
  const fresh = again && !def.contest && !def.power;
  return {
    state: { stage: way.to, since: now, counts: [], aid: {}, helpers: fresh ? {} : helpers, round: (state.round ?? 0) + (again ? 1 : 0), ...(def.contest ? { stood } : {}), ...kept },
    changed: true,
    announce: way.quiet ? undefined : next?.announce,
    flags: next?.flags,
    credit: how && names.length ? { names, how } : undefined,
    loss: lost && sorry.length ? { names: sorry, how: lost } : undefined,
  };
}

/** Does any plot care about this event? Lets areas avoid forwarding noise. */
/** Somebody put out of the fight counts the same as somebody killed, once. */
const counted = (ev: GameEvent): GameEvent["type"] | undefined => (ev.type !== "death" && ev.type !== "knockout" ? ev.type : ev.data?.beaten ? undefined : "death");

export function plotsCareAbout(plots: Record<string, PlotDef>, ev: GameEvent): boolean {
  return Object.values(plots).some((p) => (!!p.power && !!powerOf(ev, p.power)) ||
    Object.values(p.stages).some((s) =>
      s.next.some((n) => n.when.type === "count" ? n.when.event === counted(ev) && (!n.when.template || n.when.template === ev.data?.template)
        : n.when.type === "aid" && ev.type === "aid" && (n.when.track === ev.data?.track || (!!n.when.over && n.when.over === ev.data?.track))),
    ),
  );
}

/** Does this story reach that region? */
export const plotReaches = (def: PlotDef, region?: string) => !def.region || !region || def.region === region;

/** Where every plot stands, and what those that reach this region change there. */
export function plotFlags(plots: Record<string, PlotDef>, states: Record<string, PlotState>, region?: string): Record<string, number | string | boolean> {
  const out: Record<string, number | string | boolean> = {};
  for (const [id, def] of Object.entries(plots)) {
    const st = states[id];
    if (!st) continue;
    for (const [k, v] of Object.entries(plotReaches(def, region) ? def.stages[st.stage]?.flags ?? {} : {})) {
      // Two stories that both move a price move it twice.
      const was = out[k];
      out[k] = typeof v === "number" && typeof was === "number" && /^(?:spawn|price|economy):/.test(k) ? Math.round(v * was * 1000) / 1000 : v;
    }
    Object.assign(out, { [stageFlag(id)]: st.stage, [roundFlag(id)]: st.round ?? 0 });
  }
  return out;
}

const calls = (n: string) => n.charAt(0).toUpperCase() + n.slice(1);
/** The people who have done most on a track, most first. */
export const helpersOn = (st: PlotState, track: string): string[] =>
  Object.entries(st.helpers?.[track] ?? {}).sort((a, b) => b[1] - a[1]).map(([n]) => calls(n));

/** Who's ahead in a contest: -1 (the first side has it) to 1 (the second does). */
export function balance(def: PlotDef, st: PlotState): number {
  const [a, b] = def.contest!, stage = def.stages[st.stage]!;
  const share = (track: string) => Math.max(0, ...stage.next.flatMap(({ when }) => (when.type === "aid" && when.track === track ? [aheadBy(st, when) / when.need] : [])));
  return Math.max(-1, Math.min(1, share(b!.track) - share(a!.track)));
}

/** How a contest is going, and who's in it on each side. */
function contestLines(def: PlotDef, st: PlotState): string[] {
  const at = balance(def, st), ahead = def.contest![at < 0 ? 0 : 1]!, by = Math.abs(at);
  const sides = def.contest!.flatMap(({ track, name }) => {
    const who = helpersOn(st, track);
    return who.length ? [`${who.length > 4 ? `${who.slice(0, 4).join(", ")} and others` : who.join(who.length === 2 ? " and " : ", ")} for ${name}`] : [];
  });
  return [
    ...(by >= 0.7 ? [`It could go to ${ahead.name} any day now.`] : by >= 0.3 ? [`It's leaning toward ${ahead.name}.`] : []),
    ...(sides.length ? [`Working on it: ${sides.join("; ")}.`] : []),
  ];
}

/** One plot's line in the news, with how a shared effort is going and who's in on it. */
export function plotNews(def: PlotDef, st: PlotState): string | undefined {
  const stage = def.stages[st.stage];
  if (!stage?.text || stage.quiet) return undefined;
  if (def.contest) return `* ${def.title}: ${[stage.text, ...contestLines(def, st)].join(" ")}`;
  const parts = [stage.text];
  const m = stage.measure;
  if (m) {
    const need = stage.next.reduce((n, x) => (x.when.type === "aid" && x.when.track === m.track ? x.when.need : n), 1);
    const share = Math.min(0.999, (st.aid?.[m.track] ?? 0) / need);
    parts.push(m.lines[Math.floor(share * m.lines.length)]!);
    const who = helpersOn(st, m.track);
    if (who.length) parts.push(`People speak well of ${who.length > 4 ? `${who.slice(0, 4).join(", ")} and others` : who.join(who.length === 2 ? " and " : ", ")}.`);
  }
  return `* ${def.title}: ${parts.join(" ")}`;
}

/** Runs that didn't get where they were going, and when, so whoever sent them remembers. */
export type RunLoss = { at: number; how: "kept" | "lost" | "seized" | "late" | "returned" };
export const lossesOf = (p: Entity): Record<string, RunLoss> => (p.attrs?.runLost as Record<string, RunLoss> | undefined) ?? {};
/** Game hours before they'd try you again, by what happened to the last one. */
const FORGIVES: Record<RunLoss["how"], number> = { returned: 12, seized: 60, lost: 96, late: 120, kept: 240 };

/** Is this run there to be taken? Repeating ones come round again, and a lost one is forgiven in time. */
function runOpen(def: QuestDef, p: Entity): boolean {
  const run = def.run!, log = questLog(p), old = log[def.id], loss = lossesOf(p)[def.id];
  if (old && !(old.done && run.every !== undefined && p.updatedAt - (old.doneAt ?? 0) >= run.every * HOUR)) return false;
  if (loss && p.updatedAt - loss.at < FORGIVES[loss.how] * HOUR) return false;
  if (((p.attrs?.runsDone as number | undefined) ?? 0) < (run.proven ?? 0)) return false;
  return (def.requires ?? []).every((r) => log[r]?.done && !log[r]!.failed);
}

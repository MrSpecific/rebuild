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

import type { Entity, GameEvent } from "./types";

export type Objective =
  | { type: "kill"; template: string; count: number; label: string }
  | { type: "collect"; template: string; count: number; label: string }
  | { type: "visit"; area: string; label: string }
  | { type: "world_flag"; flag: string; label: string };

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
  /** flags: player flags set on completion (e.g. a free ferry pass). */
  rewards: { xp: number; scrap?: number; items?: string[]; flags?: string[] };
  /** Who gives it, for quests given in dialogue (a character id). Informational. */
  givenBy?: string;
  /** Player-facing directions for reporting back, used by the journal and dialogue. */
  returnTo?: string;
}

export interface QuestProgress {
  /** Count per objective, by index. */
  counts: number[];
  done?: boolean;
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
    rewards: { xp: 80, items: ["backpack"] },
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
    offer: "Tom lowers his voice. \"Haven't heard from the stilt village in a month. Go see they're still standing. Ferry from Riverside, or the long levee path.\"",
    reminder: "\"Stilt village. South of Riverside. Go look.\"",
    complete: "\"Still there? Good. Good.\" He looks older and younger at once. \"That's worth something.\"",
    objectives: [{ type: "visit", area: "stilt_village", label: "Reach the Stilt Village in the Marshes" }],
    rewards: { xp: 60, scrap: 15 },
  },
  grill_supplies: {
    id: "grill_supplies",
    title: "Meat for the Grill",
    giver: "", givenBy: "cook",
    returnTo: "Talk to the cook at Mile 40 Rest Stop ('talk cook').",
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
    returnTo: "Talk to the cook at Mile 40 Rest Stop ('talk cook').",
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

export function canOffer(def: QuestDef, p: Entity): boolean {
  const log = questLog(p);
  if (log[def.id]) return false;
  return (def.requires ?? []).every((r) => log[r]?.done);
}

/** Recover durable exploration and world changes; never invent kill credit or replenish collected items. */
export function reconcileQuestProgress(defs: Record<string, QuestDef>, p: Entity, areaId: string, worldFlags: Record<string, number | string | boolean> = {}): string[] {
  const visited = new Set([...((p.attrs?.visited as string[] | undefined) ?? []), areaId]);
  const lines: string[] = [];
  for (const [id, prog] of Object.entries(questLog(p))) {
    const def = defs[id];
    if (!def || prog.done) continue;
    def.objectives.forEach((o, i) => {
      const met = o.type === "visit" ? visited.has(o.area) : o.type === "world_flag" && !!worldFlags[o.flag];
      if (!met || (prog.counts[i] ?? 0) >= 1) return;
      prog.counts[i] = 1;
      lines.push(`[${def.title}] ${o.label}: done${o.type === "visit" ? " (you've been there)" : ""}`);
    });
  }
  return lines;
}

/** Current objectives and a concrete next step, shared by the journal and quest givers. */
export function questStatus(def: QuestDef, prog: QuestProgress, countHeld: (t: string) => number): string[] {
  const lines = [`${def.title}:`];
  def.objectives.forEach((o, i) => {
    const n = o.type === "collect" ? countHeld(o.template) : prog.counts[i] ?? 0;
    const need = o.type === "visit" || o.type === "world_flag" ? 1 : o.count;
    lines.push(`  ${n >= need ? "[x]" : "[ ]"} ${o.label} (${Math.min(n, need)}/${need})`);
  });
  lines.push(objectivesMet(def, prog, countHeld)
    ? `Ready to report back. ${def.returnTo ?? "Talk to the quest giver."}`
    : def.reminder);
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
      if (o.type === "kill" && ev.type === "death" && ev.data?.template === o.template && have < o.count) {
        const credited = (ev.data?.credit as string[] | undefined) ?? [];
        if (credited.includes(p.id)) {
          prog.counts[i] = have + 1;
          lines.push(`[${def.title}] ${o.label}: ${prog.counts[i]}/${o.count}`);
        }
      }
      if (o.type === "visit" && ev.type === "enter" && ev.actor === p.id && areaId === o.area && have < 1) {
        prog.counts[i] = 1;
        lines.push(`[${def.title}] ${o.label}: done`);
      }
    });
  }
  return lines;
}

/** Recorded objectives done; collected items must still be held at turn-in. */
export function objectivesMet(def: QuestDef, prog: QuestProgress, countHeld: (t: string) => number): boolean {
  return def.objectives.every((o, i) => {
    if (o.type === "collect") return countHeld(o.template) >= o.count;
    if (o.type === "visit" || o.type === "world_flag") return (prog.counts[i] ?? 0) >= 1;
    return (prog.counts[i] ?? 0) >= o.count;
  });
}

// ---------- World plots ----------

export type PlotTrigger =
  /** Advance after `count` matching events anywhere in the world. */
  | { type: "count"; event: GameEvent["type"]; template?: string; faction?: string; count: number }
  /** Advance after this many game hours in the stage. */
  | { type: "time"; hours: number };

export interface PlotStage {
  id: string;
  /** Shown by the 'news' command. */
  text: string;
  /** Broadcast to every online player on entering this stage. */
  announce?: string;
  /** World flags set on entering this stage. */
  flags?: Record<string, number | string | boolean>;
  /** Possible ways out of this stage; the first to fire wins. */
  next: { to: string; when: PlotTrigger }[];
}

export interface PlotDef {
  id: string;
  title: string;
  start: string;
  stages: Record<string, PlotStage>;
}

export interface PlotState {
  stage: string;
  since: number;
  /** Count per transition index in the current stage. */
  counts: number[];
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
        next: [{ to: "scattered", when: { type: "count", event: "death", template: "raider", count: 10 } }],
      },
      scattered: {
        id: "scattered",
        text: "Survivors drove the Rust Gang back. The roads are quieter, for now.",
        announce: "Word spreads from camp to camp: the Rust Gang has been scattered!",
        flags: { "spawn:raider": 0.5 },
        next: [{ to: "regrouping", when: { type: "time", hours: 72 } }],
      },
      regrouping: {
        id: "regrouping",
        text: "Smoke signals rise in the east. The Rust Gang has a new leader.",
        announce: "Smoke rises in the east. The Rust Gang is regrouping.",
        flags: { "spawn:raider": 1 },
        next: [
          { to: "rising", when: { type: "time", hours: 48 } },
          { to: "scattered", when: { type: "count", event: "death", template: "raider", count: 6 } },
        ],
      },
    },
  },
};

export function startPlot(def: PlotDef, now: number): PlotState {
  return { stage: def.start, since: now, counts: [] };
}

export interface PlotChange {
  state: PlotState;
  changed: boolean;
  announce?: string;
  flags?: Record<string, number | string | boolean>;
}

/** Feed an event (or just the passage of time, with ev undefined) to a plot. Pure. */
export function advancePlot(def: PlotDef, state: PlotState, now: number, ev?: GameEvent): PlotChange {
  const stage = def.stages[state.stage];
  if (!stage) return { state, changed: false };
  const counts = [...state.counts];
  for (let i = 0; i < stage.next.length; i++) {
    const { to, when } = stage.next[i]!;
    let fire = false;
    if (when.type === "time") {
      fire = now - state.since >= when.hours * 3_600_000;
    } else if (ev && ev.type === when.event) {
      const okT = !when.template || ev.data?.template === when.template;
      const okF = !when.faction || ev.data?.faction === when.faction;
      if (okT && okF) {
        counts[i] = (counts[i] ?? 0) + 1;
        fire = counts[i]! >= when.count;
      }
    }
    if (fire) {
      const next = def.stages[to];
      return {
        state: { stage: to, since: now, counts: [] },
        changed: true,
        announce: next?.announce,
        flags: next?.flags,
      };
    }
  }
  return { state: { ...state, counts }, changed: counts.some((c, i) => c !== state.counts[i]) };
}

/** Does any plot care about this event? Lets areas avoid forwarding noise. */
export function plotsCareAbout(plots: Record<string, PlotDef>, ev: GameEvent): boolean {
  return Object.values(plots).some((p) =>
    Object.values(p.stages).some((s) =>
      s.next.some((n) => n.when.type === "count" && n.when.event === ev.type &&
        (!n.when.template || n.when.template === ev.data?.template)),
    ),
  );
}

import { needsUrination } from "./urination";
import { hygieneChips } from "./hygiene";
import { needStrain, needStrainNote } from "./need-pressure";
/**
 * Buffs, debuffs and statuses: knocked down, poisoned, well fed and the like.
 *
 * Every status is a row in STATUSES: how long it lasts, how it stacks, what it does to
 * rolls (mods), what it stops you doing (blocks), and what it does over time (perHour).
 * Entities carry the live ones in `e.statuses`, keyed by id, with game-time expiry.
 *
 * Some things shown as statuses already live elsewhere (bleeding, stunned, resting,
 * unconscious, tied up, hungry...). `statusView` folds those in for display, so the
 * status bar shows one list.
 */
import { rideChip } from "./transport";
import { burdenNote, burdenOf } from "./carry";
import { HOUR, MINUTE } from "./config";
import { t } from "./markup";
import type { AreaState, Out } from "./state";
import type { Entity } from "./types";

/** What a status can modify. Each is added to the matching roll (per stack). */
export type StatusMod = "attack" | "defense" | "search" | "str" | "agi" | "end" | "wits";
/** What a status can stop. */
export type StatusBlock = "move" | "attack" | "flee" | "craft";

export interface StatusDef {
  name: string;
  kind: "buff" | "debuff" | "status";
  /** Default length in game minutes (the game clock runs faster than real time). */
  minutes: number;
  /** refresh: reset the timer. extend: add the time. stack: add a stack (and refresh), up to maxStacks. */
  stacking: "refresh" | "extend" | "stack";
  maxStacks?: number;
  mods?: Partial<Record<StatusMod, number>>;
  blocks?: StatusBlock[];
  /** Over time, per stack: hp (+ heals, - hurts; never kills on its own), energy, hunger, thirst. */
  perHour?: { hp?: number; energy?: number; hunger?: number; thirst?: number };
  /** No natural healing while it lasts (poison). */
  stopsHealing?: boolean;
  /** Shown in the status bar tooltip and 'status'. */
  note: string;
  start: string;
  end: string;
  /** Others see this when it starts on someone ("{name}" is replaced). */
  seen?: string;
  /** Commands that end it ('stand' ends knocked down). */
  endedBy?: string[];
  /** Item templates or capability tags that cure it ('use herbs'). */
  curedBy?: string[];
  /** Can't have both: gaining one removes the others. */
  replaces?: string[];
}

export const STATUSES: Record<string, StatusDef> = {
  hearty_meal: {
    name: "hearty meal", kind: "buff", minutes: 120, stacking: "refresh", mods: { end: 1 }, perHour: { hunger: -2 },
    replaces: ["comfort_food", "trail_fuel"],
    note: "+1 endurance and 2 less hunger per hour. Replaces other special meal benefits.",
    start: "That substantial meal should keep you going.", end: "The hearty meal's extra sustenance fades.",
  },
  comfort_food: {
    name: "comfort food", kind: "buff", minutes: 90, stacking: "refresh", perHour: { hp: 1, energy: 2 },
    replaces: ["hearty_meal", "trail_fuel"],
    note: "Recover 1 HP and 2 energy per hour; does not stop bleeding. Replaces other special meal benefits.",
    start: "A familiar, comforting meal helps you settle.", end: "The comfort of the meal fades.",
  },
  trail_fuel: {
    name: "trail fuel", kind: "buff", minutes: 180, stacking: "refresh", perHour: { energy: 3, thirst: 2 },
    replaces: ["hearty_meal", "comfort_food"],
    note: "+3 energy and +2 thirst per hour. Replaces other special meal benefits; bring water.",
    start: "The dense trail food gives you a steady reserve of energy.", end: "The trail food's extra energy has run its course.",
  },
  mending: {
    name: "mending", kind: "buff", minutes: 120, stacking: "refresh", perHour: { hp: 2 },
    note: "Recover 2 HP per hour; does not stop bleeding.", start: "Your wounds feel less raw.", end: "The mending effect fades.",
  },
  focused: {
    name: "focused", kind: "buff", minutes: 60, stacking: "refresh", mods: { search: 2, wits: 1 },
    note: "+2 search and +1 wits.", start: "Small details stand out clearly.", end: "Your sharpened focus fades.",
  },
  enduring: {
    name: "enduring", kind: "buff", minutes: 120, stacking: "refresh", mods: { end: 2 }, perHour: { energy: 4 },
    note: "+2 endurance and +4 energy per hour.", start: "You find a steadier pace.", end: "The tonic's endurance boost fades.",
  },
  guarded: {
    name: "guarded", kind: "buff", minutes: 60, stacking: "refresh", mods: { defense: 2 },
    note: "+2 defense.", start: "You brace yourself more firmly.", end: "The balm's guarding effect fades.",
  },
  tunnel_vision: {
    name: "tunnel vision", kind: "debuff", minutes: 60, stacking: "refresh", mods: { defense: -1 },
    note: "Narrow focus: -1 defense.", start: "Your attention narrows too much.", end: "Your wider awareness returns.",
  },
  dry_mouth: {
    name: "dry mouth", kind: "debuff", minutes: 120, stacking: "refresh", perHour: { thirst: 6 },
    note: "The tonic dries you out: +6 thirst per hour.", start: "Your mouth feels dry.", end: "Your mouth no longer feels so dry.",
  },
  stiff: {
    name: "stiff", kind: "debuff", minutes: 60, stacking: "refresh", mods: { agi: -1 },
    note: "The guard balm leaves you stiff: -1 agility.", start: "Your movements become stiff.", end: "You can move freely again.",
  },
  exposed: {
    name: "exposed after rushing", kind: "debuff", minutes: 1, stacking: "refresh", mods: { defense: -2 },
    note: "A committed rush leaves you exposed: -2 defense for one minute.",
    start: "Your rush leaves you exposed (-2 defense).", end: "You recover your guard after rushing.",
  },
  caffeinated: {
    name: "caffeinated", kind: "buff", minutes: 60, stacking: "refresh", mods: { search: 1 },
    note: "Caffeine: +1 to searching. More caffeine while this lasts can cause jitters.",
    start: "You feel a little more alert.", end: "The caffeine lift fades.",
  },
  jitters: {
    name: "jittery", kind: "debuff", minutes: 45, stacking: "refresh", mods: { attack: -1, agi: -1 },
    note: "Too much caffeine: -1 attack and agility.", start: "Your hands feel unsteady.", end: "Your hands settle.",
  },
  tipsy: {
    name: "intoxicated", kind: "debuff", minutes: 90, stacking: "stack", maxStacks: 3,
    mods: { attack: -1, defense: -1, search: -1 },
    note: "Alcohol impairs attack, defense and search by 1 per stack (maximum 3).",
    start: "Your coordination slips a little.", end: "Your head clears.",
  },
  pain_relief: {
    name: "pain relief", kind: "buff", minutes: 120, stacking: "refresh", mods: { end: 1 },
    note: "Game effect: +1 endurance. Does not restore HP or stop bleeding.",
    start: "The aches feel less distracting.", end: "The pain-relief effect wears off.",
  },
  allergy_relief: {
    name: "allergy relief", kind: "buff", minutes: 120, stacking: "refresh", mods: { wits: 1 },
    note: "Game effect: +1 wits.", start: "You feel a little clearer-headed.", end: "The allergy-relief effect wears off.",
  },
  settled_stomach: {
    name: "settled stomach", kind: "buff", minutes: 90, stacking: "refresh", mods: { end: 1 },
    note: "Game effect: +1 endurance. Does not cure poison or sickness.",
    start: "Your stomach feels more settled.", end: "The stomach-relief effect wears off.",
  },
  drowsy: {
    name: "drowsy", kind: "debuff", minutes: 90, stacking: "refresh", mods: { attack: -1, search: -1 },
    note: "Drowsiness: -1 attack and search.", start: "Your eyelids feel heavy.", end: "The drowsiness lifts.",
  },
  soothed: {
    name: "soothed", kind: "buff", minutes: 60, stacking: "refresh", perHour: { energy: 2 },
    note: "A soothing drink: recover 2 extra energy per hour.", start: "You take a quiet breath.", end: "The soothing feeling fades.",
  },
  knocked_down: {
    name: "knocked down", kind: "debuff", minutes: 2, stacking: "refresh",
    mods: { attack: -4, defense: -4 }, blocks: ["move", "flee"],
    note: "On the ground: -4 to attack and defense, can't move. 'stand' to get up.",
    start: "You're knocked to the ground!", end: "You scramble back to your feet.",
    seen: "{name} goes down hard!", endedBy: ["stand"], replaces: ["off_balance"],
  },
  held: {
    name: "held", kind: "debuff", minutes: 2, stacking: "refresh",
    mods: { attack: -4, defense: -4 }, blocks: ["move", "flee"],
    note: "Somebody has hold of you: -4 to attack and defense, can't move. 'struggle' to break free.",
    start: "You're held fast!", end: "You're loose again.", endedBy: ["struggle"],
  },
  pinned: {
    name: "pinned down", kind: "debuff", minutes: 0.6, stacking: "refresh", mods: { attack: -2 },
    note: "Somebody's keeping your head down: -2 to attack for a moment. Getting behind something ends it.",
    start: "You keep your head down.", end: "The shooting lets up, and you can lift your head.",
  },
  gritty: {
    name: "grit in your eyes", kind: "debuff", minutes: 0.6, stacking: "refresh", mods: { attack: -2 },
    note: "Grit in your eyes: -2 to attack for a moment.", start: "Your eyes stream.", end: "You blink your eyes clear.",
  },
  rallied: {
    name: "rallied", kind: "buff", minutes: 1.2, stacking: "refresh", mods: { attack: 1 },
    note: "Steadied by whoever's in charge: +1 to attack.", start: "You steady.", end: "The moment passes.",
  },
  shaken: {
    name: "shaken", kind: "debuff", minutes: 2, stacking: "refresh", mods: { attack: -2 },
    note: "Losing heart: -2 to attack.", start: "Your nerve goes.", end: "You pull yourself together.",
  },
  off_balance: {
    name: "off balance", kind: "debuff", minutes: 0.5, stacking: "refresh",
    mods: { defense: -2 },
    note: "Stumbling: -2 defense for a moment.",
    start: "You stumble, off balance.", end: "You get your footing back.", seen: "{name} stumbles.",
  },
  poisoned: {
    name: "poisoned", kind: "debuff", minutes: 90, stacking: "stack", maxStacks: 3,
    mods: { attack: -1, str: -1 }, perHour: { hp: -3, energy: -4 }, stopsHealing: true,
    note: "Poison: -1 attack and strength, no natural healing, slowly losing health (per dose). Herbs or medicine help.",
    start: "A sick heat spreads through you. You've been poisoned.", end: "The poison has worked its way out of you.",
    curedBy: ["medicinal_herbs", "antidote"],
  },
  sick: {
    name: "sick", kind: "debuff", minutes: 180, stacking: "refresh",
    mods: { attack: -1, search: -1 }, perHour: { energy: -6, thirst: 4 },
    note: "Queasy: -1 to attack and searching; tires you and dries you out. Herbs help.",
    start: "Your stomach turns. That didn't agree with you.", end: "Your stomach settles.",
    curedBy: ["medicinal_herbs"], replaces: ["well_fed"],
  },
  well_fed: {
    name: "well fed", kind: "buff", minutes: 240, stacking: "refresh",
    mods: { end: 1 }, perHour: { hp: 2 },
    note: "A full belly: +1 endurance, and wounds heal faster.",
    start: "You're pleasantly full.", end: "The full feeling has worn off.",
  },
  nourished: {
    name: "eating well", kind: "buff", minutes: 480, stacking: "stack", maxStacks: 3,
    note: "Good food, and different kinds of it: energy and health come back faster, and exercise does you more good.",
    start: "That was proper food. You can feel it doing you good.", end: "It's been a while since you had a good meal.",
  },
  dressed: {
    name: "wounds dressed", kind: "buff", minutes: 240, stacking: "refresh", perHour: { hp: 3 },
    note: "Clean and bandaged: wounds heal faster.",
    start: "Your wounds are clean and covered.", end: "The dressing has done its work.",
  },
  rested: {
    name: "well rested", kind: "buff", minutes: 360, stacking: "refresh",
    mods: { wits: 1, search: 2, attack: 1 },
    note: "A good night's sleep: +1 attack, +2 to searching.",
    start: "You feel sharp and well rested.", end: "The edge from a good sleep has faded.",
  },
  smoke: {
    name: "choking on smoke", kind: "debuff", minutes: 20, stacking: "refresh",
    mods: { attack: -1, search: -3, wits: -1 }, perHour: { energy: -10 },
    note: "Smoke in your lungs and eyes: -1 attack, -3 to searching, and it tires you. Get to clean air.",
    start: "Smoke stings your eyes and claws at your throat. You cough and cough.", end: "Your lungs clear.",
    seen: "{name} doubles over coughing.",
  },
  burned: {
    name: "burned", kind: "debuff", minutes: 120, stacking: "stack", maxStacks: 3,
    mods: { str: -1, agi: -1 }, perHour: { hp: -2 },
    note: "Burns: -1 strength and agility, and they hurt (per stack). A bandage or herbs help.",
    start: "Your skin blisters where the flames caught you.", end: "Your burns have scabbed over.",
    curedBy: ["medical", "medicinal_herbs"],
  },
  warm: {
    name: "warm", kind: "buff", minutes: 120, stacking: "refresh",
    mods: { agi: 1 }, perHour: { energy: 3 },
    note: "Warmed through by a fire: protects against cold exposure and extra hunger, +1 agility, and you recover a little energy.",
    start: "Warmth soaks into your hands and bones.", end: "The fire's warmth has worn off.",
  },
  refreshed: {
    name: "refreshed", kind: "buff", minutes: 60, stacking: "refresh", perHour: { energy: 2 },
    note: "Clean, for once: recover 2 extra energy per hour.", start: "You feel fresher.", end: "The day has settled on you again.",
  },
  wet: {
    name: "wet", kind: "status", minutes: 30, stacking: "refresh",
    note: "Soaked skin and clothes. Air-dries in 30 minutes; 'dry off' with a towel or rag, or warm up at a fire.",
    start: "Water drips from your clothes.", end: "Your clothes have dried out.",
  },
  chilled: {
    name: "chilled", kind: "debuff", minutes: 45, stacking: "refresh", mods: { agi: -1 }, perHour: { energy: -4 },
    note: "Cold water leaves you shivering: -1 agility and 4 energy lost per hour. Warm up by a fire.",
    start: "The cold water leaves you shivering.", end: "The shivering eases.",
  },
  lucky: {
    name: "lucky", kind: "buff", minutes: 90, stacking: "refresh", mods: { search: 1 }, replaces: ["unlucky"],
    note: "Things seem to turn up: +1 to searching.", start: "You feel lucky.", end: "The lucky feeling has gone.",
  },
  unlucky: {
    name: "unlucky", kind: "debuff", minutes: 120, stacking: "refresh", mods: { search: -1 }, replaces: ["lucky"],
    note: "Probably nothing: -1 to searching.", start: "A small cold feeling settles between your shoulders.", end: "The cold feeling lifts.",
  },
  heartened: {
    name: "heartened", kind: "buff", minutes: 60, stacking: "refresh", mods: { wits: 1 }, perHour: { energy: 2 },
    note: "There's still some good in the world: +1 wits, and you tire more slowly.", start: "It gets into you, and something unclenches.", end: "The good of it wears off, slowly.",
  },
  encouraged: {
    name: "encouraged", kind: "buff", minutes: 20, stacking: "refresh",
    mods: { attack: 1, defense: 1, search: 1 },
    note: "Someone has your back: +1 to attack, defense and searching.",
    start: "You feel braver with a friend watching your back.", end: "The rush of encouragement fades.",
  },
};

export interface ActiveStatus { until: number; stacks: number; since: number; at: number }

function live(e: Entity, now: number): [string, ActiveStatus, StatusDef][] {
  const out: [string, ActiveStatus, StatusDef][] = [];
  for (const [id, st] of Object.entries(e.statuses ?? {})) {
    const def = STATUSES[id];
    if (def && st.until > now) out.push([id, st, def]);
  }
  return out;
}

export function hasStatus(e: Entity, id: string, now: number): boolean {
  return (e.statuses?.[id]?.until ?? 0) > now;
}

/** How many stacks of it they have just now. */
export const stacksOf = (e: Entity, id: string, now: number): number => (hasStatus(e, id, now) ? e.statuses![id]!.stacks : 0);

/** Total modifier from statuses for one roll. */
export function statusMod(e: Entity, key: StatusMod, now: number): number {
  let n = 0;
  for (const [, st, def] of live(e, now)) n += (def.mods?.[key] ?? 0) * st.stacks;
  return n;
}

/** Active bleeding and effects such as poison stop passive healing. */
export function healingStopped(e: Entity, now: number): boolean {
  return (e.conditions?.bleeding?.until ?? 0) > now || live(e, now).some(([, , d]) => d.stopsHealing);
}

/** The status that stops this action, if any. */
export function blockedBy(e: Entity, action: StatusBlock, now: number): StatusDef | undefined {
  return live(e, now).find(([, , d]) => d.blocks?.includes(action))?.[2];
}

/** Put a status on someone (or add a stack / more time). Messages go to them and the room. */
export function addStatus(state: AreaState, e: Entity, id: string, now: number, out?: Out, opts: { minutes?: number; quiet?: boolean } = {}): boolean {
  const def = STATUSES[id];
  if (!def) return false;
  if (id === "smoke" && Object.values(e.equipment?.gear ?? {}).some((g) => state.get(g)?.attrs?.filtersAir)) return false;
  const all = (e.statuses ??= {});
  for (const r of def.replaces ?? []) delete all[r];
  const len = (opts.minutes ?? def.minutes) * MINUTE;
  const cur = all[id] && all[id]!.until > now ? all[id] : undefined;
  if (cur) {
    if (def.stacking === "extend") cur.until += len;
    else cur.until = now + len;
    if (def.stacking === "stack") cur.stacks = Math.min(def.maxStacks ?? 99, cur.stacks + 1);
  } else {
    all[id] = { until: now + len, stacks: 1, since: now, at: now };
  }
  state.touch(e);
  if (out && !opts.quiet) {
    const st = all[id]!;
    const more = cur && def.stacking === "stack" ? (st.stacks > cur.stacks || st.stacks === def.maxStacks ? " It's getting worse." : "") : "";
    if (e.kind === "player") out.to(e.id, t(def.kind === "buff" ? "good" : "bad", cur && def.stacking !== "stack" ? def.start : def.start + more));
    if (def.seen) out.room(def.seen.replace("{name}", e.name.replace(/^./, (c) => c.toUpperCase())), e.id);
  }
  return true;
}

export function removeStatus(state: AreaState, e: Entity, id: string, out?: Out): boolean {
  const st = e.statuses?.[id];
  if (!st) return false;
  delete e.statuses![id];
  state.touch(e);
  if (out && e.kind === "player") out.to(e.id, STATUSES[id]?.end ?? "");
  return true;
}

/** Statuses a command ends ('stand' ends knocked down). Returns true if one ended. */
export function endByCommand(state: AreaState, e: Entity, cmd: string, now: number, out: Out): boolean {
  let any = false;
  for (const [id, , def] of live(e, now)) {
    if (def.endedBy?.includes(cmd)) any = removeStatus(state, e, id, out) || any;
  }
  return any;
}

/** Statuses this item would cure. */
export function curesOf(item: Entity, e: Entity, now: number): string[] {
  const tags = (item.attrs?.tags as string[] | undefined) ?? [];
  return live(e, now).filter(([, , d]) => d.curedBy?.some((c) => c === item.template || tags.some((tg) => tg.split(":")[0] === c))).map(([id]) => id);
}

/**
 * Over-time effects and expiry, from `start` to `now` (game ms). Called from the lazy sim,
 * so it works the same whether a minute or a day has passed.
 */
export function advanceStatuses(state: AreaState, e: Entity, start: number, now: number, out: Out): void {
  if (!e.statuses) return;
  const healingBlocked = healingStopped(e, start);
  for (const [id, st] of Object.entries(e.statuses)) {
    const def = STATUSES[id];
    if (!def) {
      delete e.statuses[id];
      continue;
    }
    const from = Math.max(start, st.at);
    const to = Math.min(now, st.until);
    if (to > from && def.perHour) {
      const h = ((to - from) / HOUR) * st.stacks;
      const p = def.perHour;
      if (p.hp && e.stats && (p.hp < 0 || !healingBlocked)) {
        const before = e.stats.hp + (e.stats.hpCarry ?? 0);
        // Poison and sickness wear you down but never kill on their own.
        const next = Math.min(e.stats.maxHp, Math.max(Math.min(before, 1), before + p.hp * h));
        const whole = Math.floor(next);
        e.stats.hp = whole;
        e.stats.hpCarry = next - whole;
      }
      if (e.needs) {
        if (p.energy) e.needs.energy = Math.max(0, Math.min(100, (e.needs.energy ?? 100) + p.energy * h));
        if (p.hunger) e.needs.hunger = Math.max(0, Math.min(100, e.needs.hunger + p.hunger * h));
        if (p.thirst) e.needs.thirst = Math.max(0, Math.min(100, e.needs.thirst + p.thirst * h));
      }
    }
    st.at = Math.max(st.at, Math.min(now, st.until));
    if (now >= st.until) {
      delete e.statuses[id];
      if (e.kind === "player" && e.player?.online) out.to(e.id, def.end);
    }
    state.touch(e);
  }
  if (!Object.keys(e.statuses).length) delete e.statuses;
}

/** One status chip for the status bar. */
export interface StatusChip {
  id: string;
  name: string;
  kind: "buff" | "debuff" | "status";
  note: string;
  stacks?: number;
  /** Real seconds left, when it runs out on its own. */
  secondsLeft?: number;
}

/** Everything affecting someone right now, for the status bar and 'status'. */
export function statusView(state: AreaState, e: Entity, now: number): StatusChip[] {
  const scale = state.config.time.scale;
  const secs = (until: number) => Math.max(1, Math.round((until - now) / 1000 / scale));
  const chips: StatusChip[] = [...hygieneChips(e)];
  if (needsUrination(e, now)) chips.push({ id: "urination", name: "bathroom break", kind: "status", note: "Use 'urinate' or 'pee' before continuing travel. No stat penalties." });
  const c = e.conditions ?? {};
  if (c.unconsciousUntil && c.unconsciousUntil > now) chips.push({ id: "unconscious", name: "unconscious", kind: "debuff", note: "Out cold. Someone can 'revive' you.", secondsLeft: secs(c.unconsciousUntil) });
  if (c.bound) chips.push({ id: "bound", name: "tied up", kind: "debuff", note: "Tied up: can't move or fight. Someone has to free you." });
  if (c.bleeding && c.bleeding.until > now) chips.push({ id: "bleeding", name: "bleeding", kind: "debuff", note: "Losing HP after combat too. A bandage stops it, or hold pressure with 'compress'. Health, food and hydration improve clotting chances." });
  if (c.bleeding?.compression && c.bleeding.compression.until > now) chips.push({ id: "compression", name: "holding pressure", kind: "status", note: "Blood loss is suppressed while you hold pressure. Stay still; moving or fighting interrupts it.", secondsLeft: secs(c.bleeding.compression.until) });
  if (c.stunnedUntil && c.stunnedUntil > now) chips.push({ id: "stunned", name: "dazed", kind: "debuff", note: "Dazed: can't attack for a moment.", secondsLeft: secs(c.stunnedUntil) });
  const ride = rideChip(state, e);
  if (ride) chips.push({ ...ride, kind: "status" });
  if (c.resting === "meditate") chips.push({ id: "meditating", name: "meditating", kind: "status", note: "Meditating: energy comes back quickly, for as long as it stays quiet. 'stand' to get going." });
  else if (c.resting) chips.push({ id: c.resting === "sleep" ? "sleeping" : "resting", name: c.resting === "sleep" ? "asleep" : "resting", kind: "status", note: c.resting === "sleep" ? "Asleep: energy and health come back. 'wake' to get up." : "Resting: energy and health come back. 'stand' to get going." });
  for (const [id, st, def] of live(e, now)) {
    chips.push({ id, name: def.name, kind: def.kind, note: def.note, stacks: st.stacks > 1 ? st.stacks : undefined, secondsLeft: secs(st.until) });
  }
  const n = e.needs;
  if (n && e.kind === "player") {
    const warn = state.config.needs.warnAt;
    if (n.hunger >= 100) chips.push({ id: "starving", name: "starving", kind: "debuff", note: "Starving: no healing, and fighting is harder. Eat something." });
    else if (n.hunger >= warn) chips.push({ id: "hungry", name: "hungry", kind: "debuff", note: "Hungry: fighting is harder. Eat something." });
    if (n.thirst >= 100) chips.push({ id: "parched", name: "parched", kind: "debuff", note: "Parched: no healing, and fighting is harder. Drink something." });
    else if (n.thirst >= warn) chips.push({ id: "thirsty", name: "thirsty", kind: "debuff", note: "Thirsty: fighting is harder. Drink something." });
    const en = n.energy ?? 100;
    if (en < state.config.energy.minToMove) chips.push({ id: "exhausted", name: "exhausted", kind: "debuff", note: "Too tired for ordinary steps. 'rest' or 'sleep'; long journeys can use recovery stops." });
    else if (en < state.config.energy.warnAt) chips.push({ id: "tired", name: "tired", kind: "debuff", note: "Tired: fighting is harder. 'rest' or 'sleep'." });
  }
  const burden = burdenOf(state, e);
  if (needStrain(state, e)) chips.push({ id: "need-strain", name: needStrain(state, e) === 2 ? "weakened" : "flagging", kind: "debuff", note: needStrainNote(state, e) });
  if (burden.tier) chips.push({ id: "overloaded", name: burden.name, kind: "debuff", note: burdenNote(state, e) });
  return chips;
}

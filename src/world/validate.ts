/**
 * World data check: what the game describes must match what players can interact with,
 * and nobody can get stuck. Run in tests (test/world.test.ts) and in game with '@check'.
 */
import { withForks } from "../engine/forks";
import { battleProblems } from "../engine/battles";
import { CAPABILITIES, capsOf, isCapability } from "../engine/capabilities";
import { COOKING_RECIPES, COOKS, RECIPES, TEMPLATES } from "../engine/content";
import { CHARACTERS } from "../engine/characters";
import { CHECKPOINTS } from "../engine/runs";
import { validateCharacters } from "../engine/dialog";
import { FACTIONS } from "../engine/factions";
import { PLOTS, QUESTS, stageFlag } from "../engine/quests";
import { dressed, tracksOf } from "../engine/story";
import { DISTILLATIONS, FERMENTATIONS } from "../engine/apothecary-catalog";
import { BREWS } from "../engine/refreshments";
import { STATUSES } from "../engine/statuses";
import { environmentIssues } from "../engine/environment";
import { FISH_SPECIES, HABITAT_NAMES } from "../engine/fishing-habitat";
import { SKILLS } from "../engine/progression";
import type { AreaDef, Entity, Exit, Zone } from "../engine/types";

/** Words that, in a description, promise a person you could talk to or meet. */
export const PERSON_WORDS = [
  "ferryman", "boatman", "fisherman", "fisherwoman", "trader", "merchant", "guard", "keeper", "cook", "priest",
  "raider", "raiders", "survivor", "survivors", "man", "woman", "child", "children", "kid", "doctor", "medic",
  "mechanic", "farmer", "hunter", "scavenger", "stranger", "sentry", "lookout",
];

/**
 * Words that, in a description, promise something you could read, pull or poke at. Each one
 * mentioned must be scenery (or a thing that spawns there, or an exit), so "read logbooks" never
 * gets "I don't know 'read'".
 */
export const INTERACT_WORDS = [
  "lever", "levers", "logbook", "logbooks", "desk", "sign", "signs", "bell", "barrel", "barrels", "gate", "list",
  "notice", "noticeboard", "board", "radio", "generator", "pump", "valve", "crank", "safe", "switch", "panel",
  "clipboard", "map", "poster", "graffiti", "terminal", "altar", "candles", "drums", "grease",
  "crate", "crates", "pallet", "pallets", "sack", "sacks", "glovebox", "gloveboxes",
];

/** Exits anyone can use with nothing special: no item, fare, crowd or secret. */
export function freeExit(x: Exit): boolean {
  return !x.requires && !x.fare && !x.needsPeople && !x.hidden;
}

function sceneryWords0(a: AreaDef): string[] {
  return (a.scenery ?? []).flatMap((x) => x.keywords.map((k) => k.toLowerCase()));
}

/** Positive conditions in a "k=v,!x,flag:y" string (negated ones are what's true at the start). */
function conds(when: string | undefined): string[] {
  return (when ?? "").split(",").map((c) => c.trim()).filter((c) => c && !c.startsWith("!"));
}

/** A tool requirement must name something real, and some item must provide it. */
function needIssues(where: string, need: string, supplied: Map<string, boolean>): string[] {
  if (TEMPLATES[need]) return [];
  if (!isCapability(need)) return [`${where} needs unknown "${need}"`];
  if (!supplied.has(need)) supplied.set(need, Object.values(TEMPLATES).some((t) => capsOf(t as Entity).has(need)));
  const some = supplied.get(need);
  return some ? [] : [`${where} needs ${need}, but no item provides it`];
}

/** Names that should be factions, and aren't. */
const strangers = (where: string, ids: Record<string, unknown> | undefined) => Object.keys(ids ?? {}).filter((id) => !FACTIONS[id]).map((id) => `${where}: unknown faction ${id}`);

/** World plots: every stage reachable, able to move on by itself, and naming only real things. */
function plotIssues(areas: Map<string, AreaDef>): string[] {
  const issues: string[] = [];
  const spawned = new Set([...areas.values()].flatMap((a) => (a.spawns ?? []).map((x) => x.template)));
  const jobAid = Object.values(QUESTS).flatMap((q) => (q.rewards.aid ? [q.rewards.aid.track] : []));
  for (const def of Object.values(PLOTS)) {
    const open = new Set(Object.values(def.stages).flatMap(tracksOf));
    for (const [track, by] of Object.entries(def.sides ?? {})) {
      if (!open.has(track)) issues.push(`plot ${def.id}: takes sides on ${track}, which is never open`);
      issues.push(...strangers(`plot ${def.id}`, by));
    }
    const seen = new Set<string>(), todo = [def.start];
    while (todo.length) {
      const id = todo.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      if (!def.stages[id]) issues.push(`plot ${def.id}: no stage ${id}`);
      else todo.push(...def.stages[id]!.next.map((n) => n.to));
    }
    for (const [id, st] of Object.entries(def.stages)) {
      const where = `plot ${def.id}/${id}`;
      if (st.id !== id) issues.push(`${where}: id says ${st.id}`);
      if (!seen.has(id)) issues.push(`${where}: nothing leads here`);
      if (!def.power && !st.next.some((n) => n.when.type === "time")) issues.push(`${where}: would wait forever for players`);
      const tracks = new Set(tracksOf(st));
      issues.push(...strangers(where, st.holds));
      const work = Object.values(st.props ?? {}).flat().flatMap((sc) => (sc.actions ?? []).flatMap((a) => (a.aid ? [a.aid.track] : [])));
      const ways = new Set([...(st.takes ?? []).map((t) => t.track), ...work, ...jobAid]);
      for (const t of tracks) if (!ways.has(t)) issues.push(`${where}: nobody can help with ${t}`);
      for (const t of [...(st.takes ?? []).map((x) => x.track), ...work]) if (!tracks.has(t)) issues.push(`${where}: help with ${t} goes nowhere`);
      if (st.measure && !tracks.has(st.measure.track)) issues.push(`${where}: measures ${st.measure.track}, which isn't open`);
      for (const n of st.next) if (n.when.type === "count" && n.when.template && !spawned.has(n.when.template)) issues.push(`${where}: counts ${n.when.template}, which lives nowhere`);
      for (const take of st.takes ?? []) {
        for (const t of take.to) if (TEMPLATES[t]?.kind !== "npc") issues.push(`${where}: gifts go to unknown ${t}`);
        for (const t of Object.keys(take.items)) if (TEMPLATES[t]?.kind !== "item") issues.push(`${where}: takes unknown ${t}`);
      }
      for (const t of Object.keys(st.asks ?? {})) if (TEMPLATES[t]?.kind !== "npc") issues.push(`${where}: ${t} speaks, but isn't anyone`);
      for (const t of st.credit?.items ?? []) if (TEMPLATES[t]?.kind !== "item") issues.push(`${where}: thanks with unknown ${t}`);
      for (const key of Object.keys(st.flags ?? {})) {
        const m = /^(?:spawn|price):(.+)$/.exec(key);
        if (m && !TEMPLATES[m[1]!]) issues.push(`${where}: flag ${key} names nothing`);
      }
      const rooms = new Set([st.signs, st.props, st.spawns].flatMap((x) => Object.keys(x ?? {})));
      for (const room of rooms) {
        const a = areas.get(room);
        if (!a) { issues.push(`${where}: changes unknown room ${room}`); continue; }
        // New things mustn't answer to the name of something already there.
        const taken = new Set((a.scenery ?? []).flatMap((x) => x.keywords));
        for (const sc of st.props?.[room] ?? []) for (const k of sc.keywords) if (taken.has(k)) issues.push(`${where}: ${room} already has a "${k}"`);
      }
    }
  }
  for (const q of Object.values(QUESTS)) {
    const d = q.during;
    if (!d) continue;
    for (const st of [...d.stages, ...d.over]) if (!PLOTS[d.plot]?.stages[st]) issues.push(`quest ${q.id}: unknown plot stage ${d.plot}/${st}`);
  }
  return issues;
}

/** Every version of the world the plots can make: the rooms each stage changes, as they are then. */
export function stagedAreas(areas: AreaDef[]): { where: string; areas: AreaDef[] }[] {
  return Object.values(PLOTS).flatMap((def) => Object.entries(def.stages).map(([id, stage]) => {
    const flags = { [stageFlag(def.id)]: id };
    const touched = new Set([stage.signs, stage.props, stage.spawns].flatMap(x => Object.keys(x ?? {})));
    // Each stage changes a handful of rooms. Keep the entire world in the check, but only dress those rooms.
    return { where: `${def.id}/${id}`, areas: areas.map(a => touched.has(a.id) ? dressed(a, flags) : a) };
  }));
}

export function validateWorld(areas: AreaDef[], zones: Zone[]): string[] {
  const issues: string[] = [];
  const byId = new Map(areas.map((a) => [a.id, a]));
  // Reuse indexes only within this validation: tests and the GM can change the catalogs between calls.
  const characterJson = JSON.stringify(CHARACTERS), supplied = new Map<string, boolean>();
  const interactWords = INTERACT_WORDS.map(word => ({ word, base: word.replace(/s$/, ""), mentioned: new RegExp(`\\b${word}\\b`), exit: new RegExp(`\\b${word.replace(/s$/, "")}`) }));
  const personWords = PERSON_WORDS.map(word => ({ word, base: word.replace(/s$/, ""), mentioned: new RegExp(`\\b${word}\\b`), scenery: new RegExp(`\\b${word}('s|\\s+(sign|graffiti|cart|camp|nest|old))`) }));
  // Flags something can set: scenery actions (world flags) and dialogue effects (player flags).
  const flagSetters = new Set<string>([
    ...areas.flatMap((a) => (a.scenery ?? []).flatMap((sc) => (sc.actions ?? []).flatMap((act) => (act.worldFlag ? [act.worldFlag] : [])))),
    ...[...characterJson.matchAll(/"flag":"([^"]+)"/g)].map((m) => m[1]!),
    ...Object.values(PLOTS).flatMap((p) => Object.values(p.stages).flatMap((st) => Object.keys(st.flags ?? {}))),
  ]);

  if (areas.length > 50) issues.push(...battleProblems((id) => byId.get(id), (id) => !!TEMPLATES[id]));

  for (const z of zones) {
    for (const issue of environmentIssues(z.environment)) issues.push(`zone ${z.id}: ${issue}`);
    const hub = byId.get(z.hub);
    if (!hub) issues.push(`zone ${z.id}: hub ${z.hub} doesn't exist`);
    else if (!hub.safe) issues.push(`zone ${z.id}: hub ${z.hub} isn't safe`);
  }

  for (const a of areas) {
    const desc = a.desc.toLowerCase();
    for (const issue of environmentIssues(a.environment)) issues.push(`${a.id}: ${issue}`);
    if (a.fishing) {
      if (a.fishing.habitat !== "none" && !HABITAT_NAMES[a.fishing.habitat]) issues.push(`${a.id}: unknown fishing habitat`);
      for (const species of a.fishing.species ?? []) if (!FISH_SPECIES[species]) issues.push(`${a.id}: unknown fish species ${species}`);
    }
    const dirs = new Set<string>();
    for (const x of a.exits) {
      for (const f of x.forks ?? []) {
        if (!byId.has(f.to)) issues.push(`${a.id}: exit ${x.dir} has a fork to missing area ${f.to}`);
        if (!x.overland || !(f.at > 0 && f.at < 1)) issues.push(`${a.id}: exit ${x.dir} can't fork to ${f.to} there`);
      }
      if (x.distanceKm !== undefined && (!Number.isFinite(x.distanceKm) || x.distanceKm <= 0)) issues.push(`${a.id}: exit ${x.dir} distanceKm must be positive`);
      if (dirs.has(x.dir)) issues.push(`${a.id}: two exits ${x.dir}`);
      dirs.add(x.dir);
      const to = byId.get(x.to);
      if (!to) {
        issues.push(`${a.id}: exit ${x.dir} leads to missing area ${x.to}`);
        continue;
      }
      if (!x.oneWay && !withForks(to.exits).some((b) => b.to === a.id)) issues.push(`${a.id} → ${x.to}: no way back (mark oneWay if intended)`);
      if (x.requires && !isCapability(x.requires) && !TEMPLATES[x.requires]) issues.push(`${a.id}: exit ${x.dir} requires unknown "${x.requires}"`);
      if (x.guarded) {
        issues.push(...strangers(`${a.id}: exit ${x.dir}`, { [x.guarded.faction]: 1 }));
        if (!(a.spawns ?? []).some((sp) => TEMPLATES[sp.template]?.attrs?.faction === x.guarded!.faction)) issues.push(`${a.id}: exit ${x.dir} is guarded by nobody`);
      }
      if (x.fare && !TEMPLATES[x.fare.template]) issues.push(`${a.id}: exit ${x.dir} fare uses unknown ${x.fare.template}`);
    }
    for (const sp of a.spawns ?? []) {
      const t = TEMPLATES[sp.template];
      if (!t) issues.push(`${a.id}: spawns unknown template ${sp.template}`);
      else if (t.kind !== "npc") issues.push(`${a.id}: spawner ${sp.template} isn't an NPC`);
    }
    for (const f of a.fixtures ?? []) if (!TEMPLATES[f]) issues.push(`${a.id}: fixture ${f} is unknown`);
    for (const sc of a.scenery ?? []) {
      if (!sc.keywords.length) issues.push(`${a.id}: scenery "${sc.name}" has no keywords`);
      if (sc.talk && !sc.talk.length) issues.push(`${a.id}: scenery "${sc.name}" has an empty talk list`);
    }
    // Things the description promises you can interact with must exist.
    const thingWords = new Set([
      ...sceneryWords0(a),
      ...(a.spawns ?? []).flatMap((sp) => TEMPLATES[sp.template]?.keywords ?? []),
      ...(a.fixtures ?? []).flatMap((f) => TEMPLATES[f]?.keywords ?? []),
    ]);
    const exitText = a.exits.map((x) => (x.desc ?? "").toLowerCase()).join(" ");
    const thingTokens = new Set([...thingWords].flatMap(k => k.split(" ")));
    for (const { word: w, base, mentioned, exit } of interactWords) {
      if (!mentioned.test(desc)) continue;
      if (thingWords.has(w) || thingWords.has(base) || thingTokens.has(w) || thingTokens.has(base)) continue;
      if (exit.test(exitText)) continue;
      issues.push(`${a.id}: description mentions "${w}" but there's nothing here by that name to look at or use`);
    }
    // Scenery actions: known tools, items and entrances, and puzzle state that something can actually set.
    for (const sc of a.scenery ?? []) {
      if (sc.entrance && !a.exits.some((exit) => exit.dir === sc.entrance)) issues.push(`${a.id}: "${sc.name}" links to missing exit ${sc.entrance}`);
      for (const act of sc.actions ?? []) {
        if (act.needs) issues.push(...needIssues(`${a.id}: "${sc.name}" ${act.verbs[0]}`, act.needs.item, supplied));
        const where = `${a.id}: "${sc.name}" ${act.verbs[0]}`;
        issues.push(...strangers(where, act.standing));
        const seenMaterials = new Set<string>();
        for (const material of act.materials ?? []) {
          if (TEMPLATES[material.template]?.kind !== "item") issues.push(`${where} uses unknown material ${material.template}`);
          if (!Number.isInteger(material.qty) || material.qty < 1) issues.push(`${where} material quantity must be a positive integer`);
          if (seenMaterials.has(material.template)) issues.push(`${where} repeats material ${material.template}`);
          seenMaterials.add(material.template);
        }
        for (const [field, value] of Object.entries({ energy: act.energy, damage: act.check?.damage, retryMinutes: act.check?.retryMinutes })) {
          if (value !== undefined && (!Number.isFinite(value) || value < 0)) issues.push(`${where} ${field} must be finite and nonnegative`);
        }
        if (act.check?.skill && !SKILLS[act.check.skill]) issues.push(`${where} checks unknown skill ${act.check.skill}`);
        for (const gift of act.give ? (Array.isArray(act.give) ? act.give : [act.give]) : []) {
          if (!TEMPLATES[gift.template]) issues.push(`${a.id}: "${sc.name}" ${act.verbs[0]} gives unknown ${gift.template}`);
        }
        if (!act.verbs.length) issues.push(`${a.id}: "${sc.name}" has an action with no verbs`);
      }
    }
    for (const x of a.exits) {
      if (x.requires) issues.push(...needIssues(`${a.id}: exit ${x.dir}`, x.requires, supplied));
      for (const c of conds(x.opensWhen)) {
        if (c.startsWith("flag:")) {
          if (!flagSetters.has(c.slice(5))) issues.push(`${a.id}: exit ${x.dir} waits on flag ${c.slice(5)}, which nothing sets`);
        } else if (c !== "lit" && !(a.scenery ?? []).some((sc) => (sc.actions ?? []).some((act) => act.set && Object.entries(act.set).some(([k, v]) => c === `${k}=${v}` || c === k)))) {
          issues.push(`${a.id}: exit ${x.dir} opens when "${c}", but no scenery action here sets it`);
        }
      }
      if (x.opensWhen && !x.closedMsg) issues.push(`${a.id}: exit ${x.dir} can be closed but has no closedMsg`);
    }
    // People the description mentions must be meetable: an NPC that spawns here, or talkable scenery.
    const npcWords = new Set((a.spawns ?? []).flatMap((sp) => TEMPLATES[sp.template]?.keywords ?? []));
    const talkWords = new Set((a.scenery ?? []).filter((x) => x.talk?.length).flatMap((x) => x.keywords));
    const sceneryWords = new Set((a.scenery ?? []).flatMap((x) => x.keywords));
    for (const { word: w, base, mentioned, scenery } of personWords) {
      if (!mentioned.test(desc)) continue;
      if (npcWords.has(w) || npcWords.has(base) || talkWords.has(w) || talkWords.has(base)) continue;
      // "Raider sign", "a trader's cart": only flag if nothing of the kind exists and it isn't scenery.
      if (sceneryWords.has(w)) continue;
      if (scenery.test(desc)) continue;
      issues.push(`${a.id}: description mentions "${w}" but there's no such NPC or talkable scenery`);
    }
  }

  // Everything reachable from the hubs (by any means).
  const into = new Map<string, { from: string; x: Exit }[]>();
  for (const a of areas) for (const x of withForks(a.exits)) into.set(x.to, [...(into.get(x.to) ?? []), { from: a.id, x }]);
  const reach = (starts: string[], ok: (x: Exit) => boolean, reverse = false) => {
    const seen = new Set(starts);
    const queue = [...starts];
    for (let head = 0; head < queue.length; head++) {
      const id = queue[head]!;
      const nexts = reverse
        ? (into.get(id) ?? []).filter(({ x }) => ok(x)).map(({ from }) => from)
        : withForks(byId.get(id)?.exits ?? []).filter(ok).map((x) => x.to);
      for (const n of nexts) if (byId.has(n) && !seen.has(n)) { seen.add(n); queue.push(n); }
    }
    return seen;
  };
  const hubs = zones.map((z) => z.hub).filter((h) => byId.has(h));
  const reachable = reach(hubs, () => true);
  for (const a of areas) if (!reachable.has(a.id)) issues.push(`${a.id}: can't be reached from any region hub`);
  // Starting from every hub at once hides isolated regions. Check both directions from one root.
  if (hubs.length) {
    const root = hubs[0]!;
    const outward = reach([root], () => true), homeward = reach([root], () => true, true);
    for (const z of zones) {
      if (!byId.has(z.hub)) continue;
      if (!outward.has(z.hub)) issues.push(`zone ${z.id}: hub ${z.hub} can't be reached from hub ${root}`);
      if (!homeward.has(z.hub)) issues.push(`zone ${z.id}: hub ${z.hub} has no route back to hub ${root}`);
    }
  }
  // No traps: from every area, some hub can be reached using free exits only.
  const canGetHome = reach(hubs, freeExit, true);
  for (const a of areas) if (!canGetHome.has(a.id)) issues.push(`${a.id}: a player here could be stuck (no free way back to a hub)`);

  // Items and recipes.
  for (const [id, t] of Object.entries(TEMPLATES)) {
    for (const drop of t.npc?.loot ?? []) if (TEMPLATES[drop]?.kind !== "item") issues.push(`NPC ${id} drops unknown item ${drop}`);
    for (const slot of t.randomInventory ?? []) {
      const chance = slot.chance ?? 1;
      if (!Number.isFinite(chance) || chance < 0 || chance > 1 || !slot.items.length) issues.push(`template ${id} has invalid inventory roll`);
      for (const choice of slot.items) {
        if (!TEMPLATES[choice.template]?.item) issues.push(`template ${id} carries unknown item ${choice.template}`);
        const weight = choice.weight ?? 1;
        const [lo, hi] = choice.qty ?? [1, 1];
        if (!Number.isFinite(weight) || weight <= 0 || !Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || hi < lo) issues.push(`template ${id} has invalid inventory choice ${choice.template}`);
      }
    }
    if (t.kind !== "item") continue;
    if (t.lamp) {
      const lamp = t.lamp;
      if (!TEMPLATES[lamp.refill]?.item || TEMPLATES[lamp.refill]?.item?.qty === undefined) issues.push(`item ${id} has unknown or non-stackable light refill ${lamp.refill}`);
      if (!Number.isFinite(lamp.hours) || lamp.hours <= 0 || !Number.isFinite(lamp.charge) || lamp.charge < 0 || lamp.charge > 100) issues.push(`item ${id} has invalid light capacity`);
    }
    if (t.radio) {
      const r = t.radio;
      if (!Number.isInteger(r.channels) || r.channels < 1 || !Number.isInteger(r.channel) || r.channel < 1 || r.channel > r.channels
        || ![r.maxPowerW, r.powerW, r.charge, r.rangePerWattKm].every(Number.isFinite)
        || r.maxPowerW < 0 || r.powerW < 0 || r.powerW > r.maxPowerW || r.charge < 0 || r.charge > 100 || r.rangePerWattKm < 0) issues.push(`item ${id} has invalid radio settings`);
    }
    if (t.portions) {
      const p = t.portions;
      if (!Number.isInteger(p.total) || !Number.isInteger(p.remaining) || p.total < 1 || p.remaining < 0 || p.remaining > p.total || p.emptyWeight < 0 || p.emptyWeight > (t.item?.weight ?? 0)) issues.push(`item ${id} has invalid portions`);
    }
    for (const effect of [t.medicine?.effect, t.medicine?.sideEffect, ...(t.medicine?.cures ?? [])]) if (effect && !STATUSES[effect]) issues.push(`item ${id} has unknown medicine effect ${effect}`);
    const caps = capsOf({ ...t, id, template: id } as unknown as Entity);
    if (!t.attrs?.cargo && !caps.size) issues.push(`item ${id} has no capabilities or tags (what is it for?)`);
    for (const c of caps) if (!(c in CAPABILITIES)) issues.push(`item ${id} has unknown tag "${c}"`);
  }
  for (const r of RECIPES) {
    if (!TEMPLATES[r.makes]) issues.push(`recipe ${r.id} makes unknown ${r.makes}`);
    for (const u of r.uses) if (!TEMPLATES[u]) issues.push(`recipe ${r.id} uses unknown ${u}`);
    for (const t of r.tools ?? []) if (!isCapability(t) && !TEMPLATES[t]) issues.push(`recipe ${r.id} needs unknown tool ${t}`);
  }
  for (const r of BREWS) {
    if (!TEMPLATES[r.makes]?.food?.drink) issues.push(`brew ${r.id} must make a drink`);
    if (!TEMPLATES[r.ingredient]?.portions) issues.push(`brew ${r.id} needs a portioned ingredient`);
  }
  for (const r of [...FERMENTATIONS, ...DISTILLATIONS]) {
    if (!TEMPLATES[r.makes]?.portions) issues.push(`production recipe ${r.id} must make a portioned item`);
    for (const u of r.uses) if (TEMPLATES[u]?.kind !== "item") issues.push(`production recipe ${r.id} uses unknown item ${u}`);
    if (!r.uses.length) issues.push(`production recipe ${r.id} has no ingredients`);
  }
  for (const r of FERMENTATIONS) {
    if (!Number.isFinite(r.hours) || r.hours! <= 0) issues.push(`fermentation ${r.id} has invalid duration`);
    if (!TEMPLATES[r.makes]?.food?.drink) issues.push(`fermentation ${r.id} must make a drink`);
  }
  for (const r of COOKING_RECIPES) {
    if (!TEMPLATES[r.makes]?.food) issues.push(`cooking recipe ${r.id} must make edible food`);
    if (r.uses.length < 2) issues.push(`cooking recipe ${r.id} needs at least two ingredients`);
    for (const u of r.uses) if (TEMPLATES[u]?.kind !== "item") issues.push(`cooking recipe ${r.id} uses unknown item ${u}`);
    if (!Number.isInteger(r.servings) || r.servings < 1) issues.push(`cooking recipe ${r.id} has invalid servings`);
    if (!r.keywords.length) issues.push(`cooking recipe ${r.id} has no keywords`);
  }
  for (const [raw, cooked] of Object.entries(COOKS)) {
    if (!TEMPLATES[raw]?.food || !TEMPLATES[cooked]?.food) issues.push(`cooking ${raw} → ${cooked} needs edible templates`);
  }
  // Quests: objectives point at real things, and every quest can be offered by someone.
  const offered = new Set(Object.values(CHARACTERS).flatMap((c) => Object.values(c.nodes).flatMap((n) => n.options.flatMap((o) => (o.do ?? []).flatMap((fx) => ("offer_quest" in fx ? [fx.offer_quest] : []))))));
  const giverQuests = new Set(Object.values(TEMPLATES).flatMap((t) => (t.attrs?.quests as string[] | undefined) ?? []));
  for (const q of Object.values(QUESTS)) {
    for (const o of q.objectives) {
      if ((o.type === "kill" || o.type === "collect") && !TEMPLATES[o.template]) issues.push(`quest ${q.id}: objective names unknown ${o.template}`);
      if (o.type === "steal") for (const id of o.from ?? []) if (!TEMPLATES[id]?.npc) issues.push(`quest ${q.id}: objective robs unknown ${id}`);
      if (o.type === "visit" && !byId.has(o.area)) issues.push(`quest ${q.id}: objective visits unknown area ${o.area}`);
      if (o.type === "world_flag" && !flagSetters.has(o.flag)) issues.push(`quest ${q.id}: objective waits on flag ${o.flag}, which nothing sets`);
    }
    if (!q.run && !q.trade && !offered.has(q.id) && !giverQuests.has(q.id)) issues.push(`quest ${q.id}: nobody offers it`);
    for (const r of q.requires ?? []) if (!QUESTS[r]) issues.push(`quest ${q.id}: requires unknown quest ${r}`);
    for (const r of [q.rewards, ...Object.values(q.endings ?? {}).map((e) => e.rewards)]) {
      for (const i of r.items ?? []) if (!TEMPLATES[i]) issues.push(`quest ${q.id}: rewards unknown ${i}`);
      issues.push(...strangers(`quest ${q.id}`, r.standing));
    }
    if (q.trade) {
      const t = q.trade;
      if (!byId.get(t.from)?.spawns?.some(x => x.template === q.giver)) issues.push(`trade mission ${q.id}: seller ${q.giver} isn't at ${t.from}`);
      if (!byId.get(t.at)?.spawns?.some(x => x.template === t.to)) issues.push(`trade mission ${q.id}: buyer ${t.to} isn't at ${t.at}`);
      if (t.from === t.at) issues.push(`trade mission ${q.id}: needs a different destination`);
      if (!(TEMPLATES[q.giver]?.attrs?.sells as string[] | undefined)?.includes(t.template)) issues.push(`trade mission ${q.id}: seller doesn't stock ${t.template}`);
      if (![t.count, t.buy, t.sell].every(n => Number.isSafeInteger(n) && n > 0) || t.sell <= t.buy) issues.push(`trade mission ${q.id}: invalid quantity or prices`);
      if (q.objectives.length !== 1 || q.objectives[0]?.type !== "collect" || q.objectives[0].template !== t.template || q.objectives[0].count !== t.count) issues.push(`trade mission ${q.id}: objectives don't match the lot`);
    }
    if (q.run) {
      const run = q.run, stands = (t: string) => areas.some((a) => a.spawns?.some((x) => x.template === t));
      for (const t of [q.giver, ...Object.values(run.others ?? {}).map((x) => x.who)]) if (!stands(t)) issues.push(`run ${q.id}: ${t} isn't anywhere`);
      if (!byId.get(run.at)?.spawns?.some((x) => x.template === run.to)) issues.push(`run ${q.id}: ${run.to} isn't at ${run.at}`);
      if (Object.keys(run.others ?? {}).sort().join() !== Object.keys(q.endings ?? {}).sort().join()) issues.push(`run ${q.id}: its others and its endings don't match`);
      for (const f of run.wanted ?? []) if (!CHECKPOINTS[f]) issues.push(`run ${q.id}: nobody from ${f} stops people`);
      for (const i of Object.keys(run.inside?.items ?? {})) if (!TEMPLATES[i]) issues.push(`run ${q.id}: has unknown ${i} inside`);
      continue;
    }
    for (const id of Object.keys(q.endings ?? {})) if (!characterJson.includes(`"turn_in":"${q.id}","ending":"${id}"`)) issues.push(`quest ${q.id}: nobody finishes it with ${id}`);
  }
  issues.push(...plotIssues(byId));
  issues.push(...validateCharacters(CHARACTERS, QUESTS, areas.flatMap((a) => (a.scenery ?? []).map((x) => x.keywords[0]!))));
  return issues;
}

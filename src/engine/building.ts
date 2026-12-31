import { isCatchment, CATCHMENTS } from "./rain-catchments";
import { dismantleBuilding } from "./construction";
import { roofed } from "./shelter";
/**
 * Building: structures players put up in an area. They're fixed items with `attrs.structure`.
 *
 * - Barricade (2 planks + nails, a hammer): blocks one way in and out of this area for anyone
 *   outside the builder's party, both ways. People and animals on either side can bash at it
 *   (strength roll, better with a hammer or pry bar); it breaks when its strength runs out.
 *   Its strength lives in a world flag, `barricade:<area>><neighbour>`, so the area next door
 *   can see and bash it too.
 * - Lean-to (a tarp and two armfuls of wood, rope): counts as a roof for resting, and keeps rain off fires.
 * - Snare (wire): catches small game over a few hours if there's any about; the catch waits in it.
 * - Workbench (3 planks + nails, a hammer): some recipes need one.
 * - Door (2 planks + nails, a hammer; in a base, see bases.ts): a barricade that knows its base, so
 *   the base's owner, party and the people they let in pass, and anyone when the base is left open.
 *   Sturdier than a barricade.
 * - Cache (dig it, or pry up floorboards): a small hidden stash. Only its owner (and their party)
 *   and anyone who finds it by searching can see it.
 * - 'dismantle <structure>' (builder or their party) takes it down for some materials back.
 */
import { baseShelter, basePass, baseStructureRule, cacheHiddenFrom, lockCache } from "./bases";
import { gearNote } from "./gear-uses";
import { HOUR } from "./config";
import { makeCorpse } from "./combat";
import { TEMPLATES } from "./content";
import { toolsFor } from "./interact";
import { t } from "./markup";
import { practice, skillEdge } from "./progression";
import { mod } from "./rng";
import { AreaState, Out, capitalize } from "./state";
import type { Direction, Entity, Exit } from "./types";

export interface Barrier { by: string; group?: string; hp: number; max: number; /** A base's door: who passes comes from the base. */ door?: boolean; base?: string }

/** Barricades and doors: structures across a way out, mirrored in a world flag. */
export function isBarrier(e: Entity): boolean {
  return e.template === "barricade" || e.template === "door";
}

export function isStructure(e: Entity): boolean {
  return e.kind === "item" && !!e.attrs?.structure;
}
export function structuresHere(s: AreaState): Entity[] {
  return s.here().filter(isStructure);
}
export function shelterHere(s: AreaState): boolean {
  return s.here().some((e) => e.template === "lean_to" || e.template === "pitched_tent" || (e.construction?.rooms ?? 0) > 0) || baseShelter(s);
}
export function workbenchHere(s: AreaState): boolean {
  return s.here().some((e) => e.template === "workbench" || e.construction?.additions.some(a => a.kind === "workshop"));
}
export const stationHere = (s: AreaState, template: string): boolean => template === "workbench" ? workbenchHere(s) : s.here().some(e => e.template === template);

const flagKey = (from: string, to: string) => `barricade:${from}>${to}`;

function readFlag(s: AreaState, key: string): Barrier | undefined {
  const v = s.worldFlags[key];
  if (!v || typeof v !== "string") return undefined;
  try {
    const b = JSON.parse(v) as Barrier;
    return b.hp > 0 ? b : undefined;
  } catch {
    return undefined;
  }
}

function writeFlag(s: AreaState, out: Out, key: string, b: Barrier | undefined, areas: string[]): void {
  const v = b ? JSON.stringify(b) : "";
  s.worldFlags[key] = v;
  out.host.push({ type: "flag", key, value: v, areas });
}

/** A barricade on this exit, built on this side or the far side. */
export function barrierOn(s: AreaState, exit: Exit): { b: Barrier; key: string; here?: Entity; side: "here" | "there" } | undefined {
  const here = structuresHere(s).find((e) => isBarrier(e) && e.attrs?.exit === exit.dir);
  const k1 = flagKey(s.area.id, exit.to);
  const mine = readFlag(s, k1);
  if (here && mine) return { b: mine, key: k1, here, side: "here" };
  const k2 = flagKey(exit.to, s.area.id);
  const far = readFlag(s, k2);
  if (far) return { b: far, key: k2, side: "there" };
  return undefined;
}

/** May this player (or this owned animal) pass? */
export function mayPass(s: AreaState, e: Entity, b: Barrier): boolean {
  const who = e.kind === "npc" && e.npc?.owner ? s.playerByName(e.npc.owner) ?? { name: e.npc.owner, player: undefined } as unknown as Entity : e;
  if (b.base) {
    const ok = basePass(s, who, b.base);
    if (ok !== undefined) return ok;
  }
  if (who.name === b.by) return true;
  return !!b.group && who.player?.group === b.group;
}

/** Bash at a barricade (trying to walk through it, or 'break barricade'). */
export function bash(s: AreaState, me: Entity, exit: Exit, bar: NonNullable<ReturnType<typeof barrierOn>>, now: number): Out {
  const out = new Out();
  const tool = toolsFor(s, me, "hammer")[0] ?? toolsFor(s, me, "pry")[0];
  const dmg = Math.max(1, s.rng.die(6) + mod(me.stats?.str ?? 10) + (tool ? 2 : 0));
  const b = { ...bar.b, hp: bar.b.hp - dmg };
  const where = bar.side === "here" ? exit.dir : `${exit.dir} (from the other side)`;
  const what = b.door ? "door" : "barricade";
  if (b.hp <= 0) {
    writeFlag(s, out, bar.key, undefined, [exit.to]);
    if (bar.here) s.remove(bar.here.id);
    out.to(me.id, t("good", `You ${tool ? `lay into it with ${tool.name.replace(/^(a|an) /, "your ")}` : "throw your weight at it"}, and the ${what} ${where} gives way with a crash!`));
    out.room(`${me.name} smashes through the ${what} ${exit.dir}!`, me.id);
    out.event({ type: "attack", at: now, actor: me.id, text: `${me.name} broke ${b.by}'s ${what}`, data: b.base ? { base: b.base, breakIn: true } : undefined });
    return out;
  }
  writeFlag(s, out, bar.key, b, [exit.to]);
  const left = b.hp / b.max;
  out.to(me.id, `${b.door ? "A locked door" : "A barricade"} blocks the way ${where}. You ${tool ? "hammer at" : "shove"} it: it ${left > 0.6 ? "holds firm" : left > 0.3 ? "creaks and shifts" : "is nearly down"}.`);
  out.room(`${me.name} bashes at the ${what} ${exit.dir}.`, me.id);
  return out;
}

/** How strong a barricade or door this person puts up. */
export function buildStrength(s: AreaState, me: Entity, tpl: string): number {
  return Math.round((tpl === "door" ? s.config.building.doorHp : s.config.building.barricadeHp) * (1 + skillEdge(s, me, "building") * 0.08));
}

/** 'reinforce barricade [way]': a plank and some hammering, up to the best this person could build. */
export function reinforce(s: AreaState, me: Entity, exit: Exit, bar: NonNullable<ReturnType<typeof barrierOn>>, now: number): Out {
  const out = new Out();
  const what = bar.b.door ? "door" : "barricade";
  if (bar.side === "there") return out.to(me.id, `The ${what} ${exit.dir} is nailed up from the other side.`);
  if (!mayPass(s, me, bar.b)) return out.to(me.id, `That's ${bar.b.by}'s, and not yours to work on.`);
  const max = Math.max(bar.b.max, buildStrength(s, me, what));
  if (bar.b.hp >= max) return out.to(me.id, `You go over the ${what} board by board. It's as solid as you can make it.`);
  const tool = toolsFor(s, me, "hammer")[0];
  if (!tool) return out.to(me.id, "You need something to hammer with.");
  const plank = s.held(me.id).find((e) => e.template === "plank") ?? s.here().find((e) => e.template === "plank" && !e.fixed);
  if (!plank) return out.to(me.id, "You need another plank.");
  if (plank.loc.in) s.consumeItem(plank.loc.in, plank);
  else if ((plank.item?.qty ?? 1) > 1) { plank.item!.qty! -= 1; s.touch(plank); }
  else s.remove(plank.id);
  const hp = Math.min(max, bar.b.hp + 12 + Math.round(2 * skillEdge(s, me, "building")));
  writeFlag(s, out, bar.key, { ...bar.b, hp, max }, [exit.to]);
  practice(s, me, "building", now, out);
  return out.to(me.id, `You nail another plank across the ${what} ${exit.dir}. ${hp >= max ? "It isn't going anywhere." : "Better. It could use more."}`)
    .room(`${me.name} hammers another plank onto the ${what} ${exit.dir}.`, me.id)
    .event({ type: "craft", at: now, actor: me.id, text: `${me.name} reinforced the ${what} ${exit.dir}` });
}

/** Why a structure can't go up here (checked before materials are used), if it can't. */
export function structureProblem(s: AreaState, tpl: string, dir: Direction | undefined, me?: Entity): string | undefined {
  if (CATCHMENTS[tpl] && roofed(s)) return "Set a rain catchment outdoors where rain can reach it.";
  if (tpl === "door" || tpl === "cache") {
    const why = baseStructureRule(s, me, tpl);
    if (why) return why;
    if (tpl === "cache") return undefined;
  }
  if (tpl !== "barricade" && tpl !== "door") return undefined;
  const what = tpl === "door" ? "door" : "barricade";
  const exits = (s.area.exits ?? []).filter((x) => !x.overland);
  if (s.area.safe) return "The people who run this place won't have the ways blocked.";
  if (!dir) {
    const open = exits.filter((x) => !barrierOn(s, x)).map((x) => x.dir);
    return open.length ? `${what === "door" ? "Hang a door" : "Barricade"} which way? ${open.map((d) => t("dir", `build ${what} ${d}`)).join(" ")}` : `There's no way here left to ${what === "door" ? "put a door on" : "barricade"}.`;
  }
  const exit = exits.find((x) => x.dir === dir);
  if (!exit) return `There's no way ${dir} here to block.`;
  if (barrierOn(s, exit)) return `The way ${dir} is already ${barrierOn(s, exit)!.b.door ? "closed by a door" : "barricaded"}.`;
  return undefined;
}

/** Put a structure up (materials already paid). */
export function placeStructure(s: AreaState, me: Entity, tpl: string, dir: Direction | undefined, now: number, out: Out, strength?: number): Entity {
  const made = s.spawn(tpl, { area: s.area.id }, now);
  Object.assign((made.attrs ??= {}), { by: me.name, group: me.player?.group });
  if (tpl === "snare") made.attrs!.setAt = now;
  if (isCatchment(made)) Object.assign(made.attrs!, { filledAt: now, water: 0 });
  if (tpl === "lockbox") lockCache(made, me);
  if ((tpl === "barricade" || tpl === "door") && dir) {
    const exit = (s.area.exits ?? []).find((x) => x.dir === dir)!;
    Object.assign(made.attrs!, { exit: dir, to: exit.to });
    const door = tpl === "door";
    made.name = door ? `a heavy plank door in the way ${dir}` : `a plank barricade across the way ${dir}`;
    const hp = strength ?? buildStrength(s, me, tpl);
    const base = door ? (s.worldFlags[`base:room:${s.area.id}`] as string | undefined) : undefined;
    writeFlag(s, out, flagKey(s.area.id, exit.to), { by: me.name, group: me.player?.group, hp, max: hp, ...(door ? { door: true, base } : {}) }, [exit.to]);
  }
  if (tpl === "cache") {
    Object.assign(made.attrs!, { cache: true, foundBy: [] });
    lockCache(made, me);
  }
  s.touch(made);
  return made;
}

/** A barricade burned or wrecked here: take it down on both sides. */
export function destroyBarricade(s: AreaState, e: Entity, out: Out): void {
  const to = e.attrs?.to as string | undefined;
  if (to) writeFlag(s, out, flagKey(s.area.id, to), undefined, [to]);
  s.remove(e.id);
}

/** 'dismantle barricade': the builder or their party takes it down and gets some materials back. */
export function dismantle(s: AreaState, me: Entity, args: string, now: number): Out {
  const out = new Out();
  const all = structuresHere(s);
  if (!all.length) return out.to(me.id, "You haven't built anything here.");
  const it = args.trim() ? s.find(args.trim(), all) : all.length === 1 ? all[0] : undefined;
  if (!it) return out.to(me.id, `Take down which? ${all.map((e) => e.name).join("; ")}.`);
  if (it.construction) return dismantleBuilding(s, me, it, now);
  const by = it.attrs?.by as string | undefined;
  const ok = by === me.name || (!!it.attrs?.group && it.attrs.group === me.player?.group);
  if (!ok) return out.to(me.id, `That's ${by ?? "someone"}'s. ${it.template === "barricade" ? "You could break it down ('break barricade')." : "Leave it be."}`);
  if (it.preservation) return out.to(me.id, "There is still a batch in that station. Collect it when ready, or use 'preserve discard #" + it.id + "' before dismantling.");
  if (isBarrier(it)) {
    const exit = (s.area.exits ?? []).find((x) => x.dir === it.attrs?.exit);
    if (exit) writeFlag(s, out, flagKey(s.area.id, exit.to), undefined, [exit.to]);
  }
  for (const inner of s.contents(it.id)) { inner.loc = { area: s.area.id }; s.touch(inner); }
  s.remove(it.id);
  const back = it.attrs?.improvised ? [] : [...(s.config.building.salvage[it.template ?? ""] ?? [])];
  // A practised hand gets more of it back in one piece.
  if (back.length && s.rng.next() < Math.min(0.8, skillEdge(s, me, "building") * 0.08)) back.push(back[0]!);
  if (back.length) practice(s, me, "building", now, out);
  for (const b of back) s.give(me, b, now);
  return out.to(me.id, `You take down ${it.name}${back.length ? ` and keep ${back.map((b) => TEMPLATES[b]?.name ?? b).join(", ")}` : ""}.`)
    .room(`${me.name} takes down ${it.name}.`, me.id);
}

/** Snares catch, barricades whose far side broke them come down. */
export function advanceStructures(s: AreaState, now: number, out: Out): void {
  const cfg = s.config.building;
  for (const e of structuresHere(s)) {
    if (isBarrier(e)) {
      const key = flagKey(s.area.id, e.attrs?.to as string);
      if (!readFlag(s, key) && s.worldFlags[key] !== undefined) {
        s.remove(e.id);
        out.room(t("warn", `With a crash, the ${e.template === "door" ? "door" : "barricade"} ${e.attrs?.exit} is smashed in from the other side!`));
      }
      continue;
    }
    if (e.template !== "snare" || s.contents(e.id).length) continue;
    const setAt = (e.attrs?.setAt as number | undefined) ?? now;
    if (now - setAt < cfg.snareHours * HOUR) continue;
    // One try per snareHours since it was set.
    const tries = Math.floor((now - setAt) / (cfg.snareHours * HOUR));
    e.attrs!.setAt = setAt + tries * cfg.snareHours * HOUR;
    s.touch(e);
    const prey: { sp: NonNullable<typeof s.area.spawns>[number]; i: number }[] = (s.area.spawns ?? []).map((sp, i) => ({ sp, i })).filter(({ sp, i }) => sp.wildlife && cfg.snarePrey.includes(sp.template) && (s.populations[i] ?? sp.wildlife.capacity) >= 1);
    if (!prey.length) continue;
    let caught = false;
    for (let k = 0; k < tries && !caught; k++) caught = s.rng.next() < cfg.snareChance;
    if (!caught) continue;
    const pick = s.rng.pick(prey)!;
    const { sp, i } = pick;
    s.populations[i] = Math.max(0, (s.populations[i] ?? sp.wildlife!.capacity) - 1);
    const animal = s.spawn(sp.template, { area: s.area.id }, now);
    const corpse = makeCorpse(s, animal, now);
    corpse.loc = { in: e.id };
    s.touch(corpse);
    out.room(`Something thrashes in ${e.name}, then goes still.`);
  }
}

/** Lines for the room description. */
export function structureLines(s: AreaState, viewer?: Entity): string[] {
  return structuresHere(s).filter((e) => !viewer || !cacheHiddenFrom(s, viewer, e)).map((e) => {
    const by = e.attrs?.by ? ` (${e.attrs.by}'s)` : "";
    if (e.template === "snare") {
      const c = s.contents(e.id)[0];
      return `${capitalize(e.name)}${by}${c ? `: ${c.name} is caught in it!` : " is set here."}`;
    }
    const note = gearNote(s, e);
    if (note) return note;
    if (e.attrs?.cache) return `${capitalize(e.name)}${by} is tucked away here.`;
    return `${capitalize(e.name)}${by} stands here.`;
  });
}

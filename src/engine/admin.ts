// Admin commands for testing and running the game. They start with "@" and
// only work for accounts listed in the ADMINS setting (empty by default, so a
// deployed game has no admins unless you add one). Every use is logged as an
// "admin" event in the area's log.

import { buildingHere, buildingsHere, guttedKey, ruinKey, ruinOf } from "./ruins";
import { PRETEND, skyFlag } from "./ground";
import { CHARACTERS } from "./characters";
import { characterFor, type Backstory } from "./dialog";
import { GOALS, describeMind, feel, moodWord, setGoal } from "./minds";
import type { GoalKind } from "./types";
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { catchUp } from "./gm";
import { AreaState, Out, capitalize } from "./state";
import type { Entity } from "./types";
import { eraseMural } from "./together";
import { eraseWritings, readWritings } from "./writing";

export interface AdminCtx {
  now: number;
  /** Area ids the admin can teleport to. */
  areaIds: string[];
  /** World data check, supplied by the host (it knows the whole world). */
  check?: () => string[];
}

export const ADMIN_HELP = `Admin commands:
  @heal [name]               full HP and needs, wake up (default: you)
  @revive [name]             get up off the ground with half HP
  @vitals <hp|hunger|thirst|energy> <n> [name]
  @item <template> [qty]     create an item in your inventory
  @spawn <template>          create an NPC or item here
  @goto <area id>            teleport
  @advance <hours>           let time pass in this area (needs, decay, wildlife, respawns)
  @weather <snow|rain|storm|clear> [hours]   this region's weather, as if it had been at it that long ('@weather real' to stop)
  @restore                   put this building back up after a fire
  @reset                     clear NPCs and items here (players and their gear stay) and respawn
  @mind <npc>                show an NPC's mood, drives, goal and memories
  @goal <npc> <goal> [hours] set an NPC's goal (idle wander patrol scavenge eat rest flee hunt trade socialize follow go_home)
  @mood <npc> <+/-n>         nudge an NPC's mood
  @story <npc|scenery>       show someone's backstory (authored or generated) and dialogue
  @erase [n|all|sign]        remove writing here (graffiti/carvings by number, all of it, or players' signs)
  @check                     check world data for mismatches (descriptions, exits, reachability)
  @gm                        game master: this month's spend against the cap, and calls
  @templates                 list templates
  @areas                     list area ids
  @place / @build / @room / @link / @area / @unbuild / @builds   build the world for everyone ('@build' for help)`;

function target(s: AreaState, me: Entity, name: string | undefined): Entity | undefined {
  if (!name) return me;
  return s.find(name, s.here().filter((e) => e.kind !== "item"));
}

/** Shift every clock in the area back, then let the simulation catch up. */
export function advanceArea(s: AreaState, hours: number): void {
  const dt = hours * HOUR;
  for (const e of s.entities.values()) {
    e.updatedAt -= dt;
    if (e.decay) {
      e.decay.startedAt -= dt;
      if (e.decay.agedAt !== undefined) e.decay.agedAt -= dt;
    }
    if (e.conditions?.unconsciousUntil !== undefined) e.conditions.unconsciousUntil -= dt;
    if (e.conditions?.boundAt !== undefined) e.conditions.boundAt -= dt;
    if (e.npc?.produces?.lastAt !== undefined) e.npc.produces.lastAt -= dt;
    const m = e.npc?.mind;
    if (m) {
      if (m.updatedAt !== undefined) m.updatedAt -= dt;
      if (m.movedAt !== undefined) m.movedAt -= dt;
      if (m.goal?.until !== undefined) m.goal.until -= dt;
    }
    s.touch(e);
  }
  for (const k of Object.keys(s.spawnClock)) s.spawnClock[k] = s.spawnClock[k]! - dt;
  for (const x of s.gmPending) x.at -= dt;
  for (const x of Object.values(s.efforts)) { x.at -= dt; for (const who of Object.keys(x.by)) x.by[who] = x.by[who]! - dt; }
  if (s.wildlifeAt !== undefined) s.wildlifeAt -= dt;
  if (s.fire) { s.fire.at -= dt; s.fire.until -= dt; }
  if (s.burntAt !== undefined) s.burntAt -= dt;
  for (const e of s.entities.values()) for (const k of ["litAt", "sparkAt"]) if (typeof e.attrs?.[k] === "number") e.attrs[k] = (e.attrs[k] as number) - dt;
}

export function runAdmin(s: AreaState, me: Entity, line: string, ctx: AdminCtx): Out {
  const out = new Out();
  const [cmdRaw, ...rest] = line.slice(1).trim().split(/\s+/);
  const cmd = (cmdRaw ?? "").toLowerCase();
  const reply = (t: string) => out.to(me.id, t);
  const log = (text: string) =>
    out.event({ type: "admin", at: ctx.now, actor: me.id, text: `[admin] ${me.name}: ${text}` });

  switch (cmd) {
    case "heal": {
      const t = target(s, me, rest[0]);
      if (!t?.stats) return reply("No one by that name here.");
      t.stats.hp = t.stats.maxHp;
      t.stats.hpCarry = 0;
      if (t.needs) Object.assign(t.needs, { hunger: 0, thirst: 0, energy: 100 });
      if (t.conditions) delete t.conditions.unconsciousUntil;
      s.touch(t);
      log(`healed ${t.name}`);
      out.room(`A warm light washes over ${t.name}.`, me.id);
      return reply(`${capitalize(t.name)} is fully healed, fed, watered and rested.`);
    }
    case "revive": {
      const t = target(s, me, rest[0]);
      if (!t?.stats) return reply("No one by that name here.");
      if (t.conditions) delete t.conditions.unconsciousUntil;
      t.stats.hp = Math.max(t.stats.hp, Math.ceil(t.stats.maxHp / 2));
      s.touch(t);
      log(`revived ${t.name}`);
      out.room(`${capitalize(t.name)} sits up with a gasp.`, me.id);
      return reply(`${capitalize(t.name)} is back on their feet.`);
    }
    case "vitals": {
      const [which, val, name] = rest;
      const n = Number(val);
      const t = target(s, me, name);
      if (!t?.stats || !t.needs || !Number.isFinite(n)) return reply("Usage: @vitals <hp|hunger|thirst|energy> <n> [name]");
      if (which === "hp") t.stats.hp = Math.max(0, Math.min(t.stats.maxHp, Math.round(n)));
      else if (which === "hunger" || which === "thirst" || which === "energy") t.needs[which] = Math.max(0, Math.min(100, n));
      else return reply("Vital must be hp, hunger, thirst or energy.");
      s.touch(t);
      log(`set ${which}=${n} on ${t.name}`);
      return reply(`${capitalize(t.name)}'s ${which} is now ${n}.`);
    }
    case "item": {
      const [tpl, q] = rest;
      if (!tpl || !TEMPLATES[tpl] || TEMPLATES[tpl]!.kind !== "item") return reply("Unknown item template. Try @templates.");
      const qty = Math.max(1, Math.min(100, Number(q) || 1));
      const i = s.give(me, tpl, ctx.now, qty);
      log(`created ${qty} ${tpl}`);
      return reply(`${qty > 1 ? `${qty} x ` : ""}${i.name} appears in your pack.`);
    }
    case "spawn": {
      const tpl = rest[0];
      if (!tpl || !TEMPLATES[tpl]) return reply("Unknown template. Try @templates.");
      const e = s.spawn(tpl, { area: s.area.id }, ctx.now);
      log(`spawned ${tpl}`);
      out.room(`${capitalize(e.name)} appears out of nowhere.`);
      return out;
    }
    case "goto": {
      const to = rest[0];
      if (!to || !ctx.areaIds.includes(to)) return reply("Unknown area id. Try @areas.");
      if (to === s.area.id) return reply("You're already here.");
      log(`teleported to ${to}`);
      out.room(`${me.name} vanishes.`, me.id);
      out.transfers.push({ entity: me.id, to });
      return out;
    }
    case "advance": {
      const h = Number(rest[0]);
      if (!Number.isFinite(h) || h <= 0 || h > 24 * 90) return reply("Usage: @advance <hours> (up to 2160)");
      advanceArea(s, h);
      out.merge(catchUp(s, ctx.now));
      log(`advanced time ${h}h`);
      return reply(`${h} game hour(s) pass here in the blink of an eye.`);
    }
    case "restore": {
      const b = [buildingHere(s), ...buildingsHere(s)].find((x) => x && (ruinOf(s.worldFlags, x) || x.burns.some((r) => s.worldFlags[guttedKey(r)])));
      if (!b) return reply("Nothing here has burned.");
      const areas = [...b.ground, ...b.gone, ...b.outside];
      for (const key of [ruinKey(b.id), ...b.burns.map(guttedKey)]) if (s.worldFlags[key]) out.host.push({ type: "flag", key, value: "", areas });
      log(`restored ${b.name}`);
      return reply(`${b.name} is as it was.`);
    }
    case "weather": {
      const [kind, n] = [rest[0]?.toLowerCase() ?? "", rest[1] ?? "12"];
      const areas = [s.area.id, ...s.area.exits.map((x) => x.to)];
      if (kind === "real") {
        out.host.push({ type: "flag", key: skyFlag(s.area.region), value: "", areas });
        log("weather back to real");
        return reply("Back to the real weather.");
      }
      if (!(kind in PRETEND)) return reply("Usage: @weather <snow|rain|storm|clear> [hours], or @weather real");
      out.host.push({ type: "flag", key: skyFlag(s.area.region), value: `${kind} ${Number(n) || 12}`, areas });
      log(`weather ${kind} ${n}`);
      return reply(`${kind}, as if for ${Number(n) || 12} hours. Here and next door now, the rest of the region within ten minutes.`);
    }
    case "reset": {
      const keep = new Set<string>();
      for (const p of s.here().filter((e) => e.kind === "player")) for (const e of s.tree(p.id)) keep.add(e.id);
      for (const e of [...s.entities.values()]) if (!keep.has(e.id) && s.entities.has(e.id)) s.remove(e.id);
      s.spawnClock = {};
      s.populations = {};
      s.wildlifeAt = undefined;
      s.initialized = false;
      log("reset the area");
      return reply("The area resets around you.");
    }
    case "mind": {
      const t = s.find(rest.join(" "), s.here().filter((e) => e.kind === "npc"));
      if (!t) return reply("No NPC by that name here.");
      const d = describeMind(s, t, ctx.now);
      return reply(Object.entries(d).map(([k, v]) => `  ${k.padEnd(12)} ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join("\n"));
    }
    case "goal": {
      const hours = /^\d+(\.\d+)?$/.test(rest[rest.length - 1] ?? "") ? Number(rest.pop()) : 2;
      const goal = (rest.pop() ?? "").toLowerCase() as GoalKind;
      if (!GOALS.includes(goal)) return reply(`Goals: ${GOALS.join(", ")}`);
      const t = s.find(rest.join(" "), s.here().filter((e) => e.kind === "npc"));
      if (!t) return reply("No NPC by that name here.");
      setGoal(s, t, goal, ctx.now, { hours, by: "admin" });
      log(`set ${t.name}'s goal to ${goal} for ${hours}h`);
      return reply(`${capitalize(t.name)} will ${goal.replace("_", " ")} for ${hours} game hours.`);
    }
    case "mood": {
      const delta = Number(rest.pop());
      const t = s.find(rest.join(" "), s.here().filter((e) => e.kind === "npc"));
      if (!t || !Number.isFinite(delta)) return reply("Usage: @mood <npc> <+/-n>");
      feel(s, t, delta, "admin nudge", ctx.now);
      log(`nudged ${t.name}'s mood by ${delta}`);
      return reply(`${capitalize(t.name)} now feels ${moodWord(t.npc!.mind!.mood)} (${t.npc!.mind!.mood}).`);
    }
    case "story": {
      const q = rest.join(" ");
      const npc = s.find(q, s.here().filter((e) => e.kind === "npc"));
      const sc = npc ? undefined : (s.area.scenery ?? []).find((x) => x.keywords.some((k) => q.toLowerCase().includes(k)));
      const c = npc ? characterFor(CHARACTERS, npc) : sc ? characterFor(CHARACTERS, sc) : undefined;
      const story = c?.backstory ?? (npc?.attrs?.backstory as Backstory | undefined);
      if (!story) return reply(npc || sc ? "No backstory for them (only people have one)." : "No one by that name here.");
      const lines = [
        `${c ? `${c.name} (authored: ${c.id})` : `${npc!.name} (generated)`}`,
        `  ${story.summary}`,
        ...story.past.map((x) => `  past:   ${x}`),
        ...story.wants.map((x) => `  wants:  ${x}`),
        ...story.fears.map((x) => `  fears:  ${x}`),
        ...(story.secrets ?? []).map((x) => `  secret (trust ${x.trust}): ${x.text}`),
        ...(story.ties ?? []).map((x) => `  tie:    ${x.who}: ${x.how}`),
      ];
      if (c) lines.push(`  voice:  ${c.voice}`, `  dialogue: ${Object.keys(c.nodes).length} nodes ('npm run dialog -- show ${c.id}')`);
      return reply(lines.join("\n"));
    }
    case "erase": {
      const which = (rest[0] ?? "").toLowerCase();
      if (!which) return reply(readWritings(s));
      if (which === "sign" || which === "signs") {
        const signs = s.here().filter((e) => e.template === "sign");
        for (const x of signs) s.remove(x.id);
        log(`erased ${signs.length} sign(s) in ${s.area.id}`);
        return reply(signs.length ? `Took down ${signs.length} sign(s).` : "No signs here.");
      }
      if (which === "mural") {
        const n = eraseMural(s);
        log(`erased ${n} bit(s) of mural in ${s.area.id}`);
        return reply(n ? `Painted out ${n} bit(s) of mural.` : "Nobody has painted a mural here.");
      }
      const msg = eraseWritings(s, which);
      log(`${msg} (${s.area.id})`);
      return reply(msg);
    }
    case "check": {
      const issues = ctx.check ? ctx.check() : [];
      return reply(issues.length ? `${issues.length} issue(s):\n${issues.map((i) => `  - ${i}`).join("\n")}` : "World data looks consistent.");
    }
    case "gm":
      out.host.push({ type: "gmstatus", player: me.name });
      return out;
    case "templates":
      return reply(Object.entries(TEMPLATES).map(([id, t]) => `  ${id.padEnd(16)} ${t.kind.padEnd(5)} ${t.name}`).join("\n"));
    case "areas":
      return reply(ctx.areaIds.map((a) => `  ${a}`).join("\n"));
    default:
      return reply(ADMIN_HELP);
  }
}

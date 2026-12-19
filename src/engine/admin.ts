// Admin commands for testing and running the game. They start with "@" and
// only work for accounts listed in the ADMINS setting (empty by default, so a
// deployed game has no admins unless you add one). Every use is logged as an
// "admin" event in the area's log.

import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { advance } from "./sim";
import { AreaState, Out, capitalize } from "./state";
import type { Entity } from "./types";

export interface AdminCtx {
  now: number;
  /** Area ids the admin can teleport to. */
  areaIds: string[];
}

export const ADMIN_HELP = `Admin commands:
  @heal [name]               full HP and needs, wake up (default: you)
  @revive [name]             get up off the ground with half HP
  @vitals <hp|hunger|thirst|energy> <n> [name]
  @item <template> [qty]     create an item in your inventory
  @spawn <template>          create an NPC or item here
  @goto <area id>            teleport
  @advance <hours>           let time pass in this area (needs, decay, wildlife, respawns)
  @reset                     clear NPCs and items here (players and their gear stay) and respawn
  @templates                 list templates
  @areas                     list area ids`;

function target(s: AreaState, me: Entity, name: string | undefined): Entity | undefined {
  if (!name) return me;
  return s.find(name, s.here().filter((e) => e.kind !== "item"));
}

/** Shift every clock in the area back, then let the simulation catch up. */
export function advanceArea(s: AreaState, hours: number): void {
  const dt = hours * HOUR;
  for (const e of s.entities.values()) {
    e.updatedAt -= dt;
    if (e.decay) e.decay.startedAt -= dt;
    if (e.conditions?.unconsciousUntil !== undefined) e.conditions.unconsciousUntil -= dt;
    if (e.npc?.produces?.lastAt !== undefined) e.npc.produces.lastAt -= dt;
    s.touch(e);
  }
  for (const k of Object.keys(s.spawnClock)) s.spawnClock[k] = s.spawnClock[k]! - dt;
  if (s.wildlifeAt !== undefined) s.wildlifeAt -= dt;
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
      out.merge(advance(s, ctx.now));
      log(`advanced time ${h}h`);
      return reply(`${h} game hour(s) pass here in the blink of an eye.`);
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
    case "templates":
      return reply(Object.entries(TEMPLATES).map(([id, t]) => `  ${id.padEnd(16)} ${t.kind.padEnd(5)} ${t.name}`).join("\n"));
    case "areas":
      return reply(ctx.areaIds.map((a) => `  ${a}`).join("\n"));
    default:
      return reply(ADMIN_HELP);
  }
}

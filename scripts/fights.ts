/**
 * How dangerous fights are: plays many of them with a typical player of each level and reports how they go.
 *   npm run fights                    the usual opponents for levels 1 to 25, alone
 *   npm run fights -- 12 3            level 12, a party of three
 *   npm run fights -- 12 1 id,id      level 12, alone, against exactly these
 */
import "../src/engine/commands"; // First: the engine files import each other in a circle.
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { fightParty } from "../src/engine/encounter-scaling";
import { powerThreshold, xpForLevel } from "../src/engine/progression";
import { attackRecoveryMs } from "../src/engine/switching";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { initializeWorld } from "../src/world/world";

initializeWorld();

const HOUR = 3_600_000;
const GEAR: [level: number, weapon: string, armor: string, ammo?: string][] = [
  [1, "knife", ""], [3, "nail_bat", "denim_jacket"], [6, "pdx_machete", "leather_jacket"], [10, "pdx_machete", "motorcycle_jacket"], [15, "splitting_axe", "riot_vest"], [20, "splitting_axe", "plate_carrier"],
];
interface Result { won: boolean; left: number; seconds: number; down: number }

export function fight(level: number, party: number, foes: string[], seed: number, smart: boolean): Result {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "A yard.", region: "r", outdoor: true, tags: ["lit"], exits: [], scenery: [{ name: "a wrecked car", keywords: ["car"], desc: "A car." }] },
    withConfig({ npcs: { variety: false }, knockout: { hostilesLeaveChance: 0 } }), mulberry32(seed));
  let now = 1000 * HOUR + 12 * HOUR, real = 5_000_000;
  initArea(s, now);
  const gear = GEAR.filter((g) => g[0] <= level).at(-1)!;
  const players = Array.from({ length: party }, (_, i) => {
    const p = newPlayer(s, `P${i}`, now); login(s, p.id, now, real);
    p.player!.group = "g"; p.player!.xp = xpForLevel(s.config, level);
    const ups = level - 1;
    p.stats!.str += Math.ceil(ups * 0.5); p.stats!.agi += Math.floor(ups * 0.2); p.stats!.end += Math.floor(ups * 0.2);
    p.stats!.maxHp += 4 * ups + 2 * Math.floor(ups * 0.2); p.stats!.hp = p.stats!.maxHp;
    p.skills = { melee: { xp: powerThreshold(s, Math.min(12, Math.round(level * 0.5))) }, athletics: { xp: powerThreshold(s, Math.min(10, Math.round(level * 0.3))) } } as Entity["skills"];
    p.equipment = { weapon: s.give(p, gear[1], now).id, ...(gear[2] ? { armor: s.give(p, gear[2], now).id } : {}) };
    return p;
  });
  const enemies = foes.map((id) => { const e = s.spawn(id, { area: s.area.id }, now); (e.attrs ??= {}).target = players[0]!.id; e.attrs.lastAttackAt = real; return e; });
  const start = real, next = players.map(() => real), alive = () => enemies.filter((e) => s.entities.has(e.id) && e.loc.area === s.area.id && !e.conditions?.unconsciousUntil);
  const down = new Set<string>();
  let tickAt = real + 6000;
  while (real - start < 240_000) {
    real += 500; now += 2000;
    for (const [i, p] of players.entries()) {
      if (p.stats!.hp <= 0) { down.add(p.id); continue; }
      if (real < next[i]!) continue;
      const foes = alive(); if (!foes.length) break;
      const on = (f: Entity) => f.attrs?.target === p.id;
      const intent = (f: Entity) => (f.attrs?.intent as { kind: string } | undefined)?.kind;
      let line = `attack #${(foes.find((f) => f.id === p.player!.combatTarget?.id) ?? foes.find(on) ?? foes[0]!).id}`;
      if (smart) {
        const flank = foes.find((f) => intent(f) === "flank" && on(f));
        if (foes.some((f) => intent(f) === "windup" && on(f))) line = "retreat";
        else if (flank) line = `attack #${flank.id}`;
      }
      handle(s, p.id, line, { now, realNow: real });
      next[i] = real + attackRecoveryMs(s, p);
    }
    if (real >= tickAt) { tick(s, now, real); tickAt += 6000; }
    for (const p of players) if (p.stats!.hp <= 0) down.add(p.id);
    if (!alive().length || down.size === players.length) break;
  }
  return { won: !alive().length && down.size < players.length, left: players.reduce((n, p) => n + Math.max(0, p.stats!.hp) / p.stats!.maxHp, 0) / party, seconds: (real - start) / 1000, down: down.size };
}

export function report(level: number, party: number, foes: string[] | ((seed: number) => string[]), n = 40, smart = false): string {
  const rs = Array.from({ length: n }, (_, i) => fight(level, party, typeof foes === "function" ? foes(i + 1) : foes, i + 1, smart));
  const pct = (x: number) => `${Math.round(x * 100)}%`.padStart(4), won = rs.filter((r) => r.won);
  return `won ${pct(won.length / n)}  health left when won ${pct(won.reduce((a, r) => a + r.left, 0) / Math.max(1, won.length))}  ${Math.round(rs.reduce((a, r) => a + r.seconds, 0) / n)}s`;
}

const pick = (l: number, p: number) => (seed: number) => fightParty(l, mulberry32(seed * 7919), p);
const [level, party, ids] = process.argv.slice(2);
if (ids) {
  for (const id of ids.split(",")) if (!TEMPLATES[id]) throw new Error(`No such enemy: ${id}`);
  console.log(report(Number(level), Number(party), ids.split(",")), "\n reacting:", report(Number(level), Number(party), ids.split(","), 40, true));
} else {
  for (const l of level ? [Number(level)] : [1, 2, 4, 7, 10, 15, 20, 25]) {
    const p = Number(party ?? 1);
    console.log(`Level ${String(l).padStart(2)} x${p}: ${report(l, p, pick(l, p))}\n    reacting: ${report(l, p, pick(l, p), 40, true)}`);
  }
}

/**
 * Scripted playtest: drops a fresh player into every area and runs a battery of
 * everyday commands and each authored scenery action, flagging empty replies,
 * missing scenery targets, unknown verbs and crashes. Usage: npm run -s playtest
 */
import "../src/engine/commands"; // First: the engine files import each other in a circle, and only some ways in work here.
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ZONES, allAreas, neighbourNames } from "../src/world/world";

const T0 = 1_000 * HOUR;
const COMMON = [
  "look", "l", "help", "inventory", "i", "stats", "who", "wallet", "map", "exits",
  "search", "list", "work", "value knife", "leave", "back", "talk", "attack", "take",
  "7", "0", "bye", "eat", "drink", "rest", "sleep", "wait", "time", "weather",
  "quests", "recipes", "stance", "hunt", "forage", "fish", "craft", "skin", "give",
  "say hello", "shout hello", "whisper", "mail", "follow", "group", "flee", "up", "xyzzy",
];

export function playtest(part = 0, parts = 1): string[] {
  const problems: string[] = [];
  for (const def of allAreas().filter((_, i) => i % parts === part)) {
    const cmds = [...COMMON];
    const sceneryCommands = new Set<string>();
    for (const sc of def.scenery ?? []) {
      cmds.push(`look at ${sc.keywords[0]}`, `talk to ${sc.keywords[0]}`);
      if (sc.read) sceneryCommands.add(`read ${sc.keywords[0]}`);
      for (const action of sc.actions ?? []) {
        for (const verb of action.verbs) sceneryCommands.add(`${verb} ${sc.keywords[0]}`);
      }
    }
    cmds.push(...sceneryCommands);
    for (const ex of def.exits) cmds.push(ex.dir);
    const s = new AreaState(def, withConfig(), mulberry32(3));
    s.zones = ZONES;
    s.neighbourNames = neighbourNames(def);
    initArea(s, T0);
    for (const e of s.here()) if (e.npc) cmds.push(`look at ${e.keywords[0]}`, `talk to ${e.keywords[0]}`);
    for (const line of cmds) {
      // A fresh player for each command, so one move doesn't spoil the next.
      const p = newPlayer(s, "Tester", T0);
      login(s, p.id, T0);
      p.attrs = { ...(p.attrs ?? {}), noob: false };
      let out = "";
      try {
        const o = handle(s, p.id, line, { now: T0, realNow: T0 });
        out = o.messages.filter((m) => Array.isArray(m.to) && m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");
        const gm = o.host.some((h) => h.type === "gm");
        if (gm && line !== "xyzzy") problems.push(`${def.id}: "${line}" not understood (sent to the game master)`);
        if (sceneryCommands.has(line) && /You don't see "|You're not sure what "/.test(out)) {
          problems.push(`${def.id}: "${line}" doesn't recognise its scenery target`);
        }
        if (!out.trim() && !o.transfers.length && !o.host.length) problems.push(`${def.id}: "${line}" gave no reply`);
        if (/nothing comes of it/.test(out) && line !== "xyzzy") problems.push(`${def.id}: "${line}" not understood`);
        if (/undefined|NaN|\[object/.test(out)) problems.push(`${def.id}: "${line}" printed junk: ${out.slice(0, 120)}`);
      } catch (err) {
        problems.push(`${def.id}: "${line}" crashed: ${(err as Error).message}`);
      }
      s.remove(p.id);
    }
  }
  return problems;
}

if (process.argv[1]?.endsWith("playtest.ts")) {
  const p = playtest();
  for (const line of p) console.log(line);
  console.log(p.length ? `${p.length} problems.` : "No problems found.");
  process.exitCode = p.length ? 1 : 0;
}

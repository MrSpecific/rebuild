/** Repeatable warm action CPU benchmark. No network, accounts, or saved characters are used.
 * npm run profile:actions
 * For a flamegraph: node --cpu-prof --cpu-prof-dir=/tmp --import tsx scripts/profile-actions.ts
 */
import { completionWords, exitsView, pickerTargets, tradeView } from "../src/engine/commands";
import { actionView } from "../src/engine/actions";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { jobsView } from "../src/engine/journal-view";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import { strikeView } from "../src/engine/ways";
import { getArea, initializeWorld, neighbourNames, ZONES } from "../src/world/world";

const now = 1020 * HOUR, samples = Number(process.env.SAMPLES ?? 100);
if (!Number.isInteger(samples) || samples < 1) throw new Error("SAMPLES must be a positive integer");
// NPC pockets/personas also use wall time and random IDs. Fix those for comparable runs;
// performance.now() still measures elapsed CPU/wall time normally in this local process.
const clock = Date.now, random = Math.random, ids = mulberry32(42);
Date.now = () => now; Math.random = () => ids.next();
initializeWorld();
const pack = ["knife", "pistol", "leather_jacket", "canned_food", "water_bottle", "rag", "rope", "plank", "nails", "firewood", "matches", "bandage", "raw_meat", "fish", "potato", "duct_tape", "whetstone", "flashlight", "crowbar", "grain", "paper"];
const rows: Record<string, string | number>[] = [];
for (const size of [0, 120]) {
  const s = new AreaState(getArea("camp_square")!, withConfig({ minds: { enabled: false } }), mulberry32(7));
  s.zones = ZONES; s.neighbourNames = neighbourNames(s.area);
  initArea(s, now);
  const p = newPlayer(s, "Benchmark", now); login(s, p.id, now, now);
  const bag = s.give(p, "backpack", now);
  for (let i = 0; i < size; i++) s.spawn(pack[i % pack.length]!, { in: bag.id }, now);
  s.give(p, "dollars", now, 200);
  const stages: Record<string, () => unknown> = {
    command: () => handle(s, p.id, "score", { now, realNow: now }),
    suggestions: () => JSON.stringify(pickerTargets(s, p, now)),
    status: () => JSON.stringify({
      actions: actionView(s, p, now), exits: exitsView(s, p), words: completionWords(s, p),
      targets: pickerTargets(s, p, now), strike: strikeView(s, p, now), panel: panelView(s, p, now, now),
      trade: tradeView(s, p, now, now), jobs: jobsView(s, p, now),
    }),
  };
  for (const [stage, run] of Object.entries(stages)) {
    for (let i = 0; i < 10; i++) run();
    const times: number[] = [];
    for (let i = 0; i < samples; i++) { const start = performance.now(); run(); times.push(performance.now() - start); }
    times.sort((a, b) => a - b);
    rows.push({ inventory: size ? "loaded" : "starter", entities: s.entities.size, stage,
      "median ms": +times[Math.floor(times.length / 2)]!.toFixed(2), "p95 ms": +times[Math.ceil(times.length * .95) - 1]!.toFixed(2) });
  }
}
console.table(rows);
Date.now = clock; Math.random = random;
console.log(`${samples} samples per stage, after warmup. Status includes suggestions; times exclude network and durable storage.`);

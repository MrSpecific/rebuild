// Every job in the game pays by its size: how far it is, how heavy, what it asks for and who's in the way (engine/pay.ts).

import { describe, expect, it } from "vitest";
import "../src/engine/commands";
import { findRoute, setWorldLookup } from "../src/engine/bookmarks";
import { TEMPLATES } from "../src/engine/content";
import { PAY, fairPay, fairXp, payOf } from "../src/engine/pay";
import { QUESTS, type QuestDef } from "../src/engine/quests";
import { termsOf } from "../src/engine/runs";
import { CONTRABAND_RUNS } from "../src/world/runs/contraband";
import { RISKY_HAULS } from "../src/world/runs/hauls";
import { POST_ROADS } from "../src/world/runs/post";
import { RUN_QUESTS } from "../src/world/runs";
import { allAreas, getArea } from "../src/world/world";

setWorldLookup(getArea);

/** Jobs and endings where being paid less is the point, or the pay is something else. */
const POORER: Record<string, string> = {
  ferry_nets: "free crossings from then on",
  "run_corn:eaten": "two hungry children ate it",
  "ms_tell_somebody:quiet": "you leave them to it",
};

const homes: Record<string, string[]> = {};
for (const a of allAreas()) for (const x of a.spawns ?? []) (homes[x.template] ??= []).push(a.id);
const worth = (t: string) => TEMPLATES[t]?.item?.value ?? 0;

const hours = new Map<string, number | undefined>();
function road(a: string, b: string): number | undefined {
  const k = `${a} ${b}`;
  if (!hours.has(k)) hours.set(k, findRoute(a, b)?.reduce((n, x) => n + (x.exit.overland?.hours ?? 0), 0));
  return hours.get(k);
}

/** Hours on the road to everywhere a job sends you, in order, ending where it's handed in. */
function trip(q: QuestDef): number {
  const home = q.trade?.from ?? homes[q.giver]?.[0];
  if (!home) return 0;
  const near = (t: string) => (homes[t] ?? []).slice().sort((a, b) => (road(home, a) ?? 99) - (road(home, b) ?? 99)).slice(0, 1);
  const stops = q.objectives.flatMap((o) => {
    if (o.type === "visit") return [o.area];
    if (o.type === "learn") return o.at ? [o.at] : [];
    if (o.type === "escort") return [o.to];
    return o.type === "kill" ? near(o.template) : [];
  });
  let at = home, total = 0;
  for (const to of [...stops, q.run?.at ?? q.trade?.at ?? home]) {
    total += road(at, to) ?? 0;
    at = to;
  }
  return total;
}

function size(q: QuestDef) {
  const cargo = q.objectives[0] as { template: string };
  return {
    hours: trip(q),
    ...(q.run ? { weight: TEMPLATES[cargo.template]!.item!.weight, risky: q.id in CONTRABAND_RUNS || RISKY_HAULS.includes(q.id) } : {}),
    goods: q.run || q.trade ? 0 : 5 * q.objectives.reduce((n, o) => n + (o.type === "collect" ? worth(o.template) * o.count : 0), 0),
    fights: q.objectives.reduce((n, o) => n + (o.type === "kill" ? o.count : 0), 0),
    steps: q.steps?.length,
  };
}

describe("what jobs pay", () => {
  it("is enough for the size of them, everywhere", () => {
    const short: string[] = [];
    for (const q of Object.values(QUESTS)) {
      const x = size(q), fair = fairPay(x);
      const all: [string, QuestDef["rewards"]][] = [["", q.rewards], ...Object.entries(q.endings ?? {}).map(([k, e]): [string, QuestDef["rewards"]] => [k, e.rewards])];
      for (const [ending, r] of all) {
        const name = ending ? `${q.id}:${ending}` : q.id;
        if (name in POORER) continue;
        const got = payOf(r, worth) + (q.trade ? q.trade.sell - q.trade.buy : 0), need = fair * (ending ? PAY.other : 1);
        // A few dollars either way is haggling.
        if (got < need * 0.85 - 5) short.push(`${name} pays $${got}, and it's worth $${Math.round(need)} (${Math.round(x.hours)} hours on the road)`);
        if (!ending && r.xp < fairXp(x.hours) * 0.85) short.push(`${name} gives ${r.xp} XP, and it's worth ${fairXp(x.hours)}`);
      }
    }
    expect(short).toEqual([]);
  });

  it("goes up with the road, the weight and the risk", () => {
    expect(fairPay({ hours: 48, weight: 3 })).toBeGreaterThan(3 * fairPay({ hours: 8, weight: 3 }));
    expect(fairPay({ hours: 20, weight: 30 })).toBeGreaterThan(fairPay({ hours: 20, weight: 3 }));
    expect(fairPay({ hours: 20, weight: 3, risky: true })).toBeGreaterThan(fairPay({ hours: 20, weight: 3 }));
  });

  it("is said before a load's taken on, with the road it really is", () => {
    for (const q of Object.values(RUN_QUESTS)) {
      const real = trip(q);
      expect(Math.abs(q.run!.road - real), `${q.id} says ${q.run!.road} hours, and it's ${real}`).toBeLessThanOrEqual(1);
      // Nobody's asked for something sooner than it can be walked, with time to sleep.
      expect(q.run!.hours, q.id).toBeGreaterThanOrEqual(real * 2);
      if (q.rewards.usd) expect(termsOf(q)).toContain(`Pays $${q.rewards.usd}.`);
    }
    const posts = Object.values(RUN_QUESTS).filter((q) => q.run!.post).map((q) => [q.giver, q.run!.to].sort().join(" "));
    expect(Object.keys(POST_ROADS)).toHaveLength(new Set(posts).size);
  });
});

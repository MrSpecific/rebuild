import { beforeAll, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { standingOf } from "../src/engine/factions";
import { setGazetteer } from "../src/engine/hearsay";
import { jobsView } from "../src/engine/journal-view";
import { plain } from "../src/engine/markup";
import { lossesOf, QUESTS, questLog } from "../src/engine/quests";
import { deedsOf } from "../src/engine/reputation";
import { scripted } from "../src/engine/rng";
import { cargoOf, CHECKPOINTS, RUNS, runReplies } from "../src/engine/runs";
import { spawnRide } from "../src/engine/transport";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { gazetteer } from "../src/world/known-as";
import { allAreas, getArea, ZONES } from "../src/world/world";
import { RUN_QUESTS } from "../src/world/runs";

const T0 = 1_008 * HOUR + 12 * HOUR;
beforeAll(() => { setWorldLookup(getArea); setGazetteer(() => gazetteer(getArea, ZONES)); });

/** Somebody walking about with other people's things. */
function carrier(room: string, roll = 15) {
  let now = T0, real = T0;
  const make = (id: string, r: number) => {
    const s = new AreaState(getArea(id)!, withConfig(), scripted([r]));
    s.zones = ZONES;
    initArea(s, now);
    return s;
  };
  let s = make(room, roll);
  const id = newPlayer(s, "Ana", T0).id;
  login(s, id, T0);
  const me = () => s.get(id)!;
  const heard = (o: Outcome) => o.messages.filter((m) => m.to !== "room" && m.to.includes(id)).map((m) => plain(m.text)).join("\n");
  const run = (line: string) => heard(handle(s, id, line, { now, realNow: real += 6000 }));
  /** Pick the reply or the menu line that starts like this. */
  const pick = (from: string, words: string) => {
    const line = from.split("\n").reverse().find((l) => l.includes(`) ${words}`));
    expect(line, `"${words}" in:\n${from}`).toBeDefined();
    return run(/(\d+)\)/.exec(line!)![1]!);
  };
  return {
    get s() { return s; }, me, run, pick, get now() { return now; },
    go(to: string, r = roll) {
      const things = s.extract(id);
      s = make(to, r);
      for (const e of things) s.add(e);
      me().loc = { area: to };
      me().updatedAt = now;
      return heard(arrive(s, id, now));
    },
    pass(hours: number) { now += hours * HOUR; me().updatedAt = now; },
    tick: () => heard(tick(s, now, real += 6000)),
    /** Ask for it and take it on. */
    take(run_: string) {
      const def = QUESTS[run_]!;
      const npc = s.here().find((e) => e.template === def.giver)!;
      return pick(pick(run(`talk #${npc.id}`), def.run!.ask), "I'll take it.");
    },
    money: () => s.countOf(id, "dollars"),
    has: (r: string) => cargoOf(s, me(), r),
    loss: (r: string) => lossesOf(me())[r]?.how,
  };
}

const giverRoom = (template: string) => allAreas().find((a) => a.spawns?.some((x) => x.template === template))!.id;

describe("every run", () => {
  it.each(Object.values(RUN_QUESTS).map((d) => [d.id, d] as const))("%s can be taken, carried and handed over", (id, def) => {
    for (const ending of [undefined, ...Object.keys(def.endings ?? {})]) {
      const x = carrier(giverRoom(def.giver), 20);
      x.me().attrs!.runsDone = 5;
      for (const r of def.requires ?? []) questLog(x.me())[r] = { counts: [], done: true };
      // The post goes somewhere different each day, so ask for this one by name.
      if (def.run!.post) x.run(`courier take ${id}`); else x.take(id);
      const cargo = x.has(id)!;
      expect(cargo).toBeDefined();
      if (ending) cargo.attrs!.opened = true;
      const other = ending ? def.run!.others![ending]! : undefined;
      const who = other?.who ?? def.run!.to, before = x.money();
      x.me().attrs!.stopGaps = Object.fromEntries(Object.keys(CHECKPOINTS).map((f) => [f, T0]));
      x.go(other ? giverRoom(who) : def.run!.at);
      const npc = x.s.here().find((e) => e.template === who)!;
      const said = x.pick(x.run(`talk #${npc.id}`), other?.hand ?? def.run!.hand);
      const { complete, rewards } = ending ? def.endings![ending]! : { complete: def.complete, rewards: def.rewards };
      expect(said).toContain(complete.slice(0, 30));
      expect(x.money() - before).toBe(rewards.usd ?? 0);
      expect(questLog(x.me())[id]!.done).toBe(true);
      expect(x.has(id)).toBeUndefined();
    }
  });

  it("is written out in full, and doesn't stop at the edge of the map", () => {
    const from = (room: string) => {
      const seen = new Set([room]), next = [room];
      while (next.length) for (const e of getArea(next.shift()!)?.exits ?? []) if (!seen.has(e.to)) { seen.add(e.to); next.push(e.to); }
      return seen;
    };
    for (const def of Object.values(RUN_QUESTS)) {
      const reach = from(giverRoom(def.giver));
      for (const room of [def.run!.at, ...Object.values(def.run!.others ?? {}).map((o) => giverRoom(o.who))]) expect(reach.has(room), `${def.id} to ${room}`).toBe(true);
      for (const line of [def.offer, def.complete, def.run!.what, def.run!.ask, def.run!.hand]) expect(line, def.id).not.toMatch(/undefined|\{|—/);
    }
  });
});

describe("carrying something", () => {
  it("says where it's going, and points you there", () => {
    const x = carrier("pdx_kenton_forge");
    x.me().attrs!.runsDone = 1;
    x.take("run_tools");
    const [job] = jobsView(x.s, x.me(), x.now).jobs;
    expect(job).toMatchObject({ title: "Hoes and Rakes", due: "in 9 days", go: { room: "redoubt_green" } });
    expect(job!.ready).toBeUndefined();
    expect(x.run("quests")).toContain("It's wanted in 9 days");
    expect(x.go("redoubt_green")).toBeTruthy();
    expect(jobsView(x.s, x.me(), x.now).jobs[0]!.ready).toBe(true);
  });

  it("isn't yours to sell, or to give to just anybody", () => {
    const x = carrier("pdx_kenton_forge");
    x.me().attrs!.runsDone = 1;
    x.take("run_tools");
    expect(x.run("sell crate")).toContain("isn't yours to sell");
    x.go("pdx_mississippi");
    expect(x.run("give crate to cook")).toContain("It isn't theirs");
    expect(x.has("run_tools")).toBeDefined();
  });

  it("can be handed over in plain words", () => {
    for (const words of ["deliver", "give crate to pike", "deliver crate to pike", "here's the crate"]) {
      const x = carrier("pdx_kenton_forge");
      x.me().attrs!.runsDone = 1;
      x.take("run_tools");
      x.go("redoubt_green");
      if (words.startsWith("here")) x.run("talk pike");
      expect(x.run(words), words).toContain("Pike has the lid up an inch");
    }
  });

  it("can be handed back, and they'd let you try again", () => {
    const x = carrier("pdx_sauvie_farms");
    x.take("run_flour");
    x.pick(x.run("talk farmer"), "Take the sacks back");
    expect(x.has("run_flour")).toBeUndefined();
    expect(x.loss("run_flour")).toBe("returned");
    expect(x.run("talk farmer")).not.toContain("Is that flour going somewhere?");
    x.pass(13);
    expect(x.pick(x.run("talk farmer"), "Is that flour going somewhere?")).toContain("You're sure this time?");
  });

  it("pays half when it's late, and is written off in the end", () => {
    const x = carrier("pdx_sauvie_farms");
    x.take("run_flour");
    const before = x.money();
    x.pass(130);
    x.go("pdx_multnomah_village");
    x.pick(x.run("talk geraldine"), "I've brought your flour");
    expect(x.money() - before).toBe(Math.round(QUESTS.run_flour!.rewards.usd! / 2));

    const y = carrier("pdx_sauvie_farms");
    y.take("run_flour");
    y.pass(120 * RUNS.lapse + 1);
    expect(y.go("pdx_multnomah_village")).toContain("will have given up on the sacks");
    expect(y.loss("run_flour")).toBe("late");
  });

  it("comes round again, if it's that sort of job", () => {
    const x = carrier("pdx_sauvie_farms");
    x.take("run_flour");
    x.go("pdx_multnomah_village");
    x.run("deliver");
    x.go("pdx_sauvie_farms");
    expect(x.run("talk farmer")).not.toContain("Is that flour going somewhere?");
    x.pass(100);
    x.take("run_flour");
    expect(x.has("run_flour")).toBeDefined();
  });

  it("is trusted to people who've carried things before, when it matters", () => {
    const x = carrier("pdx_kenton_forge");
    expect(x.run("talk smith")).not.toContain("rather not talk about");
    x.me().attrs!.runsDone = 1;
    expect(x.run("talk smith")).toContain("rather not talk about");
  });

  it("is only so much at once", () => {
    const x = carrier("pdx_courthouse");
    for (const id of Object.keys(RUN_QUESTS).filter((r) => r.startsWith("post_portland_"))) x.run(`courier take ${id}`);
    expect(Object.values(questLog(x.me())).filter((q) => !q.done)).toHaveLength(RUNS.most);
  });

  it("tells you afterwards what came of it", () => {
    const x = carrier("pdx_kenton_forge");
    x.me().attrs!.runsDone = 1;
    x.take("run_tools");
    x.go("redoubt_green");
    x.run("deliver");
    x.pass(50);
    expect(x.go("pdx_kenton_forge")).not.toContain("Rust Gang came up the road");
    x.pass(50);
    expect(x.go("pdx_kenton_forge")).toContain("Rust Gang came up the road");
    expect(x.go("pdx_kenton_forge")).not.toContain("Rust Gang came up the road");
  });
});

describe("carrying it with others, or in something with wheels", () => {
  it("is one load between a party, and the pay's shared", () => {
    const x = carrier("pdx_sauvie_farms");
    const bo = newPlayer(x.s, "Bo", T0);
    login(x.s, bo.id, T0);
    x.me().player!.group = bo.player!.group = "g";
    x.take("run_flour");
    expect(questLog(bo).run_flour).toBeDefined();
    expect(cargoOf(x.s, bo, "run_flour")).toBeUndefined();
    const things = x.s.extract(bo.id);
    x.go("pdx_multnomah_village");
    for (const e of things) x.s.add(e);
    x.s.get(bo.id)!.loc = { area: "pdx_multnomah_village" };
    const before = x.money(), theirs = x.s.countOf(bo.id, "dollars");
    x.run("deliver");
    const share = Math.round(QUESTS.run_flour!.rewards.usd! / 2);
    expect([x.money() - before, x.s.countOf(bo.id, "dollars") - theirs]).toEqual([share, share]);
    expect(questLog(x.s.get(bo.id)!).run_flour!.done).toBe(true);
  });

  it("goes in the cart when it won't go on your back, and still counts", () => {
    const x = carrier("pdx_sauvie_farms");
    const van = spawnRide(x.s, { ride: "van" }, T0);
    van.attrs!.last = { id: x.me().id, by: "Ana", at: T0 };
    x.s.spawn("scrap", { in: x.me().id }, T0, { item: { weight: 1, value: 1, qty: 80 } });
    expect(x.take("run_flour")).toContain("You put two sacks of flour in");
    expect(x.has("run_flour")!.loc.in).toBe(van.id);
    expect(jobsView(x.s, x.me(), x.now).jobs[0]!.goals[0]!.have).toBe(1);
  });
});

describe("opening it", () => {
  const cards = (roll: number) => {
    const x = carrier("pdx_commons_loft", roll);
    x.me().attrs!.runsDone = 1;
    x.take("run_cards");
    return { x, menu: x.run("open hymn book") };
  };

  it("shows you what it is, and gives you somebody else to take it to", () => {
    const { x, menu } = cards(20);
    expect(menu).toContain("Thirty-one ration cards");
    expect(x.has("run_cards")!.attrs!.torn).toBeUndefined();
    x.pick(menu, "Close it up again.");
    x.go("pdx_guard_yard");
    const clerk = x.s.here().find((e) => e.template === "cont_clerk")!;
    expect(runReplies(x.s, clerk, x.me(), x.now).map((r) => r.text)).toContain("I think you should see these. They're not yours.");
  });

  it("means there's nothing to tell, if you haven't looked", () => {
    const x = carrier("pdx_commons_loft");
    x.me().attrs!.runsDone = 1;
    x.take("run_cards");
    x.go("pdx_guard_yard");
    const clerk = x.s.here().find((e) => e.template === "cont_clerk")!;
    expect(runReplies(x.s, clerk, x.me(), x.now).some((r) => r.intent.includes("run_cards"))).toBe(false);
  });

  it("shows, if you're clumsy, and costs you", () => {
    const { x } = cards(1);
    expect(x.has("run_cards")!.attrs!.torn).toBe(true);
    x.go("pdx_pioneer_square", 20);
    const before = x.money();
    x.run("deliver");
    expect(x.money() - before).toBe(QUESTS.run_cards!.rewards.usd! * RUNS.torn);
  });

  it("lets you keep what's in it, and people hear about that", () => {
    const { x, menu } = cards(20);
    const before = x.money();
    x.pick(menu, "Keep what's in it.");
    expect(x.money() - before).toBe(190);
    expect(x.loss("run_cards")).toBe("kept");
    expect(standingOf(x.me(), "commons", x.now)).toBeLessThan(0);
    expect(deedsOf(x.me()).some((d) => d.text.includes("trusted to carry"))).toBe(true);
    expect(questLog(x.me()).run_cards).toBeUndefined();
  });
});

describe("being stopped with it", () => {
  const atTheBridge = (roll: number) => {
    const x = carrier("pdx_kenton_forge", 20);
    x.me().attrs!.runsDone = 1;
    x.take("run_tools");
    // A low roll of the dice has them ask; the rest of the rolls are the same.
    const said = x.go("wa_vancouver_waterfront", roll);
    return { x, said };
  };
  const stopped = (roll: number, more = roll) => {
    const { x, said } = atTheBridge(roll);
    expect(said).toContain("Have a look, then.");
    x.s.rng = scripted([more]);
    return { x, said };
  };

  it("happens where somebody's looking for it, and not to somebody with nothing to hide", () => {
    stopped(1);
    const x = carrier("pdx_kenton_forge", 1);
    expect(x.go("wa_vancouver_waterfront")).not.toContain("Have a look, then.");
  });

  it("can go well or badly, whatever you try", () => {
    for (const how of ["Have a look, then.", "It's only going up the road", "Say nothing, and keep walking."]) {
      const good = stopped(1, 20);
      good.x.pick(good.said, how);
      expect(good.x.has("run_tools"), how).toBeDefined();
      const bad = stopped(1);
      bad.x.pick(bad.said, how);
      expect(bad.x.has("run_tools"), how).toBeUndefined();
      expect(bad.x.loss("run_tools")).toBe("seized");
      expect(standingOf(bad.x.me(), "vancouver", T0)).toBeLessThan(0);
    }
  });

  it("can be paid for, by people who take it", () => {
    const { x, said } = stopped(1);
    x.s.give(x.me(), "dollars", T0, 200);
    const before = x.money();
    x.pick(said, "Take $60");
    expect(before - x.money()).toBe(60);
    expect(x.has("run_tools")).toBeDefined();
  });

  it("doesn't wait for ever, and walking away is an answer", () => {
    const { x } = stopped(1);
    x.pass((RUNS.patience + MINUTE) / HOUR);
    x.tick();
    expect(x.has("run_tools")).toBeUndefined();

    const y = stopped(1).x;
    expect(y.go("pdx_kenton_forge", 20)).toContain("shouting for you to come back");
    expect(y.has("run_tools")).toBeDefined();
    expect(standingOf(y.me(), "vancouver", T0)).toBeLessThan(0);
  });

  it("doesn't happen to their friends", () => {
    const x = carrier("pdx_kenton_forge", 20);
    x.me().attrs!.runsDone = 1;
    x.take("run_tools");
    x.me().player!.standing = { vancouver: { n: 40, at: T0 } };
    expect(x.go("wa_vancouver_waterfront", 1)).not.toContain("Have a look, then.");
  });

  it("happens on the road too, with the Rust Gang, who'd rather have it than ask about it", () => {
    const x = carrier("pdx_sauvie_farms", 20);
    x.take("run_flour");
    const said = x.go("pdx_burnside_bridge", 1);
    expect(said).toContain("shopping trolley");
    x.pick(said, "Take it.");
    expect(x.has("run_flour")).toBeUndefined();
    expect(x.loss("run_flour")).toBe("seized");
  });

  it("isn't a reason to be shut out by whoever's waiting for it", () => {
    const gate = getArea("redoubt_gate")!.exits.find((e) => e.guarded)!;
    const x = carrier("pdx_kenton_forge", 20);
    x.me().attrs!.runsDone = 1;
    x.take("run_tools");
    x.go("redoubt_gate", 20);
    expect(x.run(gate.dir)).not.toMatch(/gate stays|not coming|turned? back/i);
  });
});

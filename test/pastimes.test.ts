import { describe, expect, it } from "vitest";
import { heardFromAfar } from "../src/engine/affordances";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import type { AreaDef, HostRequest, Scenery } from "../src/engine/types";

const NOW = 1_000 * HOUR + 12 * HOUR;
const sc = (name: string, keywords: string[], desc = `It is ${name}.`): Scenery => ({ name, keywords, desc });

function place(scenery: Scenery[], more: Partial<AreaDef> = {}, rolls: number[] | "random" = [20]) {
  const area: AreaDef = { id: "spot", name: "Spot", desc: "A spot.", outdoor: true, region: "pdx", tags: ["lit"], scenery, exits: [{ dir: "north", to: "next" }], ...more };
  const s = new AreaState(area, withConfig(), rolls === "random" ? mulberry32(7) : scripted(rolls));
  initArea(s, NOW);
  for (const e of s.here()) s.remove(e.id);
  const join = (name: string) => {
    const p = newPlayer(s, name, NOW);
    login(s, p.id, NOW);
    for (const i of s.contents(p.id)) s.remove(i.id);
    return p;
  };
  const a = join("Ana");
  let host: HostRequest[] = [];
  const all = (line: string, actor = a, now = NOW) => {
    const out = handle(s, actor.id, line, { now, realNow: now });
    host = out.host;
    return out.messages;
  };
  const run = (line: string, actor = a, now = NOW) => all(line, actor, now).filter((m) => m.to === "room" ? !m.except?.includes(actor.id) : m.to.includes(actor.id)).map((m) => plain(m.text)).join("\n");
  const cash = (p = a) => s.countOf(p.id, "dollars");
  return { s, a, run, all, join, cash, host: () => host };
}

describe("games between people", () => {
  it("a bet needs both to say so, and the money is only ever moved", () => {
    const g = place([], {}, "random");
    const bo = g.join("Bo");
    g.s.give(g.a, "dollars", NOW, 20);
    g.s.give(bo, "dollars", NOW, 20);
    const asked = g.all("roll dice with Bo for 5");
    expect(asked.some((m) => m.to !== "room" && m.to.includes(bo.id) && plain(m.text).includes("for $5"))).toBe(true);
    expect([g.cash(), g.cash(bo)]).toEqual([20, 20]);
    expect(g.run("roll dice with Ana", bo)).toMatch(/wins, and takes \$5|Dead even/);
    expect(g.cash() + g.cash(bo)).toBe(40);
    for (let i = 0; i < 12; i++) { g.run("play cards with Bo for $3"); g.run("play cards with Ana for $3", bo); }
    expect(g.cash() + g.cash(bo)).toBe(40);
    expect(Math.min(g.cash(), g.cash(bo))).toBeGreaterThanOrEqual(0);
  });

  it("a different price is a new offer, not a yes", () => {
    const g = place([]);
    const bo = g.join("Bo");
    g.s.give(g.a, "dollars", NOW, 50);
    g.s.give(bo, "dollars", NOW, 50);
    g.run("arm wrestle Bo for 5");
    expect(g.run("arm wrestle Ana for 50", bo)).not.toContain("wins");
    expect(g.cash() + g.cash(bo)).toBe(100);
    expect(g.run("arm wrestle Bo for 60")).toContain("haven't got that much");
  });

  it("a dare goes stale, and spent money can't be lost", () => {
    const g = place([], {}, "random");
    const bo = g.join("Bo");
    g.s.give(g.a, "dollars", NOW, 5);
    g.s.give(bo, "dollars", NOW, 5);
    g.run("arm wrestle Bo for 5");
    g.s.consume(g.a.id, "dollars", 5);
    expect(g.run("arm wrestle Ana", bo)).toContain("turns out their pockets");
    g.run("arm wrestle Bo");
    expect(g.run("arm wrestle Ana", bo, NOW + HOUR)).not.toContain("wins");
  });

  it("people who live here will play, for small money, once a day", () => {
    const g = place([], {}, "random");
    const npc = g.s.spawn("survivor", { area: "spot" }, NOW);
    npc.npc!.temper = "passive";
    for (const i of g.s.contents(npc.id)) if (i.template === "dollars") g.s.remove(i.id);
    g.s.give(npc, "dollars", NOW, 10);
    g.s.give(g.a, "dollars", NOW, 30);
    const name = npc.keywords[0]!;
    expect(g.run(`arm wrestle ${name}`)).toMatch(/lock hands/);
    expect(g.run(`roll dice with ${name} for 20`)).toContain("that kind of money");
    g.run(`roll dice with ${name} for 5`);
    expect(g.run(`roll dice with ${name} for 5`)).toContain("Not twice in one day");
    expect(g.cash() + g.cash(npc)).toBe(40);
  });

  it("the best throw is remembered", () => {
    const { run, join } = place([sc("the river", ["river"])]);
    expect(run("skip stone")).toContain("scratch it into the stone");
    expect(run("look", join("Bo"))).toContain("ANA, ");
    expect(place([]).run("skip stone")).toContain("flat water");
  });

  it("snow and rain are there to be played with", () => {
    const { s, a, run, join } = place([]);
    const bo = join("Bo");
    expect(run("build snowman")).toContain("Out of what");
    s.weather = { condition: "snow", tempC: -2, windKph: 3, source: "procedural" };
    expect(run("throw snowball at Bo")).toContain("Smack");
    expect(bo.stats!.hp).toBe(bo.stats!.maxHp);
    run("build snowman");
    expect(run("look", bo)).toContain("snowman");
    run("kick snowman", bo);
    expect(run("look")).not.toContain("snowman");
    s.weather = { condition: "rain", tempC: 9, windKph: 3, source: "procedural" };
    expect(run("catch rain")).toContain("empty bottle or a canteen");
    const bottle = s.give(a, "empty_plastic_bottle", NOW);
    expect(run("catch rain")).toContain("untreated");
    expect(bottle.portions?.remaining).toBe(1);
    s.give(a, "empty_plastic_bottle", NOW);
    expect(run("catch rain")).toContain("takes a while");
  });
});

describe("more of the scenery", () => {
  it("a roll-up door gives way to two people sooner than one", () => {
    const dock = () => sc("the loading dock", ["dock", "platform"]);
    const alone = place([dock()], {}, [15]);
    expect(alone.run("open dock")).toContain("An inch");
    const g = place([dock()], {}, [15]);
    const bo = g.join("Bo");
    const lead = g.a.player!, other = bo.player!;
    lead.group = other.group = "g1";
    expect(g.s.groupmatesHere(g.a)).toHaveLength(1);
    expect(g.run("open dock")).toContain("All together");
    const strong = place([dock()], {}, [20]);
    strong.s.give(strong.a, "crowbar", NOW);
    expect(strong.run("pry dock")).toContain("screams up its track");
    expect(strong.run("open dock")).toContain("echo");
  });

  it("rails and doors carry sound; edges give a view", () => {
    const g = place([sc("the rails", ["rails"]), sc("the parapet", ["parapet", "wall"])]);
    g.run("put my ear to the rail");
    expect(g.host()).toMatchObject([{ type: "lookout", how: "listen", areas: [{ id: "next", dir: "north" }] }]);
    g.run("look over the parapet");
    expect(g.host()[0]).not.toHaveProperty("how");
    expect(heardFromAfar(g.s, NOW)).toBe("footsteps");
    g.join("Bo");
    expect(heardFromAfar(g.s, NOW)).toBe("voices");
  });

  it("a chandelier holds, until it doesn't", () => {
    const good = place([sc("the chandelier", ["chandelier"])], { outdoor: false });
    expect(good.run("swing from the chandelier")).toContain("like you meant to");
    const bad = place([sc("the chandelier", ["chandelier"])], { outdoor: false }, [1]);
    bad.a.stats!.hp = 1;
    expect(bad.run("swing on chandelier")).toContain("ceiling included");
    expect(bad.a.stats!.hp).toBe(1);
    expect(bad.run("look")).toContain("smashed across the floor");
  });

  it("the street sign comes home with you, once", () => {
    const g = place([sc("the street names", ["street names", "names"], "The old blades are still up on their pole: Naito and Everett.")]);
    expect(g.run("take street sign")).toContain("laughs at your fingers");
    g.s.give(g.a, "crowbar", NOW);
    expect(g.run("take street sign")).toMatch(/green (Naito|Everett) street sign/);
    expect(g.run("pry street names")).toContain("bracket");
  });

  it("the dead are owed a minute, and their things left alone", () => {
    const g = place([sc("the offerings", ["offerings", "candles"])]);
    expect(g.run("pray")).toMatch(/You (stand|don't|think)/);
    expect(g.run("take offerings")).toContain("exactly like you thought");
    expect(hasStatus(g.a, "unlucky", NOW)).toBe(true);
    expect(g.run("look at offerings")).toContain("clean circles");
  });
});

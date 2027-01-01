import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { tellings } from "../src/engine/voices";
import { choose, discuss, showNode, validateCharacters, type CharacterDef, type DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = 1_000 * HOUR;
const text = (out: Outcome) => out.messages.map((m) => plain(m.text)).join("\n");
function setup(id = "pump_yard") {
  const s = new AreaState(getArea(id)!, withConfig(), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  const run = (line: string) => text(handle(s, p.id, line, { now: NOW, realNow: NOW }));
  return { s, p, run };
}

describe("asking people about the world", () => {
  it.each(["ask Mara about water", "talk to mara about the pump", "ask mara about repairs?"])("understands '%s'", (line) => {
    const { run } = setup();
    expect(run(line)).toContain("oil pump");
  });

  it("lists known topics instead of losing an unknown question", () => {
    const { s, p, run } = setup();
    // Not in her lines or the map: the game master answers, with a plain fallback when it's offline.
    const asked = handle(s, p.id, "ask mara about dragons", { now: NOW, realNow: NOW });
    expect(asked.host).toContainEqual(expect.objectContaining({ type: "gm", fallback: expect.stringContaining('shrugs') }));
    expect(run("ask mara about topics")).toContain("water, work, shelter");
    expect(run("ask mara about")).toContain("You can ask about");
    run("talk mara");
    expect(run("ask about water")).toContain("oil pump");
  });

  it("Mara notices the shared pump repair", () => {
    const { s, run } = setup();
    const cellar = setup("pump_house");
    cellar.s.give(cellar.p, "oil_can", NOW);
    const out = handle(cellar.s, cellar.p.id, "oil pump", { now: NOW, realNow: NOW });
    expect(out.host).toContainEqual(expect.objectContaining({ type: "flag", key: "camp_pump_oiled", value: true }));
    s.worldFlags.camp_pump_oiled = true; // the host forwards the flag to the neighbouring area
    expect(run("ask mara about water")).toContain("finally greased those bearings");
  });

  it("the ferryman remembers a player's earned pass", () => {
    const { p, run } = setup("river_landing");
    expect(run("ask ferryman about fare")).toContain("two scrap");
    p.attrs!.flags = ["ferry_pass"];
    expect(run("ask ferryman about fare")).toContain("Free passage");
  });

  it("generic survivors share their history without leaking secrets", () => {
    const { s, p, run } = setup("camp_square");
    const survivor = s.here().find((e) => e.template === "survivor")!;
    const story = survivor.attrs!.backstory as { past: string[] };
    const told = run(`ask ${survivor.name} about history`);
    expect(tellings(story.past[0]!).filter((x) => told.includes(x))).toHaveLength(1);
    const mara = CHARACTERS.mara!;
    expect(text(discuss(s, p, survivor, "secrets", mara))).not.toContain("Jonah's not dead");
  });

  it("animals respond without pretending to hold conversations", () => {
    const { s, p, run } = setup("feed_store");
    expect(run("talk chicken")).toContain("can't answer in words");
    for (const chicken of s.here().filter((e) => e.template === "feral_chicken")) chicken.npc!.owner = p.name;
    expect(run("talk chicken")).toContain("heel chicken");
  });
});

describe("conversations stay attached to the choices and people shown", () => {
  function conversation() {
    const { s, p, run } = setup();
    const npc = s.here().find((e) => e.template === "mara")!;
    const c: CharacterDef = {
      ...CHARACTERS.mara!,
      nodes: { hello: { says: ["Let's trade."], options: [
        { text: "Trade two rope for a tarp.", when: { has_item: "rope" }, do: [{ trust: 1 }, { take: "rope", qty: 2 }, { give: "tarp" }] },
        { text: "Take a bandage.", do: [{ give: "bandage" }] },
      ] } },
    };
    s.give(p, "rope", NOW, 2);
    showNode(s, p, c, npc, "hello");
    const answer = (n: number) => text(choose(s, p, { mara: c }, n, NOW));
    return { s, p, run, npc, c, answer };
  }

  it("does not renumber a shown choice when an earlier option disappears", () => {
    const { s, p, answer } = conversation();
    s.consume(p.id, "rope", 2);
    const before = s.countOf(p.id, "bandage");
    expect(answer(2)).toContain("gives you");
    expect(s.countOf(p.id, "bandage")).toBe(before + 1);
  });

  it("refreshes an unavailable choice instead of selecting its replacement", () => {
    const { s, p, answer } = conversation();
    s.consume(p.id, "rope", 2);
    const before = s.countOf(p.id, "bandage");
    expect(answer(1)).toContain("no longer available");
    expect(s.countOf(p.id, "bandage")).toBe(before);
    expect(s.countOf(p.id, "tarp")).toBe(0);
  });

  it("checks the complete exchange before taking items or granting trust", () => {
    const { s, p, answer } = conversation();
    s.consume(p.id, "rope", 1);
    expect(answer(1)).toContain("You need 2");
    expect(s.countOf(p.id, "rope")).toBe(1);
    expect(s.countOf(p.id, "tarp")).toBe(0);
    expect(p.attrs?.trust).toBeUndefined();
  });

  it.each(["player down", "npc down", "npc gone"])("ends safely when %s", (situation) => {
    const { s, p, npc, answer } = conversation();
    if (situation === "npc gone") s.remove(npc.id);
    else ((situation === "player down" ? p : npc).conditions ??= {}).unconsciousUntil = NOW + HOUR;
    expect(answer(1)).toMatch(/conversation (stops|is over)/);
    expect(p.attrs?.dialog).toBeUndefined();
    expect(s.countOf(p.id, "rope")).toBe(2);
    expect(s.countOf(p.id, "tarp")).toBe(0);
  });

  it("refreshes old saved conversations that lack stable choice indexes", () => {
    const { s, p, answer } = conversation();
    delete (p.attrs!.dialog as DialogState).options;
    expect(answer(1)).toContain("pick up the conversation again");
    expect(s.countOf(p.id, "rope")).toBe(2);
  });

  it("validates new authored topics", () => {
    const { s, c } = conversation();
    c.topics = [{ keywords: [], says: [] }];
    expect(validateCharacters({ mara: c }, s.quests).join("\n")).toContain("needs keywords");
    expect(validateCharacters({ mara: c }, s.quests).join("\n")).toContain("says nothing");
  });
});

describe("the chapel bell", () => {
  it("uses materials from worn gear, but not from a bag left on the ground", () => {
    const { s, p, run } = setup("bell_tower");
    s.give(p, "backpack", NOW);
    s.give(p, "pipe", NOW);
    run("wear backpack");
    run("put pipe in backpack");
    expect(run("use pipe on bell")).toContain("secure it");
    expect(s.countOf(p.id, "pipe")).toBe(0);

    const other = setup("bell_tower");
    const bag = other.s.spawn("backpack", { area: other.s.area.id }, NOW);
    other.s.give(bag, "pipe", NOW);
    expect(other.run("repair bell")).toContain("You need");
    expect(other.s.countOf(bag.id, "pipe")).toBe(1);
  });

  it("unequips the pipe when it becomes the clapper", () => {
    const { s, p, run } = setup("bell_tower");
    const pipe = s.give(p, "pipe", NOW);
    run("wield pipe");
    expect(p.equipment?.weapon).toBe(pipe.id);
    expect(run("repair bell")).toContain("secure it");
    expect(p.equipment?.weapon).toBeUndefined();
    expect(s.get(pipe.id)).toBeUndefined();
  });

  it("can be repaired once, rung, and remembered by Old Tom", () => {
    expect(setup("church").run("read notices")).toContain("BELL CLAPPER MISSING");
    const { s, p, run } = setup("bell_tower");
    expect(run("ring bell")).toContain("swings silently");
    expect(run("repair bell")).toContain("You need");
    s.give(p, "pipe", NOW, 2);
    const out = handle(s, p.id, "repair bell", { now: NOW, realNow: NOW });
    expect(text(out)).toContain("secure it");
    expect(s.countOf(p.id, "pipe")).toBe(1);
    expect(out.host).toContainEqual(expect.objectContaining({ type: "flag", key: "chapel_bell_repaired", value: true }));
    expect(run("repair bell")).toContain("already has a clapper");
    expect(s.countOf(p.id, "pipe")).toBe(1);
    const ring = handle(s, p.id, "pull rope", { now: NOW, realNow: NOW });
    expect(text(ring)).toContain("uneven peal");
    expect(ring.host).toContainEqual(expect.objectContaining({ type: "shout", areas: ["church"] }));
    const again = handle(s, p.id, "ring bell", { now: NOW, realNow: NOW });
    expect(again.host).toHaveLength(0);
    expect(text(again)).toContain("still echoing");
    const loaded = setup("bell_tower");
    loaded.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.run("look bell")).toContain("makeshift clapper");
    const camp = setup("camp_square");
    camp.s.worldFlags.chapel_bell_repaired = true;
    expect(camp.run("ask tom about bell")).toContain("got the chapel bell working");
  });
});

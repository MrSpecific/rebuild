import { describe, expect, it } from "vitest";
import { placeToArea } from "../src/data/places";
import { completionWords } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { AreaDef } from "../src/engine/types";
import { getArea } from "../src/world/world";

const NOW = 1_000 * HOUR;
function setup(id: string | AreaDef) {
  const s = new AreaState(typeof id === "string" ? getArea(id)! : id, withConfig(), scripted([20]));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const a = newPlayer(s, "Ana", NOW);
  login(s, a.id, NOW);
  const run = (line: string, actor = a) => {
    const out = handle(s, actor.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some((h) => h.type === "gm"), line).toBe(false);
    return out.messages.filter((m) => Array.isArray(m.to) && m.to.includes(actor.id)).map((m) => plain(m.text)).join("\n");
  };
  return { s, a, run };
}

describe("interacting with what the world describes", () => {
  it.each([
    ["main_street", "search glovebox", "look at glovebox", "scrap", 3, "stripped out"],
    ["pharmacy", "search under the counter", "look in drawer", "bandage", 2, "open and empty"],
    ["feed_store", "scoop feed", "look inside sack", "grain", 2, "husks, grit"],
    ["warehouse", "lift sheets", "look at pallets", "tarp", 1, "sheet has been taken"],
    ["i_trailer", "unwrap cartons", "look in pallet", "canned_soup", 1, "carton emptied"],
  ] as const)("%s: %s yields finite, shared supplies", (id, command, look, template, qty, after) => {
    const { s, a, run } = setup(id);
    const before = s.countOf(a.id, template);
    expect(run(command)).toContain("collect all");
    expect(s.countOf(a.id, template)).toBe(before);
    run("collect all");
    expect(s.countOf(a.id, template)).toBe(before + qty);
    expect(run(look)).toContain(after);
    expect(run(command)).toContain("nothing more");
    const b = newPlayer(s, "Bo", NOW);
    login(s, b.id, NOW);
    const bBefore = s.countOf(b.id, template);
    expect(run(command, b)).toContain("nothing more");
    expect(s.countOf(b.id, template)).toBe(bBefore);

    // Loading saved area metadata must preserve the depletion for the next visitor.
    const loaded = setup(id);
    loaded.s.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    expect(loaded.run(look)).toContain(after);
    expect(loaded.run(command)).toContain("nothing more");
  });

  it("offers a useful lead when the pharmacy shelves really are empty", () => {
    const { run } = setup("pharmacy");
    expect(run("search shelves")).toContain("try 'search counter'");
    expect(run("read labels")).toContain("EMPTY");
    expect(run("open cabinet")).toContain("Two sealed bandages");
  });

  it("uses a real tool to open the car trunk and remembers it was emptied", () => {
    const { s, a, run } = setup("main_street");
    for (const item of s.contents(a.id)) s.remove(item.id);
    expect(run("open trunk")).toContain("You need a prying tool");
    s.give(a, "crowbar", NOW);
    expect(run("use crowbar on trunk")).toContain("coil of rope");
    run("collect all");
    expect(s.countOf(a.id, "rope")).toBe(1);
    expect(run("look in boot")).toContain("forced open and emptied");
    expect(run("search trunk")).toContain("nothing more");
  });

  it("lets players salvage the pallets described in imported supermarkets", () => {
    const def = placeToArea({ osmId: "node/1", name: "Market", category: "supermarket", lat: 45.5, lon: -122.6, tags: {} });
    const { s, a, run } = setup(def);
    s.give(a, "crowbar", NOW);
    expect(run("pry pallet")).toContain("two sound planks");
    run("collect all");
    expect(s.countOf(a.id, "plank")).toBe(2);
    expect(run("look at pallets")).toContain("boards have been salvaged");
    expect(run("salvage boards")).toContain("nothing more");
    expect(s.countOf(a.id, "plank")).toBe(2);
  });

  it("keeps ground items usable beside the feed sacks", () => {
    const { s, a, run } = setup("feed_store");
    expect(run("get grain")).toContain("You take");
    expect(s.countOf(a.id, "grain")).toBe(1);
    expect(run("search sacks")).toContain("two handfuls");
    run("collect all");
    expect(s.countOf(a.id, "grain")).toBe(3);
  });

  it("reads the camp sign for directions", () => {
    const { run } = setup("camp_square");
    expect(run("read sign")).toContain("Water north at the pump");
  });

  it("lets you name the bridge locker rather than its surrounding tower", () => {
    const { s, a, run } = setup("pdx_burnside_bridge");
    expect(run("open locker")).toContain("machine oil");
    run("collect all");
    expect(s.countOf(a.id, "oil_can")).toBe(1);
    expect(run("search tower")).toContain("nothing more");
    expect(s.countOf(a.id, "oil_can")).toBe(1);
  });

  it("recognises the Hawthorne operator's booth and its ladder", () => {
    const { s, a, run } = setup("pdx_hawthorne_bridge");
    expect(run("look at booth")).toContain("operator's booth");
    expect(run("climb ladder")).toContain("You climb the tower ladder");
    run("collect all");
    expect(s.countOf(a.id, "wire")).toBe(2);
  });

  it.each(["pump water", "pull handle", "use pump"])("%s works at the brewery well", (command) => {
    const { a, run } = setup("pdx_brewery_blocks");
    a.needs!.thirst = 70;
    expect(run(command)).toContain("cold well water");
    expect(a.needs!.thirst).toBe(25);
  });

  it("completes scenery names as well as items and people", () => {
    const { s, a } = setup("pharmacy");
    expect(completionWords(s, a)).toEqual(expect.arrayContaining(["counter", "drawer", "shelves", "pill bottles"]));
    expect(completionWords(s, a)).not.toContain("glovebox");
  });

  it("prefers named scenery over a fuzzy item match without hiding real items", () => {
    const { run } = setup("warehouse");
    expect(run("look at pallets")).toContain("Sagging pallets");
    expect(run("look in pallets")).toContain("Sagging pallets");
    expect(run("look at bullets")).toContain("Precious brass");
  });

  it("prefers a whole scenery keyword over an earlier prefix match", () => {
    const { s, run } = setup("main_street");
    s.area = { ...s.area, scenery: [
      { name: "the cart", keywords: ["cart"], desc: "A cart." },
      { name: "the car", keywords: ["car"], desc: "A wrecked car.", actions: [{ verbs: ["open"], label: "Open the car", text: "The car door creaks open." }] },
    ] };
    expect(run("look car")).toContain("A wrecked car");
    expect(run("open car")).toContain("car door creaks open");
  });

  it.each(["search behind the counter", "rummage through the drawer", "search inside the cabinet"])("understands '%s'", (command) => {
    const { run } = setup("pharmacy");
    expect(run(command)).toContain("Two sealed bandages");
  });
});


describe("scenery entrance choices", () => {
  it("keeps hidden exits hidden and checks movement again when a menu is selected", () => {
    const { s, a, run } = setup({
      id: "vault_door", name: "Vault Door", desc: "A stone panel.", region: "r", outdoor: false,
      exits: [{ dir: "in", to: "vault", hidden: { dc: 10 } }],
      scenery: [{ name: "the panel", keywords: ["panel"], desc: "A loose stone panel.", entrance: "in" }],
    });
    expect(run("look panel")).not.toContain("Go in");
    (a.attrs ??= {}).foundExits = ["vault_door:in"];
    expect(run("look panel")).toContain("1) Go in");
    a.conditions = { bound: true };
    const selected = handle(s, a.id, "1", { now: NOW, realNow: NOW });
    expect(selected.transfers).toHaveLength(0);
    expect(selected.messages.map((m) => plain(m.text)).join("\n")).toContain("tied up");
  });
});

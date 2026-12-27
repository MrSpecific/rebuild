import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import "../src/world/world";
// @ts-expect-error browser module
import { moveCommand, placesFor } from "../public/item-panels.js";

const NOW = 1020 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Test", desc: "A room.", outdoor: false, region: "r", exits: [], safe: true }, withConfig());
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const i of s.held(me.id)) s.remove(i.id);
  me.equipment = {};
  const outcome = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const run = (line: string) => outcome(line).messages.filter((m) => Array.isArray(m.to) && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  const qtyIn = (at: string, template: string) => s.contents(at).filter((i) => i.template === template).reduce((n, i) => n + (i.item?.qty ?? 1), 0);
  const items = () => panelView(s, me, NOW).items;
  const places = (...ids: string[]) => placesFor(items().filter((i) => ids.includes(i.id)), items()) as { id: string; room: boolean; takes: { id: string }[] }[];
  const pack = give("backpack"); run(`wear #${pack.id}`);
  const satchel = give("satchel"); // carried, not worn
  return { s, me, run, outcome, give, qtyIn, items, places, pack, satchel };
}

describe("moving things between bags", () => {
  it("goes straight from bag to bag, worn or not, and weighs the same after", () => {
    const { s, me, run, give, pack, satchel } = setup();
    const knife = give("knife"); run(`put #${knife.id} in #${pack.id}`);
    const weight = s.carried(me.id);
    expect(run("put knife in satchel")).toBe(`You put ${knife.name} in a leather satchel.`);
    expect(knife.loc.in).toBe(satchel.id);
    run("move knife to backpack"); expect(knife.loc.in).toBe(pack.id);
    run("unpack knife"); expect(knife.loc.in).toBe(me.id);
    expect(s.carried(me.id)).toBeCloseTo(weight);
  });

  it("moves several things in one go, and says so once", () => {
    const { run, outcome, give, pack, satchel } = setup();
    const rags = [give("rag"), give("rag"), give("rag")], rope = give("rope");
    const out = outcome(`put ${[...rags, rope].map((i) => `#${i.id}`).join(",")} in #${pack.id}`);
    expect([...rags, rope].every((i) => i.loc.in === pack.id)).toBe(true);
    expect(out.messages.filter((m) => Array.isArray(m.to))).toHaveLength(1);
    run("put 2 rags in satchel");
    expect(rags.filter((i) => i.loc.in === satchel.id)).toHaveLength(2);
    run("put all rags in satchel");
    expect(rags.every((i) => i.loc.in === satchel.id)).toBe(true);
    run("get 1 rag from satchel"); expect(rags.filter((i) => i.loc.in === satchel.id)).toHaveLength(2);
  });

  it("splits a stack, joins it to one already there, and never makes or loses any", () => {
    const { s, me, run, give, qtyIn, pack, satchel } = setup();
    const rounds = give("ammo_9mm", 30);
    run(`put #${rounds.id}:10 in #${pack.id}`);
    expect([qtyIn(me.id, "ammo_9mm"), qtyIn(pack.id, "ammo_9mm")]).toEqual([20, 10]);
    run(`put #${rounds.id}:5 in #${pack.id}`);
    expect(s.contents(pack.id).filter((i) => i.template === "ammo_9mm")).toHaveLength(1);
    expect([qtyIn(me.id, "ammo_9mm"), qtyIn(pack.id, "ammo_9mm")]).toEqual([15, 15]);
    run(`put #${rounds.id} in #${satchel.id}`); run("empty satchel into backpack");
    expect([qtyIn(me.id, "ammo_9mm"), qtyIn(satchel.id, "ammo_9mm"), qtyIn(pack.id, "ammo_9mm")]).toEqual([0, 0, 30]);
    run(`put #${rounds.id}:0 in #${pack.id}`); run(`put #nothing:5 in #${pack.id}`);
    expect(qtyIn(pack.id, "ammo_9mm")).toBe(30);
  });

  it("puts in as many as there's room for and names what's left out", () => {
    const { run, give, qtyIn, me, pack } = setup();
    const planks = Array.from({ length: 30 }, () => give("plank"));
    const said = run(`put ${planks.map((i) => `#${i.id}`).join(",")} in #${pack.id}`);
    expect(said).toContain("too full for");
    expect(qtyIn(pack.id, "plank")).toBeGreaterThan(0);
    expect(qtyIn(pack.id, "plank") + qtyIn(me.id, "plank")).toBe(30);
  });

  it("empties a bag, and leaves shut bags, worn things and bags inside bags alone", () => {
    const { me, run, give, pack, satchel } = setup();
    const knife = give("knife"); run(`put #${knife.id} in #${satchel.id}`);
    satchel.container!.closed = true;
    expect(run("empty satchel")).toContain("closed"); expect(run(`unpack #${knife.id}`)).not.toContain("You take"); expect(knife.loc.in).toBe(satchel.id);
    satchel.container!.closed = false;
    expect(run("empty satchel")).toContain("You take"); expect(knife.loc.in).toBe(me.id);
    expect(run("empty satchel")).toContain("is empty");
    run(`put #${satchel.id} in #${pack.id}`); expect(satchel.loc.in).toBe(me.id);
    run(`put #${pack.id} in #${satchel.id}`); expect(pack.loc.in).toBe(me.id);
  });

  it("only reaches your own things", () => {
    const { s, me, run, pack } = setup();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const theirs = s.contents(other.id).find((i) => i.template === "knife")!, lying = s.spawn("rope", { area: s.area.id }, NOW);
    run(`put #${theirs.id},#${lying.id} in #${pack.id}`); run(`unpack #${theirs.id},#${lying.id}`);
    expect(theirs.loc.in).toBe(other.id); expect(lying.loc.area).toBe(s.area.id); expect(s.contents(me.id)).not.toContain(theirs);
  });

  it("shows how full a bag is when you look in it", () => {
    const { run, give, pack } = setup();
    give("rag"); give("rag"); run("put all rags in backpack");
    expect(run("look in backpack")).toMatch(/backpack \(\d+\.\d\/20, on your back\) contains: .*\(x2\)/);
    expect(run("inventory backpack")).toBe(run("look in backpack"));
    expect(pack.container!.capacity).toBe(20);
    give("rope"); run("put rope in satchel");
    expect(run("inventory")).toMatch(/leather satchel \(not worn; [\d.]+\/10 inside\):\n\s+.*rope/);
  });

  it("offers the panel only bags that would take a thing, and sends the whole choice", () => {
    const { s, run, give, places, pack, satchel } = setup();
    const holster = give("holster"), knife = give("knife"), gun = give("pistol"), food = give("canned_food");
    expect(places(knife.id).map((p) => p.id).sort()).toEqual([pack.id, satchel.id].sort());
    const both = places(gun.id, food.id);
    expect(both.find((p) => p.id === holster.id)!.takes.map((i) => i.id)).toEqual([gun.id]);
    run(moveCommand(both.find((p) => p.id === satchel.id)));
    expect([gun.loc.in, food.loc.in]).toEqual([satchel.id, satchel.id]);
    expect(places(gun.id)[0]!.id).toBe("loose");
    run(moveCommand(places(gun.id, food.id)[0])); expect(gun.loc.in).not.toBe(satchel.id);
    satchel.container!.capacity = 0.01;
    expect(places(knife.id).find((p) => p.id === satchel.id)!.room).toBe(false);
    expect(s.get(pack.id)).toBeDefined();
  });
});

import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_008 * HOUR + 12 * HOUR;
function area(id: string, rng: Rng = scripted([20])) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), rng);
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  for (const i of s.contents(p.id)) if (i.template !== "dollars" && i.template !== "scrap") s.remove(i.id);
  return p;
}
const go = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
const run = (s: AreaState, p: Entity, line: string) => go(s, p, line).messages.filter((m) => m.to === "room" ? !m.except?.includes(p.id) : m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");

describe("the rail yard points puzzle", () => {
  it("read the logbooks, grease the levers, pull No. 3, and the east gate opens", () => {
    const box = area("signal_box");
    const a = player(box);
    expect(run(box, a, "read logbooks")).toContain("OIL THEM");
    expect(run(box, a, "look over the rail yard")).toContain("rolling gate");
    expect(run(box, a, "pull lever")).toContain("won't budge");
    expect(run(box, a, "oil levers")).toMatch(/oil or grease/);
    expect(run(box, a, "scoop grease")).toContain("lump of stiff black grease");
    run(box, a, "collect all");
    expect(run(box, a, "use grease on levers")).toContain("rust bleeds orange");
    expect(run(box, a, "look")).toContain("glisten with fresh grease");
    const o = go(box, a, "pull lever");
    expect(o.messages.map((m) => plain(m.text)).join("\n")).toContain("No. 3 comes over");
    const flag = o.host.find((h) => h.type === "flag");
    expect(flag).toMatchObject({ key: "railyard_points", value: true });
    expect((flag as { areas: string[] }).areas).toContain("rail_yard");
    expect(run(box, a, "pull lever")).not.toContain("comes over");

    const yard = area("rail_yard");
    const b = player(yard, "Bo");
    expect(run(yard, b, "east")).toContain("chained to the point rods");
    yard.worldFlags.railyard_points = true;
    expect(run(yard, b, "look gate")).toContain("stands open");
    expect(go(yard, b, "east").transfers[0]?.to).toBe("siding");
  });

  it("the relief train: cut the wire with a blade, then take supplies once", () => {
    const s = area("siding");
    const a = player(s);
    expect(run(s, a, "search cars")).toContain("wired shut");
    s.give(a, "knife", T0);
    expect(run(s, a, "cut wire")).toContain("doors swing open");
    expect(run(s, a, "search cars")).toContain("sort through the cartons");
    run(s, a, "collect all");
    expect(s.countOf(a.id, "canned_peaches")).toBe(1);
    expect(s.countOf(a.id, "crackers")).toBe(1);
    expect(run(s, a, "search cars")).toContain("already");
    expect(run(s, a, "read clipboard")).toContain("Waiting");
  });

  it("the truck trailer: pry the hasp, or pick the lock", () => {
    const s = area("i_truck_wreck");
    const a = player(s);
    expect(run(s, a, "in")).toContain("padlocked");
    s.give(a, "lockpick", T0);
    expect(run(s, a, "pick lock")).toContain("clicks open");
    expect(go(s, a, "in").transfers[0]?.to).toBe("i_trailer");
  });

  it("a rusty pipe works as a poor crowbar, with effort", () => {
    const s = area("rail_yard", scripted([20]));
    const a = player(s);
    s.give(a, "pipe", T0);
    expect(run(s, a, "use pipe on boxcar")).toContain("grinds open");
  });
});

describe("the sealed boxcar's relief crates", () => {
  it("recognises the described crates and explains how to open them", () => {
    const s = area("boxcar");
    const a = player(s);
    expect(run(s, a, "look")).toContain("still nailed shut");
    expect(run(s, a, "look at crate")).toContain("prying tool");
    expect(run(s, a, "look in crates")).toContain("nailed shut");
    expect(run(s, a, "read stencils")).toContain("RIVERSIDE SHELTER");
    for (const command of ["Open crate", "Open crates"]) {
      expect(run(s, a, command)).toContain("You need a prying tool");
    }
    expect(run(s, a, "search crates")).toContain("nailed shut");
    expect(s.countOf(a.id, "canned_food")).toBe(0);
  });

  it.each(["Open crate", "Open crates", "pry crate with crowbar", "use crowbar on crates"])("opens the shared cache with '%s'", (command) => {
    const s = area("boxcar");
    const a = player(s);
    const b = player(s, "Bo");
    s.give(a, "crowbar", T0);
    const opened = go(s, a, command);
    expect(opened.messages.some((m) => m.to === "room" && m.text.includes("pries the relief crates open"))).toBe(true);
    expect(run(s, b, "look")).toContain("crates stand open");
    expect(run(s, b, "look")).not.toContain("still nailed shut");
    expect(run(s, b, "look inside crate")).toContain("intact tins");
    expect(run(s, b, "search crates")).toContain("vegetable soup and sardines");
    run(s, b, "collect all");
    expect(s.countOf(b.id, "canned_soup")).toBe(1);
    expect(s.countOf(b.id, "canned_sardines")).toBe(1);
    expect(run(s, a, "loot crate")).toContain("nothing more");
    expect(s.countOf(a.id, "canned_soup")).toBe(0);
    expect(s.countOf(a.id, "canned_sardines")).toBe(0);
    expect(run(s, a, "look in crates")).toContain("open and empty");
    expect(run(s, a, "look")).toContain("pried open and emptied");
    expect(run(s, a, "open crates")).toContain("already been pried off");

    // The host saves scene state in area metadata: a reload must not refill the cache.
    const reloaded = area("boxcar");
    reloaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const c = player(reloaded, "Cy");
    expect(run(reloaded, c, "look in crate")).toContain("open and empty");
    expect(run(reloaded, c, "take supplies")).toContain("nothing more");
    expect(reloaded.countOf(c.id, "canned_soup")).toBe(0);
    expect(reloaded.countOf(c.id, "canned_sardines")).toBe(0);
  });

  it("leaves the crates sealed after a failed attempt with an improvised tool", () => {
    const s = area("boxcar", scripted([1]));
    const a = player(s);
    s.give(a, "knife", T0);
    expect(run(s, a, "open crates with knife")).toContain("won't give");
    expect(run(s, a, "look in crates")).toContain("nailed shut");
    expect(run(s, a, "search crates")).toContain("nailed shut");
    expect(s.countOf(a.id, "canned_food")).toBe(0);
  });
});

describe("chained scenery interactions", () => {
  it("keeps the entrance locked after a failed opening attempt", () => {
    const s = area("i_truck_wreck", scripted([1])); const a = player(s);
    s.give(a, "crowbar", T0);
    expect(run(s, a, "open trailer")).toContain("hasp bends but holds");
    const searched = run(s, a, "search trailer");
    expect(searched).toContain("padlocked");
    expect(searched).not.toContain("Go in");
    expect(go(s, a, "in").transfers).toHaveLength(0);
    expect(s.scene.trailer).toBeUndefined();
  });

  it.each([
    ["open trailer", "crowbar", "screws tear"],
    ["pick lock", "lockpick", "clicks open"],
  ])("%s leads through searching, entry and finite shared loot", (command, tool, success) => {
    const s = area("i_truck_wreck"); const a = player(s);
    expect(run(s, a, "search trailer")).toContain("padlocked");
    expect(s.scene.trailer).toBeUndefined();
    const item = s.give(a, tool!, T0);
    const opened = run(s, a, command!);
    expect(opened).toContain(success);
    expect(opened).toContain("1) Go in (Inside the Trailer)");
    expect(a.player!.repeatAction?.line).toBe(command);
    const wear = item.attrs?.worn;
    const xp = a.player!.xp;
    for (const query of ["search trailer", "rummage through trailer", "look in trailer", "open trailer", "pry trailer", "unlock trailer"]) {
      const out = go(s, a, query);
      const msg = out.messages.map((m) => plain(m.text)).join("\n");
      expect(msg, query).toContain("already open");
      expect(msg, query).toContain("Go in (Inside the Trailer)");
      expect(msg, query).not.toContain("You can't");
      expect(out.transfers).toHaveLength(0); // Looking through the doorway doesn't silently move or loot.
      expect(out.events).toHaveLength(0);
    }
    expect(item.attrs?.worn).toBe(wear);
    expect(a.player!.xp).toBe(xp);
    expect(s.countOf(a.id, "canned_soup")).toBe(0);
    expect(run(s, a, "look")).not.toContain("still padlocked shut");
    expect(run(s, a, "again")).toContain("already open");
    const transfer = go(s, a, "1").transfers[0];
    expect(transfer?.to).toBe("i_trailer");
    const inside = area(transfer!.to);
    const arrived = inside.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    expect(run(inside, arrived, "search trailer")).toContain("vegetable soup");
    run(inside, arrived, "collect all");
    expect(inside.countOf(arrived.id, "canned_soup")).toBe(1);
    expect(inside.countOf(arrived.id, "canned_peaches")).toBe(1);
    expect(run(inside, arrived, "search pallets")).toContain("nothing more");
    const b = player(inside, "Bo");
    expect(run(inside, b, "search trailer")).toContain("nothing more");
    expect(inside.countOf(b.id, "canned_soup")).toBe(0);
    const reloaded = area("i_trailer"); reloaded.loadMeta(JSON.parse(JSON.stringify(inside.meta())));
    const c = player(reloaded, "Cal");
    expect(run(reloaded, c, "search trailer")).toContain("nothing more");
  });

  it("keeps the open entrance usable for another player and after a reload", () => {
    const s = area("i_truck_wreck"); const a = player(s);
    s.give(a, "crowbar", T0); run(s, a, "open trailer");
    const loaded = area("i_truck_wreck"); loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const b = player(loaded, "Bo");
    expect(run(loaded, b, "open trailer")).toContain("already open");
    expect(run(loaded, b, "search trailer")).toContain("1) Go in");
    expect(go(loaded, b, "1").transfers[0]?.to).toBe("i_trailer");
  });

  it("offers the boxcar entrance, then unlocking the crates offers their search action", () => {
    const s = area("rail_yard"); const a = player(s);
    s.give(a, "crowbar", T0);
    expect(run(s, a, "search boxcar")).toContain("rusted shut");
    expect(run(s, a, "open boxcar")).toContain("1) Go in (Sealed Boxcar)");
    expect(run(s, a, "search boxcar")).toContain("search crates");
    expect(run(s, a, "open boxcar")).toContain("already open");
    const transfer = go(s, a, "1").transfers[0];
    expect(transfer?.to).toBe("boxcar");
    const inside = area("boxcar"); const arrived = inside.receive(s.extract(a.id))!;
    expect(run(inside, arrived, "open crates")).toContain("1) Take usable food");
    expect(run(inside, arrived, "1")).toContain("vegetable soup and sardines");
    expect(run(inside, arrived, "search crates")).toContain("nothing more");
  });

  it("distinguishes unmet prerequisites from steps already completed in a longer puzzle", () => {
    const s = area("signal_box"); const a = player(s);
    expect(run(s, a, "pull lever")).toContain("won't budge");
    run(s, a, "scoop grease");
    run(s, a, "collect all");
    expect(run(s, a, "oil levers")).toContain("1) Pull lever No. 3");
    expect(run(s, a, "1")).toContain("No. 3 comes over");
    const repeated = go(s, a, "pull lever");
    const msg = repeated.messages.map((m) => plain(m.text)).join("\n");
    expect(msg).toContain("already done");
    expect(msg).toContain("has been thrown");
    expect(msg).not.toContain("won't budge");
    expect(repeated.events).toHaveLength(0);
    expect(repeated.host).toHaveLength(0);
  });
});

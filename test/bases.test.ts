import { describe, expect, it } from "vitest";
import { BASES, baseHere, basesOf } from "../src/engine/bases";
import { bookmarksOf } from "../src/engine/bookmarks";
import { shelterHere } from "../src/engine/building";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
function area(id: string, rng: Rng = mulberry32(4)) {
  const s = new AreaState(getArea(id)!, withConfig(), rng);
  s.zones = ZONES;
  initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  return s;
}
function player(s: AreaState, name: string): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  for (const e of s.contents(p.id)) s.remove(e.id);
  return p;
}
const run = (s: AreaState, p: Entity, line: string, now = T0) => {
  const o = handle(s, p.id, line, { now, realNow: now });
  return { text: o.messages.filter((m) => m.to !== "room" && m.to.includes(p.id)).map((m) => plain(m.text)).join("\n"), o };
};
const give = (s: AreaState, p: Entity, ...t: string[]) => { for (const x of t) s.give(p, x, T0); };
/** What the host does with flag requests: copy them to the other area. */
const sync = (o: Outcome, to: AreaState) => { for (const h of o.host) if (h.type === "flag") to.worldFlags[h.key] = h.value; };

describe("bases", () => {
  it("claims an indoor room as a base: shelter, a home bookmark, one each", () => {
    const s = area("pharmacy");
    const ana = player(s, "Ana");
    const r = run(s, ana, "base claim The Drugstore");
    expect(r.text).toMatch(/You claim Looted Pharmacy as your base: The Drugstore/);
    expect(r.text).toMatch(/Bookmarked as "home"/);
    expect(baseHere(s)?.owner).toBe("Ana");
    expect(basesOf(s, ana).map((b) => b.name)).toEqual(["The Drugstore"]);
    expect(bookmarksOf(ana).find((b) => b.name === "home")?.area).toBe("pharmacy");
    expect(shelterHere(s)).toBe(true);
    expect(run(s, ana, "base").text).toMatch(/The Drugstore: Ana's base \(yours\)/);
    // Somebody else can't take it, and Ana can't claim a second one of her own.
    const bo = player(s, "Bo");
    expect(run(s, bo, "claim base").text).toMatch(/This is Ana's base/);
    const feed = area("feed_store");
    feed.worldFlags = { ...s.worldFlags };
    const ana2 = player(feed, "Ana");
    expect(run(feed, ana2, "base claim").text).toMatch(/You already have a base: The Drugstore/);
  });

  it("can't claim shared ground, open street, or somebody's home", () => {
    const street = area("main_street");
    expect(run(street, player(street, "Ana"), "base claim").text).toMatch(/Out in the open/);
    const s = area("pharmacy");
    const keeper = s.spawn("mara", { area: s.area.id }, T0);
    expect(run(s, player(s, "Bo"), "base claim").text).toMatch(new RegExp(`${keeper.name.split(" ")[0]}.* already lives here`, "i"));
  });

  it("a door keeps outsiders out, from either side, until it's broken or the base is opened", () => {
    const s = area("pharmacy");
    const street = area("main_street");
    const ana = player(s, "Ana");
    expect(run(s, ana, "build door south").text).toMatch(/Doors go on a base/);
    sync(run(s, ana, "base claim").o, street);
    give(s, ana, "plank", "plank", "nails", "crowbar");
    const built = run(s, ana, "build door south");
    expect(built.text).toMatch(/heavy plank door/);
    sync(built.o, street);
    // From the street, Bo meets a locked door; Ana walks straight in.
    const bo = player(street, "Bo");
    const ana2 = player(street, "Ana");
    expect(run(street, bo, "look").text).toMatch(/locked door/);
    expect(run(street, bo, "north").o.transfers.length).toBe(0);
    expect(run(street, ana2, "north").o.transfers.length).toBeGreaterThan(0);
    // Let Bo in, then shut him out again; then prop the doors open for everyone.
    sync(run(s, ana, "base allow Bo").o, street);
    expect(run(street, bo, "north").o.transfers.length).toBeGreaterThan(0);
    sync(run(s, ana, "base deny Bo").o, street);
    const cy = player(street, "Cy");
    expect(run(street, cy, "north").o.transfers.length).toBe(0);
    sync(run(s, ana, "base open").o, street);
    expect(run(street, cy, "north").o.transfers.length).toBeGreaterThan(0);
    sync(run(s, ana, "base lock").o, street);
    // Breaking it down takes a while, longer than a barricade.
    let tries = 0, broke = false;
    for (; tries < 80 && !broke; tries++) broke = /gives way/.test(run(street, cy, "north", T0 + tries * MINUTE).text);
    expect(broke).toBe(true);
    expect(tries).toBeGreaterThan(3);
  });

  it("party bases let the whole party through", () => {
    const s = area("pharmacy");
    const ana = player(s, "Ana");
    ana.player!.group = "g1";
    expect(run(s, ana, "base claim for party Pill Hill").text).toMatch(/your party's base: Pill Hill/);
    const bo = player(s, "Bo");
    bo.player!.group = "g1";
    expect(run(s, bo, "base").text).toMatch(/your party's/);
    expect(run(s, bo, "base allow Cy").text).toMatch(/Cy can come and go/);
  });

  it("grows by a room at a time, with materials and a hammer", () => {
    const s = area("pharmacy");
    const ana = player(s, "Ana");
    run(s, ana, "base claim");
    expect(run(s, ana, "base build up Lookout").text).toMatch(/need a hammer/);
    give(s, ana, "crowbar");
    expect(run(s, ana, "base build up Lookout").text).toMatch(/A new room takes 4 planks and 2 handfuls of nails/);
    for (const x of BASES.roomCost) give(s, ana, x);
    const r = run(s, ana, "base build up Lookout : a plank platform on the roof, with a view up the street");
    expect(r.text).toMatch(/new room up/);
    const op = r.o.host.find((h) => h.type === "build");
    expect(op).toMatchObject({ type: "build", by: "Ana", op: { op: "room", from: "pharmacy", dir: "up", name: "Lookout" } });
    const id = (op as unknown as { op: { id: string } }).op.id;
    expect(baseHere(s)?.rooms).toEqual(["pharmacy", id]);
    expect(s.worldFlags[`base:room:${id}`]).toBe("pharmacy");
    expect(run(s, ana, "base build south Shed").text).toMatch(/already a way south/);
  });

  it("abandoning it frees the room", () => {
    const s = area("pharmacy");
    const ana = player(s, "Ana");
    run(s, ana, "base claim");
    run(s, ana, "base abandon");
    expect(baseHere(s)).toBeUndefined();
    expect(basesOf(s, ana)).toEqual([]);
    expect(run(s, player(s, "Bo"), "base claim").text).toMatch(/You claim/);
  });
});

describe("stashes", () => {
  it("a crate can be locked to you alone, or to your party, and taken back off", () => {
    const s = area("pharmacy");
    s.area = { ...s.area, tags: [...(s.area.tags ?? []), "lit"] };
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    const crate = s.spawn("crate", { area: s.area.id }, T0);
    expect(run(s, ana, "claim crate").text).toMatch(/Only you can open it now/);
    expect(crate.container?.owner).toBe("ana");
    give(s, ana, "bandage");
    expect(run(s, ana, "put bandage in crate").text).toMatch(/bandage/i);
    expect(run(s, bo, "get bandage from crate").text).toMatch(/locked: it's Ana's/);
    expect(run(s, bo, "look crate").text).toMatch(/Locked: it's Ana's/);
    give(s, bo, "rag");
    expect(run(s, bo, "put rag in crate").text).toMatch(/locked: it's Ana's/);
    expect(run(s, bo, "close crate").text).toMatch(/locked: it's Ana's/);
    ana.player!.group = bo.player!.group = "g1";
    expect(run(s, ana, "claim crate for party").text).toMatch(/Only your party can open it/);
    expect(run(s, bo, "get bandage from crate").text).not.toMatch(/locked/);
    expect(run(s, ana, "unclaim crate").text).toMatch(/Anyone can open it now/);
  });

  it("forcing a locked stash takes a prying tool and a few goes", () => {
    const s = area("pharmacy");
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    const crate = s.spawn("crate", { area: s.area.id }, T0);
    run(s, ana, "claim crate");
    ana.player!.pvp = bo.player!.pvp = true;
    expect(run(s, bo, "force crate").text).toMatch(/something to pry with/);
    give(s, bo, "crowbar");
    let open = false, tries = 0;
    for (; tries < 20 && !open; tries++) open = /gives with a screech/.test(run(s, bo, "force crate").text);
    expect(open).toBe(true);
    expect(tries).toBeGreaterThan(1);
    expect(crate.container?.owner).toBeUndefined();
  });

  it("breaking into someone's stash, by force or fire, needs PvP on for both, even when they're away", () => {
    const s = area("pharmacy");
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    const crate = s.spawn("crate", { area: s.area.id }, T0);
    ana.player!.group = "g1";
    run(s, ana, "claim crate for party");
    give(s, bo, "crowbar", "lighter");
    const tries = () => [run(s, bo, "force crate").text, run(s, bo, "burn crate").text];
    for (const said of tries()) expect(said).toMatch(/You haven't opted into PvP/);
    run(s, bo, "pvp on");
    for (const said of tries()) expect(said).toMatch(/Ana hasn't opted into PvP/);
    // Ana opts in and goes elsewhere: the world still knows.
    run(s, ana, "pvp on");
    s.remove(ana.id);
    s.area = { ...s.area, safe: true };
    for (const said of tries()) expect(said).toMatch(/safe place/);
    s.area = { ...s.area, safe: false };
    expect(run(s, bo, "force crate").text).toMatch(/The lock|gives with/);
    expect(run(s, bo, "pvp off").text).toMatch(/can't turn PvP off/);
    s.worldFlags["pvp:ana"] = false;
    expect(run(s, bo, "force crate").text).toMatch(/hasn't opted/);
    expect(s.get(crate.id)).toBeDefined();
  });

  it("a cache is hidden from everyone else until they find it by searching", () => {
    const s = area("pharmacy", scripted([20]));
    s.area = { ...s.area, tags: [...(s.area.tags ?? []), "lit"] };
    const ana = player(s, "Ana");
    const bo = player(s, "Bo");
    give(s, ana, "plank", "shovel");
    expect(run(s, ana, "build cache").text).toMatch(/hidden cache/);
    expect(run(s, ana, "look").text).toMatch(/hidden cache \(Ana's\) is tucked away here/);
    give(s, ana, "bandage");
    run(s, ana, "put bandage in cache");
    expect(run(s, bo, "look").text).not.toMatch(/cache/);
    expect(run(s, bo, "look in cache").text).not.toMatch(/hidden cache/i);
    const found = run(s, bo, "search around", T0 + 10 * MINUTE);
    expect(found.text).toMatch(/somebody's hidden stash/);
    expect(run(s, bo, "look").text).toMatch(/hidden cache/);
    expect(run(s, bo, "get bandage from cache").text).toMatch(/locked/);
  });
});

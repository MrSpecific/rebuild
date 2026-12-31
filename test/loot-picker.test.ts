import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { lootView } from "../src/engine/loot";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { plain } from "../src/engine/markup";
import { makeCorpse } from "../src/engine/combat";
import { dropSpent } from "../src/engine/tactics";
// @ts-expect-error browser module
import { LootSelection } from "../public/loot-picker.js";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "yard", name: "Yard", desc: "Quiet.", region: "r", outdoor: false,
    tags: ["lit"], exits: [], finds: { easy: ["rag"], medium: ["trail_mix"], hard: ["knife"] } }, withConfig({ minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  me.equipment = {};
  const run = (line: string, actor = me) => handle(s, actor.id, line, { now: NOW, realNow: NOW });
  const view = () => lootView(s, me);
  const ground = (template: string) => s.spawn(template, { area: s.area.id }, NOW);
  return { s, me, run, view, ground };
}

describe("choosing discovered items", () => {
  it("offers a recovered killing arrow with the corpse and again after butchering", () => {
    const { s, me, run, view } = setup();
    s.give(me, "knife", NOW);
    const bow = s.give(me, "pdx_compound_bow", NOW);
    bow.weapon!.recover = 1;
    me.equipment!.weapon = bow.id;
    s.give(me, "pdx_arrow", NOW);
    const deer = s.spawn("deer", { area: s.area.id }, NOW);
    deer.stats!.hp = 1; deer.conditions = { bound: true };
    run(`shoot #${deer.id}`);
    const body = s.get(`c${deer.id}`)!;
    expect(body).toBeDefined();
    const arrow = s.here().find(e => e.template === "pdx_arrow")!;
    expect(view()!.items.map(i => i.id)).toContain(arrow.id);
    run("collect none");
    run(`butcher #${body.id}`);
    expect(s.get(body.id)).toBeUndefined();
    expect(view()!.items.map(i => i.id)).toContain(arrow.id);
    expect(arrow.loc.area).toBe(s.area.id);
    run("collect all");
    expect(s.countOf(me.id, "pdx_arrow")).toBe(1);
    expect(s.countOf(me.id, "raw_meat")).toBeGreaterThan(0);
    expect(view()).toBeUndefined();
  });

  it("offers the actual thrown knife, preserving its condition and clearing its old target after pickup", () => {
    const { s, me, run, view } = setup();
    const knife = s.give(me, "pdx_throwing_knife", NOW);
    const foe = s.spawn("raider", { area: s.area.id }, NOW);
    foe.stats!.hp = 1; foe.conditions = { bound: true };
    run(`throw #${knife.id} at #${foe.id}`);
    expect(s.get(`c${foe.id}`)).toBeDefined();
    expect(view()!.items.map(i => i.id)).toContain(knife.id);
    const quality = structuredClone(knife.quality), durability = knife.durability;
    run("collect none");
    run(`loot #c${foe.id}`);
    run(`collect @${view()!.id} ${knife.id}`);
    expect(knife.loc.in).toBe(me.id);
    expect(knife.quality).toEqual(quality);
    expect(knife.durability).toBe(durability);
    expect(knife.attrs?.projectileTarget).toBeUndefined();
    run("collect none");
    run(`drop #${knife.id}`);
    run(`loot #c${foe.id}`);
    expect(view()?.items.map(i => i.id) ?? []).not.toContain(knife.id);
  });

  it("keeps arrows for different targets separate and finds projectile-only corpses after a reload", () => {
    const { s, me, ground } = setup();
    const first = s.spawn("deer", { area: s.area.id }, NOW);
    const second = s.spawn("deer", { area: s.area.id }, NOW);
    ground("pdx_arrow");
    dropSpent(s, "pdx_arrow", NOW, me, first);
    dropSpent(s, "pdx_arrow", NOW, me, first);
    dropSpent(s, "pdx_arrow", NOW, me, second);
    const arrows = s.here().filter(e => e.template === "pdx_arrow");
    expect(arrows).toHaveLength(3);
    const offered = arrows.find(e => e.attrs?.projectileTarget === first.id)!;
    expect(offered.item!.qty).toBe(2);
    makeCorpse(s, first, NOW);
    const loaded = new AreaState(s.area, s.config, scripted([20]));
    for (const e of JSON.parse(JSON.stringify([...s.entities.values()]))) loaded.add(e);
    loaded.now = NOW;
    const player = loaded.get(me.id)!;
    handle(loaded, me.id, "loot", { now: NOW, realNow: NOW });
    expect(lootView(loaded, player)!.items.map(i => i.id)).toEqual([offered.id]);
    const other = newPlayer(loaded, "Bo", NOW); login(loaded, other.id, NOW);
    handle(loaded, other.id, `take #${offered.id}`, { now: NOW, realNow: NOW });
    expect(lootView(loaded, player)).toBeUndefined();
    expect(loaded.countOf(player.id, "pdx_arrow")).toBe(0);
  });

  it("includes projectiles inside a carcass when butchering spills its contents", () => {
    const { s, me, run, view } = setup();
    s.give(me, "knife", NOW);
    const deer = s.spawn("deer", { area: s.area.id }, NOW);
    const embedded = s.spawn("pdx_throwing_knife", { in: deer.id }, NOW);
    const body = makeCorpse(s, deer, NOW);
    run(`loot #${body.id}`);
    expect(view()!.items.find(i => i.id === embedded.id)!.source).toContain("carcass");
    run(`butcher #${body.id}`);
    expect(s.get(body.id)).toBeUndefined();
    expect(view()!.items.map(i => i.id)).toEqual([embedded.id]);
    expect(view()!.items[0]!.source).toBe("On the ground");
    run("collect all");
    expect(embedded.loc.in).toBe(me.id);
  });

  it("holds search finds on the ground until selected, and Take none leaves them available", () => {
    const { s, me, run, view } = setup();
    const result = run("search around");
    expect(result.events.filter(e => e.type === "take")).toEqual([]);
    expect(s.held(me.id)).toEqual([]); expect(view()!.items).toHaveLength(1);
    const item = s.get(view()!.items[0]!.id)!;
    const grade = structuredClone(item.quality), pool = s.pools["tier:hard"];
    run("collect none"); expect(view()).toBeUndefined(); expect(item.loc.area).toBe(s.area.id);
    run("get"); run("collect all");
    expect(item.loc.in).toBe(me.id); expect(item.quality).toEqual(grade); expect(s.pools["tier:hard"]).toBe(pool);
  });

  it("collects exact selected copies without renumbering remaining choices, including more than nine items", () => {
    const { s, me, run, view, ground } = setup();
    const items = Array.from({ length: 12 }, () => ground("water_bottle"));
    run("take"); const offer = view()!;
    const result = run(`collect @${offer.id} ${items[1]!.id} ${items[10]!.id} ${items[1]!.id}`);
    expect(result.events.filter(e => e.type === "take").map(e => e.target)).toEqual([items[1]!.id, items[10]!.id]);
    expect(s.held(me.id)).toHaveLength(2);
    expect(view()!.items.map(i => i.number)).toEqual([1, 3, 4, 5, 6, 7, 8, 9, 10, 12]);
    run("collect 12"); expect(items[11]!.loc.in).toBe(me.id);
    run("take none"); expect(view()).toBeUndefined(); expect(items[0]!.loc.area).toBe(s.area.id);
  });

  it("rejects stale batches, forged choices, and items picked up by another player", () => {
    const { s, me, run, view, ground } = setup();
    const first = ground("knife"); run("take"); const old = view()!;
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    run("take knife", other); expect(view()).toBeUndefined();
    const second = ground("knife"); run("take"); const current = view()!;
    expect(run(`collect @${old.id} all`).events).toEqual([]);
    expect(run(`collect @${current.id} ${first.id}`).events).toEqual([]);
    expect(s.held(me.id)).toEqual([]); expect(second.loc.area).toBe(s.area.id);
    run(`collect @${current.id} ${second.id}`); expect(second.loc.in).toBe(me.id);
    expect(run(`collect @${current.id} all`).events).toEqual([]);
  });

  it("rechecks container access and group-lift requirements on every selection and leaves failed pickups intact", () => {
    const { s, me, run, view, ground } = setup(); const box = ground("backpack");
    box.container = { capacity: 20000 };
    const heavy = s.spawn("pipe", { in: box.id }, NOW); heavy.item!.weight = 10000; heavy.item!.liftPeople = 2;
    const light = s.spawn("trail_mix", { in: box.id }, NOW);
    run("loot backpack"); const offer = view()!;
    box.container.closed = true;
    expect(view()).toBeUndefined(); run(`collect @${offer.id} all`);
    expect(light.loc.in).toBe(box.id);
    box.container.closed = false; box.container.group = "other";
    run("loot backpack"); expect(view()).toBeUndefined();
    delete box.container.group; run("search backpack");
    const result = run("collect all");
    expect(result.messages.map(m => plain(m.text)).join("\n")).toContain("need 2 people");
    expect(light.loc.in).toBe(me.id); expect(heavy.loc.in).toBe(box.id);
    expect(view()!.items.map(i => i.id)).toEqual([heavy.id]);
  });

  it("offers scenery rewards once, preserving unclaimed goods after reloading", () => {
    const { s, me, run, view } = setup();
    s.area.scenery = [{ name: "a crate", keywords: ["crate"], desc: "A crate.", actions: [
      { verbs: ["search"], label: "Search crate", text: "You find supplies.", once: "area", give: [{ template: "scrap", qty: 3 }, { template: "trail_mix", qty: 2 }] },
    ] }];
    run("search crate"); expect(s.held(me.id)).toEqual([]); expect(view()!.items).toHaveLength(3);
    const offer = structuredClone(me.player!.lootOffer);
    me.player!.lootOffer = JSON.parse(JSON.stringify(offer));
    run("search crate"); expect(view()!.id).toBe(offer!.id);
    run("collect all"); expect(s.countOf(me.id, "scrap")).toBe(3); expect(s.countOf(me.id, "trail_mix")).toBe(2);
    expect(view()).toBeUndefined();
  });

  it("does not expose or accept a previous area's choices after travel", () => {
    const { s, me, run, view, ground } = setup(); ground("knife"); run("get"); const offer = view()!;
    const dest = new AreaState({ ...s.area, id: "elsewhere" }, withConfig(), scripted([20]));
    const arrived = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    expect(lootView(dest, arrived)).toBeUndefined();
    expect(handle(dest, arrived.id, `collect @${offer.id} all`, { now: NOW, realNow: NOW }).events).toEqual([]);
    expect(dest.held(arrived.id)).toEqual([]);
  });

  it("offers both careful-search finds and automatically exposes a defeated enemy's loot", () => {
    const { s, me, run, view } = setup();
    run("search carefully"); tick(s, NOW, NOW + 30000);
    expect(view()!.items).toHaveLength(2); run("collect none");
    const enemy = s.spawn("raider", { area: s.area.id }, NOW); enemy.stats!.hp = 1; enemy.conditions = { bound: true };
    run(`attack #${enemy.id}`);
    expect(view()!.items.length).toBeGreaterThan(0);
    expect(view()!.items.every(i => i.source.includes("corpse"))).toBe(true);
    expect(s.held(me.id)).toEqual([]);
  });
});

describe("finishing up", () => {
  it("take all picks up the finds on offer and anything that landed here since", () => {
    const { s, me, run, view, ground } = setup();
    ground("knife"); const gone = ground("rag"); run("get"); s.remove(gone.id); ground("bandage");
    const text = run("take all").messages.map((m) => plain(m.text)).join("\n");
    expect(s.held(me.id).map((i) => i.template).sort()).toEqual(["bandage", "knife"]);
    expect(text).not.toContain("no longer available"); expect(view()).toBeUndefined();
  });

  it("offers Take none until something is taken, then Done, and starts over with the next find", () => {
    const { run, view, ground } = setup();
    ground("knife"); ground("rag"); ground("bandage"); run("get");
    const label = () => { const c = new LootSelection(); c.connection(true); c.update(view()); return [c.leaveLabel(), c.command("none")?.label]; };
    expect(label()).toEqual(["Take none", "Take none"]);
    run("collect 1"); expect(view()!.items).toHaveLength(2);
    expect(label()).toEqual(["Done", "Done"]);
    run("collect none"); expect(view()).toBeUndefined();
    run("get"); expect(label()[0]).toBe("Take none");
    run("take rag"); expect(label()[0]).toBe("Done"); // typed instead of tapped
  });
});

describe("pickup controls", () => {
  const view = (id = "batch") => ({ id, canTake: true, items: [{ id: "first" }, { id: "second" }] });
  it("sends one selected pickup, takes it off the list at once, and drops stale selections after status updates", () => {
    const c = new LootSelection(); c.connection(true); c.update(view());
    expect(c.command("selected")).toBeUndefined();
    c.toggle("second", true);
    expect(c.command("selected")?.line).toBe("collect @batch second");
    expect(c.view.items.map((i: any) => i.id)).toEqual(["first"]);
    expect(c.command("selected")).toBeUndefined(); // a second tap finds nothing chosen
    c.update({ ...view(), items: [{ id: "first" }] });
    expect(c.selected.size).toBe(0); expect(c.command("selected")).toBeUndefined();
    expect(c.command("none")?.line).toBe("collect @batch none");
  });

  it("keeps what's on its way off the list until its own answer, and puts back what couldn't be lifted", () => {
    const c = new LootSelection(); c.connection(true); c.update({ ...view(), weight: 1, items: [{ id: "first", weight: 2 }, { id: "second", weight: 3 }] }, 4);
    c.toggle("first", true); c.command("selected").guess.n = 5;
    expect(c.view).toMatchObject({ weight: 3, taken: true, items: [{ id: "second" }] });
    c.command("all").guess.n = 6; expect(c.view).toBeUndefined(); expect(c.command("all")).toBeUndefined();
    c.update({ ...c.offer }, 4); expect(c.view).toBeUndefined(); // something else happened first
    c.update({ ...c.offer, items: [{ id: "second", weight: 3 }] }, 6); expect(c.view.items).toHaveLength(1);
    c.command("none").guess.n = 7; expect(c.view).toBeUndefined();
    c.update({ ...view("next") }, 6); expect(c.view.id).toBe("next"); // a new find isn't part of what was left
  });

  it("waits for the server about things too heavy for one", () => {
    const c = new LootSelection(); c.connection(true); c.update({ ...view(), weight: 0, items: [{ id: "first", weight: 1 }, { id: "second", weight: 90, lift: 2 }] });
    expect(c.command("all")?.line).toBe("collect @batch all");
    expect(c.view.items.map((i: any) => i.id)).toEqual(["second"]);
  });

  it("requires fresh status after reconnect and disables pickup when the player cannot act", () => {
    const c = new LootSelection(); c.connection(true); c.update(view());
    c.connection(false); expect(c.command("all")).toBeUndefined();
    c.connection(true); expect(c.command("all")).toBeUndefined();
    c.update({ ...view(), canTake: false }); expect(c.command("all")).toBeUndefined();
    c.update(view("fresh")); expect(c.command("all")?.line).toBe("collect @fresh all");
    c.update(undefined); expect(c.command("all")).toBeUndefined();
  });

  it("does not treat a cached status loaded offline as fresh after reconnect", () => {
    const c = new LootSelection(); c.update(view()); c.connection(true);
    expect(c.command("all")).toBeUndefined();
    c.update(view()); expect(c.command("all")?.line).toBe("collect @batch all");
  });
});

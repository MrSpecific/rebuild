import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { lootView, offerLoot, protectedPickup } from "../src/engine/loot";
import { ensureMind, setGoal, think } from "../src/engine/minds";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { dropSpent } from "../src/engine/tactics";
import { wildlifeTurn } from "../src/engine/wildlife";
import type { Entity } from "../src/engine/types";
import "../src/world/world";

const NOW = 1000 * HOUR;
function setup(scale = 4) {
  const s = new AreaState({ id: "finds", name: "Yard", desc: "A quiet yard.", region: "r", safe: true, outdoor: false, tags: ["lit"], exits: [],
    finds: { easy: ["rag"], medium: ["rope"], hard: ["knife"] } },
  withConfig({ time: { scale }, minds: { thinkEveryMs: 0 }, npcs: { variety: false } }), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const run = (line: string, actor = me, now = s.now) => handle(s, actor.id, line, { now, realNow: now / scale });
  const ground = (id = "knife") => s.spawn(id, { area: s.area.id }, s.now);
  const offer = (items: Entity[], actor = me) => offerLoot(s, actor, items, new Out());
  const npc = () => {
    const n = s.spawn("survivor", { area: s.area.id }, s.now);
    setGoal(s, n, "scavenge", s.now, { hours: 24, by: "admin" });
    return n;
  };
  return { s, me, run, ground, offer, npc, grace: s.config.loot.pickupGraceSeconds * 1000 * scale };
}

describe("time to consider discovered loot", () => {
  it.each([1, 4, 10])("protects search finds for two real minutes at clock scale %s, then lets NPCs choose them", scale => {
    const { s, me, run, npc, grace } = setup(scale), scavenger = npc();
    run("search around");
    const item = s.get(lootView(s, me)!.items[0]!.id)!;
    think(s, scavenger, NOW, NOW);
    expect(item.loc.area).toBe(s.area.id);
    think(s, scavenger, NOW + grace - 1, NOW + 120_000 - 1);
    expect(item.loc.area).toBe(s.area.id);
    think(s, scavenger, NOW + grace, NOW + 120_000);
    expect(item.loc.in).toBe(scavenger.id);
    expect(lootView(s, me)).toBeUndefined();
  });

  it("protects careful-search results before NPCs act in the same tick", () => {
    const { s, me, run, npc, grace } = setup(); const scavenger = npc();
    run("search carefully");
    const search = me.attrs!.searching as { until: number };
    const gameNow = search.until * s.config.time.scale;
    const out = tick(s, gameNow, search.until);
    const finds = lootView(s, me)!.items;
    expect(finds).toHaveLength(2);
    expect(out.events.filter(e => e.type === "take" && e.actor === scavenger.id)).toEqual([]);
    for (const item of finds) {
      expect(s.get(item.id)!.loc.area).toBe(s.area.id);
      expect(me.player!.lootOffer!.choices.find(c => c.id === item.id)!.npcGraceUntil).toBe(gameNow + grace);
    }
  });

  it("gives each new find its own deadline without refreshing older choices", () => {
    const { s, me, ground, offer, grace } = setup();
    const first = ground(); offer([first]);
    s.now = NOW + grace / 2;
    const second = ground("rope"); offer([second]);
    expect(me.player!.lootOffer!.choices.map(c => c.npcGraceUntil)).toEqual([NOW + grace, NOW + grace * 1.5]);
    offer([first, second]);
    expect(me.player!.lootOffer!.choices.map(c => c.npcGraceUntil)).toEqual([NOW + grace, NOW + grace * 1.5]);
    expect(protectedPickup(s, first, NOW + grace)).toBe(false);
    expect(protectedPickup(s, second, NOW + grace)).toBe(true);
    s.now = NOW + grace * 2; offer([first, second]);
    expect(protectedPickup(s, first, s.now)).toBe(false);
    expect(protectedPickup(s, second, s.now)).toBe(false);
  });

  it.each(["collect none", "take none", "collect done", "done", "button"])("%s releases remaining finds immediately", command => {
    const { s, me, ground, offer, run, npc } = setup(); const scavenger = npc();
    const item = ground(); offer([item]);
    run(command === "button" ? `collect @${me.player!.lootOffer!.id} none` : command);
    expect(me.player!.lootOffer).toBeUndefined();
    expect(protectedPickup(s, item, NOW)).toBe(false);
    think(s, scavenger, NOW, NOW);
    expect(item.loc.in).toBe(scavenger.id);
  });

  it("keeps dropped selections protected independently of the remaining search choices", () => {
    const { s, me, ground, offer, run, npc } = setup(); const scavenger = npc();
    const first = ground(), remaining = ground("rope"); offer([first, remaining]);
    run("collect 1"); run(`drop #${first.id}`);
    expect(protectedPickup(s, first, NOW)).toBe(true);
    expect(protectedPickup(s, remaining, NOW)).toBe(true);
    think(s, scavenger, NOW, NOW);
    expect(first.loc.area).toBe(s.area.id);
    expect(remaining.loc.area).toBe(s.area.id);
    expect(lootView(s, me)!.taken).toBe(true);
    run("done");
    think(s, scavenger, NOW + 1, NOW + 1);
    expect(remaining.loc.in).toBe(scavenger.id);
    expect(protectedPickup(s, first, NOW)).toBe(true);
    s.extract(me.id);
    expect(protectedPickup(s, first, NOW)).toBe(false);
  });

  it("keeps another player's active grace when one player dismisses shared choices", () => {
    const { s, me, ground, offer, run } = setup();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const item = ground(); offer([item]); offer([item], other);
    run("collect none");
    expect(protectedPickup(s, item, NOW)).toBe(true);
    run("collect none", other);
    expect(protectedPickup(s, item, NOW)).toBe(false);
    expect(me.player!.lootOffer).toBeUndefined();
  });

  it("does not prevent another player taking an item, and clears its old protection", () => {
    const { s, ground, offer, run } = setup();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const item = ground(), remaining = ground("rope"); offer([item, remaining]);
    run(`take #${item.id}`, other); run(`drop #${item.id}`, other);
    expect(protectedPickup(s, item, NOW)).toBe(true);
    s.extract(other.id);
    expect(protectedPickup(s, item, NOW)).toBe(false);
    expect(protectedPickup(s, remaining, NOW)).toBe(true);
  });

  it("rejects stale dismissals without releasing the current finds", () => {
    const { s, me, ground, offer, run } = setup(); const item = ground(); offer([item]);
    const old = me.player!.lootOffer!.id;
    offer([ground("rope")]);
    run(`collect @${old} none`);
    expect(protectedPickup(s, item, NOW)).toBe(true);
  });

  it("retains deadlines through save/reload and never protects another area's items", () => {
    const { s, me, ground, offer, grace } = setup(); const item = ground(); offer([item]);
    const loaded = new AreaState(s.area, s.config);
    loaded.now = NOW;
    for (const e of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)));
    expect(protectedPickup(loaded, loaded.get(item.id)!, NOW + grace - 1)).toBe(true);
    expect(protectedPickup(loaded, loaded.get(item.id)!, NOW + grace)).toBe(false);
    loaded.get(me.id)!.player!.lootOffer!.area = "elsewhere";
    expect(protectedPickup(loaded, loaded.get(item.id)!, NOW)).toBe(false);
    s.extract(me.id);
    expect(protectedPickup(s, item, NOW)).toBe(false);
  });

  it("keeps a disconnected player's brief grace but still expires it", () => {
    const { s, me, ground, offer, grace } = setup(); const item = ground(); offer([item]);
    me.player!.online = false;
    expect(protectedPickup(s, item, NOW)).toBe(true);
    expect(protectedPickup(s, item, NOW + grace)).toBe(false);
  });

  it("leaves unoffered supplies available and keeps deadlines out of the pickup view", () => {
    const { s, me, ground, offer, npc } = setup();
    const protectedItem = ground(), loose = ground("rope"); offer([protectedItem]);
    const scavenger = npc(); think(s, scavenger, NOW, NOW);
    expect(loose.loc.in).toBe(scavenger.id);
    expect(protectedItem.loc.area).toBe(s.area.id);
    expect(JSON.stringify(lootView(s, me))).not.toMatch(/npcGraceUntil|deadline|countdown/);
  });

  it("animals leave newly found food alone, then can approach and eat it after dismissal", () => {
    const { s, ground, offer, run } = setup();
    const animal = s.spawn("heron", { area: s.area.id }, NOW);
    ensureMind(s, animal, NOW).hunger = 70;
    const fish = ground("fish"); offer([fish]);
    wildlifeTurn(s, animal, NOW, 1000);
    wildlifeTurn(s, animal, NOW, 9000);
    expect(s.get(fish.id)).toBe(fish);
    run("collect none");
    wildlifeTurn(s, animal, NOW, 17000);
    wildlifeTurn(s, animal, NOW, 25000);
    expect(s.get(fish.id)).toBeUndefined();
  });
});

describe("respecting items players set down or use", () => {
  it("leaves dropped gear alone indefinitely until its owner leaves", () => {
    const { s, me, run, npc, grace } = setup();
    const item = s.give(me, "knife", NOW), scavenger = npc();
    run(`drop #${item.id}`);
    think(s, scavenger, NOW + grace * 100, NOW + grace * 100);
    expect(item.loc.area).toBe(s.area.id);
    s.extract(me.id);
    think(s, scavenger, NOW + grace * 100 + 1, NOW + grace * 100 + 1);
    expect(item.loc.in).toBe(scavenger.id);
  });

  it("does not revive abandoned items when their owner returns, even before NPCs act", () => {
    const { s, me, run } = setup();
    const old = s.give(me, "knife", NOW);
    run(`drop #${old.id}`);
    const returned = s.receive(s.extract(me.id))!;
    const fresh = s.give(returned, "rope", NOW);
    run(`drop #${fresh.id}`, returned);
    expect(protectedPickup(s, old, NOW)).toBe(false);
    expect(protectedPickup(s, fresh, NOW)).toBe(true);
  });

  it("preserves a stay through save/reload and disconnects", () => {
    const { s, me, run } = setup();
    const item = s.give(me, "knife", NOW);
    run(`drop #${item.id}`);
    me.player!.online = false;
    const loaded = new AreaState(s.area, s.config);
    for (const e of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(e)));
    expect(protectedPickup(loaded, loaded.get(item.id)!, NOW + 24 * HOUR)).toBe(true);
    loaded.extract(me.id);
    expect(protectedPickup(loaded, loaded.get(item.id)!, NOW)).toBe(false);
  });

  it("keeps placed gear protected when a failed transfer restores the player", () => {
    const { s, me, run } = setup();
    const item = s.give(me, "knife", NOW);
    run(`drop #${item.id}`);
    const bundle = s.extract(me.id);
    s.receive(bundle, { resumeStay: true });
    expect(protectedPickup(s, item, NOW)).toBe(true);
    const next = new AreaState({ ...s.area, id: "next" }, s.config);
    next.receive(s.extract(me.id));
    s.receive(next.extract(me.id));
    expect(protectedPickup(s, item, NOW)).toBe(false);
  });

  it("lets another player take placed gear and respects its new owner if dropped again", () => {
    const { s, me, run } = setup();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const item = s.give(me, "knife", NOW);
    run(`drop #${item.id}`);
    run(`take #${item.id}`, other);
    expect(item.loc.in).toBe(other.id);
    expect(protectedPickup(s, item, NOW)).toBe(false);
    run(`drop #${item.id}`, other);
    s.extract(me.id);
    expect(protectedPickup(s, item, NOW)).toBe(true);
    s.extract(other.id);
    expect(protectedPickup(s, item, NOW)).toBe(false);
  });

  it.each(["", " south"])("protects locally thrown items, including a bounced throw: %s", suffix => {
    const { s, me, run } = setup();
    const item = s.give(me, "knife", NOW);
    run(`throw #${item.id}${suffix}`);
    expect(item.loc.area).toBe(s.area.id);
    expect(protectedPickup(s, item, NOW)).toBe(true);
    s.extract(me.id);
    expect(protectedPickup(s, item, NOW)).toBe(false);
  });

  it("keeps each player's spent arrows separate from ambient and other players' piles", () => {
    const { s, me, ground } = setup();
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const ambient = ground("pdx_arrow"), original = ambient.item!.qty;
    dropSpent(s, "pdx_arrow", NOW, me);
    dropSpent(s, "pdx_arrow", NOW, me);
    dropSpent(s, "pdx_arrow", NOW, other);
    const piles = s.here().filter(e => e.template === "pdx_arrow" && e.id !== ambient.id);
    expect(piles).toHaveLength(2);
    expect(piles.map(e => e.item!.qty)).toEqual([2, 1]);
    expect(ambient.item!.qty).toBe(original);
    expect(piles.every(e => protectedPickup(s, e, NOW))).toBe(true);
    s.extract(me.id);
    expect(protectedPickup(s, piles[0]!, NOW)).toBe(false);
    expect(protectedPickup(s, piles[1]!, NOW)).toBe(true);
    dropSpent(s, "pdx_arrow", NOW);
    expect(piles[1]!.item!.qty).toBe(1);
    expect(ambient.item!.qty).toBe((original ?? 1) + 1);
  });

  it("does not reserve arrows shot from another location", () => {
    const { s, me } = setup();
    const remoteShooter = structuredClone(me);
    remoteShooter.attrs = { ...remoteShooter.attrs, afar: true };
    dropSpent(s, "pdx_arrow", NOW, remoteShooter);
    const arrow = s.here().find(e => e.template === "pdx_arrow")!;
    expect(protectedPickup(s, arrow, NOW)).toBe(false);
  });

  it("animals respect dropped food until the player leaves", () => {
    const { s, me, run } = setup();
    const animal = s.spawn("heron", { area: s.area.id }, NOW);
    ensureMind(s, animal, NOW).hunger = 70;
    const fish = s.give(me, "fish", NOW);
    run(`drop #${fish.id}`);
    wildlifeTurn(s, animal, NOW, 1000);
    wildlifeTurn(s, animal, NOW, 9000);
    expect(s.get(fish.id)).toBe(fish);
    s.extract(me.id);
    wildlifeTurn(s, animal, NOW, 17000);
    wildlifeTurn(s, animal, NOW, 25000);
    expect(s.get(fish.id)).toBeUndefined();
  });
});

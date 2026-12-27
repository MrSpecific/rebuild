import { describe, expect, it } from "vitest";
import { FIREARM_BALANCE } from "../src/engine/ballistics";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { AMMO_IDS, FIREARMS, FIREARM_SPECIALIST_STOCK, FIREARM_STARTER_STOCK, FIREARM_STOCK, registerFirearmShops } from "../src/engine/firearms";
import { tradeView } from "../src/engine/commands";
import { wareKind } from "../src/engine/listing";
import { reachOf } from "../src/engine/longshot";
import { AreaState } from "../src/engine/state";
import { handlingOf } from "../src/engine/switching";
import { rangedKind, weaponTraits } from "../src/engine/tactics";
import { allAreas } from "../src/world/world";

const NOW = 1020 * HOUR;
function setup(starter = false) {
  const s = new AreaState({ id: "shop", name: "Shop", desc: "A shop.", region: "r", outdoor: false, safe: true, exits: [], starter }, withConfig());
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const run = (cmd: string) => handle(s, p.id, cmd, { now: NOW, realNow: NOW });
  return { s, p, run };
}

describe("weapon and ammunition shop coverage", () => {
  it.each(Object.entries(FIREARM_SPECIALIST_STOCK))("gives %s a distinct, placed selection with matching ammo", (id, wares) => {
    const { s } = setup();
    expect(TEMPLATES[id]!.npc!.role).toBe("trader");
    expect(allAreas().some(a => a.spawns?.some(spawn => spawn.template === id)), id).toBe(true);
    const npc = s.spawn(id, { area: s.area.id }, NOW);
    expect(npc.attrs!.sells).toEqual(expect.arrayContaining(wares));
    expect(wares.filter(ware => AMMO_IDS.includes(ware)).length).toBeGreaterThanOrEqual(4);
    for (const ware of wares) {
      expect(TEMPLATES[ware], ware).toBeDefined();
      if (FIREARMS[ware]) expect(npc.attrs!.sells).toContain(FIREARMS[ware]!.weapon!.ammo);
    }
  });

  it("covers every new firearm and ammunition outside wandering traders, without identical shop assortments", () => {
    const selections = Object.values(FIREARM_SPECIALIST_STOCK);
    expect(new Set(selections.map(s => [...s].sort().join(","))).size).toBe(selections.length);
    for (const id of ["compact_380", "service_revolver", "trail_pistol", "hunting_revolver", "field_shotgun", "ridge_rifle", "utility_carbine", "lever_carbine",
      "ammo_380", "ammo_38special", "ammo_10mm", "ammo_44mag", "ammo_20g", "ammo_3006", "ammo_76239"]) {
      expect(selections.some(wares => wares.includes(id)), id).toBe(true);
    }
    for (const id of AMMO_IDS) {
      expect(wareKind(id)).toBe("ammo"); expect(FIREARM_BALANCE[id]).toBeDefined();
      if (id !== "ammo_9mm") expect(TEMPLATES[id]!.attrs!.tags).not.toContain("currency");
    }
  });

  it("exposes seven ammo choices at the starter counter and permits bulk purchases", () => {
    const { s, p, run } = setup(true);
    const npc = s.spawn("scavenger", { area: s.area.id }, NOW);
    s.give(p, "dollars", NOW, 1000);
    run(`trade #${npc.id}`);
    const view = tradeView(s, p, NOW, NOW)!;
    if (view.kind !== "npc") throw new Error("Expected shop");
    expect(view.stock.filter(i => i.kind === "ammo").map(i => i.id)).toEqual(expect.arrayContaining(FIREARM_STARTER_STOCK.filter(id => AMMO_IDS.includes(id))));
    expect(view.stock).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: "ridge_rifle" })]));
    run(`trade quantity #${npc.id} ammo-test buy #ammo_20g 3`);
    run("trade confirm with usd");
    expect(s.countOf(p.id, "ammo_20g")).toBe(3);
    expect(stockOf(s, npc, "ammo_20g")).toBe(s.config.trade.stockTarget - 3);
  });

  it.each(["scavenger", ...Object.keys(FIREARM_SPECIALIST_STOCK)])("upgrades saved %s without replenishing sold-out items", id => {
    const { s } = setup();
    const npc = s.spawn(id, { area: s.area.id }, NOW);
    npc.attrs!.sells = ["rope", "ammo_9mm"];
    npc.attrs!.stock = { rope: 0, ammo_9mm: 1, ammo_20g: 0 };
    npc.attrs!.stockAt = NOW; npc.attrs!.firearmsStockV1 = true;
    const wanted = id === "scavenger" ? FIREARM_STOCK : FIREARM_SPECIALIST_STOCK[id]!;
    restock(s, npc, NOW); restock(s, npc, NOW);
    const wares = npc.attrs!.sells as string[];
    expect(wares).toEqual(expect.arrayContaining(["rope", ...wanted]));
    expect(new Set(wares).size).toBe(wares.length);
    expect(npc.attrs!.stock).toEqual({ rope: 0, ammo_9mm: 1, ammo_20g: 0 });
    expect(npc.attrs!.firearmsStockV2).toBe(true);
    const restored = new AreaState(s.area, s.config);
    const copy = restored.add(JSON.parse(JSON.stringify(npc)));
    restock(restored, copy, NOW);
    expect(copy.attrs!.sells).toEqual(wares); expect(stockOf(restored, copy, "ammo_20g")).toBe(0);
  });

  it("upgrades an already-curated saved starter shop without adding the whole armory", () => {
    const { s } = setup(true), npc = s.spawn("scavenger", { area: s.area.id }, NOW);
    npc.attrs!.sells = ["rope", "ammo_9mm"];
    npc.attrs!.starterStockV1 = npc.attrs!.firearmsStockV1 = true;
    npc.attrs!.stock = { ammo_9mm: 0 }; npc.attrs!.stockAt = NOW;
    restock(s, npc, NOW);
    expect(npc.attrs!.sells).toEqual(expect.arrayContaining(FIREARM_STARTER_STOCK));
    expect(npc.attrs!.sells).not.toContain("ridge_rifle");
    expect(stockOf(s, npc, "ammo_9mm")).toBe(0);
  });

  it("registration is idempotent and leaves unrelated merchants alone", () => {
    const before = structuredClone(TEMPLATES.camp_cook!.attrs!.sells);
    const smith = structuredClone(TEMPLATES.toolsmith!.attrs!.sells);
    registerFirearmShops(TEMPLATES); registerFirearmShops(TEMPLATES);
    expect(TEMPLATES.camp_cook!.attrs!.sells).toEqual(before);
    expect(TEMPLATES.toolsmith!.attrs!.sells).toEqual(smith);
  });
});

describe("weapon kind follows the weapon rather than its cartridge name", () => {
  it.each([
    ["compact_380", "pistol", "sidearm"], ["service_revolver", "revolver", "sidearm"],
    ["trail_pistol", "pistol", "sidearm"], ["hunting_revolver", "revolver", "sidearm"],
    ["field_shotgun", "shotgun", "longgun"], ["ridge_rifle", "rifle", "longgun"],
    ["utility_carbine", "rifle", "longgun"], ["lever_carbine", "rifle", "longgun"],
  ])("classifies %s as %s", (id, kind, handling) => {
    const { s } = setup(), gun = s.spawn(id!, { area: s.area.id }, NOW);
    expect(rangedKind(gun.weapon!, gun)).toBe(kind);
    expect(handlingOf(s, gun)).toBe(handling);
    expect(weaponTraits(gun.weapon!, gun).loud).toBe(true);
    expect(weaponTraits(gun.weapon!, gun).twoHanded).toBe(handling === "longgun");
    if (kind === "rifle") expect(reachOf(gun.weapon!, gun)).toBeGreaterThan(90);
  });
});

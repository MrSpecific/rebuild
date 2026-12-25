import { describe, expect, it } from "vitest";
import { attack, defenseOf } from "../src/engine/combat";
import { can } from "../src/engine/capabilities";
import { comparer } from "../src/engine/compare";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { setCanteen } from "../src/engine/gear-uses";
import { rebalanceItemWeight } from "../src/engine/item-weights";
import { plain } from "../src/engine/markup";
import { OUTFITTING_ITEMS, OUTFITTING_RECIPES, OUTFITTING_STOCK, OUTFITTING_STARTER_STOCK } from "../src/engine/outfitting-catalog";
import { consumePortions } from "../src/engine/portions";
import { applyQuality } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { findsOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import { weaponTraits } from "../src/engine/tactics";
import { allAreas } from "../src/world/world";

const NOW = 1012 * HOUR;
function setup() {
  const s = new AreaState({ id: "outfit_test", region: "test", name: "Outfitter", desc: "An open yard.", outdoor: true, exits: [] }, withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.equipment = {};
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  const run = (cmd: string) => handle(s, me.id, cmd, { now: NOW, realNow: NOW }).messages.filter(m => m.to !== "room" && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  return { s, me, give, run };
}

describe("lighter inventory", () => {
  it("reduces staples more than equipment, includes regional items, and preserves heavy handling", () => {
    expect(TEMPLATES.pipe!.item!.weight).toBe(2.4);
    expect(TEMPLATES.canned_food!.item!.weight).toBe(0.5);
    expect(TEMPLATES.bandage!.item!.weight).toBe(0.05);
    expect(TEMPLATES.acetaminophen!.item!.weight).toBe(0.025);
    expect(TEMPLATES.pdx_fire_axe!.item!.weight).toBe(2.8);
    expect(TEMPLATES.locker!.item!.weight).toBe(100);
    const { give } = setup();
    const pipe = give("pipe");
    expect(weaponTraits(pipe.weapon!, pipe).twoHanded).toBe(true);
  });

  it("migrates a saved partly used container once and keeps drinking/refilling consistent", () => {
    const { s, give } = setup();
    const bottle = give("canteen");
    bottle.item!.weight = 1.3; delete bottle.item!.weightVersion;
    bottle.portions = { ...bottle.portions!, remaining: 2, emptyWeight: 0.3 };
    const restored = JSON.parse(JSON.stringify(bottle));
    s.add(restored);
    expect(restored.item.weight).toBeCloseTo(1.04);
    expect(restored.portions.emptyWeight).toBeCloseTo(0.24);
    expect(restored.portions.remaining).toBe(2);
    const once = JSON.stringify(restored);
    expect(rebalanceItemWeight(restored)).toBe(false);
    s.add(restored);
    expect(JSON.stringify(restored)).toBe(once);
    expect(consumePortions(s, restored, 2)).toBe(true);
    expect(restored.item.weight).toBeCloseTo(0.24);
    setCanteen(s, restored, 3, false);
    expect(restored.item.weight).toBe(TEMPLATES.canteen!.item!.weight);
  });

  it("migrates stacked medicine without changing doses, quality, value, or ownership", () => {
    const { s, me, give } = setup();
    const med = give("acetaminophen");
    med.item!.weight = 0.1; delete med.item!.weightVersion;
    med.portions!.emptyWeight = 0.01;
    applyQuality(med, "fine", 4, "search");
    const value = med.item!.value, quality = structuredClone(med.quality);
    s.add(JSON.parse(JSON.stringify(med)));
    const loaded = s.get(med.id)!;
    expect(loaded.item!.weight).toBe(0.025);
    expect(loaded.portions!.remaining).toBe(4);
    expect(loaded.item!.value).toBe(value);
    expect(loaded.quality).toEqual(quality);
    expect(loaded.loc.in).toBe(me.id);
  });

  it("counts nested packs and stacks at their current weights", () => {
    const { s, me, give } = setup();
    const pack = give("backpack");
    s.spawn("canned_food", { in: pack.id }, NOW);
    s.spawn("bandage", { in: pack.id }, NOW);
    give("field_arrow", 10);
    expect(s.carried(pack.id)).toBeCloseTo(0.55);
    expect(s.carried(me.id)).toBeCloseTo(0.8 + 0.55 + 0.24);
  });
});

describe("outfitting catalog", () => {
  const searchable = new Set(allAreas().flatMap(a => Object.values(findsOf(a)).flat()));
  it.each(Object.keys(OUTFITTING_ITEMS))("makes %s discoverable, tradable and inspectable", id => {
    const { run } = setup();
    expect(searchable.has(id)).toBe(true);
    expect(OUTFITTING_STOCK).toContain(id);
    expect(TEMPLATES.scavenger!.attrs!.sells).toContain(id);
    expect(run(`inspect #catalog:${id}`)).toContain(TEMPLATES[id]!.desc);
  });

  it("adds saved merchant stock once without replenishing depleted items, and keeps starter shops modest", () => {
    const { s } = setup();
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs!.stock = { knee_pads: 0, oat_bar: 0 };
    trader.attrs!.stockAt = NOW;
    restock(s, trader, NOW);
    const once = [...trader.attrs!.sells as string[]];
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(once);
    expect(trader.attrs!.stock).toEqual({ knee_pads: 0, oat_bar: 0 });
    const starter = setup(); starter.s.area.starter = true;
    const local = starter.s.spawn("scavenger", { area: starter.s.area.id }, NOW);
    restock(starter.s, local, NOW);
    for (const id of OUTFITTING_STARTER_STOCK) expect(local.attrs!.sells).toContain(id);
    expect(local.attrs!.sells).not.toContain("riot_shield");
    expect(local.attrs!.sells).not.toContain("kevlar_vest");
    const smith = s.spawn("toolsmith", { area: s.area.id }, NOW);
    smith.attrs!.sells = ["claw_hammer"];
    restock(s, smith, NOW);
    expect(smith.attrs!.sells).toContain("socket_set");
  });

  it.each(OUTFITTING_RECIPES)("crafts $id with the existing sewing tools", recipe => {
    const { s, me, give, run } = setup();
    for (const id of recipe.uses) give(id);
    const kit = give("sewing_kit");
    expect(run(`craft ${recipe.keywords[0]}`)).toContain("You make");
    expect(s.countOf(me.id, recipe.makes)).toBe(1);
    expect(s.get(kit.id)).toBeDefined();
  });

  it("gives new tools real capabilities and supplies real effects", () => {
    const { s, me, give, run } = setup();
    expect(can(give("socket_set"), "repair")).toBe(true);
    expect(can(give("entrenching_tool"), "dig")).toBe(true);
    expect(can(give("utility_shears"), "blade")).toBe(true);
    me.stats!.hp = 1;
    const dressing = give("field_dressing");
    const bandageAction = panelView(s, me, NOW).items.find(i => i.id === dressing.id)!.actions.find(a => a.label === "Bandage")!;
    expect(bandageAction.cmd).toBe(`use #${dressing.id}`);
    run(bandageAction.cmd);
    expect(me.stats!.hp).toBeGreaterThan(1);
    expect(s.get(dressing.id)).toBeUndefined();
    me.needs!.hunger = 70;
    give("oat_bar"); run("eat oat bar");
    expect(me.needs!.hunger).toBeLessThan(70);
  });
});

function hit(items: string[], style: "bash" | "shoot" = "bash", exceptional = false, unconscious = false) {
  const { s, me, give, run } = setup();
  me.stats!.hp = me.stats!.maxHp = 1000;
  const gear = items.map(id => {
    const piece = give(id);
    if (exceptional) applyQuality(piece, "exceptional", 20, "search");
    run(`wear #${piece.id}`);
    return piece;
  });
  if (unconscious) me.conditions = { unconsciousUntil: NOW + HOUR };
  const foe = s.spawn("raider", { area: s.area.id }, NOW);
  if (style === "shoot") {
    const gun = s.give(foe, "pistol", NOW); s.give(foe, "ammo_9mm", NOW, 20);
    foe.equipment = { weapon: gun.id };
  }
  const out = attack(s, foe, me, NOW, { style });
  const event = out.events.find(e => e.type === "attack");
  expect(event).toBeDefined();
  return { damage: Number(event!.data!.dmg), defense: defenseOf(s, me, NOW), s, me, gear };
}

describe("layered protection and shields", () => {
  it("wears pads and a helmet alongside body armor, with real capped protection and wear", () => {
    const plain = hit(["kevlar_vest"]);
    const equipped = hit(["kevlar_vest", "knee_pads", "elbow_pads", "combat_helmet"]);
    expect(equipped.damage).toBeLessThan(plain.damage);
    expect(plain.damage - equipped.damage).toBeLessThanOrEqual(4);
    expect(equipped.me.equipment!.armor).toBe(equipped.gear[0]!.id);
    expect(equipped.me.equipment!.gear!.knees).toBe(equipped.gear[1]!.id);
    expect(equipped.gear[1]!.attrs?.worn).toBeGreaterThan(0);
  });

  it("requires a free off hand in both equip orders, including quick weapon switching", () => {
    const { s, me, give, run } = setup();
    const staff = give("quarterstaff"), shield = give("riot_shield"), knife = give("hunting_knife"), baton = give("patrol_baton");
    run("wield quarterstaff");
    expect(run("wear riot shield")).toContain("off hand free");
    expect(me.equipment!.gear?.shield).toBeUndefined();
    run("wield patrol baton"); run("wear riot shield");
    expect(me.equipment!.gear!.shield).toBe(shield.id);
    expect(run("wield quarterstaff")).toContain("Remove your shield");
    expect(run("switch")).toContain("Remove your shield");
    expect(me.equipment!.weapon).toBe(baton.id);
    expect(run("wield hunting knife offhand")).toContain("shield occupies");
    run("remove riot shield"); run("wield hunting knife offhand");
    expect(me.equipment!.offhand).toBe(knife.id);
    expect(run("wear riot shield")).toContain("off hand free");
    run("remove offhand"); run("wear riot shield");
    run("drop riot shield");
    expect(me.equipment!.gear?.shield).toBeUndefined();
    run(`wield #${staff.id}`);
    expect(me.equipment!.weapon).toBe(staff.id);
    expect(s.get(shield.id)!.loc.area).toBe(s.area.id);
  });

  it("keeps slot conflicts and compares helmets to headgear rather than body armor", () => {
    const { s, me, give, run } = setup();
    const cap = give("wool_beanie"), helmet = give("combat_helmet"); give("kevlar_vest");
    run("wear wool beanie"); run("wear kevlar vest");
    expect(run("wear combat helmet")).toContain("already wearing");
    expect(comparer(s, me)(helmet)?.with).toContain("beanie");
    run(`remove #${cap.id}`); run("wear combat helmet");
    expect(me.equipment!.gear!.head).toBe(helmet.id);
    const pads = give("knee_pads"); run("wear knee pads");
    expect(run("inventory")).toContain("over your knees");
    run("remove knee pads");
    expect(me.equipment!.gear?.knees).toBeUndefined();
    expect(s.get(pads.id)).toBeDefined();
  });

  it("makes a shield useful against blows, adds bulk, and never gives bullet protection even at high quality", () => {
    expect(hit(["riot_shield"]).damage).toBeLessThan(hit([]).damage);
    expect(hit(["riot_shield"]).defense).toBeLessThan(hit([]).defense);
    expect(hit(["riot_shield"], "shoot", true).damage).toBe(hit([], "shoot").damage);
    expect(hit(["riot_shield"], "bash", false, true).damage).toBe(hit([], "bash", false, true).damage);
  });

  it.each([["recurve_bow", "field_arrow"], ["hunting_crossbow", "field_bolt"]])("fires %s using its own ammunition", (id, ammo) => {
    const { s, me, give, run } = setup();
    give(id); give(ammo, 3); run(`wield #${s.held(me.id).find(e => e.template === id)!.id}`);
    const foe = s.spawn("raider", { area: s.area.id }, NOW); foe.stats!.hp = foe.stats!.maxHp = 1000;
    const before = s.countOf(me.id, ammo);
    expect(attack(s, me, foe, NOW, { style: "shoot" }).events.some(e => e.type === "attack")).toBe(true);
    expect(s.countOf(me.id, ammo)).toBe(before - 1);
  });
});

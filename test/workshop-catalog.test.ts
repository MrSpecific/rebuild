import { ITEM_WEIGHT_VERSION } from "../src/engine/item-weights";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { attack } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { COOKING_RECIPES, RECIPES, TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { itemHandling } from "../src/engine/item-handling";
import { wareIcon } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { ingredientCount } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { findsOf } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { panelView } from "../src/engine/ui";
import { WORKSHOP_ARMOR, WORKSHOP_COOKING, WORKSHOP_INGREDIENTS, WORKSHOP_ITEMS, WORKSHOP_MATERIALS, WORKSHOP_RECIPES, WORKSHOP_SPECIALIST_STOCK, WORKSHOP_STOCK, WORKSHOP_WEAPONS } from "../src/engine/workshop-catalog";
import { MODS } from "../src/engine/gear-mods";
import { allAreas } from "../src/world/world";

const NOW = 1012 * HOUR;
function setup() {
  const s = new AreaState({ id: "workshop_test", name: "Workshop", desc: "A quiet yard.", outdoor: true, region: "test", tags: ["lit", "fire", "water"], exits: [] }, withConfig({ minds: { enabled: false }, npcs: { variety: false } }), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.equipment = {}; me.needs = { hunger: 80, thirst: 50, energy: 50 };
  const run = (line: string) => {
    const out = handle(s, me.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, me, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

describe("workshop and pantry additions", () => {
  const searchable = new Set(allAreas().flatMap(a => Object.values(findsOf(a)).flat()));
  const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  it.each(Object.entries(WORKSHOP_ITEMS))("makes %s inspectable, searchable, and available from merchants", (id, tpl) => {
    const { run } = setup();
    expect(TEMPLATES[id]).toBe(tpl);
    expect(searchable.has(id), id).toBe(true);
    expect(TEMPLATES.scavenger!.attrs!.sells).toContain(id);
    expect(tpl.item!.weightVersion).toBe(ITEM_WEIGHT_VERSION);
    expect(page).toContain(`id="i-${wareIcon(id)}"`);
    expect(run(`inspect #catalog:${id}`)).toContain(tpl.desc);
    if (tpl.weapon) {
      expect(typeof tpl.weapon.twoHanded).toBe("boolean");
      expect(run(`inspect #catalog:${id}`)).toContain(itemHandling(tpl)!.description);
    }
  });

  it("gives every new ingredient and material a recipe or modification use, with unique recipe identities", () => {
    const recipes = [...RECIPES, ...COOKING_RECIPES];
    for (const id of [...Object.keys(WORKSHOP_MATERIALS), ...Object.keys(WORKSHOP_INGREDIENTS)])
      expect(recipes.some(r => r.uses.includes(id)) || MODS.some(m => m.needs.some(n => Array.isArray(n.of) && n.of.includes(id))), id).toBe(true);
    for (const added of [...WORKSHOP_RECIPES, ...WORKSHOP_COOKING])
      expect(recipes.filter(r => r.id === added.id)).toHaveLength(1);
  });

  it.each(WORKSHOP_RECIPES)("crafts $id using the listed materials and retaining tools", recipe => {
    const { s, me, give, run } = setup();
    for (const id of recipe.uses) give(id);
    const tools = recipe.tools!.map(id => give(({ blade: "knife", hammer: "claw_hammer" } as Record<string, string>)[id] ?? id));
    expect(run(`craft ${recipe.keywords[0]}`)).toContain("You make");
    expect(s.countOf(me.id, recipe.makes)).toBe(1);
    for (const id of recipe.uses) expect(s.countOf(me.id, id), id).toBe(0);
    for (const tool of tools) expect(s.get(tool.id)).toBeDefined();
  });

  it.each(WORKSHOP_COOKING)("cooks and eats $id while preserving unused ingredient portions", recipe => {
    const { s, me, give, run } = setup();
    for (const id of recipe.uses) give(id);
    const before = new Map(recipe.uses.map(id => [id, ingredientCount(s, me, id)]));
    expect(run(`cook ${recipe.keywords[0]}`)).toContain(`${recipe.servings} servings`);
    expect(s.countOf(me.id, recipe.makes)).toBe(recipe.servings);
    for (const [id, count] of before) expect(ingredientCount(s, me, id)).toBe(count - 1);
    expect(run(`eat ${recipe.keywords[0]}`)).toContain("You eat");
    expect(me.needs!.hunger).toBeLessThan(80);
  });

  it("keeps ingredients when a recipe cannot be completed, and retains partially eaten pantry packages", () => {
    const { s, me, give, run } = setup();
    const panel = give("canvas_panel"), thread = give("heavy_thread");
    expect(run("craft canvas tool roll")).not.toContain("You make");
    expect(s.get(panel.id)).toBeDefined(); expect(s.get(thread.id)).toBeDefined();
    const milk = give("powdered_milk");
    expect(run("cook honey camp custard")).toContain("No ingredients used");
    expect(milk.portions!.remaining).toBe(4);
    const fruit = give("dried_cranberries"), weight = fruit.item!.weight;
    expect(run("eat dried cranberries")).toContain("You eat");
    expect(fruit.portions!.remaining).toBe(3); expect(fruit.item!.weight).toBeLessThan(weight);
    expect(me.needs!.hunger).toBeLessThan(80);
  });

  it.each(Object.keys(WORKSHOP_WEAPONS))("wields and attacks with %s using its declared ammunition", id => {
    const { s, me, give, run } = setup(), w = give(id);
    if (w.weapon!.ammo) give(w.weapon!.ammo, 5);
    run(`wield #${w.id}`); expect(me.equipment!.weapon).toBe(w.id);
    const foe = s.spawn("raider", { area: s.area.id }, NOW); foe.stats!.hp = foe.stats!.maxHp = 1000;
    const out = attack(s, me, foe, NOW, { style: w.weapon!.styles![0] });
    expect(out.events.some(e => e.type === "attack")).toBe(true);
    if (w.weapon!.ammo) expect(s.countOf(me.id, w.weapon!.ammo)).toBe(4);
    expect(panelView(s, me, NOW).items.find(i => i.id === w.id)!.handling!.hands).toBe(w.weapon!.twoHanded ? 2 : 1);
  });

  it.each(Object.keys(WORKSHOP_ARMOR))("wears %s in its intended slot", id => {
    const { me, give, run } = setup(), piece = give(id);
    run(`wear #${piece.id}`);
    expect(piece.wearable ? me.equipment!.gear![piece.wearable.slot] : me.equipment!.armor).toBe(piece.id);
    run(`remove #${piece.id}`);
    expect(piece.wearable ? me.equipment!.gear?.[piece.wearable.slot] : me.equipment!.armor).toBeUndefined();
  });

  it("stores the intended supplies in the new bags and fishes with the cork rig", () => {
    const { s, me, give, run } = setup();
    const roll = give("canvas_tool_roll"), bag = give("insulated_lunch_bag"), file = give("steel_file"), food = give("creamy_buckwheat");
    const capacity = s.capacity(me);
    run("wear canvas tool roll"); run("wear insulated lunch bag");
    expect(s.capacity(me)).toBe(capacity + 6);
    run(`put #${file.id} in #${roll.id}`); expect(file.loc.in).toBe(roll.id);
    run(`put #${food.id} in #${roll.id}`); expect(food.loc.in).toBe(me.id);
    run(`put #${food.id} in #${bag.id}`); expect(food.loc.in).toBe(bag.id);
    give("cork_float_rig"); expect(run("fish")).toContain("haul in");
  });

  it.each(["scavenger", ...Object.keys(WORKSHOP_SPECIALIST_STOCK)])("updates saved %s stock once and preserves sold-out quantities", id => {
    const { s } = setup(), trader = s.spawn(id, { area: s.area.id }, NOW);
    const wares = id === "scavenger" ? WORKSHOP_STOCK : WORKSHOP_SPECIALIST_STOCK[id]!;
    trader.attrs!.sells = ["rope"]; trader.attrs!.stock = { rope: 0, buckwheat: 0 }; trader.attrs!.stockAt = NOW;
    for (const flag of ["pantryStockV1", "refreshmentStockV1", "beerSelectionV1", "fieldStockV1", "fieldStockV2", "hygieneStockV1", "firearmsStockV1", "firearmsStockV2", "tackleStockV1", "packStockV1", "expeditionStockV1", "usefulStockV1", "preservationStockV1", "opticStockV1", "opticStockV2", "timepieceStockV1", "instrumentStockV1", "everydayStockV1", "homesteadStockV1", "homesteadStockV2", "apothecaryStockV1", "orchardStockV1", "reedbankStockV1", "outfittingStockV1", "energyRefreshmentStockV1", "energySnackStockV1", "constructionStockV1", "quietStockV1"]) trader.attrs![flag] = true;
    restock(s, trader, NOW);
    expect(trader.attrs!.sells).toEqual(["rope", ...wares]);
    expect(trader.attrs!.stock).toEqual({ rope: 0, buckwheat: 0 });
    const once = JSON.stringify(trader.attrs); restock(s, trader, NOW);
    expect(JSON.stringify(trader.attrs)).toBe(once);
  });
});

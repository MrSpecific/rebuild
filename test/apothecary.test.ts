import { describe, expect, it } from "vitest";
import { APOTHECARY_ITEMS, APOTHECARY_RECIPES, APOTHECARY_SPECIALIST_STOCK, APOTHECARY_STOCK, CRAFTED_MEDICINES, DISTILLATIONS, FERMENTATIONS } from "../src/engine/apothecary-catalog";
import { runCommand, commandWords } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { durationWords } from "../src/engine/duration";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { consumePortions, ingredientCount } from "../src/engine/portions";
import { scripted } from "../src/engine/rng";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState, Out } from "../src/engine/state";
import { addStatus, advanceStatuses, hasStatus, STATUSES, statusMod } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";
import { REFRESHMENTS } from "../src/engine/refreshments";
import { GROUNDED_MATERIALS, refreshGroundedMaterial } from "../src/engine/grounded-materials";

const NOW = 1_000 * HOUR;
function setup(fire = true) {
  const s = new AreaState({ id: "test", name: "Camp", desc: "A camp.", region: "r", outdoor: false, safe: true, exits: [], tags: fire ? ["fire", "lit"] : ["lit"] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  for (const item of s.contents(me.id)) s.remove(item.id);
  const run = (line: string, now = NOW) => plain(runCommand(s, me, line, { now, realNow: now }).messages.map(m => m.text).join("\n"));
  const give = (id: string) => s.give(me, id, NOW);
  return { s, me, run, give };
}

describe("grounded apothecary supplies", () => {
  it.each(Object.entries(GROUNDED_MATERIALS))("updates saved %s without changing inventory state", (id, material) => {
    const { s, me, give, run } = setup();
    const item = give(id);
    item.name = material.oldName;
    item.desc = material.oldDesc;
    item.keywords = [material.aliases.at(-1)!];
    item.portions!.remaining = 1;
    const saved = JSON.parse(JSON.stringify(item));
    s.remove(item.id);
    const loaded = s.add(saved);
    expect(loaded.name).toBe(material.name);
    expect(loaded.desc).toBe(material.desc);
    expect(loaded.keywords[0]).toBe(material.label);
    const state = ({ name, desc, keywords, ...rest }: typeof item) => rest;
    expect(state(loaded)).toEqual(state(item));
    expect(s.find(material.label, s.held(me.id))?.id).toBe(item.id);
    expect(s.find(material.aliases.at(-1)!, s.held(me.id))?.id).toBe(item.id);
    expect(run(`look ${material.label}`)).toContain(material.desc);
    expect(refreshGroundedMaterial(loaded)).toBe(false);
  });

  it("keeps custom names and descriptions, and preserves quality adjectives on standard names", () => {
    const { give } = setup();
    const item = give("dawnleaf");
    item.name = "Mara's garden harvest";
    item.desc = "A gift from Mara.";
    item.keywords = ["Mara's harvest", "dawnleaf"];
    expect(refreshGroundedMaterial(item)).toBe(true);
    expect(item.name).toBe("Mara's garden harvest");
    expect(item.desc).toBe("A gift from Mara.");
    expect(item.keywords).toContain("Mara's harvest");
    item.name = "an exceptional packet of dawnleaf";
    expect(refreshGroundedMaterial(item)).toBe(true);
    expect(item.name).toBe("an exceptional packet of lemon balm");
  });

  it("uses real ingredient names in menus and accepts the old distillation command", () => {
    const { s, me, give, run } = setup();
    const recipes = [run("recipes medicine"), run("brew recipes"), run("distill recipes")].join("\n");
    expect(recipes).toContain("lemon balm");
    expect(recipes).toContain("licorice root");
    expect(recipes).toContain("dried peppermint");
    expect(recipes).toContain("herbal hydrosol");
    expect(recipes).not.toMatch(/dawnleaf|duskroot|silvermoss|herbal essence/i);
    give("camp_still"); give("dawnleaf"); give("silvermoss"); give("water_bottle");
    expect(run("distill herbal essence")).toContain("You finish a vial of herbal hydrosol");
    expect(s.countOf(me.id, "herbal_essence")).toBe(1);
  });
});

describe("craftable remedies", () => {
  it.each(APOTHECARY_RECIPES)("crafts $id with the listed inputs, retaining tools and unused portions", r => {
    const { s, me, give, run } = setup();
    for (const id of r.tools ?? []) give(id);
    for (const id of r.uses) give(id);
    const before = new Map([...new Set(r.uses)].map(id => [id, ingredientCount(s, me, id)]));
    expect(run(`craft ${r.keywords[0]}`)).toContain("You make");
    expect(s.held(me.id).some(e => e.template === r.makes)).toBe(true);
    for (const id of r.tools ?? []) expect(s.countOf(me.id, id)).toBe(1);
    for (const [id, amount] of before) expect(ingredientCount(s, me, id)).toBe(amount - r.uses.filter(x => x === id).length);
    if (r.skill === "medicine") expect(me.skills?.medicine?.xp).toBeGreaterThan(0);
  });

  it("requires equipment and heat without consuming anything, and accepts ingredients in worn bags and on the ground", () => {
    const { s, me, give, run } = setup(false);
    const bag = give("backpack"); run("wear backpack");
    const herb = s.spawn("dawnleaf", { in: bag.id }, NOW), honey = s.spawn("honey", { area: s.area.id }, NOW);
    give("water_bottle");
    expect(run("craft recovery tonic")).toContain("apothecary kit");
    give("apothecary_kit");
    expect(run("craft recovery tonic")).toContain("a fire");
    expect(herb.portions!.remaining).toBe(6); expect(honey.portions!.remaining).toBe(6);
    s.area.tags!.push("fire");
    expect(run("craft recovery tonic")).toContain("You make");
    expect(herb.portions!.remaining).toBe(5); expect(honey.portions!.remaining).toBe(5);
    expect(s.countOf(me.id, "water_bottle")).toBe(0);
  });

  it.each(Object.entries(CRAFTED_MEDICINES))("uses %s, applies its effects and cures, and refuses to waste an active effect", (id, tpl) => {
    const { s, me, give, run } = setup();
    const medicine = give(id), effect = tpl.medicine!;
    for (const cure of effect.cures ?? []) addStatus(s, me, cure, NOW);
    addStatus(s, me, "smoke", NOW);
    expect(run(`use ${medicine.keywords[0]}`)).toContain("one serving");
    expect(medicine.portions!.remaining).toBe(1);
    expect(hasStatus(me, effect.effect, NOW)).toBe(true);
    if (effect.sideEffect) expect(hasStatus(me, effect.sideEffect, NOW)).toBe(true);
    for (const cure of effect.cures ?? []) expect(hasStatus(me, cure, NOW)).toBe(false);
    expect(hasStatus(me, "smoke", NOW)).toBe(true);
    expect(run(`use ${medicine.keywords[0]}`)).toContain("already active");
    expect(medicine.portions!.remaining).toBe(1);
    // A recurrence remains treatable even while the remedy's buff is still active.
    if (effect.cures?.length) {
      addStatus(s, me, effect.cures[0]!, NOW);
      expect(run(`use ${medicine.keywords[0]}`)).toContain("one serving");
      expect(s.get(medicine.id)).toBeUndefined();
      expect(hasStatus(me, effect.cures[0]!, NOW)).toBe(false);
    }
  });

  it("applies paired modifiers and only accrues regeneration and thirst over the active duration", () => {
    const { s, me, give, run } = setup();
    give("focus_draught"); run("use focus draught");
    expect(statusMod(me, "search", NOW)).toBe(2); expect(statusMod(me, "defense", NOW)).toBe(-1);
    give("trail_tonic"); run("use trail tonic");
    give("mending_salve"); run("use mending salve");
    me.stats!.hp = 5; me.needs = { hunger: 20, thirst: 20, energy: 20 };
    advanceStatuses(s, me, NOW, NOW + 3 * HOUR, new Out());
    expect(me.stats!.hp).toBe(9); expect(me.needs.energy).toBe(28); expect(me.needs.thirst).toBe(32);
    expect(statusMod(me, "search", NOW + 3 * HOUR)).toBe(0);
    expect(me.statuses).toBeUndefined();
  });
});

describe("fermentation and distillation", () => {
  it.each(FERMENTATIONS)("ferments $id without heat, preserves the batch through travel, and collects only once", r => {
    const { s, me, give, run } = setup(false);
    const crock = give("fermentation_crock");
    for (const id of r.uses) give(id);
    expect(run(`brew ${r.id}`)).toContain(`Ready in ${durationWords(r.hours! * 60)}`);
    const looked = run(`look #${crock.id}`);
    expect(looked).toContain(`${durationWords(r.hours! * 60)} remaining`);
    expect(looked).not.toContain(crock.id);
    expect(run("brew status")).not.toContain(crock.id);
    expect(s.countOf(me.id, r.makes)).toBe(0);
    const ingredients = ingredientCount(s, me, r.uses[0]!);
    expect(run(`brew ${r.id}`)).toContain("empty fermentation crock");
    expect(ingredientCount(s, me, r.uses[0]!)).toBe(ingredients);
    expect(run("brew collect")).toContain(`${durationWords(r.hours! * 60)} remaining`);
    const dest = setup(false).s;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    const ready = NOW + r.hours! * HOUR;
    const command = (line: string) => plain(runCommand(dest, moved, line, { now: ready, realNow: ready }).messages.map(m => m.text).join("\n"));
    expect(command("brew status")).toContain("ready to bottle");
    expect(command(`brew collect #${crock.id}`)).toContain("4 servings");
    expect(dest.get(crock.id)!.fermentation).toBeUndefined();
    const result = dest.held(moved.id).find(e => e.template === r.makes)!;
    expect(result.portions!.remaining).toBe(4);
    expect(command(`brew collect #${crock.id}`)).toContain("No matching batch");
    expect(dest.countOf(moved.id, r.makes)).toBe(1);
    expect(command(`drink ${r.id}`)).toContain("one serving");
    expect(hasStatus(moved, r.id === "root beer" ? "soothed" : "tipsy", ready)).toBe(true);
    expect(hasStatus(moved, "tipsy", ready)).toBe(r.id !== "root beer");
  });

  it("does not spend supplies on missing inputs, select ambiguous batches, or reach into someone else's pack", () => {
    const { s, me, give, run } = setup(false);
    const other = newPlayer(s, "Briar", NOW); s.give(other, "fermentation_crock", NOW);
    const malt = give("malt");
    expect(run("brew camp ale")).toContain("empty fermentation crock");
    const crocks = [give("fermentation_crock"), give("fermentation_crock")];
    expect(run("brew camp ale")).toContain("Missing"); expect(malt.portions!.remaining).toBe(6);
    for (const crock of crocks) crock.fermentation = { recipe: "camp ale", readyAt: NOW };
    expect(run("brew collect")).toContain("Choose a crock");
    expect(s.countOf(me.id, "camp_ale")).toBe(0);
    expect(run(`brew collect #${crocks[1]!.id}`)).toContain("4 servings");
    expect(crocks[0]!.fermentation).toBeDefined(); expect(crocks[1]!.fermentation).toBeUndefined();
  });

  it.each(DISTILLATIONS)("distills $id from servings, retains vessels, and requires heat and equipment", r => {
    const { s, me, give, run } = setup(false);
    for (const id of new Set(r.uses)) give(id);
    expect(run(`distill ${r.id}`)).toContain("fire and a camp still");
    const still = s.spawn("camp_still", { area: s.area.id }, NOW);
    expect(run(`distill ${r.id}`)).toContain("fire and a camp still");
    s.area.tags!.push("fire");
    const bottles = s.held(me.id).filter(e => e.portions?.keepEmpty);
    expect(run(`distill ${r.id}`)).toContain("2 servings");
    expect(s.get(still.id)).toBe(still);
    for (const bottle of bottles) expect(bottle.portions!.remaining).toBe(0);
    const made = s.held(me.id).find(e => e.template === r.makes)!;
    expect(made.portions!.remaining).toBe(2);
    if (made.food?.alcohol) {
      run(`drink ${made.keywords[0]}`);
      expect(me.statuses!.tipsy!.stacks).toBe(2);
    } else expect(run("drink herbal essence")).toContain("can't drink");
  });

  it("combines partly used bottles and leaves all contents alone when there are too few servings", () => {
    const { s, me, give, run } = setup();
    give("camp_still");
    const a = give("camp_ale"), b = give("camp_ale"); consumePortions(s, a, 3); consumePortions(s, b, 2);
    expect(run("distill camp spirit")).toContain("have 3");
    expect(a.portions!.remaining + b.portions!.remaining).toBe(3);
    const c = give("camp_ale"); consumePortions(s, c, 3);
    expect(run("distill camp spirit")).toContain("2 servings");
    expect([a, b, c].map(e => e.portions!.remaining)).toEqual([0, 0, 0]);
    expect(s.countOf(me.id, "camp_spirit")).toBe(1);
  });
});

describe("catalog availability and guidance", () => {
  it("exposes recipe help and item actions with valid catalog and status references", () => {
    const { s, me, give, run } = setup();
    expect(commandWords()).toContain("distill");
    expect(TEMPLATES.root_beer).toBe(REFRESHMENTS.root_beer);
    expect(TEMPLATES.camp_root_beer).not.toBe(TEMPLATES.root_beer);
    expect(run("recipes medicine")).toContain("mending salve");
    expect(run("brew recipes")).toContain("brew honey mead");
    expect(run("distill recipes")).toContain("distill herbal hydrosol");
    for (const id of ["apothecary_kit", "fermentation_crock", "camp_still", "focus_draught"]) give(id);
    const panel = JSON.stringify(panelView(s, me, NOW));
    for (const cmd of ["recipes medicine", "brew recipes", "distill recipes", "use"]) expect(panel).toContain(cmd);
    for (const [id, t] of Object.entries(APOTHECARY_ITEMS)) {
      expect(TEMPLATES[id]).toBe(t);
      for (const status of [t.medicine?.effect, t.medicine?.sideEffect, ...(t.medicine?.cures ?? [])].filter(Boolean)) expect(STATUSES[status!]).toBeDefined();
    }
    const loot = Object.values(FIND_TABLES).flatMap(t => [...t.easy, ...t.medium, ...t.hard]);
    for (const id of ["dawnleaf", "duskroot", "silvermoss", "malt", "honey", "brewer_culture"]) expect(loot).toContain(id);
  });

  it.each(["scavenger", ...Object.keys(APOTHECARY_SPECIALIST_STOCK)])("updates saved %s wares once without resetting sold-out stock", id => {
    const { s } = setup();
    const trader = s.spawn(id, { area: s.area.id }, NOW);
    const additions = id === "scavenger" ? APOTHECARY_STOCK : APOTHECARY_SPECIALIST_STOCK[id]!;
    expect(trader.attrs!.sells).toEqual(expect.arrayContaining(additions));
    trader.attrs = { sells: ["rope", "book"], stock: { rope: 0 }, stockAt: NOW,
      pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true, firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true,
      expeditionStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, homesteadStockV2: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
    restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(["rope", "book", ...additions]);
    expect(trader.attrs.stock).toEqual({ rope: 0 });
    const before = JSON.stringify(trader.attrs); restock(s, trader, NOW);
    expect(JSON.stringify(trader.attrs)).toBe(before);
  });
});

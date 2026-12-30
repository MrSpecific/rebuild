import { describe, expect, it } from "vitest";
import { attack, kill } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { priceFor } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { applyQuality, gradeDiscovery, itemRatings, QUALITY, qualityChances, qualityRank, rollQuality, type QualityTier } from "../src/engine/quality";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { doSearch } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";
import type { Entity } from "../src/engine/types";
import { xpForLevel } from "../src/engine/progression";

const NOW = 1_000 * HOUR;
function setup(level = 1, rng: Rng = scripted([20])) {
  const s = new AreaState({ id: "test", name: "Camp", desc: "A camp.", region: "r", outdoor: true, exits: [], tags: ["fire"],
    finds: { easy: ["rag"], medium: ["crackers"], hard: ["knife"] } }, withConfig(), rng);
  initArea(s, NOW);
  const a = newPlayer(s, "Ana", NOW);
  login(s, a.id, NOW);
  for (const e of s.contents(a.id)) s.remove(e.id);
  a.player!.xp = xpForLevel(s.config, level);
  const run = (line: string, who: Entity = a) => handle(s, who.id, line, { now: NOW, realNow: NOW }).messages
    .filter((m) => Array.isArray(m.to) && m.to.includes(who.id)).map((m) => plain(m.text)).join("\n");
  const item = (id: string, tier: QualityTier = "common") => {
    const e = s.give(a, id, NOW);
    applyQuality(e, tier, level, "search");
    return e;
  };
  return { s, a, run, item };
}

describe("level-based discoveries", () => {
  it("rolls all six tiers, with rare grades increasing gradually and old config overrides retaining defaults", () => {
    const cfg = withConfig({ loot: { start: { fine: 0.1 }, end: { exceptional: 0.04 } } }).loot;
    expect(cfg.end.superb).toBe(0.018);
    expect(cfg.end.legendary).toBe(0.002);
    for (let level = 1; level <= 20; level++) {
      const chances = qualityChances(level, cfg);
      expect(Object.values(chances).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
      expect(chances.superb).toBeCloseTo(0.018 * (level - 1) / 19);
      expect(chances.legendary).toBeCloseTo(0.002 * (level - 1) / 19);
    }
    for (const [roll, expected] of [[0.001, "legendary"], [0.01, "superb"], [0.04, "exceptional"], [0.15, "superior"], [0.5, "fine"], [0.9, "common"]] as const) {
      expect(rollQuality({ ...scripted([1]), next: () => roll }, 20, cfg)).toBe(expected);
    }
    expect(rollQuality(scripted([1]), 1, cfg)).toBe("superior");
  });

  it("has capped, monotonic odds with common items still possible at high levels", () => {
    const cfg = withConfig().loot;
    expect(qualityChances(1, cfg)).toEqual({ common: 0.88, fine: 0.1, superior: 0.02, exceptional: 0, superb: 0, legendary: 0 });
    expect(qualityChances(20, cfg).common).toBeCloseTo(0.35);
    expect(qualityChances(20, cfg)).toEqual(qualityChances(200, cfg));
    expect(qualityChances(-5, cfg)).toEqual(qualityChances(1, cfg));
    const low = mulberry32(42), high = mulberry32(42);
    const ranks = { common: 0, fine: 1, superior: 2, exceptional: 3, superb: 4, legendary: 5 };
    let lowBetter = 0, highBetter = 0, exceptional = 0;
    for (let i = 0; i < 5_000; i++) {
      const l = rollQuality(low, 1, cfg), h = rollQuality(high, 20, cfg);
      expect(ranks[h]).toBeGreaterThanOrEqual(ranks[l]);
      if (l !== "common") lowBetter++;
      if (h !== "common") highBetter++;
      if (h === "exceptional") exceptional++;
    }
    expect(lowBetter / 5_000).toBeCloseTo(0.12, 1);
    expect(highBetter / 5_000).toBeCloseTo(0.65, 1);
    expect(exceptional / 5_000).toBeCloseTo(0.04, 2);
    expect(withConfig({ loot: { start: { fine: 0.2 } } }).loot.start.superior).toBe(0.02);
  });

  it("improves search tiers without changing locality or ignoring depleted pools", () => {
    const low = setup(1, scripted([13])), high = setup(20, scripted([13]));
    doSearch(low.s, low.a, {}, NOW);
    low.run("collect all");
    doSearch(high.s, high.a, {}, NOW);
    high.run("collect all");
    expect(low.s.countOf(low.a.id, "crackers")).toBe(1);
    expect(high.s.countOf(high.a.id, "knife")).toBe(1);
    expect(high.s.contents(high.a.id)[0]!.quality).toMatchObject({ tier: "fine", level: 20, source: "search" });
    expect(high.s.pools["tier:hard"]).toBe(0);
    doSearch(high.s, high.a, {}, NOW);
    high.run("collect all");
    expect(high.s.countOf(high.a.id, "knife")).toBe(1);
    expect(high.s.countOf(high.a.id, "crackers")).toBe(1);
    expect(high.s.countOf(high.a.id, "pistol")).toBe(0);
  });

  it("grades targeted finds and keeps resource stacks ordinary", () => {
    const { s, a } = setup(20, scripted([1]));
    a.stats!.wits = 60;
    doSearch(s, a, { target: { kind: "item", id: "knife" } }, NOW);
    handle(s, a.id, "collect all", { now: NOW, realNow: NOW });
    const knife = s.held(a.id).find((e) => e.template === "knife")!;
    expect(knife.quality!.tier).toBe("legendary");
    const scrap = s.give(a, "scrap", NOW, 4);
    gradeDiscovery(s, scrap, 20, "search");
    s.give(a, "scrap", NOW, 2);
    expect(scrap.quality).toBeUndefined();
    expect(scrap.item!.qty).toBe(6);
  });

  it("leaves one shared bonus on a raider corpse, using pre-reward party levels", () => {
    const { s, a, run } = setup(20, scripted([1]));
    const b = newPlayer(s, "Bo", NOW);
    login(s, b.id, NOW);
    b.player!.xp = 0;
    const raider = s.spawn("raider", { area: s.area.id }, NOW);
    delete raider.npc!.loot; // Old saved NPCs pick up the template's drop table.
    raider.attrs!.hitBy = { [b.id]: NOW };
    const possessions = s.contents(raider.id).map((e) => e.id);
    kill(s, raider, NOW, a);
    const corpse = s.get(`c${raider.id}`)!;
    const contents = s.contents(corpse.id);
    expect(contents).toHaveLength(possessions.length + 1);
    for (const id of possessions) expect(s.get(id)!.loc.in).toBe(corpse.id);
    const reward = contents.find((e) => e.quality?.source === "enemy")!;
    expect(reward.quality).toEqual({ tier: "legendary", source: "enemy", level: 10 });
    const xp = a.player!.xp;
    kill(s, raider, NOW, a);
    expect(s.contents(corpse.id)).toHaveLength(contents.length);
    expect(a.player!.xp).toBe(xp);
    const before = JSON.stringify(reward);
    run("look in corpse", b);
    expect(JSON.stringify(reward)).toBe(before);
    run("loot corpse", b);
    run("collect all", b);
    expect(s.get(reward.id)!.loc.in).toBe(b.id);
    expect(s.get(reward.id)!.quality!.level).toBe(10);
  });

  it.each(["uncredited", "owned", "starved"])("doesn't generate bonus loot for %s deaths", (kind) => {
    const { s, a } = setup(20, scripted([1]));
    const enemy = s.spawn("raider", { area: s.area.id }, NOW);
    if (kind === "owned") enemy.npc!.owner = a.name;
    const before = s.contents(enemy.id).length;
    kill(s, enemy, NOW, kind === "uncredited" ? undefined : a, kind === "starved" ? "starved" : "killed");
    expect(s.contents(`c${enemy.id}`)).toHaveLength(before);
    expect(s.contents(`c${enemy.id}`).some((e) => e.quality)).toBe(false);
  });
});

describe("persistent item grades", () => {
  it.each(["superb", "legendary"] as const)("applies %s bonuses to relevant stats once, and keeps the exact item usable and tradable", (tier) => {
    const { s, a, run, item } = setup(20);
    const grade = QUALITY[tier];
    const base = JSON.stringify(TEMPLATES);
    const common = item("knife");
    const knife = item("knife", tier), armor = item("leather_jacket", tier);
    const soup = item("canned_soup", tier), pack = item("backpack", tier);
    const bandage = item("bandage", tier), lighter = item("lighter", tier);
    expect(itemRatings(knife).damage).toBe(itemRatings(common).damage + grade.rank);
    expect(armor.armor!.soak).toBe(TEMPLATES.leather_jacket!.armor!.soak + grade.rank);
    expect(soup.food).toEqual({ nutrition: Math.round(25 * grade.scale), water: Math.round(25 * grade.scale), energy: Math.round(8 * grade.scale) });
    expect(pack.wearable!.carry).toBe(Math.ceil(TEMPLATES.backpack!.wearable!.carry * grade.scale));
    expect(pack.container!.capacity).toBe(Math.ceil(TEMPLATES.backpack!.container!.capacity * grade.scale));
    expect(lighter.durability).toBe(Math.ceil(TEMPLATES.lighter!.durability! * grade.scale));
    expect(itemRatings(bandage).healing).toBe(7 + grade.rank * 2);
    expect(knife.item!.value).toBeCloseTo(TEMPLATES.knife!.item!.value * grade.value);
    expect(run(`look ${tier} knife`)).toContain(`Quality: ${grade.label} (grade ${grade.rank + 1}/6)`);
    const row = panelView(s, a, NOW).items.find((i) => i.name === knife.name)!;
    expect(row.tags).toContain(grade.label);
    run(row.actions.find((act) => act.label === "Wield")!.cmd);
    expect(a.equipment!.weapon).toBe(knife.id);
    const snapshot = JSON.stringify(knife);
    applyQuality(knife, "legendary", 20, "search");
    expect(JSON.stringify(knife)).toBe(snapshot);
    expect(JSON.stringify(TEMPLATES)).toBe(base);
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    expect(priceFor(s, trader, "knife", "sell", knife)).toBeGreaterThan(priceFor(s, trader, "knife", "sell", common));
    run(`sell ${tier} knife for cash`);
    expect(s.get(knife.id)).toBeUndefined();
    expect(s.get(common.id)).toBe(common);
  });

  it.each(["superb", "legendary"] as const)("preserves %s through saves, area transfers, cooking and consumption", (tier) => {
    const { s, a, run, item } = setup(20);
    const fish = item("fish", tier);
    item("backpack"); run("wear backpack"); run(`stow ${tier} fish`);
    const dest = setup().s;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    expect(dest.get(fish.id)!.quality).toEqual(fish.quality);
    handle(dest, moved.id, `cook ${tier} fish`, { now: NOW, realNow: NOW });
    expect(dest.get(fish.id)).toBeUndefined();
    const cooked = dest.held(moved.id).find((e) => e.template === "cooked_fish")!;
    expect(cooked.quality).toEqual({ tier, source: "cooking", level: 20 });
    expect(cooked.food!.nutrition).toBe(Math.round(45 * QUALITY[tier].scale));
    moved.needs = { hunger: 90, thirst: 50, energy: 10 };
    handle(dest, moved.id, `eat ${tier} fish`, { now: NOW, realNow: NOW });
    expect(moved.needs.energy).toBe(10 + Math.round(16 * QUALITY[tier].scale));
    expect(dest.get(cooked.id)).toBeUndefined();
  });

  it("improves the relevant stats once without mutating templates", () => {
    const { s, item } = setup(20);
    const templates = JSON.stringify(TEMPLATES);
    const knife = item("knife", "superior");
    const armor = item("leather_jacket", "fine");
    const bandage = item("bandage", "exceptional");
    const soup = item("canned_soup", "superior");
    const pack = item("backpack", "superior");
    const lighter = item("lighter", "fine");
    expect(knife.weapon!.damage).toBe("1d4+3");
    expect(itemRatings(knife).damage).toBe(5.5);
    expect(armor.armor!.soak).toBe(TEMPLATES.leather_jacket!.armor!.soak + 1);
    expect(bandage.attrs!.heals).toBe("2d4+8");
    expect(itemRatings(bandage).healing).toBe(13);
    expect(soup.food).toEqual({ nutrition: 31, water: 31, energy: 10 });
    expect(pack.wearable!.carry).toBeGreaterThan(TEMPLATES.backpack!.wearable!.carry);
    expect(lighter.durability).toBe(44);
    const snapshot = JSON.stringify(knife);
    gradeDiscovery(s, knife, 200, "enemy");
    expect(JSON.stringify(knife)).toBe(snapshot);
    expect(JSON.stringify(TEMPLATES)).toBe(templates);
  });

  it("uses improved weapon damage in real attacks", () => {
    const hit = (tier: QualityTier) => {
      const { s, a, item } = setup(20, scripted([10]));
      const knife = item("knife", tier);
      a.equipment!.weapon = knife.id;
      a.stats!.str = 30;
      const target = s.spawn("survivor", { area: s.area.id }, NOW);
      target.stats!.hp = target.stats!.maxHp = 100;
      attack(s, a, target, NOW, { bonus: 20 });
      return 100 - target.stats!.hp;
    };
    expect(hit("exceptional")).toBeGreaterThan(hit("common"));
  });

  it("uses the selected food and shows actual benefits and effect risks", () => {
    const { s, a, run, item } = setup(20);
    const common = item("canned_soup"), superior = item("canned_soup", "superior");
    a.needs!.hunger = a.needs!.thirst = 80;
    expect(run("look superior soup")).toContain("Quality: Superior (grade 3/6)");
    expect(run("look superior soup")).toContain("restores 31 hunger");
    run("eat superior soup");
    expect(s.get(superior.id)).toBeUndefined();
    expect(s.get(common.id)).toBe(common);
    expect(a.needs!.hunger).toBe(49);
    expect(a.needs!.thirst).toBe(49);
    const raw = item("raw_meat", "exceptional");
    expect(itemRatings(raw).effects[0]!.chance).toBeCloseTo(0.165);
    expect(run("look exceptional meat")).toContain("sick (17% chance, debuff)");
    s.rng = { ...scripted([20]), next: () => 0.2 };
    run("eat exceptional meat");
    expect(hasStatus(a, "sick", NOW)).toBe(false);
  });

  it("selects better medical supplies and applies their healing without consuming another copy", () => {
    const { s, a, run, item } = setup(20, scripted([4]));
    const common = item("bandage"), rare = item("bandage", "exceptional");
    a.stats!.hp = 1;
    a.stats!.maxHp = 100;
    run("bandage");
    expect(a.stats!.hp).toBe(17);
    expect(s.get(rare.id)).toBeUndefined();
    expect(s.get(common.id)).toBe(common);
  });

  it("keeps inventory buttons distinct even when the better copy comes first", () => {
    const { s, a, run, item } = setup();
    const fine = item("canned_food", "fine"), common = item("canned_food");
    const rows = panelView(s, a, NOW).items;
    expect(rows).toHaveLength(2);
    const normal = rows.find((r) => r.name === common.name)!;
    run(normal.actions.find((x) => x.label === "Eat")!.cmd);
    expect(s.get(common.id)).toBeUndefined();
    expect(s.get(fine.id)).toBe(fine);
    expect(rows.find((r) => r.name === fine.name)!.tags).toContain("Fine");
  });

  it("uses the chosen bandage from the panel without substituting the best one", () => {
    const { s, a, run, item } = setup(20, scripted([4]));
    const fine = item("bandage", "fine"), common = item("bandage");
    a.stats!.hp = 1;
    a.stats!.maxHp = 100;
    const row = panelView(s, a, NOW).items.find((r) => r.name === common.name)!;
    run(row.actions.find((x) => x.label === "Bandage")!.cmd);
    expect(a.stats!.hp).toBe(11);
    expect(s.get(common.id)).toBeUndefined();
    expect(s.get(fine.id)).toBe(fine);
  });

  it("preserves grades across bags, area transfers, saves, and simple cooking", () => {
    const { s, a, run, item } = setup(20);
    const fish = item("fish", "superior");
    item("backpack");
    run("wear backpack");
    run("stow superior fish");
    const dest = setup().s;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(a.id))))!;
    expect(dest.get(fish.id)!.quality).toEqual(fish.quality);
    handle(dest, moved.id, "cook superior fish", { now: NOW, realNow: NOW });
    expect(dest.get(fish.id)).toBeUndefined();
    const cooked = dest.held(moved.id).find((e) => e.template === "cooked_fish")!;
    expect(cooked.quality).toEqual({ tier: "superior", source: "cooking", level: 20 });
    expect(cooked.food!.nutrition).toBe(56);
  });

  it("values and sells the selected grade, while new shop stock stays ordinary", () => {
    const { s, a, run, item } = setup();
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    const common = item("knife"), fine = item("knife", "fine");
    expect(priceFor(s, trader, "knife", "sell", fine)).toBeGreaterThan(priceFor(s, trader, "knife", "sell", common));
    expect(run("value fine knife")).toContain("fine kitchen knife");
    run("sell fine knife for cash");
    expect(s.get(fine.id)).toBeUndefined();
    expect(s.get(common.id)).toBe(common);
    s.give(a, "dollars", NOW, 1_000);
    run("buy knife with cash");
    expect(s.held(a.id).filter((e) => e.template === "knife").every((e) => qualityRank(e) === 0)).toBe(true);
  });

  it("consumes common ingredients first when a recipe asks for a template", () => {
    const { s, a, item } = setup();
    const fine = item("potato", "fine"), common = item("potato");
    expect(s.consume(a.id, "potato", 1)).toBe(true);
    expect(s.get(common.id)).toBeUndefined();
    expect(s.get(fine.id)).toBe(fine);
  });
});

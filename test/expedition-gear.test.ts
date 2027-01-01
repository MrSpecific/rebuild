import { YIELDS } from "../src/engine/materials";
import { describe, expect, it } from "vitest";
import { can } from "../src/engine/capabilities";
import { coldProtection, gearFor } from "../src/engine/carry";
import { npcTurn, defenseOf, attack } from "../src/engine/combat";
import { pickerTargets, repeatApplicable } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { advance, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { CLOTHING, EXPEDITION_GEAR, EXPEDITION_STOCK, EXPEDITION_RECIPES } from "../src/engine/expedition-gear";
import { lightHere } from "../src/engine/interact";
import { protectedPickup } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { advanceLamp, triggerFieldTrap } from "../src/engine/portable-gear";
import { applyQuality } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import { beginConcealment } from "../src/engine/stealth";
import { panelView } from "../src/engine/ui";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Depot", desc: "A dark depot.", region: "r", dark: true, outdoor: false, exits: [] },
    withConfig({ needs: { hungerPerHour: 0, thirstPerHour: 0 }, minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  me.equipment = {};
  const run = (line: string, now = NOW) => handle(s, me.id, line, { now, realNow: now });
  const text = (line: string, now = NOW) => run(line, now).messages.filter(m => Array.isArray(m.to) && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  return { s, me, run, text, give };
}

describe("expedition clothing, armor and materials", () => {
  it("layers clothes by slot, keeps bags usable, and removes their cold protection when taken off", () => {
    const { s, me, text, give } = setup(); s.area.dark = false;
    const base = s.capacity(me);
    const parka = give("winter_parka"); give("wool_sweater"); give("wool_beanie"); give("fleece_jacket");
    expect(coldProtection(s, me)).toBe(0);
    expect(text("wear winter parka")).toContain("Insulation: 3");
    text("wear wool sweater"); text("wear wool beanie");
    expect(coldProtection(s, me)).toBeCloseTo(0.825);
    expect(text("wear fleece jacket")).toContain("already wearing");
    expect(me.equipment!.gear!.outer).toBe(parka.id);
    expect(pickerTargets(s, me, NOW).wearable.some(o => o.fill.includes("fleece"))).toBe(false);
    expect(s.capacity(me)).toBe(base);
    give("backpack"); text("wear backpack");
    expect(s.capacity(me)).toBe(base + 14);
    const coin = give("dollars");
    expect(gearFor(s, me, coin)?.template).toBe("backpack");
    expect(text("inventory")).toContain("outer layer (worn; insulation 3)");
    text("remove winter parka");
    expect(coldProtection(s, me)).toBeCloseTo(0.375);
    expect(text("use fleece jacket")).toContain("You put on");
  });

  it("reduces only the cold-weather hunger penalty, and only for worn insulation", () => {
    function hunger(worn: boolean, cold: boolean) {
      const { s, me, text, give } = setup();
      s.area.outdoor = true; s.area.dark = false;
      s.config.needs.hungerPerHour = 4;
      s.weather = { condition: "clear", tempC: cold ? -10 : 15, windKph: 0, source: "test" };
      me.needs!.hunger = 0;
      give("winter_parka");
      if (worn) text("wear winter parka");
      advance(s, NOW + HOUR);
      return me.needs!.hunger;
    }
    expect(hunger(true, true)).toBeLessThan(hunger(false, true));
    expect(hunger(true, true)).toBeGreaterThan(hunger(true, false));
    expect(hunger(true, false)).toBe(hunger(false, false));
  });

  it("applies body armor protection and bulk alongside clothing", () => {
    function hit(armored: boolean) {
      const { s, me, give, text } = setup(); s.area.dark = false;
      me.stats!.hp = me.stats!.maxHp = 1000;
      give("wool_sweater"); text("wear wool sweater");
      if (armored) { give("plate_carrier"); text("wear plate carrier"); }
      const npc = s.spawn("raider", { area: s.area.id }, NOW);
      const out = attack(s, npc, me, NOW, { style: "bash" });
      return { damage: Number(out.events.find(e => e.type === "attack")!.data!.dmg), defense: defenseOf(s, me, NOW) };
    }
    const armor = hit(true), bare = hit(false);
    expect(armor.damage).toBeLessThan(bare.damage);
    expect(armor.defense).toBeLessThan(bare.defense);
  });

  it.each(EXPEDITION_RECIPES.map(r => [r.id, r] as const))("crafts %s with consumed components and retained tools", (_id, recipe) => {
    const { s, me, text, give } = setup(); s.area.dark = false;
    for (const id of recipe.uses) give(id);
    for (const tool of recipe.tools ?? []) give(tool === "blade" ? "knife" : tool === "hammer" ? "pipe" : tool === "repair" ? "repair_kit" : tool);
    const before = new Map(recipe.uses.map(id => [id, s.countOf(me.id, id)]));
    expect(text(`craft ${recipe.keywords[0]}`)).toContain("You make");
    expect(s.countOf(me.id, recipe.makes)).toBe(YIELDS[recipe.id] ?? 1);
    for (const [id, count] of before) expect(s.countOf(me.id, id)).toBe(count - recipe.uses.filter(i => i === id).length);
    for (const tool of recipe.tools ?? []) expect(s.countOf(me.id, tool === "blade" ? "knife" : tool === "hammer" ? "pipe" : tool === "repair" ? "repair_kit" : tool)).toBeGreaterThan(0);
  });

  it("crafts a portable wire snare from wire alone, then deploys it outdoors", () => {
    const { s, me, give, text } = setup(); s.area.dark = false;
    give("wire");
    expect(text("craft wire snare")).toContain("You make");
    expect(s.countOf(me.id, "wire")).toBe(0);
    expect(s.countOf(me.id, "snare_kit")).toBe(1);
    expect(s.here().some(e => e.template === "snare")).toBe(false);
    s.area.outdoor = true;
    expect(text("set snare")).toContain("You set the snare");
    expect(s.countOf(me.id, "snare_kit")).toBe(0);
    expect(s.here().find(e => e.template === "snare")?.attrs?.by).toBe(me.name);
  });

  it("does not consume partial recipe supplies and lets repair kits restore worn gear", () => {
    const { s, me, text, give } = setup(); s.area.dark = false;
    give("metal_plate");
    expect(text("craft scrap armor")).toContain("you need");
    expect(s.countOf(me.id, "metal_plate")).toBe(1);
    const armor = give("scrap_armor"); armor.attrs!.worn = 10;
    const kit = give("repair_kit");
    expect(text("repair scrap armor")).toContain("You patch up");
    expect(armor.attrs!.worn).toBeLessThan(10);
    expect(kit.attrs!.worn).toBeGreaterThan(0);
  });

  it("grades insulation and light runtime once without mutating catalog templates", () => {
    const { give } = setup();
    const before = structuredClone(EXPEDITION_GEAR);
    const coat = give("winter_parka"), light = give("led_flashlight");
    applyQuality(coat, "superb", 15, "search"); applyQuality(light, "superb", 15, "search");
    expect(coat.attrs!.insulation).toBeGreaterThan(3);
    expect(coat.wearable!.carry).toBe(0);
    expect(light.lamp!.hours).toBeGreaterThan(12);
    const hours = light.lamp!.hours;
    applyQuality(light, "superb", 15, "search");
    expect(light.lamp!.hours).toBe(hours);
    expect(EXPEDITION_GEAR).toEqual(before);
  });

  it("offers every new item in searches and adds saved trader wares without restoring depleted stock", () => {
    const { s } = setup();
    const finds = Object.values(FIND_TABLES).flatMap(t => [...t.easy, ...t.medium, ...t.hard]);
    const trader = s.spawn("scavenger", { area: s.area.id }, NOW);
    trader.attrs = { sells: ["rope"], stock: { rope: 0, winter_parka: 0 }, stockAt: NOW,
      pantryStockV1: true, refreshmentStockV1: true, beerSelectionV1: true, fieldStockV1: true, fieldStockV2: true, hygieneStockV1: true, firearmsStockV1: true, firearmsStockV2: true, tackleStockV1: true, packStockV1: true, usefulStockV1: true, preservationStockV1: true, quietStockV1: true, opticStockV1: true, opticStockV2: true, timepieceStockV1: true, instrumentStockV1: true, everydayStockV1: true, homesteadStockV1: true, homesteadStockV2: true, apothecaryStockV1: true, orchardStockV1: true, reedbankStockV1: true, outfittingStockV1: true, workshopStockV1: true, workshopStockV2: true, energyRefreshmentStockV1: true, energySnackStockV1: true, constructionStockV1: true };
    restock(s, trader, NOW); restock(s, trader, NOW);
    expect(trader.attrs.sells).toEqual(["rope", ...EXPEDITION_STOCK]);
    expect(trader.attrs.stock).toEqual({ rope: 0, winter_parka: 0 });
    for (const id of EXPEDITION_STOCK) expect(finds).toContain(id);
    for (const id of Object.keys(CLOTHING)) expect([...FIND_TABLES.general!.medium, ...FIND_TABLES.general!.hard]).toContain(id);
  });
});

describe("portable lights", () => {
  it("lights dark rooms, pauses charge when off, exhausts and refills without consuming the lamp", () => {
    const { s, me, give, text } = setup();
    const light = give("led_flashlight");
    expect(lightHere(s, NOW)).toBe(false);
    expect(text("light led flashlight")).toContain("turn on");
    expect(lightHere(s, NOW)).toBe(true);
    expect(text("douse led flashlight", NOW + 6 * HOUR)).toContain("50%");
    expect(lightHere(s, NOW + 6 * HOUR)).toBe(false);
    text("light led flashlight", NOW + 12 * HOUR);
    expect(light.lamp!.charge).toBe(50);
    advance(s, NOW + 18 * HOUR);
    expect(light.lamp).toMatchObject({ on: false, charge: 0 });
    expect(s.get(light.id)).toBe(light);
    expect(text("use led flashlight", NOW + 18 * HOUR)).toContain("empty");
    give("battery_cells", 2);
    expect(text("refill led flashlight", NOW + 18 * HOUR)).toContain("You refill");
    expect(s.countOf(me.id, "battery_cells")).toBe(1);
    text("refill led flashlight", NOW + 18 * HOUR);
    expect(s.countOf(me.id, "battery_cells")).toBe(1);
    expect(text("inspect led flashlight", NOW + 18 * HOUR)).toContain("100%");
  });

  it("requires ignition for oil lights and prevents refilling a lit lantern", () => {
    const { give, text, s, me } = setup();
    const lamp = give("oil_lantern"); give("lamp_oil", 2);
    expect(text("light oil lantern")).toContain("ignition source");
    const lighter = give("lighter");
    expect(text("light oil lantern")).toContain("turn on");
    expect(lighter.attrs!.worn).toBe(1);
    expect(can(lamp, "fire")).toBe(false);
    expect(can(lamp, "ignite")).toBe(false);
    expect(text("refill oil lantern", NOW + HOUR)).toContain("Put it out first");
    expect(s.countOf(me.id, "lamp_oil")).toBe(2);
    text("douse oil lantern", NOW + HOUR);
    expect(text("refill oil lantern", NOW + HOUR)).toContain("You refill");
    expect(s.countOf(me.id, "lamp_oil")).toBe(1);
  });

  it("persists charge through transfer, does not drain twice, and illuminates from worn bags or the ground", () => {
    const { give, text, s, me } = setup();
    const light = give("headlamp"); give("backpack"); text("wear backpack"); text("light headlamp"); text("put headlamp in backpack");
    expect(lightHere(s, NOW)).toBe(true);
    advanceLamp(s, light, NOW + HOUR); advanceLamp(s, light, NOW + HOUR);
    expect(light.lamp!.charge).toBe(90);
    const destination = new AreaState({ ...s.area, id: "other" }, withConfig());
    const arrived = destination.receive(JSON.parse(JSON.stringify(s.extract(me.id))))!;
    const moved = destination.get(light.id)!;
    advanceLamp(destination, moved, NOW + 2 * HOUR);
    expect(moved.lamp!.charge).toBe(80);
    expect(lightHere(destination, NOW + 2 * HOUR)).toBe(true);
    moved.loc = { area: destination.area.id };
    destination.remove(arrived.id);
    expect(lightHere(destination, NOW + 2 * HOUR)).toBe(true);
    expect(TEMPLATES.headlamp!.lamp!.charge).toBe(100);
  });

  it("offers useful item buttons and filters light/refill suggestions and repeat actions", () => {
    const { s, me, give, text } = setup();
    const light = give("headlamp"); give("wool_beanie");
    expect(panelView(s, me, NOW).items.find(i => i.name === light.name)!.actions.some(a => a.label === "Turn on")).toBe(true);
    expect(pickerTargets(s, me, NOW).lamps).toHaveLength(1);
    text("light headlamp");
    expect(pickerTargets(s, me, NOW).lamps).toHaveLength(0);
    expect(pickerTargets(s, me, NOW).litLamps).toHaveLength(1);
    expect(repeatApplicable(s, me, { line: "light headlamp", label: "light", area: s.area.id }, NOW)).toBe(false);
    text("wear headlamp");
    expect(text("wear wool beanie")).toContain("already wearing");
    expect(text("inventory")).not.toContain("0/0 inside");
  });

  it("keeps duplicate light buttons and filtered suggestions aimed at the right instance", () => {
    const { s, me, give, text } = setup();
    const first = give("led_flashlight"), second = give("led_flashlight");
    text("turn on led flashlight");
    expect(first.lamp!.on).toBe(true);
    const suggested = pickerTargets(s, me, NOW).lamps[0]!;
    expect(suggested.fill).toContain("second");
    text(`light ${suggested.fill}`);
    expect(second.lamp!.on).toBe(true);
    const views = panelView(s, me, NOW).items.filter(i => i.name === first.name);
    expect(views).toHaveLength(2);
    text(views[1]!.actions.find(a => a.label === "Turn off")!.cmd);
    expect(second.lamp!.on).toBe(false);
    expect(first.lamp!.on).toBe(true);
  });
});

describe("field traps", () => {
  it("stops a hostile NPC once, prevents picking up armed traps, and never triggers on players", () => {
    const { s, me, give, text } = setup(); s.area.dark = false;
    const trap = give("caltrops");
    expect(text("set caltrops")).toContain("You set");
    expect(text("get caltrops")).not.toContain("You take");
    expect(trap.loc.area).toBe(s.area.id);
    const npc = s.spawn("raider", { area: s.area.id }, NOW);
    npc.attrs = { ...npc.attrs, target: me.id };
    const before = me.stats!.hp;
    expect(triggerFieldTrap(s, me, npc, true, NOW)).toBeUndefined();
    const result = npcTurn(s, npc, NOW, NOW);
    expect(result.messages.some(m => plain(m.text).includes("caltrops"))).toBe(true);
    expect(me.stats!.hp).toBe(before);
    expect(hasStatus(npc, "knocked_down", NOW)).toBe(true);
    expect(s.get(trap.id)).toBeUndefined();
    expect(triggerFieldTrap(s, npc, me, true, NOW)).toBeUndefined();
  });

  it("limits deployment, denies safe-area traps, and lets the owner disarm and recover an unused trap", () => {
    const { s, me, give, text } = setup(); s.area.dark = false; s.area.safe = true;
    const trap = give("noise_trap"); give("caltrops");
    expect(text("set noise trap")).toContain("safe area");
    expect(trap.loc.in).toBe(me.id);
    s.area.safe = false;
    text("set noise trap");
    expect(text("set caltrops")).toContain("already have a trap");
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const denied = handle(s, other.id, "disarm noise trap", { now: NOW, realNow: NOW });
    expect(denied.messages.some(m => m.text.includes("Only the person"))).toBe(true);
    expect(pickerTargets(s, me, NOW).armedTraps).toHaveLength(1);
    expect(text("disarm noise trap")).toContain("You disarm");
    expect(protectedPickup(s, trap, NOW + 24 * HOUR)).toBe(true);
    text("get noise trap");
    expect(protectedPickup(s, trap, NOW)).toBe(false);
    expect(trap.loc.in).toBe(me.id);
    expect(trap.trap!.armed).toBeUndefined();
    expect(text("set noise trap")).toContain("recovering");
  });

  it("does not trigger against bystanders, unrelated targets or distant opponents, but protects party members", () => {
    const { s, me, give, text } = setup(); s.area.dark = false;
    const trap = give("caltrops"); text("set caltrops");
    const npc = s.spawn("raider", { area: s.area.id }, NOW);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    expect(triggerFieldTrap(s, npc, other, true, NOW)).toBeUndefined();
    expect(triggerFieldTrap(s, npc, me, false, NOW)).toBeUndefined();
    me.player!.group = other.player!.group = "friends";
    expect(triggerFieldTrap(s, npc, other, true, NOW)).toBeDefined();
    expect(s.get(trap.id)).toBeUndefined();
  });

  it("uses noise alarms to reveal and delay attackers, and deploys portable snares outdoors", () => {
    const { s, me, give, text } = setup(); s.area.dark = false;
    const trap = give("noise_trap"); text("set noise trap");
    const npc = s.spawn("raider", { area: s.area.id }, NOW);
    npc.attrs = { ...npc.attrs, target: me.id };
    beginConcealment(s, npc, "hiding", NOW);
    expect(npcTurn(s, npc, NOW, NOW).messages.some(m => m.text.includes("salvage alarm"))).toBe(true);
    expect(npc.concealment).toBeUndefined();
    expect(s.get(trap.id)).toBeUndefined();
    const snare = give("snare_kit");
    expect(text("set snare")).toContain("outdoors");
    expect(s.get(snare.id)).toBeDefined();
    s.area.outdoor = true;
    expect(text("set snare")).toContain("You set the snare");
    expect(s.get(snare.id)).toBeUndefined();
    const deployed = s.here().find(e => e.template === "snare")!;
    expect(deployed.attrs).toMatchObject({ by: me.name, setAt: NOW });
    give("snare_kit");
    expect(text("set snare")).toContain("already have a snare");
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../src/engine/content";
import { WARE_KINDS, wareIcon, wareKind } from "../src/engine/listing";
import "../src/world/world"; // the regions bring items of their own
import { panelView } from "../src/engine/ui";
import { itemHandling } from "../src/engine/item-handling";
import { lootView } from "../src/engine/loot";
import { tradeView } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { balance } from "../src/engine/currencies";
import { applyQuality } from "../src/engine/quality";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
// @ts-expect-error browser module
import { ACTION_ICONS, actionIcon } from "../public/action-icons.js";
// @ts-expect-error browser module
import { PanelGate, inventoryMatches, checkoutCommand, stackCopies, stackParts, stackSales, whereabouts, mainActions, listName, rowFacts, placesFor, moveCommand } from "../public/item-panels.js";
const NOW = 1020 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Test", desc: "A shop.", outdoor: false, region: "r", exits: [], safe: true }, withConfig({ money: { dailyDrift: 0 } }));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const i of s.held(me.id)) s.remove(i.id); me.equipment = {};
  const npc = s.spawn("scavenger", { area: s.area.id }, NOW);
  npc.attrs!.accepts = { usd: 1, scrap: 1 }; npc.attrs!.sells = ["bandage", "knife", "backpack"];
  const run = (line: string) => handle(s, me.id, line, { now: NOW, realNow: NOW });
  const text = (line: string) => run(line).messages.filter(m => Array.isArray(m.to) && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  const view = () => panelView(s, me, NOW);
  const item = (id: string) => view().items.find(i => i.id === id)!;
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  const shop = () => { const v = tradeView(s, me, NOW, NOW)!; if (v.kind !== "npc") throw new Error("Not NPC shop"); return v; };
  /** The command the panel sends to move these to a bag, or 'loose'. */
  const moving = (ids: string[], to: string, n?: number): string => moveCommand(placesFor(ids.map(item), view().items).find((p: any) => p.id === to), n);
  return { s, me, npc, run, text, view, item, give, shop, moving };
}

it("quotes the pre-checkout shop balance using the same bulk prices as settlement", () => {
  const { s, me, npc, give, run, shop } = setup();
  give("dollars", 1000); give("rope", 2); run("trade");
  npc.attrs!.stock = { ...(npc.attrs!.stock as Record<string, number> | undefined), knife: 10 };
  run("trade buy 3 knife"); run("trade sell rope"); run("trade sell rope");
  const quote = shop().money.find(m => m.id === "usd")!.amounts!, before = balance(s, me, "usd");
  expect(quote).toMatchObject({ have: before, npcCanCoverNet: true });
  expect(quote.buy).toBeGreaterThan(quote.sell);
  run("trade confirm with usd for usd");
  expect(balance(s, me, "usd")).toBe(before - quote.buy + quote.sell);
});

describe("inventory management controls", () => {
  it("targets duplicate items exactly and refuses missing IDs instead of matching another copy", () => {
    const { s, me, run, item, give } = setup();
    const first = give("knife"), second = give("knife");
    run(item(second.id).actions.find(a => a.label === "Wield")!.cmd);
    expect(me.equipment!.weapon).toBe(second.id);
    run(item(first.id).actions.find(a => a.label === "Drop")!.cmd);
    expect(first.loc.area).toBe(s.area.id);
    expect(second.loc.in).toBe(me.id);
    run(`drop #${first.id}`); expect(second.loc.in).toBe(me.id);
    expect(s.find(`#${first.id}`, [second])).toBeUndefined();
  });
  it("stows into a chosen bag and retrieves the same item without charging its weight twice", () => {
    const { s, me, run, item, give, moving } = setup();
    const pack = give("backpack"), bag = give("satchel"); run(`wear #${pack.id}`); run(`wear #${bag.id}`);
    const knife = give("knife");
    run(moving([knife.id], bag.id));
    expect(item(knife.id).location.id).toBe(bag.id);
    expect(item(bag.id).storage!.used).toBeGreaterThan(0);
    const weight = s.carried(me.id);
    me.stats!.str = -100; // already over capacity: moving within one's pack adds no weight
    run(item(knife.id).actions.find(a => a.label === "Retrieve")!.cmd);
    expect(knife.loc.in).toBe(me.id); expect(s.carried(me.id)).toBeCloseTo(weight);
  });
  it("retrieving a stack merges only into loose items, not back into another bag", () => {
    const { me, run, item, give } = setup();
    const bag = give("backpack"), satchel = give("satchel"); run(`wear #${bag.id}`); run(`wear #${satchel.id}`);
    const a = give("fasteners", 2); run(`put #${a.id} in #${bag.id}`);
    const b = give("fasteners", 3); run(`put #${b.id} in #${satchel.id}`);
    run(item(b.id).actions.find(a => a.label === "Retrieve")!.cmd);
    expect(b.loc.in).toBe(me.id); expect(b.item!.qty).toBe(3); expect(a.item!.qty).toBe(2);
  });
  it("shows contents of removed bags and lets the player retrieve them", () => {
    const { me, run, item, give } = setup();
    const bag = give("backpack"), food = give("canned_food"); run(`wear #${bag.id}`); run(`stow #${food.id}`); run(`remove #${bag.id}`);
    expect(item(food.id).location.id).toBe(bag.id);
    // Still theirs to use where it is, as well as to take out.
    expect(item(food.id).actions.map(a => a.label)).toEqual(expect.arrayContaining(["Eat", "Retrieve"]));
    run(item(food.id).actions.find(a => a.label === "Retrieve")!.cmd); expect(food.loc.in).toBe(me.id);
  });
  it("filters storage choices by fit, space and equipment and keeps gear in use out of bulk stow", () => {
    const { me, run, item, give } = setup();
    const bag = give("holster"), food = give("canned_food"); run(`wear #${bag.id}`);
    expect(item(food.id).fits).toEqual([]); expect(item(food.id).actions.some(a => a.label === "Stow")).toBe(false);
    const pack = give("backpack"), knife = give("knife"); run(`wear #${pack.id}`); me.equipment!.offhand = knife.id;
    expect(item(knife.id).slot).toBe("Offhand"); run("stow all"); expect(knife.loc.in).toBe(me.id);
    run(item(knife.id).actions.find(a => a.label === "Put away")!.cmd); expect(me.equipment!.offhand).toBeUndefined();
  });
  it("distinguishes duplicate bags and hides unavailable shopkeepers", () => {
    const { s, npc, item, give, view, run, moving } = setup();
    const first = give("backpack"), second = give("backpack"), knife = give("knife");
    expect(item(first.id).name).not.toBe(item(second.id).name);
    expect(item(knife.id).fits).toEqual([first.id, second.id]);
    run(moving([knife.id], second.id));
    expect(item(knife.id).location.name).toBe(item(second.id).name);
    expect(view().shop).toBeDefined(); npc.conditions = { unconsciousUntil: NOW + HOUR };
    expect(view().shop).toBeUndefined(); s.remove(npc.id); expect(view().shop).toBeUndefined();
  });
  it("filters items by equipment, bag and text", () => {
    const { item, give, run } = setup(); const bag = give("backpack"), knife = give("knife"); run(`wear #${bag.id}`); run(`stow #${knife.id}`);
    expect(inventoryMatches(item(bag.id), "equipped", "backpack")).toBe(true);
    expect(inventoryMatches(item(knife.id), bag.id, "knife")).toBe(true);
    expect(inventoryMatches(item(knife.id), "loose", "")).toBe(false);
  });
});

describe("shop management controls", () => {
  it("opens the shop from list and lists all sellable instances, including beyond forty", () => {
    const { run, shop, give } = setup(); for (let n = 0; n < 45; n++) give("knife");
    run("list"); expect(shop().yours).toHaveLength(45); expect(new Set(shop().yours.map(i => i.id)).size).toBe(45);
  });
  it("sells the selected graded copy for its own value and preserves the other copy", () => {
    const { s, me, run, give, shop } = setup(); const normal = give("knife"), selected = give("knife"); applyQuality(selected, "superb", 10, "search");
    run("trade"); const values = shop().yours;
    expect(values.find(i => i.id === selected.id)!.offer).not.toBe(values.find(i => i.id === normal.id)!.offer);
    run(`trade sell #${selected.id}`); run("trade confirm for scrap");
    expect(s.get(selected.id)).toBeUndefined(); expect(s.get(normal.id)).toBeDefined(); expect(balance(s, me, "scrap")).toBeGreaterThan(0);
  });
  it("requires explicit currencies, uses only those choices, and does not repeat a completed checkout", () => {
    const { s, me, run, text, give, shop } = setup(); give("dollars", 1000); give("scrap", 100); const knife = give("knife");
    run("trade"); run(`trade sell #${knife.id}`); run("trade buy #bandage");
    expect(checkoutCommand(shop(), "", "scrap")).toBeUndefined(); expect(text("trade confirm")).toContain("Choose how to pay");
    expect(s.get(knife.id)).toBeDefined(); const cash = balance(s, me, "usd"), scrap = balance(s, me, "scrap");
    run(checkoutCommand(shop(), "scrap", "scrap")!);
    expect(balance(s, me, "usd")).toBe(cash); expect(balance(s, me, "scrap")).not.toBe(scrap);
    expect(s.countOf(me.id, "bandage")).toBe(1); run("trade confirm with scrap for scrap"); expect(s.countOf(me.id, "bandage")).toBe(1);
  });
  it("rejects invalid currencies before selling anything and retains unaffordable purchases", () => {
    const { s, me, run, text, give, shop } = setup(); const knife = give("knife"); run("trade"); run(`trade sell #${knife.id}`);
    expect(text("trade confirm for nonsense")).toContain("accepted currencies"); expect(s.get(knife.id)).toBeDefined();
    run("trade clear"); run("trade buy #backpack"); run("trade confirm with usd"); expect(shop().buyCount).toBe(1); expect(s.countOf(me.id, "backpack")).toBe(0);
  });
  it("revalidates filled containers at checkout and keeps selected stacks to one sold unit", () => {
    const { s, me, run, text, give } = setup(); const bag = give("backpack"); run("trade"); run(`trade sell #${bag.id}`);
    const knife = give("knife"); run(`put #${knife.id} in #${bag.id}`);
    expect(text("trade confirm for usd")).toContain("no longer empty"); expect(s.get(bag.id)).toBeDefined();
    run("trade clear"); const stack = give("fasteners", 3); run(`trade sell #${stack.id}`); run("trade confirm for usd"); expect(stack.item!.qty).toBe(2); expect(s.countOf(me.id, "fasteners")).toBe(2);
  });
});

describe("panel request gate", () => {
  it("prevents double taps, stale reconnect actions and offline sends", () => {
    const gate = new PanelGate(), sent: string[] = []; const send = (cmd: string) => { sent.push(cmd); return true; };
    expect(gate.run(send, "stow all")).toBe(false); gate.connection(true); expect(gate.run(send, "stow all")).toBe(false);
    gate.update(); expect(gate.run(send, "stow all")).toBe(true); expect(gate.run(send, "stow all")).toBe(false);
    gate.update(); gate.connection(false); gate.connection(true); expect(gate.run(send, "stow all")).toBe(false);
    gate.update(); expect(gate.run(send, "stow all")).toBe(true); expect(sent).toHaveLength(2);
  });
});

describe("kinds of item", () => {
  it("sorts the pack by kind, with an icon for each and a count per kind", () => {
    const { run, give, view, item } = setup();
    const knife = give("knife"), gun = give("pistol"), jacket = give("leather_jacket"), scarf = give("wool_scarf"), pills = give("aspirin");
    expect([knife, gun, jacket, scarf, pills].map((i) => item(i.id).kind)).toEqual(["weapons", "weapons", "armor", "clothing", "medicine"]);
    expect(item(gun.id).icon).not.toBe(item(knife.id).icon);
    expect(view().kinds.map((k) => [k.id, k.count])).toEqual([["weapons", 2], ["armor", 1], ["clothing", 1], ["medicine", 1]]);
    expect(inventoryMatches(item(knife.id), "all", "", "weapons")).toBe(true);
    expect(inventoryMatches(item(scarf.id), "all", "", "weapons")).toBe(false);
    run(`wield #${knife.id}`);
    expect(inventoryMatches(item(knife.id), "all", "", "equipped")).toBe(true);
    expect(inventoryMatches(item(gun.id), "all", "", "equipped")).toBe(false);
  });

  it("gives every item a kind and an icon the page can draw, and lets a template choose its own", () => {
    const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
    for (const [id, tpl] of Object.entries(TEMPLATES).filter(([, t]) => t.kind === "item"))
      expect(page.includes(`id="i-${wareIcon(id)}"`), `${id} (${tpl.name}): ${wareIcon(id)}`).toBe(true);
    expect(wareKind("ammo_9mm")).toBe("ammo");
    expect(wareKind("rag")).toBe("materials");
    expect(wareKind("sleeping_bag")).toBe("outdoors");
    expect(wareKind("new_thing", { name: "a thing", weapon: { damage: "1d4" }, attrs: { category: "tools" } })).toBe("tools");
    // Things made up during play have only their own data to go on.
    expect(wareKind(undefined, { name: "a sharpened spoon", weapon: { damage: "1d3" } })).toBe("weapons");
  });

  it("tells things of the same kind apart by icon, made-up things included", () => {
    const icons = (...ids: string[]) => ids.map((id) => wareIcon(id));
    expect(icons("knife", "pdx_fire_axe", "spear", "crowbar", "claw_hammer", "nail_bat")).toEqual(["knife", "axe", "spear", "crowbar", "hammer", "club"]);
    expect(icons("pistol", "sw_686", "ruger_1022", "remington_870", "pdx_compound_bow", "pdx_crossbow")).toEqual(["gun", "revolver", "rifle", "shotgun", "bow", "crossbow"]);
    expect(icons("ammo_9mm", "ammo_12g", "pdx_arrow")).toEqual(["ammo", "shell", "arrow"]);
    expect(icons("canned_soup", "bean_stew", "carrot", "carrot_seeds", "root_beer", "lager")).toEqual(["can", "bowl", "carrot", "seeds", "soda", "beer"]);
    expect(wareIcon(undefined, { name: "a flint-headed hatchet", weapon: { damage: "1d4" } })).toBe("axe");
    expect(wareIcon(undefined, { name: "a sharpened spoon", weapon: { damage: "1d3", styles: ["stab"] } })).toBe("knife");
  });

  it("only names icons the page has, each drawn once", () => {
    const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
    const source = readFileSync(new URL("../src/engine/listing.ts", import.meta.url), "utf8");
    for (const k of WARE_KINDS) expect(page).toContain(`id="i-${k.icon}"`);
    const drawn = [...page.matchAll(/<symbol id="i-([\w-]+)"/g)].map((m) => m[1]!);
    expect(new Set(drawn).size).toBe(drawn.length);
    const named = [...source.slice(source.indexOf("const ICON_WORDS")).matchAll(/\["([\w-]+)", \/|\? "([\w-]+)"/g)].map((m) => (m[1] ?? m[2])!);
    expect(named.length).toBeGreaterThan(100);
    expect(named.filter((n) => !drawn.includes(n))).toEqual([]);
  });

  it("gives every action on an item, and every way of fighting, its own picture", () => {
    const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
    const { s, view, give, run } = setup(), missing = new Set<string>();
    give("backpack"); give("canvas_duffel"); // somewhere to stow things
    for (const [id, t] of Object.entries(TEMPLATES)) {
      if (t.kind !== "item" || t.attrs?.fixed) continue;
      const item = give(id); if (!item) continue;
      for (const on of ["", `wear #${item.id}`, `wield #${item.id}`]) {
        if (on && !(on.startsWith("wear") ? item.armor || item.wearable : item.weapon)) continue;
        if (on) run(on);
        for (const a of view().items.find((r: any) => r.id === item.id)?.actions ?? []) if (!actionIcon(a.cmd, a.label)) missing.add(`${a.label}: ${a.cmd}`);
      }
      s.remove(item.id);
    }
    expect([...missing]).toEqual([]);
    for (const cmd of ["wait", "wake", "stand"]) expect(actionIcon(cmd)).toBeTruthy();
    expect(actionIcon("toString")).toBeUndefined();
    expect(ACTION_ICONS.filter((n: string) => !page.includes(`<symbol id="i-${n}"`))).toEqual([]);
  });

  it("lists one kind, or a word, from the text command, bags included", () => {
    const { run, text, give } = setup();
    const pack = give("backpack"), knife = give("knife"); give("aspirin"); run(`wear #${pack.id}`); run(`put #${knife.id} in #${pack.id}`);
    expect(text("inventory weapons")).toMatch(/Weapons\n {2}.*knife.* \(in .*backpack\)/);
    expect(text("i meds")).not.toContain("knife");
    expect(text("i radios")).toContain("no radios");
    expect(text("i knife")).toContain("knife");
    expect(text("inventory")).toMatch(/Medicine +\S/);
  });

  it("puts copies on one row and keeps what differs apart", () => {
    const { run, view, give } = setup();
    give("water_bottle"); give("water_bottle"); const a = give("knife"); give("knife"); run(`wield #${a.id}`);
    const rows = stackCopies(view().items);
    expect(rows.filter((r: any) => r.kind === "drinks").map((r: any) => r.count)).toEqual([2]);
    expect(rows.filter((r: any) => r.kind === "weapons")).toHaveLength(2);
    const labels = (list: string[]) => mainActions(list.map((label) => ({ label }))).map((x: any) => x.label);
    expect(labels(["Bandage", "Inspect", "Stow", "Drop", "Value"])).toEqual(["Bandage"]);
    expect(labels(["Inspect", "Drop", "Value"])).toEqual([]);
  });

  it("stacks copies that differ in grade, how full they are, or where they are, and can still tell them apart", () => {
    const { run, view, give, text } = setup();
    const pack = give("backpack"); run(`wear #${pack.id}`);
    const [a, b, c] = [give("canned_food"), give("canned_food"), give("canned_food")];
    applyQuality(b, "fine", 1, "search"); run(`put #${c.id} in #${pack.id}`);
    const row = stackCopies(view().items).find((r: any) => r.kind === "food");
    expect(row).toMatchObject({ id: a.id, count: 3, name: TEMPLATES.canned_food!.name });
    expect(whereabouts(row)).toBe("1 in canvas backpack");
    expect(stackParts(row).map((p: any) => [p.count, p.stack.note])).toEqual([[1, ""], [1, ""], [1, "Fine"]]);
    expect(stackCopies(view().items, (i: any) => i.location.id).filter((r: any) => r.kind === "food")).toHaveLength(2);
    expect(text("inventory")).toContain(`${TEMPLATES.canned_food!.name} (x2)`);
  });

  it("adds up bundles kept in different places", () => {
    const { run, view, give } = setup();
    const pack = give("backpack"); run(`wear #${pack.id}`);
    const nails = give("fasteners", 3); run(`put #${nails.id} in #${pack.id}`); give("fasteners", 2);
    expect(stackCopies(view().items).find((r: any) => r.kind === "materials")).toMatchObject({ count: 5 });
  });

  it("uses what's already open first, and keeps a finer weapon apart from a plain one", () => {
    const { view, give } = setup();
    const full = give("canteen"), open = give("canteen"); full.portions!.remaining = full.portions!.total; open.portions!.remaining = 1;
    expect(stackCopies(view().items).find((r: any) => r.kind === "drinks").id).toBe(open.id);
    give("knife"); applyQuality(give("knife"), "superb", 1, "search");
    const knives = stackCopies(view().items).filter((r: any) => r.kind === "weapons");
    expect(knives).toHaveLength(2);
    expect(knives.map((k: any) => k.grade?.label)).toEqual(["Superb", undefined]); // the better one first
  });

  it("lays the pack out by kind, the most useful first, and not by 'a', 'an' or 'the'", () => {
    const { view, give } = setup();
    for (const id of ["scrap_armor", "wool_scarf", "aspirin", "knife", "ibuprofen", "pistol", "hide_vest", "bandage", "wool_beanie", "crowbar"]) give(id);
    const ids = view().items.map((i) => i.stack.key.split("|")[0]);
    expect(ids).toEqual(["pistol", "crowbar", "knife", "scrap_armor", "hide_vest", "wool_beanie", "wool_scarf", "bandage", "ibuprofen", "aspirin"]);
  });

  it("sells from a stack one at a time", () => {
    const { run, give, shop } = setup();
    give("knife"); give("knife"); run("trade");
    const row = () => stackSales(shop().yours).find((r: any) => r.kind === "weapons");
    expect(row()).toMatchObject({ count: 2, inCart: 0 });
    run(`trade sell #${row().copies[0].id}`);
    expect(row()).toMatchObject({ count: 2, inCart: 1 });
  });
});

describe("what a row says", () => {
  it("names things without the article, and leaves out what goes without saying", () => {
    expect(listName("a pair of wool gloves")).toBe("Pair of wool gloves");
    const { give, item } = setup();
    const gun = give("pistol"), canteen = give("canteen");
    expect(rowFacts(item(gun.id))).toEqual(["1.2 weight", "1-handed", "ranged weapon"]);
    gun.attrs = { ...gun.attrs, worn: 10 };
    expect(rowFacts(item(gun.id))[0]).toMatch(/uses left$/);
    expect(rowFacts(item(canteen.id), item(canteen.id).stack.note).join()).not.toContain("servings");
  });
  it("lets you inspect what you're holding in the dark, but not the room", () => {
    const { s, text, give } = setup();
    s.area.tags = []; s.area.outdoor = false; s.area.dark = true;
    const knife = give("knife");
    expect(text(`inspect #${knife.id}`)).toContain("kitchen knife");
    expect(text("inspect scavenger")).toContain("too dark");
  });
});


describe("hand requirements across item displays", () => {
  it.each([
    ["knife", 1], ["pistol", 1], ["patrol_baton", 1], ["pipe", 2],
    ["quarterstaff", 2], ["recurve_bow", 2], ["hunting_crossbow", 2], ["ruger_1022", 2],
  ] as const)("shows the hand requirement for %s in the pack and descriptions", (id, hands) => {
    const { give, item, text } = setup();
    const gear = give(id), row = item(gear.id);
    expect(row.handling).toMatchObject({ hands, label: `${hands}-handed`, icon: hands === 1 ? "hand-one" : "hands-two" });
    expect(row.tags).toContain(`${hands}-handed`);
    expect(inventoryMatches(row, "all", `${hands}-handed`)).toBe(true);
    expect(text(`look #${gear.id}`)).toContain(row.handling!.description);
    expect(text(`inspect #catalog:${id}`)).toContain(row.handling!.description);
  });

  it("uses actual overrides and separates otherwise identical copies with different hand requirements", () => {
    const { give, item, view } = setup();
    const one = give("knife"), two = give("knife");
    one.item!.weight = 4; one.weapon!.twoHanded = false;
    two.weapon!.twoHanded = true;
    expect(item(one.id).handling!.hands).toBe(1);
    expect(item(two.id).handling!.hands).toBe(2);
    expect(stackCopies(view().items)).toHaveLength(2);
    expect(item(give("bandage").id).handling).toBeUndefined();
    expect(item(give("combat_helmet").id).handling).toBeUndefined();
    expect(item(give("riot_shield").id).handling).toMatchObject({ hands: 1, label: "Off hand" });
  });

  it("shows requirements when buying, selling, and choosing ground loot", () => {
    const { s, me, npc, give, shop, run } = setup();
    npc.attrs!.sells = ["knife", "quarterstaff", "riot_shield"];
    const knife = give("knife"); knife.weapon!.twoHanded = true;
    run("trade");
    expect(shop().stock.find(i => i.id === "knife")!.handling!.hands).toBe(1);
    expect(shop().stock.find(i => i.id === "quarterstaff")!.handling!.hands).toBe(2);
    expect(shop().stock.find(i => i.id === "riot_shield")!.handling!.label).toBe("Off hand");
    expect(shop().yours.find(i => i.id === knife.id)!.handling!.hands).toBe(2);
    run("trade close");
    const staff = s.spawn("quarterstaff", { area: s.area.id }, NOW);
    run("take");
    const found = lootView(s, me)!.items.find(i => i.id === staff.id)!;
    expect(found.handling!.hands).toBe(2);
    expect(found.description).toContain(found.handling!.description);
  });

  it("keeps hand information on both sides of player trades", () => {
    const { s, me, give, run } = setup();
    const bo = newPlayer(s, "Bo", NOW); login(s, bo.id, NOW);
    const staff = give("quarterstaff");
    run("trade Bo"); handle(s, bo.id, "trade Ash", { now: NOW, realNow: NOW });
    run(`trade offer #${staff.id}`);
    const mine = tradeView(s, me, NOW, NOW), theirs = tradeView(s, bo, NOW, NOW);
    expect(mine?.kind).toBe("player"); expect(theirs?.kind).toBe("player");
    if (mine?.kind !== "player" || theirs?.kind !== "player") throw new Error("Missing trade");
    expect(mine.mine.find(i => i.id === staff.id)!.handling!.hands).toBe(2);
    expect(theirs.theirs.find(i => i.id === staff.id)!.handling!.hands).toBe(2);
  });

  it("provides drawable hand symbols for every weapon and shield in the catalog", () => {
    const page = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
    for (const [id, tpl] of Object.entries(TEMPLATES)) {
      if (tpl.kind !== "item" || !tpl.weapon && tpl.wearable?.slot !== "shield") continue;
      const handling = itemHandling({ ...tpl, template: id })!;
      expect(page, id).toContain(`id="i-${handling.icon}"`);
    }
  });
});

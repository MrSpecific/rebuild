import { describe, expect, it } from "vitest";
import { coldProtection } from "../src/engine/carry";
import { pickerTargets, verbTargets } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { COOKING_RECIPES, TEMPLATES } from "../src/engine/content";
import { balance, CURRENCIES } from "../src/engine/currencies";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { serviceProviders } from "../src/engine/npc-services";
import { powerThreshold } from "../src/engine/progression";
import { applyQuality } from "../src/engine/quality";
import { onAssault } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { addStatus, hasStatus } from "../src/engine/statuses";
import type { Outcome } from "../src/engine/types";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(template = "salvage_mechanic") {
  const s = new AreaState({ id: "workshop", name: "Workshop", desc: "A workshop.", region: "r", outdoor: false, tags: ["lit"], exits: [] },
    withConfig({ money: { dailyDrift: 0 }, health: { regenPerHour: 0 }, minds: { enabled: false } }), scripted([20]));
  initArea(s, NOW);
  const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const item of s.held(me.id)) s.remove(item.id);
  me.equipment = {};
  const npc = s.spawn(template, { area: s.area.id }, NOW, { name: TEMPLATES[template]!.name });
  (npc.attrs ??= {}).accepts = { usd: 1, ammo: 1, scrap: 1 };
  s.give(me, "dollars", NOW, 1000); s.give(me, "scrap", NOW, 100); s.give(me, "ammo_9mm", NOW, 100);
  const text = (out: Outcome) => out.messages.filter(m => Array.isArray(m.to) && m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  const run = (line: string, realNow = NOW) => text(handle(s, me.id, line, { now: NOW, realNow }));
  const pick = (shown: string, label: string) => {
    const row = shown.split("\n").find(line => /^\s*\d+\)/.test(line) && line.includes(label));
    expect(row, shown).toBeDefined(); return run(/^\s*(\d+)\)/.exec(row!)![1]!);
  };
  const wallet = () => Object.fromEntries(Object.keys(CURRENCIES).map(id => [id, balance(s, me, id)]));
  const give = (id: string, qty = 1) => s.give(me, id, NOW, qty);
  const worn = (id = "pipe") => { const item = give(id); (item.attrs ??= {}).worn = 10; return item; };
  const paymentCommand = () => (me.attrs!.menu as { options: string[] }).options[0]!;
  return { s, me, npc, run, pick, wallet, give, worn, paymentCommand };
}

describe("NPC service menus and payment", () => {
  it.each(["dollars", "9mm rounds", "scrap"])("repairs through tap-friendly menus using only the chosen %s", currency => {
    const { s, me, run, pick, wallet, worn, paymentCommand } = setup();
    const item = worn(), before = wallet();
    const targets = pick(run("services"), "Repair equipment");
    const quote = pick(targets, item.name), replay = paymentCommand();
    expect(item.attrs!.worn).toBe(10); expect(wallet()).toEqual(before);
    const label = currency === "dollars" ? "Pay $" : currency;
    expect(pick(quote, label)).toContain("completes the work");
    expect(item.attrs!.worn).toBe(0);
    const after = wallet(), selected = currency === "dollars" ? "usd" : currency === "scrap" ? "scrap" : "ammo";
    expect(after[selected]).toBeLessThan(before[selected]!);
    for (const id of Object.keys(before).filter(id => id !== selected)) expect(after[id]).toBe(before[id]);
    expect(run(replay)).toContain("quote is no longer available"); expect(wallet()).toEqual(after);
    expect(s.get(item.id)).toBe(item); expect(me.attrs!.serviceQuote).toBeUndefined();
  });

  it("does not fall back to other money or consume materials on an unaffordable request", () => {
    const { s, me, run, wallet, worn } = setup(); const item = worn();
    s.consume(me.id, "dollars", balance(s, me, "usd")); const before = wallet();
    expect(run("service repair pipe with cash")).toContain("you have $0");
    expect(wallet()).toEqual(before); expect(item.attrs!.worn).toBe(10);
    run("service repair pipe"); run("cancel"); expect(wallet()).toEqual(before);
  });

  it.each(["cancel", "look"])("discards a quote after %s, including a saved payment command", command => {
    const { run, wallet, worn, paymentCommand } = setup(); const item = worn(), before = wallet();
    run("service repair pipe"); const payment = paymentCommand(); run(command);
    expect(run(payment)).toContain("quote is no longer available");
    expect(wallet()).toEqual(before); expect(item.attrs!.worn).toBe(10);
  });

  it("restores a pending quote after reload but does not honor it from another area", () => {
    const { s, me, run, worn, paymentCommand } = setup(); const item = worn();
    run("service repair pipe"); const command = paymentCommand();
    const loaded = new AreaState(structuredClone(s.area), s.config, scripted([20]));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    for (const e of s.entities.values()) loaded.entities.set(e.id, JSON.parse(JSON.stringify(e)));
    const result = handle(loaded, me.id, command, { now: NOW, realNow: NOW });
    expect(result.messages.some(m => m.text.includes("completes the work"))).toBe(true);
    expect(loaded.get(item.id)!.attrs!.worn).toBe(0);
    // The original quote has not been used, but transferring its owner invalidates its area.
    const dest = new AreaState({ ...s.area, id: "elsewhere" }, s.config, scripted([20]));
    dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))));
    const blocked = handle(dest, me.id, command, { now: NOW, realNow: NOW });
    expect(blocked.messages.some(m => m.text.includes("quote is no longer available"))).toBe(true);
    expect(dest.get(item.id)!.attrs!.worn).toBe(10);
  });

  it("asks again if a quoted price changes, and rejects expired quotes", () => {
    const { s, run, wallet, worn, paymentCommand } = setup(); const item = worn();
    run("service repair pipe"); const command = paymentCommand(), before = wallet();
    s.worldFlags["currency:usd"] = 0.5;
    expect(run(command)).toContain("nothing spent yet");
    expect(item.attrs!.worn).toBe(10); expect(wallet()).toEqual(before);
    const fresh = paymentCommand();
    expect(run(fresh, NOW + 120_001)).toContain("quote is no longer available");
    expect(wallet()).toEqual(before);
  });

  it("discounts work for a trusted customer without granting the same discount to strangers", () => {
    const { s, me, npc, run, worn } = setup(); worn();
    const amount = (text: string) => Number(/Pay \$(\d+)/.exec(text)![1]);
    const neutral = amount(run("service repair pipe"));
    npc.npc!.mind = { mood: 0, fear: 0, hunger: 0, boredom: 0, relationships: {
      [me.id]: { name: me.name, kind: "player", opinion: 50, lastSeenAt: NOW, memories: [] },
    } };
    expect(amount(run("service repair pipe"))).toBeLessThan(neutral);
    const other = newPlayer(s, "Bo", NOW); login(s, other.id, NOW);
    const pipe = s.give(other, "pipe", NOW); (pipe.attrs ??= {}).worn = 10;
    const quote = handle(s, other.id, "service repair pipe", { now: NOW, realNow: NOW });
    expect(amount(quote.messages.map(m => plain(m.text)).join("\n"))).toBe(neutral);
  });

  it("keeps selected item and specialist identities across ambiguous names and pagination", () => {
    const { s, me, run, pick, worn, wallet, paymentCommand } = setup();
    const items = Array.from({ length: 8 }, () => worn());
    const menu = run("service repair pipe"); expect(menu).toContain("Which one?");
    expect(wallet().usd).toBe(1000);
    const next = pick(menu, "Next page"); expect(next).toContain("page 2/2");
    pick(next, items[6]!.name); const command = paymentCommand();
    s.remove(items[6]!.id);
    const before = wallet(); expect(run(command)).toContain("no longer in your inventory");
    expect(items.filter(i => s.get(i.id)).every(i => i.attrs!.worn === 10)).toBe(true); expect(wallet()).toEqual(before);
    const other = s.spawn("salvage_mechanic", { area: s.area.id }, NOW);
    expect(run("service repair pipe")).toContain("Choose a specialist");
    expect(me.attrs!.menu).toBeDefined(); expect(other).toBeDefined();
  });
});

describe("specialist results", () => {
  it("repairs worn-bag equipment without altering its grade, ammunition or templates", () => {
    const { s, me, run, give, worn } = setup(); const item = worn("glock_19");
    applyQuality(item, "superb", 20, "search");
    const snapshot = JSON.stringify(TEMPLATES.glock_19), quality = structuredClone(item.quality), damage = item.weapon!.damage;
    const pack = give("backpack"); me.equipment!.gear = { back: pack.id }; item.loc = { in: pack.id };
    const ammo = s.countOf(me.id, "ammo_9mm");
    expect(run("service repair glock 19 with cash")).toContain("full durability");
    expect(item.attrs!.worn).toBe(0); expect(item.quality).toEqual(quality); expect(item.weapon!.damage).toBe(damage);
    expect(item.loc.in).toBe(pack.id); expect(s.countOf(me.id, "ammo_9mm")).toBe(ammo);
    expect(JSON.stringify(TEMPLATES.glock_19)).toBe(snapshot);
  });

  it("pads clothing and armor once, persists the benefit, and shows it on inspection", () => {
    const { s, me, run, give, wallet } = setup("itinerant_tailor");
    const coat = give("winter_parka"), vest = give("padded_vest"); run("wear parka");
    const protection = coldProtection(s, me), soak = vest.armor!.soak;
    expect(run("service reinforce parka with scrap")).toContain("+1 insulation");
    expect(coldProtection(s, me)).toBeCloseTo(protection + 0.15);
    expect(run("service reinforce vest with cash")).toContain("+1 damage absorption");
    expect(vest.armor!.soak).toBe(soak + 1);
    const before = wallet(); expect(run(`service reinforce #${coat.id} with cash`)).toContain("already been reinforced");
    expect(wallet()).toEqual(before); expect(run("inspect parka")).toContain("Tailor padding");
    const dest = new AreaState({ ...s.area, id: "elsewhere" }, s.config);
    dest.receive(JSON.parse(JSON.stringify(s.extract(me.id))));
    expect(dest.get(coat.id)!.attrs!.serviceReinforced).toBe(true);
    expect(dest.get(vest.id)!.armor!.soak).toBe(soak + 1);
  });

  it("a tailor repairs apparel but cannot repair guns, refill lighters, or pad bags", () => {
    const { run, give, worn, wallet } = setup("itinerant_tailor");
    worn("leather_jacket"); const gun = worn("glock_19"), lighter = worn("zippo_lighter"), bag = give("backpack");
    expect(run("service repair jacket with cash")).toContain("completes the work");
    const before = wallet();
    for (const [service, item] of [["repair", gun], ["repair", lighter], ["reinforce", bag]] as const) {
      expect(run(`service ${service} #${item.id} with cash`)).toContain("doesn't need or support");
    }
    expect(wallet()).toEqual(before);
  });

  it("mechanical repairs do not replenish consumable supplies", () => {
    const { run, worn, wallet } = setup();
    for (const id of ["lighter", "zippo_lighter", "duct_tape", "repair_kit", "gun_oil"]) {
      const item = worn(id), before = wallet();
      expect(run(`service repair #${item.id} with cash`)).toContain("doesn't need or support");
      expect(item.attrs!.worn).toBe(10); expect(wallet()).toEqual(before);
    }
  });

  it("cooks all existing multi-ingredient recipes using the NPC's skill and only the player's supplies", () => {
    for (const recipe of COOKING_RECIPES) {
      const { s, me, npc, run, give, wallet } = setup("camp_cook");
      const pack = give("backpack"); me.equipment!.gear = { back: pack.id };
      for (const id of recipe.uses) give(id).loc = { in: pack.id };
      const skill = JSON.stringify(me.skills), npcFood = s.countOf(npc.id, "bean_stew"), before = wallet();
      expect(run(`service cook ${recipe.keywords[0]}`)).toContain("nothing spent yet"); expect(wallet()).toEqual(before);
      expect(run(`service cook ${recipe.keywords[0]} with cash`)).toContain(`${recipe.servings * (TEMPLATES[recipe.makes]!.portions?.total ?? 1)} servings`);
      expect(s.countOf(me.id, recipe.makes)).toBe(recipe.servings);
      expect(s.held(me.id).find(i => i.template === recipe.makes)!.food!.nutrition).toBeGreaterThan(TEMPLATES[recipe.makes]!.food!.nutrition);
      expect(JSON.stringify(me.skills)).toBe(skill); expect(s.countOf(npc.id, "bean_stew")).toBe(npcFood);
    }
  });

  it("does not take ground ingredients or partially consume a batch, and respects remaining portions", () => {
    const { s, me, run, give, wallet } = setup("camp_cook");
    const beans = give("canned_food"), water = give("water_bottle"); s.spawn("potato", { area: s.area.id }, NOW);
    const before = wallet(); expect(run("service cook bean stew with cash")).toContain("missing ingredients");
    expect(s.get(beans.id)).toBe(beans); expect(s.get(water.id)).toBe(water); expect(wallet()).toEqual(before);
    const butter = give("peanut_butter");
    // Portion-bearing ingredients may be supplied by world authors as well as catalog templates.
    butter.portions = { total: 4, remaining: 3, emptyWeight: 0.03, keepEmpty: true };
    const remaining = butter.portions.remaining; give("crackers");
    expect(run("service cook oat cakes with cash")).toContain("completes the work");
    expect(butter.portions!.remaining).toBe(remaining - 1); expect(s.countOf(me.id, "peanut_oat_cakes")).toBe(2);
  });

  it("rechecks meal ingredients and funds after a quote without spending either prematurely", () => {
    const { s, me, run, give, wallet, paymentCommand } = setup("camp_cook");
    const beans = give("canned_food"), potato = give("potato"), water = give("water_bottle");
    run("service cook bean stew"); const command = paymentCommand(), before = wallet(); s.remove(potato.id);
    expect(run(command)).toContain("missing ingredients"); expect(wallet()).toEqual(before);
    expect(s.get(beans.id)).toBe(beans); expect(s.get(water.id)).toBe(water);
    give("potato"); s.consume(me.id, "dollars", balance(s, me, "usd"));
    expect(run("service cook bean stew with cash")).toContain("you have $0");
    expect(s.get(beans.id)).toBe(beans); expect(s.get(water.id)).toBe(water); expect(s.countOf(me.id, "potato")).toBe(1);
  });

  it.each(["field_medic", "herbalist"])("%s treats injuries, stops bleeding, and leaves unrelated conditions alone", template => {
    const { s, me, npc, run, wallet } = setup(template);
    npc.skills = { medicine: { xp: powerThreshold(s, 6) } };
    me.stats!.hp = 1; me.conditions = { bleeding: { since: NOW, until: NOW + HOUR, perMinute: 1 } };
    addStatus(s, me, "sick", NOW); addStatus(s, me, "poisoned", NOW);
    expect(run("service treat with cash")).toContain("Restore 18 HP and stop bleeding");
    expect(me.stats!.hp).toBe(19); expect(me.conditions.bleeding).toBeUndefined();
    expect(hasStatus(me, "sick", NOW)).toBe(true); expect(hasStatus(me, "poisoned", NOW)).toBe(true);
    me.stats!.hp = me.stats!.maxHp; const before = wallet();
    expect(run("service treat with cash")).toContain("no wounds"); expect(wallet()).toEqual(before);
  });

  it("recharges radios and electric lights without changing settings, replacing items, or refueling oil lamps", () => {
    const { s, run, give, wallet } = setup("radio_tinker");
    const radio = give("gmrs_radio"), lamp = give("headlamp"), oil = give("oil_lantern");
    radio.radio!.charge = 10; radio.radio!.channel = 3; radio.radio!.on = false;
    lamp.lamp!.charge = 25; lamp.lamp!.on = true; lamp.lamp!.updatedAt = NOW;
    oil.lamp!.charge = 20;
    for (const item of [radio, lamp]) expect(run(`service recharge #${item.id} with cash`)).toContain("100%");
    expect(radio.radio).toMatchObject({ charge: 100, channel: 3, on: false });
    expect(lamp.lamp).toMatchObject({ charge: 100, on: true, updatedAt: NOW }); expect(s.get(lamp.id)).toBe(lamp);
    const before = wallet(); expect(run(`service recharge #${oil.id} with cash`)).toContain("doesn't need or support");
    expect(run(`service recharge #${radio.id} with cash`)).toContain("doesn't need or support"); expect(wallet()).toEqual(before);
  });
});

describe("service availability and discovery", () => {
  it.each(["gone", "dead", "asleep", "bound", "stunned", "hostile", "fighting", "hidden", "item gone"])("rejects a pending purchase when %s", reason => {
    const { s, me, npc, run, wallet, worn, paymentCommand } = setup(); const item = worn();
    run("service repair pipe"); const command = paymentCommand(), before = wallet();
    if (reason === "gone") s.remove(npc.id);
    if (reason === "dead") npc.conditions = { dead: true };
    if (reason === "asleep") npc.conditions = { unconsciousUntil: NOW + HOUR };
    if (reason === "bound") npc.conditions = { bound: true };
    if (reason === "stunned") npc.conditions = { stunnedUntil: NOW + HOUR };
    if (reason === "hostile") onAssault(s, npc, me, NOW);
    if (reason === "fighting") { const raider = s.spawn("raider", { area: s.area.id }, NOW); (raider.attrs ??= {}).target = me.id; }
    if (reason === "hidden") npc.concealment = { mode: "hiding", score: 100, area: s.area.id, until: NOW + HOUR, observers: {} };
    if (reason === "item gone") s.remove(item.id);
    expect(run(command)).not.toContain("completes the work"); expect(wallet()).toEqual(before); expect(item.attrs!.worn).toBe(10);
  });

  it("discovers services through talk, inspect, list, help and relevant autocomplete, including saved NPCs", () => {
    const { s, me, npc, run, worn } = setup(); const item = worn(); delete npc.attrs!.services;
    expect(run("talk mechanic")).toContain("What work do you do?");
    expect(run("inspect mechanic")).toContain("Services:");
    expect(run("list")).toContain("Services:");
    expect(run("help services")).toContain("specialists");
    expect(run("ask mechanic about services")).toContain("Repair equipment");
    expect(verbTargets().service).toBe("serviceOptions");
    expect(pickerTargets(s, me, NOW).serviceProviders).toHaveLength(1);
    expect(pickerTargets(s, me, NOW).serviceOptions.some(o => o.fill.includes("pipe"))).toBe(true);
    item.attrs!.worn = 0;
    expect(pickerTargets(s, me, NOW).serviceOptions).toEqual([]);
    onAssault(s, npc, me, NOW);
    expect(serviceProviders(s, me, NOW)).toEqual([]);
    expect(pickerTargets(s, me, NOW).serviceOptions).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { RECIPES, TEMPLATES } from "../src/engine/content";
import { restock } from "../src/engine/economy";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { hasFire } from "../src/engine/commands";
import { GEAR, setCanteen } from "../src/engine/gear-uses";
import { lightHere } from "../src/engine/interact";
import { protectedPickup } from "../src/engine/loot";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { FIND_TABLES } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { addStatus, hasStatus } from "../src/engine/statuses";
import type { AreaDef, Entity, HostRequest } from "../src/engine/types";
import { panelView } from "../src/engine/ui";
import { PLACED_GEAR, USEFUL_GEAR, USEFUL_STOCK } from "../src/engine/useful-gear";

const NOW = 1_000 * HOUR + 12 * HOUR;

function place(more: Partial<AreaDef> = {}, rolls: number[] = [20], opts: Parameters<typeof withConfig>[0] = {}) {
  const area: AreaDef = { id: "spot", name: "Spot", desc: "A spot.", outdoor: true, region: "pdx", tags: ["lit"], scenery: [],
    exits: [{ dir: "north", to: "next" }, { dir: "in", to: "inside" }], ...more };
  const s = new AreaState(area, withConfig(opts), scripted(rolls));
  s.weather = { condition: "clear", tempC: 18, windKph: 0, source: "test" };
  initArea(s, NOW);
  for (const e of s.here()) s.remove(e.id);
  const join = (name: string) => {
    const p = newPlayer(s, name, NOW);
    login(s, p.id, NOW);
    for (const i of s.contents(p.id)) s.remove(i.id);
    return p;
  };
  const a = join("Ana");
  let now = NOW, host: HostRequest[] = [], went: string[] = [];
  const run = (line: string, actor = a) => {
    now += 10_000;
    const out = handle(s, actor.id, line, { now, realNow: now });
    host = out.host;
    went = out.transfers.map((t) => t.entity);
    return out.messages.filter((m) => m.to === "room" ? !m.except?.includes(actor.id) : m.to.includes(actor.id)).map((m) => plain(m.text)).join("\n");
  };
  const give = (tpl: string, n = 1, p = a) => s.give(p, tpl, now, n);
  const has = (tpl: string, p = a) => s.countOf(p.id, tpl);
  const wait = (hours: number) => { now += hours * HOUR; for (const p of s.onlinePlayers()) p.updatedAt = Math.max(p.updatedAt, now - HOUR); return tick(s, now, now); };
  const ground = (tpl: string) => s.here().find((e) => e.template === tpl);
  return { s, a, run, join, give, has, wait, ground, host: () => host, went: () => went, now: () => now };
}
const wet = { condition: "rain", tempC: 12, windKph: 5, source: "test" } as const;

describe("clean water", () => {
  it("fills a canteen from the river, treats it, and drinks it down to an empty one worth keeping", () => {
    const g = place({ tags: ["lit", "water"] });
    const c = g.give("canteen");
    setCanteen(g.s, c, 0, false);
    expect(g.run("fill canteen")).toContain("weak tea");
    expect(c.portions!.remaining).toBe(3);
    expect(c.name).toContain("cloudy");
    expect(g.run("fill canteen")).toContain("full already");
    const tablets = g.give("purification_tablets");
    expect(g.run("use purification tablets")).toContain("fizzes");
    expect(tablets.portions!.remaining).toBe(5);
    expect(c.attrs!.effects).toBeUndefined();
    expect(g.run("purify water")).toContain("no dirty water");
    expect(tablets.portions!.remaining).toBe(5);
    g.a.needs!.thirst = 100;
    for (let i = 0; i < 3; i++) g.run("drink canteen");
    expect(g.a.needs!.thirst).toBeLessThan(1);
    expect(c.portions!.remaining).toBe(0);
    expect(c.item!.weight).toBeCloseTo(0.24);
    expect(c.item!.value).toBe(14);
    expect(g.run("drink canteen")).toContain("empty");
  });
  it("cloudy water can make you ill, and the canteen forgets it once empty", () => {
    const g = place({}, [1]);
    g.s.rng.next = () => 0;
    const c = g.give("canteen");
    setCanteen(g.s, c, 1, true);
    g.a.needs!.thirst = 50;
    g.run("drink canteen");
    expect(hasStatus(g.a, "sick", g.now())).toBe(true);
    expect(c.name).toBe("a steel canteen");
    expect(c.attrs!.effects).toBeUndefined();
  });
  it("boils murky bottles, with a pot and a fire", () => {
    const g = place();
    g.give("murky_water", 3);
    expect(g.run("boil water")).toContain("nothing to boil it in");
    g.give("cooking_pot");
    expect(g.run("boil water")).toContain("no fire");
    g.s.spawn("campfire", { area: "spot" }, g.now());
    g.run("boil water");
    expect([g.has("murky_water"), g.has("water_bottle")]).toEqual([0, 3]);
  });
  it("fills a rain barrel only while it rains, and never past the brim", () => {
    const g = place();
    for (const [t, n] of [["plank", 2], ["tarp", 1], ["nails", 1], ["claw_hammer", 1]] as const) g.give(t, n);
    g.run("build rain barrel");
    expect(g.ground("rain_barrel")).toBeDefined();
    g.wait(5);
    expect(g.run("look")).toContain("dry");
    g.s.weather = wet;
    g.wait(40);
    expect(g.ground("rain_barrel")!.attrs!.water).toBe(GEAR.barrelHolds);
    const c = g.give("canteen");
    setCanteen(g.s, c, 0, false);
    g.run("fill canteen");
    expect(c.portions!.remaining).toBe(3);
    expect(c.name).toBe("a steel canteen");
    g.a.needs!.thirst = 60;
    g.run("drink from the barrel");
    expect(g.a.needs!.thirst).toBeLessThan(25);
    g.give("empty_plastic_bottle");
    g.run("fill bottle");
    expect(g.has("water_bottle")).toBe(1);
    expect(Number(g.ground("rain_barrel")!.attrs!.water)).toBeGreaterThanOrEqual(7);
  });
});

describe("growing food", () => {
  it("grows from seed, faster when watered, and gives seed back", () => {
    const g = place();
    g.s.rng.next = () => 0;
    const planter = g.s.spawn("planter", { area: "spot" }, g.now());
    planter.attrs!.by = "Ana";
    g.give("tomato_seeds", 2);
    g.give("murky_water", 2);
    expect(g.run("plant tomato seeds")).toContain("knuckle deep");
    expect(g.has("tomato_seeds")).toBe(1);
    expect(g.run("plant seeds")).toContain("growing there already");
    expect(g.run("harvest tomatoes")).toContain("isn't ready");
    g.run("water the plants");
    expect(g.run("water plants")).toContain("all the water it can use");
    g.wait(12);
    g.run("water tomatoes");
    g.wait(12);
    const crop = planter.attrs!.crop as { grown: number };
    expect(crop.grown).toBeGreaterThan(46);
    expect(crop.grown).toBeLessThan(49);
    g.wait(14);
    expect(g.run("look")).toContain("heavy with tomatoes");
    expect(g.run("harvest tomatoes")).toContain("5 good ones");
    expect([g.has("tomato"), g.has("tomato_seeds")]).toEqual([5, 2]);
    expect(planter.attrs!.crop).toBeUndefined();
  });
  it("leaves other people's crops alone until they're clearly abandoned", () => {
    const g = place();
    const bo = g.join("Bo");
    g.s.spawn("planter", { area: "spot" }, g.now());
    g.give("corn_seeds");
    g.run("sow corn");
    g.wait(70);
    expect(g.run("pick corn", bo)).toContain("their supper");
    g.wait(GEAR.abandonedHours + 1);
    g.run("pick corn", bo);
    expect(g.has("corn", bo)).toBe(3);
  });
  it("needs a bed of earth, and doesn't claim ordinary words", () => {
    const g = place();
    g.give("corn_seeds");
    expect(g.run("plant corn seeds")).toContain("bed of earth");
    expect(g.has("corn_seeds")).toBe(1);
    g.s.spawn("rabbit", { area: "spot" }, g.now());
    expect(g.run("harvest rabbit")).not.toContain("planted that");
  });
});

describe("camping", () => {
  it("pitches a tent for shelter and packs it away again", () => {
    const g = place();
    g.give("tent");
    expect(g.run("pitch tent")).toContain("you have a house");
    expect(g.has("tent")).toBe(0);
    const bo = g.join("Bo");
    expect(g.run("take tent", bo)).toContain("Ana's");
    g.run("pack up the tent");
    expect(g.has("tent")).toBe(1);
    expect(g.ground("pitched_tent")).toBeUndefined();
  });
  it("won't pitch one indoors", () => {
    const g = place({ outdoor: false });
    g.give("tent");
    g.run("use tent");
    expect(g.has("tent")).toBe(1);
  });
  it("lights a stove to cook on, burns its fuel, and goes out when picked up", () => {
    const g = place();
    g.s.weather = wet;
    const st = g.give("camp_stove");
    expect(g.run("light stove")).toContain("nothing to put in it");
    g.give("lamp_oil");
    expect(g.run("light stove")).toContain("nothing to light it with");
    expect(g.has("lamp_oil")).toBe(1);
    g.give("lighter");
    g.run("light stove");
    expect(protectedPickup(g.s, st, g.now())).toBe(true);
    expect(g.has("lamp_oil")).toBe(0);
    expect(hasFire(g.s)).toBe(true);
    g.give("fish");
    g.run("cook fish");
    expect(g.has("cooked_fish")).toBe(1);
    g.wait(0.5);
    g.run("get stove");
    expect(protectedPickup(g.s, st, g.now())).toBe(false);
    g.wait(0.1);
    expect(hasFire(g.s)).toBe(false);
    expect(st.name).toBe("a folding camp stove");
    g.run("light stove"); // what's left in the burner
    expect(hasFire(g.s)).toBe(true);
    g.wait(2);
    expect(hasFire(g.s)).toBe(false);
  });
});

describe("medicine and things to wear", () => {
  it("cures poison with charcoal, and saves it otherwise", () => {
    const g = place();
    const tin = g.give("charcoal_tablets");
    g.run("use charcoal tablets");
    expect(tin.portions!.remaining).toBe(4);
    addStatus(g.s, g.a, "poisoned", g.now());
    g.run("eat activated charcoal");
    expect(hasStatus(g.a, "poisoned", g.now())).toBe(false);
    expect(tin.portions!.remaining).toBe(3);
  });
  it("gets several bandagings out of a first aid kit", () => {
    const g = place({}, [4]);
    const kit = g.give("first_aid_kit");
    g.a.stats!.hp = 3;
    g.run("use first aid kit");
    g.run("bandage me");
    expect(g.a.stats!.hp).toBeGreaterThan(12);
    expect(kit.portions!.remaining).toBe(3);
  });
  it("keeps smoke out, sun off, and footsteps quiet, but only when worn", () => {
    const g = place();
    g.give("respirator");
    expect(addStatus(g.s, g.a, "smoke", g.now())).toBe(true);
    delete g.a.statuses;
    g.run("wear respirator");
    expect(addStatus(g.s, g.a, "smoke", g.now())).toBe(false);
    const bare = place(), hat = place();
    hat.give("sun_hat");
    hat.run("wear sun hat");
    for (const x of [bare, hat]) { x.s.weather = { ...x.s.weather!, tempC: 38 }; x.run("look"); x.a.needs!.thirst = 10; x.s.now = x.now(); x.a.updatedAt = x.now(); tick(x.s, x.now() + 5 * HOUR, x.now()); }
    expect(hat.a.needs!.thirst).toBeLessThan(bare.a.needs!.thirst);
    const quiet = place({}, [10]), loud = place({}, [10]);
    quiet.give("ghillie_cloak"); quiet.run("wear cloak"); quiet.run("hide"); loud.run("hide");
    expect(quiet.a.concealment!.score - loud.a.concealment!.score).toBe(3);
  });
});

describe("tools", () => {
  it("looks further through binoculars, in the open and in clear weather", () => {
    const g = place();
    g.give("binoculars");
    g.run("look through binoculars");
    expect(g.host()).toContainEqual({ type: "lookout", player: "Ana", areas: [{ id: "next", dir: "north" }], glass: true });
    g.s.weather = { ...g.s.weather!, condition: "fog" };
    expect(g.run("use binoculars")).toBe("Fog, but closer.");
    expect(g.host().some((h) => h.type === "lookout")).toBe(false);
  });
  it("charges radios and lamps from what the panel has soaked up", () => {
    const g = place();
    g.give("solar_charger");
    expect(g.run("use solar charger")).toContain("nothing the leads will fit");
    const lamp = g.give("led_flashlight");
    lamp.lamp!.charge = 10;
    g.run("charge flashlight");
    expect(lamp.lamp!.charge).toBe(60);
    expect(g.run("charge flashlight")).toContain("daylight and time");
    g.wait(10);
    g.run("use solar charger");
    expect(lamp.lamp!.charge).toBe(100);
  });
  it("fills a fish trap over hours, and gives trap and catch back", () => {
    const g = place({ tags: ["lit", "water"] });
    g.s.rng.next = () => 0;
    g.give("fish_trap");
    g.run("set fish trap");
    expect(g.has("fish_trap")).toBe(0);
    g.wait(100);
    const trap = g.ground("fish_basket")!;
    expect(g.s.contents(trap.id).length).toBe(GEAR.fishMax);
    g.run("get fish from fish trap");
    expect(g.has("fish")).toBeGreaterThan(0);
    g.run("dismantle fish trap");
    expect(g.has("fish_trap")).toBe(1);
  });
});

describe("getting out of trouble", () => {
  const raider = (g: ReturnType<typeof place>): Entity => {
    const r = g.s.spawn("raider", { area: "spot" }, g.now());
    r.attrs!.target = g.a.id;
    return r;
  };
  it("vanishes in smoke", () => {
    const g = place({ tags: ["lit"] }, [10]);
    const r = raider(g);
    g.give("smoke_canister");
    g.run("throw smoke canister at raider");
    expect(r.attrs!.target).toBeUndefined();
    expect(g.a.concealment!.score).toBeGreaterThanOrEqual(GEAR.smokeScore);
    expect(g.has("smoke_canister")).toBe(0);
    tick(g.s, g.now() + 20_000, g.now() + 20_000);
    expect(r.attrs!.target).toBeUndefined();
  });
  it("scatters animals, not people, with firecrackers", () => {
    const g = place();
    const dog = g.s.spawn("feral_dog", { area: "spot" }, g.now()), r = raider(g);
    dog.attrs!.target = g.a.id;
    g.give("firecrackers");
    expect(g.run("light firecrackers")).toContain("nothing to light them with");
    g.give("matches");
    g.run("light firecrackers");
    expect(g.went()).toContain(dog.id);
    expect(g.went()).not.toContain(r.id);
    expect(dog.attrs!.target).toBeUndefined();
  });
  it("stops one attacker with pepper spray, never a player who hasn't agreed", () => {
    const g = place();
    const bo = g.join("Bo"), r = raider(g);
    const can = g.give("pepper_spray");
    g.run("spray bo with pepper spray");
    expect(bo.conditions?.stunnedUntil).toBeUndefined();
    expect(can.portions!.remaining).toBe(3);
    g.run("use pepper spray");
    expect(r.conditions!.stunnedUntil).toBeGreaterThan(g.now());
    expect(can.portions!.remaining).toBe(2);
    expect(place({ safe: true }).run("spray wall")).toBeDefined();
  });
  it("lights the dark with a flare, for a while", () => {
    const g = place({ outdoor: false, dark: true, tags: [] });
    g.give("road_flare");
    expect(lightHere(g.s, g.now())).toBe(false);
    g.run("strike flare");
    expect(lightHere(g.s, g.now())).toBe(true);
    g.wait(GEAR.flareHours + 0.1);
    expect(lightHere(g.s, g.now())).toBe(false);
    expect(g.has("road_flare")).toBe(0);
  });
});

describe("company", () => {
  it("heartens everyone in earshot, but not over and over", () => {
    const g = place();
    const bo = g.join("Bo");
    g.give("harmonica");
    g.run("play harmonica");
    expect(hasStatus(bo, "heartened", g.now())).toBe(true);
    delete bo.statuses;
    g.run("play a tune on the harmonica");
    expect(hasStatus(bo, "heartened", g.now())).toBe(false);
  });
});

describe("the catalog", () => {
  it("can all be found or bought, and nothing that's built is", () => {
    const finds = Object.values(FIND_TABLES).flatMap((t) => [...t.easy, ...t.medium, ...t.hard]);
    const g = place();
    const trader = g.s.spawn("scavenger", { area: "spot" }, NOW);
    trader.attrs = { ...trader.attrs, sells: ["rope"] };
    restock(g.s, trader, NOW); restock(g.s, trader, NOW);
    for (const id of USEFUL_STOCK) {
      expect(finds, id).toContain(id);
      expect(trader.attrs!.sells, id).toContain(id);
    }
    for (const id of Object.keys(PLACED_GEAR)) expect(finds).not.toContain(id);
    for (const r of RECIPES) for (const id of [...r.uses, r.makes]) expect(TEMPLATES[id], id).toBeDefined();
  });
  it("describes things without telling you what to type", () => {
    for (const t of [...Object.values(USEFUL_GEAR), ...Object.values(PLACED_GEAR)]) expect(t.desc).not.toMatch(/'[a-z]+ [a-z]+'/);
  });
  it("gives every button in the pack a command that works on that very item", () => {
    for (const id of USEFUL_STOCK) {
      const g = place({ tags: ["lit", "water"] });
      const i = g.give(id);
      if (id === "canteen") setCanteen(g.s, i, 0, false);
      for (const a of panelView(g.s, g.a, g.now()).items.find((x) => x.id === i.id)!.actions) {
        if (a.label === "Drop") continue;
        const said = g.run(a.cmd);
        expect(said, `${id}: ${a.cmd}`).not.toMatch(/aren't carrying|don't have|don't know|not sure how|don't see/i);
        if (!g.s.get(i.id)) break;
      }
    }
  });
});

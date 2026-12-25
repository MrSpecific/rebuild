import { describe, expect, it } from "vitest";
import { advanceBleeding, clotChance } from "../src/engine/bleeding";
import { attack } from "../src/engine/combat";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { advance, handle, login, newPlayer } from "../src/engine/engine";
import { setCanteen } from "../src/engine/gear-uses";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { findsOf } from "../src/engine/scavenge";
import { AreaState, Out } from "../src/engine/state";
import { addStatus, hasStatus, healingStopped, statusView } from "../src/engine/statuses";
import type { Entity, Outcome } from "../src/engine/types";
import { panelView } from "../src/engine/ui";
import { allAreas, getArea } from "../src/world/world";

const NOW = 1_000 * HOUR;
const text = (out: Outcome) => out.messages.map(m => plain(m.text)).join("\n");
const hp = (e: Entity) => e.stats!.hp + (e.stats!.hpCarry ?? 0);
function setup() {
  const s = new AreaState(structuredClone(getArea("camp_bunker")!), withConfig({ needs: { hungerPerHour: 0, thirstPerHour: 0 } }), scripted([20]));
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW);
  login(s, p.id, NOW);
  p.stats!.hp = 20;
  p.needs = { hunger: 40, thirst: 30, energy: 100 };
  const run = (line: string, now = NOW) => handle(s, p.id, line, { now, realNow: now });
  const wound = () => {
    p.conditions = { bleeding: { since: NOW, until: NOW + 60 * MINUTE, perMinute: 0.5 } };
  };
  return { s, p, run, wound };
}

describe("persistent bleeding", () => {
  it("keeps damaging after a fight and area transfer, even with healing buffs", () => {
    const { s, p, wound } = setup();
    wound();
    addStatus(s, p, "well_fed", NOW);
    addStatus(s, p, "mending", NOW);
    const dest = new AreaState(structuredClone(getArea("camp_square")!), s.config, scripted([20]));
    dest.initialized = true;
    const moved = dest.receive(JSON.parse(JSON.stringify(s.extract(p.id))))!;
    advance(dest, NOW + 10 * MINUTE);
    expect(hp(moved)).toBe(15);
    expect(moved.conditions!.bleeding).toBeDefined();
    expect(healingStopped(moved, NOW + 10 * MINUTE)).toBe(true);
    expect(panelView(dest, moved, NOW + 10 * MINUTE).recovering).not.toContain("hp");
  });

  it("gives healthy, fed and hydrated players better natural clotting odds", () => {
    const { s, p, wound } = setup();
    wound(); p.stats!.hp = 3; p.needs!.hunger = 95; p.needs!.thirst = 95;
    const low = clotChance(s, p, NOW);
    p.stats!.hp = p.stats!.maxHp;
    const healthy = clotChance(s, p, NOW);
    expect(healthy).toBeGreaterThan(low);
    p.needs!.hunger = 0;
    const fed = clotChance(s, p, NOW);
    expect(fed).toBeGreaterThan(healthy);
    p.needs!.thirst = 0;
    const hydrated = clotChance(s, p, NOW);
    expect(hydrated).toBeGreaterThan(fed);
    addStatus(s, p, "well_fed", NOW);
    expect(clotChance(s, p, NOW)).toBeGreaterThan(hydrated);
    expect(clotChance(s, p, NOW)).toBeLessThanOrEqual(1);
  });

  it("rolls at fixed intervals, not once per command, and persists the next check", () => {
    const { s, p, wound, run } = setup();
    wound();
    let rolls = 0;
    s.rng.next = () => { rolls++; return 0.99; };
    for (let i = 0; i < 20; i++) run("inventory");
    expect(rolls).toBe(0);
    advanceBleeding(s, p, NOW, NOW + 15 * MINUTE, new Out());
    expect(rolls).toBe(3);
    expect(p.conditions!.bleeding!.nextClotAt).toBe(NOW + 20 * MINUTE);
    const after = hp(p);
    advanceBleeding(s, p, NOW, NOW + 15 * MINUTE, new Out());
    expect(rolls).toBe(3);
    expect(hp(p)).toBe(after);
  });

  it("accounts for the same damage in one catch-up or many small steps", () => {
    const one = setup(), many = setup(); one.wound(); many.wound();
    advanceBleeding(one.s, one.p, NOW, NOW + 15 * MINUTE, new Out());
    for (let n = 1; n <= 30; n++) advanceBleeding(many.s, many.p, NOW, NOW + n * MINUTE / 2, new Out());
    expect(hp(one.p)).toBe(hp(many.p));
    expect(one.p.conditions).toEqual(many.p.conditions);
  });

  it("stops blood loss exactly at a successful clot check", () => {
    const { s, p, wound } = setup(); wound(); s.rng.next = () => 0;
    const out = new Out();
    advanceBleeding(s, p, NOW, NOW + 30 * MINUTE, out);
    expect(hp(p)).toBe(17.5);
    expect(p.conditions!.bleeding).toBeUndefined();
    expect(text(out)).toContain("wound clots");
  });

  it("retains the nonlethal floor and maximum wound duration", () => {
    const { s, p, wound } = setup(); wound(); p.stats!.hp = 2;
    advanceBleeding(s, p, NOW, NOW + 60 * MINUTE, new Out());
    expect(hp(p)).toBe(1);
    expect(p.conditions!.bleeding).toBeUndefined();
  });

  it.each(["compress", "apply pressure", "hold pressure", "apply compression"])("%s suppresses blood loss and stops the wound after a continuous hold", command => {
    const { s, p, wound, run } = setup(); wound();
    const items = s.held(p.id).map(e => e.id);
    expect(text(run(command))).toContain("hold pressure");
    expect(statusView(s, p, NOW).some(chip => chip.id === "compression")).toBe(true);
    run("inventory", NOW + MINUTE);
    expect(hp(p)).toBe(20);
    expect(p.conditions!.bleeding).toBeDefined();
    expect(text(run("wait", NOW + 2 * MINUTE))).toContain("pressure has stopped the bleeding");
    expect(p.conditions!.bleeding).toBeUndefined();
    expect(s.held(p.id).map(e => e.id)).toEqual(items);
  });

  it("releases pressure on stop, with no retroactive damage for time spent holding", () => {
    const { s, p, wound, run } = setup(); wound(); run("compress");
    expect(text(run("stop", NOW + MINUTE / 2))).toContain("release the pressure");
    expect(hp(p)).toBe(20);
    advance(s, NOW + MINUTE);
    expect(hp(p)).toBe(19.75);
    expect(p.conditions!.bleeding!.compression).toBeUndefined();
  });

  it.each(["up", "sleep", "search around"])("interrupts compression when choosing %s", command => {
    const { p, wound, run } = setup(); wound(); run("compress");
    run(command, NOW + MINUTE / 2);
    expect(p.conditions!.bleeding).toBeDefined();
    expect(p.conditions!.bleeding!.compression).toBeUndefined();
  });

  it("interrupts compression when fighting or taking a hit", () => {
    const { s, p, wound, run } = setup(); wound(); run("compress");
    const foe = s.spawn("raider", { area: s.area.id }, NOW);
    foe.stats!.hp = foe.stats!.maxHp = 100;
    attack(s, p, foe, NOW);
    expect(p.conditions!.bleeding!.compression).toBeUndefined();
    run("compress");
    attack(s, foe, p, NOW);
    expect(p.conditions!.bleeding!.compression).toBeUndefined();
  });

  it("bandaging stops bleeding immediately, consumes one item and preserves poison", () => {
    const { s, p, wound, run } = setup(); wound();
    addStatus(s, p, "poisoned", NOW);
    const bandage = s.give(p, "bandage", NOW);
    expect(text(run(`use #${bandage.id}`))).toContain("bleeding stops");
    expect(p.conditions!.bleeding).toBeUndefined();
    expect(s.get(bandage.id)).toBeUndefined();
    expect(hasStatus(p, "poisoned", NOW)).toBe(true);
  });
});

describe("poison sources and treatment", () => {
  it.each(["murky_water", "spoiled_rations", "pale_mushrooms"])("%s can poison the consumer, with its risk visible in inspection", id => {
    const { s, p, run } = setup(); s.rng.next = () => 0;
    const item = s.give(p, id, NOW);
    expect(text(run(`inspect #${item.id}`))).toContain("poisoned");
    run(`${id === "murky_water" ? "drink" : "eat"} #${item.id}`);
    expect(hasStatus(p, "poisoned", NOW)).toBe(true);
    const before = hp(p);
    advance(s, NOW + 30 * MINUTE);
    expect(hp(p)).toBeLessThan(before);
  });

  it("keeps the last contaminated canteen serving hazardous, while boiling clears the risk", () => {
    const dirty = setup(); dirty.s.rng.next = () => 0;
    const canteen = dirty.s.give(dirty.p, "canteen", NOW);
    setCanteen(dirty.s, canteen, 1, true);
    dirty.run(`drink #${canteen.id}`);
    expect(hasStatus(dirty.p, "poisoned", NOW)).toBe(true);
    expect(canteen.portions!.remaining).toBe(0);
    expect(canteen.attrs!.effects).toBeUndefined();

    const clean = setup(); clean.s.rng.next = () => 0;
    const vessel = clean.s.give(clean.p, "canteen", NOW);
    setCanteen(clean.s, vessel, 1, true);
    clean.s.give(clean.p, "cooking_pot", NOW);
    clean.s.give(clean.p, "murky_water", NOW);
    clean.s.spawn("campfire", { area: clean.s.area.id }, NOW);
    expect(text(clean.run("boil water"))).toContain("rolling boil");
    clean.run(`drink #${vessel.id}`);
    const bottle = clean.s.held(clean.p.id).find(e => e.template === "water_bottle")!;
    clean.run(`drink #${bottle.id}`);
    expect(hasStatus(clean.p, "poisoned", NOW)).toBe(false);
    expect(hasStatus(clean.p, "sick", NOW)).toBe(false);
  });

  it("does not poison from clean water or sound food", () => {
    const { s, p, run } = setup(); s.rng.next = () => 0;
    for (const id of ["water_bottle", "canned_food", "cooked_meat"]) {
      const item = s.give(p, id, NOW);
      run(`eat #${item.id}`);
    }
    expect(hasStatus(p, "poisoned", NOW)).toBe(false);
  });

  it("rare snake bites can poison, including a blow that knocks the player out", () => {
    const { s, p } = setup(); s.rng.next = () => 0;
    const snake = s.spawn("rattlesnake", { area: s.area.id }, NOW);
    p.stats!.hp = 1;
    attack(s, snake, p, NOW);
    expect(p.conditions?.unconsciousUntil).toBeGreaterThan(NOW);
    expect(hasStatus(p, "poisoned", NOW)).toBe(true);
  });

  it("poison on a weapon needs a landed hit", () => {
    const { s, p } = setup();
    const foe = s.spawn("raider", { area: s.area.id }, NOW);
    foe.stats!.hp = foe.stats!.maxHp = 100;
    const knife = s.get(p.equipment!.weapon)!;
    knife.weapon!.poisonChance = 1;
    s.rng.die = () => 1;
    attack(s, p, foe, NOW);
    expect(hasStatus(foe, "poisoned", NOW)).toBe(false);
    s.rng.die = () => 20;
    attack(s, p, foe, NOW + MINUTE);
    expect(hasStatus(foe, "poisoned", NOW + MINUTE)).toBe(true);
  });

  it("healing buffs cannot offset active poison, regardless of status insertion order", () => {
    for (const order of [["poisoned", "well_fed"], ["well_fed", "poisoned"]]) {
      const { s, p } = setup();
      for (const id of order) addStatus(s, p, id, NOW);
      addStatus(s, p, "mending", NOW);
      advance(s, NOW + HOUR);
      expect(hp(p)).toBe(17);
      expect(panelView(s, p, NOW + HOUR).recovering).not.toContain("hp");
    }
  });

  it("a clearing draught cures poison while leaving bleeding to wound treatment", () => {
    const { s, p, run, wound } = setup(); wound();
    addStatus(s, p, "poisoned", NOW);
    const medicine = s.give(p, "clearing_draught", NOW);
    run(`use #${medicine.id}`);
    expect(hasStatus(p, "poisoned", NOW)).toBe(false);
    expect(p.conditions!.bleeding).toBeDefined();
  });

  it("makes hazards reachable but keeps venomous snakes limited", () => {
    const areas = allAreas();
    const spawns = areas.flatMap(a => a.spawns ?? []).filter(spawn => spawn.template === "rattlesnake");
    expect(spawns).toHaveLength(1);
    expect(spawns[0]).toMatchObject({ max: 1, respawnMinutes: 720, wildlife: { capacity: 1 } });
    expect(TEMPLATES.rattlesnake!.npc!.attack!.poisonChance).toBeGreaterThan(0);
    expect(areas.some(a => Object.values(findsOf(a)).flat().includes("spoiled_rations"))).toBe(true);
  });
});

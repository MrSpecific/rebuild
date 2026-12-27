import { describe, expect, it } from "vitest";
import { attack, makeCorpse } from "../src/engine/combat";
import { pickerTargets, verbTargets } from "../src/engine/commands";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { ensureMind, moveNpc } from "../src/engine/minds";
import { powerThreshold } from "../src/engine/progression";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { recordWildlifeSign, scatterWildlife, trackWildlife, wildlifeDetails, wildlifeSlots, wildlifeTurn, WILDLIFE, WILDLIFE_RULES } from "../src/engine/wildlife";
import "../src/world/world";

const NOW = 1008 * HOUR + 6 * HOUR;
const text = (o: Outcome) => o.messages.map(m => plain(m.text)).join("\n");
const blows = (o: Outcome) => o.events.filter(e => e.type === "attack" || e.type === "miss");
function setup(template = "deer", outdoor = true) {
  const s = new AreaState({ id: "wilds", name: "Wilds", desc: "A meadow beside some ruins.", outdoor, tags: ["lit", "wild"], region: "r", exits: [{ dir: "north", to: "woods" }] },
    withConfig({ minds: { idleChatter: 1 }, health: { regenPerHour: 0 } }), scripted([20]));
  initArea(s, NOW); const me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  const animal = s.spawn(template, { area: s.area.id }, NOW);
  ensureMind(s, animal, NOW).hunger = 20;
  const run = (line: string, now = NOW, realNow = 1000) => handle(s, me.id, line, { now, realNow });
  const turn = (realNow = 1000, now = NOW) => wildlifeTurn(s, animal, now, realNow)!;
  return { s, me, animal, run, turn };
}
function reload(s: AreaState) {
  const loaded = new AreaState(structuredClone(s.area), s.config, scripted([20]));
  loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
  for (const e of s.entities.values()) loaded.entities.set(e.id, JSON.parse(JSON.stringify(e)));
  return loaded;
}

describe("wildlife feeding", () => {
  it.each(["heron", "pdx_otter"])("%s eats a real fish portion and ignores meat, plants, and carcasses", template => {
    const { s, animal, turn } = setup(template);
    const meat = s.spawn("raw_meat", { area: s.area.id }, NOW);
    const plant = s.spawn("grain", { area: s.area.id }, NOW);
    const deer = s.spawn("deer", { area: s.area.id }, NOW);
    const corpse = makeCorpse(s, deer, NOW); s.remove(deer.id);
    const yields = structuredClone(corpse.attrs!.yields);
    animal.npc!.mind!.hunger = 70;
    expect(blows(turn())).toEqual([]); expect(blows(turn(9000))).toEqual([]);
    expect(s.get(meat.id)).toBe(meat); expect(s.get(plant.id)).toBe(plant);
    expect(corpse.attrs!.yields).toEqual(yields);
    const fish = s.spawn("fish", { area: s.area.id }, NOW, { item: { weight: 0.5, value: 3, qty: 2 } });
    expect(text(turn(17_000))).toContain("catches the scent");
    expect(text(turn(25_000))).toContain("eats a portion");
    expect(fish.item!.qty).toBe(1);
    expect(wildlifeDetails(animal, NOW)).toContain("eats loose fish");
    const loaded = reload(s);
    wildlifeTurn(loaded, loaded.get(animal.id)!, NOW, 40_000);
    expect(loaded.get(fish.id)!.item!.qty).toBe(1);
  });

  it("lets a hungry owl hunt small wild prey at night, while sparing owned and larger animals", () => {
    const { s, me, animal } = setup("great_horned_owl");
    const night = NOW + 16 * HOUR;
    animal.npc!.mind!.hunger = 80;
    const owned = s.spawn("gray_squirrel", { area: s.area.id }, NOW); owned.npc!.owner = me.name;
    const large = s.spawn("elk", { area: s.area.id }, NOW);
    const prey = s.spawn("rabbit", { area: s.area.id }, NOW);
    const ownedHp = owned.stats!.hp, largeHp = large.stats!.hp;
    expect(blows(wildlifeTurn(s, animal, NOW + 6 * HOUR, 1000)!)).toEqual([]);
    const result = wildlifeTurn(s, animal, night, 20_000)!;
    expect(blows(result)).toHaveLength(1);
    expect(blows(result)[0]!.target).toBe(prey.id);
    expect(owned.stats!.hp).toBe(ownedHp); expect(large.stats!.hp).toBe(largeHp);
  });
  it("connects abandoned food to live ticks and later pickup checks", () => {
    const { s, me, run } = setup("red_fox");
    const food = s.give(me, "raw_meat", NOW);
    expect(text(run("drop meat"))).toContain("drop");
    expect(text(tick(s, NOW, 1000))).not.toContain("catches the scent");
    expect(s.get(food.id)).toBe(food);
    const bundle = s.extract(me.id);
    s.receive(bundle);
    expect(text(tick(s, NOW, 9000))).toContain("catches the scent");
    expect(text(tick(s, NOW, 17000))).toContain("eats a portion");
    expect(s.get(food.id)).toBeUndefined();
    run("take meat"); expect(s.countOf(me.id, "raw_meat")).toBe(0);
  });
  it("notices loose food, approaches, then consumes one portion without spawning more animals", () => {
    const { s, animal, turn } = setup("raccoon");
    const food = s.spawn("raw_meat", { area: s.area.id }, NOW, { item: { weight: 0.5, value: 3, qty: 3 } });
    expect(text(turn())).toContain("catches the scent"); expect(food.item!.qty).toBe(3);
    expect(text(turn(1001))).not.toContain("eats");
    const result = turn(1000 + WILDLIFE_RULES.thinkMs);
    expect(text(result)).toContain("eats a portion"); expect(food.item!.qty).toBe(2);
    expect(animal.npc!.mind!.hunger).toBe(0);
    turn(100_000); expect(food.item!.qty).toBe(2);
    expect(s.here().filter(e => e.npc)).toHaveLength(1);
    expect(s.wildlifeSigns.some(sign => sign.kind === "feeding")).toBe(true);
  });

  it.each(["canned_food", "water_bottle", "ibuprofen", "bourbon"])("does not consume unsuitable or packaged %s", template => {
    const { s, turn, animal } = setup("raccoon"); animal.npc!.mind!.hunger = 90;
    const food = s.spawn(template, { area: s.area.id }, NOW), before = JSON.stringify(food);
    turn(); turn(9000);
    expect(JSON.stringify(food)).toBe(before);
  });

  it("respects diets, ownership and containers", () => {
    const { s, me, animal, turn } = setup("elk");
    animal.npc!.mind!.hunger = 60;
    const meat = s.spawn("raw_meat", { area: s.area.id }, NOW);
    const held = s.give(me, "potato", NOW);
    const pack = s.spawn("backpack", { area: s.area.id }, NOW);
    const packed = s.spawn("potato", { in: pack.id }, NOW);
    const owned = s.spawn("survivor", { area: s.area.id }, NOW), theirs = s.give(owned, "potato", NOW);
    turn(); turn(9000);
    for (const item of [meat, held, packed, theirs]) expect(s.get(item.id)).toBe(item);
    expect(s.here().filter(e => e.npc)).toHaveLength(2);
  });

  it("preserves partial containers and consumes only an actual serving", () => {
    const { s, turn } = setup("red_fox");
    const food = s.spawn("raw_meat", { area: s.area.id }, NOW);
    food.portions = { remaining: 2, total: 4, emptyWeight: 0.05, keepEmpty: true };
    turn(); turn(9000);
    expect(food.portions.remaining).toBe(1); expect(s.get(food.id)).toBe(food);
  });

  it("scavenges fresh animal carcasses without duplicating meat or taking their belongings", () => {
    const { s, animal, turn } = setup("coyote");
    animal.npc!.mind!.hunger = 60;
    const deer = s.spawn("deer", { area: s.area.id }, NOW), corpse = makeCorpse(s, deer, NOW); s.remove(deer.id);
    const relic = s.spawn("knife", { in: corpse.id }, NOW);
    const before = (corpse.attrs!.yields as Record<string, number>).raw_meat!;
    turn(); turn(9000);
    expect((corpse.attrs!.yields as Record<string, number>).raw_meat).toBe(before - 1);
    expect(relic.loc.in).toBe(corpse.id); expect(s.get(relic.id)).toBe(relic);
    expect(s.contents(animal.id).some(e => e.template === "raw_meat")).toBe(false);
  });

  it("leaves human and spoiled carcasses alone", () => {
    const { s, me, animal, turn } = setup("coyote"); animal.npc!.mind!.hunger = 90;
    const human = makeCorpse(s, me, NOW); human.attrs!.yields = { raw_meat: 4 };
    const deer = s.spawn("deer", { area: s.area.id }, NOW), corpse = makeCorpse(s, deer, NOW - 24 * HOUR); s.remove(deer.id);
    const before = structuredClone(corpse.attrs!.yields);
    turn(); turn(9000);
    expect(corpse.attrs!.yields).toEqual(before); expect(human.attrs!.yields).toEqual({ raw_meat: 4 });
  });
});

describe("territorial warnings and wildlife turns", () => {
  it.each(["black_bear", "canada_goose"])("%s warns before attacking and respects safe areas", template => {
    const { s, me, turn } = setup(template); s.rng = scripted([1]);
    const hp = me.stats!.hp;
    expect(text(turn())).toContain("warning you away");
    expect(me.stats!.hp).toBe(hp);
    expect(blows(turn(9000))).toEqual([]);
    s.area.safe = true;
    expect(blows(turn(17_000))).toEqual([]);
    expect(blows(turn(25_000))).toEqual([]);
    expect(me.stats!.hp).toBe(hp);
  });

  it.each([
    ["beaver", 0, /twig|branch|gnaws/, /tail|coat|fur/],
    ["heron", 6, /motionless|step|bill/, /leg|feathers|tucked/],
    ["pdx_otter", 0, /whiskers|stone|searching/, /coat|tail|paws/],
    ["crow", 6, /scrap|eye|morsel/, /feathers|wings/],
    ["gray_squirrel", 6, /hollow|nibble|tail/, /tail|cover|grooms/],
    ["great_horned_owl", 16, /rustle|eyes|talons/, /tufts|feathers|wing/],
  ] as const)("%s has its own active and resting narration", (template, offset, active, resting) => {
    const { s, animal } = setup(template);
    const activeAt = NOW + offset * HOUR;
    animal.npc!.mind!.updatedAt = activeAt;
    expect(text(wildlifeTurn(s, animal, activeAt, 1000)!)).toMatch(active);
    const restAt = activeAt + (offset === 16 ? 12 : 8) * HOUR;
    expect(text(wildlifeTurn(s, animal, restAt, 100_000)!)).toMatch(resting);
  });
  it("warns on a real tick, allows time to retreat, then respects normal attack cooldowns", () => {
    const { s, me, animal } = setup("feral_dog");
    s.rng = scripted([1]);
    const first = tick(s, NOW, 1000);
    expect(text(first)).toContain("warning you away"); expect(blows(first)).toEqual([]);
    expect(animal.attrs!.target).toBe(me.id);
    expect(blows(tick(s, NOW, 9000))).toEqual([]);
    expect(blows(tick(s, NOW, 17_000))).toHaveLength(1);
    expect(blows(tick(s, NOW, 17_001))).toEqual([]);
  });

  it("food distracts a territorial animal, without automatically taming or befriending it", () => {
    const { s, me, animal, turn } = setup("coyote"); s.rng = scripted([1]);
    turn(); expect(animal.attrs!.target).toBe(me.id);
    const bait = s.spawn("raw_meat", { area: s.area.id }, NOW);
    expect(text(turn(9000))).toContain("catches the scent"); expect(animal.attrs!.target).toBeUndefined();
    expect(text(turn(17_000))).toContain("eats a portion"); expect(s.get(bait.id)).toBeUndefined();
    expect(animal.npc!.owner).toBeUndefined(); expect(animal.npc!.mind!.relationships?.[me.id]).toBeUndefined();
    expect(blows(turn(25_000))).toEqual([]);
  });

  it("dropping food cannot erase a recent assault", () => {
    const { s, me, animal, turn } = setup("coyote"); s.rng = scripted([1]);
    attack(s, me, animal, NOW, { bonus: -100 });
    const food = s.spawn("raw_meat", { area: s.area.id }, NOW);
    expect(turn()).toBeUndefined(); expect(s.get(food.id)).toBe(food);
    expect(animal.npc!.mind!.relationships?.[me.id]?.lastAttackedAt).toBe(NOW);
    delete animal.attrs!.target; // A blocked attempt to flee cleared its immediate combat target.
    expect(turn(9000)).toBeUndefined(); expect(s.get(food.id)).toBe(food);
    expect(animal.attrs!.target).toBe(me.id);
  });

  it.each(["left", "hidden", "offline", "safe"])("abandons a warning when the player is %s", reason => {
    const { s, me, animal, turn } = setup("wild_boar"); s.rng = scripted([1]); turn();
    if (reason === "left") me.loc = { area: "elsewhere" };
    if (reason === "hidden") me.concealment = { area: s.area.id, mode: "hiding", score: 100, until: NOW + HOUR, observers: {} };
    if (reason === "offline") me.player!.online = false;
    if (reason === "safe") s.area.safe = true;
    expect(blows(turn(17_000))).toEqual([]); expect(animal.attrs!.target).toBeUndefined();
  });

  it("preserves feeding and warning timers through reload", () => {
    const { s, animal, turn } = setup("coyote"); s.rng = scripted([1]); turn();
    const loaded = reload(s), other = loaded.get(animal.id)!;
    expect(blows(wildlifeTurn(loaded, other, NOW, 9000)!)).toEqual([]);
    expect(blows(wildlifeTurn(loaded, other, NOW, 17_000)!)).toHaveLength(1);
    expect(other.attrs!.wildlife).toEqual(expect.objectContaining({ warning: expect.any(Object) }));
  });

  it("has species-specific activity patterns and grazing", () => {
    const { s, animal, turn } = setup("deer"); animal.npc!.mind!.hunger = 70;
    expect(text(turn())).toMatch(/grazes|nibbles|shoots/);
    expect(animal.npc!.mind!.hunger).toBeLessThan(70);
    const fox = s.spawn("red_fox", { area: s.area.id }, NOW); ensureMind(s, fox, NOW);
    expect(text(wildlifeTurn(s, fox, NOW + 6 * HOUR, 20_000)!)).toMatch(/shelter|rests|stays still/);
    expect(wildlifeDetails(fox, NOW + 6 * HOUR)).toContain("most active at night");
  });

  it("does not run autonomous wildlife actions with nobody online, or for restrained animals", () => {
    const { s, me, animal } = setup("raccoon");
    const food = s.spawn("raw_meat", { area: s.area.id }, NOW); me.player!.online = false;
    expect(tick(s, NOW, 1000).events.filter(e => e.type === "eat")).toEqual([]); expect(s.get(food.id)).toBe(food);
    me.player!.online = true; animal.conditions = { bound: true };
    tick(s, NOW, 9000); tick(s, NOW, 17_000); expect(s.get(food.id)).toBe(food);
    animal.conditions = {}; animal.npc!.owner = me.name;
    expect(wildlifeTurn(s, animal, NOW, 25_000)).toBeUndefined();
  });

  it("does not expose a concealed animal through a feeding message", () => {
    const { s, animal, turn } = setup("red_fox");
    animal.concealment = { mode: "hiding", area: s.area.id, score: 100, until: NOW + HOUR, observers: {} };
    const food = s.spawn("raw_meat", { area: s.area.id }, NOW);
    expect(turn().messages).toEqual([]); expect(turn(9000).messages).toEqual([]);
    expect(s.get(food.id)).toBe(food);
  });
});

describe("herd alarms and tracks", () => {
  it("covers every authored animal with readable, persistent species signs", () => {
    const animals = Object.entries(TEMPLATES).filter(([, t]) => ["prey", "predator", "livestock"].includes(t.npc?.role ?? ""));
    for (const [template] of animals) {
      expect(WILDLIFE[template], template).toBeDefined();
      const { s, me, animal } = setup(template);
      recordWildlifeSign(s, animal, NOW, "leaving", "north");
      s.remove(animal.id);
      const loaded = reload(s);
      const result = trackWildlife(loaded, loaded.get(me.id)!, TEMPLATES[template]!.keywords[0]!, NOW + MINUTE);
      expect(text(result), template).toContain(WILDLIFE[template]!.prints);
      expect(blows(result)).toEqual([]);
      expect(loaded.here().some(e => e.npc)).toBe(false);
    }
  });

  it.each(["crow", "canada_goose"])("%s flock alarms respect ownership and closed exits", template => {
    const { s, me, animal } = setup(template);
    const other = s.spawn(template, { area: s.area.id }, NOW);
    const owned = s.spawn(template, { area: s.area.id }, NOW); owned.npc!.owner = me.name;
    s.area.exits[0]!.opensWhen = "gate=open";
    expect(scatterWildlife(s, animal, NOW, 1000, me).transfers).toEqual([]);
    delete s.area.exits[0]!.opensWhen;
    const result = scatterWildlife(s, animal, NOW, 9000, me);
    expect(result.transfers.map(t => t.entity).sort()).toEqual([animal.id, other.id].sort());
    expect(result.transfers.every(t => t.to === "woods")).toBe(true);
  });
  it("completes only species with readable signs, without mutating world state", () => {
    const { s, me, animal } = setup();
    recordWildlifeSign(s, animal, NOW);
    const before = JSON.stringify(s.meta());
    expect(verbTargets().track).toBe("wildlifeSigns");
    expect(pickerTargets(s, me, NOW).wildlifeSigns.map(o => o.fill)).toEqual(["deer"]);
    expect(JSON.stringify(s.meta())).toBe(before);
    s.remove(animal.id);
    expect(pickerTargets(s, me, NOW + 9 * HOUR).wildlifeSigns).toEqual([]);
  });
  it("shouting scatters a herd once through the same exit and records actual travel", () => {
    const { s, animal, run } = setup();
    const other = s.spawn("deer", { area: s.area.id }, NOW);
    s.interactionClock.encounter = NOW; s.rng = scripted([1]);
    const result = run("shout go away");
    expect(result.transfers.filter(t => [animal.id, other.id].includes(t.entity))).toHaveLength(2);
    expect(new Set(result.transfers.map(t => t.to))).toEqual(new Set(["woods"]));
    expect(s.wildlifeSigns).toContainEqual(expect.objectContaining({ species: "deer", kind: "leaving", direction: "north" }));
    expect(run("shout again").transfers).toEqual([]);
  });

  it("cannot scatter through locked or barricaded routes, and does not move owned animals", () => {
    const { s, me, animal } = setup(); const other = s.spawn("deer", { area: s.area.id }, NOW); other.npc!.owner = me.name;
    s.area.exits[0]!.opensWhen = "gate=open";
    const result = scatterWildlife(s, animal, NOW, 1000, me);
    expect(result.transfers).toEqual([]); expect(text(result)).toMatch(/corner|blocked|unable/);
    expect(other.attrs?.wildlife).toBeUndefined();
    expect(s.here().filter(e => e.template === "deer")).toHaveLength(2);
  });

  it("track never attacks visible wildlife; expertise identifies species and directions", () => {
    const { s, me, animal, run } = setup();
    const hp = animal.stats!.hp, before = s.entities.size;
    const first = run("track deer");
    expect(text(first)).toContain("hoofprints"); expect(blows(first)).toEqual([]);
    expect(s.entities.size).toBe(before); expect(animal.stats!.hp).toBe(hp);
    expect(text(run("tracks"))).toContain("already examined");
    me.skills = { survival: { xp: powerThreshold(s, 3) } };
    moveNpc(s, animal, s.area.exits[0]!, NOW, "wanders"); s.extract(animal.id);
    const loaded = reload(s), player = loaded.get(me.id)!;
    const found = trackWildlife(loaded, player, "deer", NOW + 6 * MINUTE);
    expect(text(found)).toContain("(deer)"); expect(text(found)).toContain("heading north");
    expect(blows(found)).toEqual([]); expect(loaded.here().some(e => e.template === "deer")).toBe(false);
  });

  it("weather erases old signs, darkness blocks reading them, and sign storage is bounded", () => {
    const { s, me, animal } = setup();
    for (let n = 0; n < 40; n++) recordWildlifeSign(s, animal, NOW + n, "leaving", n % 2 ? "north" : "south");
    expect(s.wildlifeSigns.length).toBeLessThanOrEqual(WILDLIFE_RULES.maxSigns);
    s.remove(animal.id); s.area.tags = []; s.area.dark = true;
    expect(text(trackWildlife(s, me, "", NOW + HOUR))).toContain("too dark");
    s.area.dark = false; s.area.tags = ["lit"];
    s.weather = { condition: "storm", tempC: 10, windKph: 40, source: "test" };
    expect(text(trackWildlife(s, me, "", NOW + HOUR))).toContain("no readable wildlife tracks");
    expect(s.wildlifeSigns).toEqual([]);
  });

  it("hunting counts hidden and away animals and disabled spawners instead of duplicating them", () => {
    const { s, me, animal, run } = setup();
    s.area.spawns = [{ template: "deer", max: 1, respawnMinutes: 60, wildlife: { capacity: 3 } }];
    s.populations[0] = 3; animal.npc!.spawnedBy = `${s.area.id}:0`;
    animal.concealment = { area: s.area.id, mode: "hiding", score: 100, until: NOW + HOUR, observers: {} };
    expect(wildlifeSlots(s, 0, NOW)).toBe(0);
    expect(text(run("hunt deer"))).toContain("out of reach");
    expect(s.here().filter(e => e.template === "deer")).toHaveLength(1);
    moveNpc(s, animal, s.area.exits[0]!, NOW, "flees"); s.extract(animal.id);
    expect(wildlifeSlots(s, 0, NOW)).toBe(0); expect(text(run("hunt deer"))).toContain("out of reach");
    s.away = {}; s.worldFlags["spawn:deer"] = 0;
    expect(wildlifeSlots(s, 0, NOW)).toBe(0);
    expect(text(run("hunt deer"))).toContain("out of reach");
    expect(s.here().some(e => e.template === "deer")).toBe(false);
    expect(me.stats!.hp).toBe(me.stats!.maxHp);
  });
});

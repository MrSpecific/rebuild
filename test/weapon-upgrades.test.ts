import { describe, expect, it } from "vitest";
import { weaponDamage } from "../src/engine/ballistics";
import { HOUR, withConfig } from "../src/engine/config";
import "../src/world/world";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { MODS, modLines, modsOf, modifyItem, spendMods } from "../src/engine/gear-mods";
import { maxDurability } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { raiseQuality } from "../src/engine/quality";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { drawMs } from "../src/engine/switching";
import { weaponTraits } from "../src/engine/tactics";
import type { Entity, Skill } from "../src/engine/types";

const NOW = 1012 * HOUR;
const UPGRADES = [
  ["counterweight", "knife"], ["rivetedguard", "knife"], ["shaftcollar", "spear"], ["lacedgrip", "knife"],
  ["recoilpad", "winchester_94"], ["cheekrest", "winchester_94"], ["foregrip", "winchester_94"], ["bipod", "winchester_94"],
  ["adjustablesling", "winchester_94"], ["arrowrest", "recurve_bow"], ["stringserving", "recurve_bow"], ["boltguide", "hunting_crossbow"], ["slingcradle", "pdx_slingshot"],
] as const;

function setup(skilled = true) {
  let s = new AreaState({ id: "bench", name: "Camp Workshop", desc: "A well-lit work area.", region: "oldtown", outdoor: true, tags: ["lit"], exits: [] }, withConfig(), scripted([20]));
  initArea(s, NOW);
  let me = newPlayer(s, "Ash", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  if (skilled) for (const skill of ["crafting", "mechanics", "survival"] as Skill[]) (me.skills ??= {})[skill] = { xp: 100_000 };
  const run = (line: string) => {
    s.rng = scripted([20]);
    const out = handle(s, me.id, line, { now: NOW, realNow: NOW });
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.filter(m => m.to === "room" ? !m.except?.includes(me.id) : m.to.includes(me.id)).map(m => plain(m.text)).join("\n");
  };
  return { get s() { return s; }, get me() { return me; }, run,
    give: (id: string, qty = 1) => s.give(me, id, NOW, qty),
    parts: (id: string) => {
      const row = MODS.find(m => m.id === id)!;
      for (const need of row.needs) {
        if (!Array.isArray(need.of)) throw new Error(`Expected named materials for ${id}`);
        s.give(me, need.of[0]!, NOW, need.n ?? 1);
      }
      for (const id of ["claw_hammer", "repair_kit", "whetstone"]) s.give(me, id, NOW);
    },
    reload: () => {
      const next = new AreaState(s.area, s.config, scripted([20]));
      next.loadMeta(JSON.parse(JSON.stringify(s.meta())));
      for (const e of s.entities.values()) next.entities.set(e.id, JSON.parse(JSON.stringify(e)));
      next.now = NOW; s = next; me = s.get(me.id)!;
    },
  };
}
function shape(e: Entity) {
  return { damage: weaponDamage(e.weapon!), accuracy: e.weapon!.accuracy ?? 0, profile: weaponTraits(e.weapon!, e).profile,
    weight: e.item!.weight, value: e.item!.value, durability: maxDurability(e), twoHanded: weaponTraits(e.weapon!, e).twoHanded, quality: e.quality };
}

describe("material-based weapon upgrades", () => {
  it.each(UPGRADES)("fits %s to %s by name, persists it, and removes every stat change", (id, template) => {
    const g = setup(), item = g.give(template), before = shape(item), row = MODS.find(m => m.id === id)!;
    g.parts(id);
    g.run(`modify #${item.id} for ${row.words[0]}`);
    expect(modsOf(item).map(m => m.id)).toEqual([id]);
    expect(shape(item)).not.toEqual(before);
    g.reload();
    const loaded = g.s.get(item.id)!;
    expect(modsOf(loaded).map(m => m.id)).toEqual([id]);
    g.run(`strip ${row.words[0]} from #${loaded.id}`);
    expect(modsOf(loaded)).toEqual([]);
    expect(shape(loaded)).toEqual(before);
  });
  it.each([
    ["knife", "recoil pad"], ["pistol", "bipod"], ["hunting_crossbow", "arrow rest"],
    ["recurve_bow", "bolt guide"], ["spear", "counterweight"], ["winchester_94", "laced grip"],
  ])("refuses %s with incompatible %s without using materials or asking the GM", (weapon, upgrade) => {
    const g = setup(), item = g.give(weapon);
    const before = JSON.stringify([...g.s.entities.values()]);
    expect(g.run(`modify #${item.id} for ${upgrade}`)).toContain("doesn't fit");
    expect(JSON.stringify([...g.s.entities.values()])).toBe(before);
  });
  it("shares stock, rail and string slots with competing upgrades", () => {
    for (const [template, first, second] of [
      ["winchester_94", "recoilpad", "cheekrest"], ["winchester_94", "light", "foregrip"], ["recurve_bow", "stringsilencers", "stringserving"],
    ]) {
      const g = setup(), item = g.give(template!);
      if (first === "light") { g.give("led_flashlight"); g.give("duct_tape"); }
      else if (first === "stringsilencers") g.give("string_silencers");
      else g.parts(first!);
      g.run(`modify #${item.id} for =${first}`);
      expect(modsOf(item)[0]?.id).toBe(first);
      g.parts(second!);
      const parts = g.s.contents(g.me.id).map(e => e.id);
      expect(g.run(`modify #${item.id} for =${second}`)).toContain("Remove it first to fit this upgrade");
      expect(g.s.contents(g.me.id).map(e => e.id)).toEqual(parts);
    }
  });
  it("keeps the total upgrade limit while allowing replacement after removal", () => {
    const g = setup(), rifle = g.give("winchester_94");
    for (const id of ["recoilpad", "foregrip", "bipod", "adjustablesling"]) { g.parts(id); g.run(`modify #${rifle.id} for =${id}`); }
    expect(modsOf(rifle)).toHaveLength(4);
    g.give("leather_strip");
    expect(g.run(`modify #${rifle.id} for =grip`)).toContain("come off first");
    g.run(`strip foregrip from #${rifle.id}`);
    g.run(`modify #${rifle.id} for =grip`);
    expect(modsOf(rifle).map(m => m.id)).toContain("grip");
  });
  it("preserves firearm damage, quality, ammunition and spent rounds while applying range and draw-time tradeoffs", () => {
    const g = setup(), rifle = g.give("winchester_94"); raiseQuality(rifle, 5, 0);
    const before = shape(rifle), speed = drawMs(g.s, g.me, rifle);
    (rifle.attrs ??= {}).spent = 3;
    g.give("ammo_3030", 7); g.parts("bipod");
    g.run(`modify #${rifle.id} for bipod`);
    expect(weaponDamage(rifle.weapon!)).toBe(before.damage);
    expect(rifle.quality).toEqual(before.quality);
    expect(rifle.attrs.spent).toBe(3);
    expect(g.s.countOf(g.me.id, "ammo_3030")).toBe(7);
    expect(weaponTraits(rifle.weapon!, rifle).profile.far).toBe(before.profile.far! + 2);
    expect(weaponTraits(rifle.weapon!, rifle).profile.close).toBe(before.profile.close! - 2);
    expect(drawMs(g.s, g.me, rifle)).toBeGreaterThan(speed);
    expect(modLines(rifle).join(" ")).toContain("slower to ready");
    g.run(`strip bipod from #${rifle.id}`);
    expect(shape(rifle)).toEqual(before);
    expect(drawMs(g.s, g.me, rifle)).toBe(speed);
  });
  it("requires all pipe pieces, tools and skill before consuming anything", () => {
    const g = setup(), rifle = g.give("winchester_94");
    g.give("pipe"); g.give("fasteners"); g.give("repair_kit");
    expect(g.run(`modify #${rifle.id} for bipod`)).toContain("2 of short lengths of pipe");
    expect(g.s.countOf(g.me.id, "pipe")).toBe(1);
    g.give("pipe");
    for (const e of g.s.held(g.me.id).filter(e => e.template === "repair_kit")) g.s.remove(e.id);
    expect(g.run(`modify #${rifle.id} for bipod`)).toContain("repair tools");
    expect(g.s.countOf(g.me.id, "pipe")).toBe(2);
    g.give("repair_kit"); g.me.skills = {};
    expect(g.run(`modify #${rifle.id} for bipod`)).toContain("learned");
    expect(g.s.countOf(g.me.id, "pipe")).toBe(2);
    expect(modsOf(rifle)).toEqual([]);
  });
  it("accepts alternative salvage materials for a stock pad", () => {
    const g = setup(), rifle = g.give("winchester_94");
    g.give("pdx_bike_tube"); g.give("leather_strip");
    g.run(`modify #${rifle.id} for recoil pad`);
    expect(modsOf(rifle)[0]?.id).toBe("recoilpad");
    expect(g.s.countOf(g.me.id, "pdx_bike_tube")).toBe(0);
    expect(g.s.countOf(g.me.id, "leather_strip")).toBe(0);
  });
});

describe("browsing expanded weapon upgrades", () => {
  it("shows compatible options and missing materials without consuming items or rolling", () => {
    const g = setup(false), rifle = g.give("winchester_94");
    const before = JSON.stringify([...g.s.entities.values()]);
    const text = g.run(`modify #${rifle.id} catalog`);
    expect(text).toContain("Recoil pad — stock");
    expect(text).toContain("rubber");
    expect(text).toContain("slower to ready");
    expect(text).toContain("Cheek rest");
    expect(text).toContain("learned");
    expect(text).not.toContain("Arrow rest");
    expect(JSON.stringify([...g.s.entities.values()])).toBe(before);
  });
  it("keeps every available option reachable through numbered pages", () => {
    const g = setup(), rifle = g.give("winchester_94");
    for (const id of ["recoilpad", "cheekrest", "foregrip", "bipod", "adjustablesling", "brace", "grip", "magazine", "sling"]) g.parts(id);
    g.give("silencer"); g.give("binoculars"); g.give("led_flashlight"); g.give("knife");
    g.run(`modify #${rifle.id}`);
    const commands = new Set<string>();
    for (let page = 0; page < 10; page++) {
      const options = (g.me.attrs!.menu as { options: string[] }).options;
      expect(options.length).toBeLessThanOrEqual(9);
      for (const option of options) commands.add(option);
      const more = options.findIndex(x => x === `modify #${rifle.id} page ${page + 2}`);
      if (more < 0) break;
      g.run(String(more + 1));
    }
    expect(commands).toContain(`modify #${rifle.id} for =bipod`);
    expect(commands).toContain(`modify #${rifle.id} for =adjustablesling`);
    expect(commands).toContain(`modify #${rifle.id} catalog`);
    expect(modsOf(rifle)).toEqual([]);
    g.run(`modify #${rifle.id} page 2`);
    const options = (g.me.attrs!.menu as { options: string[] }).options;
    const upgrade = options.findIndex(x => x.includes(" for ="));
    expect(upgrade).toBeGreaterThanOrEqual(0);
    const id = options[upgrade]!.split("=")[1]!.split(" ")[0]!;
    g.run(String(upgrade + 1));
    if (options[upgrade]!.endsWith(" choose")) {
      expect(modsOf(rifle)).toEqual([]);
      g.run("1");
    }
    expect(modsOf(rifle).map(m => m.id)).toContain(id);
  });
});

describe("permanent weapon modifications", () => {
  const permanentUpgrades = [["serrated", "knife"], ["sawnoff", "remington_870"], ["magazine", "winchester_94"]] as const;

  for (const savedFlag of [true, false, undefined]) {
    it.each(permanentUpgrades)(`keeps %s permanent on %s after reload with saved flag ${savedFlag}`, (id, template) => {
      const g = setup(), item = g.give(template), row = MODS.find(m => m.id === id)!;
      g.parts(id); g.give("hunting_knife");
      expect(g.run(`modify #${item.id}`)).toContain("— permanent");
      g.run(`modify #${item.id} for =${id}`);
      expect(modsOf(item)[0]?.forGood).toBe(true);
      modsOf(item)[0]!.forGood = savedFlag;
      g.reload();
      const loaded = g.s.get(item.id)!;
      expect(g.run(`modify #${loaded.id}`)).toContain("— permanent");
      const options = (g.me.attrs!.menu as { options: string[] }).options;
      expect(options.some(command => command.startsWith("strip "))).toBe(false);
      expect(modLines(loaded).join(" ")).toContain("— permanent");
      const inventory = () => JSON.stringify(g.s.contents(g.me.id));
      const before = inventory();
      for (const name of [id, row.words[0], "all"]) {
        expect(g.run(`strip ${name} from #${loaded.id}`)).toContain("permanent");
        expect(inventory()).toBe(before);
      }
    });
  }

  it("still offers removable attachments on a permanently modified weapon", () => {
    const g = setup(), knife = g.give("knife");
    g.parts("serrated"); g.run(`modify #${knife.id} for =serrated`);
    g.parts("lacedgrip"); g.run(`modify #${knife.id} for =lacedgrip`);
    g.run(`modify #${knife.id}`);
    const options = (g.me.attrs!.menu as { options: string[] }).options;
    expect(options).toContain(`strip lacedgrip from #${knife.id}`);
    expect(options).not.toContain(`strip serrated from #${knife.id}`);
    g.run(`strip laced grip from #${knife.id}`);
    expect(modsOf(knife).map(m => m.id)).toEqual(["serrated"]);
  });

  it("doesn't let an old shaky timer undo a now-permanent upgrade", () => {
    const g = setup(), rifle = g.give("winchester_94");
    g.parts("magazine"); g.run(`modify #${rifle.id} for =magazine`);
    const fitted = modsOf(rifle)[0]!;
    delete fitted.forGood; fitted.left = 1;
    g.reload();
    const loaded = g.s.get(rifle.id)!, before = JSON.stringify(loaded);
    spendMods(g.s, g.me, loaded, new Out());
    spendMods(g.s, g.me, loaded, new Out(), true);
    expect(JSON.stringify(loaded)).toBe(before);
    expect(modLines(loaded).join(" ")).not.toContain("good for 1 more");
  });

  it("honors the permanent flag on custom modifications outside the catalog", () => {
    const g = setup(), knife = g.give("knife"), part = g.give("metal_plate");
    expect(modifyItem(g.s, g.me, { item: knife.id, uses: [part.id], steps: { damage: 1 } }, NOW, new Out())).toBeUndefined();
    g.reload();
    g.run(`modify #${knife.id}`);
    expect((g.me.attrs!.menu as { options: string[] }).options).not.toContain(`strip odd from #${knife.id}`);
    expect(g.run(`strip odd from #${knife.id}`)).toContain("permanent");
    expect(modsOf(g.s.get(knife.id))).toHaveLength(1);
  });
});

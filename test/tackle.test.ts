import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, logout, newPlayer } from "../src/engine/engine";
import { advanceFishing, fishingCommand, fishingSession, fishingView } from "../src/engine/fishing";
import { wareIcon } from "../src/engine/listing";
import { plain } from "../src/engine/markup";
import { scripted } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { baitOf, tackleBonus, tackleKind, tackleOf } from "../src/engine/tackle";
import { TACKLE_ITEMS, TACKLE_RECIPES } from "../src/engine/tackle-catalog";
import { TEMPLATES } from "../src/engine/content";
import { FISH_SPECIES } from "../src/engine/fishing-habitat";
import { getArea } from "../src/world/world";

const NOW = 1020 * HOUR, REAL = 100_000;
function setup(gear: string[] = [], area = "rb_quay", dice = [20]) {
  const s = new AreaState(structuredClone(getArea(area)!), withConfig(), scripted(dice));
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW, REAL);
  p.needs = { hunger: 20, thirst: 20, energy: 80 };
  const items = gear.map(id => s.give(p, id, NOW));
  const command = (line: string, real = REAL) => fishingCommand(s, p, line, NOW, real).messages.map(m => plain(m.text)).join("\n");
  const run = (line: string, real = REAL) => handle(s, p.id, line, { now: NOW, realNow: real }).messages.map(m => plain(m.text)).join("\n");
  const view = (real = REAL) => fishingView(s, p, NOW, real)!;
  return { s, p, items, command, run, view, f: () => fishingSession(p)! };
}

describe("choosing what to fish with", () => {
  it("knows what each kind of thing is for", () => {
    const x = setup(["fishing_line", "cane_pole", "fishing_rod", "fly_rod", "fish_spear", "spear", "knife"]);
    expect(x.items.map(tackleKind)).toEqual(["line", "pole", "rod", "fly", "spear", "spear", undefined]);
  });

  it("fishes with the best at hand until told otherwise, then remembers", () => {
    const x = setup(["fishing_line", "fishing_rod"]);
    expect(tackleOf(x.s, x.p)!.template).toBe("fishing_rod");
    expect(x.run("fish with fishing line")).toContain("You'll fish with the fishing line");
    x.command("cast"); expect(x.f().gear).toBe(x.items[0]!.id);
    x.command("stop", REAL + 1000);
    logout(x.s, x.p.id, NOW, REAL + 2000);
    const saved = JSON.parse(JSON.stringify(x.p)), y = setup();
    y.s.entities.set(saved.id, saved); for (const i of x.items) y.s.entities.set(i.id, structuredClone(i));
    login(y.s, saved.id, NOW, REAL + 3000);
    expect(tackleOf(y.s, saved)!.template).toBe("fishing_line");
  });

  it("falls back when the chosen gear is gone, and goes back to it, or another like it, when there is one", () => {
    const x = setup(["fishing_rod", "cane_pole"]); x.run("fish with cane pole");
    x.s.remove(x.items[1]!.id); expect(tackleOf(x.s, x.p)!.template).toBe("fishing_rod");
    x.s.give(x.p, "cane_pole", NOW); expect(tackleOf(x.s, x.p)!.template).toBe("cane_pole");
  });

  it("can be chosen away from water, but not in the middle of a cast", () => {
    const dry = setup(["fishing_line", "fishing_rod"], "pharmacy");
    expect(dry.run("fish with line")).toContain("You'll fish with"); expect(dry.p.attrs?.fishingOpen).toBeFalsy();
    const x = setup(["fishing_line", "fishing_rod"]); x.command("cast");
    expect(x.command("with fishing line")).toContain("Finish this cast"); expect(tackleOf(x.s, x.p)!.template).toBe("fishing_rod");
    expect(x.command("with banjo", REAL + 1)).toContain("Finish");
  });

  it("says nothing about a choice made in the panel, unless it can't be done", () => {
    const x = setup(["fishing_line", "fishing_rod", "worms"]), row = x.view().kit.gear.find(g => !g.on)!;
    expect(x.command(`@kit with #${row.id}`)).toBe(""); expect(x.view().kit.gear.find(g => g.on)!.id).toBe(row.id);
    expect(x.command("@kit bait worms")).toBe(""); expect(x.view().kit.bait).toEqual([expect.objectContaining({ id: "worms", on: true, suits: 1 })]);
    expect(x.command("@kit with #nothing")).toContain("don't have that");
  });

  it("shows one row for two of the same", () => {
    const x = setup(["fishing_line", "fishing_line", "fishing_rod"]); expect(x.view().kit.gear).toHaveLength(2);
    expect(setup().view().kit).toEqual({ gear: [], bait: [] });
  });

  it("matters which water it is", () => {
    const at = (area: string, id: string) => { const x = setup([id], area); return tackleBonus(x.s, x.items[0], undefined, "near", NOW); };
    expect(at("rb_quay", "fishing_line")).toBe(5); expect(at("rb_quay", "fishing_rod")).toBe(8);
    const x = setup(["fly_rod"]); x.s.area.fishing = { habitat: "stream" }; expect(tackleBonus(x.s, x.items[0], undefined, "near", NOW)).toBe(10);
    x.s.area.fishing = { habitat: "surf" }; expect(tackleBonus(x.s, x.items[0], undefined, "near", NOW)).toBe(3);
  });
});

describe("bait", () => {
  it("is never needed, and never used without being asked for", () => {
    const x = setup(["fishing_line", "worms"]); x.command("cast"); advanceFishing(x.s, NOW, x.f().biteAt, new Out());
    expect(x.f().phase).toBe("bite"); expect(x.s.countOf(x.p.id, "worms")).toBe(1);
  });

  it("adds to the chance of a bite, more in the right water, and brings it sooner", () => {
    const x = setup(["fishing_line", "worms", "cut_bait", "grubs"]), [line, worms, , grubs] = x.items;
    expect([undefined, worms, grubs].map(b => tackleBonus(x.s, line, b, "near", NOW))).toEqual([5, 9, 7]);
    // A roll that misses bare bites with bait.
    for (const [bait, bites] of [["none", false], ["worms", true]] as const) {
      const y = setup(["fishing_line", "worms"], "rb_quay", [1]); y.s.config.fishing.dc = 0;
      const bare = tackleBonus(y.s, y.items[0], undefined, "near", NOW); y.command(`bait ${bait}`);
      for (let dc = 0; dc < 40; dc++) { // the highest it can reach bare, and one more
        y.s.config.fishing.dc = dc; const z = setup(["fishing_line"], "rb_quay", [1]); z.s.config.fishing.dc = dc; z.command("cast");
        if (!z.f().willBite) break;
      }
      y.command("cast"); expect(y.f().willBite).toBe(bites); expect(bare).toBe(5);
    }
    const bare = setup(["fishing_line", "worms"]), baited = setup(["fishing_line", "worms"]); baited.command("bait worms");
    bare.command("cast"); baited.command("cast"); expect(baited.f().biteAt).toBeLessThan(bare.f().biteAt);
  });

  it("goes when a fish takes it, not when it's cast, and says when that was the last", () => {
    const x = setup(["fishing_line", "worms"]); x.run("bait the hook with worms"); x.command("cast");
    x.command("reel", REAL + 1000); expect(x.s.countOf(x.p.id, "worms")).toBe(1);
    x.command("recast", REAL + 2000); const out = new Out(); advanceFishing(x.s, NOW, x.f().biteAt, out);
    expect(out.messages.map(m => plain(m.text)).join()).toContain("last of the earthworms"); expect(x.s.countOf(x.p.id, "worms")).toBe(0);
    x.s.give(x.p, "worms", NOW); expect(baitOf(x.s, x.p, "line")?.template).toBe("worms");
  });

  it("keeps a lure through a catch, and loses it when the line breaks", () => {
    const x = setup(["fishing_rod", "spinner_lure"]); x.command("bait spinner"); x.command("cast");
    x.command("hook", x.f().biteAt); expect(x.s.countOf(x.p.id, "spinner_lure")).toBe(1);
    Object.assign(x.f(), { pull: "running", tension: 90 }); expect(x.command("reel", x.f().biteAt + 1000)).toContain("takes a spinner with it");
    expect(x.s.countOf(x.p.id, "spinner_lure")).toBe(0); expect(x.s.get(x.items[0]!.id)).toBeDefined();
  });

  it("only goes on what it's made for, and flies keep apart from hooks", () => {
    const x = setup(["fishing_line", "fly_rod", "worms", "dry_fly"]);
    x.command("with fishing line"); expect(x.command("bait dry fly")).toContain("won't go with"); x.command("bait worms");
    x.command("with fly rod"); expect(x.view().kit.bait.map(b => b.id)).toEqual(["dry_fly"]); x.command("bait dry fly");
    x.command("with fishing line"); expect(baitOf(x.s, x.p, "line")!.template).toBe("worms");
    x.command("bait none"); expect(x.view().kit.bait.some(b => b.on)).toBe(false);
    x.command("with fly rod"); expect(baitOf(x.s, x.p, "fly")!.template).toBe("dry_fly");
  });

  it("counts in quick fishing too", () => {
    const x = setup(["fishing_line", "worms"]); x.run("use worms"); expect(baitOf(x.s, x.p, "line")).toBeDefined();
    expect(x.run("fish")).toContain("Something tugs"); expect(x.s.countOf(x.p.id, "worms")).toBe(0);
  });
});

describe("spear fishing", () => {
  it("stays in the shallows, gives less time to strike, and starts with the fish half caught", () => {
    const x = setup(["fish_spear"]); x.command("spot");
    expect(x.view().actions.map(a => a.label)).toEqual(["Wade in"]); expect(x.command("cast deep")).toContain("out of a spear's reach");
    x.command("cast"); const f = x.f(); expect(f.until - f.biteAt).toBe(12_500);
    advanceFishing(x.s, NOW, f.biteAt, new Out()); expect(x.view(f.biteAt).actions.map(a => a.label)).toEqual(["Strike"]);
    x.command("strike", f.biteAt); expect(f).toMatchObject({ phase: "hooked", progress: 45, tension: 45 });
    expect(x.view(f.biteAt).actions.map(a => a.label)).toEqual(["Lift", "Pin it", "Ease off"]);
    f.pull = "tiring"; f.ahead = Array(8).fill("tiring") as typeof f.ahead;
    for (let i = 0; i < 3; i++) x.command("reel", f.biteAt + i * 1000);
    expect(f.phase).toBe("landed");
  });

  it("never mentions a float, a line or a hook", () => {
    const x = setup(["fish_spear"]); let said = "";
    for (let i = 0; i < 4; i++) { x.command("stop", REAL + i * 100_000); delete x.p.attrs!.fished; const at = REAL + i * 100_000 + 50_000; said += x.command("cast", at); const f = x.f(); said += x.command("hook", f.biteAt); for (const m of ["steady", "ease", "ease", "ease"]) said += x.command(m, (f.readyAt += 1)); }
    expect(said.replace(/'fish hook'/g, "").match(/\b(?:float|line|hook)\b/gi)).toBeNull();
  });

  it("will do with any spear, but needs light to see by", () => {
    const x = setup(["spear"]); expect(x.view().kind).toBe("spear"); expect(x.view().blocked).toBeUndefined();
    // The quay keeps its lamps lit; take them away and it's black out there.
    const midnight = NOW + 12 * HOUR, lit = setup(["fish_spear"]); expect(fishingView(lit.s, lit.p, midnight, REAL)!.blocked).toBeUndefined();
    const dark = setup(["fish_spear"]); dark.s.area = { ...dark.s.area, lit: false, tags: ["water"], scenery: dark.s.area.scenery?.filter(x => !/lamp|lantern|light/i.test(JSON.stringify(x))), desc: "The river." } as typeof dark.s.area;
    expect(fishingView(dark.s, dark.p, midnight, REAL)!.blocked).toContain("too dark");
    dark.s.give(dark.p, "fishing_rod", NOW); dark.command("with fishing rod"); expect(fishingView(dark.s, dark.p, midnight, REAL)!.blocked).toBeUndefined();
  });
});

describe("the tackle itself", () => {
  it("has an icon of its own sort and can be made from real things", () => {
    for (const id of Object.keys(TACKLE_ITEMS)) expect(wareIcon(id), id).not.toBe("tent");
    for (const r of TACKLE_RECIPES) for (const id of [r.makes, ...r.uses]) expect(TEMPLATES[id], id).toBeDefined();
  });
  it("is craftable", () => {
    const x = setup(["fish", "knife", "willow_rods", "fishing_line", "firewood", "nails", "cord_length"]);
    x.run("craft cut bait"); expect(x.s.countOf(x.p.id, "cut_bait")).toBe(4);
    x.run("craft fish spear"); expect(x.s.countOf(x.p.id, "fish_spear")).toBe(1);
    x.run("craft cane pole"); expect(x.s.countOf(x.p.id, "cane_pole")).toBe(1);
  });
});

describe("the picture of a catch", () => {
  it("has its own look for every fish there is to catch", async () => {
    const { fishKind } = await import("../public/fishing-fish.js" as string), plain = fishKind("old boot");
    for (const f of Object.values(FISH_SPECIES)) expect(fishKind(f.name), f.name).not.toBe(plain);
    expect(fishKind("redtail surfperch")).not.toBe(fishKind("yellow perch"));
  });
});

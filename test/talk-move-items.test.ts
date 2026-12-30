import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

const T0 = 1_000 * HOUR;
function area(id: string, rng: Rng = mulberry32(7)) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), rng);
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const run = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");

describe("talking to what the room describes", () => {
  it("the ferryman at River Landing can be looked at and talked to, by any of his names", () => {
    const s = area("river_landing");
    const a = player(s);
    for (const name of ["ferryman", "fisherman", "boatman", "the ferry man"]) {
      expect(text(run(s, a, `talk to ${name}`))).toMatch(/[Tt]he ferryman: "/);
    }
    expect(text(run(s, a, "look at nets"))).toContain("Patched nylon nets");
    expect(text(run(s, a, "examine ferryman"))).toContain("rubber apron");
  });

  it("a miss says who is here, and typos still find people", () => {
    const s = area("river_landing");
    const a = player(s);
    const o = text(run(s, a, "talk to wizard"));
    expect(o).toContain('You don\'t see "wizard" here');
    expect(o).toContain("the ferryman");
    expect(text(run(s, a, "talk to feryman"))).toMatch(/[Tt]he ferryman: "/);
    expect(text(run(s, a, "attack ferryman"))).toContain("part of the scenery");
  });
});

describe("moving around", () => {
  it("exit and leave take you out; enter goes in; names work", () => {
    const hall = area("barge_hall");
    const a = player(hall);
    expect(run(hall, a, "exit").transfers[0]?.to).toBe("river_landing");
    const b = player(hall, "Ben");
    expect(run(hall, b, "leave").transfers[0]?.to).toBe("river_landing");
    const land = area("river_landing");
    const c = player(land, "Cy");
    expect(run(land, c, "enter").transfers[0]?.to).toBe("barge_hall");
    const d = player(land, "Di");
    expect(run(land, d, "go to the old bridge").transfers[0]?.to).toBe("old_bridge");
    const e = player(land, "Ed");
    expect(run(land, e, "go inside").transfers[0]?.to).toBe("barge_hall");
  });

  it("leave asks which way when there's no obvious way out", () => {
    const s = area("main_street");
    const a = player(s);
    expect(text(run(s, a, "leave"))).toContain("Leave which way? Exits:");
  });

  it("climb uses up or down; a ferry needs its fare", () => {
    const s = area("old_bridge");
    const a = player(s);
    expect(run(s, a, "climb").transfers[0]?.to).toBe("under_bridge");
    const land = area("river_landing");
    const b = player(land, "Ben");
    for (const i of land.contents(b.id)) if (i.template === "scrap" || i.template === "dollars") land.remove(i.id);
    expect(text(run(land, b, "south"))).toMatch(/The fare: That's \$\d+ or 2 scrap/);
    land.give(b, "scrap", T0, 5);
    const o = run(land, b, "south");
    expect(o.transfers[0]?.to).toBe("marsh_jetty");
    expect(land.countOf(b.id, "scrap")).toBe(3);
  });

  it("locked ways need the right tool; low-energy overland roads need recovery stops", () => {
    const s = area("rail_yard");
    const a = player(s);
    for (const i of s.contents(a.id)) s.remove(i.id);
    expect(text(run(s, a, "in"))).toContain("pry it open");
    expect(text(run(s, a, "pry boxcar"))).toContain("prying tool");
    s.give(a, "crowbar", T0);
    expect(text(run(s, a, "pry boxcar"))).toContain("grinds open");
    expect(run(s, a, "in").transfers[0]?.to).toBe("boxcar");
    const ramp = area("i_onramp");
    const b = player(ramp, "Ben");
    b.needs!.energy = 10;
    const slow = run(ramp, b, "north");
    expect(text(slow)).toContain("recovery stops");
    expect(slow.transfers).toEqual([]);
    run(ramp, b, "stop"); // Test a fresh, rested departure; repeat clicks keep the current journey.
    b.needs!.energy = 100;
    const o = run(ramp, b, "north");
    expect(o.transfers[0]?.to).toBe("i_rest_stop");
    expect(b.needs!.energy).toBeLessThan(90);
    expect(b.needs!.hunger).toBeGreaterThan(0);
  });

  it("hidden ways show up only after a search finds them", () => {
    const s = area("church", scripted([20]));
    const a = player(s);
    expect(text(run(s, a, "look"))).not.toMatch(/\bdown\b/);
    expect(text(run(s, a, "down"))).toContain("can't go down");
    expect(text(run(s, a, "search around"))).toContain("hidden way down");
    expect(text(run(s, a, "look"))).toMatch(/\bdown\b/);
    expect(run(s, a, "down").transfers[0]?.to).toBe("crypt");
  });
});

describe("what items can do", () => {
  it("any blade skins, even an old knife made before knives were tagged", () => {
    const s = area("fields");
    const a = player(s);
    const knife = s.contents(a.id).find((i) => i.template === "knife")!;
    delete knife.attrs; // like an item saved by an older version
    const rabbit = s.here().find((e) => e.template === "rabbit")!;
    rabbit.stats!.hp = 0;
    handle(s, a.id, "attack rabbit", { now: T0, realNow: T0 });
    const o = text(run(s, a, "skin rabbit"));
    expect(o).not.toContain("You need a blade");
  });

  it("missing tools are named, with the items that would do", () => {
    const s = area("fields");
    const a = player(s);
    for (const i of s.contents(a.id)) s.remove(i.id);
    s.spawn("raw_meat", { area: s.area.id }, T0);
    const r = s.here().find((e) => e.template === "rabbit")!;
    r.stats!.hp = 1;
    s.rng = scripted([20, 20, 20, 20]);
    run(s, a, "attack rabbit");
    const o = text(run(s, a, "skin rabbit"));
    expect(o).toMatch(/You need a blade to skin anything \(.*kitchen knife.*would do\)/);
  });

  it("examining an item says what it can be used for", () => {
    const s = area("camp_square");
    const a = player(s);
    expect(text(run(s, a, "examine knife"))).toMatch(/Can be used as: blade, weapon/);
    s.give(a, "rope", T0);
    expect(text(run(s, a, "look rope"))).toContain("to tie with");
  });
});

describe("hunting reads right", () => {
  it("a knife never 'bashes', even one saved before weapons had styles; prey darts aside, not 'dodges'", () => {
    const s = area("fields", scripted([2, 21, 21]));
    const a = player(s);
    const knife = s.contents(a.id).find((i) => i.template === "knife")!;
    delete knife.weapon!.styles;
    run(s, a, "wield knife");
    for (const d of s.here().filter((e) => e.template === "rabbit")) s.remove(d.id);
    const deer = s.here().find((e) => e.template === "deer")!;
    deer.npc!.skittish = false; // so it stays for the next swing
    const o = text(run(s, a, "hunt deer"));
    expect(o).not.toMatch(/bash/);
    expect(o).toMatch(/deer/);
    expect(o).not.toMatch(/dodge|sidestep|arm in the way/);
  });

  it("hunting again keeps after the same animal; surprise requires concealment and only works once", () => {
    const s = area("fields", scripted([2, 21, 21]));
    const a = player(s);
    const deer = s.here().find((e) => e.template === "deer")!;
    deer.npc!.skittish = false;
    a.concealment = { mode: "sneaking", area: s.area.id, until: T0 + 60_000, score: 30, observers: { [deer.id]: { at: T0, detected: false } } };
    const first = text(run(s, a, "hunt deer"));
    expect(first).toContain("strike from concealment");
    const later = handle(s, a.id, "hunt deer", { now: T0 + 5000, realNow: T0 + 5000 });
    const t2 = text(later);
    expect(t2).not.toContain("busy being hunted");
    expect(t2).not.toContain("strike from concealment");
    expect(later.events.find((e) => e.type === "attack" || e.type === "miss")?.target).toBe(deer.id);
  });

  it("a dog that's attacking you does stop you hunting", () => {
    const s = area("fields");
    const a = player(s);
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    dog.attrs = { ...dog.attrs, target: a.id };
    expect(text(run(s, a, "hunt deer"))).toContain("busy being hunted");
  });
});

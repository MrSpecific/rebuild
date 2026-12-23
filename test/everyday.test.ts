import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { setWorldLookup } from "../src/engine/bookmarks";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { WARE_KINDS, wareKind } from "../src/engine/listing";
import { TEMPLATES } from "../src/engine/content";
import { ZONES, getArea, neighbourNames } from "../src/world/world";

setWorldLookup(getArea);

const T0 = 1_000 * HOUR;

function setup(id: string) {
  const def = getArea(id)!;
  const s = new AreaState(def, withConfig(), mulberry32(3));
  s.zones = ZONES;
  s.neighbourNames = neighbourNames(def);
  initArea(s, T0);
  const a = newPlayer(s, "Ana", T0);
  login(s, a.id, T0);
  const go = (line: string) => handle(s, a.id, line, { now: T0, realNow: T0 });
  const run = (line: string) => go(line).messages.filter((m) => Array.isArray(m.to) && m.to.includes(a.id)).map((m) => plain(m.text)).join("\n");
  return { s, a, go, run };
}

describe("long lists", () => {
  it("sums up a big stall by kind, and opens one kind, one word, or everything", () => {
    const { s, run } = setup("fish_market");
    const sells = s.here().find((e) => e.npc?.role === "trader")!.attrs!.sells as string[];
    const summary = run("list");
    expect(summary.split("\n").length).toBeLessThan(16);
    expect(summary).toMatch(/list weapons +.* more/);
    const weapons = run("list weapons");
    expect(weapons).toContain(TEMPLATES.knife!.name);
    expect(weapons).not.toContain(TEMPLATES.canned_food!.name);
    expect(run("list rope")).toMatch(/nylon rope +\$\d+/);
    expect(run("list unicorns")).toContain('No "unicorns" for sale');
    const all = run("list all");
    for (const id of sells) expect(all).toContain(TEMPLATES[id]!.name);
    const shown = WARE_KINDS.flatMap((k) => sells.filter((id) => wareKind(id) === k.id));
    expect(shown.sort()).toEqual([...sells].sort());
  });

  it("shows what you can make now first, and tells the two spears apart", () => {
    const { s, a, run } = setup("camp_bunker");
    s.give(a, "rag", T0, 2);
    const book = run("recipes");
    expect(book).toMatch(/You can make now\n(?:.*\n)*? {2}craft bandage/);
    expect(book).toContain("pipe spear");
    expect(book.split("\n").length).toBeLessThan(25);
    expect(run("recipes all")).toMatch(/craft salve +Work crushed herbs/);
  });
});

describe("everyday commands", () => {
  it("answers exits, where am I and save", () => {
    const { run } = setup("camp_square");
    expect(run("exits")).toContain("north (Pump House Yard)");
    expect(run("where am i")).toContain("Camp Square");
    expect(run("save")).toContain("remembers everything");
  });

  it("handles small gestures itself and leaves anything longer to the game master", () => {
    const { go, run } = setup("camp_square");
    expect(run("smile")).toBe("You smile.");
    expect(run("wave to tom")).toBe("You wave to Old Tom.");
    expect(run("grin at everyone")).toBe("You grin at everyone.");
    expect(go("nod").host).toEqual([]);
    expect(go("wave the flag from the roof").host[0]).toMatchObject({ type: "gm" });
    expect(run("constructor")).toContain("I don't know"); // not Object's own "constructor"
  });

  it("walks toward somewhere you've been by name", () => {
    const { s, a, go, run } = setup("main_street");
    expect(run("go to pump house yard")).toContain("You don't see a way");
    (a.attrs!.visited as string[]).push("pump_house");
    expect(go("go to pump house cellar").transfers).toHaveLength(1);
    expect(a.attrs!.heading).toMatchObject({ area: "pump_house" });
  });

  it("a bare attack turns on whoever is after you, never on a bystander", () => {
    const { s, a, run } = setup("main_street");
    for (const e of s.here()) if (e.npc) s.remove(e.id);
    expect(run("attack")).toBe("There's nobody here to fight.");
    const dog = s.spawn("feral_dog", { area: s.area.id }, T0);
    dog.attrs = { ...dog.attrs, target: a.id };
    const hp = dog.stats!.hp = 500;
    for (let i = 1; i < 12 && dog.stats!.hp === hp; i++) handle(s, a.id, "attack", { now: T0, realNow: T0 + i * 10_000 });
    expect(dog.stats!.hp).toBeLessThan(hp);
  });

  it("scratches words with a knife instead of writing in it", () => {
    const { run } = setup("main_street");
    expect(run("write hello on wall")).toBe('You scratch into the wall with your kitchen knife: "hello"');
  });
});

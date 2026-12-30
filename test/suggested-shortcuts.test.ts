import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { findRecipe, missingFor } from "../src/engine/commands";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { commandLink, plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ZONES, getArea } from "../src/world/world";

const NOW = 1000 * HOUR + 12 * HOUR;
function setup() {
  const s = new AreaState(getArea("fields")!, withConfig(), mulberry32(7));
  s.zones = ZONES; initArea(s, NOW);
  for (const npc of s.here().filter(e => e.npc)) s.remove(npc.id);
  s.weather = { condition: "clear", tempC: 18, windKph: 0, source: "test" };
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW });
  const reply = (line: string) => run(line).messages.filter(m => m.to !== "room" && m.to.includes(p.id)).map(m => m.text).join("\n");
  return { s, p, run, reply };
}
function links(text: string) {
  return [...text.matchAll(/⟦cmd(?:#([^|⟦⟧]*))?\|([^⟦⟧]*)⟧/g)].map(m => ({ command: m[1] === undefined ? m[2]! : decodeURIComponent(m[1]), label: m[2]! }));
}

describe("suggested next actions", () => {
  it("makes missing-material hints actionable and runs the same gathering command as typing", () => {
    const { s, p, run, reply } = setup();
    s.give(p, "firewood", NOW);
    const hint = reply("build fire");
    expect(plain(hint)).toContain("'find wood'");
    const shortcut = links(hint).find(l => l.command === "find wood");
    expect(shortcut).toEqual({ command: "find wood", label: "find wood" });
    const result = run(shortcut!.command);
    expect(result.host.some(h => h.type === "gm")).toBe(false);
    const typed = setup();
    typed.s.give(typed.p, "firewood", NOW);
    typed.reply("build fire");
    expect(result.messages.map(m => plain(m.text))).toEqual(typed.run("find wood").messages.map(m => plain(m.text)));
  });
  it("targets a tool lying nearby by ID, and taking it resolves the missing-tool hint", () => {
    const { s, p, run } = setup();
    for (const item of s.held(p.id)) s.remove(item.id);
    const rope = s.spawn("rope", { area: s.area.id }, NOW);
    const recipe = findRecipe("shelter")!;
    const hint = missingFor(s, p, recipe).join(" ");
    expect(links(hint)).toContainEqual({ command: `take #${rope.id}`, label: rope.name });
    expect(plain(hint)).not.toContain(rope.id);
    run(`take #${rope.id}`);
    expect(rope.loc.in).toBe(p.id);
    expect(missingFor(s, p, recipe).join(" ")).not.toContain("(kept)");
    expect(links(missingFor(s, p, recipe, true).join(" "))).toEqual([]);
  });
  it("links cooking filters and recipe help without changing their displayed text", () => {
    const { reply } = setup();
    const commands = links(reply("cook recipes")).map(l => l.command);
    expect(commands).toEqual(expect.arrayContaining(["cook recipes meat", "cook recipes trail fuel", "cook jerky", "preserve recipes"]));
  });
  it("a water-treatment hint purifies the exact bottle instead of another similar one", () => {
    const { s, p, run, reply } = setup();
    const other = s.give(p, "murky_water", NOW);
    const bottle = s.give(p, "empty_plastic_bottle", NOW);
    s.give(p, "purification_tablets", NOW);
    s.weather = { ...s.weather!, condition: "rain" };
    const hint = reply(`collect rainwater in #${bottle.id}`);
    expect(links(hint)).toContainEqual({ command: `purify #${bottle.id}`, label: "purify it" });
    expect(links(hint)).toContainEqual({ command: "boil water", label: "boil" });
    run(links(hint).find(l => l.command.startsWith("purify "))!.command);
    expect(bottle.template).toBe("water_bottle");
    expect(other.template).toBe("murky_water");
  });
});

/** Run the actual transcript renderer with just the DOM operations these inline prompts use. */
class Element {
  childNodes: (Element | string)[] = [];
  className = ""; textContent = ""; tabIndex = -1;
  attrs: Record<string, string> = {};
  listeners: Record<string, (event?: { key: string; preventDefault(): void }) => void> = {};
  classList = { add: () => {} };
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  append(...children: (Element | string)[]) { this.childNodes.push(...children); }
  appendChild(child: Element) { this.append(child); return child; }
  addEventListener(name: string, callback: Element["listeners"][string]) { this.listeners[name] = callback; }
}
it("renders shortcuts as keyboard-accessible actions and sends their exact commands on click, Enter, and Space", () => {
  const page = readFileSync("public/index.html", "utf8");
  const code = page.slice(page.indexOf("  function print(text, cls, where)"), page.indexOf("\n  function bar("));
  const tags = page.match(/  const TAG_RE = .+;/)![0];
  const out = new Element(), send = vi.fn();
  const print = runInNewContext(`${tags}\n${code}\nprint`, {
    following: false, $: () => undefined, document: { hidden: false, createElement: () => new Element() },
    narrow: { matches: false }, out, send, printed: () => {},
  }) as (text: string) => void;
  print(`You can ${commandLink("purify #specific-water", "purify this water")}, or ⟦cmd|find wood⟧.`);
  const line = out.childNodes[0] as Element;
  const [water, wood] = line.childNodes.filter((e): e is Element => e instanceof Element);
  expect(water!.textContent).toBe("purify this water");
  expect(water!.attrs.role).toBe("button"); expect(water!.tabIndex).toBe(0);
  water!.listeners.click!();
  expect(send).toHaveBeenLastCalledWith("purify #specific-water", "purify this water");
  for (const key of ["Enter", " "]) {
    const preventDefault = vi.fn();
    wood!.listeners.keydown!({ key, preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(send).toHaveBeenLastCalledWith("find wood", "find wood");
  }
  const calls = send.mock.calls.length;
  wood!.listeners.keydown!({ key: "Escape", preventDefault: vi.fn() });
  expect(send).toHaveBeenCalledTimes(calls);
});

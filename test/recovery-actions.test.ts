import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
// @ts-expect-error browser module
import { actionIcon } from "../public/action-icons.js";
import { actionView } from "../src/engine/actions";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { AreaState } from "../src/engine/state";
import { addStatus } from "../src/engine/statuses";
import { panelView } from "../src/engine/ui";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "test", name: "Camp", desc: "", region: "r", outdoor: false, tags: ["lit", "shelter"], exits: [] }, withConfig());
  s.initialized = true; s.now = NOW;
  const p = newPlayer(s, "Ana", NOW); login(s, p.id, NOW);
  const foe = s.spawn("raider", { area: s.area.id }, NOW);
  p.player!.repeatAction = { line: `attack #${foe.id}`, label: "Attack raider", area: s.area.id, target: foe.id };
  const run = (cmd: string) => handle(s, p.id, cmd, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  const view = () => actionView(s, p, NOW);
  return { s, p, run, view };
}

describe("recovery shortcuts", () => {
  it.each(["sleep", "rest"] as const)("replaces normal actions during %s and restores them after getting up", mode => {
    const { s, p, run, view } = setup();
    const repeat = structuredClone(p.player!.repeatAction);
    p.conditions = { resting: mode };
    expect(view()).toMatchObject({ canAct: false, targets: [], recent: [], recovery: [
      { label: mode === "sleep" ? "Wake up" : "Get up", cmd: mode === "sleep" ? "wake" : "stand" },
    ] });
    expect(view().repeat).toBeUndefined();
    expect(p.player!.repeatAction).toEqual(repeat);
    run(view().recovery![0]!.cmd);
    expect(view().recovery).toBeUndefined();
    expect(view().canAct).toBe(true);
    expect(view().targets.length).toBeGreaterThan(0);
    expect(view().repeat).toBeDefined();
    expect(panelView(s, p, NOW).items.some(i => i.actions.some(a => a.cmd.startsWith("drink ")))).toBe(true);
  });

  it("shows recovery waiting while unconscious, even with sleep or knockdown also set", () => {
    const { p, s, run, view } = setup();
    p.conditions = { unconsciousUntil: NOW + HOUR, resting: "sleep" };
    addStatus(s, p, "knocked_down", NOW);
    expect(view().recovery).toEqual([{ label: "Wait to recover", cmd: "wait" }]);
    expect(view().targets).toEqual([]);
    expect(run("wait")).toContain("You're unconscious");
    expect(p.conditions.unconsciousUntil).toBe(NOW + HOUR);
    delete p.conditions.resting; p.statuses = {};
    expect(actionView(s, p, NOW + HOUR).recovery).toBeUndefined();
  });

  it("offers a working get-up action after a knockdown, but not while bound or dead", () => {
    const { s, p, view, run } = setup();
    addStatus(s, p, "knocked_down", NOW);
    expect(view().recovery).toEqual([{ label: "Get up", cmd: "stand" }]);
    run("stand");
    expect(view().recovery).toBeUndefined();
    p.conditions = { resting: "sleep", bound: true };
    expect(view().recovery).toEqual([]);
    p.conditions = { dead: true, unconsciousUntil: NOW + HOUR };
    expect(view().recovery).toEqual([]);
  });

  it.each(["sleep", "unconscious"])("hides physical inventory shortcuts during %s while keeping inspection available", mode => {
    const { s, p } = setup();
    p.conditions = mode === "sleep" ? { resting: "sleep" } : { unconsciousUntil: NOW + HOUR };
    const panel = panelView(s, p, NOW);
    expect(panel.items.length).toBeGreaterThan(0);
    for (const item of panel.items) {
      expect(item.actions).toEqual([{ label: "Inspect", cmd: `inspect #${item.id}` }]);
      expect(item.fits).toEqual([]); expect(item.movable).toBeUndefined();
    }
  });
});

/** Exercise the actual page renderer, including its cache, with a minimal DOM. */
class Element {
  children: (Element | string)[] = [];
  title = ""; className = ""; scrollLeft = 0;
  click?: () => void;
  classList = { add: () => {}, remove: () => {} };
  set textContent(text: string) { this.children = text ? [text] : []; }
  append(...children: (Element | string)[]) { this.children.push(...children); }
  appendChild(child: Element) { this.append(child); return child; }
  prepend(child: Element) { this.children.unshift(child); }
  addEventListener(_event: string, callback: () => void) { this.click = callback; }
  setAttribute() {}
  querySelector() { return null; }
  querySelectorAll(): Element[] { return []; }
}

it("redraws quick actions on sleep, knockout and recovery even when the exits and fight haven't changed", () => {
  const html = readFileSync("public/index.html", "utf8");
  const code = html.slice(html.indexOf("  const QUICK ="), html.indexOf("\n  drawQuick();"));
  const bar = new Element(), commandList = new Element(), repeatToggle = new Element(), send = vi.fn();
  bar.append(commandList, repeatToggle);
  const ctx = { $: (id: string) => id === "quickCommands" ? commandList : bar, document: { createElement: () => new Element() },
    fightMoves: () => [["Reload", "reload"]], SHORT: { north: "n" }, iconEl: () => new Element(), actionIcon, send, showTab: vi.fn(), sheet: vi.fn() };
  const draw = runInNewContext(`${code}\ndrawQuick`, ctx) as (exits: unknown[], fight?: unknown, recovery?: { label: string; cmd: string }[], sneaking?: boolean, longJourney?: boolean, journeyStop?: boolean, fishing?: boolean, travel?: { paused: boolean; canTurnBack: boolean }) => void;
  const exits = [{ dir: "north", to: "Road" }];
  const commands = () => commandList.children.filter((e): e is Element => e instanceof Element).map(e => e.title).filter(Boolean);
  draw(exits);
  const normal = commands();
  expect(normal).toContain("search"); expect(normal).toContain("Go north to Road"); expect(normal).toContain("reload");
  for (const [label, cmd] of [["Wake up", "wake"], ["Wait to recover", "wait"], ["Get up", "stand"]]) {
    draw(exits, undefined, [{ label: label!, cmd: cmd! }]);
    expect(commands()).toEqual([cmd]);
    (commandList.children[0] as Element).click!();
    expect(send).toHaveBeenLastCalledWith(cmd);
  }
  draw(exits, undefined, []);
  expect(commandList.children).toEqual([]);
  draw(exits);
  expect(commands()).toEqual(normal);
  draw(exits, undefined, undefined, true, true);
  expect(commands()).toEqual(["stop", "look", "inventory", "help"]);
  draw(exits, undefined, undefined, false, false, false, false, { paused: false, canTurnBack: true });
  expect(commands()).toEqual(["turn back", "stop", "look", "inventory", "help"]);
  (commandList.children[0] as Element).click!(); expect(send).toHaveBeenLastCalledWith("turn back");
  draw(exits, undefined, undefined, false, false, false, false, { paused: false, canTurnBack: false });
  expect(commands()).not.toContain("turn back");
  (commandList.children[0] as Element).click!();
  expect(send).toHaveBeenLastCalledWith("stop");
  (commandList.children[2] as Element).click!();
  expect(ctx.showTab).toHaveBeenCalledWith("pack");
  draw(exits, undefined, undefined, false, false);
  expect(commands()).toEqual(normal);
  // Redrawing commands must preserve the menu buttons, their state and their listeners.
  expect(bar.children).toEqual([commandList, repeatToggle]);
  const quickMarkup = html.slice(html.indexOf('<div id="quick"'), html.indexOf('<section id="trade"'));
  expect(quickMarkup).toMatch(/id="quickCommands"[\s\S]*id="actionsToggle"/);
  expect(quickMarkup).not.toContain('id="combatToggle"');
  const promptMarkup = html.slice(html.indexOf('<form id="cmd"'), html.indexOf('</form>', html.indexOf('<form id="cmd"')));
  expect(promptMarkup).not.toContain('id="actionsToggle"');
  expect(promptMarkup).toMatch(/id="combatToggle"[^>]*><svg[^>]*>[\s\S]*?<\/svg><\/button>\s*<button[^>]*id="radioToggle"/);
});

it("offers the turning ahead on the road for as long as it's ahead, and the way to it beside the exit", () => {
  const html = readFileSync("public/index.html", "utf8");
  const code = html.slice(html.indexOf("  const QUICK ="), html.indexOf("\n  drawQuick();"));
  const bar = new Element(), commandList = new Element(), send = vi.fn(), setTimeout = vi.fn(() => 1), clearTimeout = vi.fn();
  bar.append(commandList);
  const ctx = { $: (id: string) => id === "quickCommands" ? commandList : bar, document: { createElement: () => new Element() }, setTimeout, clearTimeout,
    fightMoves: () => [], SHORT: { south: "s" }, iconEl: () => new Element(), actionIcon, send, showTab: vi.fn(), sheet: vi.fn() };
  const draw = runInNewContext(`${code}\ndrawQuick`, ctx) as (exits: unknown[], ...rest: unknown[]) => void;
  const press = (label: string) => (commandList.children as Element[]).find((b) => b.children.includes(label))!.click!();
  const road = { dir: "south", to: "Corvallis", forks: [{ name: "Alpine Turning", sign: "Alpine", cmd: "south to Alpine Turning" }] };
  draw([road]);
  (commandList.children as Element[]).find((b) => /Alpine Turning/.test(b.title))!.click!();
  expect(send).toHaveBeenLastCalledWith("south to Alpine Turning");
  draw([road], undefined, undefined, false, false, false, false, { paused: false, fork: { name: "Alpine Turning", sign: "Alpine", inMs: 9_000 } });
  press("Turn off"); expect(send).toHaveBeenLastCalledWith("turn off");
  expect(setTimeout).toHaveBeenLastCalledWith(expect.any(Function), 9_000);
  draw([road], undefined, undefined, false, false, false, false, { paused: false, turning: "Alpine Turning" });
  expect(clearTimeout).toHaveBeenCalledTimes(1);
  press("Carry on"); expect(send).toHaveBeenLastCalledWith("carry on");
});

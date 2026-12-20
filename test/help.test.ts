import { describe, expect, it } from "vitest";
import { COMMANDS } from "../src/engine/commands";
import { withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { HELP_TOPICS, entryWords } from "../src/engine/help";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ZONES, getArea } from "../src/world/world";

function setup() {
  const s = new AreaState(getArea("camp_bunker")!, withConfig(), mulberry32(1));
  s.zones = ZONES;
  initArea(s, 0);
  const a = newPlayer(s, "Ana", 0);
  login(s, a.id, 0);
  const raw = (line: string) => handle(s, a.id, line, { now: 0, realNow: 0 }).messages.filter((m) => m.to !== "room").map((m) => m.text).join("\n");
  return { run: (line: string) => plain(raw(line)), raw };
}

describe("help", () => {
  it("every command is covered by some help entry", () => {
    const covered = new Set(HELP_TOPICS.flatMap((tp) => tp.entries.flatMap(entryWords)).map((w) => COMMANDS[w]).filter(Boolean));
    const missing = [...new Set(Object.entries(COMMANDS).filter(([, h]) => !covered.has(h)).map(([k]) => k))];
    expect(missing).toEqual([]);
  });

  it("an overview of colored, clickable topics", () => {
    const { run, raw } = setup();
    expect(run("help")).toContain("help moving");
    expect(raw("help")).toContain("⟦cmd|help survival⟧");
  });

  it("help <topic>, help <command> with its other words, and a nearest guess", () => {
    const { run } = setup();
    expect(run("help fighting")).toContain("trip <target>");
    const yank = run("help yank");
    expect(yank).toMatch(/pull/);
    const get = run("help grab");
    expect(get).toContain("get <item>");
    expect(get).toMatch(/Also: .*take/);
    expect(run("help fihgting")).toContain("Did you mean");
  });
});

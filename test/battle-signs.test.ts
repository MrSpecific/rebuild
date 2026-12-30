import { describe, expect, it } from "vitest";
import { battleSigns } from "../src/engine/battle-signs";
import { exitsView, wayOutOf } from "../src/engine/commands";
import { withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { tacticLine, type Tactic } from "../src/engine/fight-lines";
import { plain } from "../src/engine/markup";
import { mulberry32 } from "../src/engine/rng";
import { AreaState, Out } from "../src/engine/state";
import { fightView } from "../src/engine/ui";
import { ZONES, getArea } from "../src/world/world";

const T0 = 500 * 3600_000;
function setup(foes: string[]) {
  const s = new AreaState(getArea("main_street")!, withConfig({ minds: { enabled: false } } as never), mulberry32(3));
  s.zones = ZONES; initArea(s, T0);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const ana = newPlayer(s, "Ana", T0); login(s, ana.id, T0);
  const them = foes.map((id) => { const f = s.spawn(id, { area: s.area.id }, T0); f.attrs = { ...f.attrs, target: ana.id }; return f; });
  const signs = () => { const out = new Out(); battleSigns(s, out, T0); return out.messages.map((m) => m.text); };
  return { s, ana, them, signs };
}

describe("how a fight is going", () => {
  it("suggests leaving once when it turns dire, not every blow, and again only in another fight", () => {
    const { s, ana, them, signs } = setup(["raider", "raider", "raider", "raider"]);
    ana.stats!.hp = 4;
    const first = signs();
    expect(first).toHaveLength(1);
    expect(first[0]).toContain("⟦beat#warn|");
    expect(signs()).toEqual([]);
    expect(fightView(s, ana, T0)!.tide).toMatchObject({ dire: true });
    for (const f of them) delete f.attrs!.target;
    expect(signs()).toEqual([]);
    for (const f of them) f.attrs!.target = ana.id;
    expect(signs()).toHaveLength(1);
  });
  it("says so when you turn it round, and nothing about a fight that was never in doubt", () => {
    const { s, ana, them, signs } = setup(["raider", "raider", "raider", "raider"]);
    signs();
    for (const f of them.slice(1)) s.remove(f.id);
    them[0]!.stats!.hp = 1; ana.stats!.hp = ana.stats!.maxHp = 80;
    expect(signs()).toHaveLength(1);
    const easy = setup(["raider"]);
    easy.them[0]!.stats!.hp = 1; easy.ana.stats!.hp = easy.ana.stats!.maxHp = 80;
    expect(easy.signs()).toEqual([]);
  });
  it("marks the ways out somebody's standing in, and points to one that's clear", () => {
    const { s, ana } = setup(["raider", "raider", "raider", "raider", "raider", "raider", "raider", "raider"]);
    const held = exitsView(s, ana).filter((x) => x.held);
    expect(held.length).toBeGreaterThan(0);
    expect(held.map((x) => x.dir)).not.toContain(wayOutOf(s, ana));
    expect(wayOutOf(s, ana)).toBeDefined();
    for (const x of held) expect(x.held!.by).not.toMatch(/,/);
  });
  it("shows what somebody's about to do", () => {
    const { s, ana, them } = setup(["raider"]);
    them[0]!.attrs!.intent = { kind: "windup", target: ana.id, until: T0 + 9000 };
    expect(fightView(s, ana, T0, T0)!.foes[0]).toMatchObject({ about: "winding up to hit you hard", threat: expect.any(Number) });
    expect(fightView(s, ana, T0, T0 + 10_000)!.foes[0]!.about).toBeUndefined();
  });
  it("has whole sentences for every move, armed or not, whoever it's aimed at", () => {
    const { s, ana, them } = setup(["raider", "raider"]);
    const kinds: Tactic[] = ["aim", "windup", "flank", "fallback", "drag", "pin", "rally", "grit", "spring", "patch", "withdraw", "run", "falter", "abandon", "backing", "whiff"];
    for (const k of kinds) for (const weapon of ["a battered 9mm pistol", undefined]) for (const target of [ana, undefined]) {
      const seen = new Set<string>();
      for (let i = 0; i < 6; i++) {
        const said = tacticLine(s, them[0]!, k, target, { weapon, x: "Rook" });
        for (const line of Object.values(said)) { expect(plain(line), k).not.toMatch(/[{}[\]<>|]|undefined|\byou (?:is|was)\b/); expect(line).toMatch(/^["A-Z].*\.$/); }
        seen.add(said.target);
      }
      if (target) expect(seen.size, k).toBeGreaterThan(1);
    }
  });
});

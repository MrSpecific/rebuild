import { describe, expect, it } from "vitest";
import { aimOf, holdAim, keepsAim } from "../src/engine/aiming";
import { holderOf } from "../src/engine/grappling";
import { npcTurn, readyIn } from "../src/engine/combat";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, tick } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { powerThreshold } from "../src/engine/progression";
import { scripted } from "../src/engine/rng";
import { AreaState, isAwake } from "../src/engine/state";
import { concealed, sneaking } from "../src/engine/stealth";
import { fightView } from "../src/engine/ui";
import { strikeView } from "../src/engine/ways";
import { setRange } from "../src/engine/tactics";
import type { AreaDef, Entity, Outcome } from "../src/engine/types";

const NOW = 1000 * HOUR;
const field: AreaDef = { id: "field", name: "Field", desc: "Open ground.", region: "r", outdoor: false, tags: ["shelter", "lit"], exits: [{ dir: "north", to: "road" }] };
const text = (out: Outcome, who?: Entity) => out.messages.filter((m) => !who || (m.to === "room" ? !m.except?.includes(who.id) : m.to.includes(who.id))).map((m) => plain(m.text)).join("\n");

function setup(roll = 10) {
  const s = new AreaState(structuredClone(field), withConfig({ minds: { enabled: false } }), scripted([roll]));
  initArea(s, NOW);
  for (const e of s.here()) s.remove(e.id);
  const a = newPlayer(s, "Ana", NOW); login(s, a.id, NOW);
  let real = NOW;
  const g = {
    s, a, luck: (...n: number[]) => { s.rng = scripted(n); },
    /** So many real ms after the last. */
    run: (line: string, after = 10_000) => { real += after; return handle(s, a.id, line, { now: NOW + (real - NOW) * 4, realNow: real }); },
    real: () => real, now: () => NOW + (real - NOW) * 4,
    foe: (hp = 100, id = "raider") => { const e = s.spawn(id, { area: s.area.id }, NOW); e.stats!.hp = e.stats!.maxHp = hp; return e; },
    wield: (id: string, ammo?: string, n = 30) => { const w = s.give(a, id, NOW); if (ammo && n) s.give(a, ammo, NOW, n); a.equipment = { ...a.equipment, weapon: w.id }; return w; },
    sneak: () => { (a.skills ??= {}).stealth = { xp: powerThreshold(s, 17) }; g.luck(10); g.run("sneak"); expect(sneaking(a)).toBe(true); },
  };
  return g;
}

describe("aiming", () => {
  it("is still there after losing the connection for longer than it would have held", () => {
    const g = setup(); g.wield("glock_19", "ammo_9mm"); const f = g.foe();
    g.run("aim at raider");
    const went = g.real() + 20_000, back = went + 29_000;
    expect(aimOf(g.s, g.a, back)).toBeUndefined();
    holdAim(g.s, g.a, went, back);
    expect(aimOf(g.s, g.a, back)?.target).toBe(f.id);
    expect(strikeView(g.s, g.a, back).aim).toMatchObject({ ms: 0, holdMs: 30_000 });
    // One that had lapsed before they went stays lapsed.
    holdAim(g.s, g.a, back + 60_000, back + 61_000);
    expect(aimOf(g.s, g.a, back + 61_000)).toBeUndefined();
  });
  it("adds more the longer it's held, and is spent by the shot", () => {
    const g = setup(); g.wield("glock_19", "ammo_9mm"); const f = g.foe();
    g.run("aim at raider");
    expect(text(g.run(`shoot #${f.id}`, 1000))).toContain("(aimed +2)");
    expect(g.a.attrs!.aim).toBeUndefined();
    expect(text(g.run(`shoot #${f.id}`))).not.toContain("aimed");
    g.run("aim");
    expect(text(g.run("attack", 4000))).toContain("(aimed +4)");
  });
  it("counts for more from hiding, and doesn't give you away", () => {
    const g = setup(); g.wield("ruger_american", "ammo_308"); const f = g.foe(100, "deer");
    g.sneak();
    g.run("aim deer");
    expect(concealed(g.s, g.a, g.now())).toBe(true);
    g.luck(16);
    const out = text(g.run(`shoot #${f.id}`, 4000));
    expect(out).toContain("(aimed +6)");
    expect(out).toContain("critical");
  });
  it("starts after what's left of the last shot", () => {
    const g = setup(); g.wield("glock_19", "ammo_9mm"); g.foe();
    g.run("shoot raider");
    g.run("aim raider", 500);
    const v = strikeView(g.s, g.a, g.real());
    expect(v.aim).toMatchObject({ ms: 3000, total: 2000 });
  });
  it("reloads an empty gun first, and won't aim with nothing to load", () => {
    const g = setup(); const w = g.wield("glock_19", "ammo_9mm"); g.foe(); w.attrs = { ...w.attrs, spent: 8 };
    expect(text(g.run("aim raider"))).toContain("You reload");
    expect(readyIn(g.s, g.a, g.real(), g.now()).why).toBe("recovering");
    expect(strikeView(g.s, g.a, g.real()).reloading).toBe(true);
    expect(strikeView(g.s, g.a, g.real()).recoverMs).toBeGreaterThan(0);
    expect(strikeView(g.s, g.a, g.real()).aim!.ms).toBe(3500);
    const h = setup(); h.wield("ruger_american"); h.foe();
    expect(text(h.run("aim raider"))).toContain("nothing left to load");
    expect(h.a.attrs!.aim).toBeUndefined();
  });
  it("is spoiled by being hurt, by doing something else and by waiting too long, not by looking or talking", () => {
    const g = setup(20); g.wield("glock_19", "ammo_9mm"); const f = g.foe();
    g.run("aim raider"); g.run("look", 500); g.run("say Easy now", 500);
    expect(aimOf(g.s, g.a, g.real())).toBeDefined();
    g.run("cover", 500);
    expect(g.a.attrs!.aim).toBeUndefined();
    g.run("aim raider");
    expect(aimOf(g.s, g.a, g.real() + 60_000)).toBeUndefined();
    f.attrs = { ...f.attrs, target: g.a.id }; setRange(g.s, f, g.a, "close", g.now());
    expect(text(npcTurn(g.s, f, g.now(), g.real() + 9000), g.a)).toContain("throws off your aim");
    expect(g.a.attrs!.aim).toBeUndefined();
    expect(keepsAim("north")).toBe(false);
  });
  it("works for throwing, from the hand or the pack", () => {
    const g = setup(); const f = g.foe(100, "rabbit"), knife = g.s.get(g.a.equipment!.weapon)!; g.luck(10);
    expect(text(g.run("aim knife at rabbit"))).toContain("knife");
    expect(text(g.run(`throw #${knife.id} at #${f.id}`, 4000))).toContain("(aimed +4)");
    const h = setup(); const r = h.foe(); h.wield("glock_19", "ammo_9mm");
    h.run("aim knife at raider");
    const out = text(h.run(`attack #${r.id}`, 4000));
    expect(out).toMatch(/throw|fling|let fly|hurl|glancing/); expect(out).toContain("aimed +4");
  });
  it("lets a nervous animal that sees it coming run", () => {
    const g = setup(1); g.wield("ruger_american", "ammo_308"); g.foe(20, "deer");
    const out = g.run("aim deer");
    expect(out.transfers.length).toBe(1);
    expect(aimOf(g.s, g.a, g.real())).toBeUndefined();
  });
  it("isn't allowed in safe places", () => {
    const g = setup(); g.foe(); g.s.area.safe = true;
    expect(text(g.run("aim raider"))).toContain("safe place");
  });
});

describe("knocking people out", () => {
  it("can be done with one good blow", () => {
    const g = setup(); const f = g.foe(30); g.luck(20, 3, 3, 1);
    g.run("knock out raider");
    expect(isAwake(f, g.now())).toBe(false);
    expect(f.stats!.hp).toBeGreaterThan(0);
  });
  it("uses the butt of a gun, not a bullet", () => {
    const g = setup(); g.wield("glock_19", "ammo_9mm"); g.foe();
    g.run("subdue raider");
    expect(g.s.countOf(g.a.id, "ammo_9mm")).toBe(30);
  });
});

describe("grappling", () => {
  it("holds, then chokes out", () => {
    const g = setup(15); const f = g.foe(20);
    expect(text(g.run("grapple raider"))).toContain("get your arms around");
    expect(holderOf(g.s, f, g.now())?.id).toBe(g.a.id);
    expect(fightView(g.s, g.a, g.now())!.foes[0]!.held).toBe("you");
    for (let i = 0; i < 3; i++) g.run("grapple", 1600);
    expect(isAwake(f, g.now())).toBe(false);
    expect(f.attrs!.heldBy).toBeUndefined();
  });
  it("keeps them from hitting back until they get loose", () => {
    const g = setup(15); const f = g.foe();
    g.run("grapple raider"); g.luck(5); const hp = g.a.stats!.hp;
    expect(text(tick(g.s, g.now(), g.real() + 6000), g.a)).toContain("strains against your grip");
    expect(g.a.stats!.hp).toBe(hp);
    g.luck(20);
    expect(text(tick(g.s, g.now(), g.real() + 12_000), g.a)).toContain("breaks out of your grip");
    expect(holderOf(g.s, f, g.now())).toBeUndefined();
  });
  it("from behind goes quicker and quietly", () => {
    const g = setup(); const f = g.foe(20); g.sneak(); g.luck(10);
    expect(text(g.run("grapple raider"))).toContain("before they know you're there");
    g.run("choke raider", 1600);
    expect(isAwake(f, g.now())).toBe(false);
    expect(sneaking(g.a)).toBe(true);
  });
  it("lets you tie them up, or let go", () => {
    const g = setup(15); const f = g.foe(); g.s.give(g.a, "rope", NOW);
    g.run("grapple raider");
    expect(text(g.run("let go", 1600))).toContain("You let go");
    g.run("grapple raider", 1600); g.run("tie raider", 1600);
    expect(f.conditions?.bound).toBeTruthy();
    expect(f.statuses?.held).toBeUndefined();
  });
  it("can be got out of by a player", () => {
    const g = setup(); const f = g.foe();
    (g.a.attrs ??= {}).heldBy = { id: f.id, squeezed: 0 }; g.a.statuses = { held: { until: g.now() + HOUR, stacks: 1, since: NOW, at: NOW } };
    expect(text(g.run("north"))).toContain("struggle");
    g.luck(20);
    expect(text(g.run("struggle"))).toContain("tear yourself free");
  });
});

describe("the attack menu", () => {
  it("offers what the weapon can do", () => {
    const g = setup(); const ids = () => strikeView(g.s, g.a, g.real()).ways.map((w) => w.id);
    expect(ids()).toEqual(["stab", "slash", "throw", "grapple", "subdue"].sort((a, b) => ids().indexOf(a) - ids().indexOf(b)));
    g.wield("glock_19", "ammo_9mm", 5);
    expect(ids()).toEqual(["shoot", "bash", "grapple", "subdue"]);
    expect(strikeView(g.s, g.a, g.real()).gun).toEqual({ ready: 5, size: 8, canReload: false });
    delete g.a.equipment!.weapon;
    expect(ids()).toEqual(["unarmed", "grapple", "subdue"]);
  });
  it("every way works", () => {
    for (const id of ["knife", "glock_19", ""]) {
      const probe = setup(); if (id) probe.wield(id, "ammo_9mm"); else delete probe.a.equipment!.weapon;
      for (const [i] of strikeView(probe.s, probe.a, probe.real()).ways.entries()) {
        const g = setup(); if (id) g.wield(id, "ammo_9mm"); else delete g.a.equipment!.weapon; const f = g.foe();
        const w = strikeView(g.s, g.a, g.real()).ways[i]!;
        expect(text(g.run(w.cmd.replace("{t}", `#${f.id}`))), w.id).toMatch(new RegExp(f.name, "i"));
        expect((f.attrs?.hitBy as Record<string, number>)?.[g.a.id], w.id).toBeDefined();
      }
    }
  });
});

import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { npcTurn } from "../src/engine/combat";
import { recoveryLeft } from "../src/engine/switching";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { arrive, handle, initArea, login, logout, newPlayer } from "../src/engine/engine";
import { modViews, modsOf, silenced } from "../src/engine/gear-mods";
import { plain } from "../src/engine/markup";
import { powerThreshold } from "../src/engine/progression";
import { deedsOf } from "../src/engine/reputation";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { canSee, concealed, noticesShot, shooterStealth, sneaking } from "../src/engine/stealth";
import { ownTrip } from "../src/engine/trips";
import { panelView } from "../src/engine/ui";
import { getArea } from "../src/world/world";
import type { AreaDef, Entity, Outcome, Skill } from "../src/engine/types";

const NOW = 1000 * HOUR;
const camp: AreaDef = { id: "camp", name: "Camp", desc: "Quiet ruins.", region: "r", outdoor: false, tags: ["shelter", "lit"], exits: [{ dir: "north", to: "road" }] };
const text = (out: Outcome, who?: Entity) => out.messages.filter((m) => !who || m.to === who.id || !m.to).map((m) => plain(m.text)).join("\n");

function setup(area: AreaDef = camp) {
  const s = new AreaState(structuredClone(area), withConfig({ minds: { enabled: false } }), scripted([10]));
  initArea(s, NOW);
  for (const e of s.here()) s.remove(e.id);
  const a = newPlayer(s, "Ana", NOW); login(s, a.id, NOW);
  a.needs = { hunger: 10, thirst: 10, energy: 100 };
  let now = NOW;
  /** Each command comes a game minute (and a real one) after the last. */
  const run = (line: string) => { now += MINUTE; return handle(s, a.id, line, { now, realNow: now }); };
  const level = (who: Entity, skill: Skill, value: number) => { (who.skills ??= {})[skill] = { xp: powerThreshold(s, value) }; };
  const luck = (n: number) => { s.rng = scripted([n]); };
  const foe = (hp = 100, id = "raider") => {
    const e = s.spawn(id, { area: s.area.id }, NOW);
    e.stats!.hp = e.stats!.maxHp = hp;
    return e;
  };
  const wield = (id: string, ammo?: string) => {
    const w = s.give(a, id, NOW);
    if (ammo) s.give(a, ammo, NOW, 30);
    a.equipment = { ...a.equipment, weapon: w.id };
    return w;
  };
  /** Sneaking, and good enough at it that only the best would notice. */
  const sneak = () => { level(a, "stealth", 17); luck(10); const out = run("sneak"); expect(sneaking(a)).toBe(true); return out; };
  return { s, a, run, level, luck, foe, wield, sneak, at: () => now };
}

describe("sneaking until something stops you", () => {
  it("starts with a plain 'sneak', lasts, and stops when asked", () => {
    const g = setup();
    expect(text(g.sneak())).toContain("You start sneaking.");
    for (let i = 0; i < 20; i++) g.run("look");
    expect(concealed(g.s, g.a, g.at())).toBe(true);
    expect(panelView(g.s, g.a, g.at()).sneaking).toBe(true);
    expect(text(g.run("sneak"))).toContain("already sneaking");
    const out = text(g.run("stop sneaking"));
    expect(out).toContain("You stop sneaking.");
    expect(out).not.toContain("no longer");
    expect(sneaking(g.a)).toBe(false);
    expect(panelView(g.s, g.a, g.at()).sneaking).toBeUndefined();
    g.sneak();
    expect(text(g.run("stop"))).toContain("You stop sneaking.");
  });

  it("carries through ordinary moves, with a new roll in each place, and takes as long as sneaking does", () => {
    const g = setup({ ...camp, outdoor: true });
    g.sneak();
    const energy = g.a.needs!.energy!;
    const out = g.run("north");
    expect(out.transfers.map((t) => t.entity)).toContain(g.a.id);
    expect(energy - g.a.needs!.energy!).toBeGreaterThan(g.s.config.stealth.sneakEnergy);
    const dest = setup({ ...camp, id: "road" });
    dest.s.remove(dest.a.id);
    const guard = dest.foe();
    const me = dest.s.receive(JSON.parse(JSON.stringify(g.s.extract(g.a.id))))!;
    dest.luck(10);
    const got = arrive(dest.s, me.id, g.at(), "north");
    expect(sneaking(me)).toBe(true);
    expect(canSee(dest.s, guard, me, g.at())).toBe(false);
    expect(text(got)).toContain("Nobody has noticed you.");
  });

  it("one quiet move is still just that", () => {
    const g = setup();
    g.run("sneak north");
    expect(sneaking(g.a)).toBe(false);
    expect(g.a.concealment!.mode).toBe("sneaking");
  });

  it.each(["rush north", "say hello", "wave", "shout hey", "search", "rest", "flee", "chop wood", "write hello on wall"])("ends with '%s', and says so", (line) => {
    const g = setup();
    g.sneak();
    expect(text(g.run(line))).toContain("You're no longer sneaking.");
    expect(sneaking(g.a)).toBe(false);
  });

  it.each(["look", "inventory", "exits", "map", "scan", "skills", "wield knife"])("carries on through '%s'", (line) => {
    const g = setup();
    g.sneak(); g.run(line);
    expect(sneaking(g.a)).toBe(true);
  });

  it("can't start in a fight, and ends when somebody swings at you or you leave the game", () => {
    const g = setup();
    const raider = g.foe();
    g.sneak();
    g.a.concealment!.observers[raider.id] = { at: g.at(), detected: true };
    raider.attrs = { ...raider.attrs, target: g.a.id };
    npcTurn(g.s, raider, g.at() + HOUR);
    expect(sneaking(g.a)).toBe(false);
    expect(text(g.run("look"))).toContain("no longer sneaking");
    expect(text(g.run("sneak"))).toContain("watching you too closely");
    g.s.remove(raider.id);
    g.sneak();
    logout(g.s, g.a.id, g.at());
    expect(sneaking(g.a)).toBe(false);
  });

  it("takes half as long again to get anywhere, and starting to sneak stops you on the way", () => {
    setWorldLookup(getArea);
    const g = setup(getArea("fields")!);
    for (const e of g.s.here()) if (e.id !== g.a.id) g.s.remove(e.id);
    const way = g.s.area.exits.find((x) => !x.overland && !x.kind && !x.guarded && getArea(x.to)?.outdoor)!.dir;
    const go = (line: string) => handle(g.s, g.a.id, line, { now: g.at(), realNow: g.at(), trips: "start" });
    go(way);
    const usual = ownTrip(g.s, g.a)!.total;
    g.sneak();
    expect(ownTrip(g.s, g.a)).toBeUndefined();
    go(way);
    expect(ownTrip(g.s, g.a)!.total).toBe(Math.round(usual * 1.5));
    go("stop sneaking");
    expect(ownTrip(g.s, g.a)).toBeDefined();
  });
});

describe("a sneak attack", () => {
  it("happens once: more likely to land, hits harder, and ends the sneaking", () => {
    const hit = (hidden: boolean) => {
      const g = setup(); const raider = g.foe(500);
      raider.equipment = {};
      if (hidden) g.sneak();
      g.luck(15);
      const said = text(g.run("attack raider"));
      return { g, raider, said, lost: 500 - raider.stats!.hp };
    };
    const open = hit(false), unseen = hit(true);
    expect(unseen.said).toContain("strike from concealment");
    expect(unseen.said).toContain("no longer sneaking");
    expect(unseen.lost).toBeGreaterThan(open.lost);
    expect(sneaking(unseen.g.a)).toBe(false);
    expect(text(unseen.g.run("attack raider"))).not.toContain("strike from concealment");
  });

  it("is an ordinary attack if they notice in time", () => {
    const g = setup(); const raider = g.foe();
    g.sneak();
    g.a.concealment!.score = 1; g.a.concealment!.observers = {};
    const said = text(g.run("attack raider"));
    expect(said).not.toContain("strike from concealment");
    expect(said).toMatch(/through your concealment/);
    expect(sneaking(g.a)).toBe(false);
    expect(raider.attrs!.target).toBe(g.a.id);
  });

  it("works for something thrown", () => {
    const g = setup(); g.foe();
    g.sneak(); g.luck(15);
    expect(text(g.run("throw knife at raider"))).toContain("strike from concealment");
    expect(sneaking(g.a)).toBe(false);
  });

  it("waits, still sneaking, while you're recovering", () => {
    const g = setup(); const raider = g.foe();
    g.sneak();
    const at = g.at();
    (g.a.attrs ??= {}).lastAttackAt = at;
    expect(recoveryLeft(g.s, g.a, at)).toBeGreaterThan(0);
    handle(g.s, g.a.id, `attack #${raider.id}`, { now: at, realNow: at });
    expect(sneaking(g.a)).toBe(true);
  });
});

describe("putting somebody down quietly", () => {
  it.each(["attack", "subdue"])("%s: with nobody the wiser, you stay hidden", (verb) => {
    const g = setup(); const raider = g.foe(1); const other = g.foe();
    g.sneak(); g.luck(10);
    const said = text(g.run(`${verb} #${raider.id}`));
    expect(said).toContain("Nobody notices.");
    expect(sneaking(g.a)).toBe(true);
    expect(canSee(g.s, other, g.a, g.at())).toBe(false);
    expect(other.attrs?.target).toBeUndefined();
  });

  it("they may get a cry out, and somebody else may see", () => {
    const g = setup(); const raider = g.foe(1);
    g.level(raider, "hearing", 17); g.sneak();
    g.a.concealment!.observers[raider.id] = { at: g.at() + MINUTE, detected: false };
    g.level(g.a, "stealth", 0);
    expect(text(g.run(`attack #${raider.id}`))).toContain("cry out");
    expect(sneaking(g.a)).toBe(false);

    const h = setup(); const mark = h.foe(1), watcher = h.foe();
    h.sneak(); h.level(watcher, "perception", 17); watcher.stats!.wits = 30;
    expect(text(h.run(`attack #${mark.id}`))).toMatch(/has noticed/);
    expect(sneaking(h.a)).toBe(false);
  });

  it("nobody knows who killed somebody harmless", () => {
    const g = setup(); const victim = g.foe(1, "survivor"); g.foe(50, "survivor");
    g.sneak(); g.luck(10);
    g.run(`attack #${victim.id}`);
    expect(sneaking(g.a)).toBe(true);
    expect(deedsOf(g.a).find((d) => /killed/.test(d.text))?.unseen).toBe(true);
  });
});

describe("silencers", () => {
  it("fit pistols, rifles and bows, come off whole, and don't fit what they shouldn't", () => {
    const g = setup(); g.level(g.a, "mechanics", 10); g.level(g.a, "crafting", 10); g.luck(15);
    for (const [gun, part] of [["glock_19", "silencer"], ["winchester_94", "silencer"], ["pdx_compound_bow", "string_silencers"]] as const) {
      const w = g.s.give(g.a, gun, NOW); g.s.give(g.a, part, NOW);
      g.run(`fit ${part === "silencer" ? "silencer" : "string silencers"} to #${w.id}`);
      expect([gun, silenced(w)]).toEqual([gun, true]);
      expect(modViews(w)).toHaveLength(1);
      expect(g.s.countOf(g.a.id, part)).toBe(0);
      g.run(`take silencer off #${w.id}`);
      expect([gun, modsOf(w).length, g.s.countOf(g.a.id, part)]).toEqual([gun, 0, 1]);
      g.s.consume(g.a.id, part, 1); g.s.remove(w.id);
    }
    const shotgun = g.s.give(g.a, "mossberg_500", NOW); g.s.give(g.a, "silencer", NOW);
    g.run(`fit silencer to #${shotgun.id}`);
    expect(silenced(shotgun)).toBe(false);
  });

  it("can be made", () => {
    const g = setup(); g.luck(15);
    for (const id of ["pipe", "metal_plate", "fasteners", "rag", "rag", "claw_hammer", "repair_kit", "hide", "sewing_thread", "knife"]) g.s.give(g.a, id, NOW);
    g.run("craft silencer"); g.run("craft string silencers");
    expect(g.s.countOf(g.a.id, "silencer")).toBe(1);
    expect(g.s.countOf(g.a.id, "string_silencers")).toBe(1);
  });

  const shoot = (gun: string, ammo: string, part: string | undefined, roll = 15) => {
    const g = setup(); const raider = g.foe(500), other = g.foe();
    g.level(g.a, "mechanics", 10); g.luck(15);
    const w = g.wield(gun, ammo);
    if (part) { g.s.give(g.a, part, NOW); g.run(`fit ${part.replace("_", " ")} to #${w.id}`); expect(silenced(w)).toBe(true); }
    g.run("reload");
    g.sneak(); g.luck(roll);
    const out = g.run(`shoot #${raider.id}`);
    return { ...g, raider, other, out, said: text(out) };
  };
  it.each([["glock_19", "ammo_9mm", "silencer"], ["pdx_compound_bow", "pdx_arrow", "string_silencers"]])("a hit from hiding with a silenced %s keeps you sneaking", (gun, ammo, part) => {
    const g = shoot(gun, ammo, part);
    expect(g.said).toContain("strike from concealment");
    expect(g.said).not.toContain("no longer sneaking");
    expect(sneaking(g.a)).toBe(true);
    expect(canSee(g.s, g.other, g.a, g.at())).toBe(false);
    expect(g.out.host.some((h) => h.type === "noise")).toBe(false);
  });
  it("without one, or with a miss, you're seen", () => {
    expect(sneaking(shoot("glock_19", "ammo_9mm", undefined).a)).toBe(false);
    expect(sneaking(shoot("pdx_compound_bow", "pdx_arrow", undefined).a)).toBe(false);
    expect(sneaking(shoot("glock_19", "ammo_9mm", "silencer", 1).a)).toBe(false);
  });
});

describe("being shot at from somewhere else", () => {
  it("is easier to notice when it's loud or in the open, and harder from far off", () => {
    const g = setup(); const raider = g.foe();
    g.sneak();
    const hidden = { ...shooterStealth(g.s, g.a, g.at()), score: 18 };
    expect(hidden.hidden).toBe(true);
    g.luck(10);
    expect(noticesShot(g.s, raider, hidden, g.at())).toBe(true);
    expect(noticesShot(g.s, raider, hidden, g.at(), { silenced: true })).toBe(false);
    expect(noticesShot(g.s, raider, hidden, g.at(), { modifier: -20 })).toBe(false);
    expect(noticesShot(g.s, raider, { hidden: false, score: 16 }, g.at(), { silenced: true })).toBe(true);
    raider.conditions = { resting: "sleep" };
    expect(noticesShot(g.s, raider, hidden, g.at())).toBe(false);
  });
});

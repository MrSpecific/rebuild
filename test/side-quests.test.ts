import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { HOUR, withConfig } from "../src/engine/config";
import { type DialogState, validateCharacters } from "../src/engine/dialog";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { QUESTS, questLog } from "../src/engine/quests";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Outcome } from "../src/engine/types";
import { allAreas, getArea, neighbourNames, ZONES } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
const text = (out: Outcome) => out.messages.map(m => plain(m.text)).join("\n");
function area(id: string) {
  const s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
  s.zones = ZONES; s.neighbourNames = neighbourNames(s.area); initArea(s, NOW);
  // Keep quest givers; combat in traversal tests is checked separately.
  for (const npc of s.here()) if (npc.npc?.temper === "aggressive") s.remove(npc.id);
  return s;
}
function reload(s: AreaState) {
  const loaded = area(s.area.id); loaded.entities.clear();
  for (const e of s.entities.values()) loaded.entities.set(e.id, structuredClone(e));
  loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
  loaded.worldFlags = structuredClone(s.worldFlags);
  return loaded;
}
function setup(start = "i_rest_stop") {
  const areas = new Map<string, AreaState>();
  let s = area(start); areas.set(start, s);
  let p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  let realNow = NOW;
  const run = (command: string) => handle(s, p.id, command, { now: NOW, realNow: realNow += 6000 });
  const choose = (shown: Outcome, label: string) => {
    const line = text(shown).split("\n").find(l => /^\s*\d+\)/.test(l) && l.includes(label));
    expect(line, text(shown)).toBeDefined();
    return run(/^\s*(\d+)\)/.exec(line!)![1]!);
  };
  const move = (command: string) => {
    const out = run(command), transfer = out.transfers.find(t => t.entity === p.id);
    expect(transfer, text(out)).toBeDefined();
    const destination = areas.get(transfer!.to) ?? area(transfer!.to); areas.set(transfer!.to, destination);
    p = destination.receive(JSON.parse(JSON.stringify(s.extract(p.id))))!; s = destination;
    return arrive(s, p.id, NOW, transfer!.dir);
  };
  const load = () => { s = reload(s); areas.set(s.area.id, s); p = s.get(p.id)!; return login(s, p.id, NOW); };
  const acceptTrailer = () => {
    let out = choose(run("talk cook"), "truck east");
    out = choose(out, "I'll take a look");
    expect(text(out)).toContain("go straight 'in'");
    return out;
  };
  const turnInTrailer = () => {
    const reply = choose(run("talk cook"), "I got into the trailer");
    return choose(reply, "Water and tins");
  };
  return { get s() { return s; }, get p() { return p; }, areas, run, choose, move, load, acceptTrailer, turnInTrailer };
}

describe("side quest lifecycles", () => {
  it.each(["crowbar", "lockpick", "already open"])("finishes the trailer quest with %s through saves, entry, and return", (route) => {
    const f = setup(); const wreck = area("i_truck_wreck");
    if (route === "already open") {
      // An older area's saved open flag must work for a player who has never opened it.
      wreck.scene.trailer = "open";
      f.areas.set(wreck.area.id, reload(wreck));
      const inside = area("i_trailer");
      const other = newPlayer(inside, "Bo", NOW); login(inside, other.id, NOW);
      handle(inside, other.id, "search trailer", { now: NOW, realNow: NOW });
      for (const item of inside.here()) if (item.kind === "item") inside.remove(item.id);
      f.areas.set(inside.area.id, reload(inside));
    } else {
      f.areas.set(wreck.area.id, wreck); f.s.give(f.p, route, NOW);
    }
    f.acceptTrailer(); f.load();
    expect(text(f.run("talk cook"))).toContain("You don't need to open it again or bring back loot");
    expect(text(f.run("quests"))).toContain("then 'in'");
    const outside = text(f.move("east"));
    if (route === "already open") expect(outside).not.toContain("still padlocked shut");
    expect(questLog(f.p).the_sealed_trailer!.counts).toEqual([0]);
    const opened = text(f.run(route === "lockpick" ? "pick lock" : "open trailer"));
    expect(opened).toContain("Go in"); expect(opened).not.toContain("You can't");
    f.load();
    expect(text(f.run("open trailer"))).toContain("already open");
    expect(text(f.run("search trailer"))).toContain("Go in");
    f.move("1");
    expect(questLog(f.p).the_sealed_trailer!.counts).toEqual([1]);
    if (route === "already open") expect(text(f.run("search trailer"))).toContain("nothing more");
    f.load();
    expect(text(f.run("quests"))).toContain("Ready to report back. Talk to the cook");
    f.move("out"); f.move("west");
    const scrap = f.s.countOf(f.p.id, "scrap"), xp = f.p.player!.xp;
    expect(text(f.turnInTrailer())).toContain("for checking");
    expect(questLog(f.p).the_sealed_trailer!.done).toBe(true);
    expect(f.s.countOf(f.p.id, "scrap")).toBe(scrap + 15); expect(f.p.player!.xp).toBe(xp + 40);
    expect(text(f.run("talk cook"))).not.toContain("I got into the trailer");
    expect(text(f.run("quests"))).toContain("[done] The Sealed Trailer");
  });

  it("credits prior exploration on acceptance without requiring a second opening or visit", () => {
    const f = setup(); const wreck = area("i_truck_wreck"); wreck.scene.trailer = "open"; f.areas.set(wreck.area.id, wreck);
    f.move("east"); f.move("in"); f.move("out"); f.move("west"); f.load();
    const accepted = text(f.acceptTrailer());
    expect(accepted).toContain("[x] Inspect inside the trailer"); expect(accepted).toContain("Ready to report back");
    f.turnInTrailer(); expect(questLog(f.p).the_sealed_trailer!.done).toBe(true);
  });

  it("repairs missed visit credit in existing saves on reconnect and before talking", () => {
    const f = setup(); f.p.attrs!.quests = { the_sealed_trailer: { counts: [0] }, the_rust_gang: { counts: [0, 2] } };
    f.p.attrs!.visited = ["i_trailer", "overpass"];
    expect(text(f.load())).toContain("you've been there");
    expect(questLog(f.p).the_sealed_trailer!.counts).toEqual([1]);
    expect(questLog(f.p).the_rust_gang!.counts).toEqual([1, 2]);
    questLog(f.p).the_sealed_trailer!.counts = [0];
    expect(text(f.run("talk cook"))).toContain("I got into the trailer");
    expect(questLog(f.p).the_sealed_trailer!.counts).toEqual([1]);
    expect(text(f.run("quests"))).not.toContain("you've been there");
  });

  it("never resets active/completed progress or bypasses prerequisites via a stale offer", () => {
    const f = setup(); questLog(f.p).the_rust_gang = { counts: [1, 2] }; f.p.attrs!.offered = "the_rust_gang";
    expect(text(f.run("accept"))).toContain("already working on"); expect(questLog(f.p).the_rust_gang!.counts).toEqual([1, 2]);
    questLog(f.p).the_sealed_trailer = { counts: [1], done: true }; f.p.attrs!.offered = "the_sealed_trailer";
    expect(text(f.run("accept"))).toContain("already completed"); expect(questLog(f.p).the_sealed_trailer!.done).toBe(true);
    f.p.attrs!.offered = "clean_water";
    expect(text(f.run("accept"))).toContain("isn't available yet"); expect(questLog(f.p).clean_water).toBeUndefined();
  });

  it("completes the Rust Gang's actual visit and kills, then offers a working hand-in", () => {
    const f = setup("camp_square");
    let out = f.choose(f.run("talk tom"), "problem with raiders"); f.choose(out, "I'll handle it");
    f.move("east"); f.move("east");
    for (let n = 0; n < 3; n++) {
      const raider = f.s.spawn("raider", { area: f.s.area.id }, NOW); raider.stats!.hp = 1;
      expect(f.run(`attack #${raider.id}`).events.some(e => e.type === "death" && e.target === raider.id)).toBe(true);
    }
    expect(questLog(f.p).the_rust_gang!.counts).toEqual([1, 3]);
    f.move("west"); f.move("west");
    out = f.run("talk tom"); expect(text(out)).not.toContain("About the Rust Gang...");
    out = f.choose(out, "dealt with the Rust Gang"); f.choose(out, "Three fewer raiders");
    expect(questLog(f.p).the_rust_gang!.done).toBe(true); expect(f.s.countOf(f.p.id, "riot_vest")).toBe(1);
  });

  it("requires lighting the train sign, not just visiting, including old one-objective saves", () => {
    const f = setup("pdx_clock_tower"); questLog(f.p).pdx_go_by_train = { counts: [1] };
    f.load();
    let journal = text(f.run("quests"));
    expect(journal).toContain("[ ] Light the GO BY TRAIN sign"); expect(journal).not.toContain("Ready to report back");
    expect(text(f.run("repair sign"))).toContain("You need");
    expect(questLog(f.p).pdx_go_by_train!.counts).toEqual([1]);
    f.s.give(f.p, "wire", NOW, 2);
    const repaired = f.run("repair sign");
    expect(repaired.host).toContainEqual(expect.objectContaining({ type: "flag", key: "pdx_go_by_train_lit", value: true }));
    expect(questLog(f.p).pdx_go_by_train!.counts).toEqual([1, 1]);
    expect(f.s.countOf(f.p.id, "wire")).toBe(1);
    f.load();
    journal = text(f.run("quests")); expect(journal).toContain("Ready to report back. Talk to the curator");
    expect(text(f.run("repair sign"))).toContain("already done"); expect(f.s.countOf(f.p.id, "wire")).toBe(1);
  });

  it("recognizes a sign lit before accepting, while preserving already completed old quests", () => {
    const f = setup("pdx_omsi"); questLog(f.p).pdx_copper_for_the_hall = { counts: [3], done: true };
    f.p.attrs!.visited = ["pdx_clock_tower"]; f.p.attrs!.offered = "pdx_go_by_train";
    f.s.worldFlags.pdx_go_by_train_lit = true;
    expect(text(f.run("accept"))).toContain("Ready to report back");
    expect(questLog(f.p).pdx_go_by_train!.counts).toEqual([1, 1]);
    questLog(f.p).pdx_go_by_train = { counts: [1], done: true }; delete f.s.worldFlags.pdx_go_by_train_lit;
    f.load(); expect(text(f.run("quests"))).toMatch(/\[done\] .*Go By Train/);
  });
});

const givers = {
  mara: ["pump_yard", "mara"], old_tom: ["camp_square", "tom"],
  ferryman: ["river_landing", "ferryman"], cook: ["i_rest_stop", "cook"],
} as const;

describe("every authored quest can be handed in", () => {
  // Courier and paid trading orders have separate lifecycles (runs.test.ts, trade-missions.test.ts).
  it.each(Object.keys(QUESTS).filter((id) => !QUESTS[id]!.run && !QUESTS[id]!.trade))("%s has a reachable reward response that cannot pay twice", (id) => {
    const def = QUESTS[id]!, char = CHARACTERS[def.givenBy ?? def.giver];
    const [location, name] = (char && givers[char.id as keyof typeof givers])
      || [allAreas().find(a => a.spawns?.some(sp => sp.template === def.giver))!.id, TEMPLATES[def.giver]!.keywords[0]!];
    const f = setup(location);
    questLog(f.p)[id] = { counts: def.objectives.map(o => "count" in o ? o.count : 1) };
    const held: Record<string, number> = {};
    for (const o of def.objectives) if (o.type === "collect") {
      f.s.give(f.p, o.template, NOW, o.count); held[o.template] = f.s.countOf(f.p.id, o.template);
    }
    f.load();
    const xp = f.p.player!.xp, scrap = f.s.countOf(f.p.id, "scrap");
    let replay: () => void;
    if (char) {
      const option = char.nodes[char.start]!.options.find(o => o.when?.quest_ready === id)!;
      expect(option).toBeDefined();
      const turnsIn = (o: typeof option) => o.do?.some(fx => "turn_in" in fx && fx.turn_in === id);
      // Saying it's done is enough for most; a few have a word to say first.
      let shown = f.run(`talk ${name}`), reward = option;
      if (!turnsIn(option)) { shown = f.choose(shown, option.text); reward = char.nodes[option.to!]!.options.find(turnsIn)!; }
      expect(reward).toBeDefined();
      const stale = structuredClone(f.p.attrs!.dialog as DialogState);
      const n = stale.options!.findIndex(i => char.nodes[stale.node]!.options[i] === reward) + 1;
      f.choose(shown, reward.text);
      replay = () => { f.p.attrs!.dialog = stale; f.run(String(n)); };
    } else {
      expect(text(f.run(`talk ${name}`))).toContain(def.complete);
      replay = () => { f.run(`talk ${name}`); };
    }
    expect(questLog(f.p)[id]!.done).toBe(true);
    expect(f.p.player!.xp).toBe(xp + def.rewards.xp);
    expect(f.s.countOf(f.p.id, "scrap")).toBe(scrap + (def.rewards.scrap ?? 0));
    for (const o of def.objectives) if (o.type === "collect") expect(f.s.countOf(f.p.id, o.template)).toBe(held[o.template]! - o.count);
    const afterXp = f.p.player!.xp, afterScrap = f.s.countOf(f.p.id, "scrap");
    replay();
    expect(f.p.player!.xp).toBe(afterXp); expect(f.s.countOf(f.p.id, "scrap")).toBe(afterScrap);
  });

  it("validation catches a quest that is offered without a reachable hand-in", () => {
    const chars = structuredClone(CHARACTERS);
    delete chars.old_tom!.nodes.gang_done;
    chars.old_tom!.nodes.hello!.options = chars.old_tom!.nodes.hello!.options.filter(o => o.to !== "gang_done");
    expect(validateCharacters(chars, QUESTS)).toContain("old_tom: offers quest the_rust_gang but has no reachable turn-in response");
  });
});

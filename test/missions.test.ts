import { describe, expect, it } from "vitest";
import { CHARACTERS } from "../src/engine/characters";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { ESCORT, escortedBy } from "../src/engine/escorts";
import { actionsOf, sceneKey } from "../src/engine/interact";
import { plain } from "../src/engine/markup";
import { QUESTS, inSight, questLog } from "../src/engine/quests";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity, Outcome } from "../src/engine/types";
import { MISSIONS } from "../src/world/missions";
import { clue, ended, outcome, type End, type Mission } from "../src/world/missions/kit";
import { MISSING_MISSION_PEOPLE, MISSING_MISSION_PLACES, ZONES, allAreas, getArea, neighbourNames } from "../src/world/world";

const NOW = 1008 * HOUR + 12 * HOUR;
const text = (out: Outcome) => out.messages.map((m) => plain(m.text)).join("\n");
const homes = new Map(allAreas().flatMap((a) => (a.spawns ?? []).map((sp) => [sp.template, a.id] as const)).reverse());
const homeOf = (who: string) => (who === "cook" ? "i_rest_stop" : homes.get(who)!);

function world(name = "Ash") {
  const areas = new Map<string, AreaState>();
  let now = NOW, realNow = NOW;
  const flags: Record<string, unknown> = {};
  const area = (id: string) => {
    let s = areas.get(id);
    if (!s) {
      s = new AreaState(structuredClone(getArea(id)!), withConfig(), scripted([20]));
      s.zones = ZONES; s.neighbourNames = neighbourNames(s.area); initArea(s, now);
      for (const npc of s.here()) if (npc.npc?.temper === "aggressive") s.remove(npc.id);
      areas.set(id, s);
    }
    Object.assign(s.worldFlags, flags);
    return s;
  };
  let s = area("camp_square"), p = newPlayer(s, name, NOW);
  login(s, p.id, NOW);
  const heard = (out: Outcome) => { for (const h of out.host) if (h.type === "flag") flags[h.key] = h.value; Object.assign(s.worldFlags, flags); return out; };
  const run = (command: string) => heard(handle(s, p.id, command, { now, realNow: realNow += 6000 }));
  /** Everything the player has with them turns up with them. */
  const carry = (to: string, who: Entity[], dir = "east") => {
    const next = area(to);
    if (next === s) return new Map<string, Entity>() && undefined;
    for (const e of who) next.receive(JSON.parse(JSON.stringify(s.extract(e.id))));
    p = next.receive(JSON.parse(JSON.stringify(s.extract(p.id))))!; s = next;
    return heard(arrive(s, p.id, now, dir as "east"));
  };
  return {
    get s() { return s; }, get p() { return p; }, flags, run, area,
    go: (to: string) => carry(to, s.here().filter((e) => escortedBy(e, p))),
    /** Through a real exit, with whoever the game says comes too. */
    walk(command: string) {
      const out = run(command), mine = out.transfers.find((t) => t.entity === p.id);
      expect(mine, text(out)).toBeDefined();
      const others = out.transfers.filter((t) => t.entity !== p.id && t.to === mine!.to).map((t) => s.get(t.entity)!);
      return { others, out: carry(mine!.to, others, mine!.dir) };
    },
    choose(shown: Outcome, label: string) {
      const line = text(shown).split("\n").find((l) => /^\s*\d+\)/.test(l) && l.includes(label));
      expect(line, `${label}\n${text(shown)}`).toBeDefined();
      return run(/^\s*(\d+)\)/.exec(line!)![1]!);
    },
    wait(hours: number) { now += hours * HOUR; realNow += hours * HOUR; return heard(arrive(s, p.id, now, "east")); },
    get now() { return now; },
  };
}
type World = ReturnType<typeof world>;

const nameOf = (who: string) => (who === "cook" ? "cook" : TEMPLATES[who]!.keywords[0]!);
const meet = (w: World, who: string) => {
  w.go(homeOf(who));
  const said = w.run(`talk ${nameOf(who)}`);
  // Somebody may first have something to say about a friend you helped (kin.ts). Answer that, and start again.
  if ((w.p.attrs?.dialog as { options?: number[] } | undefined)?.options) return said;
  w.run("1");
  return w.run(`talk ${nameOf(who)}`);
};
const knows = (w: World, flag: string) => ((w.p.attrs?.flags as string[] | undefined) ?? []).includes(flag);

function* deeds(m: Mission) {
  for (const [room, list] of Object.entries(m.things ?? {})) for (const sc of list) for (const a of sc.actions ?? []) yield { room, key: sc.keywords[0]!, a };
  for (const [room, by] of Object.entries(m.adds ?? {})) for (const [key, more] of Object.entries(by)) for (const a of more.actions ?? []) yield { room, key, a };
}

/** Find something out, the way a player would: by asking, or by doing. */
function findOut(w: World, m: Mission, flag: string): void {
  if (knows(w, flag)) return;
  const word = m.words?.find((x) => x.clue && clue(m.id, x.clue) === flag);
  if (word) {
    if (word.after) findOut(w, m, clue(m.id, word.after));
    const told = w.choose(meet(w, word.who), word.ask);
    expect(text(told)).toContain(word.says.slice(8, 40));
    if (word.replies) expect(text(w.choose(told, word.replies[0]![0]))).toContain(word.replies[0]![2]!.replace(/^"/, "").slice(0, 25));
    else expect(text(told)).not.toContain("Thanks for telling me.");
  } else {
    const d = [...deeds(m)].find((x) => x.a.flag === flag)!;
    expect(d, flag).toBeDefined();
    for (const need of (d.a.when ?? "").split(",")) if (need.startsWith("flag:m:")) findOut(w, m, need.slice(5));
    w.go(d.room);
    if (d.a.needs) w.s.give(w.p, d.a.needs.item, NOW);
    for (const x of d.a.materials ?? []) w.s.give(w.p, x.template, NOW, x.qty);
    expect(text(w.run(`${d.a.verbs[0]} ${d.key}`))).toContain(d.a.text.slice(0, 40));
  }
  expect(knows(w, flag), flag).toBe(true);
}

function take(m: Mission, name?: string): World {
  const w = world(name);
  for (const r of m.requires ?? []) questLog(w.p)[r] = { counts: [], done: true };
  const pitch = w.choose(meet(w, m.giver), m.ask);
  expect(text(pitch)).toContain(plain(m.pitch).slice(0, 40));
  w.choose(pitch, m.yes);
  expect(questLog(w.p)[m.id], m.id).toBeDefined();
  return w;
}

function fetch(w: World, m: Mission): void {
  const word = m.words?.find((x) => x.joins);
  if (word) {
    expect(text(w.choose(meet(w, word.who), word.ask))).toContain("is coming with you");
    return;
  }
  const d = [...deeds(m)].find((x) => x.a.joins)!;
  w.go(d.room);
  expect(text(w.run(`${d.a.verbs[0]} ${d.key}`))).toContain("is coming with you");
}

function steps(w: World, m: Mission): void {
  for (const [o] of m.steps) {
    if (o.type === "learn") findOut(w, m, o.flag);
    if (o.type === "escort") { fetch(w, m); expect(text(w.go(o.to)!)).toContain(o.arrive.slice(0, 30)); }
  }
}

const all = MISSIONS.flatMap((m) => m.ends.map((e): [string, Mission, End] => [`${m.title}: ${e.ending ?? "plain"}`, m, e]));

describe("missions", () => {
  it("have their people and places", () => {
    expect(MISSING_MISSION_PEOPLE).toEqual([]);
    expect(MISSING_MISSION_PLACES).toEqual([]);
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length);
    for (const m of MISSIONS) {
      expect(m.ends[0].ending, m.id).toBeUndefined();
      expect(m.ends[0].when, `${m.id}: the plain ending is always open`).toBeUndefined();
      expect(m.ends.length, m.id).toBeGreaterThan(1);
      expect(m.back).toMatch(/ is /);
      for (const e of m.ends) for (const item of e.rewards.items ?? []) expect(TEMPLATES[item], `${m.id}: ${item}`).toBeTruthy();
      for (const { room, a } of deeds(m)) expect(getArea(room), room).toBeTruthy();
    }
    for (const p of MISSIONS.flatMap((m) => m.people ?? [])) expect(CHARACTERS[p.id]!.voice, p.id).toMatch(/(He\/him|She\/her|They\/them)\.$/);
  });

  it.each(all)("%s", (_, m, e) => {
    const w = take(m);
    steps(w, m);
    if (e.when?.flag) findOut(w, m, e.when.flag);
    const who = e.who ?? m.giver, xp = w.p.player!.xp;
    const said = text(w.choose(meet(w, who), e.text));
    expect(said).toContain(plain(e.complete).slice(0, 40));
    expect(said).toContain(plain(e.answer).slice(5, 25));
    expect(questLog(w.p)[m.id]!.done).toBe(true);
    expect(w.p.player!.xp).toBe(xp + e.rewards.xp);
    expect(knows(w, ended(m.id, e.ending))).toBe(true);
    // Nobody asks for it, or thanks you for it, again.
    for (const other of new Set([m.giver, ...m.ends.map((x) => x.who ?? m.giver)])) {
      const again = text(meet(w, other));
      for (const x of [m.ask, "About that job...", ...m.ends.map((y) => y.text)]) if ((x !== "About that job...")) expect(again).not.toContain(`) ${x}`);
    }
    // The place shows it.
    const state = e.rewards.world;
    if (state) {
      expect(w.flags[state.key]).toBe(state.value);
      for (const room of state.rooms) expect(getArea(room), room).toBeTruthy();
      expect(state.key).toBe(outcome(m.id));
    }
    // And somebody writes, later.
    if (e.rewards.later) {
      expect(text(w.wait(e.rewards.later.hours - 1))).not.toContain(e.rewards.later.text.slice(0, 40));
      expect(text(w.wait(2))).toContain(e.rewards.later.text.slice(0, 40));
    }
    for (const x of m.since ?? []) if ([x.ending].flat().includes(e.ending ?? "plain")) expect(text(w.choose(meet(w, x.who), x.ask))).toContain(plain(x.says).slice(0, 30));
  });

  it("shows only the step you're on, says what's next, and hides things that aren't your business", () => {
    const m = MISSIONS.find((x) => x.id === "ms_heavy_going_out")!, def = QUESTS[m.id]!;
    expect(inSight(def, () => false)).toEqual([0]);
    const idle = world(); idle.go("wa_kennewick");
    const ruts = idle.s.area.scenery!.find((x) => sceneKey(x) === "ruts")!;
    expect(actionsOf(idle.s, idle.p, ruts)).toEqual([]);
    const w = take(m);
    let log = text(w.run("quests"));
    expect(log).toContain("Kennewick"); expect(log).not.toContain("Wallula");
    w.go("wa_kennewick");
    const found = text(w.run("search ruts"));
    expect(found).toContain("Next: Follow the ruts to Wallula Gap");
    log = text(w.run("quests"));
    expect(log).toContain("[x] Find the trucks' tracks"); expect(log).toContain("[ ] Follow the ruts to Wallula Gap");
  });

  it("changes how a place looks, for everyone, by the last person's choice", () => {
    const { ends, things } = MISSIONS.find((x) => x.id === "ms_the_same_sum")!;
    const w = world(); w.go("long_road_east");
    const seen = ends.map((e) => { w.s.worldFlags[outcome("ms_the_same_sum")] = e.ending ?? "plain"; return text(w.run("look silo")); });
    expect(new Set(seen).size).toBe(3);
    expect(seen[2]).toContain("door propped open");
    expect(things!.long_road_east![0]!.states).toHaveLength(3);
  });
});

describe("things done on a job", () => {
  it("can bring trouble, once", () => {
    const m = MISSIONS.find((x) => x.id === "ms_moths_light")!, w = take(m);
    findOut(w, m, clue(m.id, "mended"));
    const ambushers = () => w.s.here().filter((e) => e.template === "marsh_ambusher").length;
    expect(ambushers()).toBe(1);
    w.s.give(w.p, "wire", NOW);
    w.run("repair loose sign");
    expect(ambushers()).toBe(1);
  });

  it("count for a party member beside you who's on the same job", () => {
    const m = MISSIONS.find((x) => x.id === "ms_still_signed_in")!, w = take(m);
    w.go("pdx_big_pink_f28");
    const mate = newPlayer(w.s, "Bo", NOW), other = newPlayer(w.s, "Cy", NOW);
    for (const e of [mate, other]) login(w.s, e.id, NOW);
    questLog(mate)[m.id] = { counts: [0] }; questLog(other)[m.id] = { counts: [0] };
    w.p.player!.group = mate.player!.group = "g1";
    w.run("search osterberg");
    const has = (e: Entity) => ((e.attrs?.flags as string[] | undefined) ?? []).includes(clue(m.id, "desk"));
    expect([has(w.p), has(mate), has(other)]).toEqual([true, true, false]);
  });
});

describe("walking somebody somewhere", () => {
  const goat = MISSIONS.find((x) => x.id === "ms_beatrice_at_large")!;
  const setOut = () => { const w = take(goat); findOut(w, goat, clue(goat.id, "found")); fetch(w, goat); return w; };
  const her = (w: World) => w.s.here().find((e) => e.template === "ms_goat");

  it("they come through every door with you, and stop when they're there", () => {
    const w = setOut();
    for (const dir of ["south", "east", "east"]) { const { others } = w.walk(dir); expect(others.map((e) => e.template)).toContain("ms_goat"); }
    const { out } = w.walk("east");
    expect(text(out!)).toContain("Beatrice walks into the market");
    expect(her(w)).toBeUndefined();
    expect(text(w.run("quests"))).toContain("Ready to report back");
  });

  it("aren't called twice, go back if they're left, and can be fetched again", () => {
    const w = setOut(), pen = w.s;
    w.run("fetch stable yard");
    expect(pen.here().filter((e) => e.template === "ms_goat")).toHaveLength(1);
    const goatId = her(w)!.id;
    // Off without her: she waits a while, and then doesn't.
    const next = w.area("pdx_x_w_12th_kearney");
    next.receive(JSON.parse(JSON.stringify(pen.extract(w.p.id))));
    const watcher = newPlayer(pen, "Bo", w.now); login(pen, watcher.id, w.now);
    handle(pen, watcher.id, "look", { now: w.now, realNow: w.now });
    expect(pen.get(goatId)).toBeDefined();
    const late = w.now + (ESCORT.patience + 1) * HOUR;
    expect(text(handle(pen, watcher.id, "look", { now: late, realNow: late }))).toContain("gives up waiting");
    expect(pen.get(goatId)).toBeUndefined();
  });

  it("if they're killed, the job is lost, and says so", () => {
    const w = setOut(), beast = her(w)!;
    beast.stats!.hp = 1;
    let said = "";
    for (let n = 0; n < 8 && w.s.get(beast.id)?.stats; n++) { said += text(w.run(`kill #${beast.id}`)); if (questLog(w.p)[goat.id]!.failed) break; }
    expect(questLog(w.p)[goat.id]).toMatchObject({ done: true, failed: true });
    expect(said).toContain("Beatrice is dead");
    expect(text(w.run("quests"))).toContain("Beatrice at Large (lost)");
    expect(text(meet(w, goat.giver))).not.toContain("Sold, to the gentleman");
  });
});

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import { kill } from "../src/engine/combat";
import { arrive, handle, initArea, login, newPlayer } from "../src/engine/engine";
import { jobsView } from "../src/engine/journal-view";
import { plain } from "../src/engine/markup";
import { opinionOf, relationship } from "../src/engine/relationships";
import { mulberry32, scripted, type Rng } from "../src/engine/rng";
import { SCORES, scoresOf } from "../src/engine/scores";
import { AreaState } from "../src/engine/state";
import type { DialogState } from "../src/engine/dialog";
import type { Outcome } from "../src/engine/types";
import { ZONES, getArea } from "../src/world/world";

setWorldLookup(getArea);
const NOW = 1000 * HOUR;
const text = (o: Outcome) => o.messages.map((m) => plain(m.text)).join("\n");
beforeEach(() => { SCORES.odds = 1; });
afterEach(() => { SCORES.odds = 0; });

/** Two real places: where it's asked, and where whoever has it turns out to be. */
function setup(rng: Rng = mulberry32(3)) {
  let at = NOW, real = 1_000_000;
  const place = (id: string) => { const s = new AreaState(structuredClone(getArea(id)!), withConfig(), rng); s.zones = ZONES; initArea(s, NOW); for (const e of s.here()) if (e.kind === "npc") s.remove(e.id); return s; };
  let s = place("camp_square");
  const p = newPlayer(s, "Ash", NOW);
  login(s, p.id, NOW);
  p.stats!.hp = p.stats!.maxHp = 1000;
  s.give(p, "dollars", NOW, 200);
  const giver = s.spawn("survivor", { area: s.area.id }, NOW);
  giver.npc!.personality = { ...giver.npc!.personality, bravery: 0.1, aggression: 0.1 };
  giver.attrs = { ...giver.attrs, backstory: { summary: "x", past: ["Was a nurse before the Collapse.", "Lost their home to the spring floods."], wants: ["to be left alone"], fears: ["dogs"] } };
  const home = s;
  const run = (cmd: string) => { at += 20_000; real += 5000; s.now = at; return handle(s, p.id, cmd, { now: at, realNow: real }); };
  const choices = () => (p.attrs?.dialog as DialogState | undefined)?.choices ?? [];
  const pick = (key: string) => {
    const i = choices().findIndex((c) => c.intent.endsWith(`:${key}`));
    if (i < 0) throw new Error(`no ${key} in ${choices().map((c) => c.intent).join(", ")}`);
    return run(String(i + 1));
  };
  /** Take the player and what they're carrying somewhere else. */
  const go = (to: AreaState) => {
    delete p.attrs!.dialog;
    for (const e of [p, ...s.held(p.id)]) { s.entities.delete(e.id); to.add(e); }
    p.loc = { area: to.area.id };
    s = to; at += HOUR; s.now = at;
    return arrive(s, p.id, at);
  };
  const ask = () => {
    run(`talk #${giver.id}`);
    relationship(giver, p)!.opinion = 40;
    run(`talk #${giver.id}`);
    pick("ask");
    const o = pick("yes");
    return { o, x: scoresOf(p)[0]! };
  };
  return { p, giver, home, run, pick, choices, go, place, ask, now: () => at, here: () => s };
}

describe("a score to settle", () => {
  it("somebody you know asks, and it goes on your list of jobs", () => {
    const { ask, run, here, p, now, giver } = setup();
    const { x } = ask();
    expect(x).toMatchObject({ state: "open", giver: giver.id });
    expect(x.area).not.toBe(here().area.id);
    expect(text(run("quests"))).toMatch(/It was their \w+'s/);
    expect(jobsView(here(), p, now()).jobs.some((j) => j.id === x.id)).toBe(true);
  });

  it("asked for politely, bought, or left: the one who has it tells you their side, and you can pass that on", () => {
    const { ask, go, place, here, run, pick, p, giver, home, now } = setup(scripted([20]));
    const { x } = ask();
    const o = go(place(x.area));
    const who = here().here().find((e) => e.attrs?.score === x.id)!;
    expect(text(o)).toMatch(/over and over in one hand/);
    run(`talk #${who.id}`);
    expect(text(pick("ask"))).not.toMatch(/[{}]/);
    expect(x.heard).toBe(true);
    pick("ask");
    expect(x.left).toBe("gave");
    expect(here().held(p.id).some((e) => e.attrs?.score === x.id)).toBe(true);
    go(home);
    const before = opinionOf(giver, p, now());
    run(`talk #${giver.id}`);
    expect(text(pick("truth"))).not.toMatch(/[{}]/);
    expect(x.state).toBe("done");
    expect(opinionOf(giver, p, now())).toBeGreaterThan(before);
    expect(home.contents(giver.id).some((e) => e.attrs?.score === x.id)).toBe(true);
  });

  it("somebody gentle doesn't thank you for a killing", () => {
    const { ask, go, place, here, run, pick, p, giver, home, now } = setup();
    const { x } = ask();
    go(place(x.area));
    const who = here().here().find((e) => e.attrs?.score === x.id)!;
    kill(here(), who, now(), p);
    expect(x.left).toBe("dead");
    go(home);
    const before = relationship(giver, p)!.opinion;
    run(`talk #${giver.id}`);
    pick("dead");
    expect(relationship(giver, p)!.opinion).toBeLessThan(before);
  });

  it("letting them keep it is an answer too", () => {
    const { ask, go, place, here, run, pick, giver, home } = setup();
    const { x } = ask();
    go(place(x.area));
    run(`talk #${here().here().find((e) => e.attrs?.score === x.id)!.id}`);
    pick("ask");
    pick("keep");
    go(home);
    run(`talk #${giver.id}`);
    pick("kept");
    expect(x.state).toBe("done");
  });
});

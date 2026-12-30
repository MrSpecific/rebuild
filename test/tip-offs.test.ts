import { describe, expect, it } from "vitest";
import { setWorldLookup } from "../src/engine/bookmarks";
import { HOUR, withConfig } from "../src/engine/config";
import type { DialogState } from "../src/engine/dialog";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { standingOf } from "../src/engine/factions";
import { plain } from "../src/engine/markup";
import { relationship } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { TALK_BACK } from "../src/engine/talk-back";
import { FACTION_POSTS, reportsOf, type IntelReport } from "../src/engine/territory";
import { tippedPlace } from "../src/engine/territory-director";
import { roadRoute } from "../src/engine/territory-orders";
import { TIPS, animalsOf, noticeAnimals, tipsFor } from "../src/engine/tip-offs";
import type { Entity } from "../src/engine/types";
import { getArea } from "../src/world/world";

setWorldLookup(getArea);
const NOON = 24_000 * HOUR + 12 * HOUR;

function world(id = "fields", at = NOON) {
  const s = new AreaState(getArea(id)!, withConfig(), scripted([10]));
  initArea(s, at);
  for (const e of s.here()) if (e.kind === "npc") s.remove(e.id);
  const me = newPlayer(s, "Ana", at);
  login(s, me.id, at);
  let now = at;
  const last = { out: undefined as ReturnType<typeof handle> | undefined };
  const run = (line: string) => {
    s.now = now;
    last.out = handle(s, me.id, line, { now, realNow: now });
    return last.out.messages.filter((m) => m.to !== "room" && m.to.includes(me.id)).map((m) => plain(m.text)).join("\n");
  };
  const someone = (template = "drifter", faction?: string) => {
    const npc = s.spawn(template, { area: s.area.id }, now);
    if (faction) (npc.attrs ??= {}).faction = faction;
    return npc;
  };
  /** Somewhere else in the same region that the player has been and seen something. */
  const elsewhere = s.area.exits.map((x) => getArea(x.to)!).find((a) => a?.region === s.area.region && !a.safe)!;
  const saw = (over: Partial<IntelReport> = {}) => {
    const area = over.area ?? elsewhere.id;
    const r: IntelReport = { area, name: getArea(area)!.name, at: now - HOUR, revision: 1, state: "passing", forces: [{ faction: "unaffiliated", role: "raiders", count: 3, aggressive: true }],
      observer: "Ana", observerId: me.id, receivedAt: now - HOUR, via: "Ana", hops: 0, source: "seen", ...over };
    (me.attrs ??= {}).territoryIntel = { ...reportsOf(me), [area]: r };
    return r;
  };
  return { s, me, run, last, someone, saw, elsewhere, wait: (ms: number) => { now += ms; Object.assign(me.needs ?? {}, { hunger: 0, thirst: 0, energy: 100 }); }, now: () => now };
}
const choices = (p: Entity) => { const d = p.attrs?.dialog as DialogState; return d.choices ?? [...(d.options ?? []).map(() => ({ text: "", intent: "" })), ...(d.extras ?? [])]; };
const pick = (p: Entity, intent: string) => String(choices(p).findIndex((c) => c.intent === intent) + 1);

describe("telling people what you've seen", () => {
  it("has nothing to offer until you've seen something, and offers it once", () => {
    const w = world(), npc = w.someone();
    w.run(`talk #${npc.id}`);
    expect(choices(w.me).some((c) => c.intent.startsWith("tell:"))).toBe(false);
    w.run("0");
    const r = w.saw();
    w.run(`talk #${npc.id}`);
    expect(choices(w.me)).toContainEqual({ text: `I saw three raiders at ${r.name}.`, intent: `tell:${r.area}` });
    const before = relationship(npc, w.me)!.opinion;
    w.run(pick(w.me, `tell:${r.area}`));
    expect(reportsOf(npc)[r.area]).toMatchObject({ at: r.at, observerId: w.me.id, via: "Ana", hops: 1, tip: "Ana" });
    expect(relationship(npc, w.me)!.opinion).toBeGreaterThan(before);
    expect(choices(w.me).some((c) => c.intent.startsWith("tell:"))).toBe(false);
  });

  it("goes through several, and stops when you do", () => {
    const w = world(), npc = w.someone();
    const ids = w.s.area.exits.map((x) => x.to).filter((id) => getArea(id)?.region === w.s.area.region).slice(0, 2);
    for (const area of ids) w.saw({ area });
    expect(ids).toHaveLength(2);
    w.run(`talk #${npc.id}`);
    w.run(pick(w.me, "tell:more"));
    expect(choices(w.me).map((c) => c.intent).sort()).toEqual([...ids.map((x) => `tell:${x}`), "tell:done"].sort());
    w.run(pick(w.me, `tell:${ids[0]}`));
    expect(choices(w.me).map((c) => c.intent)).toEqual([`tell:${ids[1]}`, "tell:done"]);
    w.run(pick(w.me, "tell:done"));
    expect(Object.keys(reportsOf(npc))).toEqual([ids[0]]);
  });

  it("understands it typed, but not a sighting you never had", () => {
    const w = world(), npc = w.someone(), r = w.saw();
    w.run(`talk #${npc.id}`);
    w.run("say I saw a dragon in the cellar");
    expect(reportsOf(npc)).toEqual({});
    w.run(`talk #${npc.id}`);
    w.run(`I saw raiders at ${r.name}`);
    expect(reportsOf(npc)[r.area]?.tip).toBe("Ana");
  });

  it("works with written characters", () => {
    const w = world(), npc = w.someone("who_gus_pappas"), r = w.saw();
    w.run(`talk #${npc.id}`);
    const out = w.run(pick(w.me, `tell:${r.area}`));
    expect(out).toContain(`You: "I saw three raiders at ${r.name}."`);
    expect(reportsOf(npc)[r.area]?.tip).toBe("Ana");
    expect((w.me.attrs!.dialog as DialogState).char).toBeTruthy();
  });

  it("tells a faction about its enemies, for a little standing, up to a limit", () => {
    const w = world(), npc = w.someone("drifter", "commons");
    const ids = [...new Set([...Object.keys(FACTION_POSTS), w.elsewhere.id])].filter((x) => getArea(x) && x !== w.s.area.id).slice(0, 5);
    for (const area of ids) w.saw({ area, state: "held", controller: "redoubt", forces: [{ faction: "redoubt", role: "garrison", count: 2 }] });
    for (const area of ids) { w.run(`talk #${npc.id}`); const c = choices(w.me).find((x) => x.intent === "tell:more"); if (c) w.run(pick(w.me, "tell:more")); w.run(pick(w.me, `tell:${area}`)); w.run("0"); }
    expect(Object.keys(reportsOf(npc)).sort()).toEqual([...ids].sort());
    expect(standingOf(w.me, "commons", w.now())).toBeCloseTo(TIPS.perDay, 0);
    expect(standingOf(w.me, "redoubt", w.now())).toBe(0);
  });

  it("costs you when the people you're telling on are listening", () => {
    const w = world(), npc = w.someone("drifter", "commons"), spy = w.someone("drifter", "redoubt");
    const r = w.saw({ forces: [{ faction: "redoubt", role: "patrol", count: 2 }] });
    w.run(`talk #${npc.id}`);
    expect(w.run(pick(w.me, `tell:${r.area}`))).toMatch(/stopped to listen/);
    expect(standingOf(w.me, "redoubt", w.now())).toBeLessThan(0);
    expect(tipsFor(w.s, w.me, spy, w.now())).toEqual([]);
  });

  it("goes into the briefings when told at their post", () => {
    const id = Object.keys(FACTION_POSTS).find((x) => FACTION_POSTS[x]!.faction === "commons")!;
    const w = world(id), npc = w.someone("drifter", "commons");
    w.s.territory = { area: id, name: w.s.area.name, at: w.now(), revision: 1, state: "held", controller: "commons", forces: [] };
    const guard = w.someone("commons_lookout");
    expect(guard).toBeTruthy();
    const r = w.saw({ forces: [{ faction: "redoubt", role: "patrol", count: 2 }] });
    w.run(`talk #${npc.id}`);
    w.run(pick(w.me, `tell:${r.area}`));
    expect(w.last.out!.host).toContainEqual(expect.objectContaining({ type: "faction-intel", faction: "commons", report: expect.objectContaining({ area: r.area, tip: "Ana" }) }));
  });

  it("isn't for old news, other regions, or people who can't stand you", () => {
    const w = world(), npc = w.someone();
    w.saw({ at: w.now() - 30 * HOUR });
    expect(tipsFor(w.s, w.me, npc, w.now())).toEqual([]);
    const r = w.saw();
    expect(tipsFor(w.s, w.me, npc, w.now()).map((x) => x.intent)).toEqual([`tell:${r.area}`]);
    w.run(`talk #${npc.id}`);
    relationship(npc, w.me)!.opinion = -80;
    expect(tipsFor(w.s, w.me, npc, w.now())).toEqual([]);
  });

  it("remembers dangerous animals, passes the warning on, and forgets them once they've gone", () => {
    const w = world(), dog = w.someone("feral_dog");
    w.someone("feral_dog");
    noticeAnimals(w.s, w.now());
    expect(animalsOf(w.me)[w.s.area.id]).toMatchObject({ count: 2, what: "a feral dog" });
    const seen = animalsOf(w.me)[w.s.area.id]!;
    for (const e of w.s.here()) if (e.template === "feral_dog") w.s.remove(e.id);
    expect(dog).toBeTruthy();
    noticeAnimals(w.s, w.now());
    expect(animalsOf(w.me)).toEqual({});
    w.me.attrs!.animalsSeen = { [w.elsewhere.id]: { ...seen, area: w.elsewhere.id, name: w.elsewhere.name } };
    const npc = w.someone();
    w.run(`talk #${npc.id}`);
    expect(choices(w.me).find((c) => c.intent === `tell:~${w.elsewhere.id}`)?.text).toBe(`Watch out at ${w.elsewhere.name}. I saw two feral dogs there.`);
    w.run(pick(w.me, `tell:~${w.elsewhere.id}`));
    const bo = newPlayer(w.s, "Bo", w.now());
    login(w.s, bo.id, w.now());
    const told = handle(w.s, bo.id, `ask #${npc.id} about danger`, { now: w.now(), realNow: w.now() }).messages.map((m) => plain(m.text)).join("\n");
    expect(told).toContain("Ana told me to watch out");
  });

  it("is mentioned another day, once, and asked for when there's something to tell", () => {
    const w = world(), npc = w.someone(), r = w.saw();
    w.run(`talk #${npc.id}`);
    w.run(pick(w.me, `tell:${r.area}`));
    w.run("0");
    w.wait(24 * HOUR);
    if (npc.npc?.mind) npc.npc.mind.hunger = 0;
    expect(w.run(`talk #${npc.id}`)).toContain(r.name);
    w.run("0");
    const was = TALK_BACK.curious;
    TALK_BACK.curious = 3;
    try {
      const x = world(), other = x.someone(), seen = x.saw();
      x.run(`talk #${other.id}`);
      x.run("how are you?");
      expect(choices(x.me).map((c) => c.intent)).toEqual(expect.arrayContaining([`tell:${seen.area}`, "yours:seen:none"]));
    } finally { TALK_BACK.curious = was; }
  });

  it("sends a faction to look where it's been told to", () => {
    const home = Object.keys(FACTION_POSTS).find((x) => getArea(x)?.exits.some((e) => roadRoute(x, e.to, getArea)?.length && roadRoute(e.to, x, getArea)?.length))!;
    const area = getArea(home)!.exits.find((e) => roadRoute(home, e.to, getArea)?.length && roadRoute(e.to, home, getArea)?.length)!.to;
    const r = { ...world().saw(), area, tip: "Ana" };
    expect(tippedPlace(home, { [area]: r }, getArea, NOON)).toBe(area);
    expect(tippedPlace(home, { [area]: { ...r, tip: undefined } }, getArea, NOON)).toBeUndefined();
    expect(tippedPlace(home, { [area]: r }, getArea, NOON + 24 * HOUR)).toBeUndefined();
  });
});

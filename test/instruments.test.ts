import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { TEMPLATES } from "../src/engine/content";
import { restock, stockOf } from "../src/engine/economy";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { gearActions, GEAR } from "../src/engine/gear-uses";
import { INSTRUMENT_ITEMS, INSTRUMENT_PERFORMANCES, INSTRUMENT_STOCK } from "../src/engine/instruments";
import { plain } from "../src/engine/markup";
import { ensureMind } from "../src/engine/minds";
import { PLAYABLE_INSTRUMENTS } from "../src/engine/music";
import { scripted } from "../src/engine/rng";
import { findsOf, FIND_TABLES } from "../src/engine/scavenge";
import { AreaState } from "../src/engine/state";
import { hasStatus } from "../src/engine/statuses";
import type { AreaDef } from "../src/engine/types";
import { allAreas, getArea, ZONES } from "../src/world/world";
import { validateWorld } from "../src/world/validate";

const NOW = 1008 * HOUR + 12 * HOUR;
function setup(id?: string) {
  const area: AreaDef = id ? structuredClone(getArea(id)!) : { id: "spot", name: "Spot", desc: "A quiet spot.",
    region: "pdx", outdoor: true, tags: ["lit"], exits: [{ dir: "north", to: "next" }] };
  const s = new AreaState(area, withConfig(), scripted([20]));
  s.weather = { condition: "clear", tempC: 18, windKph: 0, source: "test" };
  initArea(s, NOW);
  for (const e of s.here()) if (e.npc) s.remove(e.id);
  const me = newPlayer(s, "Ana", NOW); login(s, me.id, NOW);
  for (const e of s.contents(me.id)) s.remove(e.id);
  const act = (line: string, at = NOW, actor = me) => handle(s, actor.id, line, { now: at, realNow: at });
  const run = (line: string) => {
    const out = act(line);
    expect(out.host.some(h => h.type === "gm"), line).toBe(false);
    return out.messages.map(m => plain(m.text)).join("\n");
  };
  return { s, me, act, run, give: (id: string, qty = 1) => s.give(me, id, NOW, qty) };
}

describe("portable instruments", () => {
  it.each(INSTRUMENT_STOCK)("plays %s by name, natural verb, and item button with paired varied descriptions", id => {
    const g = setup(), item = g.give(id), performance = INSTRUMENT_PERFORMANCES[id]!;
    const npc = g.s.spawn("survivor", { area: "spot" }, NOW);
    npc.npc!.musicTaste = "enjoys";
    const mind = ensureMind(g.s, npc, NOW); mind.mood = 0;
    const button = gearActions(item, `#${item.id}`).find(b => b.label === "Play")!;
    expect(button.cmd).toBe(`play #${item.id}`);
    const lines: string[] = [];
    for (const command of [`play ${performance.label}`, `${performance.verbs[0]} ${performance.label}`, button.cmd, `use ${performance.label}`]) {
      const out = g.act(command);
      const self = out.messages.find(m => m.to !== "room" && performance.lines.some(([line]) => m.text === line))!;
      expect(self, command).toBeDefined();
      expect(lines).not.toContain(self.text); lines.push(self.text);
      const pair = performance.lines.find(([line]) => line === self.text)!;
      expect(out.messages).toContainEqual(expect.objectContaining({ to: "room", text: pair[1].replace("{name}", "Ana"), except: [g.me.id] }));
      expect(out.messages.some(m => /harmonica|\{instrument\}|\{player\}/.test(m.text))).toBe(false);
      expect(out.events).toContainEqual(expect.objectContaining({ type: "use", target: item.id, text: `Ana played the ${performance.label}` }));
    }
    expect(mind.mood).toBe(8);
    expect(mind.relationships![g.me.id]!.memories.at(-1)!.text).toContain(performance.label);
    expect(g.s.get(item.id)).toBe(item);
  });

  it("shares the effect cooldown across instruments, players, and a reload", () => {
    const g = setup(), npc = g.s.spawn("survivor", { area: "spot" }, NOW);
    npc.npc!.musicTaste = "enjoys";
    const mind = ensureMind(g.s, npc, NOW); mind.mood = 0;
    g.give("acoustic_guitar"); g.give("hand_drum"); g.give("harmonica");
    g.run("strum guitar"); delete g.me.statuses;
    g.run("play a rhythm on the drum"); g.run("blow harmonica");
    expect(mind.mood).toBe(8);
    expect(hasStatus(g.me, "heartened", NOW)).toBe(false);
    const loaded = new AreaState(g.s.area, g.s.config, scripted([20]));
    loaded.loadMeta(JSON.parse(JSON.stringify(g.s.meta())));
    for (const e of g.s.entities.values()) loaded.entities.set(e.id, JSON.parse(JSON.stringify(e)));
    const bo = newPlayer(loaded, "Bo", NOW); login(loaded, bo.id, NOW); loaded.give(bo, "concertina", NOW);
    handle(loaded, bo.id, "squeeze concertina", { now: NOW + 1, realNow: NOW + 1 });
    expect(loaded.get(npc.id)!.npc!.mind!.mood).toBe(8);
    const later = NOW + GEAR.tuneHours * HOUR;
    handle(loaded, g.me.id, "tap drum", { now: later, realNow: later });
    expect(loaded.get(npc.id)!.npc!.mind!.mood).toBe(16);
  });

  it("lets a quiet-seeking listener leave when a drum starts, with no harmonica text", () => {
    const g = setup(), npc = g.s.spawn("survivor", { area: "spot" }, NOW);
    npc.npc!.musicTaste = "quiet"; npc.npc!.roams = true;
    g.give("hand_drum");
    const out = g.act("beat drum");
    expect(out.transfers).toContainEqual({ entity: npc.id, to: "next", dir: "north" });
    expect(out.messages.some(m => /harmonica/.test(m.text))).toBe(false);
    expect(npc.npc!.mind!.mood).toBe(-3);
  });

  it("accepts alternate instrument names and natural tune phrasing", () => {
    const g = setup(); g.give("fiddle"); g.give("tin_whistle");
    const fiddle = g.run("play a tune on the violin");
    expect(INSTRUMENT_PERFORMANCES.fiddle!.lines.some(([self]) => fiddle.includes(self))).toBe(true);
    const whistle = g.run("blow my penny whistle");
    expect(INSTRUMENT_PERFORMANCES.tin_whistle!.lines.some(([self]) => whistle.includes(self))).toBe(true);
  });

  it("requires a carried instrument, a suitable verb, and freedom to play", () => {
    const g = setup();
    const guitar = g.s.spawn("acoustic_guitar", { area: "spot" }, NOW);
    g.act(`play #${guitar.id}`);
    expect(g.me.attrs?.playedAt).toBeUndefined();
    g.give("acoustic_guitar");
    expect(g.run("blow guitar")).toContain("Try 'play guitar'");
    expect(g.me.attrs?.playedAt).toBeUndefined();
    g.me.conditions = { bound: true };
    g.act("strum guitar");
    expect(g.me.attrs?.playedAt).toBeUndefined();
  });

  it("keeps all item definitions, performance data, and world references valid", () => {
    expect(validateWorld(allAreas(), ZONES)).toEqual([]);
    for (const id of INSTRUMENT_STOCK) {
      expect(TEMPLATES[id]).toBe(INSTRUMENT_ITEMS[id]);
      expect(PLAYABLE_INSTRUMENTS[id]).toBeDefined();
      expect(FIND_TABLES.curios!.hard).toContain(id);
    }
  });
});

const VENUES = {
  acoustic_guitar: "pdx_music_hall", banjo: "pdx_roller_rink", fiddle: "pdx_antique_row", mandolin: "pdx_music_hall",
  tin_whistle: "pdx_antique_row", concertina: "pdx_roller_rink", tambourine: "pdx_bagdad", hand_drum: "pdx_music_hall",
};
describe("finding and trading instruments", () => {
  it.each(Object.entries(VENUES))("finds and collects %s in %s through the real search command", (id, area) => {
    const g = setup(area);
    g.s.area.tags = [...g.s.area.tags ?? [], "lit"];
    g.me.stats!.wits = 30;
    expect(Object.values(findsOf(g.s.area)).flat()).toContain(id);
    g.run(`search for ${INSTRUMENT_PERFORMANCES[id]!.label}`); g.run("collect all");
    expect(g.s.countOf(g.me.id, id)).toBe(1);
    expect(g.run(`play ${INSTRUMENT_PERFORMANCES[id]!.label}`)).not.toMatch(/not carrying|don't have|don't know/i);
  });

  it("shares one school music basket across visitors and saved room state", () => {
    const g = setup("school_gym");
    expect(g.run("search music basket")).toContain("tin whistle"); g.run("collect all");
    for (const id of ["tin_whistle", "tambourine", "hand_drum"]) expect(g.s.countOf(g.me.id, id)).toBe(1);
    const loaded = new AreaState(g.s.area, g.s.config, scripted([20]));
    loaded.loadMeta(JSON.parse(JSON.stringify(g.s.meta())));
    const bo = newPlayer(loaded, "Bo", NOW); login(loaded, bo.id, NOW);
    const out = handle(loaded, bo.id, "search music basket", { now: NOW, realNow: NOW });
    expect(out.messages.map(m => plain(m.text)).join("\n")).toContain("already done");
    expect(loaded.here().some(e => INSTRUMENT_STOCK.includes(e.template ?? ""))).toBe(false);
  });

  it("adds instruments once to saved traders without refilling exhausted stock or losing custom goods", () => {
    const g = setup(), trader = g.s.spawn("scavenger", { area: "spot" }, NOW);
    restock(g.s, trader, NOW); // Bring unrelated catalog migrations up to date first.
    trader.attrs = { ...trader.attrs, sells: ["rope", "book"], stock: { rope: 0, acoustic_guitar: 0 }, stockAt: NOW };
    delete trader.attrs.instrumentStockV1;
    restock(g.s, trader, NOW);
    expect(trader.attrs.sells).toEqual(["rope", "book", ...INSTRUMENT_STOCK]);
    expect(trader.attrs.stock).toEqual({ rope: 0, acoustic_guitar: 0 });
    const saved = JSON.stringify(trader.attrs);
    restock(g.s, trader, NOW); expect(JSON.stringify(trader.attrs)).toBe(saved);
    g.give("dollars", 1000);
    const before = stockOf(g.s, trader, "mandolin");
    expect(g.run("buy mandolin with cash")).toContain("You buy");
    expect(g.s.countOf(g.me.id, "mandolin")).toBe(1);
    expect(stockOf(g.s, trader, "mandolin")).toBe(before - 1);
  });

  it("keeps new and existing starter shops limited to essentials", () => {
    const g = setup("camp_square"), trader = g.s.spawn("scavenger", { area: g.s.area.id }, NOW);
    restock(g.s, trader, NOW);
    expect((trader.attrs!.sells as string[]).some(id => INSTRUMENT_STOCK.includes(id))).toBe(false);
    delete trader.attrs!.instrumentStockV1;
    restock(g.s, trader, NOW);
    expect((trader.attrs!.sells as string[]).some(id => INSTRUMENT_STOCK.includes(id))).toBe(false);
  });
});

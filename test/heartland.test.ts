import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { PLOTS, advancePlot, plotFlags, plotReaches, questLog, startPlot } from "../src/engine/quests";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { dressed } from "../src/engine/story";
import type { Entity } from "../src/engine/types";
import { ZONES, getArea, regionOf } from "../src/world/world";

const T0 = 1_000 * HOUR + 40 * HOUR;
const at = (plot: string, stage: string, region?: string) => plotFlags(PLOTS, { [plot]: { ...startPlot(PLOTS[plot]!, 0), stage } }, region);

function area(id: string, flags: AreaState["worldFlags"] = {}) {
  const s = new AreaState(dressed(getArea(id)!, flags), withConfig({ combat: { npcAggroRoll: 99 } }), mulberry32(3));
  s.zones = ZONES;
  s.worldFlags = flags;
  initArea(s, T0);
  return s;
}
function player(s: AreaState, name = "Ana"): Entity {
  const p = newPlayer(s, name, T0);
  login(s, p.id, T0);
  return p;
}
const raw = (s: AreaState, p: Entity, line: string) => handle(s, p.id, line, { now: T0, realNow: T0 });
const go = (s: AreaState, p: Entity, line: string) => raw(s, p, line).messages.filter((m) => m.to === "room" || m.to.includes(p.id)).map((m) => plain(m.text)).join("\n");
function pick(s: AreaState, p: Entity, shown: string, text: string) {
  const line = shown.split("\n").find((l) => /^\s*\d+\)/.test(l) && l.includes(text));
  expect(line, `no "${text}" in:\n${shown}`).toBeDefined();
  return go(s, p, /\d+/.exec(line!)![0]);
}
const move = (from: AreaState, to: AreaState, p: Entity) => to.receive(JSON.parse(JSON.stringify(from.extract(p.id))))!;

describe("stories outside Portland", () => {
  it("lets you find Mara's brother and bring her word of him", () => {
    const yard = area("pump_yard"), village = area("stilt_village");
    let p = player(yard);
    expect(go(yard, p, "talk mara")).not.toContain("look for Jonah");
    p.attrs!.flags = ["heard_of_jonah", "jonah_secret"];
    let said = pick(yard, p, go(yard, p, "talk mara"), "look for Jonah");
    said = pick(yard, p, said, "I'll do it");
    expect(said).toContain("Quest accepted: The Man with the Limp");

    p = move(yard, village, p); login(village, p.id, T0);
    said = pick(village, p, go(village, p, "talk jonah"), "Mara sent me");
    pick(village, p, said, "She wants to know you are");
    expect(village.countOf(p.id, "hl_jonah_letter")).toBe(1);
    // He won't write two, but he will write another if the first is lost.
    expect(go(village, p, "talk jonah")).not.toContain("Mara sent me");
    village.consume(p.id, "hl_jonah_letter", 1);
    expect(go(village, p, "talk jonah")).toContain("Mara sent me");
    village.give(p, "hl_jonah_letter", T0);

    p = move(village, yard, p); login(yard, p.id, T0);
    expect(go(yard, p, "give letter to mara")).toContain("He never did get that sandwich");
    expect(questLog(p).hl_man_with_a_limp!.done).toBe(true);
  });

  it("stays in the Heartland: news, prices and wildlife elsewhere don't move", () => {
    expect([regionOf("stilt_village"), regionOf("pdx_nw_clinic")]).toEqual(["heartland", "pacific_northwest"]);
    expect(at("hl_black_water", "black", "heartland")["price:fish"]).toBe(1.4);
    const away = at("hl_black_water", "black", "pacific_northwest");
    expect(away["price:fish"]).toBeUndefined();
    expect(away["plot:hl_black_water"]).toBe("black"); // Jobs still need to know it's moved on.
    expect(plotReaches(PLOTS.the_cough!, "heartland")).toBe(false);
    expect(plotReaches(PLOTS.rust_gang!, "heartland")).toBe(true);
  });

  it("gives two ways to answer the Ash Circle, depending on what you bring", () => {
    const s = area("cv_hall", at("hl_the_ash", "preaching"));
    const p = player(s);
    s.give(p, "canned_food", T0); s.give(p, "tarp", T0);
    const tracks = ["beans", "tarp"].map((x) => raw(s, p, `give ${x} to odile`).events.find((e) => e.type === "aid")?.data?.track);
    expect(tracks).toEqual(["hearth", "buckets"]);
    const def = PLOTS.hl_the_ash!;
    const end = (track: string) => advancePlot(def, { ...startPlot(def, 0), stage: "preaching" }, 1, { type: "aid", at: 0, text: "", data: { track, name: "ana", points: 18 } }).state.stage;
    expect([end("hearth"), end("buckets")]).toEqual(["doubters", "saved"]);
  });

  it("has something to do with your hands in every stage that wants help", () => {
    let tried = 0;
    const failed: string[] = [];
    for (const def of Object.values(PLOTS).filter((x) => x.region === "heartland" || x.id.startsWith("gorge_"))) for (const [stage, st] of Object.entries(def.stages)) {
      for (const [room, props] of Object.entries(st.props ?? {})) for (const prop of props) {
        const a = prop.actions![0]!;
        for (const verb of a.verbs) for (const word of prop.keywords.slice(0, 1)) {
          tried++;
          const fresh = area(room, at(def.id, stage));
          for (const e of fresh.here()) if (e.kind === "npc") fresh.remove(e.id);
          const q = player(fresh, "Bo");
          const o = raw(fresh, q, `${verb} ${word}`);
          if (!o.events.some((e) => e.type === "aid" && e.data?.track === a.aid!.track)) failed.push(`${def.id}/${stage}: ${verb} ${word} -> ${o.messages.map((m) => plain(m.text)).join(" / ")}`);
        }
      }
    }
    expect(failed).toEqual([]);
    expect(tried).toBeGreaterThan(30);
  });

  it("lets the Gorge keep its lights or let the lake down, whichever people work for", () => {
    const def = PLOTS.gorge_cracked_gate!;
    const end = (stage: string, track: string, points: number) => advancePlot(def, { ...startPlot(def, 0), stage }, 1, { type: "aid", at: 0, text: "", data: { track, name: "ana", points } }).state.stage;
    expect([end("weeping", "gate", 14), end("weeping", "lake", 10), end("straining", "lake", 10)]).toEqual(["held", "lowered", "lowered"]);
    const s = area("gorge_bridge_of_gods", at("gorge_cracked_gate", "weeping"));
    const p = player(s);
    const said = pick(s, p, go(s, p, "talk toll boss"), "make of the dam");
    expect(pick(s, p, said, "I'll do it")).toContain("Quest accepted: A Second Opinion");
    // Nothing to have an opinion about when the gate's sound.
    const quiet = area("gorge_bridge_of_gods", at("gorge_cracked_gate", "humming"));
    expect(go(quiet, player(quiet), "talk toll boss")).not.toContain("make of the dam");
  });
});

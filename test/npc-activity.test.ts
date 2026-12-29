import { describe, expect, it } from "vitest";
import { HOUR, MINUTE, withConfig } from "../src/engine/config";
import { choicesFor, meaningOf } from "../src/engine/conversation";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { plain } from "../src/engine/markup";
import { doingLine, ensureMind, setGoal, think } from "../src/engine/minds";
import { contextualIdleActions, npcActivity, traderCallActions } from "../src/engine/npc-activity";
import { npcConversation } from "../src/engine/npc-conversations";
import { provisionNpc } from "../src/engine/npc-provisions";
import { remember } from "../src/engine/relationships";
import { scripted } from "../src/engine/rng";
import { pastime } from "../src/engine/routines";
import { AreaState } from "../src/engine/state";
import "../src/world/world";

const NOW = 1012 * HOUR;
function setup(tags = ["lit", "fire"], template = "survivor") {
  const s = new AreaState({ id: "test", name: "Riverside camp", desc: "An open camp.", region: "test", outdoor: true,
    safe: true, exits: [], tags, finds: { easy: [], medium: [], hard: [], resources: { wood: ["firewood"], plants: ["blackberries"] } } },
    withConfig({ minds: { hungerPerHour: 0, idleChatter: 1, thinkEveryMs: 0 }, npcs: { variety: false } }), scripted([20]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const n = s.spawn(template, { area: s.area.id }, NOW), b = s.spawn("survivor", { area: s.area.id }, NOW);
  for (const npc of [n, b]) {
    for (const item of s.held(npc.id)) s.remove(item.id);
    npc.equipment = {};
    ensureMind(s, npc, NOW).hunger = 0;
    npc.stats!.hp = npc.stats!.maxHp;
  }
  remember(s, n, p, NOW, "conversation", "met", 30);
  const quiet = () => { s.ambient = []; delete n.npc!.mind!.ambientAt; delete b.npc!.mind!.ambientAt; };
  const cook = () => {
    const meat = s.give(n, "raw_meat", NOW);
    setGoal(s, n, "eat", NOW, { hours: 1 }); n.npc!.mind!.hunger = 80;
    provisionNpc(s, n, { kind: "cook", item: meat.id }, NOW, NOW); quiet(); return meat;
  };
  const run = (line: string) => handle(s, p.id, line, { now: NOW, realNow: NOW }).messages.map(m => plain(m.text)).join("\n");
  return { s, n, b, p, cook, quiet, run };
}

describe("conversation grounded in ongoing work", () => {
  it("uses the same actual meal in inspection, direct questions and a coherent two-person exchange", () => {
    const { s, n, b, p, cook, run } = setup(), meat = cook();
    expect(pastime(s, n, NOW)).toContain(meat.name);
    expect(doingLine(s, n, NOW)).toContain(meat.name);
    expect(choicesFor(s, p, n, NOW).some(c => c.intent === "doing" && c.text === "What are you cooking?")).toBe(true);
    const overheard = npcConversation(s, n, b, NOW, NOW)!;
    expect(overheard).toContain("Want me to leave you to it?");
    expect(overheard).toContain(meat.name);
    expect(overheard).not.toContain(meat.id);
    run(`talk #${n.id}`);
    expect(run("What are you cooking?")).toContain(meat.name);
    expect(s.get(meat.id)).toBe(meat); // Talking doesn't cook, consume or duplicate the ingredient.
    expect(s.countOf(n.id, "cooked_meat")).toBe(0);
    expect(npcConversation(s, b, n, NOW, NOW + 5_000)).toBeUndefined();
  });

  it.each(["removed ingredient", "transferred ingredient", "lost heat", "changed goal", "moved", "bound", "combat", "attacked", "stunned", "asleep"])(
    "does not narrate stale cooking after %s", reason => {
      const { s, n, b, cook } = setup(), meat = cook();
      if (reason === "removed ingredient") s.remove(meat.id);
      if (reason === "transferred ingredient") meat.loc = { in: b.id };
      if (reason === "lost heat") s.area.tags = ["lit"];
      if (reason === "changed goal") setGoal(s, n, "rest", NOW, { hours: 1 });
      if (reason === "moved") n.loc.area = "elsewhere";
      if (reason === "bound") (n.conditions ??= {}).bound = true;
      if (reason === "combat") (n.attrs ??= {}).target = b.id;
      if (reason === "attacked") (b.attrs ??= {}).target = n.id;
      if (reason === "stunned") (n.conditions ??= {}).stunnedUntil = NOW + MINUTE;
      if (reason === "asleep") (n.conditions ??= {}).resting = "sleep";
      expect(npcActivity(s, n, NOW)).toBeUndefined();
      expect(pastime(s, n, NOW) ?? "").not.toContain(meat.name);
    });

  it("survives a saved-area reload, and retires the cooking description when the meal finishes", () => {
    const { s, n, cook } = setup(), meat = cook();
    const loaded = new AreaState(s.area, s.config, scripted([20]));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    for (const entity of s.entities.values()) loaded.add(JSON.parse(JSON.stringify(entity)));
    const worker = loaded.get(n.id)!;
    expect(npcActivity(loaded, worker, NOW)?.answers).toEqual(npcActivity(s, n, NOW)?.answers);
    provisionNpc(loaded, worker, { kind: "cook", item: meat.id }, NOW + 6 * MINUTE, NOW + 60_000);
    expect(loaded.countOf(worker.id, "cooked_meat")).toBe(1);
    expect(npcActivity(loaded, worker, NOW + 6 * MINUTE)).toBeUndefined();
  });

  it("describes fishing only while there is a live task, usable tackle and water", () => {
    const { s, n, b, quiet } = setup(["lit", "water"]), rod = s.give(n, "fishing_rod", NOW);
    expect(npcActivity(s, n, NOW)).toBeUndefined(); // Possessing a rod isn't evidence of fishing.
    setGoal(s, n, "eat", NOW, { hours: 1 });
    provisionNpc(s, n, { kind: "fish", item: rod.id }, NOW, NOW); quiet();
    expect(npcActivity(s, n, NOW)?.key).toBe("fishing");
    expect(npcConversation(s, n, b, NOW, NOW)).toContain("in the way of your line");
    s.remove(rod.id);
    expect(npcActivity(s, n, NOW)).toBeUndefined();
  });

  it.each(["wood", "plants", "food"] as const)("describes an actual %s search without claiming a find", resource => {
    const { s, n } = setup(["lit"]);
    if (resource === "food") s.area.finds = { easy: ["canned_food"], medium: [], hard: [], resources: {} };
    if (resource === "wood") s.give(n, "raw_meat", NOW);
    setGoal(s, n, "eat", NOW, { hours: 1 });
    provisionNpc(s, n, { kind: "gather", resource }, NOW, NOW);
    const activity = npcActivity(s, n, NOW)!;
    expect(activity).toBeDefined();
    expect(doingLine(s, n, NOW)).toBeTruthy();
    expect(activity.exchange.join(" ")).not.toMatch(/found (?:some|a |the )/i);
    s.area.finds = { easy: [], medium: [], hard: [], resources: {} };
    expect(npcActivity(s, n, NOW)).toBeUndefined();
  });

  it.each(["What are you cooking?", "What are you fishing for?", "Am I interrupting?", "Any luck?", "Any bites?"])(
    "understands %s as a question about current work", line => expect(meaningOf(line)).toBe("doing"));
  it("keeps requests for help and personal goals distinct", () => {
    expect(meaningOf("What are you looking for?")).toBe("need");
    expect(meaningOf("What do you want?")).toBe("want");
  });
});

describe("contextual ambient behavior", () => {
  it("checks real equipment and an operating radio, without producing transmissions or changing their condition", () => {
    const { s, n } = setup();
    const knife = s.give(n, "knife", NOW), radio = s.give(n, "gmrs_radio", NOW);
    n.equipment = { weapon: knife.id }; radio.radio!.on = true;
    const before = JSON.stringify(radio);
    expect(contextualIdleActions(s, n, NOW).join(" ")).toContain(knife.name);
    expect(contextualIdleActions(s, n, NOW).join(" ")).toContain(radio.name);
    expect(JSON.stringify(radio)).toBe(before);
    radio.radio!.charge = 0; s.remove(knife.id);
    expect(contextualIdleActions(s, n, NOW).join(" ")).not.toContain(radio.name);
    expect(contextualIdleActions(s, n, NOW).join(" ")).not.toContain(knife.name);
  });

  it("only reacts to rain falling where the NPC is standing", () => {
    const { s, n } = setup();
    s.weather = { condition: "rain", tempC: 12, windKph: 5, source: "procedural" };
    expect(contextualIdleActions(s, n, NOW).join(" ")).toContain("rain");
    s.area.within = "a roofed shelter";
    expect(contextualIdleActions(s, n, NOW).join(" ")).not.toContain("rain");
  });

  it("announces only stocked wares during an actual trade turn, then falls quiet when empty", () => {
    const { s, n } = setup(["lit"], "salvage_mechanic");
    n.attrs!.sells = ["repair_kit", "scrap"];
    n.attrs!.stock = { repair_kit: 0, scrap: 1 };
    setGoal(s, n, "trade", NOW, { hours: 1 });
    const line = think(s, n, NOW, NOW).messages.map(m => plain(m.text)).join(" ");
    expect(line).toContain("scrap"); expect(line).not.toContain("repair kit");
    n.attrs!.stock = { repair_kit: 0, scrap: 0 };
    expect(traderCallActions(s, n, NOW)).toEqual([]);
    expect(think(s, n, NOW + MINUTE, NOW + 120_000).messages).toEqual([]);
  });
});

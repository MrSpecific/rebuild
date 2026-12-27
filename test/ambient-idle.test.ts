import { describe, expect, it } from "vitest";
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer, welcome } from "../src/engine/engine";
import { ensureMind, setGoal, think } from "../src/engine/minds";
import { ambientAction } from "../src/engine/narration";
import { npcConversation } from "../src/engine/npc-conversations";
import { scripted } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import type { Entity } from "../src/engine/types";

const NOW = 1000 * HOUR;
function setup() {
  const s = new AreaState({ id: "camp", name: "Camp", desc: "A camp.", region: "r", outdoor: true,
    safe: true, exits: [], tags: ["lit"] }, withConfig({ minds: { thinkEveryMs: 0 } }), scripted([1]));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const input = (at: number, line = "look", player = p) => handle(s, player.id, line, { now: NOW, realNow: at });
  input(NOW);
  let count = 0;
  const npc = () => {
    const n = s.spawn("survivor", { area: s.area.id }, NOW, { id: `idle-speaker-${count++}` });
    ensureMind(s, n, NOW);
    return n;
  };
  const say = (at: number, listener?: Entity) => ambientAction(s, npc(), [`checks bundle ${count}`], at, listener);
  return { s, p, input, npc, say };
}

describe("idle-player ambient taper", () => {
  it.each([[120_000, 30_000], [300_000, 90_000], [600_000, 180_000]])(
    "after %i ms idle, spaces all speakers by %i ms", (idle, spacing) => {
      const { s, p, say } = setup();
      expect(say(NOW + idle)).toBeTruthy();
      expect(say(NOW + idle + spacing - 1)).toBeUndefined();
      expect(say(NOW + idle + spacing)).toBeTruthy();
      expect(p.player!.ambientAttention!.at).toBe(NOW);
      expect(s.now).toBe(NOW); // Real time, even when the game clock is paused.
    });

  it("tapers a busy room over a fifteen-minute idle session", () => {
    const { say } = setup();
    const spoken: number[] = [];
    for (let elapsed = 0; elapsed < 900_000; elapsed += 5_000) if (say(NOW + elapsed)) spoken.push(elapsed);
    expect(spoken.filter(t => t < 120_000)).toHaveLength(24);
    expect(spoken.filter(t => t >= 120_000 && t < 300_000)).toHaveLength(6);
    expect(spoken.filter(t => t >= 300_000 && t < 600_000).length).toBeLessThanOrEqual(4);
    expect(spoken.filter(t => t >= 600_000).length).toBeLessThanOrEqual(2);
  });

  it("resumes normal room pacing on input, without clearing speaker or repeat protection", () => {
    const { s, p, input, npc, say } = setup();
    const n = npc();
    expect(ambientAction(s, n, ["folds a cloth"], NOW + 600_000)).toBeTruthy();
    expect(say(NOW + 605_000)).toBeUndefined();
    input(NOW + 605_000);
    expect(ambientAction(s, n, ["checks a pocket"], NOW + 605_000)).toBeUndefined();
    expect(ambientAction(s, npc(), ["folds a cloth"], NOW + 605_000)).toBeUndefined();
    expect(say(NOW + 605_000)).toBeTruthy();
    expect(p.player!.ambientAttention!.at).toBe(NOW + 605_000);
  });

  it("does not let empty input, background time or a disconnected player renew attention", () => {
    const { s, input, say } = setup();
    const gone = newPlayer(s, "Gone", NOW); login(s, gone.id, NOW);
    input(NOW + 600_000, "look", gone); gone.player!.online = false;
    input(NOW + 600_000, "   ");
    expect(say(NOW + 600_000)).toBeTruthy();
    expect(say(NOW + 605_000)).toBeUndefined();
  });

  it("allows active company while leaving an idle listener alone", () => {
    const { s, p, input, say } = setup();
    expect(say(NOW + 600_000)).toBeTruthy();
    const active = newPlayer(s, "Bo", NOW); login(s, active.id, NOW);
    input(NOW + 605_000, "look", active);
    expect(say(NOW + 605_000, p)).toBeUndefined();
    expect(say(NOW + 605_000, active)).toBeTruthy();
    expect(say(NOW + 610_000)).toBeTruthy();
  });

  it("paces NPC-to-NPC exchanges too", () => {
    const { s, npc, say } = setup();
    const a = npc(), b = npc();
    s.weather = { condition: "rain", tempC: 10, windKph: 5, source: "procedural" };
    expect(say(NOW + 600_000)).toBeTruthy();
    expect(npcConversation(s, a, b, NOW, NOW + 605_000)).toBeUndefined();
    expect(npcConversation(s, a, b, NOW, NOW + 780_000)).toContain("Is the rain easing?");
  });

  it("persists idle pacing through reloads and gives arrivals and old saves a fresh grace period", () => {
    const { s, p, npc, say } = setup();
    const n = npc();
    say(NOW + 600_000);
    const loaded = new AreaState(s.area, s.config, scripted([1]));
    loaded.loadMeta(JSON.parse(JSON.stringify(s.meta())));
    const player = loaded.add(JSON.parse(JSON.stringify(p))), speaker = loaded.add(JSON.parse(JSON.stringify(n)));
    expect(ambientAction(loaded, speaker, ["checks the gate"], NOW + 605_000)).toBeUndefined();
    welcome(loaded, player.id, NOW, NOW + 605_000);
    expect(ambientAction(loaded, speaker, ["checks the gate"], NOW + 605_000)).toBeTruthy();
    delete player.player!.ambientAttention;
    expect(ambientAction(loaded, speaker, ["ties a boot"], NOW + 650_000)).toBeTruthy();
    expect(player.player!.ambientAttention).toEqual({ area: "camp", at: NOW + 650_000 });
    loaded.area = { ...loaded.area, id: "new-camp" };
    player.loc.area = speaker.loc.area = "new-camp";
    expect(ambientAction(loaded, speaker, ["looks at the new camp"], NOW + 700_000)).toBeTruthy();
    expect(player.player!.ambientAttention!.area).toBe("new-camp");
  });

  it("starts the real-time grace period at login even before the first ambient attempt", () => {
    const { s, p, say } = setup();
    login(s, p.id, NOW + 12 * HOUR, NOW + 500_000);
    expect(p.player!.ambientAttention!.at).toBe(NOW + 500_000);
    expect(say(NOW + 1_100_000)).toBeTruthy();
    expect(say(NOW + 1_105_000)).toBeUndefined();
  });

  it("still reports real actions and answers a player's question immediately", () => {
    const { s, input, npc, say } = setup();
    const n = npc();
    say(NOW + 600_000);
    const rope = s.spawn("rope", { area: s.area.id }, NOW);
    setGoal(s, n, "scavenge", NOW, { hours: 1 });
    const result = think(s, n, NOW, NOW + 601_000);
    expect(result.events.some(e => e.type === "take" && e.target === rope.id)).toBe(true);
    expect(input(NOW + 601_000, `talk #${n.id}`).messages.some(m => m.text.includes(n.name))).toBe(true);
  });
});

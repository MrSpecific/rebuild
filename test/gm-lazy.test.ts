import { describe, expect, it, vi } from "vitest";
import { withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { AreaState } from "../src/engine/state";
import { getArea } from "../src/world/world";
import { ClaudeGameMaster } from "../src/worker/gm-claude";

const sdk = vi.hoisted(() => ({ loaded: 0, clients: 0, calls: 0 }));
vi.mock("@anthropic-ai/sdk", () => {
  sdk.loaded++;
  return { default: class {
    constructor() { sdk.clients++; }
    messages = { create: async () => {
      sdk.calls++;
      return { content: [{ type: "text", text: '{"effects":[{"type":"narrate","to":"actor","text":"The latch gives."}]}' }],
        stop_reason: "end_turn", usage: { input_tokens: 10, output_tokens: 5 } };
    } };
  } };
});

describe("optional GM SDK", () => {
  it("loads on demand and shares one client across concurrent requests", async () => {
    const s = new AreaState(getArea("fields")!, withConfig());
    initArea(s, 1000);
    const p = newPlayer(s, "Ana", 1000); login(s, p.id, 1000);
    const gm = new ClaudeGameMaster(s.config.gm, "test-key");
    expect(sdk).toEqual({ loaded: 0, clients: 0, calls: 0 });
    const req = gmContext(s, p, "pry the window", [], 1000);
    const results = await Promise.all([gm.decide(req), gm.decide(req)]);
    expect(sdk).toEqual({ loaded: 1, clients: 1, calls: 2 });
    for (const result of results) expect(result.effects).toEqual([{ type: "narrate", to: "actor", text: "The latch gives." }]);
  });
});

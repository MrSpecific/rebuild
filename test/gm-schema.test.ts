import { describe, expect, it } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import { HOUR, withConfig } from "../src/engine/config";
import { initArea, login, newPlayer } from "../src/engine/engine";
import { gmContext } from "../src/engine/gm";
import { GM_SCHEMA, gmShapes, gmSystemPrompt, parseGmOutput } from "../src/engine/gm-prompt";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { STATUSES } from "../src/engine/statuses";
import { ClaudeGameMaster, type CreateMessage } from "../src/worker/gm-claude";
import { ZONES, getArea } from "../src/world/world";

const T0 = 1_000 * HOUR + 12 * HOUR;
function request() {
  const s = new AreaState(getArea("fields")!, withConfig(), mulberry32(7));
  s.zones = ZONES;
  initArea(s, T0);
  const p = newPlayer(s, "Ana", T0);
  login(s, p.id, T0);
  return { cfg: s.config.gm, req: gmContext(s, p, "pry the window", [], T0) };
}
const reply = (text: string) => ({
  content: [{ type: "text", text }], stop_reason: "end_turn",
  usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
}) as unknown as Anthropic.Message;
const refusedSchema = () => new Anthropic.BadRequestError(400, { type: "error", error: { type: "invalid_request_error", message: "Schema is too complex" } }, "Schema is too complex", new Headers());

describe("the output schema fits the API's published limits", () => {
  // platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules (checked 2026-12-23):
  // at most 24 optional fields and 16 unions, every object closed, no recursion.
  type Node = Record<string, unknown>;
  const defs = GM_SCHEMA.$defs as unknown as Record<string, Node>;
  let optional = 0;
  let unions = 0;
  const open: string[] = [];
  // References are counted every time they're used, the strictest reading of the limit.
  const walk = (n: unknown, path: string[]): void => {
    if (Array.isArray(n)) return n.forEach((x) => walk(x, path));
    if (!n || typeof n !== "object") return;
    const o = n as Node;
    if (typeof o.$ref === "string") {
      const name = o.$ref.split("/").pop()!;
      if (path.includes(name)) throw new Error(`recursive: ${[...path, name].join(" > ")}`);
      return walk(defs[name], [...path, name]);
    }
    if (o.type === "object") {
      const req = (o.required as string[] | undefined) ?? [];
      optional += Object.keys(o.properties as Node).filter((k) => !req.includes(k)).length;
      if (o.additionalProperties !== false) open.push(path.join(">"));
    }
    if (o.anyOf) { unions++; expect(o.type).toBeUndefined(); }
    for (const [k, v] of Object.entries(o)) if (k !== "$defs") walk(v, path);
  };

  it("has no optional fields, few unions, no recursion and no open objects", () => {
    walk(GM_SCHEMA, []);
    expect(optional).toBe(0);
    expect(unions).toBeLessThanOrEqual(16);
    expect(open).toEqual([]);
  });

  it("reads blank fields as not given, at every depth", () => {
    const [roll] = parseGmOutput(JSON.stringify({ effects: [{
      type: "roll", ability: "str", skill: "none", dc: 10,
      success: [{ type: "effort", name: "dig", total: 4, progress: 2, look: "", effects: [{ type: "build", op: "room", dir: "down", kind: "none", name: "Cellar", desc: "d" }] }],
      failure: [{ type: "schedule", hours: 2, note: "n", only_if: { target: "", state: "none" }, effects: [{ type: "set_attr", target: "x", key: "k", value: "", seen: "" }], aftermath: "" }],
    }] }))!;
    expect(roll).toEqual({
      type: "roll", ability: "str", dc: 10,
      success: [{ type: "effort", name: "dig", total: 4, progress: 2, effects: [{ type: "build", op: "room", dir: "down", name: "Cellar", desc: "d" }] }],
      // An empty value is kept: it means "clear this note".
      failure: [{ type: "schedule", hours: 2, note: "n", effects: [{ type: "set_attr", target: "x", key: "k", value: "" }] }],
    });
  });

  it("only offers statuses that exist", () => {
    const cfg = withConfig().gm;
    expect(cfg.statuses.filter((x) => !STATUSES[x])).toEqual([]);
    expect(gmSystemPrompt(cfg.createTemplates, cfg.spawnTemplates, cfg.statuses)).toContain("heartened");
  });
});

describe("when the API won't take the schema", () => {
  it("lets a personal moment deliberately do nothing without producing fallback narration", async () => {
    const { cfg, req } = request();
    const gm = new ClaudeGameMaster(cfg, "test-key", async () => reply('{"effects":[]}'));
    const quiet = await gm.decide({ ...req, text: "(personal moment) Consider a follow-up." });
    expect(quiet.effects).toEqual([]);
    expect(quiet.fallback).toBeUndefined();
    expect(quiet.usage?.inputTokens).toBe(10);
    expect((await gm.decide(req)).fallback).toBe("unreadable answer");
  });

  it("asks again in words, reads a fenced answer, and stops sending the schema", async () => {
    const { cfg, req } = request();
    const formats: unknown[] = [];
    const fake: CreateMessage = async (p) => {
      formats.push(p.output_config?.format);
      if (p.output_config?.format) throw refusedSchema();
      expect((p.system as Anthropic.TextBlockParam[])[0]!.text).toContain(gmShapes());
      return reply('```json\n{"effects":[{"type":"narrate","to":"actor","text":"It gives."}]}\n```');
    };
    const gm = new ClaudeGameMaster(cfg, "k", fake);
    expect((await gm.decide(req)).effects).toEqual([{ type: "narrate", to: "actor", text: "It gives." }]);
    await gm.decide(req);
    expect(formats.map(Boolean)).toEqual([true, false, false]);
  });

  it("keeps the schema when the refusal was about something else, and says what", async () => {
    const { cfg, req } = request();
    let calls = 0;
    const gm = new ClaudeGameMaster(cfg, "k", async () => { calls++; throw refusedSchema(); });
    expect((await gm.decide(req)).fallback).toMatch(/^API error 400: .*too complex/);
    await gm.decide(req);
    expect(calls).toBe(4);
  });

  it("counts a timeout as spent, and drops a schema that keeps timing out", async () => {
    const { cfg, req } = request();
    const formats: boolean[] = [];
    const gm = new ClaudeGameMaster(cfg, "k", async (p) => { formats.push(!!p.output_config?.format); throw new Anthropic.APIConnectionTimeoutError(); });
    const r = await gm.decide(req);
    expect(r.fallback).toBe("timed out");
    expect(r.usage!.outputTokens).toBe(cfg.maxTokens);
    expect(r.usage!.inputTokens).toBeGreaterThan(1000);
    await gm.decide(req);
    await gm.decide(req);
    expect(formats).toEqual([true, true, false]);
  });
});

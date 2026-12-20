// The LLM game master: Claude Haiku answers with structured effects that the
// engine then validates (src/engine/gm.ts). Budget and rate limits are checked
// by the caller before this runs; any failure falls back to a canned answer so
// the game never waits on the model.

import Anthropic from "@anthropic-ai/sdk";
import type { GameConfig } from "../engine/config";
import { NullGameMaster, type GameMaster, type GmRequest, type GmResponse, type GmUsage } from "../engine/gm";
import { GM_SCHEMA, gmSystemPrompt, gmUserMessage, parseGmOutput } from "../engine/gm-prompt";

/** The one SDK call we make, so tests can pass a fake. */
export type CreateMessage = (params: Anthropic.MessageCreateParamsNonStreaming, opts: { timeout: number }) => Promise<Anthropic.Message>;

export class ClaudeGameMaster implements GameMaster {
  private create: CreateMessage;

  constructor(private cfg: GameConfig["gm"], apiKey: string, create?: CreateMessage) {
    if (create) this.create = create;
    else {
      // maxRetries 0: a player is waiting, and the fallback is fine.
      const client = new Anthropic({ apiKey, maxRetries: 0 });
      this.create = (params, opts) => client.messages.create(params, opts);
    }
  }

  async decide(req: GmRequest): Promise<GmResponse> {
    const fallback = (why: string, usage?: GmUsage) => new NullGameMaster(why).decide(req).then((r) => ({ ...r, usage }));
    let msg: Anthropic.Message;
    try {
      msg = await this.create({
        model: this.cfg.model,
        max_tokens: this.cfg.maxTokens,
        // The system prompt is the stable, cached prefix; the context goes in the user turn.
        system: [{ type: "text", text: gmSystemPrompt(this.cfg.createTemplates, this.cfg.spawnTemplates), cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: gmUserMessage(req) }],
        output_config: {
          effort: this.cfg.effort,
          format: { type: "json_schema", schema: GM_SCHEMA as unknown as Record<string, unknown> },
        },
      }, { timeout: this.cfg.timeoutMs });
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) return fallback("rate limited");
      if (err instanceof Anthropic.AuthenticationError) return fallback("bad API key");
      if (err instanceof Anthropic.APIError) return fallback(`API error ${err.status ?? ""}`.trim());
      return fallback(`error: ${(err as Error).message}`);
    }
    const u = msg.usage;
    const usage: GmUsage = {
      inputTokens: u.input_tokens ?? 0,
      outputTokens: u.output_tokens ?? 0,
      cacheReadTokens: u.cache_read_input_tokens ?? 0,
      cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    };
    if (msg.stop_reason === "refusal") return fallback("refused", usage);
    if (msg.stop_reason === "max_tokens") return fallback("answer cut off", usage);
    const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const effects = parseGmOutput(text);
    if (!effects?.length) return fallback("unreadable answer", usage);
    return { effects, usage };
  }
}

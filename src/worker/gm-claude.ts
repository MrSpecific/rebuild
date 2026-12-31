// The LLM game master: Claude Haiku answers with structured effects that the
// engine then validates (src/engine/gm.ts). Budget and rate limits are checked
// by the caller before this runs; any failure falls back to a canned answer so
// the game never waits on the model.

import type Anthropic from "@anthropic-ai/sdk";
import { APIError, APIConnectionTimeoutError, AuthenticationError, BadRequestError, RateLimitError } from "@anthropic-ai/sdk/core/error";
import type { GameConfig } from "../engine/config";
import { NullGameMaster, type GameMaster, type GmRequest, type GmResponse, type GmUsage } from "../engine/gm";
import { GM_SCHEMA, gmShapes, gmSystemPrompt, gmUserMessage, parseGmOutput } from "../engine/gm-prompt";

/** The one SDK call we make, so tests can pass a fake. */
export type CreateMessage = (params: Anthropic.MessageCreateParamsNonStreaming, opts: { timeout: number }) => Promise<Anthropic.Message>;

/** Give up on the schema after this many timeouts in a row (a schema new to the API is slow to compile). */
const MAX_SLOW = 2;

export class ClaudeGameMaster implements GameMaster {
  private create: CreateMessage;
  /** The API wouldn't take the output schema: ask for the same JSON in words instead. */
  private plain = false;
  private slow = 0;

  constructor(private cfg: GameConfig["gm"], apiKey: string, create?: CreateMessage) {
    if (create) this.create = create;
    else {
      // Only load the optional SDK when the GM actually makes a request. Share one client
      // across this GM's requests; maxRetries 0 because a player is waiting for the fallback.
      let client: Promise<Anthropic> | undefined;
      this.create = async (params, opts) => {
        client ??= import("@anthropic-ai/sdk").then(({ default: Client }) => new Client({ apiKey, maxRetries: 0 }));
        return (await client).messages.create(params, opts);
      };
    }
  }

  private params(req: GmRequest, plain: boolean): Anthropic.MessageCreateParamsNonStreaming {
    const rules = gmSystemPrompt(this.cfg.createTemplates, this.cfg.spawnTemplates, this.cfg.statuses, this.cfg);
    return {
      model: this.cfg.model,
      max_tokens: this.cfg.maxTokens,
      // The system prompt is the stable, cached prefix; the context goes in the user turn.
      system: [{ type: "text", text: plain ? `${rules}\n\n${gmShapes()}` : rules, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: gmUserMessage(req) }],
      output_config: {
        effort: this.cfg.effort,
        ...(plain ? {} : { format: { type: "json_schema" as const, schema: GM_SCHEMA as unknown as Record<string, unknown> } }),
      },
    };
  }

  private async ask(req: GmRequest): Promise<Anthropic.Message> {
    const opts = { timeout: this.cfg.timeoutMs };
    if (this.plain) return this.create(this.params(req, true), opts);
    try {
      return await this.create(this.params(req, false), opts);
    } catch (err) {
      if (!(err instanceof BadRequestError)) throw err;
      // A refused request costs nothing. If it goes through in words, the schema was the problem.
      const msg = await this.create(this.params(req, true), opts);
      console.warn(`gm schema refused, using plain JSON: ${err.message.slice(0, 300)}`);
      this.plain = true;
      return msg;
    }
  }

  /** A timed-out call may still be billed but reports no usage, so count the most it could have cost. */
  private worstCase(req: GmRequest): GmUsage {
    const p = this.params(req, true);
    const chars = JSON.stringify([p.system, p.messages]).length;
    return { inputTokens: Math.ceil(chars / 3), outputTokens: this.cfg.maxTokens, cacheReadTokens: 0, cacheWriteTokens: 0 };
  }

  async decide(req: GmRequest): Promise<GmResponse> {
    const fallback = (why: string, usage?: GmUsage) => new NullGameMaster(why).decide(req).then((r) => ({ ...r, usage }));
    let msg: Anthropic.Message;
    try {
      msg = await this.ask(req);
      this.slow = 0;
    } catch (err) {
      if (err instanceof RateLimitError) return fallback("rate limited");
      if (err instanceof AuthenticationError) return fallback("bad API key");
      if (err instanceof APIConnectionTimeoutError) {
        if (++this.slow >= MAX_SLOW) this.plain = true;
        return fallback("timed out", this.worstCase(req));
      }
      if (err instanceof APIError) return fallback(`API error ${err.status ?? ""}: ${err.message.slice(0, 200)}`);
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
    if (!effects || !effects.length && !req.text.startsWith("(personal moment)")) return fallback("unreadable answer", usage);
    return { effects, usage };
  }
}

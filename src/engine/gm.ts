// The Game Master contract. Anything the rules engine doesn't understand goes
// here. Today it's a stub that narrates gently; later an LLM implementation
// proposes structured effects, which the engine validates and applies as
// ordinary events. The LLM never writes state directly.

import type { AreaState } from "./state";
import type { Entity, GameEvent, GoalKind } from "./types";
import { GOALS, describeMind, feel, setGoal } from "./minds";

/** The only things a game master may propose. Each is validated before it's applied. */
export type GmEffect =
  | { type: "narrate"; to: "actor" | "room"; text: string }
  | { type: "set_condition"; target: string; condition: "bound" | "unconscious"; value: boolean; minutes?: number }
  | { type: "damage"; target: string; amount: number }
  | { type: "move_item"; item: string; to: string }
  | { type: "create_item"; template: string; to: string }
  | { type: "destroy_item"; item: string }
  | { type: "set_attr"; target: string; key: string; value: string | number | boolean }
  | { type: "advance_plot"; plot: string; to: string }
  /** Steer an NPC: give it a goal for a while (it acts on it through the normal engine). */
  | { type: "npc_goal"; npc: string; goal: GoalKind; hours?: number; target?: string; note?: string }
  /** Shift an NPC's mood, with a reason it remembers. Clamped to ±30 per effect. */
  | { type: "npc_mood"; npc: string; delta: number; why: string };

export interface GmRequest {
  actor: Entity;
  text: string;
  /** Compact context: the area, who and what is here, recent events. */
  context: {
    area: { id: string; name: string; desc: string; tags: string[] };
    entities: { id: string; name: string; kind: string; state: string; mind?: Record<string, unknown> }[];
    recent: GameEvent[];
    weather?: string;
  };
}

export interface GmResponse {
  effects: GmEffect[];
}

export interface GameMaster {
  decide(req: GmRequest): Promise<GmResponse>;
}

/** Placeholder until the LLM game master exists. */
export class NullGameMaster implements GameMaster {
  async decide(req: GmRequest): Promise<GmResponse> {
    return {
      effects: [{
        type: "narrate",
        to: "actor",
        text: `You consider trying to "${req.text}", but nothing comes of it. ` +
          "(The Game Master isn't here yet. Type 'help' for what you can do.)",
      }],
    };
  }
}

export function gmContext(state: AreaState, actor: Entity, text: string, recent: GameEvent[]): GmRequest {
  return {
    actor,
    text,
    context: {
      area: { id: state.area.id, name: state.area.name, desc: state.area.desc, tags: state.area.tags ?? [] },
      entities: state.here().filter((e) => e.kind !== "player" || e.player?.online).map((e) => ({
        id: e.id,
        name: e.name,
        kind: e.kind,
        state: [e.conditions?.bound ? "bound" : "", e.conditions?.unconsciousUntil ? "unconscious" : ""].filter(Boolean).join(",") || "ok",
        mind: e.kind === "npc" && e.npc ? { ...describeMind(state, e, actor.updatedAt), backstory: e.attrs?.backstory } : undefined,
      })),
      recent: recent.slice(-20),
      weather: state.weather?.condition,
    },
  };
}

/**
 * Validate and apply an NPC effect from the game master. Returns an error string if refused.
 * The GM can steer NPCs, but only through the same goals and moods the engine uses.
 */
export function applyNpcEffect(state: AreaState, fx: GmEffect, now: number): string | undefined {
  if (fx.type !== "npc_goal" && fx.type !== "npc_mood") return "not an NPC effect";
  const npc = state.get(fx.npc);
  if (!npc || npc.kind !== "npc" || npc.loc.area !== state.area.id) return "no such NPC here";
  if (fx.type === "npc_goal") {
    if (!GOALS.includes(fx.goal)) return `unknown goal ${fx.goal}`;
    const hours = Math.min(24, Math.max(0.1, fx.hours ?? 2));
    setGoal(state, npc, fx.goal, now, { hours, target: fx.target, by: "gm", note: fx.note?.slice(0, 120) });
    return undefined;
  }
  const delta = Math.max(-30, Math.min(30, Math.round(fx.delta)));
  feel(state, npc, delta, fx.why.slice(0, 80) || "the game master", now);
  return undefined;
}

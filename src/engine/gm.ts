// The Game Master contract. Anything the rules engine doesn't understand goes
// here. Today it's a stub that narrates gently; later an LLM implementation
// proposes structured effects, which the engine validates and applies as
// ordinary events. The LLM never writes state directly.

import type { AreaState } from "./state";
import type { Entity, GameEvent } from "./types";

/** The only things a game master may propose. Each is validated before it's applied. */
export type GmEffect =
  | { type: "narrate"; to: "actor" | "room"; text: string }
  | { type: "set_condition"; target: string; condition: "bound" | "unconscious"; value: boolean; minutes?: number }
  | { type: "damage"; target: string; amount: number }
  | { type: "move_item"; item: string; to: string }
  | { type: "create_item"; template: string; to: string }
  | { type: "destroy_item"; item: string }
  | { type: "set_attr"; target: string; key: string; value: string | number | boolean }
  | { type: "advance_plot"; plot: string; to: string };

export interface GmRequest {
  actor: Entity;
  text: string;
  /** Compact context: the area, who and what is here, recent events. */
  context: {
    area: { id: string; name: string; desc: string; tags: string[] };
    entities: { id: string; name: string; kind: string; state: string }[];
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
      })),
      recent: recent.slice(-20),
      weather: state.weather?.condition,
    },
  };
}

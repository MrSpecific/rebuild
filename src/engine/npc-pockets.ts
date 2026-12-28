import { mulberry32 } from "./rng";
import type { AreaState } from "./state";
import type { Entity } from "./types";

/** A modest starting pocket, also applied once to living NPCs from older saves. Never restocks. */
export function ensurePersonalSupplies(s: AreaState, npc: Entity, now: number): void {
  if (!npc.npc || npc.conditions?.dead || npc.npc.moralCode === "feral" || npc.attrs?.personalTrade === false
    || !["survivor", "guard", "raider", "trader"].includes(npc.npc.role ?? "")
    || Array.isArray(npc.attrs?.sells) || npc.attrs?.personalPocketsV1) return;
  (npc.attrs ??= {}).personalPocketsV1 = true;
  s.touch(npc);
  // Separate deterministic stream: opening a conversation or migrating a save can't reroll it,
  // and populating pockets doesn't change the world's combat/weather RNG sequence.
  let seed = 2166136261;
  for (const ch of `${npc.id}:pockets:v1`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  const rng = mulberry32(seed);
  if (rng.next() < 0.8 && !s.countOf(npc.id, "dollars")) s.give(npc, "dollars", now, 4 + rng.die(14));
  if (rng.next() < 0.55) {
    const pool = npc.npc.role === "guard" ? ["paracord", "rag", "pilsner", "paper"]
      : npc.npc.role === "raider" ? ["wire", "fasteners", "amber_ale", "fabric_patch"]
      : ["paper", "sewing_thread", "pale_ale", "wheat_beer", "rag", "paracord"];
    s.give(npc, rng.pick(pool)!, now, rng.die(2));
  }
}

/** Recent-choice memory for prose. Never consumes the RNG used for combat, loot or effects. */
import type { AreaState } from "./state";
import type { Entity } from "./types";

/** Prefer unseen choices, then the least recent. Small pools cycle without consecutive repeats. */
export function varyLine(s: AreaState, owner: Entity, key: string, options: readonly string[]): string {
  const choices = [...new Set(options.filter(Boolean))];
  if (!choices.length) return "";
  const history = owner.narration ??= {};
  const previous = history[key] ?? { recent: [], count: 0 };
  let available = choices.filter((line) => !previous.recent.includes(line));
  if (!available.length) {
    const oldest = previous.recent.find((line) => choices.includes(line));
    available = oldest ? [oldest] : choices;
  }
  // A stable per-actor variation stream, independent of mechanical randomness.
  let seed = 2166136261;
  for (const char of `${owner.id}:${key}:${previous.count}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const line = available[seed % available.length]!;
  delete history[key]; // Most recently used channels stay at the end for bounded eviction.
  history[key] = { recent: [...previous.recent.filter((x) => x !== line), line].slice(-3), count: previous.count + 1 };
  for (const old of Object.keys(history).slice(0, -24)) delete history[old];
  s.touch(owner);
  return line;
}

/** Like varyLine, but an empty option means saying nothing (and several of them make it rarer). */
export function maybeLine(s: AreaState, owner: Entity, key: string, options: readonly string[]): string {
  const line = varyLine(s, owner, key, options.map((x, i) => x || `-${i}`));
  return /^-\d+$/.test(line) ? "" : line;
}

/** Optional NPC flavour: paced per speaker and room, with room-wide exact duplicate suppression. */
export function ambientAction(s: AreaState, npc: Entity, actions: readonly string[], realNow: number, other?: Entity): string | undefined {
  const mind = npc.npc?.mind;
  if (!mind) return undefined;
  const cfg = s.config.minds;
  if (mind.ambientAt !== undefined && realNow - mind.ambientAt < cfg.ambientCooldownMs) return undefined;
  const recent = s.ambient.filter((x) => realNow - x.at < Math.max(cfg.ambientRepeatMs, cfg.ambientRoomCooldownMs));
  const last = recent[recent.length - 1];
  if (last && realNow - last.at < cfg.ambientRoomCooldownMs) return undefined;
  const render = (action: string) => `${npc.name.replace(/^./, (c) => c.toUpperCase())} ${action.replace(/\{other\}/g, other?.name ?? "someone nearby")}.`.replace(/([.!?]["”])\.$/, "$1");
  const choices = actions.filter((action) => !recent.some((x) => realNow - x.at < cfg.ambientRepeatMs && x.text === render(action)));
  if (!choices.length) return undefined;
  const line = render(varyLine(s, npc, "ambient", choices));
  mind.ambientAt = realNow;
  s.ambient = [...recent, { at: realNow, text: line }].slice(-8);
  s.touch(npc);
  return line;
}

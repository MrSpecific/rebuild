/** Recent-choice memory for prose. Never consumes the RNG used for combat, loot or effects. */
import type { AreaState } from "./state";
import type { Entity } from "./types";
import { onJourney } from "./trips";
import { personText } from "./pronouns";

/** Prefer unseen choices, then the least recent. Small pools cycle without consecutive repeats. `keep`: how many to remember. */
export function varyLine(s: AreaState, owner: Entity, key: string, options: readonly string[], keep = 3): string {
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
  history[key] = { recent: [...previous.recent.filter((x) => x !== line), line].slice(-keep), count: previous.count + 1 };
  for (const old of Object.keys(history).slice(0, -24)) delete history[old];
  s.touch(owner);
  return line;
}

/** Like varyLine, but an empty option means saying nothing (and several of them make it rarer). */
export function maybeLine(s: AreaState, owner: Entity, key: string, options: readonly string[]): string {
  const line = varyLine(s, owner, key, options.map((x, i) => x || `-${i}`));
  return /^-\d+$/.test(line) ? "" : line;
}

/** Only player input renews attention; NPC speech and automatic world updates never do. */
export function recordAmbientActivity(s: AreaState, p: Entity, realNow: number): void {
  if (!p.player) return;
  p.player.ambientAttention = { area: s.area.id, at: realNow };
  s.touch(p);
}

function ambientIdleMs(s: AreaState, p: Entity, realNow: number): number {
  const attention = p.player?.ambientAttention;
  // Arrivals and old saves get a fresh grace period on their first ambient attempt.
  if (!attention || attention.area !== s.area.id || attention.at > realNow) {
    recordAmbientActivity(s, p, realNow);
    return 0;
  }
  return realNow - attention.at;
}

function ambientRoomCooldown(s: AreaState, realNow: number, listener?: Entity): number {
  const players = s.onlinePlayers().filter(p => !p.attrs?.afar && !onJourney(s, p));
  const idle = players.length ? Math.min(...players.map(p => ambientIdleMs(s, p, realNow))) : 0;
  // An active companion can keep the room lively without inviting repeated nudges at an idle player.
  const quietFor = listener?.player ? Math.max(idle, ambientIdleMs(s, listener, realNow)) : idle;
  return s.config.minds.ambientIdleTiers.reduce((spacing, tier) => quietFor >= tier.afterMs
    ? Math.max(spacing, tier.cooldownMs) : spacing, s.config.minds.ambientRoomCooldownMs);
}

/** Optional speech can stay quiet. Names changing does not make a repeated line new. */
export function ambientLines(s: AreaState, speakers: Entity[], options: readonly { key: string; text: string }[], realNow: number, listener?: Entity): string | undefined {
  if (listener && onJourney(s, listener)) return undefined;
  const npc = speakers[0];
  if (!npc || speakers.some(e => !e.npc?.mind)) return undefined;
  const cfg = s.config.minds;
  const roomCooldown = ambientRoomCooldown(s, realNow, listener);
  if (speakers.some(e => e.npc!.mind!.ambientAt !== undefined && realNow - e.npc!.mind!.ambientAt! < cfg.ambientCooldownMs)) return undefined;
  const recent = s.ambient.filter((x) => realNow - x.at < Math.max(cfg.ambientRepeatMs, roomCooldown));
  const last = recent[recent.length - 1];
  if (last && realNow - last.at < roomCooldown) return undefined;
  const speech = (text: string) => [...text.matchAll(/"([^"]+)"/g)].map(m => m[1]!.toLowerCase().replace(/\s+/g, " ").trim()).filter(line => line.length >= 18);
  const choices = options.filter(option => !recent.some(x => realNow - x.at < cfg.ambientRepeatMs
    && (x.key === option.key || x.text === option.text || speech(option.text).some(line => speech(x.text).includes(line)))));
  if (!choices.length) return undefined;
  const key = varyLine(s, npc, "ambient", choices.map(x => x.key));
  const line = choices.find(x => x.key === key)!;
  for (const e of speakers) { e.npc!.mind!.ambientAt = realNow; s.touch(e); }
  // At the default room cooldown, this covers the entire repeat window in a busy room.
  s.ambient = [...recent, { at: realNow, ...line }].slice(-32);
  return line.text;
}

/** Paces actions through the same room-wide memory as paired conversations. */
export function ambientAction(s: AreaState, npc: Entity, actions: readonly string[], realNow: number, other?: Entity): string | undefined {
  const render = (action: string) => `${npc.name.replace(/^./, c => c.toUpperCase())} ${personText(npc, action).replace(/\{other\}/g, other?.name ?? "someone nearby")}.`.replace(/([.!?]["”])\.$/, "$1");
  return ambientLines(s, [npc], actions.map(action => ({ key: `action:${action.toLowerCase().replace(/\s+/g, " ").trim()}`, text: render(action) })), realNow, other?.player ? other : undefined);
}

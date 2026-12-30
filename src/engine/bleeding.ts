/** Persistent wound simulation. These rates and probabilities are game balance values. */
import { knockOut } from "./combat";
import { MINUTE } from "./config";
import { changeHygiene } from "./hygiene";
import { addHp, isAwake, Out, type AreaState } from "./state";
import type { Entity } from "./types";

export function clotChance(s: AreaState, e: Entity, now: number): number {
  const c = s.config.combat;
  const health = e.stats ? Math.max(0, Math.min(1, e.stats.hp / e.stats.maxHp)) : 0;
  const fed = e.needs ? Math.max(0, 1 - e.needs.hunger / 100) : 0.5;
  const hydrated = e.needs ? Math.max(0, 1 - e.needs.thirst / 100) : 0.5;
  const wellFed = (e.statuses?.well_fed?.until ?? 0) > now;
  return Math.max(0, Math.min(1, c.clotBaseChance + health * c.clotHealthBonus + fed * c.clotFedBonus
    + hydrated * c.clotHydratedBonus + (wellFed ? c.clotWellFedBonus : 0)));
}

export function cancelCompression(s: AreaState, e: Entity, out?: Out, now = s.now): boolean {
  if (!e.conditions?.bleeding?.compression) return false;
  advanceBleeding(s, e, e.updatedAt, now, out ?? new Out());
  const wound = e.conditions?.bleeding;
  if (!wound?.compression) return false;
  delete wound.compression;
  s.touch(e);
  if (out && e.player?.online) out.to(e.id, "You release the pressure. The wound is still bleeding.");
  return true;
}

export function compressWound(s: AreaState, e: Entity, now: number): Out {
  const out = new Out();
  advanceBleeding(s, e, e.updatedAt, now, out);
  const wound = e.conditions?.bleeding;
  if (!wound || wound.until <= now) return out.to(e.id, "You aren't bleeding.");
  if (wound.compression) return out.to(e.id, "You're already holding pressure. Stay still until the bleeding stops, or use 'stop' to let go.");
  if (e.conditions?.resting === "sleep") return out.to(e.id, "Wake up before tending your wound.");
  if (e.attrs?.searching) delete e.attrs.searching;
  wound.compression = { since: now, until: now + s.config.combat.compressionMinutes * MINUTE };
  s.touch(e);
  return out.to(e.id, `You hold pressure on your wound. Keep still for ${s.config.combat.compressionMinutes} minutes; moving or fighting interrupts it.`);
}

/** Fixed game-time checks, persisted on the wound; more commands never grant more rolls. */
export function advanceBleeding(s: AreaState, e: Entity, start: number, now: number, out: Out): void {
  const wound = e.conditions?.bleeding;
  if (!wound || !e.stats) return;
  if (!isAwake(e, start) || e.conditions?.bound || e.conditions?.resting === "sleep") delete wound.compression;
  const pressure = wound.compression;
  const end = Math.min(now, wound.until, pressure?.until ?? Infinity);
  const step = Math.max(1, s.config.combat.clotCheckMinutes) * MINUTE;
  let cursor = Math.max(start, wound.since, wound.processedAt ?? wound.since);
  let check = wound.nextClotAt ?? wound.since + step;
  const lose = (until: number) => {
    const exposedUntil = Math.min(until, pressure?.since ?? Infinity);
    const minutes = Math.max(0, exposedUntil - cursor) / MINUTE;
    if (minutes) changeHygiene(s, e, 0, wound.perMinute * minutes * 8);
    const hp = e.stats!.hp + (e.stats!.hpCarry ?? 0);
    if (minutes && hp > 1) addHp(e, -Math.min(wound.perMinute * minutes, hp - 1));
    cursor = until;
  };
  const stop = (compressed: boolean) => {
    delete e.conditions!.bleeding;
    s.touch(e);
    if (e.player?.online) out.to(e.id, compressed ? "The pressure has stopped the bleeding. You can let go now." : "Your wound clots and the bleeding stops.");
  };
  // Old saves may have no check cursor. Never reroll time already simulated.
  if (check < cursor) check += Math.ceil((cursor - check) / step) * step;
  while (check <= end) {
    lose(check);
    if (s.rng.next() < clotChance(s, e, check)) { stop(false); return; }
    // Somebody with nothing left to lose goes down from it. (Players only ever get as far as nearly.)
    if (e.npc && e.stats.hp <= 1 && isAwake(e, check) && ["raider", "survivor", "trader", "guard"].includes(e.npc.role ?? "") && s.rng.next() < s.config.knockout.bleedsOut) {
      const by = Object.entries((e.attrs?.hitBy as Record<string, number> | undefined) ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0];
      delete e.conditions!.bleeding;
      out.merge(knockOut(s, e, now, s.get(by), "bleeding"));
      return;
    }
    check += step;
  }
  wound.nextClotAt = check;
  lose(end);
  wound.processedAt = Math.max(cursor, wound.processedAt ?? wound.since);
  if (now >= wound.until || (pressure && now >= pressure.until)) stop(!!pressure && pressure.until <= wound.until);
  else s.touch(e);
}

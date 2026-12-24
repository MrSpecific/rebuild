/**
 * Reputation: what people have heard about a player. Deeds are kept on the
 * player (they travel with them, like a name that goes ahead of you). An NPC
 * who has never met the player starts from what word has reached them: deeds
 * done in this place count at once, the rest of the zone hears within the
 * hour, and other zones hear about big things after half a day. Old news fades.
 * Who you hurt and who you help matters by the listener's moral code: a raider
 * doesn't think well of someone who kills raiders. How any of it comes out in words is in word.ts.
 */
import { HOUR, MINUTE } from "./config";
import { lookupArea } from "./bookmarks";
import { judgeDeed } from "./factions";
import { jot } from "./journal";
import { AreaState } from "./state";
import type { Entity, MoralCode } from "./types";

export type DeedKind = "violence" | "protection" | "kindness" | "word" | "theft";
export interface Deed {
  /** Last time it happened. */
  at: number;
  /** First time, when it was more than once: word has been going round since then. */
  first?: number;
  /** How many times, when more than one ("a few raiders"). */
  count?: number;
  /** Nobody saw who did it. People nearby may wonder; nobody knows. */
  unseen?: true;
  /** When somebody last brought it up with the player, so the next person doesn't. */
  told?: number;
  area: string;
  zone?: string;
  kind: DeedKind;
  /** Short, in the words people would use: "killed a raider at the Overpass". */
  text: string;
  delta: number;
}

export const REPUTATION = {
  maxDeeds: 24,
  /** Repeats of the same deed in the same zone within this window become one story. */
  mergeWindow: 24 * HOUR,
  maxPerDeed: 40,
  zoneDelay: 30 * MINUTE,
  zoneWeight: 0.8,
  farDelay: 12 * HOUR,
  farWeight: 0.4,
  /** Something bad happened and nobody saw who: how much suspicion falls on whoever did it, nearby only. */
  unseenWeight: 0.2,
  /** Only deeds at least this big travel beyond their zone. */
  farMin: 8,
  halfLife: 14 * 24 * HOUR,
  cap: 40,
  /** How much a stranger's opinion of you moves before it shows when you walk in. */
  noticeAt: 10,
};

const BY_CODE: Record<MoralCode, Record<DeedKind, number>> = {
  peaceful: { violence: 1.2, protection: 0.6, kindness: 1, word: 1, theft: 1 },
  honorable: { violence: 1, protection: 1, kindness: 1, word: 1.3, theft: 1.3 },
  pragmatic: { violence: 0.8, protection: 0.8, kindness: 0.8, word: 1, theft: 0.8 },
  // Raiders respect a hard reputation and resent anyone who fights their kind; a debt is a debt.
  ruthless: { violence: -0.3, protection: -1, kindness: 0.3, word: 0.8, theft: -0.2 },
  feral: { violence: 0, protection: 0, kindness: 0, word: 0, theft: 0 },
};

export function deedsOf(p: Entity): Deed[] {
  return p.player?.deeds ?? [];
}

/** Note something a player did. Repeated small deeds in one place add up into one story. `about`: the faction of whoever it was done to. */
export function recordDeed(s: AreaState, p: Entity, kind: DeedKind, text: string, delta: number, now: number, unseen = false, about?: string): Deed | undefined {
  if (!p.player || !delta) return undefined;
  if (!unseen) judgeDeed(s, p, kind, delta, now, about);
  const deeds = (p.player.deeds ??= []);
  const same = deeds.find((d) => d.kind === kind && d.text === text && !!d.unseen === unseen && now - d.at < REPUTATION.mergeWindow
    && (d.area === s.area.id || (!!d.zone && d.zone === s.area.zone)));
  const cap = (n: number) => Math.max(-REPUTATION.maxPerDeed, Math.min(REPUTATION.maxPerDeed, n));
  let deed: Deed;
  if (same) {
    same.delta = cap(same.delta + delta);
    same.count = (same.count ?? 1) + 1;
    same.first ??= same.at;
    same.at = now;
    same.area = s.area.id;
    deed = same;
  } else {
    deed = { at: now, area: s.area.id, zone: s.area.zone, kind, text, delta: cap(delta), ...(unseen ? { unseen } : {}) };
    deeds.push(deed);
  }
  // Keep the most recent; small old deeds go first.
  while (deeds.length > REPUTATION.maxDeeds) {
    let worst = 0;
    for (let i = 1; i < deeds.length; i++) if (weightOf(deeds[i]!, now) < weightOf(deeds[worst]!, now)) worst = i;
    const [old] = deeds.splice(worst, 1);
    // People stop telling it, but whoever did it doesn't forget.
    if (old && !p.player.journal?.some((n) => n.deed === old.text)) jot(p, { at: old.at, kind: "deed", text: old.text, area: old.area, count: old.count, unseen: old.unseen });
  }
  s.touch(p);
  return deed;
}

/** Take back one of a deed: a worse version of the same story has replaced it. */
export function dropDeed(p: Entity, kind: DeedKind, text: string, delta: number, since: number): void {
  const deeds = deedsOf(p);
  const d = deeds.find((x) => x.kind === kind && x.text === text && x.at >= since);
  if (!d) return;
  if ((d.count ?? 1) > 1) {
    d.count!--;
    d.delta -= delta;
  } else deeds.splice(deeds.indexOf(d), 1);
}

export const weightOf = (d: Deed, now: number) => Math.abs(d.delta) * Math.pow(0.5, Math.max(0, now - d.at) / REPUTATION.halfLife);

export function zoneOf(areaId: string | undefined): string | undefined {
  return areaId ? lookupArea(areaId)?.zone : undefined;
}

/** How far word of a deed has reached someone in `area` (0..1). */
export function reach(d: Deed, area: string | undefined, zone: string | undefined, now: number): number {
  const age = now - (d.first ?? d.at);
  if (age < 0) return 0;
  if (d.unseen) return d.area === area || (!!zone && d.zone === zone && age >= REPUTATION.zoneDelay) ? REPUTATION.unseenWeight : 0;
  if (d.area === area) return 1;
  if (zone && d.zone === zone) return age >= REPUTATION.zoneDelay ? REPUTATION.zoneWeight : 0;
  if (Math.abs(d.delta) >= REPUTATION.farMin && age >= REPUTATION.farDelay) return REPUTATION.farWeight;
  return 0;
}

/** What a deed is worth to someone with this code in `area`, by how much of it has reached them. */
export function weighs(d: Deed, area: string | undefined, zone: string | undefined, code: MoralCode, now: number): number {
  return d.delta * reach(d, area, zone, now) * BY_CODE[code][d.kind] * Math.pow(0.5, Math.max(0, now - d.at) / REPUTATION.halfLife);
}

/** What `npc` has heard of `p`: an opinion adjustment, and the deed that weighs most. */
export function heardOf(npc: Entity, p: Entity, code: MoralCode, now: number, zone?: string): { score: number; top?: Deed } {
  const deeds = deedsOf(p);
  if (!deeds.length || code === "feral") return { score: 0 };
  const area = npc.loc.area;
  const z = zone ?? zoneOf(area);
  let score = 0;
  let top: Deed | undefined;
  let topWeight = 0;
  for (const d of deeds) {
    const v = weighs(d, area, z, code, now);
    if (!v) continue;
    score += v;
    if (Math.abs(v) > topWeight) { topWeight = Math.abs(v); top = d; }
  }
  score = Math.max(-REPUTATION.cap, Math.min(REPUTATION.cap, Math.round(score)));
  return { score, top: score ? top : undefined };
}

/** How much a listener with this code cares about a kind of deed (negative: they see it the other way). */
export function deedFactor(code: MoralCode, kind: DeedKind): number {
  return BY_CODE[code][kind];
}

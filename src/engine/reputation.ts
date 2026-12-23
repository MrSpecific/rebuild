/**
 * Reputation: what people have heard about a player. Deeds are kept on the
 * player (they travel with them, like a name that goes ahead of you). An NPC
 * who has never met the player starts from what word has reached them: deeds
 * done in this place count at once, the rest of the zone hears within the
 * hour, and other zones hear about big things after half a day. Old news fades.
 * Who you hurt and who you help matters by the listener's moral code: a raider
 * doesn't think well of someone who kills raiders.
 */
import { HOUR, MINUTE } from "./config";
import { lookupArea } from "./bookmarks";
import { AreaState, capitalize } from "./state";
import type { Entity, MoralCode } from "./types";

export type DeedKind = "violence" | "protection" | "kindness" | "word" | "theft";
export interface Deed {
  at: number;
  area: string;
  zone?: string;
  kind: DeedKind;
  /** Short, in the words people would use: "killed a raider at the Overpass". */
  text: string;
  delta: number;
}

export const REPUTATION = {
  maxDeeds: 24,
  /** Repeats of the same deed in the same place within this window add up instead of stacking entries. */
  mergeWindow: 6 * HOUR,
  maxPerDeed: 40,
  zoneDelay: 30 * MINUTE,
  zoneWeight: 0.8,
  farDelay: 12 * HOUR,
  farWeight: 0.4,
  /** Only deeds at least this big travel beyond their zone. */
  farMin: 8,
  halfLife: 14 * 24 * HOUR,
  cap: 40,
  /** How much a stranger's opinion of you moves before they say what they heard. */
  mentionAt: 10,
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

/** Note something a player did. Repeated small deeds in one place add up into one story. */
export function recordDeed(s: AreaState, p: Entity, kind: DeedKind, text: string, delta: number, now: number): Deed | undefined {
  if (!p.player || !delta) return undefined;
  const deeds = (p.player.deeds ??= []);
  const same = deeds.find((d) => d.kind === kind && d.text === text && d.area === s.area.id && now - d.at < REPUTATION.mergeWindow);
  const cap = (n: number) => Math.max(-REPUTATION.maxPerDeed, Math.min(REPUTATION.maxPerDeed, n));
  let deed: Deed;
  if (same) {
    same.delta = cap(same.delta + delta);
    same.at = now;
    deed = same;
  } else {
    deed = { at: now, area: s.area.id, zone: s.area.zone, kind, text, delta: cap(delta) };
    deeds.push(deed);
  }
  // Keep the most recent; small old deeds go first.
  while (deeds.length > REPUTATION.maxDeeds) {
    let worst = 0;
    for (let i = 1; i < deeds.length; i++) if (weightOf(deeds[i]!, now) < weightOf(deeds[worst]!, now)) worst = i;
    deeds.splice(worst, 1);
  }
  s.touch(p);
  return deed;
}

const weightOf = (d: Deed, now: number) => Math.abs(d.delta) * Math.pow(0.5, Math.max(0, now - d.at) / REPUTATION.halfLife);

function zoneOf(areaId: string | undefined): string | undefined {
  return areaId ? lookupArea(areaId)?.zone : undefined;
}

/** How far word of a deed has reached someone in `area` (0..1). */
function reach(d: Deed, area: string | undefined, zone: string | undefined, now: number): number {
  const age = now - d.at;
  if (age < 0) return 0;
  if (d.area === area) return 1;
  if (zone && d.zone === zone) return age >= REPUTATION.zoneDelay ? REPUTATION.zoneWeight : 0;
  if (Math.abs(d.delta) >= REPUTATION.farMin && age >= REPUTATION.farDelay) return REPUTATION.farWeight;
  return 0;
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
    const r = reach(d, area, z, now);
    if (!r) continue;
    const v = d.delta * r * BY_CODE[code][d.kind] * Math.pow(0.5, (now - d.at) / REPUTATION.halfLife);
    score += v;
    if (Math.abs(v) > topWeight) { topWeight = Math.abs(v); top = d; }
  }
  score = Math.max(-REPUTATION.cap, Math.min(REPUTATION.cap, Math.round(score)));
  return { score, top: score ? top : undefined };
}

/** A stranger's first words when they've heard of you; undefined when they haven't (or don't care). */
export function heardLine(npc: Entity, p: Entity, code: MoralCode, now: number, zone?: string): string | undefined {
  const { score, top } = heardOf(npc, p, code, now, zone);
  if (!top || Math.abs(score) < REPUTATION.mentionAt) return undefined;
  const name = capitalize(npc.name);
  const what = top.text;
  if (score > 0) {
    return code === "ruthless"
      ? `${name} sizes you up. "You're ${p.name}. I heard you ${what}. Maybe we can do business."`
      : `${name} looks you over. "You're ${p.name}? Word is you ${what}. Welcome."`;
  }
  return code === "ruthless"
    ? `${name} spits. "${p.name}. I heard you ${what}. Watch yourself."`
    : `${name} eyes you warily. "${p.name}... I heard you ${what}."`;
}

/** How much a listener with this code cares about a kind of deed (negative: they see it the other way). */
export function deedFactor(code: MoralCode, kind: DeedKind): number {
  return BY_CODE[code][kind];
}

/** The player's own view: what people are saying about them, in this zone and beyond. */
export function reputationReport(s: AreaState, p: Entity, now: number): string {
  const deeds = deedsOf(p).filter((d) => weightOf(d, now) >= 1).sort((a, b) => b.at - a.at);
  if (!deeds.length) return "Nobody is talking about you yet. Help people, or hurt them, and word will get around.";
  const here = deeds.filter((d) => d.zone && d.zone === s.area.zone);
  const lines = ["What people say about you:"];
  for (const d of (here.length ? here : deeds).slice(0, 6)) {
    const place = lookupArea(d.area)?.name;
    lines.push(`- ${d.delta > 0 ? "+" : "-"} you ${d.text}${place && !d.text.includes(place) ? ` (${place})` : ""}`);
  }
  const elsewhere = deeds.length - (here.length || deeds.length);
  if (here.length && elsewhere > 0) lines.push(`(and ${elsewhere} more from elsewhere)`);
  return lines.join("\n");
}

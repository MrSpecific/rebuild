/** Personal relationships survive travel and storage; identities, never display names, are keys. */
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { ensureMind, feel, profileOf } from "./minds";
import { portionCount } from "./portions";
import { AreaState, Out, capitalize, isAwake } from "./state";
import { favourFromGift, onGiven, setOpinionHook } from "./deals";
import { deedFactor, heardLine, heardOf, recordDeed, type DeedKind } from "./reputation";
import type { Entity, MoralCode, Relationship, ThreatResponse } from "./types";

export const SOCIAL_RULES = { maxPeople: 32, maxMemories: 6, friendlyAt: 20, hostileAt: -25, giftInterval: 30 * MINUTE, grudgeTime: 24 * HOUR, reactionTime: 30 * MINUTE };
const clamp = (n: number) => Math.max(-100, Math.min(100, n));

export function moralsOf(npc: Entity): MoralCode {
  return npc.npc?.moralCode ?? TEMPLATES[npc.template ?? ""]?.npc?.moralCode
    ?? (["prey", "predator", "livestock"].includes(npc.npc?.role ?? "") ? "feral"
      : npc.npc?.role === "guard" ? "honorable" : npc.npc?.temper === "aggressive" ? "ruthless" : "pragmatic");
}
export function responseOf(npc: Entity): ThreatResponse {
  const specified = npc.npc?.threatResponse ?? TEMPLATES[npc.template ?? ""]?.npc?.threatResponse;
  if (specified) return specified;
  const code = moralsOf(npc), p = profileOf(npc).personality;
  if (code === "peaceful") return p.bravery < 0.4 ? "flee" : "guard";
  if (code === "honorable") return "retaliate";
  if (code === "ruthless") return "lethal";
  if (code === "feral") return npc.npc?.temper === "passive" ? "flee" : "lethal";
  return p.bravery < 0.4 ? "flee" : "retaliate";
}
export function relationship(npc: Entity, other: Entity): Relationship | undefined {
  return npc.npc?.mind?.relationships?.[other.id];
}
function baseOpinion(npc: Entity): number {
  return npc.npc?.baseOpinion ?? TEMPLATES[npc.template ?? ""]?.npc?.baseOpinion ?? 0;
}
/** Personal history first; for players, what word has reached this NPC moves it (less once they've dealt with you). */
export function opinionOf(npc: Entity, other: Entity, now?: number): number {
  const rel = relationship(npc, other);
  const own = rel?.opinion ?? baseOpinion(npc);
  if (other.kind !== "player" || !other.player?.deeds?.length) return own;
  const heard = heardOf(npc, other, moralsOf(npc), now ?? Math.max(npc.updatedAt, other.updatedAt)).score;
  const firsthand = rel?.memories.some((m) => m.kind !== "heard" && m.kind !== "conversation");
  return clamp(own + Math.round(heard * (firsthand ? 0.5 : 1)));
}
export function attitudeOf(npc: Entity, other: Entity, now?: number): "friendly" | "neutral" | "hostile" {
  if (npc.npc?.owner === other.name) return "friendly";
  if (npc.attrs?.target === other.id) return "hostile";
  const opinion = opinionOf(npc, other, now);
  if (opinion >= SOCIAL_RULES.friendlyAt) return "friendly";
  if (opinion <= SOCIAL_RULES.hostileAt || npc.npc?.temper === "aggressive") return "hostile";
  return "neutral";
}

function remember(s: AreaState, npc: Entity, other: Entity, now: number, kind: Relationship["memories"][number]["kind"], text: string, delta: number): Relationship {
  const m = ensureMind(s, npc, now);
  const people = (m.relationships ??= {});
  const entry = (people[other.id] ??= { name: other.name, kind: other.kind === "player" ? "player" : "npc", opinion: baseOpinion(npc), lastSeenAt: now, memories: [] });
  entry.name = other.name; entry.lastSeenAt = now;
  entry.opinion = clamp(entry.opinion + delta);
  entry.memories = [...entry.memories, { at: now, kind, text, delta }].slice(-SOCIAL_RULES.maxMemories);
  const oldest = Object.keys(people).filter((id) => id !== other.id && id !== npc.attrs?.target).sort((a, b) => people[a]!.lastSeenAt - people[b]!.lastSeenAt);
  while (Object.keys(people).length > SOCIAL_RULES.maxPeople && oldest.length) delete people[oldest.shift()!];
  s.touch(npc);
  return entry;
}

setOpinionHook((s, npc, p, delta, text, now) => { remember(s, npc, p, now, "deal", text, delta); });

/** An attempted blow matters even when it misses, is parried, or is blocked. */
export function onAssault(s: AreaState, npc: Entity, by: Entity, now: number): Out {
  const out = new Out();
  if (!npc.npc || s.get(npc.id) !== npc) return out;
  const kind = responseOf(npc), m = ensureMind(s, npc, now);
  const fresh = m.reaction?.target !== by.id || m.reaction.until <= now;
  // Someone who's had a hand in your pocket started it.
  const robbed = [...((npc.attrs?.tried as string[] | undefined) ?? []), ...((npc.attrs?.took as { from: string }[] | undefined) ?? []).map((x) => x.from)].includes(by.id);
  const wasHostile = attitudeOf(npc, by, now) === "hostile" || npc.attrs?.target === by.id || robbed;
  const delta = Math.min(-45, -40 - opinionOf(npc, by)); // Even a trusted friend's betrayal makes them angry.
  const entry = remember(s, npc, by, now, "attack", `${by.name} attacked me`, delta);
  if (entry.lastAttackedAt === undefined || now - entry.lastAttackedAt > SOCIAL_RULES.grudgeTime) entry.theyStarted = wasHostile;
  entry.lastAttackedAt = now;
  delete entry.truceUntil; // So much for leaving each other be.
  m.reaction = { target: by.id, kind, until: now + SOCIAL_RULES.reactionTime };
  m.goal = undefined;
  if (isAwake(npc, now)) (npc.attrs ??= {}).target = by.id;
  feel(s, npc, -12, `threatened by ${by.name}`, now);
  if (fresh && moralsOf(npc) !== "feral") {
    const reaction = { flee: "looks for a way to escape", guard: "raises a guard, refusing to strike back", retaliate: "squares up to stop the attack", lethal: "swears to kill their attacker" }[kind];
    out.to(by.id, `${capitalize(npc.name)} turns angry with you and ${reaction.replace("their attacker", "you")}.`);
    out.room(`${capitalize(npc.name)} turns angry with ${by.name} and ${reaction}.`, by.id);
  }
  if (fresh && by.kind === "player") {
    const kind = deedKindFor(npc, !!entry.theyStarted);
    if (kind === "violence") recordDeed(s, by, "violence", `attacked ${npc.name}`, -10, now);
    if (kind) witnessed(s, by, npc, kind, kind === "violence" ? -15 : 6, kind === "violence" ? `saw ${by.name} attack ${npc.name}` : `saw ${by.name} stand up to ${npc.name}`, now);
  }
  return out;
}

/** Hurting someone who meant no harm is violence; fighting off raiders and predators is protection. Hunting is neither. */
function deedKindFor(victim: Entity, wasHostile: boolean): DeedKind | undefined {
  const code = moralsOf(victim);
  if (victim.npc?.owner) return "violence";
  if (code === "feral") return victim.npc?.temper === "aggressive" ? "protection" : undefined;
  if (code === "ruthless" || victim.npc?.temper === "aggressive" || wasHostile) return "protection";
  return "violence";
}

/** Everyone awake here sees it, and judges it by their own code; the victim's friends take it personally. */
function witnessed(s: AreaState, doer: Entity, victim: Entity, kind: DeedKind, delta: number, text: string, now: number): void {
  for (const w of s.here()) {
    if (w.kind !== "npc" || !w.npc || w.id === victim.id || !isAwake(w, now) || (w.stats && w.stats.hp <= 0) || w.attrs?.target === doer.id) continue;
    const code = moralsOf(w);
    if (code === "feral") continue;
    let d = Math.round(delta * deedFactor(code, kind));
    const friend = (w.npc.mind?.relationships?.[victim.id]?.opinion ?? 0) >= SOCIAL_RULES.friendlyAt || (w.npc.role !== undefined && w.npc.role === victim.npc?.role && code === moralsOf(victim));
    if (friend) d -= 15;
    if (d) remember(s, w, doer, now, "saw", text, d);
  }
}

/** They know this player stole from them (or tried): they'll remember, and so will anyone who saw. */
export function caughtStealing(s: AreaState, npc: Entity, by: Entity, now: number, worth: number): void {
  if (!npc.npc) return;
  const owed = heldAgainst(npc, by, now) ?? 0;
  const entry = remember(s, npc, by, now, "theft", `${by.name} stole from me`, -25);
  entry.stole = { at: now, worth: Math.max(owed, worth) };
  if (moralsOf(npc) === "ruthless") return; // Nobody else minds a thief robbed.
  recordDeed(s, by, "theft", `were caught stealing from ${npc.name}`, -8, now);
  witnessed(s, by, npc, "theft", -10, `saw ${by.name} steal from ${npc.name}`, now);
}

/** What they'd want before dealing with this thief again, while they still hold it against them. */
export function heldAgainst(npc: Entity, by: Entity, now: number): number | undefined {
  const stole = relationship(npc, by)?.stole;
  return stole && now - stole.at < SOCIAL_RULES.grudgeTime ? stole.worth : undefined;
}

export function forgiveTheft(s: AreaState, npc: Entity, by: Entity, now: number): void {
  const entry = remember(s, npc, by, now, "theft", `${by.name} made good what they stole`, 15);
  delete entry.stole;
}

/** A death at a player's hands: the story goes around, and those who saw it remember. */
export function onKilled(s: AreaState, victim: Entity, by: Entity, now: number): void {
  if (by.kind !== "player" || !victim.npc) return;
  const kind = deedKindFor(victim, !!relationship(victim, by)?.theyStarted);
  if (!kind) return;
  const peaceful = moralsOf(victim) === "peaceful";
  const delta = kind === "violence" ? (peaceful ? -30 : -25) : moralsOf(victim) === "feral" ? 3 : 8;
  recordDeed(s, by, kind, `killed ${victim.name}`, delta, now);
  witnessed(s, by, victim, kind, kind === "violence" ? -25 : 8, `saw ${by.name} kill ${victim.name}`, now);
}

/** Finishing a job for someone gets around. */
export function onHelped(s: AreaState, p: Entity, what: string, now: number): void {
  recordDeed(s, p, "kindness", what, 8, now);
}

/** A stranger who has heard of the player says so, once; returns the line. */
export function noticeStranger(s: AreaState, npc: Entity, p: Entity, now: number): string | undefined {
  if (!npc.npc || p.kind !== "player" || relationship(npc, p)) return undefined;
  const line = heardLine(npc, p, moralsOf(npc), now, s.area.zone);
  if (line) remember(s, npc, p, now, "heard", `heard about ${p.name}`, 0);
  return line;
}

export function refusingGifts(npc: Entity, from: Entity, now: number): boolean {
  const last = relationship(npc, from)?.lastAttackedAt;
  return npc.attrs?.target === from.id || (last !== undefined && now - last < SOCIAL_RULES.grudgeTime);
}

/** Value, needs and personality affect gratitude; repeated tiny gifts don't reroll every tap. */
export function receiveGift(s: AreaState, npc: Entity, from: Entity, item: Entity, now: number, qty = item.item?.qty ?? 1): Out {
  const out = new Out();
  if (!npc.npc) return out;
  const previous = relationship(npc, from), before = attitudeOf(npc, from);
  const cooling = previous?.lastGiftAt !== undefined && now - previous.lastGiftAt < SOCIAL_RULES.giftInterval;
  const hungry = (npc.npc.mind?.hunger ?? npc.needs?.hunger ?? 20) >= 40;
  const useful = !!item.food && portionCount(item) > 0 || !!item.attrs?.heals || !!item.weapon || !!item.armor;
  const p = profileOf(npc).personality;
  const chance = Math.min(0.9, 0.2 + p.sociability * 0.3 + p.greed * 0.2 + (useful ? 0.15 : 0) + (hungry && item.food ? 0.15 : 0));
  const improves = !cooling && !refusingGifts(npc, from, now) && (item.item?.value ?? 0) > 0 && s.rng.next() < chance;
  const delta = improves ? Math.min(18, 6 + Math.floor((item.item?.value ?? 0) / 3) + (useful ? 4 : 0)) : 0;
  const entry = remember(s, npc, from, now, "gift", `${from.name} gave me ${item.name}`, delta);
  if (!cooling) entry.lastGiftAt = now;
  if (improves && from.kind === "player") recordDeed(s, from, "kindness", `were generous to ${npc.name}`, Math.max(1, Math.round(delta / 3)), now);
  // Count it toward anything they owe.
  const owed = onGiven(s, npc, from, item.template, Math.max(1, qty), now);
  if (owed.messages.length) out.merge(owed);
  else if (improves) {
    out.to(from.id, `${capitalize(npc.name)} appreciates the gift and warms to you.`);
    favourFromGift(s, npc, from, item, now);
  } else out.to(from.id, `${capitalize(npc.name)} accepts the gift, but their opinion of you is unchanged.`);
  if (before !== "friendly" && attitudeOf(npc, from) === "friendly") out.to(from.id, `${capitalize(npc.name)} now considers you a friend.`);
  return out;
}

export function rememberConversation(s: AreaState, npc: Entity, other: Entity, now: number): void {
  if (!npc.npc) return;
  // One conversation memory at a time, so a long chat can't crowd out a gift or an attack.
  const rel = relationship(npc, other);
  if (rel) rel.memories = rel.memories.filter((m) => m.kind !== "conversation");
  remember(s, npc, other, now, "conversation", `talked with ${other.name}`, 0);
}

/** Gentle contact is remembered separately from gifts or assaults. */
export function rememberPet(s: AreaState, npc: Entity, other: Entity, now: number, accepted: boolean): void {
  remember(s, npc, other, now, "pet", `${other.name} ${accepted ? "gently petted" : "tried to touch"} me`, accepted ? 25 : -5);
}

/** Someone saw a player do something to the place (good or bad), and thinks of them accordingly. */
export function regard(s: AreaState, npc: Entity, other: Entity, text: string, delta: number, now: number): void {
  if (npc.npc) remember(s, npc, other, now, "saw", text, delta);
}

export function relationshipLine(npc: Entity, other: Entity): string {
  const principles: Record<MoralCode, string> = {
    peaceful: "They avoid hurting others and prefer escape or guarding themselves.",
    honorable: "They believe in proportionate force and stopping a fight without killing.",
    pragmatic: "They put survival first and weigh a fight against a way out.",
    ruthless: "They are willing to kill to get their way or settle a grudge.",
    feral: "They react through hunger, fear, and territorial instinct.",
  };
  return `${principles[moralsOf(npc)]} They are ${attitudeOf(npc, other)} toward you.`;
}

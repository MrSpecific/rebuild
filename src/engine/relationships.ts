/** Personal relationships survive travel and storage; identities, never display names, are keys. */
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { ensureMind, feel, profileOf } from "./minds";
import { portionCount } from "./portions";
import { AreaState, Out, capitalize, isAwake } from "./state";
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
export function opinionOf(npc: Entity, other: Entity): number {
  return relationship(npc, other)?.opinion ?? npc.npc?.baseOpinion ?? TEMPLATES[npc.template ?? ""]?.npc?.baseOpinion ?? 0;
}
export function attitudeOf(npc: Entity, other: Entity): "friendly" | "neutral" | "hostile" {
  if (npc.npc?.owner === other.name) return "friendly";
  if (npc.attrs?.target === other.id) return "hostile";
  const opinion = opinionOf(npc, other);
  if (opinion >= SOCIAL_RULES.friendlyAt) return "friendly";
  if (opinion <= SOCIAL_RULES.hostileAt || npc.npc?.temper === "aggressive") return "hostile";
  return "neutral";
}

function remember(s: AreaState, npc: Entity, other: Entity, now: number, kind: Relationship["memories"][number]["kind"], text: string, delta: number): Relationship {
  const m = ensureMind(s, npc, now);
  const people = (m.relationships ??= {});
  const entry = (people[other.id] ??= { name: other.name, kind: other.kind === "player" ? "player" : "npc", opinion: opinionOf(npc, other), lastSeenAt: now, memories: [] });
  entry.name = other.name; entry.lastSeenAt = now;
  entry.opinion = clamp(entry.opinion + delta);
  entry.memories = [...entry.memories, { at: now, kind, text, delta }].slice(-SOCIAL_RULES.maxMemories);
  const oldest = Object.keys(people).filter((id) => id !== other.id && id !== npc.attrs?.target).sort((a, b) => people[a]!.lastSeenAt - people[b]!.lastSeenAt);
  while (Object.keys(people).length > SOCIAL_RULES.maxPeople && oldest.length) delete people[oldest.shift()!];
  s.touch(npc);
  return entry;
}

/** An attempted blow matters even when it misses, is parried, or is blocked. */
export function onAssault(s: AreaState, npc: Entity, by: Entity, now: number): Out {
  const out = new Out();
  if (!npc.npc || s.get(npc.id) !== npc) return out;
  const kind = responseOf(npc), m = ensureMind(s, npc, now);
  const fresh = m.reaction?.target !== by.id || m.reaction.until <= now;
  const delta = Math.min(-45, -40 - opinionOf(npc, by)); // Even a trusted friend's betrayal makes them angry.
  const entry = remember(s, npc, by, now, "attack", `${by.name} attacked me`, delta);
  entry.lastAttackedAt = now;
  m.reaction = { target: by.id, kind, until: now + SOCIAL_RULES.reactionTime };
  m.goal = undefined;
  if (isAwake(npc, now)) (npc.attrs ??= {}).target = by.id;
  feel(s, npc, -12, `threatened by ${by.name}`, now);
  if (fresh && moralsOf(npc) !== "feral") {
    const reaction = { flee: "looks for a way to escape", guard: "raises a guard, refusing to strike back", retaliate: "squares up to stop the attack", lethal: "swears to kill their attacker" }[kind];
    out.room(`${capitalize(npc.name)} turns angry with ${by.name} and ${reaction}.`);
  }
  return out;
}

export function refusingGifts(npc: Entity, from: Entity, now: number): boolean {
  const last = relationship(npc, from)?.lastAttackedAt;
  return npc.attrs?.target === from.id || (last !== undefined && now - last < SOCIAL_RULES.grudgeTime);
}

/** Value, needs and personality affect gratitude; repeated tiny gifts don't reroll every tap. */
export function receiveGift(s: AreaState, npc: Entity, from: Entity, item: Entity, now: number): Out {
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
  if (improves) out.to(from.id, `${capitalize(npc.name)} appreciates the gift and warms to you.`);
  else out.to(from.id, `${capitalize(npc.name)} accepts the gift, but their opinion of you is unchanged.`);
  if (before !== "friendly" && attitudeOf(npc, from) === "friendly") out.to(from.id, `${capitalize(npc.name)} now considers you a friend.`);
  return out;
}

export function rememberConversation(s: AreaState, npc: Entity, other: Entity, now: number): void {
  if (npc.npc) remember(s, npc, other, now, "conversation", `talked with ${other.name}`, 0);
}

/** Gentle contact is remembered separately from gifts or assaults. */
export function rememberPet(s: AreaState, npc: Entity, other: Entity, now: number, accepted: boolean): void {
  remember(s, npc, other, now, "pet", `${other.name} ${accepted ? "gently petted" : "tried to touch"} me`, accepted ? 25 : -5);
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

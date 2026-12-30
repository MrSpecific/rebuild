/** Personal relationships survive travel and storage; identities, never display names, are keys. */
import { inBattle } from "./battles";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { ensureMind, feel, profileOf } from "./minds";
import { portionCount } from "./portions";
import { AreaState, Out, capitalize, isAwake } from "./state";
import { favourFromGift, onGiven, setOpinionHook } from "./deals";
import { jot } from "./journal";
import { kinHears } from "./kin";
import { commonName } from "./naming";
import { varyLine } from "./narration";
import { personText } from "./pronouns";
import { factionOf, factionPull, shiftStanding, wronged } from "./factions";
import { canSee } from "./stealth";
import { observes, witnessesOf } from "./witnesses";
import { deedFactor, dropDeed, heardOf, recordDeed, type DeedKind } from "./reputation";
import type { Entity, MoralCode, Relationship, ThreatResponse } from "./types";

export const SOCIAL_RULES = { maxPeople: 32, maxMemories: 6, friendlyAt: 20, hostileAt: -25, giftInterval: 30 * MINUTE, grudgeTime: 24 * HOUR, reactionTime: 30 * MINUTE };
/** What attacking someone who meant no harm does to your name. */
const ATTACKED = -10;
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
  const own = clamp((rel?.opinion ?? baseOpinion(npc)) + factionPull(npc, other, now));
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

export function remember(s: AreaState, npc: Entity, other: Entity, now: number, kind: Relationship["memories"][number]["kind"], text: string, delta: number): Relationship {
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
  if (inBattle(npc) && inBattle(by)) { // They knew what they were there for.
    if (observes(s, npc, by, now)) { (npc.attrs ??= {}).target ??= by.id; s.touch(npc); }
    return out;
  }
  if (!observes(s, npc, by, now)) {
    if (by.player && seenBy(s, npc, by, now)) {
      const deed = deedKindFor(npc, npc.attrs?.target === by.id);
      if (deed === "violence") recordDeed(s, by, deed, `attacked ${commonName(npc)}`, ATTACKED, now, false, factionOf(npc)?.id);
      if (deed) {
        wronged(s, npc, by, "struck", now);
        witnessed(s, by, npc, deed, deed === "violence" ? -15 : 6, `saw ${by.name} attack ${commonName(npc)}`, now);
      }
    }
    return out;
  }
  const kind = responseOf(npc), m = ensureMind(s, npc, now);
  const fresh = m.reaction?.target !== by.id || m.reaction.until <= now;
  // Someone who's had a hand in your pocket started it.
  const robbed = [...((npc.attrs?.tried as string[] | undefined) ?? []), ...((npc.attrs?.took as { from: string }[] | undefined) ?? []).map((x) => x.from)].includes(by.id);
  // Someone who stepped in to stop you didn't start it, unless they'd have come for you anyway.
  const st = m.stand, steppedIn = st?.as === "join" && st.against === by.id && st.blames === by.id && npc.npc.temper !== "aggressive";
  if (st && st.as !== "join") { delete m.stand; delete npc.attrs?.cover; } // It's their fight now.
  const wasHostile = !steppedIn && (attitudeOf(npc, by, now) === "hostile" || npc.attrs?.target === by.id) || robbed;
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
    if (!canSee(s, npc, by, now)) out.room(`${capitalize(npc.name)} looks round wildly for where that came from.`);
    const reaction = { flee: "looks for a way to escape", guard: "raises a guard, refusing to strike back", retaliate: "squares up to stop the attack", lethal: "swears to kill their attacker" }[kind];
    out.to(by.id, `${capitalize(npc.name)} turns angry with you and ${reaction.replace("their attacker", "you")}.`);
    out.room(`${capitalize(npc.name)} turns angry with ${by.name} and ${reaction}.`, by.id);
  }
  if (fresh && by.kind === "player") {
    // In a battle you're taking a side, and only the sides mind.
    const taken = inBattle(npc);
    const kind = deedKindFor(npc, !!entry.theyStarted);
    // The victim remembers privately; an independent witness makes this public.
    const unseen = !seenBy(s, npc, by, now);
    if (kind === "violence" && !taken) {
      recordDeed(s, by, "violence", `attacked ${commonName(npc)}`, ATTACKED, now, unseen, factionOf(npc)?.id);
      kinHears(s, by, npc, "hurt", now);
    }
    if (kind && !unseen) wronged(s, npc, by, "struck", now, !!entry.theyStarted);
    if (kind && !taken) witnessed(s, by, npc, kind, kind === "violence" ? -15 : 6, kind === "violence" ? `saw ${by.name} attack ${commonName(npc)}` : `saw ${by.name} stand up to ${commonName(npc)}`, now);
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
export function witnessed(s: AreaState, doer: Entity, victim: Entity, kind: DeedKind, delta: number, text: string, now: number): void {
  for (const w of witnessesOf(s, doer, now, victim)) {
    if (w.kind !== "npc" || !w.npc) continue;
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
  recordDeed(s, by, "theft", `were caught stealing from ${commonName(npc)}`, -8, now, false, factionOf(npc)?.id);
  kinHears(s, by, npc, "robbed", now);
  wronged(s, npc, by, "robbed", now);
  witnessed(s, by, npc, "theft", -10, `saw ${by.name} steal from ${commonName(npc)}`, now);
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
  // Dead at the first blow: were they coming for you?
  const theyStarted = relationship(victim, by)?.theyStarted ?? victim.attrs?.target === by.id;
  const kind = deedKindFor(victim, theyStarted);
  if (!kind) return;
  const peaceful = moralsOf(victim) === "peaceful";
  const delta = kind === "violence" ? (peaceful ? -30 : -25) : moralsOf(victim) === "feral" ? 3 : 8;
  const who = commonName(victim);
  const seen = seenBy(s, victim, by, now);
  // A witnessed killing replaces the assault. A secret killing cannot erase a public assault.
  if (kind === "violence") dropDeed(by, kind, `attacked ${who}`, ATTACKED, now - SOCIAL_RULES.reactionTime, !seen);
  // Killed on their feet in the middle of a battle: their own side will hold it against you, and nobody else.
  if (inBattle(victim) && !victim.conditions?.unconsciousUntil) {
    wronged(s, victim, by, seen ? "killed" : "killedUnseen", now, theyStarted);
    return;
  }
  recordDeed(s, by, kind, `killed ${who}`, delta, now, !seen, factionOf(victim)?.id);
  kinHears(s, by, victim, "killed", now, { started: theyStarted, unseen: !seen });
  wronged(s, victim, by, seen ? "killed" : "killedUnseen", now, theyStarted);
  witnessed(s, by, victim, kind, kind === "violence" ? -25 : 8, `saw ${by.name} kill ${who}`, now);
}

/** Is anyone else here who'd tell? */
function seenBy(s: AreaState, victim: Entity, by: Entity, now: number): boolean {
  return witnessesOf(s, by, now, victim).length > 0;
}

/** Finishing a job for someone gets around. */
export function onHelped(s: AreaState, p: Entity, what: string, now: number): void {
  recordDeed(s, p, "kindness", what, 8, now);
}

export function refusingGifts(npc: Entity, from: Entity, now: number): boolean {
  const last = relationship(npc, from)?.lastAttackedAt;
  return npc.attrs?.target === from.id || (last !== undefined && now - last < SOCIAL_RULES.grudgeTime);
}

/** Value, needs and personality affect gratitude; repeated tiny gifts don't reroll every tap. */
export function receiveGift(s: AreaState, npc: Entity, from: Entity, item: Entity, now: number, qty = item.item?.qty ?? 1): Out {
  const out = new Out();
  if (!npc.npc) return out;
  const feral = moralsOf(npc) === "feral";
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
  if (improves && from.kind === "player") recordDeed(s, from, "kindness", `were generous to ${commonName(npc)}`, Math.max(1, Math.round(delta / 3)), now);
  const side = improves && from.kind === "player" ? factionOf(npc) : undefined;
  if (side) shiftStanding(s, from, side.id, Math.max(1, Math.round(delta / 6)), now);
  // Count it toward anything they owe.
  const owed = onGiven(s, npc, from, item, Math.max(1, qty), now);
  if (owed.messages.length) out.merge(owed);
  else if (improves) {
    out.to(from.id, `${capitalize(npc.name)} ${varyLine(s, from, "gift:liked", feral ? ["takes it, and stays closer than before.", "eats out of your hand, more or less."] : ["looks at it, then at you, and smiles.", "wasn't expecting that. \"Thank you. Really.\"", "turns it over twice and tucks it somewhere safe. \"That's kind of you.\""])}`);
    favourFromGift(s, npc, from, item, now);
  } else out.to(from.id, `${capitalize(npc.name)} ${varyLine(s, from, "gift:taken", feral ? ["takes it and backs off again."] : ["takes it with a nod.", "takes it. \"All right.\"", "puts it away without much comment."])}`);
  if (before !== "friendly" && attitudeOf(npc, from) === "friendly") out.to(from.id, feral ? `${capitalize(npc.name)} settles down beside you.` : `Something in how ${npc.name} looks at you has changed. You've made a friend.`);
  return out;
}

export function rememberConversation(s: AreaState, npc: Entity, other: Entity, now: number): void {
  if (!npc.npc) return;
  // One conversation memory at a time, so a long chat can't crowd out a gift or an attack.
  const rel = relationship(npc, other);
  if (rel) rel.memories = rel.memories.filter((m) => m.kind !== "conversation");
  remember(s, npc, other, now, "conversation", `talked with ${other.name}`, 0);
  // Worth writing down if they have a name, or a trade, rather than being one more scavenger.
  const name = commonName(npc);
  if (other.player && npc.loc.area === s.area.id && !/^an? /i.test(name)
    && jot(other, { at: now, kind: "person", text: name, more: npc.desc, area: s.area.id, ref: npc.template && !npc.attrs?.title ? npc.template : npc.id })) s.touch(other);
}

/** Gentle contact is remembered separately from gifts or assaults. */
export function rememberPet(s: AreaState, npc: Entity, other: Entity, now: number, accepted: boolean): void {
  remember(s, npc, other, now, "pet", `${other.name} ${accepted ? "gently petted" : "tried to touch"} me`, accepted ? 25 : -5);
}

/** Someone saw a player do something to the place (good or bad), and thinks of them accordingly. */
export function regard(s: AreaState, npc: Entity, other: Entity, text: string, delta: number, now: number): void {
  if (npc.npc) remember(s, npc, other, now, "saw", text, delta);
}

/** What you can tell by looking: what sort they are, and how they are with you. */
export function relationshipLine(npc: Entity, other: Entity): string {
  const attitude = attitudeOf(npc, other), rel = relationship(npc, other), code = moralsOf(npc);
  if (code === "feral") {
    return { friendly: "It's easy around you.", neutral: "It's keeping an eye on you.", hostile: "It doesn't want you any closer." }[attitude];
  }
  const sort: Record<Exclude<MoralCode, "feral">, string> = {
    peaceful: "Not the fighting kind, by the look of {object}.",
    honorable: "{Subject} {verb:looks|look} ready to finish a fight, but not start one.",
    pragmatic: "{Subject} {verb:checks|check} the way out every so often, out of habit.",
    ruthless: "{Subject} {verb:looks|look} like {subject} {have} hurt people and slept fine after.",
  };
  const manner = npc.attrs?.target === other.id ? "Right now all of {their} attention is on you."
    : heldAgainst(npc, other, npc.updatedAt) !== undefined ? "{Subject} {be} keeping {their} things well away from you."
    : attitude === "friendly" ? "{Their} shoulders come down when {subject} {verb:sees|see} it's you."
    : attitude === "hostile" ? "{Subject} {verb:wants|want} you gone, and {verb:doesn't|don't} mind you knowing it."
    : rel && rel.opinion <= -10 ? "{Subject} {be} civil with you, and no more than that."
    : rel?.memories.some((m) => m.kind !== "heard") ? "{Subject} {verb:knows|know} your face." : "";
  return personText(npc, [sort[code], manner].filter(Boolean).join(" "));
}

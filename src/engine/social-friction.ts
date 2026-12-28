import { MINUTE } from "./config";
import { ensureMind } from "./minds";
import { opinionOf, relationship, remember, responseOf, SOCIAL_RULES } from "./relationships";
import { Out, capitalize, isAlive, isAwake, type AreaState } from "./state";
import type { Entity } from "./types";

export function tensionWith(npc: Entity, p: Entity, now: number): number {
  const f = relationship(npc, p)?.friction;
  return f ? Math.max(0, f.score - Math.max(0, now - f.at) / (10 * MINUTE)) : 0;
}

/** Call only for a validated choice. Ordinary disagreement has severity zero, and never rolls. */
export function socialFriction(s: AreaState, p: Entity, npc: Entity, now: number,
  choice: { key: string; text: string; severity: number; delta?: number; threat?: boolean }): { out: Out; ended: boolean } {
  const out = new Out();
  if (!npc.npc || s.get(npc.id) !== npc || [p, npc].some(e => e.loc.area !== s.area.id || !isAlive(e) || !isAwake(e, now) || e.conditions?.bound)) return { out, ended: false };
  const previous = relationship(npc, p)?.friction;
  const recent = (previous?.recent ?? []).filter(x => now - x.at < SOCIAL_RULES.reactionTime);
  if (recent.some(x => x.key === choice.key)) return { out, ended: false };
  const before = opinionOf(npc, p, now);
  const rel = remember(s, npc, p, now, choice.threat ? "threat" : "conversation", `${p.name}: "${choice.text}"`, choice.delta ?? 0);
  const score = Math.min(10, Math.max(0, tensionWith(npc, p, now) + choice.severity));
  rel.friction = { score, at: now, recent: [...recent, { key: choice.key, at: now }].slice(-12) };
  s.touch(npc);
  if (choice.severity <= 0 || npc.attrs?.target) return { out, ended: false };
  const contact = npc.npc.storyContact;
  const revenge = contact?.intent === "revenge" && contact.player === p.id;
  const wary = before <= -10;
  // A single awkward remark does not turn a stranger into a killer. Existing distrust matters.
  const eligible = revenge || wary || score >= 4 || choice.severity >= 3;
  const chance = Math.min(0.9, Math.max(0, choice.severity * 0.1 + score * 0.035 + (wary ? 0.2 : 0) + (revenge ? 0.3 : 0) - (before >= 20 ? 0.3 : 0)));
  const name = capitalize(npc.name);
  if (!eligible || s.area.safe || s.rng.next() >= chance) {
    out.to(p.id, `${name}: "${revenge && choice.key.startsWith("revenge:") ? "Don't talk about them like that. I'm trying to hear you out." : score >= 4 ? "Enough. You're pushing your luck with me." : "Don't push it. We can talk without that."}"`);
    return { out, ended: false };
  }
  const kind = responseOf(npc), mind = ensureMind(s, npc, now);
  delete rel.truceUntil;
  mind.reaction = { target: p.id, kind, until: now + SOCIAL_RULES.reactionTime, fromTalk: true };
  delete mind.goal;
  (npc.attrs ??= {}).target = p.id;
  // The existing combat/flight loop handles the response and its normal attack cooldown.
  delete p.attrs?.dialog;
  delete p.attrs?.menu;
  s.touch(p); s.touch(npc);
  const act = { flee: "backs away, looking for a way out", guard: "raises a guard and refuses to come closer", retaliate: "squares up, ready to strike", lethal: "advances, ready to kill" }[kind];
  out.to(p.id, `${name} ${act}. The conversation is over.`);
  out.room(`${name} breaks off the conversation with ${p.name} and ${act}.`, p.id);
  return { out, ended: true };
}

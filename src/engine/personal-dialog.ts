import { logTalk, optionLine, type DialogState } from "./dialog";
import { t as mk } from "./markup";
import { ensurePersona, personaTopics, PERSONAL_VOICES } from "./npc-personalities";
import { attitudeOf, opinionOf, relationship, remember } from "./relationships";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { noteAsked } from "./talk";
import type { Entity, PersonalThread } from "./types";
import { voiceId } from "./voices";

function prepare(s: AreaState, npc: Entity) {
  const before = npc.npc?.persona;
  const profile = ensurePersona(npc);
  if (profile && !profile.speech) {
    const voice = voiceId(npc);
    profile.speech = ["gruff", "dry", "practical", "restless"].includes(voice) ? "terse"
      : ["chatty", "kind", "hopeful"].includes(voice) ? "conversational" : "measured";
    s.touch(npc);
  }
  if (profile && !before) s.touch(npc);
  return profile;
}

export function personalHistoryOpen(npc: Entity, p: Entity, now: number): boolean {
  return (relationship(npc, p)?.personalTalk?.earned ?? 0) >= 6 || opinionOf(npc, p, now) >= 20;
}

export function personalOptions(s: AreaState, p: Entity, npc: Entity, now: number) {
  if (!prepare(s, npc) || attitudeOf(npc, p, now) === "hostile") return [];
  const threads = relationship(npc, p)?.personalTalk?.threads ?? {};
  return personaTopics(npc).filter(t => t.kind !== "history" || personalHistoryOpen(npc, p, now)).map(t => {
    const thread = threads[t.id];
    const finished = thread && ["shared", "repaired", "done"].includes(thread.node);
    return { text: thread ? `About ${t.subject}...` : t.question, intent: `personal:${t.id}`, weight: finished ? 25 : thread ? 88 : 70, asked: !!thread };
  });
}

/** Each edge can be taken once. A saved node, not a client-supplied choice, decides the effect. */
export function personalConversation(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): Out {
  const out = new Out();
  if (!isAlive(p) || !isAwake(p, now) || !isAlive(npc) || !isAwake(npc, now)
    || p.loc.area !== s.area.id || npc.loc.area !== s.area.id || s.get(npc.id) !== npc) return out.to(p.id, "The conversation is over.");
  const profile = prepare(s, npc);
  if (!profile || attitudeOf(npc, p, now) === "hostile") return out.to(p.id, `${capitalize(npc.name)} doesn't want to talk about that.`);
  const [, id, expected, action] = intent.split(":");
  const available = personaTopics(npc).filter(t => t.kind !== "history" || personalHistoryOpen(npc, p, now));
  const topic = available.find(t => t.id === id) ?? (!expected ? available.find(t => t.kind === id) : undefined);
  if (!topic) return out.to(p.id, `${capitalize(npc.name)}: "I'd rather leave that for another time."`);
  const rel = relationship(npc, p) ?? remember(s, npc, p, now, "conversation", "Started getting to know each other.", 0);
  const personal = rel.personalTalk ??= { earned: 0, threads: {} };
  const thread = personal.threads[topic.id] ??= { node: "start" };
  const style = profile.speech ?? "measured";
  const variant = PERSONAL_VOICES[topic.id];
  const say = (terse: string, conversational: string, measured: string) => style === "terse" ? terse : style === "conversational" ? conversational : measured;
  const opening = style === "measured" ? topic.opening : variant?.[style] ?? topic.opening;
  let line = thread.node === "shared" && !expected ? opening : thread.lastReply ?? opening;
  type Edge = { text: string; action: string; to: PersonalThread["node"]; delta: number; reply: string };
  const edges = (node: PersonalThread["node"]): Edge[] => {
    switch (node) {
      case "start": return [
        { text: topic.support, action: "listen", to: "detail", delta: 2, reply: style === "terse" ? variant?.briefDetail ?? topic.detail : topic.detail },
        { text: topic.challenge, action: "differ", to: "difference", delta: 0, reply: topic.challenged },
        { text: "You're making too much of it.", action: "dismiss", to: "closed", delta: -4, reply: say("Then leave it.", "Well, you asked. We can talk about something else.", "I'd rather change the subject, then.") },
      ];
      case "detail": return [
        { text: "I'm glad you told me.", action: "thanks", to: "shared", delta: 2, reply: say("Yeah. Me too.", "Me too, actually. I don't often get asked about things like that.", "It's been nice talking about it.") },
        { text: topic.challenge, action: "differ", to: "difference", delta: 0, reply: topic.challenged },
      ];
      case "difference": return [
        { text: "Fair enough. We don't have to agree.", action: "accept", to: "shared", delta: 1, reply: say("No. We don't.", "Good. I'd hate to have to win an argument just to have a conversation.", "I'm happy to leave it there.") },
        { text: "No, you're wrong about this.", action: "press", to: "closed", delta: -2, reply: say("Enough.", "I heard you the first time. Can we leave it now?", "I don't want to argue about it.") },
      ];
      case "closed": return [
        { text: "That came out badly. I'm sorry.", action: "apologize", to: "repaired", delta: 1, reply: say("All right. Leave it there.", "All right. Thanks for saying so. Let's find something else to talk about.", "Thank you. I'd still rather leave it for now.") },
        { text: "All right, I'll leave it alone.", action: "leave", to: "done", delta: 0, reply: say("Good.", "Thanks. Anyway, what else is on your mind?", "All right.") },
      ];
      default: return [];
    }
  };
  if (expected) {
    const edge = expected === thread.node ? edges(thread.node).find(e => e.action === action) : undefined;
    if (edge) {
      const delta = edge.delta > 0 ? Math.min(edge.delta, Math.max(0, 12 - personal.earned)) : edge.delta;
      personal.earned += Math.max(0, delta);
      thread.node = edge.to;
      thread.lastChoice = edge.text;
      thread.lastReply = line = edge.reply;
      remember(s, npc, p, now, "conversation", `${p.name}, about ${topic.subject}: "${edge.text}"`, delta);
    }
  }
  noteAsked(s, npc, p, `personal:${topic.id}`, now);
  s.touch(npc);
  const choices = edges(thread.node).map(e => ({ text: e.text, intent: `personal:${topic.id}:${thread.node}:${e.action}` }));
  if (!choices.length && personalHistoryOpen(npc, p, now)) {
    const memory = available.find(t => t.kind === "history" && !personal.threads[t.id]);
    if (memory) choices.push({ text: memory.question, intent: `personal:${memory.id}` });
  }
  choices.push({ text: "Let's talk about something else.", intent: `cmd:talk #${npc.id}` });
  const before = p.attrs?.dialog as DialogState | undefined;
  (p.attrs ??= {}).dialog = { char: "", node: "", with: npc.id, area: s.area.id, at: now, since: before?.with === npc.id ? before.since : now,
    log: before?.with === npc.id ? before.log : undefined, choices } satisfies DialogState;
  logTalk(p, `${npc.name}: "${line}"`);
  s.touch(p);
  return out.to(p.id, `${mk("friendly", capitalize(npc.name))}: "${line}"\n${choices.map((c, i) => `  ${optionLine(i + 1, c.text)}`).join("\n")}\n  ${mk("opt", "0) Goodbye.")}`);
}

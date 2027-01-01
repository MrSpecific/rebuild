import { socialFriction } from "./social-friction";
import { logTalk, optionLine, responseCue, type DialogState } from "./dialog";
import { t as mk } from "./markup";
import type { Tone } from "./tones";
import { AUTHORED_PERSONAL_TOPICS, ensurePersona, personaTopics, personalOpening, personalTopicOpen, PERSONAL_VOICES, type PersonalTopic } from "./npc-personalities";
import { PERSONAL_FOLLOWUPS } from "./personal-followups";
import { attitudeOf, opinionOf, relationship, remember } from "./relationships";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { fresh, hash, noteAsked, unheard } from "./talk";
import type { Entity, PersonalThread } from "./types";
import { voiceId } from "./voices";
import { lookupArea } from "./bookmarks";
import { learnPlaces, placeAt } from "./hearsay";
import { SPECIALIST_PERSONAL_TOPICS } from "./specialist-conversations";
import { hasServiceWork } from "./npc-services";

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

const followupsFor = (topic: PersonalTopic) => topic.followups ?? PERSONAL_FOLLOWUPS[topic.id] ?? [];
const remainingFollowups = (topic: PersonalTopic, thread: PersonalThread) => followupsFor(topic).filter(path => !thread.explored?.includes(path.id));

export function personalOptions(s: AreaState, p: Entity, npc: Entity, now: number) {
  const profile = prepare(s, npc);
  if (!profile || attitudeOf(npc, p, now) === "hostile") return [];
  const rel = relationship(npc, p), threads = rel?.personalTalk?.threads ?? {};
  const authored = [...AUTHORED_PERSONAL_TOPICS[npc.template ?? ""] ?? [], ...SPECIALIST_PERSONAL_TOPICS[npc.template ?? ""] ?? []];
  const open = personaTopics(npc, p).filter(t => (!t.place || lookupArea(t.place)) && personalTopicOpen(t, threads) && (t.kind !== "history" || personalHistoryOpen(npc, p, now)));
  // Their own story in the order it was written. What anyone might say comes up in no particular order, or everybody would start with coffee.
  const own = open.filter(t => authored.includes(t)), small = open.filter(t => !authored.includes(t)).sort((a, b) => hash(`${npc.id}:first:${a.id}`) - hash(`${npc.id}:first:${b.id}`));
  return [...own, ...small].flatMap(t => {
    const thread = threads[t.id];
    const pending = t.practical && thread?.outcome && !thread.outcome.acknowledged;
    const finished = thread && (["repaired", "done"].includes(thread.node) || thread.node === "shared" && !remainingFollowups(t, thread).length && !pending);
    if (finished) return [];
    const voice = PERSONAL_VOICES[t.id];
    const openings = [personalOpening(t, threads), voice?.terse, voice?.conversational].filter((line): line is string => !!line);
    const newToPlayer = unheard(p, openings).length === openings.length;
    const receipt = t.practical && rel?.services?.[t.practical.service];
    const completed = pending && thread?.node === "shared" && (thread.outcome?.done || receipt && receipt.count > thread.outcome!.baseline);
    // Completed work is a new thing to discuss, even when its original topic was already asked.
    const weight = completed ? 125 : thread ? 88 : !newToPlayer ? 35 : authored.includes(t) ? 82 : 70;
    return [{ text: thread ? `About ${t.subject}...` : t.question, intent: `personal:${t.id}`, weight, asked: !!thread && !completed }];
  });
}

/** What they say to being thanked for telling you something. */
/** What you say when they've finished. Any of THANKED has to make sense after any of these. */
const THANKS = ["Thanks for telling me.", "Thank you. I'm glad I asked.", "Thanks. I hadn't thought about it like that.", "That's good to know. Thank you."];
const THANKED = {
  terse: ["Sure.", "Any time.", "It's nothing.", "That's all right."],
  conversational: ["Thanks for listening. I don't get to talk about that much.", "Oh, you'll be sorry you asked. I can go on.", "No, thank you. Most people have wandered off by now.", "I haven't thought about that in a while. It was nice to."],
  measured: ["You're welcome.", "Not at all. It was good to be asked.", "Thank you for asking.", "I don't mind telling it."],
};

/** Each edge can be taken once. A saved node, not a client-supplied choice, decides the effect. */
export function personalConversation(s: AreaState, p: Entity, npc: Entity, intent: string, now: number): Out {
  const out = new Out();
  if (!isAlive(p) || !isAwake(p, now) || !isAlive(npc) || !isAwake(npc, now)
    || p.loc.area !== s.area.id || npc.loc.area !== s.area.id || s.get(npc.id) !== npc) return out.to(p.id, "The conversation is over.");
  const profile = prepare(s, npc);
  if (!profile || attitudeOf(npc, p, now) === "hostile") return out.to(p.id, `${capitalize(npc.name)} doesn't want to talk about that.`);
  const [, id, expected, action] = intent.split(":");
  const threads = relationship(npc, p)?.personalTalk?.threads ?? {};
  const available = personaTopics(npc, p).filter(t => (!t.place || lookupArea(t.place)) && personalTopicOpen(t, threads) && (t.kind !== "history" || personalHistoryOpen(npc, p, now)));
  const topic = available.find(t => t.id === id) ?? (!expected ? available.find(t => id === "retreat" ? !!t.place : t.kind === id) : undefined);
  if (!topic) return out.to(p.id, `${capitalize(npc.name)}: "I'd rather leave that for another time."`);
  const rel = relationship(npc, p) ?? remember(s, npc, p, now, "conversation", "Started getting to know each other.", 0);
  const personal = rel.personalTalk ??= { earned: 0, threads: {} };
  const thread = personal.threads[topic.id] ??= { node: "start" };
  const practical = topic.practical;
  const receipt = practical && rel.services?.[practical.service];
  if (thread.outcome && !thread.outcome.done && receipt && receipt.count > thread.outcome.baseline) {
    thread.outcome.done = { item: receipt.item, at: receipt.at };
  }
  const style = profile.speech ?? "measured";
  const variant = PERSONAL_VOICES[topic.id];
  const say = (terse: string, conversational: string, measured: string) => style === "terse" ? terse : style === "conversational" ? conversational : measured;
  const opening = topic.continues || style === "measured" ? personalOpening(topic, personal.threads) : variant?.[style] ?? topic.opening;
  const recall = Object.entries(thread.responses ?? {}).reverse().map(([pathId, responseId]) =>
    followupsFor(topic).find(path => path.id === pathId)?.responses.find((response, i) => (response.id ?? String(i)) === responseId)?.recall?.[style]
  ).find(Boolean);
  let line = thread.lastReply ?? opening;
  if (!expected && thread.node === "shared") {
    const more = remainingFollowups(topic, thread).length > 0;
    const bridge = more || thread.outcome && !thread.outcome.acknowledged
      ? recall ?? topic.resume ?? topic.voice?.more : topic.voice?.done;
    line = bridge ?? fresh(s, p, npc, more
      ? style === "terse" ? ["What else did you want to know?", "Go on. What were you wondering?"]
        : style === "conversational" ? ["Was there something else you wanted to ask about it?", "Sure, we can talk about that a bit more. What were you wondering?"]
        : ["What else would you like to know?", "Was there another part you wanted to ask about?"]
      : ["I think that's all I have to say about it for now.", "Nothing more comes to mind just now."]);
  }
  else if (!expected && ["done", "repaired"].includes(thread.node)) line = topic.voice?.done ?? fresh(s, p, npc, ["I'd rather leave that where we left it.", "Let's leave that subject alone for now."]);
  const one = (lines: readonly string[]) => lines[hash(`${npc.id}:${topic.id}`) % lines.length]!;
  type Edge = { text: string; action: string; to: PersonalThread["node"]; delta: number; reply: string; explore?: string; response?: { path: string; id: string } };
  const followups = (): Edge[] => remainingFollowups(topic, thread).map(path => ({
    text: path.ask, action: `explore_${path.id}`, to: `more_${path.id}`, delta: 0, reply: path.reply[style], explore: path.id,
  }));
  const edges = (node: PersonalThread["node"]): Edge[] => {
    switch (node) {
      case "start": return [
        { text: topic.support, action: "listen", to: "detail", delta: 2, reply: style === "terse" ? variant?.briefDetail ?? topic.detail : topic.detail },
        { text: topic.challenge, action: "differ", to: "difference", delta: 0, reply: topic.challenged },
        { text: "I don't see why that matters.", action: "dismiss", to: "closed", delta: -4, reply: topic.voice?.dismiss ?? say("Then leave it.", "Well, you asked. We can talk about something else.", "I'd rather change the subject, then.") },
      ];
      case "detail": return [
        { text: topic.acknowledge ? "Thanks for telling me." : one(THANKS), action: "thanks", to: "shared", delta: 2, reply: topic.acknowledge ?? one(THANKED[style]) },
        { text: topic.challenge, action: "differ", to: "difference", delta: 0, reply: topic.challenged },
        ...followups(),
      ];
      case "difference": return [
        { text: "Fair enough. We don't have to agree.", action: "accept", to: "shared", delta: 1, reply: topic.voice?.accept ?? say("No. We don't.", "That's fine by me. We can leave it there.", "Fair enough.") },
        { text: "I still think you're wrong.", action: "press", to: "closed", delta: -2, reply: topic.voice?.press ?? say("Enough.", "I heard you the first time. Can we leave it now?", "I don't want to argue about it.") },
      ];
      case "closed": return [
        { text: "That came out badly. I'm sorry.", action: "apologize", to: "repaired", delta: 1, reply: topic.voice?.apologize ?? say("All right. Leave it there.", "Thanks for saying that. I'd rather talk about something else now.", "Thank you. I'd still rather leave it for now.") },
        { text: "All right, I'll leave it alone.", action: "leave", to: "done", delta: 0, reply: topic.voice?.leave ?? say("Good.", "Thanks. Anyway, what else is on your mind?", "All right.") },
      ];
      case "shared": return [
        ...(thread.outcome?.done && !thread.outcome.acknowledged ? [{ text: "Thanks. That helped.", action: "acknowledge_work", to: "shared" as const, delta: 0,
          reply: practical?.after ?? say("Good. Glad it helped.", "I'm glad we could get that sorted out.", "You're welcome. I'm glad it was useful.") }] : []),
        ...followups(),
      ];
      default: {
        const path = followupsFor(topic).find(path => node === `more_${path.id}` || node === `more_${path.id}_detail`);
        if (!path) return [];
        if (node === `more_${path.id}`) return [
          { text: path.next.ask, action: "follow", to: `more_${path.id}_detail`, delta: 1, reply: path.next.reply[style] },
          { text: "That's all I wanted to ask about that.", action: "leave", to: "shared", delta: 0, reply: topic.voice?.more ?? say("All right.", "Sure. What else did you want to ask?", "Of course.") },
        ];
        return path.responses.map((response, i) => ({ text: response.text, action: `respond_${response.id ?? i}`, to: "shared", delta: response.delta, reply: response.reply[style],
          response: { path: path.id, id: response.id ?? String(i) } }));
      }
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
      if (edge.explore) thread.explored = [...new Set([...(thread.explored ?? []), edge.explore])];
      if (edge.response) (thread.responses ??= {})[edge.response.path] = edge.response.id;
      if (practical && edge.response?.path === practical.path && edge.response.id === practical.response && !thread.outcome) {
        thread.outcome = { baseline: rel.services?.[practical.service]?.count ?? 0 };
      }
      if (action === "acknowledge_work" && thread.outcome?.done) thread.outcome.acknowledged = true;
      if (delta < 0 || ["apologize", "accept"].includes(action ?? "")) {
        const reaction = socialFriction(s, p, npc, now, { key: `personal:${topic.id}:${expected}:${action}`, text: edge.text,
          severity: delta < 0 ? Math.min(3, Math.ceil(-delta / 2)) : -2, delta });
        if (reaction.ended) return out.to(p.id, `${capitalize(npc.name)}: "${line}"`).merge(reaction.out);
        out.merge(reaction.out);
      } else remember(s, npc, p, now, "conversation", `${p.name}, about ${topic.subject}: "${edge.text}"`, delta);
    }
  }
  if (practical && thread.node === "shared" && thread.outcome?.done && !thread.outcome.acknowledged) {
    line = practical.callback.replaceAll("{item}", thread.outcome.done.item);
  }
  noteAsked(s, npc, p, `personal:${topic.id}`, now);
  s.touch(npc);
  const replies = edges(thread.node);
  const cue = responseCue(replies.length);
  // Asking more is only asking. Plain thanks are only manners.
  const toneFor = (e: Edge): Tone | undefined => e.delta < 0 ? "harsh" : e.delta > 0 && !["thanks", "follow"].includes(e.action) && !e.text.endsWith("?") ? "kind" : undefined;
  const choices: { text: string; intent: string; tone?: Tone }[] = replies.map(e => {
    const tone = toneFor(e);
    return { text: e.text, intent: `personal:${topic.id}:${thread.node}:${e.action}`, ...(tone ? { tone } : {}) };
  });
  if (practical && thread.node === "shared" && thread.outcome && !thread.outcome.done && hasServiceWork(s, p, npc, practical.service, now)) {
    choices.push({ text: practical.offer, intent: `cmd:service ${practical.service} at #${npc.id}` });
  }
  if (!replies.length) {
    const continuation = personaTopics(npc, p).find(t => t.continues?.topic === topic.id && !personal.threads[t.id]
      && personalTopicOpen(t, personal.threads) && (t.kind !== "history" || personalHistoryOpen(npc, p, now)));
    // This reply may have earned the rapport that opens a memory for the first time.
    const memory = personalHistoryOpen(npc, p, now) ? personaTopics(npc, p).find(t => t.kind === "history" && !personal.threads[t.id]
      && personalTopicOpen(t, personal.threads)) : undefined;
    const next = continuation ?? memory;
    if (next) choices.push({ text: next.question, intent: `personal:${next.id}` });
  }
  if (topic.place && !["closed", "done", "repaired"].includes(thread.node)) {
    choices.push({ text: `Show me the way to ${lookupArea(topic.place)!.name}.`, intent: `cmd:route ${lookupArea(topic.place)!.name}` });
  }
  choices.push({ text: "Let's talk about something else.", intent: `cmd:talk #${npc.id}` });
  const before = p.attrs?.dialog as DialogState | undefined;
  (p.attrs ??= {}).dialog = { char: "", node: "", with: npc.id, area: s.area.id, at: now, since: before?.with === npc.id ? before.since : now,
    log: before?.with === npc.id ? before.log : undefined, choices } satisfies DialogState;
  logTalk(p, `${npc.name}: "${line}"`);
  fresh(s, p, npc, [line]);
  s.touch(p);
  out.to(p.id, `${mk("friendly", capitalize(npc.name))}: "${line}"\n${cue ? `${cue}\n` : ""}${choices.map((c, i) => `  ${optionLine(i + 1, c.text, false, c.tone)}`).join("\n")}\n  ${mk("opt", "0) Goodbye.")}`);
  const place = topic.place && placeAt(topic.place);
  if (place) out.merge(learnPlaces(s, p, [place], npc.name));
  return out;
}

import type { PersonalTopic } from "../../engine/npc-personalities";

/** Authored lines already carry their speaker's voice, regardless of the saved speech preset. */
const spoken = (line: string) => ({ terse: line, measured: line, conversational: line });
interface Followup {
  id: string; ask: string; reply: string;
  next: [question: string, answer: string];
  /** Give responses stable IDs when another story will recall the choice. */
  responses: [statement: string, answer: string, goodwill: number, id?: string, recall?: string][];
}
export type PersonalStory = Pick<PersonalTopic, "id" | "kind" | "subject" | "question" | "opening" | "continues" | "place" | "voice" | "practical"> & {
  listen: [question: string, answer: string];
  differ: [statement: string, answer: string];
  thanks: string;
  resume?: string;
  follow: Followup | Followup[];
};

export function personalStory(s: PersonalStory): PersonalTopic {
  const followups = Array.isArray(s.follow) ? s.follow : [s.follow];
  return {
    id: s.id, kind: s.kind, subject: s.subject, question: s.question, opening: s.opening,
    support: s.listen[0], detail: s.listen[1], supported: s.thanks, acknowledge: s.thanks,
    ...(s.resume ? { resume: s.resume } : {}),
    challenge: s.differ[0], challenged: s.differ[1], ...(s.continues ? { continues: s.continues } : {}),
    ...(s.place ? { place: s.place } : {}),
    ...(s.voice ? { voice: s.voice } : {}), ...(s.practical ? { practical: s.practical } : {}),
    followups: followups.map(f => ({ id: f.id, ask: f.ask, reply: spoken(f.reply),
      next: { ask: f.next[0], reply: spoken(f.next[1]) },
      responses: f.responses.map(([text, reply, delta, id, recall]) => ({ ...(id ? { id } : {}), text, reply: spoken(reply), delta,
        ...(recall ? { recall: spoken(recall) } : {}) })),
    })),
  };
}

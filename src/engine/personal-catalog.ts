import { AUTHORED_PERSONAL_TOPICS, PERSONAL_TOPICS, type PersonalTopic } from "./npc-personalities";
import { PERSONAL_FOLLOWUPS } from "./personal-followups";
import { SPECIALIST_PERSONAL_TOPICS } from "./specialist-conversations";

/** Validate saved intent IDs and cross-story references before content reaches a world. */
export function validatePersonalTopics(catalog = { ...AUTHORED_PERSONAL_TOPICS, ...SPECIALIST_PERSONAL_TOPICS }, templates?: readonly string[], areas?: readonly string[]): string[] {
  const issues: string[] = [], ids = new Set<string>();
  const validId = /^[a-z][a-z0-9_]*$/;
  const paths = (t: PersonalTopic) => t.followups ?? PERSONAL_FOLLOWUPS[t.id] ?? [];
  for (const [owner, topics] of [["shared", PERSONAL_TOPICS] as const, ...Object.entries(catalog)]) {
    if (owner !== "shared" && templates && !templates.includes(owner)) issues.push(`${owner}: unknown NPC template`);
    const byId = new Map(topics.map(t => [t.id, t]));
    for (const t of topics) {
      const where = `${owner}/${t.id}`;
      if (!validId.test(t.id) || ["likes", "dislikes", "values", "history"].includes(t.id)) issues.push(`${where}: invalid topic ID`);
      if (ids.has(t.id)) issues.push(`${where}: duplicate topic ID`);
      ids.add(t.id);
      if (t.place && areas && !areas.includes(t.place)) issues.push(`${where}: unknown destination ${t.place}`);
      for (const [field, value] of Object.entries({ subject: t.subject, question: t.question, opening: t.opening, detail: t.detail,
        support: t.support, supported: t.supported, challenge: t.challenge, challenged: t.challenged })) {
        if (!value.trim()) issues.push(`${where}: empty ${field}`);
      }
      const pathIds = new Set<string>();
      for (const path of paths(t)) {
        const at = `${where}/${path.id}`;
        if (!validId.test(path.id) || path.id.endsWith("_detail")) issues.push(`${at}: invalid path ID`);
        if (pathIds.has(path.id)) issues.push(`${at}: duplicate path ID`);
        pathIds.add(path.id);
        if (!path.ask.trim() || !path.next.ask.trim()) issues.push(`${at}: empty follow-up question`);
        if (path.responses.length < 2) issues.push(`${at}: needs at least two responses`);
        const responses = new Set<string>();
        for (const [i, r] of path.responses.entries()) {
          const id = r.id ?? String(i);
          if (r.id !== undefined && !validId.test(r.id)) issues.push(`${at}: invalid response ID ${id}`);
          if (responses.has(id)) issues.push(`${at}: duplicate response ID ${id}`);
          responses.add(id);
          if (!r.text.trim()) issues.push(`${at}: empty response text`);
          if (!Number.isInteger(r.delta) || r.delta < -4 || r.delta > 2) issues.push(`${at}: invalid goodwill ${r.delta}`);
        }
        for (const reply of [path.reply, path.next.reply, ...path.responses.map(r => r.reply)]) {
          for (const style of ["terse", "measured", "conversational"] as const) {
            if (!reply[style]?.trim()) issues.push(`${at}: missing ${style} reply`);
          }
        }
      }
      if (t.voice) for (const [key, line] of Object.entries(t.voice)) {
        if (!line.trim()) issues.push(`${where}: empty connective voice ${key}`);
      }
      const practical = t.practical;
      if (practical) {
        const path = paths(t).find(p => p.id === practical.path);
        if (!path?.responses.some(r => r.id === practical.response)) issues.push(`${where}: missing practical response ${practical.path}/${practical.response}`);
        if (!["repair", "reinforce", "cook", "treat", "recharge"].includes(practical.service)) issues.push(`${where}: unknown practical service`);
        if (!practical.offer.trim() || !practical.callback.trim()) issues.push(`${where}: empty practical outcome text`);
        if (!practical.callback.includes("{item}")) issues.push(`${where}: practical callback needs the actual item`);
      }
      const c = t.continues;
      if (!c) continue;
      const source = byId.get(c.topic), path = source && paths(source).find(p => p.id === c.path);
      if (!path) { issues.push(`${where}: missing continuation source ${c.topic}/${c.path} on this NPC`); continue; }
      if (source!.kind === "history" && t.kind !== "history") issues.push(`${where}: a private history continuation must remain private`);
      const answers = new Set(path.responses.map(r => r.id));
      if (answers.has(undefined)) issues.push(`${where}: continuation source needs stable response IDs`);
      for (const id of answers) if (id !== undefined && !c.openings[id]?.trim()) issues.push(`${where}: missing callback for ${id}`);
      for (const [id, line] of Object.entries(c.openings)) {
        if (!answers.has(id)) issues.push(`${where}: unknown callback response ${id}`);
        if (!line.trim()) issues.push(`${where}: empty callback for ${id}`);
      }
    }
    const visited = new Set<string>(), visiting = new Set<string>();
    const visit = (id: string) => {
      if (visiting.has(id)) { issues.push(`${owner}/${id}: continuation cycle`); return; }
      if (visited.has(id)) return;
      visiting.add(id);
      const source = byId.get(id)?.continues?.topic;
      if (source && byId.has(source)) visit(source);
      visiting.delete(id); visited.add(id);
    };
    for (const t of topics) visit(t.id);
  }
  return issues;
}

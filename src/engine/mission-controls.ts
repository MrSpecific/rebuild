/** Personal journal controls. Abandoning never pays rewards or removes purchased belongings. */
import { jobsView } from "./journal-view";
import { jot } from "./journal";
import { showMenu } from "./menus";
import { setGoal } from "./minds";
import { questLog } from "./quests";
import { AreaState, Out } from "./state";
import type { Entity } from "./types";

export function missionControl(s: AreaState, p: Entity, verb: string, args: string, now: number): Out {
  const out = new Out();
  const confirm = /\s+confirm$/i.test(args);
  const query = args.replace(/\s+confirm$/i, "").replace(/^(?:on\s+|(?:mission|quest)\s+)/i, "").trim().toLowerCase();
  const jobs = jobsView(s, p, now).jobs.filter(j => verb !== "abandon" || !!j.abandon);
  const exact = jobs.find(j => j.id.toLowerCase() === query || j.title.toLowerCase() === query);
  const matches = exact ? [exact] : query ? jobs.filter(j => j.title.toLowerCase().includes(query)) : jobs;
  if (!query || matches.length !== 1) return out.to(p.id, matches.length ? showMenu(p, {
    title: `${verb === "abandon" ? "Abandon" : verb === "unfocus" ? "Unstar" : "Focus on"} which mission?`,
    options: matches.map(j => ({ label: j.title, cmd: `${verb} ${j.id}` })),
  }) : "No matching active mission. Use 'quests' to see your jobs.");
  const job = matches[0]!;
  const focused = (p.attrs?.focusedJobs as string[] | undefined) ?? [];
  if (verb !== "abandon") {
    (p.attrs ??= {}).focusedJobs = verb === "unfocus" ? focused.filter(id => id !== job.id) : [...new Set([...focused, job.id])];
    s.touch(p);
    return out.to(p.id, verb === "unfocus" ? `Unstarred: ${job.title}.` : `Focused: ${job.title}. Starred missions appear first in your journal.`);
  }
  const def = s.quests[job.id]!, prog = questLog(p)[job.id]!;
  if (!confirm) return out.to(p.id, showMenu(p, {
    title: `Abandon ${job.title}? This closes your attempt without rewards. You keep your belongings${def.trade ? ", including the goods you bought; there is no refund" : ""}. Party members keep their own missions.`,
    options: [{ label: "Abandon mission", cmd: `abandon ${job.id} confirm` }, { label: "Keep mission", cmd: "quests" }],
  }));
  Object.assign(prog, { done: true, failed: true, abandoned: true, doneAt: now });
  delete prog.due;
  p.attrs!.focusedJobs = focused.filter(id => id !== job.id);
  if (p.attrs?.offered === job.id) delete p.attrs.offered;
  // An escort follows another party member still doing the job, or stops following this player.
  for (const npc of s.here()) {
    const escort = npc.attrs?.escort as { quest: string; by: string } | undefined;
    if (escort?.quest !== job.id || escort.by !== p.id) continue;
    const mate = s.groupmatesHere(p).find(m => { const q = questLog(m)[job.id]; return q && !q.done; });
    if (mate) { escort.by = mate.id; setGoal(s, npc, "follow", now, { target: mate.id, hours: 24 * 365, by: "player" }); }
    else { delete npc.attrs!.escort; if (npc.npc?.mind?.goal?.target === p.id) delete npc.npc.mind.goal; }
    s.touch(npc);
  }
  jot(p, { at: now, kind: "job", text: def.title, more: "Abandoned. Kept my belongings; no reward or refund.", area: s.area.id });
  s.touch(p);
  return out.to(p.id, `Abandoned: ${def.title}. Your belongings stay with you.`);
}

/** Reproducible, offline conversation transcripts for prose and transition review. */
import { HOUR, withConfig } from "../src/engine/config";
import { handle, initArea, login, newPlayer } from "../src/engine/engine";
import { TALK_RULES } from "../src/engine/conversation";
import { dealsWith } from "../src/engine/deals";
import type { DialogState } from "../src/engine/dialog";
import { plain } from "../src/engine/markup";
import { remember } from "../src/engine/relationships";
import { mulberry32 } from "../src/engine/rng";
import { AreaState } from "../src/engine/state";
import { ownPoints } from "../src/engine/talk";
import "../src/world/world";

const NOW = 400 * 24 * HOUR + 12 * HOUR;
for (const [label, template, opinion] of [
  ["Friendly courier", "st_messenger", 30],
  ["Wary mapper", "st_mapper", -15],
  ["Hostile scavenger", "st_rag_picker", -35],
  ["Mara", "mara", 30],
] as const) {
  const s = new AreaState({ id: "test", name: "Quiet yard", desc: "An open yard.", region: "test", outdoor: true, tags: ["lit"], exits: [] }, withConfig({ minds: { enabled: false } }), mulberry32(42));
  initArea(s, NOW);
  const p = newPlayer(s, "Ash", NOW); login(s, p.id, NOW);
  const npc = s.spawn(template, { area: s.area.id }, NOW, { id: `conversation-review-${template}` });
  const rel = remember(s, npc, p, NOW, "conversation", "met", 0); rel.opinion = opinion;
  npc.npc!.mind!.home = s.area.id;
  npc.npc!.mind!.hunger = 0;
  // Familiarity needn't mean friendship: the mapper has met Ash several times.
  if (opinion === -15) rel.talk = { times: 3, last: NOW, told: [] };
  const run = (line: string, now = NOW) => {
    const out = handle(s, p.id, line, { now, realNow: now });
    console.log(`\n> ${line.replace(`#${npc.id}`, npc.name)}\n${out.messages.filter(m => m.to !== "room" && m.to.includes(p.id)).map(m => plain(m.text)).join("\n")}`);
    if (out.host.some(h => h.type === "gm")) throw new Error(`Unexpected GM fallback: ${line}`);
  };
  const pick = (prefix: string) => {
    const choices = (p.attrs?.dialog as DialogState | undefined)?.choices ?? [];
    const index = choices.findIndex(c => c.intent.startsWith(prefix));
    if (index < 0) throw new Error(`Missing reply: ${prefix}`);
    run(String(index + 1));
  };
  console.log(`\n## ${label}`);
  run(`talk #${npc.id}`);
  run("Where are you from?");
  run("What happened to your family?");
  run("What do you do for a living?");
  if (template !== "mara") {
    run("What did you do before?");
    run("What happened to you?");
    const point = ownPoints(npc, p).find(q => q.intent.startsWith("pt:memory:"));
    if (point && opinion > -25) {
      run(point.text);
      if (opinion > 0) {
        pick("recollect:help:");
        pick("bring:");
        const deal = dealsWith(npc, p)[0]!;
        const item = s.give(p, deal.template!, NOW);
        run(`give #${item.id} to #${npc.id}`);
        s.add(JSON.parse(JSON.stringify(npc)));
      } else pick("recollect:dismiss:");
    }
  }
  if (!npc.attrs?.target) {
    run("bye");
    run(`talk #${npc.id}`, NOW + TALK_RULES.freshAfter);
  }
}

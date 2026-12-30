// Character and dialogue authoring tool.
//
//   npm run dialog -- list              every character, with node counts
//   npm run dialog -- show <id>         backstory, voice and the dialogue tree as an outline
//   npm run dialog -- check             validate all characters (also runs in tests)
//   npm run dialog -- coverage [zone]   authored personal threads and gaps by world zone
//   npm run dialog -- play <id>         talk to them in the terminal (conditions are shown, not enforced)
//   npm run dialog -- new <id> [name]   print a skeleton to paste into src/engine/characters.ts
import "../src/engine/commands"; // First: see scripts/playtest.ts.
import { createInterface } from "node:readline/promises";
import { CHARACTERS } from "../src/engine/characters";
import { TEMPLATES } from "../src/engine/content";
import { AUTHORED_PERSONAL_TOPICS } from "../src/engine/npc-personalities";
import { validatePersonalTopics } from "../src/engine/personal-catalog";
import { validateCharacters, type CharacterDef, type Condition, type DialogEffect } from "../src/engine/dialog";
import { QUESTS } from "../src/engine/quests";
import { allAreas } from "../src/world/world";

const [cmd, id, ...rest] = process.argv.slice(2);
const sceneryKeys = allAreas().flatMap((a) => (a.scenery ?? []).map((x) => x.keywords[0]!));

const cond = (c?: Condition) => (c ? ` [if ${Object.entries(c).map(([k, v]) => `${k}=${v}`).join(", ")}]` : "");
const effects = (d?: DialogEffect[]) => (d?.length ? ` {${d.map((x) => Object.entries(x).map(([k, v]) => `${k}:${v}`).join(" ")).join("; ")}}` : "");

function get(cid: string | undefined): CharacterDef {
  const c = cid ? CHARACTERS[cid] : undefined;
  if (!c) {
    console.error(`No character "${cid}". Try: ${Object.keys(CHARACTERS).join(", ")}`);
    process.exit(1);
  }
  return c;
}

function show(c: CharacterDef): void {
  const b = c.backstory;
  console.log(`${c.name} (${c.id}) — ${c.appliesTo.templates ? `NPC ${c.appliesTo.templates.join(", ")}` : `scenery "${c.appliesTo.scenery}"`}`);
  console.log(`  ${b.summary}\n  voice: ${c.voice}`);
  for (const p of b.past) console.log(`  past:  ${p}`);
  for (const w of b.wants) console.log(`  wants: ${w}`);
  for (const f of b.fears) console.log(`  fears: ${f}`);
  (b.secrets ?? []).forEach((s, i) => console.log(`  secret ${i} (trust ${s.trust}): ${s.text}`));
  console.log("\nDialogue:");
  const seen = new Set<string>();
  const walk = (nid: string, depth: number) => {
    const n = c.nodes[nid];
    const pad = "  ".repeat(depth);
    if (!n) return console.log(`${pad}!! missing node ${nid}`);
    if (seen.has(nid)) return console.log(`${pad}→ (back to ${nid})`);
    seen.add(nid);
    console.log(`${pad}[${nid}] ${n.says[0]}${n.says.length > 1 ? ` (+${n.says.length - 1} variants)` : ""}${n.moods ? ` (+${n.moods.length} mood variants)` : ""}`);
    for (const o of n.options) {
      console.log(`${pad}  - "${o.text}"${cond(o.when)}${effects(o.do)}${o.to ? "" : " (ends)"}`);
      if (o.to) walk(o.to, depth + 2);
    }
  };
  walk(c.start, 1);
  for (const template of c.appliesTo.templates ?? []) for (const topic of AUTHORED_PERSONAL_TOPICS[template] ?? []) {
    console.log(`\n  [personal:${topic.id}] ${topic.question}${topic.kind === "history" ? " [private: rapport required]" : ""}`);
    console.log(`    ${topic.opening}`);
    if (topic.continues) {
      console.log(`    Requires a completed reply to ${topic.continues.topic}/${topic.continues.path}:`);
      for (const [answer, line] of Object.entries(topic.continues.openings)) console.log(`      ${answer}: ${line}`);
    }
    console.log(`    - ${topic.support}\n      ${topic.detail}\n    - ${topic.challenge}\n      ${topic.challenged}`);
    for (const path of topic.followups ?? []) {
      console.log(`    [${path.id}] ${path.ask}\n      ${path.reply.measured}\n      - ${path.next.ask}\n        ${path.next.reply.measured}`);
      for (const [i, r] of path.responses.entries()) console.log(`        [${r.id ?? i}] ${r.text}\n          ${r.reply.measured}`);
    }
  }
}

/** Includes all placed authored characters, not just people using the Soul authoring helper. */
function coverage(zone?: string): void {
  const zones = new Map<string, Map<string, CharacterDef>>();
  for (const area of allAreas()) {
    const key = area.zone ?? area.region;
    if (zone && key !== zone) continue;
    const residents = zones.get(key) ?? new Map<string, CharacterDef>();
    for (const c of Object.values(CHARACTERS)) {
      if (area.spawns?.some(s => c.appliesTo.templates?.includes(s.template))
        || c.appliesTo.scenery && area.scenery?.some(s => s.keywords.includes(c.appliesTo.scenery!))) residents.set(c.id, c);
    }
    if (residents.size) zones.set(key, residents);
  }
  console.log("Authored personal threads only; 'missing' characters still have their regular dialogue.\n");
  for (const [key, residents] of [...zones].sort(([a], [b]) => a.localeCompare(b))) {
    const topics = (c: CharacterDef) => (c.appliesTo.templates ?? []).flatMap(t => AUTHORED_PERSONAL_TOPICS[t] ?? []);
    const covered = [...residents.values()].filter(c => topics(c).length);
    const count = covered.reduce((n, c) => n + topics(c).length, 0);
    console.log(`${key}: ${covered.length}/${residents.size} characters, ${count} personal threads`);
    for (const c of residents.values()) console.log(`  ${topics(c).length ? `${topics(c).length} threads` : "missing  "}  ${c.id} — ${c.name}`);
  }
  if (!zones.size) { console.error(`No placed characters found${zone ? ` in zone ${zone}` : ""}.`); process.exitCode = 1; }
}

async function play(c: CharacterDef): Promise<void> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let nid: string | undefined = c.start;
  while (nid) {
    const n: CharacterDef["nodes"][string] | undefined = c.nodes[nid];
    if (!n) break;
    console.log(`\n${c.name}: ${n.says[Math.floor(Math.random() * n.says.length)]}`);
    n.options.forEach((o, i) => console.log(`  ${i + 1}) ${o.text}${cond(o.when)}${effects(o.do)}`));
    console.log("  0) Goodbye.");
    const pick = Number(await rl.question("> "));
    if (!pick) break;
    nid = n.options[pick - 1]?.to ?? (n.options[pick - 1] ? undefined : nid);
  }
  rl.close();
}

switch (cmd) {
  case "list":
    for (const c of Object.values(CHARACTERS)) console.log(`${c.id.padEnd(12)} ${String(Object.keys(c.nodes).length).padStart(3)} nodes  ${c.backstory.summary}`);
    break;
  case "show":
    show(get(id));
    break;
  case "coverage":
    coverage(id);
    break;
  case "play":
    await play(get(id));
    break;
  case "new": {
    const name = rest.join(" ") || id || "someone";
    console.log(`  ${id}: {
    id: "${id}",
    name: "${name}",
    appliesTo: { templates: ["${id}"] }, // or { scenery: "<first scenery keyword>" }
    voice: "How they talk: pace, words, attitude.",
    backstory: {
      summary: "Who they are now, in a sentence.",
      past: ["Something that happened to them."],
      wants: ["What they want."],
      fears: ["What they fear."],
      secrets: [{ text: "\\"Something they only tell friends.\\"", trust: 3 }],
    },
    start: "hello",
    nodes: {
      hello: {
        says: ["\\"Greeting.\\"", "\\"Another greeting.\\""],
        options: [
          { text: "Tell me about yourself.", to: "about", do: [{ trust: 1 }] },
        ],
      },
      about: {
        says: ["\\"A line about their past.\\""],
        options: [{ text: "Thanks.", to: "hello" }],
      },
    },
  },`);
    break;
  }
  case "check":
  default: {
    const issues = [...validateCharacters(CHARACTERS, QUESTS, sceneryKeys), ...validatePersonalTopics(AUTHORED_PERSONAL_TOPICS, Object.keys(TEMPLATES), allAreas().map(a => a.id))];
    if (issues.length) {
      for (const i of issues) console.log(`- ${i}`);
      process.exit(1);
    }
    console.log(`${Object.keys(CHARACTERS).length} characters and ${Object.values(AUTHORED_PERSONAL_TOPICS).reduce((n, topics) => n + topics.length, 0)} authored personal threads OK.`);
  }
}

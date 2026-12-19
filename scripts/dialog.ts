// Character and dialogue authoring tool.
//
//   npm run dialog -- list              every character, with node counts
//   npm run dialog -- show <id>         backstory, voice and the dialogue tree as an outline
//   npm run dialog -- check             validate all characters (also runs in tests)
//   npm run dialog -- play <id>         talk to them in the terminal (conditions are shown, not enforced)
//   npm run dialog -- new <id> [name]   print a skeleton to paste into src/engine/characters.ts
import { createInterface } from "node:readline/promises";
import { CHARACTERS } from "../src/engine/characters";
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
    const issues = validateCharacters(CHARACTERS, QUESTS, sceneryKeys);
    if (issues.length) {
      for (const i of issues) console.log(`- ${i}`);
      process.exit(1);
    }
    console.log(`${Object.keys(CHARACTERS).length} characters OK.`);
  }
}

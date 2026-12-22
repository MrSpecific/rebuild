/**
 * Writing in the world: notes on paper, graffiti on walls, carvings in wood, signs on posts.
 *
 * - A note is an item (paper + something to write with) you can drop, give or leave for someone.
 * - Graffiti (paint, a marker, charcoal) and carvings (a blade) stay in the area for everyone:
 *   a few per area, graffiti fading after a while, carvings for good.
 * - A sign (a plank + something to write with, or a blade) is a fixed item with your words on it.
 *
 * Text is cleaned (no markup, no control characters) and capped in length. Authors can scrub
 * their own graffiti; anyone with paint can paint over graffiti; admins can '@erase' anything.
 */
import { HOUR } from "./config";
import { can } from "./capabilities";
import { needText, toolsFor, wear } from "./interact";
import { t } from "./markup";
import { AreaState, Out } from "./state";
import type { Entity } from "./types";

export interface Writing {
  id: number;
  kind: "graffiti" | "carving";
  text: string;
  by: string;
  /** What it's on ("the north wall", "a pillar"), as the writer said. */
  on: string;
  /** Real ms. */
  at: number;
  /** What it was written with ("spray paint", "charcoal", "a knife"). */
  with: string;
}

const DAY = 24 * HOUR;

/** Strip markup and control characters, squash spaces, cap the length. */
export function cleanText(raw: string, max: number): string {
  return raw
    .replace(/[⟦⟧\u0000-\u001f\u007f]/g, "")
    .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

/** Drop faded graffiti. Returns true if anything faded. */
export function fadeWritings(s: AreaState, now: number): boolean {
  const days = s.config.writing.graffitiDays;
  if (!days) return false;
  const before = s.writings.length;
  s.writings = s.writings.filter((w) => w.kind !== "graffiti" || now - w.at < days * DAY);
  return s.writings.length !== before;
}

/** One line for the room description, if anything is written here. */
export function writingNote(s: AreaState): string | undefined {
  const ws = s.writings;
  if (!ws.length) return undefined;
  const last = ws[ws.length - 1]!;
  const g = ws.filter((w) => w.kind === "graffiti").length;
  const c = ws.length - g;
  const what = [g ? `${g === 1 ? "some graffiti" : `${g} bits of graffiti`}` : "", c ? `${c === 1 ? "a carving" : `${c} carvings`}` : ""].filter(Boolean).join(" and ");
  return `Someone has left ${what} here. The newest, on ${last.on}: "${last.text}"`;
}

export function readWritings(s: AreaState): string {
  if (!s.writings.length) return "Nobody has written anything here.";
  return [t("head", "Written here"), ...s.writings.map((w, i) =>
    `  ${i + 1}) ${w.kind === "carving" ? "Carved into" : "On"} ${w.on}, in ${w.with}: "${w.text}"  ${t("note", `(${w.by})`)}`)].join("\n");
}

/** Things you can write on anywhere, without them being scenery. */
const SURFACES = /^(?:wall|walls|door|doors|floor|ground|road|street|pavement|sidewalk|post|pole|pillar|column|tree|trunk|fence|car|truck|van|bus|window|shutter|shutters|bench|table|desk|counter|rock|stone|boulder|concrete|brick|bricks|board|boards|plank|sign|billboard|tank|container|crate|barrel|ceiling|beam|rail|railing|stairs|steps)$/i;

/** "HELLO on the wall" → {text, on}. "on" only when it names a surface or something here. */
function split(s: AreaState, args: string): { text: string; on?: string } {
  const front = /^(?:on|onto|into|in)\s+(.+?)\s*:\s*(.+)$/i.exec(args); // "on the wall: HELLO"
  if (front) return { on: front[1], text: front[2]! };
  const m = /^(.+?)\s+(?:on|onto|into|across|in)\s+((?:the|a|an|that|this|some)\s+)?([a-z][a-z' -]{1,30})$/i.exec(args);
  if (!m) return { text: args };
  const thing = m[3]!.trim();
  const last = thing.split(/\s+/).pop()!;
  const here = (s.area.scenery ?? []).some((sc) => sc.keywords.some((k) => k === last.toLowerCase())) || !!s.find(thing, s.here().filter((e) => e.kind === "item"));
  if (!SURFACES.test(last) && !here) return { text: args };
  return { text: m[1]!, on: `${(m[2] ?? "the ").toLowerCase()}${thing}`.trim() };
}

const NOTE_WORDS = /^(?:a\s+)?(?:note|letter|message)\s*(?::|saying|that says)?\s*/i;

/** 'write <text>' on paper (a note), or 'write <text> on <thing>' (graffiti). */
export function writeCmd(s: AreaState, me: Entity, args: string, now: number, realNow: number, verb: string): Out {
  const out = new Out();
  const max = s.config.writing.maxLength;
  const a = args.trim();
  if (!a) return out.to(me.id, `Write what? 'write <message>' for a note (needs paper), or 'write <message> on <wall>' for graffiti. Up to ${max} characters.`);
  const { text: raw, on } = split(s, a);
  const tagging = !!on || ["graffiti", "spray", "paint", "tag", "scrawl", "daub"].includes(verb);
  if (tagging) return graffiti(s, me, raw, on ?? "a wall", realNow);
  const text = cleanText(raw.replace(NOTE_WORDS, ""), max);
  if (!text) return out.to(me.id, "Write what?");
  const pen = toolsFor(s, me, "write")[0];
  if (!pen) return out.to(me.id, needText(s, me, "write", "write a note"));
  if (!s.consume(me.id, "paper", 1)) return out.to(me.id, `You need some paper to write a note on. (Or write on something here: 'write ${text.slice(0, 20)} on wall'.)`);
  const note = s.spawn("note", { in: me.id }, now);
  (note.attrs ??= {}).text = text;
  note.attrs.by = me.name;
  note.desc = `A note in ${me.name}'s hand: "${text}"`;
  s.touch(note);
  wear(s, me, pen, out);
  return out.to(me.id, `You write a note: "${text}".`).room(`${me.name} scribbles a note.`, me.id);
}

function graffiti(s: AreaState, me: Entity, raw: string, on: string, realNow: number): Out {
  const out = new Out();
  const text = cleanText(raw, s.config.writing.maxLength);
  if (!text) return out.to(me.id, "Write what?");
  const pen = toolsFor(s, me, "write")[0];
  if (!pen) return out.to(me.id, needText(s, me, "write", "write on things"));
  const where = cleanText(on, 40) || "a wall";
  const how = pen.template === "spray_paint" ? "spray paint" : pen.template === "charcoal" ? "charcoal" : pen.template === "marker" ? "marker" : pen.name.replace(/^(a|an|the) /, "");
  add(s, { kind: "graffiti", text, by: me.name, on: where, at: realNow, with: how });
  wear(s, me, pen, out);
  const inked = ["spray_paint", "charcoal", "marker"].includes(pen.template ?? "") || !can(pen, "blade");
  return out.to(me.id, inked ? `You write on ${where} in ${how}: "${text}"` : `You scratch into ${where} with your ${how}: "${text}"`).room(`${me.name} writes something on ${where}.`, me.id);
}

/** 'carve <text> into <thing>' (with a blade). */
export function carveText(s: AreaState, me: Entity, args: string, realNow: number): Out {
  const out = new Out();
  const { text: raw, on } = split(s, args.trim());
  const text = cleanText(raw, Math.min(80, s.config.writing.maxLength));
  if (!text) return out.to(me.id, "Carve what? 'carve <words> into <thing>'.");
  const blade = toolsFor(s, me, "blade")[0];
  if (!blade) return out.to(me.id, needText(s, me, "blade", "carve"));
  const where = cleanText(on ?? "a post", 40);
  add(s, { kind: "carving", text, by: me.name, on: where, at: realNow, with: blade.name.replace(/^(a|an|the) /, "") });
  wear(s, me, blade, out);
  return out.to(me.id, `You carve "${text}" into ${where}. It'll be there a long time.`).room(`${me.name} carves something into ${where}.`, me.id);
}

function add(s: AreaState, w: Omit<Writing, "id">): void {
  const id = Math.max(0, ...s.writings.map((x) => x.id)) + 1;
  s.writings.push({ id, ...w });
  const cap = s.config.writing.perArea;
  while (s.writings.length > cap) {
    // Paint over the oldest graffiti first; carvings only go if there's nothing else.
    const i = s.writings.findIndex((x) => x.kind === "graffiti");
    s.writings.splice(i >= 0 ? i : 0, 1);
  }
}

/** 'scrub <n>' (your own graffiti, or anyone's if you have paint to cover it). */
export function scrubCmd(s: AreaState, me: Entity, args: string): Out {
  const out = new Out();
  if (!s.writings.length) return out.to(me.id, "There's nothing written here.");
  const n = Number(args.trim().replace(/^#/, ""));
  const w = Number.isInteger(n) && n > 0 ? s.writings[n - 1] : undefined;
  if (!w) return out.to(me.id, `Scrub which? ${readWritings(s)}\n'scrub <number>'.`);
  if (w.kind === "carving") return out.to(me.id, "It's carved in. It isn't coming off.");
  const paint = toolsFor(s, me, "write").find((x) => x.template === "spray_paint");
  if (w.by !== me.name && !paint) return out.to(me.id, `That's ${w.by}'s. You'd need spray paint to cover it.`);
  s.writings.splice(s.writings.indexOf(w), 1);
  if (w.by !== me.name && paint) wear(s, me, paint, out);
  return out.to(me.id, w.by === me.name ? `You scrub out "${w.text}".` : `You paint over "${w.text}".`).room(`${me.name} ${w.by === me.name ? "scrubs" : "paints over"} some writing on ${w.on}.`, me.id);
}

/** '@erase <n|all>' for admins. */
export function eraseWritings(s: AreaState, which: string): string {
  if (!s.writings.length) return "Nothing written here.";
  if (which === "all") {
    const n = s.writings.length;
    s.writings = [];
    return `Erased ${n} writing(s) here.`;
  }
  const n = Number(which);
  const w = s.writings[n - 1];
  if (!w) return `No writing #${which} here. ${readWritings(s)}`;
  s.writings.splice(n - 1, 1);
  return `Erased #${n} by ${w.by}: "${w.text}"`;
}

/** 'make sign <text>' / 'put up a sign <text>': a plank and something to write (or carve) with. */
export function signCmd(s: AreaState, me: Entity, args: string, now: number): Out {
  const out = new Out();
  const text = cleanText(args.replace(/^(?:a\s+)?sign\s*(?:saying|that says|:)?\s*/i, ""), Math.min(120, s.config.writing.maxLength));
  if (!text) return out.to(me.id, "What should the sign say? 'make sign <words>'.");
  const tool = toolsFor(s, me, "write")[0] ?? toolsFor(s, me, "blade")[0];
  if (!tool) return out.to(me.id, needText(s, me, "write", "letter a sign"));
  if (!s.consume(me.id, "plank", 1)) return out.to(me.id, "You need a plank to make a sign from. (Searching scrap or wood might turn one up.)");
  const sign = s.spawn("sign", { area: s.area.id }, now);
  (sign.attrs ??= {}).text = text;
  sign.attrs.by = me.name;
  sign.desc = `A plank on a post, lettered by ${me.name}: "${text}"`;
  s.touch(sign);
  wear(s, me, tool, out);
  return out.to(me.id, `You letter a plank and prop it up where people will see: "${text}".`).room(`${me.name} puts up a sign: "${text}"`, me.id);
}

/** The owner (or an admin, via @erase) takes a sign down. */
export function takeDownSign(s: AreaState, me: Entity): Out {
  const out = new Out();
  const signs = s.here().filter((e) => e.template === "sign");
  const mine = signs.find((x) => x.attrs?.by === me.name);
  if (!signs.length) return out.to(me.id, "There's no sign here.");
  if (!mine) return out.to(me.id, `That's ${signs[0]!.attrs?.by ?? "someone"}'s sign. Leave it be.`);
  s.remove(mine.id);
  s.give(me, "plank", Date.now());
  return out.to(me.id, "You take down your sign and keep the plank.").room(`${me.name} takes down a sign.`, me.id);
}


/**
 * Carrying things for people: the post, a sack of flour, a crate nobody will tell you the truth about.
 *
 * A run is a quest (quests.ts) with `run` terms: whoever gives it hands over the cargo, and
 * somebody else takes it in. The cargo is one real item, marked with the run it belongs to, so it
 * can be dropped, stolen, stowed in a cart, opened, kept, or taken off you at a checkpoint.
 * Everything here is reached by picking replies; they stand for 'courier ...' commands.
 * What there is to carry is in src/world/runs.
 */
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { hoursText } from "./deals";
import type { Tone } from "./tones";
import { FACTIONS, factionOf, regionHere, shiftStanding, standingOf, shuns, STANDING } from "./factions";
import { learnPlaces, placeAt } from "./hearsay";
import { jot } from "./journal";
import { t as mk } from "./markup";
import { showMenu, type MenuOption } from "./menus";
import { finishQuest } from "./missions";
import { varyLine } from "./narration";
import { practice, skillPower } from "./progression";
import { canOffer, lossesOf, questLog, startQuest, type QuestDef, type QuestProgress, type RunLoss } from "./quests";
import { attitudeOf, regard, relationship } from "./relationships";
import { recordDeed } from "./reputation";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { statusMod } from "./statuses";
import { canSee } from "./stealth";
import { isRide, rideOf } from "./transport";
import type { Entity, Skill } from "./types";

export const RUNS = {
  /** Open runs one person can have. */
  most: 4,
  /** Written off after this many times the deadline. */
  lapse: 3,
  late: 0.5,
  torn: 0.75,
  /** To get into something sealed and leave it looking as if you hadn't. */
  openDc: 12,
  /** Being stopped with something they want: how often somebody standing there asks, and how often a patrol turns up in the open. */
  askChance: 0.5,
  patrolChance: 0.05,
  stopGap: 10 * HOUR,
  /** How long they wait for an answer before they look for themselves. */
  patience: 10 * MINUTE,
  hideDc: 13,
  talkDc: 13,
  walkDc: 12,
  /** Added to hideDc for a load that won't go under a coat. */
  bulky: 20,
  found: -6,
  walked: -5,
};

type Attrs = Record<string, unknown>;
const attrsOf = (e: Entity): Attrs => (e.attrs ??= {});
const you = (text: string) => mk("say", `You: "${text}"`);

// ---------- The cargo ----------

/** The cargo of a run, if this player has it: on them, or in something they came in that's standing here. */
export function cargoOf(s: AreaState, p: Entity, id: string): Entity | undefined {
  const mine = s.tree(p.id).find((e) => e.attrs?.run === id);
  if (mine) return mine;
  for (const r of s.here()) {
    if (!isRide(r)) continue;
    const e = s.tree(r.id).find((x) => x.attrs?.run === id && x.attrs?.runner === p.name);
    if (e) return e;
  }
  return undefined;
}

export const isCargo = (e: Entity | undefined): boolean => typeof e?.attrs?.run === "string";
/** "the crate" */
const theCargo = (def: QuestDef) => `the ${TEMPLATES[cargoTemplate(def)]?.keywords[0] ?? "parcel"}`;
const cargoTemplate = (def: QuestDef) => (def.objectives[0] as { template: string }).template;

const openRuns = (s: AreaState, p: Entity): [QuestDef, QuestProgress][] =>
  Object.entries(questLog(p)).flatMap(([id, prog]) => (s.quests[id]?.run && !prog.done ? [[s.quests[id]!, prog] as [QuestDef, QuestProgress]] : []));

/** Somebody inside is waiting for what they've got, so the people on the gate let them by. */
export const expected = (s: AreaState, p: Entity, faction: string): boolean => openRuns(s, p).some(([def]) =>
  [def.run!.to, ...Object.values(def.run!.others ?? {}).map((x) => x.who)].some((t) => TEMPLATES[t]?.attrs?.faction === faction) && !!cargoOf(s, p, def.id));

// ---------- What there is to say about it ----------

const talks = (npc: Entity, p: Entity, now: number) => isAlive(npc) && isAwake(npc, now) && !npc.conditions?.bound && attitudeOf(npc, p, now) !== "hostile" && !shuns(npc, p, now);

type Reply = { text: string; intent: `cmd:${string}`; tone?: Tone };

/** Runs this person has a part in: things to hand them, things to hand back, and things they'd have carried. */
export function runReplies(s: AreaState, npc: Entity, p: Entity, now: number): Reply[] {
  if (!npc.template || p.kind !== "player" || !isAlive(npc) || !isAwake(npc, now)) return [];
  const out: Reply[] = [], back: Reply[] = [];
  for (const [def] of openRuns(s, p)) {
    const run = def.run!, cargo = cargoOf(s, p, def.id);
    if (run.to === npc.template) out.push(cargo ? { text: run.hand, intent: `cmd:courier hand ${def.id}`, tone: "help" } : { text: `I had something for you. I've lost it.`, intent: `cmd:courier lost ${def.id}` });
    for (const [ending, x] of Object.entries(run.others ?? {})) {
      if (x.who === npc.template && cargo && (!x.opened || cargo.attrs!.opened)) out.push({ text: x.hand, intent: `cmd:courier hand ${def.id} ${ending}`, tone: "betray" });
    }
    if (def.giver === npc.template) back.push(cargo ? { text: `Take ${theCargo(def)} back. I can't do it.`, intent: `cmd:courier back ${def.id}` } : { text: `I've lost ${theCargo(def)}.`, intent: `cmd:courier lost ${def.id}` });
  }
  if (!talks(npc, p, now) || openRuns(s, p).length >= RUNS.most) return [...out, ...back];
  const going = offersOf(s, npc, p, now);
  return [...out, ...going.map((d) => ({ text: d.run!.ask, intent: `cmd:courier ask ${d.id}` as const })), ...back];
}

/** What they'd have you carry just now: the first thing or two on their mind, and a letter if they keep the post. */
function offersOf(s: AreaState, npc: Entity, p: Entity, now: number): QuestDef[] {
  const all = Object.values(s.quests).filter((d) => d.run && d.giver === npc.template && canOffer(d, p, s.worldFlags));
  const post = all.filter((d) => d.run!.post);
  // The post goes somewhere different from one day to the next.
  return [...all.filter((d) => !d.run!.post).slice(0, 2), ...(post.length ? [post[Math.floor(now / (24 * HOUR)) % post.length]!] : [])];
}

const COOLER: Record<RunLoss["how"], string[]> = {
  returned: ["\"You're sure this time?\""],
  seized: ["\"I heard they had the last lot off you. It happens. Go round by another way.\""],
  lost: ["\"The last one went missing. I'm not saying anything. I'm saying it went missing.\""],
  late: ["\"I waited for word about the last one. I'm still waiting, strictly speaking.\""],
  kept: ["There's a long look first. \"I know what happened to the last one. I'm asking you anyway, because there's nobody else going. I'd like you to think about that on the way.\""],
};

/** "Pays $215. About 2 days on the road; they want it within 14 days." */
export function termsOf(def: QuestDef): string {
  const run = def.run!, { usd } = def.rewards;
  const far = run.road ? `About ${run.road} hour${run.road === 1 ? "" : "s"} on the road` : "It isn't far";
  return `${usd ? `Pays $${usd}.` : "There's no money in it."} ${far}, and it's wanted ${hoursText(run.hours * HOUR)}.`;
}

/** They tell you about it. */
function pitch(s: AreaState, p: Entity, npc: Entity, def: QuestDef, asked: boolean): Out {
  attrsOf(p).offered = def.id;
  const loss = lossesOf(p)[def.id];
  const options: MenuOption[] = [
    { label: "I'll take it.", cmd: `courier take ${def.id}` },
    ...(asked ? [] : [{ label: "What's in it?", cmd: `courier what ${def.id}` }]),
    { label: "Not this time.", cmd: `courier no ${def.id}` },
  ];
  const said = asked ? [you("What's in it?"), def.run!.what] : [you(def.run!.ask), ...(loss ? [COOLER[loss.how][0]!] : []), def.offer];
  attrsOf(p).business = { with: npc.id, at: s.now };
  s.touch(p);
  return new Out().to(p.id, showMenu(p, { title: [...said, mk("sys", termsOf(def))].join("\n"), options }));
}

// ---------- Taking it on ----------

/** Take a run on: the cargo changes hands, and so does the address. */
export function takeRun(s: AreaState, p: Entity, def: QuestDef): Out {
  const out = new Out(), run = def.run!;
  const template = cargoTemplate(def), weight = TEMPLATES[template]?.item?.weight ?? 0;
  if (openRuns(s, p).length >= RUNS.most) return out.to(p.id, "You've enough of other people's things to carry already.");
  const ride = rideOf(s, p) ?? s.here().find((e) => isRide(e) && e.container && (e.attrs?.last as { id: string } | undefined)?.id === p.id);
  const fits = (e: Entity) => s.carried(e.id) + weight <= s.capacity(e);
  const holder = !fits(p) && ride && fits(ride) ? ride : p;
  for (const who of [p, ...s.groupmatesHere(p).filter((m) => canOffer(def, m, s.worldFlags))]) {
    const prog = startQuest(def, who, s.worldFlags);
    prog.from = s.area.id;
    prog.due = s.now + run.hours * HOUR;
    if (attrsOf(who).offered === def.id) delete who.attrs!.offered;
    s.touch(who);
    const lines = who === p ? [`${holder === p ? `You've got ${TEMPLATES[template]!.name} to carry` : `You put ${TEMPLATES[template]!.name} in ${holder.name}`}. ${def.objectives[0]!.label}. It's wanted ${hoursText(run.hours * HOUR)}.`]
      : [`${p.name} takes on a job for your party: ${def.title}. ${def.objectives[0]!.label}.`];
    out.to(who.id, lines.join("\n"));
    const place = placeAt(run.at);
    if (place) out.merge(learnPlaces(s, who, [place], p === who ? "whoever sent it" : p.name));
  }
  s.spawn(template, { in: holder.id }, s.now, { attrs: { ...TEMPLATES[template]!.attrs, run: def.id, runner: p.name } });
  return out;
}

// ---------- Handing it over ----------

const TORN = ["They run a thumb along the seam, where it's been opened and closed, and look up at you, and don't say it.", "\"This has been opened.\" It isn't quite a question."];
const LATE = ["\"I'd nearly stopped looking out for you.\"", "\"Well. It's here now.\" There was a day it would have mattered more."];

/** Give a run's cargo to somebody who'll take it. */
function handOver(s: AreaState, p: Entity, npc: Entity, def: QuestDef, ending: string | undefined, now: number): Out {
  const run = def.run!, prog = questLog(p)[def.id]!, cargo = cargoOf(s, p, def.id)!;
  const other = ending ? def.endings![ending]! : undefined;
  const late = now > (prog.due ?? Infinity), torn = !!cargo.attrs!.torn;
  const base = other ?? { complete: def.complete, rewards: def.rewards };
  // Whoever it was for pays for what they got. Anybody else is paying for something different.
  const share = other ? 1 : (late ? RUNS.late : 1) * (torn ? RUNS.torn : 1);
  const remark = other ? [] : [...(torn ? [varyLine(s, p, "run-torn", TORN)] : []), ...(late ? [varyLine(s, p, "run-late", LATE)] : [])];
  const done: QuestDef = {
    ...def, endings: undefined, complete: base.complete,
    rewards: { ...base.rewards, ...(base.rewards.usd ? { usd: Math.max(1, Math.round(base.rewards.usd * share)) } : {}) },
  };
  const out = new Out().to(p.id, [you(other ? run.others![ending!]!.hand : run.hand), ...remark].join("\n"));
  const crew = [p, ...s.groupmatesHere(p).filter((m) => { const q = questLog(m)[def.id]; return q && !q.done; })];
  out.merge(finishQuest(s, p, done, now));
  for (const who of crew) {
    const q = questLog(who)[def.id]!;
    q.doneAt = now;
    delete q.due;
    const attrs = attrsOf(who);
    attrs.runsDone = ((attrs.runsDone as number | undefined) ?? 0) + 1;
    forget(who, def.id);
    later(who, def, ending ?? "", now);
    s.touch(who);
  }
  regard(s, npc, p, `brought me ${TEMPLATES[cargoTemplate(def)]!.name}`, torn || late ? 4 : 10, now);
  return out;
}

/** Cargo offered to somebody in particular, by hand or in words. Undefined if it isn't cargo. */
export function giveCargo(s: AreaState, p: Entity, npc: Entity, cargo: Entity, now: number): Out | undefined {
  const def = typeof cargo.attrs?.run === "string" ? s.quests[cargo.attrs.run] : undefined;
  if (!def?.run || npc.kind === "player") return undefined;
  const prog = questLog(p)[def.id];
  const hands = runReplies(s, npc, p, now).find((r) => r.intent.startsWith(`cmd:courier hand ${def.id}`));
  if (prog && !prog.done && hands) return handOver(s, p, npc, def, hands.intent.split(" ")[3], now);
  if (prog && !prog.done && npc.template === def.giver) return giveBack(s, p, npc, def, now);
  return new Out().to(p.id, `${capitalize(npc.name)} looks at the name on it. It isn't theirs.`);
}

/** Cargo by its template, for somebody who might be waiting for it ("here's the parcel"). */
export function giveCargoKind(s: AreaState, p: Entity, npc: Entity, template: string, now: number): Out | undefined {
  const mine = openRuns(s, p).filter(([d]) => cargoTemplate(d) === template)
    .find(([d]) => runReplies(s, npc, p, now).some((r) => r.intent.startsWith(`cmd:courier hand ${d.id}`)));
  const cargo = mine && cargoOf(s, p, mine[0].id);
  return cargo ? giveCargo(s, p, npc, cargo, now) : undefined;
}

// ---------- Not handing it over ----------

const forget = (p: Entity, id: string) => {
  const { [id]: _gone, ...rest } = lossesOf(p);
  attrsOf(p).runLost = rest;
};

/** A run that won't be finished now, however that came about. */
function loseRun(s: AreaState, p: Entity, def: QuestDef, how: RunLoss["how"], note: string, now: number): void {
  for (const who of [p, ...s.groupmatesHere(p)]) {
    const prog = questLog(who)[def.id];
    if (!prog || prog.done) continue;
    delete questLog(who)[def.id];
    attrsOf(who).runLost = { ...lossesOf(who), [def.id]: { at: now, how } };
    jot(who, { at: now, kind: "job", text: def.title, more: note, area: s.area.id });
    later(who, def, how, now);
    s.touch(who);
  }
}

function giveBack(s: AreaState, p: Entity, npc: Entity, def: QuestDef, now: number): Out {
  const cargo = cargoOf(s, p, def.id);
  if (cargo) s.remove(cargo.id);
  const text = varyLine(s, p, "run-back", [
    `${capitalize(npc.name)} takes it back and puts it where it was, as if it had never been anywhere.`,
    `"Better now than halfway," says ${npc.name}, and takes it off you.`,
  ]);
  loseRun(s, p, def, "returned", `Gave ${theCargo(def)} back.`, now);
  return new Out().to(p.id, text);
}

function ownUp(s: AreaState, p: Entity, npc: Entity, def: QuestDef, now: number): Out {
  loseRun(s, p, def, "lost", `Lost ${theCargo(def)}, and said so.`, now);
  regard(s, npc, p, `lost ${TEMPLATES[cargoTemplate(def)]!.name} of mine`, -5, now);
  return new Out().to(p.id, varyLine(s, p, "run-lost", [
    `${capitalize(npc.name)} doesn't say anything for a bit. "Well," they say. "You came and told me. Some wouldn't."`,
    `${capitalize(npc.name)} nods, slowly, the way people do when they've already spent it. "Thank you for saying."`,
  ]));
}

/** Anything run out while they weren't looking, and any news of what became of the others. */
export function settleRuns(s: AreaState, p: Entity, now: number): Out {
  const out = new Out();
  for (const [def, prog] of openRuns(s, p)) {
    const { hours, toName } = def.run!;
    if (prog.due === undefined || now <= prog.due + (RUNS.lapse - 1) * hours * HOUR) continue;
    const line = `${capitalize(toName)} will have given up on ${theCargo(def)} by now.`;
    loseRun(s, p, def, "late", line, now);
    recordDeed(s, p, "word", "took a job carrying something, and never turned up", -5, now);
    out.to(p.id, `[${def.title}] ${line}`);
  }
  const notes = (p.attrs?.runAfter as Aftermath[] | undefined) ?? [];
  const due = notes.find((n) => n.at <= now);
  if (due) {
    p.attrs!.runAfter = notes.filter((n) => n !== due);
    out.to(p.id, `Somebody you half know catches you up with a note. It's from ${due.from}.\n${due.text}`);
    jot(p, { at: now, kind: "read", text: `A note from ${due.from}`, more: due.text, area: s.area.id });
    s.touch(p);
  }
  return out;
}

type Aftermath = { at: number; from: string; text: string };
function later(p: Entity, def: QuestDef, ending: string, now: number): void {
  const a = def.run!.after?.[ending];
  if (a) hearLater(p, a, now);
}

/** News that will find this player some game hours from now. */
export function hearLater(p: Entity, a: { hours: number; from: string; text: string }, now: number): void {
  attrsOf(p).runAfter = [...((p.attrs!.runAfter as Aftermath[] | undefined) ?? []), { at: now + a.hours * HOUR, from: a.from, text: a.text }].slice(-6);
}

// ---------- Looking inside ----------

/** 'open parcel': see what you're carrying. Doing it neatly is another matter. */
export function openCargo(s: AreaState, p: Entity, cargo: Entity, now: number): Out {
  const def = s.quests[String(cargo.attrs!.run)], inside = def?.run?.inside;
  if (!def || !inside) return new Out().to(p.id, `There's nothing to find out about ${cargo.name}. It's what it says it is.`);
  const out = new Out(), lines: string[] = [], attrs = attrsOf(cargo);
  if (inside.sealed && !attrs.opened) {
    const ok = roll(s, p, "agi", "sleight", now, out) >= RUNS.openDc;
    if (!ok) attrs.torn = true;
    lines.push(ok ? "It takes a warm blade and some patience, and it comes up clean." : "It tears. Not much. Enough.");
  }
  attrs.opened = true;
  s.touch(cargo);
  lines.push(inside.text);
  const worth = inside.usd || Object.keys(inside.items ?? {}).length;
  return out.to(p.id, showMenu(p, { title: lines.join("\n"), options: [
    { label: "Close it up again.", cmd: "courier shut" },
    ...(worth ? [{ label: "Keep what's in it.", cmd: `courier keep ${def.id}` }] : []),
  ] }));
}

function keepCargo(s: AreaState, p: Entity, def: QuestDef, cargo: Entity, now: number): Out {
  const { items = {}, usd = 0 } = def.run!.inside!;
  const owed = !!questLog(p)[def.id] && !questLog(p)[def.id]!.done;
  s.remove(cargo.id);
  const got: string[] = [];
  for (const [id, n] of Object.entries(items)) {
    if (TEMPLATES[id]!.item?.qty !== undefined) s.give(p, id, now, n);
    else for (let i = 0; i < n; i++) s.give(p, id, now);
    got.push(n > 1 ? `${n} x ${TEMPLATES[id]!.name}` : TEMPLATES[id]!.name);
  }
  if (usd) { s.give(p, "dollars", now, usd); got.push(`$${usd}`); }
  if (owed) {
    loseRun(s, p, def, "kept", `Kept what was in ${theCargo(def)}. It was meant for ${def.run!.toName}.`, now);
    recordDeed(s, p, "theft", `kept something they were trusted to carry to ${def.run!.toName}`, -10, now);
    const side = TEMPLATES[def.giver]?.attrs?.faction;
    if (typeof side === "string") shiftStanding(s, p, side, -8, now);
  }
  return new Out().to(p.id, `You take ${got.join(", ")}, and leave the wrapping where it falls.`);
}

// ---------- Being stopped ----------

function roll(s: AreaState, p: Entity, stat: "agi" | "wits", skill: Skill, now: number, out: Out, bonus = 0): number {
  const n = s.rng.die(20) + mod((p.stats?.[stat] ?? 10) + statusMod(p, stat, now)) + skillPower(s, p, skill) + bonus;
  practice(s, p, skill, now, out, n >= 12);
  return n;
}

interface Checkpoint {
  /** Who turns up in the open, if they patrol. */
  patrol?: { templates: string[]; line: string };
  asks: string[];
  /** What you could tell them. */
  story: string;
  look: string;
  pass: string;
  believed: string;
  found: string;
  /** Unset: they don't take money, and this is what they do about it. */
  paid?: string;
  refused?: string;
  away: string;
  caught: string;
  robbers?: true;
}

export const CHECKPOINTS: Record<string, Checkpoint> = {
  continuity: {
    patrol: { templates: ["cont_regular", "cont_regular"], line: "Two Continuity soldiers get up off a wall, one of them brushing crumbs. They've been waiting for somebody, and you'll do." },
    asks: ["\"Just routine,\" says the soldier. \"What's in {it}?\"", "The soldier's hand comes up, flat. \"Card, please. And {it}.\""],
    story: "It's for the church. Ask them.", look: "Go ahead and look.",
    pass: "They lift one corner, find something dull, and put the corner back. \"Thank you for your cooperation.\" You can hear that it's been printed somewhere.",
    believed: "The soldier has a mother somewhere, you'd bet on it. \"Go on, then. Mind the road, it's bad past the lights.\"",
    found: "\"Oh, no,\" says the soldier, quite sadly, and writes it down, and what it weighs. They give you a receipt. It has an eagle on it.",
    paid: "The money goes into a glove and the glove goes into a pocket. \"Nothing to declare,\" says the soldier to the other one, who's looking at a tree.",
    away: "You keep walking. There's a shout, and then boots, and then not boots. They've got a wall to sit on.",
    caught: "You get about nine yards. They aren't rough about it. One of them holds your coat.",
  },
  vancouver: {
    patrol: { templates: ["pdx_militia", "pdx_militia"], line: "A pick-up's parked across half the road with its bonnet up. There's nothing wrong with it. Two of the Washington militia come round from behind." },
    asks: ["\"Bridge rules,\" says the sentry. \"We have a look in anything bigger than a hat. That's bigger than a hat.\""],
    story: "It's only going up the road, to family.", look: "Have a look, then.",
    pass: "They poke it, and it does nothing interesting. \"You're all right.\"",
    believed: "\"Whose family?\" You tell them. It goes on for some time. By the end they'd pay you to leave.",
    found: "\"Now, see,\" says the sentry, \"that's how people end up shot at.\" It goes in the back of the truck. They let you keep the string.",
    paid: "\"There's a toll,\" the sentry agrees, having just heard of it.",
    away: "You go round the truck and don't stop. Somebody says \"Hey,\" not very loudly. It's a big gun, but it's a long form.",
    caught: "The other one's already on the far side of the truck. They've done this before. You haven't.",
  },
  council: {
    asks: ["\"Anything for the yard goes on the board,\" says the picket. \"What's {it}? I'll write it up.\""],
    story: "It's personal. It's a birthday.", look: "Write it up, then.",
    pass: "The picket sniffs it, chalks up ONE, SUNDRY, and steps out of your way.",
    believed: "\"Whose?\" says the picket, and then, \"No, don't tell me. I'd only sing.\"",
    found: "The picket reads what it is, and then reads it out. That's worse, somehow. \"There's a vote about this. There've been three.\" It goes in a locker with a number on it.",
    refused: "The picket looks at the money as if you'd offered them a tooth. \"We don't do that here. That's more or less the whole idea.\"",
    away: "You go in as if you'd been told to. Half of getting into a shipyard is looking cross.",
    caught: "A whistle goes. It turns out everybody in earshot is a picket.",
  },
  canada: {
    asks: ["\"Sorry, just a quick look at {it},\" says the soldier. \"It's the drink, mostly. And birds, for some reason.\""],
    story: "It's a present for somebody's mum.", look: "Help yourself.",
    pass: "They look, they thank you, and they do the strap up better than you had it.",
    believed: "\"Aw,\" says the soldier, and holds the barrier up for you.",
    found: "\"Ah. No. Sorry.\" They really are, too. It goes on a shelf with a tag on it, and they give you a coffee for the walk back.",
    refused: "\"Please put that away,\" says the soldier, looking over their shoulder. \"I'd have to write it down, and then I'd have to write you down.\"",
    away: "You walk on. \"Sorry!\" somebody shouts after you. \"Excuse me! Sorry!\" It takes some ignoring.",
    caught: "They jog after you, and they're fitter than you are. \"Sorry,\" says the soldier, not even breathing hard. \"I do have to.\"",
  },
  rust_gang: {
    robbers: true,
    patrol: { templates: ["raider", "raider"], line: "There's a shopping trolley on its side in the road. When you've gone round it there are two of the Rust Gang behind you, and it's plain what the trolley was for." },
    asks: ["\"Put {it} down,\" says one of them, \"and there's no story to tell.\" They look hungry. They look about nineteen."],
    story: "It's for people who've got less than you.", look: "Take it.",
    pass: "", believed: "They look at each other. \"Everyone's got less than somebody,\" says one, but the other's already picking the trolley up. \"Go on. Go, before he thinks about it.\"",
    found: "They take an end each. The smaller one says thank you, and gets hit for it.",
    paid: "They count it twice, moving their lips. \"Pleasure,\" says the older one, trying it out.",
    away: "You go straight at the gap between them, and there turns out to be one.",
    caught: "They close up. \"That's a shame,\" says the older one, and seems to mean it.",
  },
};

type Stopped = { by: string[]; faction: string; run: string; area: string; at: number };
const stopOf = (p: Entity) => p.attrs?.stop as Stopped | undefined;

/** Coming into a room with something somebody wants. Call after they've seen the room. */
export function checkRuns(s: AreaState, p: Entity, now: number): Out {
  const out = new Out(), attrs = attrsOf(p);
  const before = stopOf(p);
  if (before && before.area !== s.area.id) {
    delete attrs.stop;
    s.touch(p);
    if (CHECKPOINTS[before.faction] && !CHECKPOINTS[before.faction]!.robbers) {
      shiftStanding(s, p, before.faction, RUNS.walked, now);
      out.to(p.id, "Behind you somebody's shouting for you to come back. You don't, and it stops.");
    }
  }
  if (!p.player?.online || !isAwake(p, now) || stopOf(p)) return out;
  const wanted = openRuns(s, p).filter(([d]) => d.run!.wanted?.length && cargoOf(s, p, d.id));
  if (!wanted.length) return out;
  const gaps = (attrs.stopGaps as Record<string, number> | undefined) ?? {};
  const region = regionHere(s);
  for (const [def] of wanted) for (const id of def.run!.wanted!) {
    const c = CHECKPOINTS[id];
    if (!c || now - (gaps[id] ?? -Infinity) < RUNS.stopGap || standingOf(p, id, now) >= STANDING.liked) continue;
    // Sat in something with a boot, there's less to see.
    const hidden = rideOf(s, p) ? 0.5 : 1;
    let who = c.robbers ? [] : s.here().filter((e) => factionOf(e)?.id === id && e.npc?.role === "guard" && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && canSee(s, e, p, now)).slice(0, 2);
    let line = "";
    if (who.length) { if (s.rng.next() >= RUNS.askChance * hidden) continue; }
    else {
      if (!c.patrol || s.area.safe || !s.area.outdoor || !region || !factionRegion(id, region) || s.rng.next() >= RUNS.patrolChance * hidden) continue;
      who = c.patrol.templates.map((t) => {
        const e = s.spawn(t, { area: s.area.id }, now);
        e.attrs = { ...e.attrs, leavesAt: now + HOUR };
        return e;
      });
      line = `${c.patrol.line}\n`;
    }
    for (const e of who) hold(s, e, p, now, now + RUNS.patience * 2);
    attrs.stop = { by: who.map((e) => e.id), faction: id, run: def.id, area: s.area.id, at: now } satisfies Stopped;
    attrs.stopGaps = { ...gaps, [id]: now };
    s.touch(p);
    const title = line + varyLine(s, p, `stop:${id}`, c.asks).replace("{it}", theCargo(def));
    return out.to(p.id, showMenu(p, { title, options: [
      { label: c.look, cmd: "courier stop look" },
      { label: c.story, cmd: "courier stop talk" },
      { label: `Take $${bribe(def)}, and don't look.`, cmd: "courier stop pay" },
      { label: c.robbers ? "Push past them." : "Say nothing, and keep walking.", cmd: "courier stop walk" },
      ...(c.robbers ? [{ label: "Fight them.", cmd: `attack #${who[0]!.id}` }] : []),
    ] }));
  }
  return out;
}

const factionRegion = (id: string, region: string) => !!FACTIONS[id]?.regions.includes(region);

/** They're talking to you, and not doing anything else about you till then. */
function hold(s: AreaState, npc: Entity, p: Entity, now: number, until: number): void {
  regard(s, npc, p, "stopped them on the road", 0, now);
  relationship(npc, p)!.truceUntil = until;
}

const bribe = (def: QuestDef) => Math.max(30, Math.round((def.rewards.usd ?? 100) / 20) * 5);

/** What you did about it. */
function answerStop(s: AreaState, p: Entity, how: string, now: number): Out {
  const out = new Out(), stop = stopOf(p);
  const def = stop && s.quests[stop.run], c = stop && CHECKPOINTS[stop.faction];
  const who = stop ? stop.by.map((id) => s.get(id)).filter((e): e is Entity => !!e && e.loc.area === s.area.id && isAlive(e) && isAwake(e, now)) : [];
  delete attrsOf(p).stop;
  s.touch(p);
  if (!stop || !def || !c || !who.length) return out.to(p.id, "Nobody's asking you anything.");
  const cargo = cargoOf(s, p, def.id);
  if (!cargo) return out.to(p.id, "They look, and there's nothing to see. You're waved on.");
  const go = (text: string) => {
    for (const e of who) {
      hold(s, e, p, now, now + HOUR);
      if (typeof e.attrs?.leavesAt === "number") e.attrs.leavesAt = now + 2 * MINUTE;
    }
    return out.to(p.id, text);
  };
  const seized = () => {
    s.remove(cargo.id);
    if (!c.robbers) shiftStanding(s, p, stop.faction, RUNS.found, now);
    loseRun(s, p, def, "seized", `Had ${theCargo(def)} taken off you on the way to ${def.run!.toName}.`, now);
    return go(c.found);
  };
  const search = () => {
    if (c.robbers) return seized();
    const bulky = (cargo.item?.weight ?? 0) >= RUNS.bulky ? 3 : 0;
    return roll(s, p, "agi", "sleight", now, out) >= RUNS.hideDc + bulky ? go(c.pass) : seized();
  };
  if (how === "talk") {
    out.to(p.id, you(c.story));
    const goodwill = Math.floor(standingOf(p, stop.faction, now) / 10);
    return roll(s, p, "wits", "persuasion", now, out, goodwill) >= RUNS.talkDc ? go(c.believed) : search();
  }
  if (how === "pay") {
    const n = bribe(def);
    if (!c.paid) return out.to(p.id, c.refused!).merge(search());
    if (!s.consume(p.id, "dollars", n)) return out.to(p.id, "You go through your pockets, and they watch you do it. It isn't there.").merge(search());
    return go(c.paid);
  }
  if (how === "walk") {
    if (!c.robbers) shiftStanding(s, p, stop.faction, RUNS.walked, now);
    if (roll(s, p, "agi", "athletics", now, out) >= RUNS.walkDc) return go(c.away);
    if (!c.robbers) { out.to(p.id, c.caught); return seized(); }
    for (const e of who) relationship(e, p)!.truceUntil = now;
    return out.to(p.id, c.caught);
  }
  return search();
}

/** They don't wait for ever. */
export function stopsRunOut(s: AreaState, now: number): Out {
  const out = new Out();
  for (const p of s.onlinePlayers()) {
    const stop = stopOf(p);
    if (!stop || stop.area !== s.area.id || now - stop.at < RUNS.patience) continue;
    if (p.attrs?.menu) delete p.attrs.menu;
    if (stop.by.some((id) => { const e = s.get(id); return e && isAlive(e) && isAwake(e, now) && e.loc.area === s.area.id; })) out.to(p.id, "They've waited long enough for an answer.").merge(answerStop(s, p, "look", now));
    else { delete p.attrs!.stop; s.touch(p); }
  }
  return out;
}

// ---------- The replies ----------

/** 'courier <what> <run> [ending]': what the replies above stand for. */
export function courier(s: AreaState, p: Entity, args: string, now: number): Out {
  const [what = "", id = "", ending] = args.trim().split(/\s+/);
  if (what === "stop") return answerStop(s, p, id, now);
  if (what === "shut") return new Out().to(p.id, "You put it back the way it was, more or less.");
  const def = s.quests[id];
  if (!def?.run) return new Out().to(p.id, "You're not carrying anything for anybody here.");
  const near = s.here().filter((e) => e.kind === "npc" && canSee(s, p, e, now));
  const can = (sub: string) => near.find((e) => runReplies(s, e, p, now).some((r) => r.intent === `cmd:courier ${sub}`));
  const cargo = cargoOf(s, p, id);
  if (what === "keep") return cargo?.attrs?.opened && def.run.inside ? keepCargo(s, p, def, cargo, now) : new Out().to(p.id, "You haven't got it to keep.");
  if (["ask", "what", "take", "no"].includes(what)) {
    const npc = near.find((e) => e.template === def.giver && talks(e, p, now));
    if (!npc || !canOffer(def, p, s.worldFlags)) return new Out().to(p.id, "That isn't going anywhere now.");
    if (what === "ask") return pitch(s, p, npc, def, false);
    if (what === "what") return pitch(s, p, npc, def, true);
    if (what === "take") return new Out().to(p.id, you("I'll take it.")).merge(takeRun(s, p, def));
    delete attrsOf(p).offered;
    s.touch(p);
    return new Out().to(p.id, `${you("Not this time.")}\n${varyLine(s, p, "run-no", ["\"No harm in asking.\"", "\"Another time, then.\"", "\"Somebody'll be going that way.\""])}`);
  }
  const npc = can([what, id, ending].filter(Boolean).join(" "));
  if (!npc) return new Out().to(p.id, "There's nobody here for that.");
  if (what === "hand") return handOver(s, p, npc, def, ending, now);
  if (what === "back") return giveBack(s, p, npc, def, now);
  return ownUp(s, p, npc, def, now);
}

/** 'deliver': whatever you've got for whoever's here. */
export function deliver(s: AreaState, p: Entity, now: number): Out {
  const hands = s.here().filter((e) => e.kind === "npc" && canSee(s, p, e, now))
    .flatMap((e) => runReplies(s, e, p, now).filter((r) => r.intent.startsWith("cmd:courier hand")));
  if (hands.length === 1) return courier(s, p, hands[0]!.intent.slice(12), now);
  if (hands.length) return new Out().to(p.id, showMenu(p, { title: "Which?", options: hands.map((h) => ({ label: h.text, cmd: h.intent.slice(4) })) }));
  const open = openRuns(s, p);
  return new Out().to(p.id, open.length ? `Not here. ${open.map(([d]) => d.returnTo).join(" ")}` : "You're not carrying anything for anybody.");
}

/** Where a run has got to, for the jobs list. */
export function runTimes(prog: QuestProgress, now: number): { due?: string; late?: true } {
  return prog.due === undefined ? {} : now > prog.due ? { late: true } : { due: hoursText(prog.due - now) };
}

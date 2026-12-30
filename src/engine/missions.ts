/**
 * Taking on and finishing jobs, alone or as a party. Party members in the room share a job when
 * one of them takes it, pool what they carry to finish it, and are all paid when one of them
 * reports back, with a little extra experience for having done it together.
 */
import { TEMPLATES } from "./content";
import { consumeSupplies, planSupplies } from "./supplies";
import { t as mk } from "./markup";
import { STANDING, shiftAll, shiftStanding } from "./factions";
import { jot } from "./journal";
import { POWER, lend } from "./power";
import { grantXp } from "./progression";
import { canOffer, objectivesMet, questLog, questStatus, reconcileQuestProgress, startQuest, type QuestDef } from "./quests";
import { onHelped } from "./relationships";
import { kinOfHears } from "./kin";
import { recordDeed } from "./reputation";
import { cargoOf, hearLater, takeRun } from "./runs";
import { AreaState, Out } from "./state";
import { aid } from "./story";
import type { Entity } from "./types";
import { buyTradeMission, sellTradeMission, tradeHeld } from "./trade-missions";

/** Extra experience, as a share of the job's, for finishing it with others. */
export const TOGETHER_XP = 0.25;

/** The player, and party members here who have done their part of the same job. */
export function crewFor(s: AreaState, p: Entity, def: QuestDef): Entity[] {
  return [p, ...s.groupmatesHere(p).filter((m) => {
    const prog = questLog(m)[def.id];
    return !!prog && !prog.done && objectivesMet(def, prog, () => Infinity);
  })];
}

function collectionNeeds(def: QuestDef): Map<string, number> {
  const needs = new Map<string, number>();
  for (const o of def.objectives) if (o.type === "collect") needs.set(o.template, (needs.get(o.template) ?? 0) + o.count);
  return needs;
}

/** How many of an item the player and their crew can allocate to this job. */
export function questHeld(s: AreaState, p: Entity, def: QuestDef): (template: string) => number {
  if (def.trade) return t => t === def.trade!.template ? tradeHeld(s, p, def) : 0;
  if (def.run) return () => (crewFor(s, p, def).some((who) => cargoOf(s, who, def.id)) ? 1 : 0);
  const plan = planSupplies(crewFor(s, p, def).flatMap(who => s.held(who.id)), collectionNeeds(def));
  return t => plan.have.get(t) ?? 0;
}

/** Take a job on, for yourself and any party members here who could. */
export function takeQuest(s: AreaState, p: Entity, def: QuestDef): Out {
  if (def.trade) return buyTradeMission(s, p, def, s.now);
  if (def.run) return takeRun(s, p, def);
  const out = new Out();
  for (const who of [p, ...s.groupmatesHere(p).filter((m) => canOffer(def, m, s.worldFlags))]) {
    startQuest(def, who, s.worldFlags).from = s.area.id;
    reconcileQuestProgress({ [def.id]: def }, who, s.area.id, s.worldFlags, s.now);
    s.touch(who);
  }
  for (const who of [p, ...s.groupmatesHere(p)]) {
    const prog = questLog(who)[def.id];
    if (!prog || prog.done) continue;
    const head = who === p ? `Quest accepted: ${def.title}` : `${p.name} takes on a job for your party: ${def.title}`;
    out.to(who.id, [head, ...questStatus(def, prog, questHeld(s, who, def)).slice(1)].join("\n"));
  }
  return out;
}

/** Hand in a finished job for the whole crew, one way or another (`ending`). The caller has checked that it's ready. */
export function finishQuest(s: AreaState, p: Entity, job: QuestDef, now: number, ending?: string): Out {
  if (job.trade) return sellTradeMission(s, p, job, now);
  if (!questLog(p)[job.id] || questLog(p)[job.id]!.done) return new Out().to(p.id, "That mission is no longer active.");
  const def = { ...job, ...(ending ? job.endings?.[ending] : {}) };
  const out = new Out();
  const crew = crewFor(s, p, def);
  if (!def.run) {
    const plan = planSupplies(crew.flatMap(who => s.held(who.id)), collectionNeeds(def));
    if (!plan.ready) return out.to(p.id, "You don't have all the supplies for that job yet.");
    consumeSupplies(s, crew, plan.takes);
  }
  const { world } = def.rewards;
  if (world) {
    s.worldFlags[world.key] = world.value;
    out.host.push({ type: "flag", key: world.key, value: world.value, areas: world.rooms.filter((r) => r !== s.area.id) });
  }
  for (const who of crew) {
    const cargo = def.run && cargoOf(s, who, def.id);
    if (cargo) s.remove(cargo.id);
    questLog(who)[def.id]!.done = true;
    const mates = crew.filter((m) => m !== who).map((m) => m.name);
    jot(who, { at: now, kind: "job", text: def.title, more: `${def.complete}${mates.length ? ` (With ${mates.join(" and ")}.)` : ""}`, area: s.area.id, deed: jobDeed(def) || undefined });
    s.touch(who);
    out.to(who.id, def.complete);
    out.merge(questReward(s, who, def, now, crew.length));
    if (crew.length > 1) out.merge(grantXp(s, who, Math.ceil(def.rewards.xp * TOGETHER_XP), " for doing it together"));
    if (def.rewards.aid) aid(s, who, def.rewards.aid.track, def.rewards.aid.points, out, now, false, true);
  }
  return out;
}

/** What people hear you did, once a job's done. Empty: nothing. */
function jobDeed(def: QuestDef): string {
  const giver = TEMPLATES[def.giver]?.name;
  return def.rewards.deed ?? `helped ${giver ? giver.replace(/^([A-Z]\w+) (?:the|of) .*$/, "$1") : "somebody"} out`;
}

/** Pay out a quest's rewards to one player. */
export function questReward(s: AreaState, me: Entity, def: QuestDef, now: number, shares = 1): Out {
  const out = new Out();
  const side = TEMPLATES[def.giver]?.attrs?.faction;
  if (def.rewards.standing) shiftAll(s, me, def.rewards.standing, now);
  else if (typeof side === "string") shiftStanding(s, me, side, STANDING.job, now);
  // What it did for each faction, whoever was thanked: a job done together is still one job.
  lend(me, def.rewards.standing ?? (typeof side === "string" ? { [side]: STANDING.job } : undefined), POWER.perStanding / shares, out, now);
  const deed = jobDeed(def);
  if (deed) {
    onHelped(s, me, deed, now);
    if (!def.rewards.misdeed) kinOfHears(s, me, def.giver, "helped", now);
  }
  if (def.rewards.misdeed) recordDeed(s, me, "word", def.rewards.misdeed.text, def.rewards.misdeed.delta, now);
  if (def.rewards.usd) {
    const share = Math.max(1, Math.round(def.rewards.usd / shares));
    s.give(me, "dollars", now, share);
    out.to(me.id, `You're paid ${mk("item", `$${share}`)}.`);
  }
  for (const tpl of def.rewards.items ?? []) {
    const i = s.give(me, tpl, now);
    out.to(me.id, `You receive ${i.name}.`);
  }
  if (def.rewards.scrap) {
    s.give(me, "scrap", now, def.rewards.scrap);
    out.to(me.id, `You receive ${mk("item", `${def.rewards.scrap} scrap`)}.`);
  }
  for (const f of def.rewards.flags ?? []) {
    const flags = ((me.attrs ??= {}).flags as string[] | undefined) ?? [];
    if (!flags.includes(f)) me.attrs.flags = [...flags, f];
  }
  if (def.rewards.later) hearLater(me, def.rewards.later, now);
  out.merge(grantXp(s, me, def.rewards.xp, ` for completing "${def.title}"`));
  s.touch(me);
  return out;
}

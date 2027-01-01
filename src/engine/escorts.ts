/**
 * Walking somebody somewhere. A quest with an `escort` objective brings a person (or an animal) along
 * when a reply or a piece of scenery says so (`joins`). They follow like an animal at heel. Once
 * they're in the room they were going to, with the player, that objective is done and they go their
 * own way. Left behind for a couple of hours, they give up and go back, and can be fetched again from
 * where they first joined. If they're killed, the job is over (`QuestDef.lost`).
 */
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { jot } from "./journal";
import { setGoal } from "./minds";
import { awaits, nextStep, questLog, type Objective, type QuestDef } from "./quests";
import { AreaState, Out, capitalize, isAlive } from "./state";
import type { Entity } from "./types";

export const ESCORT = {
  /** Game hours somebody waits where they've been left before going back. */
  patience: 3,
};

interface Escort { quest: string; by: string; alone?: number }
const escortOf = (e: Entity) => e.attrs?.escort as Escort | undefined;
export const escortedBy = (e: Entity, p: Entity): boolean => escortOf(e)?.by === p.id;

const walk = (def: QuestDef | undefined) => def?.objectives.find((o): o is Extract<Objective, { type: "escort" }> => o.type === "escort");
const active = (p: Entity, quest: string) => { const prog = questLog(p)[quest]; return prog && !prog.done ? prog : undefined; };

/** Something a player knows from now on, and party members beside them who are on the same job. */
export function learn(s: AreaState, p: Entity, flag: string): void {
  const jobs = Object.values(s.quests).filter((def) => awaits(def, flag));
  const crew = s.groupmatesHere(p).filter((m) => jobs.some((def) => active(m, def.id)));
  for (const who of [p, ...crew]) {
    const flags = ((who.attrs ??= {}).flags as string[] | undefined) ?? [];
    if (!flags.includes(flag)) who.attrs.flags = [...flags, flag];
    s.touch(who);
  }
}

/** Whoever this job is about falls in beside the player. */
export function bringAlong(s: AreaState, p: Entity, quest: string, now: number): Out {
  const out = new Out(), o = walk(s.quests[quest]);
  if (!o || !active(p, quest) || !TEMPLATES[o.who]) return out;
  if ((questLog(p)[quest]!.counts[s.quests[quest]!.objectives.indexOf(o)] ?? 0) >= 1) return out.to(p.id, `${capitalize(TEMPLATES[o.who]!.name)} isn't here. You've already got them where they were going.`);
  if (s.here().some((e) => e.template === o.who && isAlive(e) && escortedBy(e, p))) return out.to(p.id, `${capitalize(TEMPLATES[o.who]!.name)} is with you already.`);
  const who = s.spawn(o.who, { area: s.area.id }, now);
  (who.attrs ??= {}).escort = { quest, by: p.id } satisfies Escort;
  setGoal(s, who, "follow", now, { target: p.id, hours: 24 * 365, by: "player" });
  return out.room(`${capitalize(who.name)} falls in beside ${p.name}.`, p.id).to(p.id, `${capitalize(who.name)} is coming with you.`);
}

/** After anything happens in a room: who's got where they were going, who's been left, and who's dead. */
export function escorts(s: AreaState, out: Out, now: number): void {
  for (const ev of out.events) {
    if (ev.type !== "death") continue;
    for (const p of s.onlinePlayers()) for (const [id, prog] of Object.entries(questLog(p))) {
      const def = s.quests[id], o = walk(def);
      if (!def || !o || prog.done || o.who !== ev.data?.template || (prog.counts[def.objectives.indexOf(o)] ?? 0) >= 1) continue;
      Object.assign(prog, { done: true, failed: true });
      const text = def.lost ?? "They didn't make it.";
      jot(p, { at: now, kind: "job", text: def.title, more: text, area: s.area.id });
      out.to(p.id, `[${def.title}] ${text}`);
      s.touch(p);
    }
  }
  for (const e of s.here()) {
    const trip = escortOf(e);
    if (!trip || !isAlive(e) || out.transfers.some((t) => t.entity === e.id)) continue;
    const def = s.quests[trip.quest], o = walk(def), p = s.get(trip.by);
    const here = p?.player?.online && p.loc.area === s.area.id && active(p, trip.quest);
    if (here && o && def && s.area.id === o.to) {
      const i = def.objectives.indexOf(o);
      out.room(o.arrive);
      for (const who of [p, ...s.groupmatesHere(p)]) {
        const prog = active(who, def.id);
        if (!prog || (prog.counts[i] ?? 0) >= 1) continue;
        prog.counts[i] = 1;
        out.to(who.id, [`[${def.title}] ${o.label}: done`, ...nextStep(def, prog)].join("\n"));
        s.touch(who);
      }
      s.remove(e.id);
    } else if (here) {
      if (trip.alone !== undefined) { delete trip.alone; s.touch(e); }
    } else if (trip.alone === undefined) {
      trip.alone = now;
      s.touch(e);
    } else if (now - trip.alone >= ESCORT.patience * HOUR) {
      out.room(`${capitalize(e.name)} gives up waiting, and starts back.`);
      s.remove(e.id);
    }
  }
}


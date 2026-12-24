/**
 * World plots as an area sees them. The World object keeps where each plot stands and says so in
 * world flags ("plot:<id>" = stage); everything here is worked out from those flags and the plot
 * definitions, so areas store nothing of their own.
 *
 * A stage can change how rooms look (`signs`), put things and people in them (`props`, `spawns`),
 * give people something to say (`talk`, `asks`), and open shared efforts: tracks that anyone can
 * help along by giving things to someone collecting (`takes`), working on a prop
 * (SceneryAction.aid), or finishing a job (QuestDef.rewards.aid). Helping beside your party counts
 * for more, and so does each new pair of hands (NEW_HAND in quests.ts).
 */
import { TEMPLATES } from "./content";
import { shiftAll } from "./factions";
import { jot } from "./journal";
import { grantXp } from "./progression";
import { PLOTS, stageFlag, type PlotDef, type PlotStage } from "./quests";
import { recordDeed } from "./reputation";
import { AreaState, Out, capitalize } from "./state";
import type { AreaDef, Entity } from "./types";
import { varyLine } from "./narration";

type Flags = AreaState["worldFlags"];

export const STORY = {
  /** At most this many party members add to one piece of work. */
  maxMates: 3,
  /** XP per point of help given as goods. */
  giftXp: 2,
  /** How much being thanked by a whole community adds to your name. */
  deed: 15,
};

/** Every plot the flags mention, with the stage it's in. */
export function stagesNow(flags: Flags, plots = PLOTS): { def: PlotDef; stage: PlotStage }[] {
  return Object.values(plots).flatMap((def) => {
    const stage = def.stages[String(flags[stageFlag(def.id)] ?? "")];
    return stage ? [{ def, stage }] : [];
  });
}

/** Plots people in this area would talk about. */
function local(s: AreaState): PlotStage[] {
  return stagesNow(s.worldFlags).filter(({ def }) => !def.zones || def.zones.includes(s.area.zone ?? "")).map((x) => x.stage);
}

/** The room as it is while these stages last. Returns `def` itself when nothing touches it. */
export function dressed(def: AreaDef, flags: Flags, plots = PLOTS): AreaDef {
  let out = def;
  for (const { stage } of stagesNow(flags, plots)) {
    const sign = stage.signs?.[def.id], props = stage.props?.[def.id], spawns = stage.spawns?.[def.id];
    if (!sign && !props && !spawns) continue;
    out = {
      ...out,
      desc: sign ? `${out.desc} ${sign}` : out.desc,
      scenery: props ? [...(out.scenery ?? []), ...props] : out.scenery,
      // Added at the end: an area's own spawners are known by their position.
      spawns: spawns ? [...(out.spawns ?? []), ...spawns] : out.spawns,
    };
  }
  return out;
}

/** What a stage has put in this room that anyone can lend a hand with. */
export function setOut(s: AreaState): string[] {
  return stagesNow(s.worldFlags).flatMap(({ stage }) => stage.props?.[s.area.id] ?? []).filter((x) => x.actions?.length).map((x) => x.name);
}

/** Shared efforts that could use a hand right now. */
export function openTracks(s: AreaState): Set<string> {
  return new Set(stagesNow(s.worldFlags).flatMap(({ stage }) => stage.next.flatMap((n) => (n.when.type === "aid" ? [n.when.track] : []))));
}

/** The open ones that belong to this part of the world. */
export function localTracks(s: AreaState): string[] {
  return [...new Set(local(s).flatMap((stage) => stage.next.flatMap((n) => (n.when.type === "aid" ? [n.when.track] : []))))];
}

/** Count some help toward a shared effort. Returns false if nobody needs it now. */
export function aid(s: AreaState, me: Entity, track: string, points: number, out: Out, now: number, together = false): boolean {
  if (!me.player || points <= 0 || !openTracks(s).has(track)) return false;
  const mates = together ? Math.min(STORY.maxMates, s.groupmatesHere(me).length) : 0;
  for (const { def, stage } of stagesNow(s.worldFlags)) {
    if (stage.next.some((n) => n.when.type === "aid" && n.when.track === track)) shiftAll(s, me, def.sides?.[track], now, points);
  }
  out.event({ type: "aid", at: now, actor: me.id, text: `${me.name} helped (${track})`, data: { track, points: points + mates, name: me.name.toLowerCase() } });
  return true;
}

/** A gift to someone collecting for a shared effort: it's put to use, not kept. */
export function storyGift(s: AreaState, me: Entity, npc: Entity, item: Entity, qty: number, now: number): Out {
  const out = new Out();
  if (npc.kind !== "npc" || !item.template) return out;
  for (const { stage } of stagesNow(s.worldFlags)) {
    const take = stage.takes?.find((t) => t.to.includes(npc.template ?? "") && t.items[item.template!]);
    if (!take) continue;
    const points = take.items[item.template]! * qty;
    if (!aid(s, me, take.track, points, out, now)) continue;
    s.consume(npc.id, item.template, qty);
    out.room(`${capitalize(npc.name)} ${take.thanks}`);
    out.merge(grantXp(s, me, points * STORY.giftXp));
    break;
  }
  return out;
}

/** What's on this person's mind because of a world plot, if anything. */
export function storyAsk(s: AreaState, p: Entity, npc: Entity | undefined): string | undefined {
  const lines = npc?.template ? stagesNow(s.worldFlags).flatMap(({ stage }) => stage.asks?.[npc.template!] ?? []) : [];
  return lines.length ? varyLine(s, p, `story:${npc!.template}`, lines) : undefined;
}

/** What people around here say is going on. */
export function rumours(s: AreaState): string[] {
  return local(s).flatMap((stage) => stage.talk ?? []);
}

/** The state of things around here in a few plain sentences, for the game master. */
export function storyBrief(s: AreaState): string[] {
  return local(s).flatMap((stage) => (stage.text ? [stage.text] : []));
}

/** A player is thanked for their part in how a plot turned out. They may be away. */
export function creditStory(s: AreaState, p: Entity, how: NonNullable<PlotStage["credit"]>, now: number): Out {
  const out = new Out();
  out.to(p.id, how.line);
  for (const id of how.items ?? []) if (TEMPLATES[id]) out.to(p.id, `You receive ${s.give(p, id, now).name}.`);
  recordDeed(s, p, "kindness", how.deed, STORY.deed, now);
  jot(p, { at: now, kind: "deed", text: how.deed, more: how.line, area: s.area.id, deed: how.deed });
  out.merge(grantXp(s, p, how.xp));
  s.touch(p);
  return out;
}

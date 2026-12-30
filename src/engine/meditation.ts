/**
 * Meditation: the quickest way to get your energy back, for those who've been shown how, wherever
 * it's quiet enough. Who can show you, and what they say, is in src/world/people/lessons.ts.
 *
 * It isn't sleep: wounds heal no faster than they do sitting down. Noise, trouble or a crowd breaks
 * it, and then you're only resting.
 */
import { MINUTE } from "./config";
import { hasFlag } from "./dialog";
import { inBattle } from "./battles";
import { jot } from "./journal";
import { around, t } from "./markup";
import { varyLine } from "./narration";
import { shortName } from "./naming";
import { practice, skillEdge } from "./progression";
import { attitudeOf } from "./relationships";
import { placeOf } from "./shelter";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { addStatus } from "./statuses";
import { canSee, reveal } from "./stealth";
import type { Entity } from "./types";

export const MEDITATION_FLAG = "knows:meditation";
export const canMeditate = (p: Entity): boolean => hasFlag(p, MEDITATION_FLAG);

/** Somebody has shown them how. */
export function learnMeditation(s: AreaState, p: Entity, from: string, now: number, out: Out): void {
  if (canMeditate(p)) return;
  (p.attrs ??= {}).flags = [...((p.attrs.flags as string[] | undefined) ?? []), MEDITATION_FLAG];
  out.to(p.id, around("good", `You've learned to ${t("cmd", "meditate")}.`));
  jot(p, { at: now, kind: "self", text: `Learned to meditate from ${from}`, area: s.area.id });
  practice(s, p, "meditation", now, out);
  s.touch(p);
}

/** Energy per game hour for them, before how fit they are. */
export function meditationRate(s: AreaState, p: Entity): number {
  const c = s.config.meditation;
  return c.energyPerHour * (1 + c.perPower * skillEdge(s, p, "meditation"));
}

/** Something loud just happened within earshot. */
export function disturb(s: AreaState, now: number): void { s.interactionClock.loud = now; }

const ANIMALS = ["prey", "predator", "livestock"];

/** What's keeping this place from being quiet enough, or undefined. */
export function disturbance(s: AreaState, me: Entity, now: number): string | undefined {
  const c = s.config.meditation;
  if (s.fire && s.fire.until > now) return "The place is on fire.";
  const loud = s.interactionClock.loud;
  if (loud !== undefined && now - loud < c.noiseMinutes * MINUTE) return "Your ears are still ringing from all that noise.";
  const others = s.here().filter((e) => e.id !== me.id && (e.kind === "npc" || e.kind === "player" && e.player?.online) && isAlive(e) && isAwake(e, now) && !e.attrs?.afar && canSee(s, me, e, now));
  if (others.some((e) => e.attrs?.target || inBattle(e))) return "There's fighting going on.";
  const threat = others.find((e) => e.npc && !e.conditions?.bound && !(e.npc.owner === me.name) && (attitudeOf(e, me, now) === "hostile" || e.npc.role === "predator"));
  if (threat) return `You can't shut your eyes with ${shortName(s, me, threat, now)} here.`;
  if (s.weather?.condition === "storm" && placeOf(s, me).cover !== "inside") return "The storm's too loud, and too close.";
  if (s.area.musicSetting === "social") return "There's always something going on here. You can't hear yourself think.";
  const people = others.filter((e) => !ANIMALS.includes(e.npc?.role ?? "") && !["meditate", "sleep"].includes(e.conditions?.resting ?? ""));
  if (people.length > (s.area.musicSetting === "quiet" ? c.quietCompany : c.company)) return "There are too many people about, and all of them are talking.";
  return undefined;
}

/** 'meditate'. */
export function meditate(s: AreaState, me: Entity, now: number, fighting: boolean): Out {
  const say = (text: string) => new Out().to(me.id, text);
  if (fighting) return say("Not while something is trying to kill you!");
  if (me.conditions?.resting === "meditate") return say("You notice that you've noticed you're meditating, and start again from one breath.");
  if (!canMeditate(me)) return say("You sit, shut your eyes and wait. Mostly you think about lunch. Somebody who knew how could show you.");
  const why = disturbance(s, me, now);
  if (why) return say(`${why} You'd need somewhere quieter.`);
  reveal(s, me);
  if (!me.conditions?.resting) delete me.attrs?.nook;
  me.conditions = { ...me.conditions, resting: "meditate" };
  (me.attrs ??= {}).calmSince = now;
  s.touch(me);
  return new Out()
    .to(me.id, varyLine(s, me, "meditate", ["You sit, let your shoulders drop, and count one breath, and then another.", "You find a comfortable way to sit, and let the day go by without you.", "You sit down and listen to whatever there is to hear, until there's less of it."]))
    .room(`${capitalize(me.name)} sits down and closes their eyes.`, me.id);
}

/** While they sit there, from `start` to `now`; `before` is the energy they had. Practice, the end of it, and whatever breaks it. */
export function advanceMeditation(s: AreaState, me: Entity, start: number, now: number, before: number, out: Out): void {
  if (me.conditions?.resting !== "meditate") return;
  const c = s.config.meditation, since = (me.attrs?.calmSince as number | undefined) ?? start;
  const turns = (at: number) => Math.floor(Math.max(0, at - since) / (c.practiceMinutes * MINUTE));
  if (before < 100 && turns(now) > turns(start)) practice(s, me, "meditation", now, out);
  if (before < 100 && (me.needs?.energy ?? 100) >= 100) {
    if (now - since >= c.focusMinutes * MINUTE) addStatus(s, me, "focused", now, out);
    if (me.player?.online) out.to(me.id, "You open your eyes. You feel rested, and very clear.");
  }
  const why = disturbance(s, me, now);
  if (!why) return;
  me.conditions.resting = "rest";
  s.touch(me);
  out.to(me.id, `${why} You lose the thread of it, and just sit.`);
}

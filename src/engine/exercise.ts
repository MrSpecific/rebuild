/**
 * Working out: push-ups, a run, some yoga. The quick way to get fit (fitness.ts).
 *
 * A set takes a few seconds, shown on the bar over the command line (trips.ts), and costs energy.
 * Three good sets are a workout; a couple more do a little, and then your muscles need a few hours.
 * Company and proper equipment both help. Each kind also practises a different stat.
 */
import { spendEnergy, type Ctx } from "./commands";
import { HOUR } from "./config";
import { train } from "./fitness";
import { showMenu } from "./menus";
import { varyLine } from "./narration";
import { strenuousNeedProblem } from "./need-pressure";
import { practice } from "./progression";
import { AreaState, Out, isAwake } from "./state";
import { stacksOf } from "./statuses";
import { ownTrip, startTrip } from "./trips";
import type { Ability, AreaDef, Entity } from "./types";

interface Exercise {
  id: string;
  label: string;
  /** What people type for it. */
  words: RegExp;
  stat: Ability;
  energy: number;
  /** Why it can't be done here, if it can't. */
  not?: (a: AreaDef) => string | undefined;
  start: string;
  room: string;
  done: string[];
}

const has = (a: AreaDef, words: RegExp): boolean => (a.scenery ?? []).some((x) => x.keywords.some((k) => words.test(k)));
/** Somewhere with things made for it. */
export const gymHere = (a: AreaDef): boolean => /\bgym\b/i.test(a.name) || has(a, /^(?:gym|treadmills?|exercise bikes?|weights|dumbbells|barbells?|punch(?:ing)? ?bag)$/i);
const OVERHEAD = /^(?:.* )?(?:bars?|beams?|rails?|railings?|branch(?:es)?|trees?|ladders?|scaffold(?:ing)?|pipes?|girders?|swings?|goalposts?)$/i;

export const EXERCISES: Exercise[] = [
  { id: "pushups", label: "Push-ups", words: /^(?:push|press)[- ]?ups?$/, stat: "str", energy: 10,
    start: "You get down on your hands and start counting.", room: "gets down and starts doing push-ups",
    done: ["Twenty, and then two more to prove something.", "The last three aren't pretty, but they count.", "You finish, and lie there a moment getting to know the floor."] },
  { id: "situps", label: "Sit-ups", words: /^(?:sit[- ]?ups?|crunch(?:es)?|planks?)$/, stat: "end", energy: 8,
    start: "You lie back, hook your feet under something and sit up. Again.", room: "starts doing sit-ups",
    done: ["Your stomach is on fire, in a good way.", "Thirty. You were sure there'd be fewer.", "You get to the end by lying to yourself about how many are left."] },
  { id: "squats", label: "Squats", words: /^(?:squats?|lunges?)$/, stat: "str", energy: 10,
    start: "Feet apart, back straight, and down.", room: "starts doing squats",
    done: ["Your legs shake all the way up, and hold.", "You finish the set and walk it off in a small circle.", "Your knees have something to say about it. You carry on over them."] },
  { id: "jacks", label: "Jumping jacks", words: /^(?:jumping[- ]jacks?|star[- ]jumps?|burpees?|skipping)$/, stat: "agi", energy: 10,
    start: "You feel silly for about four of them.", room: "starts doing jumping jacks",
    done: ["Your heart's going, and your hands are warm.", "You stop, breathing hard, and can't help grinning.", "By the end you've found the rhythm of it."] },
  { id: "pullups", label: "Pull-ups", words: /^(?:pull|chin)[- ]?ups?$/, stat: "str", energy: 12,
    not: (a) => (gymHere(a) || has(a, OVERHEAD) ? undefined : "There's nothing here to hang from."),
    start: "You jump, get a grip, and haul.", room: "starts doing pull-ups",
    done: ["Chin over, five times. The sixth is mostly wishing.", "You drop down with your forearms humming.", "You hang there for a bit afterwards, because letting go seems like effort."] },
  { id: "run", label: "Go for a run", words: /^(?:jog(?:ging)?|laps|run(?:ning)?|sprints?)$/, stat: "end", energy: 14,
    not: (a) => (a.outdoor || gymHere(a) ? undefined : "There isn't room to run in here."),
    start: "You set off at a jog, out and around and back.", room: "sets off at a jog",
    done: ["You come back in the end, scarlet and pleased.", "Somewhere on the second lap it stops hurting and starts being fun.", "You finish faster than you started, just to see if you could."] },
  { id: "boxing", label: "Shadow boxing", words: /^(?:shadow[- ]?box(?:ing)?|boxing)$/, stat: "agi", energy: 12,
    start: "You put your fists up and go looking for nobody in particular.", room: "starts throwing punches at the air",
    done: ["Nobody in particular takes a beating.", "Your shoulders burn, and your feet have started going where you want them.", "You drop your hands, blowing hard. You won, you think."] },
  { id: "yoga", label: "Yoga", words: /^(?:yoga|tai chi|stretches|stretching)$/, stat: "agi", energy: 5,
    start: "You reach up as far as you'll go, and then a bit further.", room: "starts working slowly through some stretches",
    done: ["Something in your back lets go that's been holding on for months.", "You wobble, and hold it, and stop wobbling.", "You come out of it an inch taller, or it feels that way."] },
];

/** "do twenty push-ups", "go for a run": as a command, or undefined if it isn't about exercise. */
export function asExercise(line: string): string | undefined {
  const q = line.trim().toLowerCase().replace(/[.!?]+$/, "");
  if (/^(?:exercise|work out|workout|do (?:some |a bit of )?(?:exercises?|calisthenics)|get some exercise)$/.test(q)) return "exercise";
  if (/^(?:go (?:for a |out for a )?(?:run|jog|running|jogging)|jog|run laps|(?:do|run) (?:some |a few )?(?:laps|sprints))$/.test(q)) return "exercise run";
  const m = /^(?:(?:do|practi[cs]e|exercise)\s+)(?:(?:some|a few|a set of|a|\d+|ten|twenty|thirty|fifty|a hundred)\s+)?(.+)$/.exec(q);
  // Said bare, only words that can't mean anything else: a plank is a piece of wood.
  const what = m?.[1] ?? (/^planks?$|^run/.test(q) ? "" : q), one = EXERCISES.find((x) => x.words.test(what));
  return one && `exercise ${one.id}`;
}

/** Sets their muscles haven't got over yet. */
function tired(s: AreaState, me: Entity, now: number): number {
  const w = me.player?.workout;
  return w ? Math.max(0, w.sets - (now - w.at) / (s.config.exercise.recoverHours * HOUR)) : 0;
}

/** 'exercise [kind]'. */
export function exercise(s: AreaState, me: Entity, args: string, ctx: Ctx, stopped: string | undefined): Out {
  const say = (text: string) => new Out().to(me.id, text);
  if (stopped) return say(stopped);
  const q = args.trim().toLowerCase(), cfg = s.config.exercise;
  const x = q ? EXERCISES.find((e) => e.id === q || e.words.test(q)) : undefined;
  if (!x) return say(showMenu(me, { title: q ? "That's not one you know. You could do:" : "What sort of exercise?", options: EXERCISES.filter((e) => !e.not?.(s.area)).map((e) => ({ label: e.label, cmd: `exercise ${e.id}` })) }));
  const no = x.not?.(s.area) ?? strenuousNeedProblem(s, me);
  if (no) return say(no);
  if (Math.ceil(tired(s, me, ctx.now)) >= cfg.sets.length) return say("Your arms and legs say no. You've done plenty for now; give them a few hours.");
  if ((me.needs?.energy ?? 100) < x.energy + s.config.energy.minToMove) return say("You're too tired to do yourself any good. Rest first.");
  if (me.conditions?.resting) { delete me.conditions.resting; s.touch(me); }
  if (ctx.trips !== "start") return finishExercise(s, me, x.id, ctx.now);
  if (!startTrip(s, me, { kind: "exercise", id: x.id }, cfg.setMs, ctx.realNow).fresh) return say("You're in the middle of it.");
  return say(x.start).room(`${me.name} ${x.room}.`, me.id);
}

/** A set done. */
export function finishExercise(s: AreaState, me: Entity, id: string, now: number): Out {
  const x = EXERCISES.find((e) => e.id === id), out = new Out(), cfg = s.config.exercise;
  if (!x || !me.player) return out;
  const before = tired(s, me, now), worth = cfg.sets[Math.ceil(before)] ?? 0;
  const mates = s.onlinePlayers().filter((p) => p.id !== me.id && isAwake(p, now) && (ownTrip(s, p)?.goal.kind === "exercise" || now - (p.player?.workout?.at ?? -Infinity) < HOUR / 4));
  spendEnergy(s, me, x.energy, out);
  out.to(me.id, varyLine(s, me, `exercise:${x.id}`, x.done) + (mates.length ? ` It's easier with ${mates[0]!.name} at it too.` : ""));
  me.player.workout = { sets: before + 1, at: now };
  train(s, me, cfg.gain * worth * (1 + (gymHere(s.area) ? cfg.gearBonus : 0) + Math.min(2, mates.length) * cfg.companyBonus)
    * (1 + stacksOf(me, "nourished", now) * s.config.diet.fitnessBonus), 100, now, out);
  practice(s, me, "athletics", now, out);
  // Which muscles: it counts toward what grows at the next level.
  if (worth) (me.statPractice ??= {})[x.stat] = Math.min(10_000, (me.statPractice?.[x.stat] ?? 0) + s.config.progression.successXp);
  if (worth < 1) out.to(me.id, "You've about had enough for now.");
  s.touch(me);
  return out;
}

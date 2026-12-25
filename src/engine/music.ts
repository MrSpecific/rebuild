/** Instrument performances and listener reactions. */
import { HOUR, MINUTE } from "./config";
import { barrierOn, mayPass } from "./building";
import { waiting } from "./deals";
import { ensureMind, exitsFor, feel, moveNpc, profileOf } from "./minds";
import { varyLine } from "./narration";
import { joinMusic } from "./music-company";
import { INSTRUMENT_PERFORMANCES, type InstrumentPerformance } from "./instruments";
import { attitudeOf, regard } from "./relationships";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { canSee, reveal } from "./stealth";
import { addStatus } from "./statuses";
import type { Entity, NpcBrain } from "./types";

// Choose a pair together: the performer and everyone listening hear the same performance.
export const HARMONICA_LINES = [
  ["You cup the harmonica in both hands and play a quiet tune, leaving room to breathe between phrases.", "{name} cups a harmonica in both hands and plays a quiet, unhurried tune."],
  ["You tap time with your heel, playing a brisk tune with a rough edge to the low notes.", "{name} plays a brisk tune on a harmonica, keeping time with one heel."],
  ["You begin softly, then let the tune gather strength before easing back to a gentle finish.", "{name}'s harmonica starts softly, grows fuller, then fades to a gentle finish."],
  ["One reed catches. You adjust your breath and carry the tune past it.", "A reed catches in {name}'s harmonica; a moment later, the tune carries on."],
  ["You play a slow tune with your hands loosely cupped. The notes have a warm, wavering sound.", "{name} plays a slow, wavering tune on a harmonica."],
  ["You try a few notes, find your breath, and settle into a steady rhythm.", "After a few tentative notes, {name} settles into a steady tune on a harmonica."],
  ["You keep the tune light and short, lifting the harmonica away for a breath at the end.", "{name} plays a short, light tune, then lowers the harmonica."],
  ["You open and close your hands around the harmonica, letting its thin sound swell and soften.", "{name} shapes the harmonica's sound with cupped hands, making it swell and soften."],
  ["You play softly enough to hear your own breathing between the notes.", "{name} plays a very soft tune on a harmonica, pausing between phrases."],
  ["You give the tune a little bounce, rocking on your heels as you play.", "{name} rocks on their heels while playing a jaunty tune on a harmonica."],
  ["You linger over the end of a quiet tune, then take the harmonica from your lips.", "{name} lets the last notes of a quiet harmonica tune trail away."],
  ["You take an easy breath and play straight through, keeping the notes clear to the finish.", "{name} plays a clear, steady tune on a harmonica."],
  ["You start with a few low notes, then lift the tune into the harmonica's brighter range.", "{name} starts low on the harmonica, then carries the tune into brighter notes."],
  ["You repeat a short phrase, changing the ending each time until you find one you like.", "{name} tries a few different endings to a short harmonica phrase."],
  ["You draw out a note and bend it down a little before carrying on.", "{name} bends a long harmonica note downward, then continues the tune."],
  ["You play without cupping your hands around the harmonica. The sound comes out thin and clear.", "{name} plays a thin, clear harmonica tune with their hands open."],
  ["You get ahead of your breath and stop for a moment. The second attempt comes more easily.", "{name} stops partway through a harmonica tune to breathe, then starts again."],
  ["You let a low note hum beneath the tune, feeling the vibration against your lips.", "A low note hums beneath {name}'s harmonica tune."],
  ["You play a few quick phrases, then slow down for the last one.", "{name} plays a quick harmonica tune with a slower finish."],
  ["You lower the harmonica, think for a moment, and raise it again to try a different tune.", "{name} pauses with the harmonica lowered, then begins a different tune."],
] as const;

export const PLAYABLE_INSTRUMENTS: Record<string, InstrumentPerformance> = {
  harmonica: { label: "harmonica", verbs: ["blow"], lines: HARMONICA_LINES },
  ...INSTRUMENT_PERFORMANCES,
};
export const PLAYABLE_INSTRUMENT_IDS = Object.keys(PLAYABLE_INSTRUMENTS);

const REACTIONS = {
  enjoys: [
    "taps a finger in time with the music.",
    "listens through to the end, then gives {player} a small nod.",
    "smiles as the {instrument} starts up.",
    'says, "That was good to hear. Thank you."',
    "relaxes a little while {player} plays.",
    "keeps time with one foot, almost without noticing.",
    'waits until the end to say, "Go on. I was enjoying that."',
    "stops what they are doing to listen to the {instrument}.",
    "taps along on their knee, missing a beat and smiling at themselves.",
    'says, "Haven\'t heard someone play one of those in a while."',
    "hums along for a few notes, then falls quiet to listen.",
    'gives {player} a nod. "I could listen to another."',
  ],
  indifferent: [
    "glances at the {instrument}, then turns back to what they were doing.",
    "listens for a moment without much reaction.",
    "looks up briefly when {player} starts playing, then goes back to their work.",
    "gives {player} a brief nod and leaves it at that.",
    "watches {player}'s hands for a moment, then looks away.",
    "carries on with their work, occasionally glancing toward the {instrument}.",
    "notices when the music stops but says nothing.",
    "listens to the opening, then lets their attention wander.",
  ],
  quiet: [
    'says, "A little quieter, please."',
    "rubs their forehead as the music carries on.",
    'says, "I could use some quiet just now."',
    "waits for a pause, then asks {player} to keep it down.",
    'says, "Sorry. I\'m trying to concentrate."',
    'glances at the {instrument}. "Could you give it a rest for a bit?"',
    "closes their eyes for a moment and asks for some quiet.",
    'waits for {player} to finish. "That\'s enough for me, thanks."',
  ],
  leaving: [
    "looks for somewhere quieter to spend a while.",
    'says, "I think I\'ll find a quieter spot."',
    "glances toward the way out as the {instrument} starts up.",
    "turns toward the exit, away from the music.",
    'says, "Carry on. I need a bit of quiet."',
    "waits for a break in the music before heading out.",
    'nods toward the {instrument}. "I\'ll leave you to it."',
    "shakes their head at the noise and makes for the way out.",
  ],
} as const;

/** Stable across saves, unrelated to faction or nationality, and independent of game RNG. */
export function musicTaste(npc: Entity): NonNullable<NpcBrain["musicTaste"]> {
  if (npc.npc?.musicTaste) return npc.npc.musicTaste;
  let seed = 2166136261;
  for (const char of npc.id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const interest = (seed % 100) / 100 + (profileOf(npc).personality.sociability - 0.5) * 0.4;
  return interest < 0.25 ? "quiet" : interest >= 0.55 ? "enjoys" : "indifferent";
}

export function playHarmonica(s: AreaState, me: Entity, now: number, cooldownHours: number): Out {
  return playInstrument(s, me, "harmonica", now, cooldownHours);
}

export function playInstrument(s: AreaState, me: Entity, id: string, now: number, cooldownHours: number): Out {
  const instrument = PLAYABLE_INSTRUMENTS[id];
  if (!instrument) return new Out();
  reveal(s, me);
  const line = varyLine(s, me, `gear:${id}`, instrument.lines.map(([self]) => self));
  const pair = instrument.lines.find(([self]) => self === line)!;
  const out = new Out().to(me.id, line).room(pair[1].replace("{name}", () => me.name), me.id);
  const last = me.attrs?.playedAt as number | undefined;
  if (last !== undefined && now - last < cooldownHours * HOUR) return out;
  (me.attrs ??= {}).playedAt = now;
  s.touch(me);
  const here = s.here();
  let joined = false;
  for (const listener of here) {
    if (!isAlive(listener) || !isAwake(listener, now) || listener.conditions?.resting === "sleep" ||
      out.transfers.some((x) => x.entity === listener.id)) continue;
    if (listener.kind === "player") {
      if (listener.player?.online) addStatus(s, listener, "heartened", now, out);
      continue;
    }
    const npc = listener.npc;
    if (!npc || ["prey", "predator", "livestock"].includes(npc.role ?? "") || listener.conditions?.bound ||
      listener.attrs?.target || attitudeOf(listener, me, now) === "hostile" || !canSee(s, me, listener, now) ||
      here.some((other) => isAlive(other) && isAwake(other, now) && other.attrs?.target === listener.id)) continue;
    const mind = ensureMind(s, listener, now);
    if (["flee", "hunt"].includes(mind.goal?.kind ?? "")) continue;
    // A second performer cannot repeatedly boost or drive away the same listener.
    const heard = listener.attrs?.musicHeardAt as number | undefined;
    if (heard !== undefined && now - heard < cooldownHours * HOUR) continue;
    (listener.attrs ??= {}).musicHeardAt = now;
    s.touch(listener);
    const taste = musicTaste(listener);
    const reaction = taste === "quiet" || mind.mood < -35 ? "quiet"
      : taste === "enjoys" || attitudeOf(listener, me, now) === "friendly" ? "enjoys" : "indifferent";
    const company = !joined && reaction === "enjoys" ? joinMusic(s, listener, me, now, PLAYABLE_INSTRUMENTS) : undefined;
    if (reaction === "enjoys") {
      feel(s, listener, 8, company ? `joined in while ${me.name} played the ${instrument.label}` : `${me.name} played some welcome music`, now);
      regard(s, listener, me, `enjoyed ${me.name}'s ${instrument.label} playing`, 3, now);
    } else if (reaction === "quiet") feel(s, listener, -3, `wanted quiet while ${me.name} played`, now);
    if (company) {
      joined = true;
      mind.boredom = Math.max(0, mind.boredom - 8);
      const text = `${capitalize(listener.name)} ${company.text}`;
      out.room(text);
      out.event({ type: "emote", at: now, actor: listener.id, target: me.id, text,
        data: { action: "join_music", mode: company.instrument ? "instrument" : "sing", instrument: company.instrument?.template } });
      continue;
    }

    const goal = mind.goal;
    const canLeave = reaction === "quiet" && profileOf(listener).roams && !npc.owner && !waiting(listener, now) &&
      !["follow", "patrol", "go_home"].includes(goal?.kind ?? "") && !(goal?.until && goal.until > now) &&
      now - (mind.movedAt ?? -Infinity) >= s.config.minds.minStayMinutes * MINUTE;
    const exits = canLeave ? exitsFor(s, listener).filter((exit) => {
      const barrier = barrierOn(s, exit);
      const trail = mind.trail ?? [];
      return (!barrier || mayPass(s, listener, barrier.b)) &&
        (trail.length < s.config.minds.maxTrail || exit.to === trail[trail.length - 1]);
    }) : [];
    const exit = exits.length ? s.rng.pick(exits) : undefined;
    const response = varyLine(s, listener, `music:${exit ? "leaving" : reaction}`, REACTIONS[exit ? "leaving" : reaction]);
    out.room(`${capitalize(listener.name)} ${response.replaceAll("{player}", () => me.name).replaceAll("{instrument}", () => instrument.label)}`);
    if (exit) out.merge(moveNpc(s, listener, exit, now, "leaves"));
  }
  return out;
}

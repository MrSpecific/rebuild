/** Small, occasional contributions to somebody else's performance. */
import { waiting } from "./deals";
import type { InstrumentPerformance } from "./instruments";
import { profileOf } from "./minds";
import { varyLine } from "./narration";
import { attitudeOf } from "./relationships";
import { roofed } from "./shelter";
import { AreaState, isAlive, isAwake } from "./state";
import { concealed } from "./stealth";
import type { Entity } from "./types";

const SINGING = {
  reserved: [
    "sings a few words under their breath, barely louder than the music.",
    "joins in softly for a phrase, then leaves the rest to {player}.",
    "tries a quiet harmony and stays with it for a little while.",
    "sings along so quietly that the words are hard to catch.",
  ],
  outgoing: [
    "picks up the tune and sings along for a few lines.",
    "adds a low harmony, keeping their voice beneath {player}'s playing.",
    "sings a little of the refrain, then smiles and lets {player} carry on.",
    "joins in for a verse, easing off when the music grows softer.",
  ],
} as const;

const ACCOMPANIMENT: Record<string, readonly string[]> = {
  harmonica: ["adds a few low harmonica notes beneath the tune.", "waits for a gap, then answers with a short phrase on their harmonica.", "joins in softly on the harmonica, leaving plenty of room for {player}."],
  acoustic_guitar: ["adds a few quiet guitar chords beneath {player}'s tune.", "brushes the guitar strings lightly, keeping time with {player}.", "picks a simple guitar accompaniment and stays in the background."],
  banjo: ["joins in with a little soft banjo picking.", "keeps a quiet accompaniment going on the banjo.", "picks a few banjo notes between {player}'s phrases."],
  fiddle: ["brings in the fiddle softly beneath the tune.", "adds a low fiddle harmony for a few phrases.", "waits for an opening, then joins in with a short fiddle phrase."],
  mandolin: ["adds a few light mandolin chords.", "picks a quiet accompaniment on the mandolin.", "joins in on the mandolin, keeping their strokes small and light."],
  tin_whistle: ["answers a phrase with a few soft notes on the tin whistle.", "joins in briefly on the whistle, then lets {player} take the tune again.", "plays a quiet whistle phrase alongside {player}."],
  concertina: ["adds a soft concertina chord beneath the tune.", "joins in on the concertina with small movements of the bellows.", "keeps a quiet concertina accompaniment beneath {player}'s playing."],
  tambourine: ["taps along lightly on the tambourine.", "adds a faint tambourine rattle to the rhythm.", "keeps time on the tambourine with one fingertip."],
  hand_drum: ["adds a few soft taps on the hand drum.", "keeps time near the rim of the hand drum.", "joins in on the hand drum, muffling it with one palm."],
};

/** Called only for an appreciative, visible listener whose shared music cooldown is ready. */
export function musicCompanyChance(s: AreaState, npc: Entity, player: Entity, now: number, hasInstrument: boolean): number {
  const mind = npc.npc?.mind;
  if (!mind || mind.fear >= 35 || mind.hunger >= 80 || mind.mood < -10 ||
    (npc.stats && npc.stats.hp < npc.stats.maxHp * 0.5) ||
    (npc.conditions?.stunnedUntil ?? 0) > now || concealed(s, npc, now) || waiting(npc, now)) return 0;
  const goal = mind.goal;
  if (goal && !["idle", "rest", "socialize", "follow"].includes(goal.kind)) return 0;
  if (goal?.until && goal.until > now && !["rest", "socialize"].includes(goal.kind)) return 0;
  if (npc.npc?.role === "guard" && !["rest", "socialize"].includes(goal?.kind ?? "")) return 0;
  if (s.area.musicSetting === "quiet" || (s.fire && s.fire.until > now) ||
    (s.area.outdoor && !roofed(s) && s.weather?.condition === "storm")) return 0;
  const people = s.here().filter(e => isAlive(e) && (e.kind === "player" || (e.npc && !["prey", "predator", "livestock"].includes(e.npc.role ?? ""))));
  if (people.some(e => e.conditions?.resting === "sleep" || !isAwake(e, now) ||
    e.attrs?.target || (e.npc && attitudeOf(e, player, now) === "hostile"))) return 0;
  const p = profileOf(npc).personality;
  const friends = attitudeOf(npc, player, now) === "friendly";
  // Very private people may join a friend, but do not perform for strangers.
  if (p.sociability < 0.25 && !friends) return 0;
  let chance = 0.02 + p.sociability * 0.14 + (hasInstrument ? 0.05 : 0) + (friends ? 0.04 : 0);
  if (npc.npc?.persona?.likes.includes("music")) chance += 0.05;
  if (npc.npc?.persona?.dislikes.includes("noise")) chance -= 0.06;
  chance += s.area.safe ? 0.04 : -0.08;
  if (s.area.musicSetting === "social") chance += 0.06;
  if (s.here().some(e => e.template === "campfire" && e.attrs?.fire)) chance += 0.04;
  chance += Math.max(0, mind.mood) / 2000;
  return Math.max(0, Math.min(0.35, chance));
}

export function joinMusic(s: AreaState, npc: Entity, player: Entity, now: number, instruments: Record<string, InstrumentPerformance>): { text: string; instrument?: Entity } | undefined {
  // Personal possessions only: never shop stock, room fixtures or another person's instrument.
  const instrument = s.held(npc.id).find(e => instruments[e.template ?? ""] && (e.durability ?? 100) > 0 &&
    (e.loc.in === npc.id || !s.get(e.loc.in)?.container?.closed));
  const chance = musicCompanyChance(s, npc, player, now, !!instrument);
  if (!chance) return;
  // Separate from combat/loot randomness; the existing saved listener cooldown prevents rerolls.
  let seed = 2166136261;
  for (const char of `${npc.id}:${player.id}:music-company:${now}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  if ((seed % 10000) / 10000 >= chance) return;
  const voice = profileOf(npc).personality.sociability < 0.65 || npc.npc?.persona?.speech === "terse" ? "reserved" : "outgoing";
  const lines = instrument ? ACCOMPANIMENT[instrument.template!] ?? ["joins in softly on their {instrument}."] : SINGING[voice];
  const text = varyLine(s, npc, `music:join:${instrument?.template ?? voice}`, lines)
    .replaceAll("{player}", () => player.name)
    .replaceAll("{instrument}", () => instruments[instrument?.template ?? ""]?.label ?? "instrument");
  return { text, instrument };
}

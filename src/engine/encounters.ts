/** Small, factual memories of witnessed encounters. Prose never supplies missing event facts. */
import { HOUR, MINUTE } from "./config";
import { factionOf } from "./factions";
import { lightNow } from "./light";
import { plainly } from "./naming";
import { ambientLines } from "./narration";
import { attitudeOf, moralsOf } from "./relationships";
import { whenWords } from "./sightings";
import { canSee } from "./stealth";
import { capitalize, isAlive, isAwake, type AreaState, type Out } from "./state";
import { prosePick, surfaceScene, type SurfaceScene } from "./surfaces";
import type { Entity, GameEvent } from "./types";

export interface EncounterPerson { id: string; name: string; player: boolean }
export interface EncounterSubject { id: string; name: string; animal: boolean; aggressive: boolean; faction?: string; owner?: string }
export interface EncounterMemory {
  id: string; at: number; area: string; place: string; kind: "kill" | "knockout" | "butcher" | "skin";
  subject: EncounterSubject; actor: EncounterPerson; players: string[]; foughtWith: string[];
  participated: boolean; foughtBack: boolean; hurt: boolean; threat: boolean; ally: boolean;
  surface: SurfaceScene; weather?: string; meat?: number; fresh?: boolean;
  saidTo: string[]; exchanged?: boolean;
}
interface SeenBlow { at: number; actor: EncounterPerson; target: EncounterPerson; hit: boolean }
const LIFE = 48 * HOUR, LIMIT = 8;
const person = (e: Entity): EncounterPerson => ({ id: e.id, name: e.name, player: !!e.player });
const human = (e: Entity) => !!e.npc && ["survivor", "guard", "trader", "raider"].includes(e.npc.role ?? "");
const blows = (npc: Entity) => (npc.attrs?.seenBlows as SeenBlow[] | undefined) ?? [];
export function encountersOf(npc: Entity, now: number): EncounterMemory[] {
  return ((npc.attrs?.encounters as EncounterMemory[] | undefined) ?? []).filter(m => now >= m.at && now - m.at <= LIFE);
}
const the = (name: string) => name.replace(/^(?:a|an)\s+/i, "the ");

/** Capture before memories or corpse cleanup can erase who actually did what. */
export function recordEncounters(s: AreaState, events: readonly GameEvent[], now: number): void {
  if (!events.some(e => ["attack", "miss", "death", "knockout", "craft"].includes(e.type)) || lightNow(s, now).level === "dark") return;
  const deaths = new Map(events.filter(e => e.type === "death").map(e => [e.target, e]));
  const witnesses = s.here().filter(e => human(e) && isAlive(e) && isAwake(e, now) && e.conditions?.resting !== "sleep" && !e.attrs?.afar);
  for (const event of events) {
    const actorDeath = deaths.get(event.actor);
    const actor = s.get(event.actor) ?? s.get(actorDeath?.data?.corpse as string | undefined);
    const deadActor = actorDeath?.data?.subject as EncounterSubject | undefined;
    const death = deaths.get(event.target);
    const target = s.get(event.target) ?? s.get(death?.data?.corpse as string | undefined);
    if (!actor || actor.loc.area !== s.area.id || actor.attrs?.afar) continue;
    if (["attack", "miss"].includes(event.type) && target) {
      for (const npc of witnesses) {
        if (npc.id !== actor.id && !canSee(s, npc, actor, now) || npc.id !== event.target && !canSee(s, npc, target, now)) continue;
        const subject = death?.data?.subject as EncounterSubject | undefined;
        const b = subject ? { id: subject.id, name: subject.name, player: false } : person(target);
        const seen = blows(npc).filter(x => event.at >= x.at && event.at - x.at <= 10 * MINUTE);
        (npc.attrs ??= {}).seenBlows = [...seen, { at: event.at, actor: deadActor ? { id: deadActor.id, name: deadActor.name, player: false } : person(actor), target: b, hit: event.type === "attack" }].slice(-24);
        s.touch(npc);
      }
      continue;
    }
    const kind = event.type === "death" && event.data?.cause === "killed" ? "kill"
      : event.type === "knockout" ? "knockout"
      : event.type === "craft" && ["butcher", "skin"].includes(String(event.data?.action)) ? event.data!.action as "butcher" | "skin" : undefined;
    if (!kind || deadActor) continue;
    const subject = event.data?.subject as EncounterSubject | undefined;
    if (!subject) continue; // Older events lacking facts never get reconstructed from prose.
    const corpse = kind === "kill" ? s.get(event.data?.corpse as string | undefined) : undefined;
    const participants = (event.data?.participants as EncounterPerson[] | undefined) ?? [person(actor)];
    for (const npc of witnesses) {
      if (kind === "kill" && Array.isArray(event.data?.witnesses) && !event.data.witnesses.includes(npc.id) && npc.id !== actor.id) continue;
      if (npc.id !== actor.id && !canSee(s, npc, actor, now) || (corpse ?? target) && !canSee(s, npc, (corpse ?? target)!, now)) continue;
      const recent = blows(npc).filter(b => event.at >= b.at && event.at - b.at <= 10 * MINUTE && (b.actor.id === subject.id || b.target.id === subject.id));
      const players = [...new Set([...participants.filter(p => p.player).map(p => p.id), ...(actor.player ? [actor.id] : []),
        ...recent.filter(b => b.actor.id === subject.id && b.target.player).map(b => b.target.id)])];
      if (!players.length) continue;
      const id = `${kind}:${subject.id}:${event.at}`;
      const memories = encountersOf(npc, now);
      if (memories.some(m => m.id === id)) continue;
      const mine = factionOf(npc)?.id;
      const memory: EncounterMemory = {
        id, at: event.at, area: s.area.id, place: s.area.name, kind, subject: { ...subject }, actor: person(actor), players,
        foughtWith: participants.filter(p => p.player && (p.id === actor.id || recent.some(b => b.actor.id === p.id))).map(p => p.id),
        participated: participants.some(p => p.id === npc.id),
        foughtBack: recent.some(b => b.actor.id === subject.id), hurt: recent.some(b => b.actor.id === subject.id && b.target.id === npc.id && b.hit),
        threat: subject.aggressive,
        ally: !!mine && mine === subject.faction || subject.owner === npc.name,
        surface: surfaceScene(s), weather: s.weather?.condition, saidTo: [],
        ...(kind === "butcher" || kind === "skin" ? { meat: Number((event.data?.yielded as Record<string, number> | undefined)?.raw_meat ?? 0), fresh: !!event.data?.fresh } : {}),
      };
      (npc.attrs ??= {}).encounters = [...memories, memory].slice(-LIMIT);
      s.touch(npc);
    }
  }
}

/** Where, when and in what weather. Standing on the spot, nobody names it. */
function details(memory: EncounterMemory, here: boolean, now?: number): string[] {
  const s = memory.surface, at = here ? "" : ` at ${memory.place}`;
  const when = now === undefined || now - memory.at < 2 * HOUR ? "" : ` ${whenWords(memory.at, now)}`;
  const lines = here ? [`That was right here${when}.`, ...(when ? [`It happened here${when}.`] : [])] : [`That was at ${memory.place}${when}.`, `It happened over at ${memory.place}${when}.`];
  if (s.snow) lines.push(`There was snow on the ground${at}.`);
  else if (s.base === "grass") lines.push(here ? "It was out there in the grass." : `It happened out in the grass at ${memory.place}.`);
  else if (s.base === "dirt" && s.wet) lines.push(`It was all mud${at}.`);
  if (s.exposed && ["rain", "storm", "drizzle"].includes(memory.weather ?? "")) lines.push(`It was raining${at} when it happened.`);
  if (s.exposed && memory.weather === "snow") lines.push(`It was snowing${at} when it happened.`);
  return lines;
}

/** Assemble an observation, personal involvement and local detail; each part needs its own evidence. */
export function encounterLines(npc: Entity, m: EncounterMemory, listener?: Entity, now?: number): string[] {
  const it = m.subject.animal ? "it" : "them", It = m.subject.animal ? "It" : "They";
  const subject = the(plainly(m.subject.name)), actor = m.actor.id === npc.id ? "I" : m.actor.id === listener?.id ? "You" : capitalize(m.actor.name);
  const actorInSentence = m.actor.id === npc.id ? "I" : m.actor.id === listener?.id ? "you" : m.actor.name;
  const alongside = !!listener && m.foughtWith.includes(listener.id);
  const carved = m.kind === "skin" || m.kind === "butcher";
  const openings = carved ? [
    `${actor} ${m.kind === "skin" ? "skinned" : "butchered"} ${subject}.`,
    m.actor.id === npc.id ? `I worked on ${subject}.` : `I saw ${actorInSentence} working on ${subject}.`,
  ] : m.kind === "knockout" ? [
    `${actor} knocked ${subject} out.${m.ally ? " That was one of ours." : m.threat ? " That was the end of it." : ""}`,
    `${capitalize(subject)} went down unconscious when ${actorInSentence} struck.${m.foughtBack ? ` I'd seen ${it} fighting back.` : ""}`,
  ] : m.ally ? [
    `${subject[0]!.toUpperCase() + subject.slice(1)} was one of ours. I saw what happened.`,
    `I knew which side ${subject} was on. I'm not going to cheer about that death.`,
  ] : m.subject.animal ? m.foughtBack ? [
    `${capitalize(subject)} fought back before ${actorInSentence} brought it down.`,
    `${capitalize(subject)} had some fight in it. I saw it fighting back.`,
  ] : [`${actor} brought down ${subject}.`, m.actor.id === npc.id ? `I brought down ${subject}.` : `I saw ${actorInSentence} take ${subject}.`] : m.threat ? [
    `Good thing ${actorInSentence} stopped ${subject}.`,
    `${capitalize(subject)} is dead. ${actor} finished that fight.`,
  ] : [`I saw ${subject} die. ${actor} landed the last blow.`, `${actor} killed ${subject}. I'm still taking that in.`];
  const personal = carved ? m.meat ? [
    `${m.meat} piece${m.meat === 1 ? "" : "s"} of meat came off that carcass.`,
    `${actor} got meat out of it${m.fresh ? " while it was still fresh" : ""}.`,
  ] : [m.kind === "skin" ? `${actor} worked the carcass for what it had left.` : `There wasn't any meat in what ${actorInSentence} took.`]
    : m.ally ? ["Don't ask me to celebrate it."] : m.hurt ? [`${It} landed a blow on me before ${it === "it" ? "it" : "they"} went down.`, "I was on the receiving end of that fight too."]
      : m.participated ? alongside ? ["I was fighting alongside you.", "I attacked it too."] : ["I was in that fight too."]
      : m.subject.animal && !m.foughtBack ? ["I didn't see it fight back."] : ["I watched it happen."];
  const tone = moralsOf(npc);
  if (m.kind === "kill" && !m.ally && !m.subject.animal && !m.threat && tone === "peaceful") personal.push("I'd rather not see another killing.");
  return [0, 1, 2].map(i => [prosePick(`${npc.id}:${m.id}:open:${i}`, openings),
    ...(i !== 1 ? [prosePick(`${npc.id}:${m.id}:part:${i}`, personal)] : []),
    ...(i !== 0 ? [prosePick(`${npc.id}:${m.id}:place:${i}`, details(m, npc.loc.area === m.area, now))] : [])].join(" "));
}

export function encounterPoint(s: AreaState, npc: Entity, player: Entity, now: number, kind?: EncounterMemory["kind"] | "combat") {
  const m = encountersOf(npc, now).filter(m => m.players.includes(player.id) && (!kind || (kind === "combat" ? m.kind === "kill" || m.kind === "knockout" : m.kind === kind))).at(-1);
  return m && { intent: `pt:encounter:${m.id}`, text: m.kind === "kill" || m.kind === "knockout" ? `What did you make of the fight with ${the(plainly(m.subject.name))}?` : `About ${the(plainly(m.subject.name))} ${m.actor.id === player.id ? "I" : m.actor.name} ${m.kind === "skin" ? "skinned" : "butchered"}...`,
    says: encounterLines(npc, m, player, now), now: true, weight: m.participated ? 134 : 121 };
}

export function noteEncounterHeard(s: AreaState, npc: Entity, player: Entity, intent: string): void {
  const m = ((npc.attrs?.encounters as EncounterMemory[] | undefined) ?? []).find(m => `pt:encounter:${m.id}` === intent);
  if (m && !m.saidTo.includes(player.id)) { m.saidTo = [...m.saidTo, player.id].slice(-24); s.touch(npc); }
}

export function encounterOpening(s: AreaState, npc: Entity, player: Entity, now: number): string | undefined {
  const m = encountersOf(npc, now).filter(m => m.players.includes(player.id) && !m.saidTo.includes(player.id)).at(-1);
  if (!m) return;
  noteEncounterHeard(s, npc, player, `pt:encounter:${m.id}`);
  return prosePick(`${npc.id}:${m.id}:greeting`, encounterLines(npc, m, player, now));
}

/** Optional reactions share the room's existing cooldown and idle taper. At most one line per pass. */
export function reactToEncounters(s: AreaState, now: number, realNow: number, out: Out): void {
  if (!s.config.minds.enabled) return;
  for (const npc of s.here()) {
    if (!human(npc) || !npc.npc?.mind || !isAlive(npc) || !isAwake(npc, now) || npc.conditions?.resting === "sleep" || npc.conditions?.bound) continue;
    const target = s.get(npc.attrs?.target as string | undefined);
    if (target && isAlive(target)) continue;
    for (const m of encountersOf(npc, now).slice().reverse()) {
      if (now - m.at > 30 * MINUTE || m.area !== s.area.id) continue;
      // A fixed prose roll means retries cannot turn an unlikely comment into a certainty.
      if (prosePick(`${npc.id}:${m.id}:chance`, Array.from({ length: 100 }, (_, i) => i)) >= (m.participated ? 85 : 35)) continue;
      const player = s.onlinePlayers().find(p => m.players.includes(p.id) && !m.saidTo.includes(p.id) && !p.attrs?.afar
        && !s.get(p.player?.combatTarget?.id) && canSee(s, npc, p, now) && canSee(s, p, npc, now) && attitudeOf(npc, p, now) !== "hostile");
      if (!player) continue;
      const words = prosePick(`${npc.id}:${m.id}:reaction`, encounterLines(npc, m, player, now));
      const line = ambientLines(s, [npc], [{ key: `encounter:${m.id}`, text: `${capitalize(npc.name)} says to ${player.name}, "${words}"` }], realNow, player);
      if (!line) continue;
      noteEncounterHeard(s, npc, player, `pt:encounter:${m.id}`);
      out.room(line);
      return;
    }
  }
}

/** The second speaker only claims to have seen it when they hold the same first-hand memory. */
export function encounterExchange(s: AreaState, one: Entity, two: Entity, now: number, realNow: number): string | undefined {
  const m = encountersOf(one, now).filter(m => !m.exchanged).at(-1);
  if (!m) return;
  const shared = encountersOf(two, now).find(x => x.id === m.id);
  const first = prosePick(`${one.id}:${m.id}:exchange`, encounterLines(one, m, undefined, now));
  const here = m.area === s.area.id;
  const response = prosePick(`${two.id}:${m.id}:response`, shared ? shared.participated ? ["I was in it too. I haven't forgotten.", "I know. I was next to you."] : ["I saw it too.", "I was watching. I saw the same."]
    : [here ? "That was here? I must have missed it." : `That happened at ${m.place}?`, "I hadn't heard about that.", ...(m.ally ? ["I'm sorry. Did you know them well?"] : m.hurt ? ["Are you all right?"] : m.subject.animal ? [] : ["Was anybody else hurt?"])]);
  const text = `${capitalize(one.name)}: "${first}"\n${capitalize(two.name)}: "${response}"`;
  const line = ambientLines(s, [one, two], [{ key: `encounter:${m.id}`, text }], realNow);
  if (line) { m.exchanged = true; s.touch(one); if (shared) { shared.exchanged = true; s.touch(two); } }
  return line;
}

/**
 * What people are up to, by the hour. An NPC's `day` lists parts of its day; whichever covers the
 * hour is shown after its name in a room ("Edith Varga is here, sorting letters by the last of the
 * light") and when somebody looks at it. It drops out when something else has their attention: a
 * fight, a wound, a rope, or being a long way from home.
 *
 * Read from the template, so people already living in a saved world have a day too.
 */
import { TEMPLATES } from "./content";
import { dayCycle } from "./daylight";
import { npcActivity } from "./npc-activity";
import { isAlive, isAwake, type AreaState } from "./state";
import type { Entity, RoutinePart } from "./types";

const DAY_MS = 24 * 3_600_000;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Whether an hour falls in a part of the day; 21 to 5 runs through midnight. */
export function covers(part: Pick<RoutinePart, "from" | "to">, hour: number): boolean {
  return part.from <= part.to ? hour >= part.from && hour < part.to : hour >= part.from || hour < part.to;
}

/** Stopped at the side of a road, nobody has customers. */
const ON_THE_ROAD: RoutinePart[] = [
  { from: 6, to: 20, doing: ["sitting on a pack with one boot off", "eating something out of a twist of paper", "re-tying a bundle that has come loose", "rubbing the life back into both feet", "looking back the way they came", "mending a strap with a bit of wire"] },
  { from: 20, to: 6, doing: ["sitting up, wrapped in everything they own", "making a small supper last", "listening to the road"] },
];

/** "sorting letters by the last of the light", or nothing if their mind is elsewhere. */
export function pastime(s: AreaState, npc: Entity, now: number): string | undefined {
  const st = npc.npc?.mind?.stand;
  if (st?.as === "hide" && isAlive(npc) && isAwake(npc, now)) return st.behind ? `keeping down behind ${st.behind}` : "keeping well out of it";
  if (st) return undefined;
  const activity = npcActivity(s, npc, now);
  if (activity) return activity.doing;
  const usual = TEMPLATES[npc.template ?? ""]?.npc?.day, day = usual && s.area.journeyStop ? ON_THE_ROAD : usual;
  if (!day || !npc.npc || npc.npc.owner || !isAlive(npc) || !isAwake(npc, now)) return undefined;
  if (npc.conditions?.bound || npc.conditions?.resting || (npc.conditions?.stunnedUntil ?? 0) > now) return undefined;
  if (npc.stats && npc.stats.hp / npc.stats.maxHp < 0.75) return undefined;
  if (s.fire && s.fire.until > now) return undefined;
  const mind = npc.npc.mind;
  if (mind && (mind.fear > 30 || (mind.home && mind.home !== s.area.id))) return undefined;
  // In a fight, either end of it.
  const target = s.get(npc.attrs?.target as string | undefined);
  if (target && isAlive(target) && target.loc.area === s.area.id) return undefined;
  if (s.here().some((e) => e.attrs?.target === npc.id && isAlive(e))) return undefined;
  const { hour } = dayCycle(now);
  const at = day.findIndex((part) => covers(part, hour));
  if (at < 0) return undefined;
  const doing = day[at]!.doing;
  // The same all through that part of the day, and maybe something else tomorrow.
  return doing[hash(`${npc.id}:${at}:${Math.floor(now / DAY_MS)}`) % doing.length];
}

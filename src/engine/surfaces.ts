/** Local evidence before broad terrain hints; an unknown outdoor surface is simply ground. */
import { coverOf } from "./shelter";
import type { AreaState } from "./state";
import type { AreaDef } from "./types";

export type GroundSurface = "grass" | "dirt" | "leaves" | "sand" | "gravel" | "stone" | "boards" | "pavement" | "floor" | "ground";
export function baseSurface(area: AreaDef): GroundSurface {
  if (area.surface) return area.surface;
  const name = area.name.toLowerCase(), desc = area.desc.toLowerCase();
  if (!area.outdoor) return /\b(?:wooden|plank|timber) floor|floorboards/.test(desc) ? "boards" : "floor";
  if (/\b(meadow|pasture|lawn|grassland)\b/.test(name)) return "grass";
  if (/\b(beach|sandbar|dunes?)\b/.test(name)) return "sand";
  if (/\b(boardwalk|wooden dock)\b/.test(name)) return "boards";
  if (/\b(forest|woods|grove)\b/.test(name)) return "leaves";
  if (/\b(street|avenue|boulevard|highway|freeway|intersection|parking lot)\b/.test(name)) return "pavement";
  if (/\b(gravel|rail ballast)\b/.test(desc)) return "gravel";
  if (/\b(cobblestones?|bare rock|stone paving|rocky ledge)\b/.test(desc)) return "stone";
  if (/\b(plank decking|wooden platform|timber deck|boardwalk)\b/.test(desc)) return "boards";
  if (/\b(paved|asphalt|pavement|concrete (?:path|yard|slab|floor))\b/.test(desc)) return "pavement";
  if (/\b(meadow|grass|grassy|pasture|lawn)\b/.test(desc)) return "grass";
  if (/\b(leaf litter|forest floor|fallen leaves|pine needles)\b/.test(desc)) return "leaves";
  if (/\b(sand|sandy)\b/.test(desc)) return "sand";
  if (/\b(dirt|earth|soil|mud|unpaved)\b/.test(desc)) return "dirt";
  if (area.tags?.includes("forest")) return "leaves";
  if (area.environment?.terrain === "mountains") return "stone";
  if (area.environment?.terrain === "wetlands") return "dirt";
  return "ground";
}

export interface SurfaceScene { base: GroundSurface; noun: string; on: string; snow: boolean; wet: boolean; exposed: boolean }
export function surfaceScene(s: AreaState): SurfaceScene {
  const base = baseSurface(s.area), exposed = coverOf(s.area) === "open";
  const snow = exposed && (s.ground?.snowCm ?? 0) >= 1;
  const wet = exposed && !snow && ((s.ground?.wetMm ?? 0) >= 2 || ["rain", "drizzle", "storm"].includes(s.weather?.condition ?? ""));
  const nouns: Record<GroundSurface, string> = { grass: "the grass", dirt: "the dirt", leaves: "the fallen leaves", sand: "the sand", gravel: "the gravel", stone: "the stone", boards: "the boards", pavement: "the pavement", floor: "the floor", ground: "the ground" };
  const noun = snow ? "the fallen snow" : wet && base === "dirt" ? "the mud" : nouns[base];
  return { base, noun, on: `${!snow && ["grass", "dirt", "sand", "leaves", "gravel"].includes(base) ? "in" : "on"} ${noun}`, snow, wet, exposed };
}

/** A prose-only stable selector: rereading a scene does not roll the combat dice. */
export function prosePick<T>(seed: string, choices: readonly T[]): T {
  let n = 2166136261;
  for (const c of seed) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0;
  return choices[n % choices.length]!;
}

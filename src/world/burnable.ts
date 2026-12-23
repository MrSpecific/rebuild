// Which buildings can burn down, and what goes with them (src/engine/ruins.ts does the burning).
//
// Worked out from the world itself: a building is a place (atlas.ts) with indoor rooms that burn.
// Its ground-floor rooms stay as open ruins, so every way through is kept; the floors above and
// below them, and the roof, go. Some buildings can catch fire but never fall: anywhere people live
// or trade, anywhere a job or a world plot needs, and anywhere whose loss would cut a route.

import { TEMPLATES } from "../engine/content";
import { PLOTS, QUESTS } from "../engine/quests";
import type { BuildingInfo } from "../engine/ruins";
import type { AreaDef } from "../engine/types";
import { allPlaces } from "./atlas";
import { ZONES, allAreas, buildsVersion, getArea } from "./world";

const VERTICAL = new Set(["up", "down"]);

/** Every room id mentioned anywhere in the jobs, plots and people of the world. */
function spokenFor(): Set<string> {
  const ids = new Set(allAreas().map((a) => a.id));
  const out = new Set<string>(ZONES.map((z) => z.hub));
  const walk = (v: unknown, depth = 0): void => {
    if (depth > 12) return;
    if (typeof v === "string") { if (ids.has(v)) out.add(v); }
    else if (Array.isArray(v)) for (const x of v) walk(x, depth + 1);
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { if (ids.has(k)) out.add(k); walk(x, depth + 1); }
  };
  walk(QUESTS);
  walk(PLOTS);
  walk(TEMPLATES);
  return out;
}

const lives = (a: AreaDef) =>
  (a.scenery ?? []).some((x) => x.talk?.length);
const puzzle = (a: AreaDef) => a.exits.some((x) => x.opensWhen) || (a.scenery ?? []).some((x) => x.actions?.some((n) => n.worldFlag || n.aid));

interface Built { version: number; of: Map<string, BuildingInfo>; beside: Map<string, BuildingInfo[]> }
let built: Built | undefined;

function build(): Built {
  const of = new Map<string, BuildingInfo>();
  const beside = new Map<string, BuildingInfo[]>();
  const wanted = spokenFor();
  const perZone = new Map<string, number>();
  const all: BuildingInfo[] = [];
  for (const place of allPlaces()) {
    const rooms = place.rooms.flatMap((id) => getArea(id) ?? []);
    const inside = rooms.filter((a) => !a.outdoor && a.environment?.building && !["bunker", "vehicle"].includes(a.environment.building.kind) && a.environment.terrain !== "underground" && !a.tags?.includes("water"));
    if (!inside.length) continue;
    const ids = new Set(inside.map((a) => a.id));
    // Ground floor: rooms with a way out that isn't a ladder, and whatever is on the level with them.
    const ground = inside.filter((a) => a.exits.some((x) => !VERTICAL.has(x.dir) && !ids.has(x.to))).map((a) => a.id);
    for (const id of ground) for (const x of getArea(id)!.exits) if (ids.has(x.to) && !VERTICAL.has(x.dir) && !ground.includes(x.to)) ground.push(x.to);
    const gone = inside.filter((a) => !ground.includes(a.id)).map((a) => a.id);
    // Roofs: outdoor rooms whose only ways are up or down into the building.
    for (const a of rooms) if (a.outdoor && a.exits.length && a.exits.every((x) => VERTICAL.has(x.dir) && (ids.has(x.to) || gone.includes(x.to)))) gone.push(a.id);
    const mine = new Set([...ground, ...gone]);
    const outside = [...new Set([...mine].flatMap((id) => getArea(id)!.exits.map((x) => x.to)).filter((id) => !mine.has(id)))];
    // The corner a building stands on describes it too.
    for (const id of [...outside]) for (const x of getArea(id)?.exits ?? []) if (place.rooms.includes(id) && !mine.has(x.to) && !outside.includes(x.to)) outside.push(x.to);
    const material = inside[0]!.environment!.building!.material;
    const zone = place.zone;
    const parts = inside.concat(gone.flatMap((id) => getArea(id) ?? []));
    const keeps = rooms[0]!.source !== "grid:portland" ? "a landmark"
      : !ground.length ? "no ground floor"
      : parts.some((a) => a.safe) || rooms.some((a) => a.safe) ? "people live here"
      : parts.some((a) => wanted.has(a.id)) ? "a job or a plot needs it"
      : parts.some(lives) ? "people live here"
      : parts.some(puzzle) ? "something here moves the world on"
      : gone.some((id) => getArea(id)!.exits.some((x) => !mine.has(x.to))) || outside.some((id) => getArea(id)?.exits.some((x) => gone.includes(x.to))) ? "a way through goes with it"
      : undefined;
    // "The noodle house at Oak & 3rd" is the noodle house, when you're standing outside it.
    const name = place.name.replace(/ at .+$/, "").replace(/^Outside /i, "").replace(/^(The|A|An) /, (w) => w.toLowerCase());
    const info: BuildingInfo = { id: place.id, name: /^(the|a|an) /.test(name) || !rooms[0]?.place ? name : `the ${name.charAt(0).toLowerCase()}${name.slice(1)}`, at: / at (.+)$/.exec(place.name)?.[1], zone, material, burns: inside.map((a) => a.id), ground, gone, outside, face: getArea(place.id)?.scenery?.[0]?.name, keeps, zoneBuildings: 0 };
    all.push(info);
    for (const id of mine) of.set(id, info);
    for (const id of outside) beside.set(id, [...(beside.get(id) ?? []), info]);
    perZone.set(zone, (perZone.get(zone) ?? 0) + 1);
  }
  for (const i of all) i.zoneBuildings = perZone.get(i.zone) ?? 0;
  return { version: buildsVersion(), of, beside };
}

const now = () => (built?.version === buildsVersion() ? built : (built = build()));

export function buildingOf(room: string): BuildingInfo | undefined {
  return now().of.get(room);
}
export function buildingsBeside(room: string): BuildingInfo[] {
  return now().beside.get(room) ?? [];
}
export function allBuildings(): BuildingInfo[] {
  return [...new Set(now().of.values())];
}

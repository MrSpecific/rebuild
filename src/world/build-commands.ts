/**
 * Admin commands for building the world as it runs. The host (area-do.ts) intercepts these and
 * sends the op to the World object, which checks and stores it for everyone (builder.ts).
 *
 *   @place                                     where you are: region, area, place, rooms and caps
 *   @build <dir> <type> <Name> : <description> a new place beside this room (its first room)
 *   @room <dir> <Name> : <description>         another room in this place (in, up, down, or a compass way)
 *   @link <dir> <room id> [back dir]           a new way from here to an existing room
 *   @area <region> <dir> <hub type> <Area name> | <area blurb> | <Hub name> | <hub description>
 *   @unbuild [#n]                              remove your latest addition (or #n)
 *   @builds                                    recent additions
 */
import type { AreaDef, Direction, Zone } from "../engine/types";
import { LIMITS, PLACE_KINDS, REGIONS, getPlace, neighbourPlaces, placeOf, placesIn, regionOf, type PlaceKind } from "./atlas";
import { DIRECTIONS, type BuildOp } from "./builder";

export const BUILD_HELP = `Building (shared by everyone; caps apply):
  @place                                     region, area, place and rooms here
  @build <dir> <type> <Name> : <description> new place beside this room
  @room <dir> <Name> : <description>         another room in this place
  @link <dir> <room id> [back dir]           a new way from here to a room
  @area <region> <dir> <hub type> <Name> | <blurb> | <Hub name> | <hub description>
  @unbuild [#n]   @builds
  Types: ${Object.keys(PLACE_KINDS).join(", ")}
  Regions: ${REGIONS.map((r) => r.id).join(", ")}`;

export type BuildCommand =
  | { kind: "op"; op: BuildOp }
  | { kind: "unbuild"; seq?: number }
  | { kind: "log" }
  | { kind: "text"; text: string };

const ABBR: Record<string, Direction> = { n: "north", s: "south", e: "east", w: "west", ne: "northeast", nw: "northwest", se: "southeast", sw: "southwest", u: "up", d: "down" };
const dirOf = (w: string | undefined): Direction | undefined => {
  const x = (w ?? "").toLowerCase();
  return (DIRECTIONS as string[]).includes(x) ? (x as Direction) : ABBR[x];
};

export function isBuildCommand(line: string): boolean {
  return /^@(place|build|room|link|area|unbuild|builds)\b/i.test(line.trim());
}

/** Parse one '@' build line, standing in this room. */
export function parseBuild(line: string, here: AreaDef, zones: Zone[], getRoom: (id: string) => AreaDef | undefined): BuildCommand {
  const m = /^@(\w+)\s*(.*)$/s.exec(line.trim());
  const cmd = m?.[1]?.toLowerCase() ?? "";
  const rest = (m?.[2] ?? "").trim();
  const words = rest.split(/\s+/).filter(Boolean);
  const usage = (u: string): BuildCommand => ({ kind: "text", text: `Usage: ${u}\n${BUILD_HELP}` });
  switch (cmd) {
    case "place": return { kind: "text", text: describeHere(here, zones, getRoom) };
    case "builds": return { kind: "log" };
    case "unbuild": {
      const n = /^#?(\d+)$/.exec(words[0] ?? "");
      return { kind: "unbuild", seq: n ? Number(n[1]) : undefined };
    }
    case "link": {
      const dir = dirOf(words[0]), to = words[1], back = dirOf(words[2]);
      if (!dir || !to) return usage("@link <dir> <room id> [back dir]");
      return { kind: "op", op: { op: "link", from: here.id, dir, to, back } };
    }
    case "room": {
      const dir = dirOf(words[0]);
      const [name, desc] = rest.slice(words[0]?.length ?? 0).split(":").map((x) => x.trim());
      if (!dir || !name || !desc) return usage("@room <dir> <Name> : <description>");
      return { kind: "op", op: { op: "room", from: here.id, dir, name, desc } };
    }
    case "build": {
      const dir = dirOf(words[0]), kind = (words[1] ?? "").toLowerCase() as PlaceKind;
      const [name, desc] = rest.split(/\s+/).slice(2).join(" ").split(":").map((x) => x.trim());
      if (!dir || !PLACE_KINDS[kind] || !name || !desc) return usage("@build <dir> <type> <Name> : <description>");
      return { kind: "op", op: { op: "place", from: here.id, dir, kind, name, desc } };
    }
    case "area": {
      const region = words[0], dir = dirOf(words[1]), hubKind = (words[2] ?? "").toLowerCase() as PlaceKind;
      const parts = rest.split(/\s+/).slice(3).join(" ").split("|").map((x) => x.trim());
      if (!region || !dir || !PLACE_KINDS[hubKind] || parts.length < 4) return usage("@area <region> <dir> <hub type> <Name> | <blurb> | <Hub name> | <hub description>");
      return { kind: "op", op: { op: "area", region, from: here.id, dir, hubKind, name: parts[0]!, desc: parts[1]!, hubName: parts[2]!, hubDesc: parts[3]! } };
    }
    default: return { kind: "text", text: BUILD_HELP };
  }
}

/** Region, area, place, its rooms and caps, and its neighbours. */
export function describeHere(here: AreaDef, zones: Zone[], getRoom: (id: string) => AreaDef | undefined): string {
  const zone = zones.find((z) => z.id === here.zone);
  const region = regionOf(zone);
  const place = placeOf(here.id);
  if (!place) return `${here.name} (${here.id}) isn't part of any place.`;
  const rule = PLACE_KINDS[place.kind];
  const next = neighbourPlaces(place.id, getRoom).map((id) => getPlace(id)?.name ?? id);
  return [
    `Region: ${region?.name ?? "(none)"}`,
    `Area:   ${zone?.name ?? "(none)"} (${zone?.id ?? "-"}), ${placesIn(here.zone ?? "").length}/${LIMITS.placesPerArea} places`,
    `Place:  ${place.name} (${place.id}), a ${rule.label}, ${place.rooms.length}/${rule.maxRooms} rooms${place.grid ? `, grid ${place.grid.x},${place.grid.y}` : ""}`,
    `Rooms:  ${place.rooms.map((r) => (r === here.id ? `[${r}]` : r)).join(", ")}`,
    `Leads to: ${next.length ? next.join(", ") : "nowhere else (a dead end)"}`,
  ].join("\n");
}

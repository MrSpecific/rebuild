// Map layout and per-player map views (the "easy" map: a node-and-line graph).
//
// Layout is a separate step from the view so it can grow later:
// - Grid: areas are laid out from their exits: walk outward from the hub,
//   placing each neighbour one step in the exit's compass direction. An area
//   can pin itself with `pos`. Used by the hand-built regions.
// - Geo: when every area in a zone has real `coords` (Portland, OSM imports),
//   places sit where they really are (geoLayout). mapView picks automatically.
// - Bookmarked places carry the player's bookmark name (bookmark), for a star.
// - A player's view only includes areas they've visited, plus "?" stubs for
//   exits leading somewhere they haven't been yet.

import type { AreaDef, Direction } from "../engine/types";

export interface Point {
  x: number;
  y: number;
}

/** Screen-space step for each exit direction (y grows downward). */
export const STEP: Record<Direction, Point> = {
  north: { x: 0, y: -1 }, south: { x: 0, y: 1 }, east: { x: 1, y: 0 }, west: { x: -1, y: 0 },
  northeast: { x: 1, y: -1 }, northwest: { x: -1, y: -1 }, southeast: { x: 1, y: 1 }, southwest: { x: -1, y: 1 },
  // Vertical and in/out exits have no compass direction: draw them diagonally off to the side.
  up: { x: 0.7, y: -0.7 }, down: { x: -0.7, y: 0.7 }, in: { x: 0.7, y: 0.7 }, out: { x: -0.7, y: -0.7 },
};

const key = (p: Point) => `${Math.round(p.x * 10)},${Math.round(p.y * 10)}`;

/**
 * Geographic layout, for zones whose areas all carry real coordinates (Portland, imported regions).
 * Places sit where they really are relative to the hub, with distance compressed (square root) so
 * a dense downtown and a far-off park both fit. Areas sharing a spot (a tower above a street, a
 * room inside) are nudged off in their exit's direction. The client spreads any overlaps.
 */
export function geoLayout(areas: AreaDef[], hub?: string): Record<string, Point> | undefined {
  if (areas.length < 2 || !areas.every((a) => a.coords)) return undefined;
  const byId = new Map(areas.map((a) => [a.id, a]));
  const centre = (hub && byId.get(hub)?.coords) || areas[0]!.coords!;
  const metres = (c: { lat: number; lon: number }) => ({
    x: (c.lon - centre.lon) * 111_320 * Math.cos((centre.lat * Math.PI) / 180),
    y: -(c.lat - centre.lat) * 110_540,
  });
  const raw = new Map(areas.map((a) => [a.id, metres(a.coords!)]));
  // Typical spacing: the median distance to the nearest distinct place.
  const nearest: number[] = [];
  for (const a of areas) {
    const p = raw.get(a.id)!;
    let best = Infinity;
    for (const b of areas) {
      const q = raw.get(b.id)!;
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d > 30 && d < best) best = d;
    }
    if (best < Infinity) nearest.push(best);
  }
  nearest.sort((x, y) => x - y);
  const d0 = nearest[Math.floor(nearest.length / 2)] ?? 300;
  const pos: Record<string, Point> = {};
  for (const a of areas) {
    const p = raw.get(a.id)!;
    const d = Math.hypot(p.x, p.y);
    const k = d < 1 ? 0 : (1.6 * Math.sqrt(d / d0)) / d;
    pos[a.id] = { x: p.x * k, y: p.y * k };
  }
  // Same spot as a neighbour (up a ladder, through a door): step off in the exit's direction.
  const taken = new Set<string>();
  const order = [...areas].sort((a, b) => (a.id === hub ? -1 : b.id === hub ? 1 : 0));
  for (const a of order) {
    const p = pos[a.id]!;
    if (!taken.has(key(p))) { taken.add(key(p)); continue; }
    const via = areas.find((b) => b.id !== a.id && b.exits.some((x) => x.to === a.id) && key(pos[b.id]!) === key(p));
    const dir = via?.exits.find((x) => x.to === a.id)?.dir ?? "in";
    let q = { ...p };
    for (let i = 1; taken.has(key(q)) && i < 10; i++) q = { x: p.x + STEP[dir].x * 0.9 * i, y: p.y + STEP[dir].y * 0.9 * i };
    pos[a.id] = q;
    taken.add(key(q));
  }
  return pos;
}

/** Positions for every area of a zone, in abstract units (about 1 unit per exit step). */
export function layoutZone(areas: AreaDef[], hub?: string): Record<string, Point> {
  const pos: Record<string, Point> = {};
  if (!areas.length) return pos;
  const byId = new Map(areas.map((a) => [a.id, a]));

  // Grid placement by walking exits from the hub (breadth first).
  const taken = new Set<string>();
  const place = (id: string, p: Point) => {
    pos[id] = p;
    taken.add(key(p));
  };
  for (const a of areas) if (a.pos) place(a.id, a.pos);
  const start = hub && byId.has(hub) ? hub : areas[0]!.id;
  if (!pos[start]) place(start, { x: 0, y: 0 });
  const queue = [start, ...areas.filter((a) => a.pos).map((a) => a.id)];
  const seen = new Set(queue);
  while (queue.length) {
    const id = queue.shift()!;
    const a = byId.get(id);
    if (!a) continue;
    for (const ex of a.exits) {
      if (!byId.has(ex.to) || seen.has(ex.to)) continue;
      seen.add(ex.to);
      queue.push(ex.to);
      if (pos[ex.to]) continue;
      const step = STEP[ex.dir];
      let p = { x: pos[id]!.x + step.x, y: pos[id]!.y + step.y };
      // Nudge further along the same direction (then sideways) until the spot is free.
      for (let i = 1; taken.has(key(p)) && i < 8; i++) {
        p = i % 2
          ? { x: pos[id]!.x + step.x * (1 + i / 2), y: pos[id]!.y + step.y * (1 + i / 2) }
          : { x: p.x + (step.y || 0.5), y: p.y + (step.x || 0.5) };
      }
      place(ex.to, p);
    }
  }
  // Anything unreachable from the hub goes in a row underneath.
  const maxY = Math.max(0, ...Object.values(pos).map((p) => p.y));
  let col = 0;
  for (const a of areas) if (!pos[a.id]) place(a.id, { x: col++, y: maxY + 2 });
  return pos;
}

export interface MapNode {
  id: string;
  name: string;
  x: number;
  y: number;
  current?: boolean;
  /** An exit leads here but the player hasn't been yet. */
  unknown?: boolean;
  safe?: boolean;
  hub?: boolean;
  /** The exit from the player's area that leads straight here, if any ("southwest", "up"). */
  dir?: Direction;
  /** The first move toward it along known ways, and how many moves it is. */
  step?: Direction;
  steps?: number;
  /** The player's bookmark name(s) for this place. */
  bookmark?: string;
  /** Seen from somewhere high, but never visited. */
  spotted?: boolean;
}

export interface MapEdge {
  from: string;
  to: string;
  dir: Direction;
  /** Needs a group to pass. */
  locked?: boolean;
}

export interface MapView {
  zone: string;
  zoneName: string;
  current: string;
  /** Which layout produced the positions: "geo" when every area has real coordinates, else "grid". */
  layout: "grid" | "geo";
  nodes: MapNode[];
  edges: MapEdge[];
  /** Where the player is navigating to ('navigate', 'goto'), if anywhere. */
  heading?: string;
}

/** What one player can see of their current zone. */
export function mapView(
  zoneAreas: AreaDef[],
  zone: { id: string; name: string; hub: string },
  current: string,
  visited: Iterable<string>,
  bookmarks: Record<string, string> = {},
  spotted: Iterable<string> = [],
): MapView {
  const geo = geoLayout(zoneAreas, zone.hub);
  const pos = geo ?? layoutZone(zoneAreas, zone.hub);
  const byId = new Map(zoneAreas.map((a) => [a.id, a]));
  const seen = new Set([...visited].filter((id) => byId.has(id)));
  seen.add(current);
  const nodes: MapNode[] = [];
  const edges: MapEdge[] = [];
  const edgeKeys = new Set<string>();
  const unknown = new Set<string>();
  for (const id of seen) {
    const a = byId.get(id)!;
    const p = pos[id] ?? { x: 0, y: 0 };
    nodes.push({ id, name: a.name, x: p.x, y: p.y, current: id === current || undefined, safe: a.safe || undefined, hub: id === zone.hub || undefined, bookmark: bookmarks[id] });
    for (const ex of a.exits) {
      if (ex.hidden && !seen.has(ex.to)) continue; // don't give away secret ways
      const k = [id, ex.to].sort().join("|");
      if (edgeKeys.has(k)) continue;
      edgeKeys.add(k);
      edges.push({ from: id, to: ex.to, dir: ex.dir, locked: ex.needsPeople || ex.requires ? true : undefined });
      if (!seen.has(ex.to)) unknown.add(ex.to);
    }
  }
  // Places made out from up high: named, joined to whatever else is known, but giving away no more.
  const sighted = new Set([...spotted].filter((id) => byId.has(id) && !seen.has(id)));
  for (const id of sighted) {
    unknown.delete(id);
    const a = byId.get(id)!, p = pos[id] ?? { x: 0, y: 0 };
    nodes.push({ id, name: a.name, x: p.x, y: p.y, spotted: true, safe: a.safe || undefined, hub: id === zone.hub || undefined, bookmark: bookmarks[id] });
    for (const ex of a.exits) {
      const k = [id, ex.to].sort().join("|");
      if (ex.hidden || edgeKeys.has(k) || !(sighted.has(ex.to) || seen.has(ex.to))) continue;
      edgeKeys.add(k);
      edges.push({ from: id, to: ex.to, dir: ex.dir, locked: ex.needsPeople || ex.requires ? true : undefined });
    }
  }
  for (const id of unknown) {
    const p = pos[id];
    if (!p) continue; // exit to another zone
    nodes.push({ id, name: "?", x: p.x, y: p.y, unknown: true });
  }
  // Routes from here over known ways (the client pre-fills the first move when a place is clicked).
  const first = new Map<string, { step: Direction; steps: number }>();
  const queue: string[] = [current];
  first.set(current, { step: "in", steps: 0 });
  while (queue.length) {
    const id = queue.shift()!;
    const a = byId.get(id);
    if (!a || !(seen.has(id) || sighted.has(id))) continue;
    for (const ex of a.exits) {
      if (first.has(ex.to) || !byId.has(ex.to) || (ex.hidden && !seen.has(ex.to))) continue;
      const prev = first.get(id)!;
      first.set(ex.to, { step: id === current ? ex.dir : prev.step, steps: prev.steps + 1 });
      queue.push(ex.to);
    }
  }
  for (const n of nodes) {
    const r = first.get(n.id);
    if (!r || n.current) continue;
    n.step = r.step;
    n.steps = r.steps;
    if (r.steps === 1) n.dir = r.step;
  }
  return {
    zone: zone.id,
    zoneName: zone.name,
    current,
    layout: geo ? "geo" : "grid",
    nodes,
    edges: edges.filter((e) => nodes.some((n) => n.id === e.to)),
  };
}

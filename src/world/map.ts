// Map layout and per-player map views (the "easy" map: a node-and-line graph).
//
// Layout is a separate step from the view so it can grow later:
// - Today: areas are laid out from their exits: walk outward from the hub,
//   placing each neighbour one step in the exit's compass direction. An area
//   can pin itself with `pos`.
// - Planned: a geographic layout for areas seeded from OpenStreetMap, using
//   their `coords` (see docs/DESIGN.md, "Map"). It plugs in as another
//   layout function; mapView and the client don't change.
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
  /** Which layout produced the positions. Only "grid" exists today; "geo" is planned. */
  layout: "grid" | "geo";
  nodes: MapNode[];
  edges: MapEdge[];
}

/** What one player can see of their current zone. */
export function mapView(
  zoneAreas: AreaDef[],
  zone: { id: string; name: string; hub: string },
  current: string,
  visited: Iterable<string>,
): MapView {
  const pos = layoutZone(zoneAreas, zone.hub);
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
    nodes.push({ id, name: a.name, x: p.x, y: p.y, current: id === current || undefined, safe: a.safe || undefined, hub: id === zone.hub || undefined });
    for (const ex of a.exits) {
      if (ex.hidden && !seen.has(ex.to)) continue; // don't give away secret ways
      const k = [id, ex.to].sort().join("|");
      if (edgeKeys.has(k)) continue;
      edgeKeys.add(k);
      edges.push({ from: id, to: ex.to, dir: ex.dir, locked: ex.needsPeople || ex.requires ? true : undefined });
      if (!seen.has(ex.to)) unknown.add(ex.to);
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
    if (!a || !seen.has(id)) continue;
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
    layout: "grid",
    nodes,
    edges: edges.filter((e) => nodes.some((n) => n.id === e.to)),
  };
}

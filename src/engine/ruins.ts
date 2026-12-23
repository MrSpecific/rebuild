/**
 * Buildings that catch fire, and what's left of them.
 *
 * - A fire indoors takes hold and grows, up the stairs faster than down, until somebody puts it
 *   out, there's nothing left, or it starves (fire.ts does the burning, room by room).
 * - A room that burns out at full height is gutted: black and bare for a game month.
 * - Once most of a building is gutted it may fall. That is for good, and for everyone: the ground
 *   floor becomes an open ruin you can still walk through, and the floors above are gone.
 * - Nobody is killed by a building coming down unless they were tied up or out cold inside it, and
 *   never a player. Things that don't burn, and stashes somebody has claimed, end up in the ruin.
 *
 * Which buildings can fall is worked out from the world (src/world/burnable.ts); a building with
 * somebody's base in it never does. Where it lives: world flags, so every room and map agrees.
 *   ruin:<building id>    it fell, JSON { at, by }
 *   gutted:<room>         burned out until this game time
 */
import { destroyBarricade, isBarrier } from "./building";
import { HOUR, MINUTE } from "./config";
import { kill } from "./combat";
import { flammable } from "./fire";
import { t as mk } from "./markup";
import { AreaState, Out, addHp, capitalize, isAlive, isAwake } from "./state";
import { addStatus } from "./statuses";
import type { AreaDef, Entity, Finds, Scenery } from "./types";

export type Material = "wood" | "masonry" | "concrete" | "metal";

export interface BuildingInfo {
  id: string;
  /** "the noodle house", and the corner it's on. */
  name: string;
  at?: string;
  zone: string;
  material: Material;
  /** Rooms that can burn. */
  burns: string[];
  /** Rooms that stay, as an open ruin. The first is where things from upstairs land. */
  ground: string[];
  /** Rooms that go when it falls: the floors above and below, and the roof. */
  gone: string[];
  /** Rooms that look on to it. */
  outside: string[];
  /** The building's own scenery out in the street. */
  face?: string;
  /** Why it never falls, if it doesn't. */
  keeps?: string;
  /** Buildings like it in this area. */
  zoneBuildings: number;
}

export interface Ruin { at: number; by?: string }

let buildingOf: (room: string) => BuildingInfo | undefined = () => undefined;
let beside: (room: string) => BuildingInfo[] = () => [];
let everyBuilding: () => BuildingInfo[] = () => [];
/** The host knows the map; the rules don't. */
export function setBuildings(of: typeof buildingOf, near: typeof beside, all: typeof everyBuilding): void {
  buildingOf = of;
  beside = near;
  everyBuilding = all;
}
export const buildingHere = (s: AreaState): BuildingInfo | undefined => buildingOf(s.area.id);

export const buildingsHere = (s: AreaState): BuildingInfo[] => beside(s.area.id);

type Flags = AreaState["worldFlags"];
export const ruinKey = (id: string) => `ruin:${id}`;
export const guttedKey = (room: string) => `gutted:${room}`;

export function ruinOf(flags: Flags, b: BuildingInfo | undefined): Ruin | undefined {
  const raw = b && flags[ruinKey(b.id)];
  if (typeof raw !== "string" || !raw) return undefined;
  try { return JSON.parse(raw) as Ruin; } catch { return undefined; }
}
export const isGutted = (flags: Flags, room: string, now: number): boolean => Number(flags[guttedKey(room)] ?? 0) > now;

/** This room went when its building fell. */
export function isGone(flags: Flags, room: string): boolean {
  const b = buildingOf(room);
  return !!b && b.gone.includes(room) && !!ruinOf(flags, b);
}

// ---------- How it looks ----------

const SHELL: Record<Material, { ground: string; street: string; scenery: Scenery }> = {
  wood: {
    ground: "Charred posts stand in a rectangle with nothing between them but sky. The upper part came down in one piece and burned where it lay, and now it's ash, nails and window glass that melted and set again.",
    street: "a few black posts and a chimney",
    scenery: { name: "the charred posts", keywords: ["posts", "post", "timbers", "beams", "ash", "chimney"], desc: "Burned through to the thickness of an arm. They come off black on your hands." },
  },
  masonry: {
    ground: "Four brick walls and no roof. The floors above fell in and burned at the bottom, and what's left is a hill of brick and black joists with a path trodden over it. The window openings are full of sky.",
    street: "four scorched brick walls with sky in the windows",
    scenery: { name: "the fallen brick", keywords: ["brick", "bricks", "walls", "wall", "joists", "rubble"], desc: "Brick gone from red to purple in the heat. Halfway up one wall a fireplace hangs over nothing, with a mug still on the mantel." },
  },
  concrete: {
    ground: "The frame has folded. Slabs lie one on another at a slant, with bent steel combed out between them and a way through underneath where one end is propped on the stairwell.",
    street: "a slumped stack of concrete slabs, black at the edges",
    scenery: { name: "the slabs", keywords: ["slabs", "slab", "concrete", "steel", "rebar", "stairwell", "rubble"], desc: "Whole floors, lying where they landed. The stairs go up eleven steps and end." },
  },
  metal: {
    ground: "The steel went soft and lay down. Roof sheets hang off the bent frame like washing, and everything on the floor is one flat black crust with bolts in it.",
    street: "a bent steel frame hung with roof sheets",
    scenery: { name: "the bent frame", keywords: ["frame", "steel", "girders", "sheets", "roof", "crust"], desc: "Girders bowed right down to the ground. When there's wind the loose sheets knock together." },
  },
};
const RUIN_FINDS: Finds = { easy: ["charcoal", "nails", "charcoal", "scrap"], medium: ["scrap", "wire", "nails"], hard: ["pipe", "scrap"] };

const GUTTED: Record<Material, string> = {
  wood: "Everything in here burned. The boards are charred through in places, and the walls are ribs with daylight between them.",
  masonry: "Everything in here burned. The brick is black up to the ceiling, the ceiling is mostly on the floor, and it all still smells.",
  concrete: "Everything in here burned. It's a bare black box, with springs and wire in heaps where the furniture was.",
  metal: "Everything in here burned. The walls have buckled and gone all the colours of oil, and the floor is ash.",
};

/** A room as fire has left it. The rest of the world sees it the same way, since it's all in the flags. */
export function asItIs(def: AreaDef, flags: Flags, now: number): AreaDef {
  let out = def;
  const b = buildingOf(def.id);
  if (b && ruinOf(flags, b)) {
    const look = SHELL[b.material];
    const label = `What's left of ${b.name}${b.at ? `, ${b.at}` : ""}`;
    if (b.gone.includes(def.id)) {
      // Nobody should be here: a way down for anyone who is.
      return { ...def, name: label, desc: "A last ledge of floor, over nothing much.", outdoor: true, exits: [{ dir: "down", to: b.ground[0]! }], scenery: [], spawns: [], finds: {}, tags: [], dark: false };
    }
    out = {
      ...def, name: label, desc: look.ground, outdoor: true, dark: false, spawns: [], finds: RUIN_FINDS, tags: ["ruin"], scenery: [look.scenery],
      exits: def.exits.filter((x) => !b.gone.includes(x.to)).map((x) => ({ ...x, kind: undefined, desc: undefined })),
      environment: { ...def.environment, building: undefined },
    };
  } else if (b && isGutted(flags, def.id, now)) {
    out = {
      ...def, name: `${def.name}, burned out`, desc: GUTTED[b.material], spawns: [], finds: RUIN_FINDS, tags: (def.tags ?? []).filter((x) => !x.startsWith("loot:")),
      scenery: [{ name: "the burned things", keywords: ["ash", "burned things", "furniture", "walls", "wall", "floor", "ceiling"], desc: "You can tell what some of it was." }],
    };
  }
  for (const n of beside(def.id)) {
    if (!ruinOf(flags, n)) continue;
    const front = def.id === n.id, faces = front || def.exits.some((x) => x.to === n.id);
    const shell: Scenery = { name: `what's left of ${n.name}`, keywords: ["ruin", "shell", ...n.name.replace(/^the /, "").split(/\s+/), ...SHELL[n.material].scenery.keywords], desc: `${capitalize(SHELL[n.material].street)}. It burned, and nobody put it out in time.` };
    out = {
      ...out,
      name: front ? `Outside what's left of ${n.name}${n.at ? `, ${n.at}` : ""}` : out.name,
      desc: front ? `Where ${n.name} stood there's ${SHELL[n.material].street}. The sidewalk in front is cracked from the heat and swept with ash.` : faces || n.outside.includes(def.id) && def.place === n.id ? `${out.desc} ${capitalize(n.name)} has burned down: it's ${SHELL[n.material].street} now.` : out.desc,
      scenery: [...(out.scenery ?? []).filter((x) => !(faces && x.name === n.face)), ...(faces || def.place === n.id ? [shell] : [])],
      exits: out.exits.map((x) => (n.ground.includes(x.to) ? { ...x, kind: undefined, desc: `into what's left of ${n.name}` } : x.to === n.id ? { ...x, desc: `to what's left of ${n.name}` } : x)),
    };
  }
  return out;
}

/** Buildings that have gone in this part of the world, for people to talk about. Newest first. */
export function ruinsNear(s: AreaState): { b: BuildingInfo; ruin: Ruin }[] {
  if (!Object.keys(s.worldFlags).some((k) => k.startsWith("ruin:"))) return [];
  return everyBuilding().filter((b) => b.zone === s.area.zone).flatMap((b) => { const ruin = ruinOf(s.worldFlags, b); return ruin ? [{ b, ruin }] : []; }).sort((x, y) => y.ruin.at - x.ruin.at);
}

// ---------- Burning out, and coming down ----------

function flag(s: AreaState, out: Out, key: string, value: string | number, areas: string[]): void {
  s.worldFlags[key] = value;
  out.host.push({ type: "flag", key, value, areas: areas.filter((a) => a !== s.area.id) });
}

/** Why this building will stand whatever burns inside it. */
export function standsBecause(s: AreaState, b: BuildingInfo): string | undefined {
  if (b.keeps) return b.keeps;
  if ([...b.ground, ...b.gone].some((r) => s.worldFlags[`base:room:${r}`])) return "somebody's base";
  const lost = everyBuilding().filter((x) => x.zone === b.zone && ruinOf(s.worldFlags, x)).length;
  if (lost + 1 > b.zoneBuildings * s.config.fire.building.maxLostShare) return "enough has burned around here";
  return undefined;
}

/** A fire here has run its course at full height: the room is gutted, and the building may not stand. */
export function burnedOut(s: AreaState, now: number, by: string | undefined, out: Out): void {
  const b = buildingHere(s);
  if (!b || standsBecause(s, b)) return;
  const cfg = s.config.fire.building;
  flag(s, out, guttedKey(s.area.id), now + cfg.guttedDays * 24 * HOUR, [...b.burns, ...b.outside]);
  const share = b.burns.filter((r) => isGutted(s.worldFlags, r, now)).length / b.burns.length;
  if (share < cfg.fallShare || s.rng.next() >= cfg.fallChance[b.material]) return;
  bringDown(s, b, now, by, out);
}

export function bringDown(s: AreaState, b: BuildingInfo, now: number, by: string | undefined, out: Out): void {
  flag(s, out, ruinKey(b.id), JSON.stringify({ at: now, by } satisfies Ruin), [...b.ground, ...b.gone, ...b.outside]);
  out.host.push({ type: "noise", kind: "collapse", from: s.area.id, areas: b.outside });
  out.event({ type: "fire", at: now, text: `${capitalize(b.name)}${b.at ? ` at ${b.at}` : ""} burned down${by ? ` (${by} started it)` : ""}` });
  settleRuin(s, now, out);
}

/** Locked to somebody: it's kept safe, whatever happens to the room. */
export const owned = (e: Entity) => !!(e.container?.owner || e.container?.group);

/**
 * This room's building has fallen: see to whoever and whatever was in it. Runs once, wherever the
 * news arrives, so a room nobody has opened in a week still sorts itself out when somebody does.
 */
export function settleRuin(s: AreaState, now: number, out: Out): void {
  const b = buildingHere(s);
  if (!b || !ruinOf(s.worldFlags, b)) {
    // Put back up (@restore): no trace of it.
    if (s.ruined) { s.ruined = undefined; s.burntAt = undefined; }
    return;
  }
  const upstairs = b.gone.includes(s.area.id), land = b.ground[0]!;
  // Anyone found up there later (a move that failed) is brought down too, but not twice in one go.
  if (s.ruined && (s.fellAt === now || !(upstairs && s.here().length))) return;
  s.ruined = true;
  s.fellAt = now;
  s.fire = undefined;
  s.burntAt = now;
  s.traces = {};
  s.writings = [];
  s.pools = {};
  out.room(mk("bad", upstairs ? "The floor goes. There's a long roar, and then you're lying on top of what used to be the ground floor." : "Something above you gives way with a long roar, and the whole building comes down around you."));
  for (const e of s.here()) {
    if (e.kind === "item") {
      if (isBarrier(e)) { destroyBarricade(s, e, out); continue; }
      const doomed = !owned(e) && (e.fixed || flammable(e));
      if (doomed) for (const inner of s.contents(e.id)) {
        inner.loc = { area: s.area.id };
        s.touch(inner);
        if (upstairs) out.transfers.push({ entity: inner.id, to: land, how: "fallen" });
      }
      if (doomed) s.remove(e.id);
      else if (upstairs) out.transfers.push({ entity: e.id, to: land, how: "fallen" });
      continue;
    }
    if (e.kind === "npc" && isAlive(e) && !e.npc?.owner) {
      if (!isAwake(e, now) || e.conditions?.bound) out.merge(kill(s, e, now, undefined, "died in the fire"));
      else {
        out.event({ type: "despawn", at: now, target: e.id, text: `${e.name} got out before the building fell` });
        s.remove(e.id);
        continue;
      }
    } else if (e.kind === "player" && e.player?.online && e.stats) {
      addHp(e, -Math.min(Math.round(e.stats.maxHp * s.config.fire.building.fallHurt), Math.max(0, e.stats.hp - 1)));
      addStatus(s, e, "smoke", now, out, { quiet: true });
      if (e.conditions?.resting) delete e.conditions.resting;
      s.touch(e);
    }
    if (upstairs && s.get(e.id)) out.transfers.push({ entity: e.id, to: land, how: "fallen", asleep: e.kind === "player" && !e.player?.online });
  }
  // Whoever died in there comes down too.
  if (upstairs) for (const e of s.here()) if (e.kind === "item" && !out.transfers.some((x) => x.entity === e.id)) out.transfers.push({ entity: e.id, to: land, how: "fallen" });
}

/** How likely a fire is to take hold in this building, compared with a brick one. */
export function tinder(s: AreaState): number {
  const b = buildingHere(s);
  return b ? s.config.fire.building.tinder[b.material] : 1;
}

/** Growth and spread over a stretch of time (up to a quarter hour) while a room of a building burns. */
export function takeHold(s: AreaState, now: number, dt: number, out: Out): void {
  const f = s.fire, b = buildingHere(s);
  if (!f || !b) return;
  const cfg = s.config.fire.building;
  const over = (p: number) => 1 - (1 - p) ** (dt / (15 * MINUTE));
  if (f.level < 3 && s.rng.next() < over(cfg.growChance[b.material])) {
    f.level += 1;
    f.until = Math.max(f.until, now + s.config.fire.areaHours[f.level]! * HOUR);
    out.room(mk("bad", f.level === 3 ? "The ceiling catches. The whole room is burning now." : "The fire gets into the walls, and starts to roar."));
    if (f.level === 3) out.host.push({ type: "fire", areas: [...b.outside], level: 0, from: `${b.name}` });
  }
  f.peak = Math.max(f.peak ?? 0, f.level);
  if (f.level < 2) return;
  for (const x of s.area.exits) {
    if (!b.burns.includes(x.to) || f.lit?.includes(x.to)) continue;
    if (s.rng.next() >= over(x.dir === "down" ? cfg.spreadChance / 3 : cfg.spreadChance)) continue;
    (f.lit ??= []).push(x.to);
    out.room(mk("warn", x.dir === "up" ? "The fire has found the stairs. You can hear it upstairs." : x.dir === "down" ? "Burning stuff drops through to the floor below." : "The fire is through into the next room."));
    out.host.push({ type: "fire", areas: [x.to], level: 1, from: s.area.name, by: f.by, hops: f.hops });
  }
}

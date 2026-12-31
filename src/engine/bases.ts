/**
 * Bases and stashes.
 *
 * A base is a room a player claims ('base claim'), for themselves or for their party ('base claim
 * for party'). It can grow by a room at a time ('base build north Workshop'), up to a few rooms
 * and never past what its place allows. Inside a base:
 *   - doors ('build door north') block the way for anyone the base doesn't let in: its owner, their
 *     party, and the people they name ('base allow Bo'). 'base open' lets anyone through for now.
 *     A door can be broken down, like a barricade, only slower.
 *   - it counts as shelter for resting and sleeping.
 * Claiming also bookmarks it as "home", so 'goto home' and 'navigate home' find the way back.
 *
 * Stashes are containers locked to a person or a party: 'claim crate' (for your party if you
 * have one, else for you; 'claim crate for me' / 'for party' to choose). A cache ('build cache')
 * is a small stash hidden in the ground or under the floor: nobody else sees it until they find
 * it by searching. Anyone with a prying tool can try to force a locked stash open ('force crate').
 *
 * Where it lives: claims are world flags, so every area (and the map) can see them and
 * the doors next door know whom to let through:
 *   base:<id>            the claim, JSON (id is the first room's id)
 *   base:room:<room>     which base a room belongs to
 *   base:of:<name>       a player's own base;  base:group:<party id>  a party's base
 */
import { coverOf } from "./shelter";
import { conditions } from "./conditions";
import { MAX_BOOKMARKS, bookmarksOf } from "./bookmarks";
import { MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { toolsFor } from "./interact";
import { t as mk } from "./markup";
import { jot } from "./journal";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive } from "./state";
import type { Direction, Entity } from "./types";

export interface BaseClaim {
  id: string;
  name: string;
  /** Display name of whoever claimed it. */
  owner: string;
  /** Party id, for a party's base. */
  group?: string;
  since: number;
  rooms: string[];
  /** Lower-case names of others who may come and go. */
  allow: string[];
  /** Doors let anyone through. */
  open?: boolean;
}

export const BASES = {
  /** Rooms one base may grow to (the place's own cap applies too). */
  maxRooms: 6,
  /** What another room costs: materials, and a hammer. */
  roomCost: ["plank", "plank", "plank", "plank", "nails", "nails"],
  /** How much forcing a locked stash takes (each try: 1d6 + strength bonus + 2 with a good prying tool). */
  stashLockHp: 18,
  /** Searching for hidden caches: d20 + wits bonus (+5 searching carefully) against this. */
  cacheDc: 15,
};

const baseKey = (id: string) => `base:${id}`;
const roomKey = (room: string) => `base:room:${room}`;
const ownerKey = (name: string) => `base:of:${name.toLowerCase()}`;
const groupKey = (g: string) => `base:group:${g}`;

/** Room lookup for the bits that need other rooms' names and their place's size (set by the host). */
export interface PlaceInfo { rooms: number; maxRooms: number; label: string }
let placeInfo: ((room: string) => PlaceInfo | undefined) | undefined;
export function setPlaceInfo(fn: typeof placeInfo): void {
  placeInfo = fn;
}

function flagString(s: AreaState, key: string): string | undefined {
  const v = s.worldFlags[key];
  return typeof v === "string" && v ? v : undefined;
}

export function readBase(s: AreaState, id: string | undefined): BaseClaim | undefined {
  const raw = id ? flagString(s, baseKey(id)) : undefined;
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as BaseClaim;
  } catch {
    return undefined;
  }
}

/** The base this room belongs to, if any. */
export function baseHere(s: AreaState, room = s.area.id): BaseClaim | undefined {
  return readBase(s, flagString(s, roomKey(room)));
}

/** A player's own base, and their party's. */
export function basesOf(s: AreaState, me: Entity): BaseClaim[] {
  const out: BaseClaim[] = [];
  const own = readBase(s, flagString(s, ownerKey(me.name)));
  if (own) out.push(own);
  const g = me.player?.group;
  const party = g ? readBase(s, flagString(s, groupKey(g))) : undefined;
  if (party && party.id !== own?.id) out.push(party);
  return out;
}

/** How someone stands with a base: its owner, in its party, let in, or none of those. */
export function standing(claim: BaseClaim, who: Entity): "owner" | "party" | "guest" | undefined {
  if (who.name === claim.owner) return "owner";
  if (claim.group && who.player?.group === claim.group) return "party";
  if (claim.allow.includes(who.name.toLowerCase())) return "guest";
  return undefined;
}

/** For doors (building.ts): may this person pass? undefined when the base is gone (the door falls back to its builder). */
export function basePass(s: AreaState, who: Entity, baseId: string): boolean | undefined {
  const claim = readBase(s, baseId);
  if (!claim) return undefined;
  return !!claim.open || !!standing(claim, who);
}

/** Bases count as shelter. */
export function baseShelter(s: AreaState): boolean {
  return !!baseHere(s);
}

// ---------- Stashes ----------

/** Why this person can't get into a stash, or undefined if they can. */
export function stashLock(c: Entity, me: Entity): string | undefined {
  if (c.construction) {
    if (!c.construction.rooms) return "This building is unfinished. Use 'build status' to check its progress; storage opens when the roof is finished.";
    if (c.construction.owner === me.id) return undefined;
  }
  if (c.excavation?.sealed) return "It is buried under earth. Use 'dig up' to uncover it first.";
  if (c.excavation && c.excavation.work < c.excavation.required) return "Finish digging this hole before putting anything in it.";
  const k = c.container;
  if (!k) return undefined;
  if (k.owner && k.owner !== me.name.toLowerCase() && !(k.group && k.group === me.player?.group)) return `${capitalize(c.name)} is locked: it's ${ownerName(c)}'s.`;
  if (k.group && !k.owner && k.group !== me.player?.group) return `${capitalize(c.name)} is locked to another party.`;
  return undefined;
}

function ownerName(c: Entity): string {
  return (c.attrs?.ownerName as string | undefined) ?? c.container?.owner ?? "someone";
}

const pvpKey = (name: string) => `pvp:${name.toLowerCase()}`;

/** Keep the world's note of whether this player has PvP on: their stashes may be far from where they are. */
export function notePvp(s: AreaState, p: Entity, out: Out): void {
  const on = !!p.player?.pvp;
  if (!!s.worldFlags[pvpKey(p.name)] === on) return;
  s.worldFlags[pvpKey(p.name)] = on;
  out.host.push({ type: "flag", key: pvpKey(p.name), value: on, areas: basesOf(s, p).flatMap((b) => b.rooms).filter((r) => r !== s.area.id) });
}

/** Whoever put the lock on. For a party's stash it's the member who claimed it. */
function lockedBy(c: Entity): string | undefined {
  return (c.attrs?.claimedBy ?? c.container?.owner ?? c.attrs?.by) as string | undefined;
}

/**
 * Why this person may not break into somebody's locked stash, if they may not. The same rules as
 * fighting and stealing: PvP on for both, and never on safe ground. The owner may well be offline.
 */
export function breakInProblem(s: AreaState, me: Entity, c: Entity): string | undefined {
  if (!stashLock(c, me)) return undefined;
  if (s.area.safe) return "This is a safe place. Other people's things stay shut here.";
  if (!me.player?.pvp) return "You haven't opted into PvP, and breaking into other players' stashes counts.";
  const who = lockedBy(c);
  const here = who ? s.playerByName(who) : undefined;
  if (here ? here.player?.pvp : who && s.worldFlags[pvpKey(who)]) return undefined;
  return `${here?.name ?? (c.attrs?.ownerName as string | undefined) ?? (who ? capitalize(who) : "Whoever locked it")} hasn't opted into PvP.`;
}

/** A line for 'inspect'. */
export function stashLine(c: Entity, me: Entity): string {
  const k = c.container;
  if (!k?.owner && !k?.group) return "";
  const mine = !stashLock(c, me);
  if (k.owner) return mine ? `Locked to you${k.group ? " and your party" : ""}.` : `Locked: it's ${ownerName(c)}'s.`;
  return mine ? "Locked to your party." : `Locked to another party.`;
}

/** Hidden caches: invisible to anyone who isn't let into it and hasn't found it. */
export function cacheHiddenFrom(_s: AreaState, viewer: Entity, e: Entity): boolean {
  if (!e.attrs?.cache || viewer.kind !== "player") return false;
  if (e.excavation) return !e.excavation.knownBy?.includes(viewer.id);
  if (!stashLock(e, viewer) && (e.container?.owner || e.container?.group)) return false;
  if (e.attrs.by === viewer.name) return false;
  return !((e.attrs.foundBy as string[] | undefined) ?? []).includes(viewer.name.toLowerCase());
}

/** Searching a room can turn up someone's cache. */
export function spotCaches(s: AreaState, me: Entity, careful: boolean): Out {
  const out = new Out();
  for (const c of s.here().filter((e) => cacheHiddenFrom(s, me, e))) {
    const roll = s.rng.die(20) + mod(me.stats?.wits ?? 10) + (careful ? 5 : 0) + conditions(s, s.now).search;
    if (roll < BASES.cacheDc) continue;
    if (c.excavation) (c.excavation.knownBy ??= []).push(me.id);
    else ((c.attrs!.foundBy ??= []) as string[]).push(me.name.toLowerCase());
    s.touch(c);
    out.to(me.id, mk("good", c.excavation ? `You notice a disguised patch of disturbed ground: ${c.name}. You could dig it up.` : `You notice something others missed: ${c.name}, somebody's hidden stash.`));
  }
  return out;
}

/** 'claim crate [for me | for party]': lock a stash to yourself or your party. */
export function claimStash(s: AreaState, me: Entity, c: Entity, how: string, now: number): Out {
  if (c.excavation) return new Out().to(me.id, "You cannot lock a patch of earth. Build a lockbox for secured storage; a burial can be concealed but others may uncover it.");
  const out = new Out();
  const k = c.container!;
  const g = me.player?.group;
  const forParty = /\b(party|group|us|team)\b/.test(how) || (!/\b(me|myself|mine)\b/.test(how) && !!g);
  if (forParty && !g) return out.to(me.id, "You're not in a party. ('party invite <name>' to start one, or 'claim it for me'.)");
  const lock = stashLock(c, me);
  if (lock) return out.to(me.id, lock);
  if (forParty) {
    if (k.group === g && !k.owner) return out.to(me.id, `${capitalize(c.name)} is already your party's.`);
    k.group = g;
    delete k.owner;
    out.to(me.id, `You scratch your party's mark into ${c.name}. Only your party can open it now.`);
  } else {
    if (k.owner === me.name.toLowerCase() && !k.group) return out.to(me.id, `${capitalize(c.name)} is already yours.`);
    k.owner = me.name.toLowerCase();
    delete k.group;
    (c.attrs ??= {}).ownerName = me.name;
    out.to(me.id, `You fit your own lock to ${c.name}. Only you can open it now.`);
  }
  (c.attrs ??= {}).claimedBy = me.name;
  s.touch(c);
  return out.room(`${me.name} claims ${c.name}.`, me.id)
    .event({ type: "group", at: now, actor: me.id, target: c.id, text: `${me.name} claimed ${c.name}${forParty ? ` for party ${g}` : ""}` });
}

/** 'unclaim crate': take your lock off. */
export function unclaimStash(s: AreaState, me: Entity, c: Entity): Out {
  const out = new Out();
  const k = c.container!;
  if (!k.owner && !k.group) return out.to(me.id, `${capitalize(c.name)} isn't locked.`);
  const lock = stashLock(c, me);
  if (lock) return out.to(me.id, lock);
  delete k.owner;
  delete k.group;
  delete c.attrs?.claimedBy;
  s.touch(c);
  return out.to(me.id, `You take the lock off ${c.name}. Anyone can open it now.`);
}

/** 'force crate': try to break a locked stash open with a prying tool. */
export function forceStash(s: AreaState, me: Entity, c: Entity, now: number, inFight: boolean): Out {
  if (c.excavation) return new Out().to(me.id, "There is no lock to force. Dig up the buried contents instead.");
  const out = new Out();
  if (!c.container || (!c.container.owner && !c.container.group)) return out.to(me.id, `${capitalize(c.name)} isn't locked.`);
  if (!stashLock(c, me)) return out.to(me.id, `${capitalize(c.name)} is yours to open.`);
  const problem = breakInProblem(s, me, c);
  if (problem) return out.to(me.id, problem);
  if (inFight) return out.to(me.id, "Not with a fight on.");
  const tool = toolsFor(s, me, "pry")[0];
  if (!tool) return out.to(me.id, `You'd need something to pry with (a crowbar, a pry bar) to force ${c.name}.`);
  if (me.player) me.player.hostileUntil = now + s.config.pvp.hostileMinutes * MINUTE;
  s.touch(me);
  const a = (c.attrs ??= {});
  const hp = (a.lockHp as number | undefined) ?? BASES.stashLockHp;
  const left = hp - Math.max(1, s.rng.die(6) + mod(me.stats?.str ?? 10) + 2);
  out.event({ type: "attack", at: now, actor: me.id, target: c.id, text: `${me.name} forced ${ownerName(c)}'s ${c.name.replace(/^(a|an|the) /, "")}`, data: { theft: true } });
  if (left > 0) {
    a.lockHp = left;
    s.touch(c);
    out.to(me.id, `You jam ${tool.name.replace(/^(a|an) /, "your ")} in and heave. The lock ${left > hp / 2 ? "holds" : "bends"}.`);
    return out.room(`${me.name} is prying at ${c.name}.`, me.id);
  }
  delete c.container.owner;
  delete c.container.group;
  delete a.lockHp;
  delete a.claimedBy;
  s.touch(c);
  out.to(me.id, mk("good", `The lock on ${c.name} gives with a screech. It's open.`));
  return out.room(mk("bad", `${me.name} breaks the lock on ${c.name}!`), me.id);
}

// ---------- Claims ----------

function writeClaim(s: AreaState, out: Out, claim: BaseClaim | undefined, id: string, extra: Record<string, string>): void {
  const areas = new Set<string>([...(claim?.rooms ?? []), s.area.id, ...(s.area.exits ?? []).map((x) => x.to)]);
  const set = (key: string, value: string) => {
    s.worldFlags[key] = value;
    out.host.push({ type: "flag", key, value, areas: [...areas] });
  };
  set(baseKey(id), claim ? JSON.stringify(claim) : "");
  for (const [k, v] of Object.entries(extra)) set(k, v);
}

/** Why this room can't be claimed, if it can't. */
export function claimProblem(s: AreaState, me: Entity, forParty: boolean): string | undefined {
  const a = s.area;
  if (a.safe || a.tags?.includes("hub")) return "This is shared ground. Nobody gets to claim it.";
  const here = baseHere(s);
  if (here) return here.owner === me.name || (here.group && here.group === me.player?.group) ? `This is already your base, ${here.name}.` : `This is ${here.owner}'s base, ${here.name}.`;
  const built = s.here().some(e => e.template === "lean_to" || (e.construction?.rooms ?? 0) > 0 && (e.construction!.owner === me.id || !!e.construction!.group && e.construction!.group === me.player?.group));
  if (coverOf(a) === "covered" && !built) return "There's a roof, but no walls and no door. Put up a lean-to or finish a building here first, or claim a room indoors.";
  if (a.outdoor && !built) return "Out in the open there's nothing to hold. Claim a room indoors, or put up a lean-to or a permanent building here first.";
  const resident = s.here().find((e) => e.kind === "npc" && isAlive(e) && (e.npc?.roams === false || e.attrs?.sells || e.attrs?.quests));
  if (resident) return `${capitalize(resident.name)} already lives here.`;
  if (forParty) {
    const g = me.player?.group;
    if (!g) return "You're not in a party. ('base claim' on your own, or 'party invite <name>' first.)";
    const theirs = readBase(s, flagString(s, groupKey(g)));
    if (theirs) return `Your party already has a base: ${theirs.name}. ('base abandon' there first.)`;
  } else {
    const mine = readBase(s, flagString(s, ownerKey(me.name)));
    if (mine) return `You already have a base: ${mine.name}. ('base abandon' there first, or 'base claim for party'.)`;
  }
  return undefined;
}

/** Bookmark the base (this room) as "home". */
function homeBookmark(s: AreaState, me: Entity, out: Out): void {
  const marks = bookmarksOf(me).filter((b) => b.name.toLowerCase() !== "home");
  if (marks.length >= MAX_BOOKMARKS) {
    out.to(me.id, mk("sys", "(Your bookmarks are full, so it isn't bookmarked as home. 'bookmark home' after forgetting one.)"));
    return;
  }
  marks.push({ name: "home", area: s.area.id, label: s.area.name, zone: s.area.zone });
  (me.attrs ??= {}).bookmarks = marks;
  s.touch(me);
  out.to(me.id, mk("sys", "Bookmarked as \"home\"."));
}

function claimBase(s: AreaState, me: Entity, rest: string, now: number): Out {
  const out = new Out();
  const m = /^(?:for\s+(?:the\s+|my\s+|our\s+)?(party|group|us|team|me|myself)\s*)?(?:(?:called|named|as)\s+)?(.*)$/i.exec(rest.trim());
  const forParty = !!m?.[1] && !/^(me|myself)$/i.test(m[1]);
  const problem = claimProblem(s, me, forParty);
  if (problem) return out.to(me.id, problem);
  const name = (m?.[2] ?? "").replace(/[^\p{L}\p{N} '\-.]/gu, "").trim().slice(0, 40) || (forParty ? "the party's base" : `${me.name}'s place`);
  const claim: BaseClaim = { id: s.area.id, name, owner: me.name, group: forParty ? me.player!.group : undefined, since: now, rooms: [s.area.id], allow: [] };
  writeClaim(s, out, claim, claim.id, { [roomKey(s.area.id)]: claim.id, [forParty ? groupKey(claim.group!) : ownerKey(me.name)]: claim.id });
  jot(me, { at: now, kind: "self", text: `Claimed ${s.area.name} as ${forParty ? "a base for your party" : "a base"}: ${name}`, area: s.area.id });
  s.touch(me);
  out.to(me.id, mk("good", `You claim ${s.area.name} as ${forParty ? "your party's base" : "your base"}: ${name}.`) +
    "");
  homeBookmark(s, me, out);
  out.room(`${me.name} looks around with a proprietary eye and claims this place.`, me.id);
  out.event({ type: "group", at: now, actor: me.id, text: `${me.name} claimed ${s.area.name} as a base`, data: { base: claim.id } });
  return out;
}

function info(s: AreaState, me: Entity): Out {
  const out = new Out();
  const here = baseHere(s);
  const lines: string[] = [];
  if (here) {
    const st = standing(here, me);
    lines.push(`${mk("title", here.name)}: ${here.group ? `${here.owner}'s party's base` : `${here.owner}'s base`}${st === "owner" ? " (yours)" : st === "party" ? " (your party's)" : st === "guest" ? " (you're welcome here)" : ""}.`);
    lines.push(`Rooms: ${here.rooms.length}/${BASES.maxRooms}. Doors: ${here.open ? "open to anyone" : "locked to outsiders"}.`);
    if (st && st !== "guest") lines.push(`Let in: ${here.allow.length ? here.allow.join(", ") : "nobody else"}.`);
    const stashes = s.here().filter((e) => e.container && e.fixed && (e.container.owner || e.container.group) && !cacheHiddenFrom(s, me, e));
    if (stashes.length) lines.push(`Stashes here: ${stashes.map((c) => `${c.name}${stashLock(c, me) ? " (locked)" : ""}`).join(", ")}.`);
  }
  const mine = basesOf(s, me).filter((b) => b.id !== here?.id);
  for (const b of mine) lines.push(`${b.group ? "Your party's base" : "Your base"}: ${b.name}.`);
  if (!lines.length) {
    lines.push("You have no base. Find a room indoors that nobody lives in and 'base claim [name]' (or 'base claim for party').",
      );
  }
  return out.to(me.id, lines.join("\n"));
}

function mustBeMember(s: AreaState, me: Entity): BaseClaim | string {
  const here = baseHere(s);
  if (!here) return "You're not in a base. ('base claim' to make this one yours.)";
  const st = standing(here, me);
  if (st !== "owner" && st !== "party") return `This is ${here.owner}'s base, not yours.`;
  return here;
}

function update(s: AreaState, out: Out, claim: BaseClaim, extra: Record<string, string> = {}): void {
  writeClaim(s, out, claim, claim.id, extra);
}

/** "4 planks", "2 more handfuls of nails". */
function counted(id: string, n: number, more = ""): string {
  const name = (TEMPLATES[id]?.name ?? id).replace(/^(?:a|an) (?:wooden )?/, "");
  return `${n}${more} ${n === 1 ? name : /^\S+ of /.test(name) ? name.replace(/^(\S+) of /, "$1s of ") : `${name}s`}`;
}

function buildRoom(s: AreaState, me: Entity, rest: string, now: number): Out {
  const out = new Out();
  const claim = mustBeMember(s, me);
  if (typeof claim === "string") return out.to(me.id, claim);
  const m = /^(\w+)\s+(.+)$/.exec(rest.trim());
  const DIRS: Record<string, Direction> = { n: "north", s: "south", e: "east", w: "west", ne: "northeast", nw: "northwest", se: "southeast", sw: "southwest", u: "up", d: "down" };
  const dirWord = (m?.[1] ?? "").toLowerCase();
  const dir = (DIRS[dirWord] ?? (["north", "south", "east", "west", "northeast", "northwest", "southeast", "southwest", "up", "down", "in", "out"].includes(dirWord) ? dirWord : undefined)) as Direction | undefined;
  const [rawName, rawDesc] = (m?.[2] ?? "").split(":").map((x) => x.trim());
  if (!dir || !rawName) return out.to(me.id, "Usage: base build <way> <room name> [: what it's like]   (e.g. 'base build up Lookout : a plank platform on the roof')");
  if (s.area.exits.some((x) => x.dir === dir)) return out.to(me.id, `There's already a way ${dir} from here.`);
  if (claim.rooms.length >= BASES.maxRooms) return out.to(me.id, `${claim.name} already has ${claim.rooms.length} rooms, the most a base can have.`);
  const place = placeInfo?.(s.area.id);
  if (place && place.rooms >= place.maxRooms) return out.to(me.id, `This ${place.label} has room for ${place.maxRooms} rooms and has them all.`);
  if (!toolsFor(s, me, "hammer").length) return out.to(me.id, "You need a hammer to build a room.");
  const need = new Map<string, number>();
  for (const id of BASES.roomCost) need.set(id, (need.get(id) ?? 0) + 1);
  const short = [...need].filter(([id, n]) => s.countOf(me.id, id) < n).map(([id, n]) => `${counted(id, n - s.countOf(me.id, id), " more")}`);
  if (short.length) return out.to(me.id, `A new room takes ${[...need].map(([id, n]) => counted(id, n)).join(" and ")}. You need ${short.join(" and ")}.`);
  for (const [id, n] of need) s.consume(me.id, id, n);
  const name = rawName.replace(/[^\p{L}\p{N} '\-.]/gu, "").slice(0, 40);
  const desc = (rawDesc && rawDesc.length >= 20 ? rawDesc : `${name}: rough walls of salvaged planks, nailed up by ${me.name}${claim.group ? " and friends" : ""} as part of ${claim.name}. It smells of sawdust and old rain.`).slice(0, 400);
  const id = `${claim.id}_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 16)}_${Math.floor(s.rng.next() * 1e6).toString(36)}`;
  out.host.push({ type: "build", by: me.name, player: me.name, op: { op: "room", from: s.area.id, dir, name, desc, id } });
  claim.rooms.push(id);
  update(s, out, claim, { [roomKey(id)]: claim.id });
  out.to(me.id, `You frame out a new room ${dir} and nail it together: ${name}. (It's part of ${claim.name}.)`);
  out.room(`${me.name} hammers together a new room ${dir}.`, me.id);
  out.event({ type: "group", at: now, actor: me.id, text: `${me.name} built ${name} onto ${claim.name}`, data: { base: claim.id } });
  return out;
}

/** 'base ...' */
export function baseCommand(s: AreaState, me: Entity, args: string, now: number): Out {
  const [sub = "", ...restWords] = args.trim().split(/\s+/);
  const rest = restWords.join(" ");
  const out = new Out();
  switch (sub.toLowerCase()) {
    case "": case "info": case "status": return info(s, me);
    case "claim": case "here": return claimBase(s, me, rest, now);
    case "build": case "add": case "extend": return buildRoom(s, me, rest, now);
    case "name": case "rename": case "call": {
      const claim = mustBeMember(s, me);
      if (typeof claim === "string") return out.to(me.id, claim);
      const name = rest.replace(/[^\p{L}\p{N} '\-.]/gu, "").trim().slice(0, 40);
      if (!name) return out.to(me.id, "Call it what? 'base name <name>'");
      claim.name = name;
      update(s, out, claim);
      return out.to(me.id, `Your base is now called ${name}.`);
    }
    case "allow": case "invite": case "deny": case "ban": case "remove": {
      const claim = mustBeMember(s, me);
      if (typeof claim === "string") return out.to(me.id, claim);
      const named = rest.trim().replace(/^@/, "").replace(/\s+/g, " ");
      const who = (s.playerByName(named)?.name ?? named).toLowerCase();
      if (!who) return out.to(me.id, `Usage: base ${sub} <name>`);
      const allowing = sub === "allow" || sub === "invite";
      claim.allow = claim.allow.filter((x) => x !== who);
      if (allowing) claim.allow.push(who);
      update(s, out, claim);
      const shown = s.playerByName(who)?.name ?? capitalize(who);
      return out.to(me.id, allowing ? `${shown} can come and go through your doors now.` : `${shown} is no longer let in.`);
    }
    case "open": case "unlock": case "lock": case "close": case "shut": {
      const claim = mustBeMember(s, me);
      if (typeof claim === "string") return out.to(me.id, claim);
      claim.open = sub === "open" || sub === "unlock";
      update(s, out, claim);
      return out.to(me.id, claim.open ? "You prop the doors open. Anyone can come and go until you 'base lock' them." : "You bar the doors. Only your people get through now.")
        .room(claim.open ? `${me.name} props the doors open.` : `${me.name} bars the doors.`, me.id);
    }
    case "abandon": case "leave": case "unclaim": {
      const claim = mustBeMember(s, me);
      if (typeof claim === "string") return out.to(me.id, claim);
      if (claim.owner !== me.name && !(claim.group && claim.group === me.player?.group)) return out.to(me.id, "Only its owner can give it up.");
      const extra: Record<string, string> = {};
      for (const r of claim.rooms) extra[roomKey(r)] = "";
      extra[claim.group ? groupKey(claim.group) : ownerKey(claim.owner)] = "";
      writeClaim(s, out, undefined, claim.id, extra);
      return out.to(me.id, `You give up ${claim.name}. It's anyone's now. (Doors and stashes stay; stashes keep their locks.)`);
    }
    default:
      return out.to(me.id, "Bases: 'base' (what's here and yours), 'base claim [for party] [name]', 'base build <way> <room name>', 'base name <name>', 'base allow/deny <name>', 'base open/lock', 'base abandon'.");
  }
}

/** For building.ts: where doors and caches may go. */
export function baseStructureRule(s: AreaState, me: Entity | undefined, tpl: string): string | undefined {
  if (tpl === "door") {
    const here = baseHere(s);
    if (!here) return "Doors go on a base. 'base claim' this place first.";
    if (me && standing(here, me) !== "owner" && standing(here, me) !== "party") return `This is ${here.owner}'s base, not yours.`;
    return undefined;
  }
  if (tpl === "cache" && s.area.safe) return "Too many eyes here to hide anything.";
  return undefined;
}

/** After building a cache: lock it to its maker (and their party). */
export function lockCache(c: Entity, me: Entity): void {
  if (!c.container) return;
  c.container.owner = me.name.toLowerCase();
  if (me.player?.group) c.container.group = me.player.group;
  Object.assign((c.attrs ??= {}), { ownerName: me.name, claimedBy: me.name });
}


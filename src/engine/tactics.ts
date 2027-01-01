/**
 * Tactics: range, cover, reloading, switching weapons and dual-wielding.
 *
 * Range is kept per pair of combatants: close, near or far. Fights start
 * close (an ordinary brawl), except an opening shot at someone who isn't
 * already on you, which starts near. Melee only lands at close range: swinging
 * at someone further off spends the turn closing in. Every weapon has a range
 * profile (accuracy per band), from its data or, by default, from its ammo.
 *
 * Cover is something solid in the room (a car, a wall, a counter). It adds
 * defense against ranged attacks, but not against someone standing over you,
 * and you leave it when you charge or move.
 *
 * Guns track rounds fired since reloading (attrs.spent); reloading takes a turn.
 * Bows add the archer's strength and arrows can often be picked up again.
 * A light weapon in the off hand gives an extra, weaker strike.
 */
import { disturb } from "./meditation";
import { inBattle } from "./battles";
import { protectedPickup, respectedBy, respectPlayerItem } from "./loot";
import { atHand, gearHolding, shieldOf } from "./carry";
import { firearmBalance } from "./ballistics";
import { MINUTE } from "./config";
import { t as mk } from "./markup";
import { isStunned, queueNext } from "./combat";
import { perchOf } from "./perch";
import { beginSwitch, drawMs, fighting, stowMs, switchMs } from "./switching";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { plainName, yours } from "./item-names";
import type { AttackStyle, Entity, Weapon } from "./types";

export type Band = "close" | "near" | "far";
export const BANDS: Band[] = ["close", "near", "far"];

type Profile = Partial<Record<Band, number>>;
type WeaponContext = Pick<Entity, "name" | "keywords" | "template" | "item"> & { attrs?: Entity["attrs"] };
interface Kind { match: RegExp; named?: RegExp; profile: Profile; magazine?: number; loud?: boolean; recover?: number; draw?: boolean; twoHanded?: boolean; label: string }
/** Defaults by ammunition, so existing weapon data works without new fields. */
const KINDS: Kind[] = [
  { match: /\b(bow|longbow|crossbow)\b|arrow|bolt/, profile: { close: -3, near: 0, far: 1 }, recover: 0.6, draw: true, twoHanded: true, label: "bow" },
  { match: /sling|shot$|pebble|bearing/, profile: { close: -1, near: 0, far: -2 }, recover: 0.3, twoHanded: true, label: "sling" },
  { match: /shotgun|scattergun|shell|12g|20g|gauge/, named: /\b(shotgun|scattergun)\b/, profile: { close: 1, near: 0, far: -4 }, magazine: 5, loud: true, twoHanded: true, label: "shotgun" },
  { match: /revolver|357|38special|44mag/, named: /\brevolver\b/, profile: { close: 0, near: 0, far: -3 }, magazine: 6, loud: true, label: "revolver" },
  { match: /rifle|carbine|3030|3006|308|556|762|223/, named: /\b(rifle|carbine)\b/, profile: { close: -2, near: 1, far: 1 }, magazine: 5, loud: true, twoHanded: true, label: "rifle" },
  { match: /pistol|handgun|9mm|10mm|380|45acp|22lr|round/, named: /\b(pistol|handgun)\b/, profile: { close: 0, near: 0, far: -3 }, magazine: 8, loud: true, label: "pistol" },
];
const MELEE: Profile = { close: 0 };
const THROWN: Profile = { close: 0, near: -1, far: -4 };
const RANGED_DEFAULT: Profile = { close: -1, near: 0, far: -2 };

/** "pistol", "rifle", "bow"... for a ranged weapon, or undefined. */
export function rangedKind(w: Weapon, item?: Entity): string | undefined {
  return kindOf(w, item)?.label;
}

/** By what the weapon is called first (a .22 rifle and a .22 pistol share ammo), then by its ammo. */
function kindOf(w: Weapon, item?: WeaponContext): Kind | undefined {
  if (!w.ranged) return undefined;
  const words = item ? [item.template ?? "", plainName(item), ...item.keywords].join(" ").toLowerCase() : "";
  // Cartridge weapons cannot be bows or slings, even with names such as "bolt action".
  const kinds = firearmBalance(w) ? KINDS.filter(k => k.magazine) : KINDS;
  return (words && (kinds.find(k => k.named?.test(words)) ?? kinds.find(k => k.match.test(words))))
    || (w.ammo ? kinds.find((k) => k.match.test(w.ammo!)) : undefined);
}

/** Everything tactics needs to know about a weapon, with defaults filled in. */
export function weaponTraits(w: Weapon, item?: WeaponContext): { profile: Profile; magazine?: number; loud: boolean; recover: number; draw: boolean; twoHanded: boolean } {
  const k = kindOf(w, item);
  return {
    profile: w.rangeMods ?? (w.ranged ? k?.profile ?? RANGED_DEFAULT : MELEE),
    magazine: w.magazine ?? k?.magazine,
    loud: w.loud ?? k?.loud ?? false,
    recover: w.recover ?? k?.recover ?? 0,
    draw: w.draw ?? k?.draw ?? false,
    twoHanded: w.twoHanded ?? k?.twoHanded ?? ((item?.item?.weight ?? 0) >= 3),
  };
}

export function profileFor(w: Weapon, style: AttackStyle, item?: Entity): Profile {
  if (style === "throw") return THROWN;
  if (style !== "shoot") return MELEE;
  return weaponTraits(w, item).profile;
}

// ---------- Range ----------

type RangeMap = Record<string, { b: Band; at: number }>;
const rangesOf = (e: Entity) => (e.attrs?.ranges as RangeMap | undefined);

export function rangeBetween(s: AreaState, a: Entity, b: Entity, now: number): Band {
  const r = rangesOf(a)?.[b.id];
  if (!r || now - r.at > s.config.combat.rangeStaleMinutes * MINUTE) return "close";
  return r.b;
}
/** Whether these two have a live range (they're in a fight at some distance or close). */
export function engaged(s: AreaState, a: Entity, b: Entity, now: number): boolean {
  const r = rangesOf(a)?.[b.id];
  return !!r && now - r.at <= s.config.combat.rangeStaleMinutes * MINUTE;
}
export function setRange(s: AreaState, a: Entity, b: Entity, band: Band, now: number): void {
  for (const [x, y] of [[a, b], [b, a]] as const) {
    const m = ((x.attrs ??= {}).ranges ??= {}) as RangeMap;
    m[y.id] = { b: band, at: now };
    // Keep it small: forget the stalest.
    const keys = Object.keys(m);
    if (keys.length > 8) delete m[keys.sort((p, q) => m[p]!.at - m[q]!.at)[0]!];
    s.touch(x);
  }
}

// ---------- Cover ----------

const COVER_WORDS = ["car", "cars", "truck", "van", "bus", "wall", "walls", "counter", "crate", "crates", "barricade", "dumpster", "pillar", "column", "rubble", "boulder", "rock", "rocks", "tree", "trees", "stump", "log", "sandbags", "sandbag", "barrel", "barrels", "desk", "shelf", "shelves", "pews", "pew", "fence", "planter", "container", "boxcar", "car body", "wreck", "wreckage", "hull", "machine", "machinery", "pallets", "pallet", "kiosk", "booth", "statue", "fountain", "ruins", "debris", "tank", "tractor", "sign", "berm", "embankment", "door", "doorway", "seawall", "railing", "piling", "pilings"];

export interface CoverSpot { name: string; defense: number }

/** What you could get behind here: scenery, placed structures, or (indoors) the room itself. */
export function coverHere(s: AreaState, query = ""): CoverSpot | undefined {
  const q = query.toLowerCase().replace(/^(behind|under|beside|by|in|at)\s+(the\s+)?/, "").trim();
  const cc = s.config.combat;
  const spots: CoverSpot[] = [];
  for (const sc of s.area.scenery ?? []) {
    if (sc.talk?.length) continue;
    const words = [...sc.keywords, ...sc.name.toLowerCase().split(/\s+/)];
    if (words.some((w) => COVER_WORDS.includes(w.toLowerCase()))) spots.push({ name: sc.name, defense: cc.coverDefense });
  }
  for (const e of s.here()) {
    if (e.kind === "item" && (e.attrs?.structure || e.fixed || (e.item?.weight ?? 0) >= 30)) spots.push({ name: e.name, defense: cc.coverDefense });
  }
  if (!s.area.outdoor) spots.push({ name: "a doorframe", defense: cc.indoorCoverDefense });
  if (!q) return spots[0];
  return spots.find((x) => x.name.toLowerCase().includes(q)) ?? undefined;
}

export function coverOf(s: AreaState, e: Entity): { name: string; defense: number } | undefined {
  const c = e.attrs?.cover as { area: string; name: string; defense: number } | undefined;
  return c && c.area === s.area.id && e.loc.area === s.area.id ? c : undefined;
}
export function leaveCover(s: AreaState, e: Entity): string | undefined {
  const c = coverOf(s, e);
  if (e.attrs?.cover) { delete e.attrs.cover; s.touch(e); }
  return c?.name;
}
export function enterCover(s: AreaState, e: Entity, spot: CoverSpot): void {
  (e.attrs ??= {}).cover = { area: s.area.id, name: spot.name, defense: spot.defense };
  s.touch(e);
}

// ---------- Ammunition ----------

/**
 * Magazines are counted, not filled: rounds stay in your pack (9mm is money too), and the
 * gun tracks how many it has fired since the last reload (attrs.spent). What's "loaded" is
 * the rest of the magazine, as far as your rounds go.
 */
export function loadedIn(s: AreaState, holder: Entity, item: Entity, w: Weapon): number {
  const mag = weaponTraits(w, item).magazine;
  if (!mag || !w.ammo) return 0;
  const spent = (item.attrs?.spent as number | undefined) ?? 0;
  return Math.max(0, Math.min(mag - spent, s.countOf(holder.id, w.ammo)));
}

/** Whether what they're recovering from is reloading. */
export const reloading = (e: Entity): boolean => !!e.attrs?.reloadedAt && e.attrs.reloadedAt === e.attrs.lastAttackAt;

/** Whether reloading it would put any more in it. */
export function canReload(s: AreaState, holder: Entity, item: Entity): boolean {
  const w = item.weapon, mag = w && weaponTraits(w, item).magazine;
  return !!mag && !!w.ammo && loadedIn(s, holder, item, w) < Math.min(mag, s.countOf(holder.id, w.ammo));
}

/** Fire one round from the magazine: uses a round from the pack. False if it's empty. */
export function fireRound(s: AreaState, holder: Entity, item: Entity, w: Weapon): boolean {
  if (loadedIn(s, holder, item, w) <= 0 || !s.consume(holder.id, w.ammo!, 1)) return false;
  (item.attrs ??= {}).spent = ((item.attrs?.spent as number | undefined) ?? 0) + 1;
  s.touch(item);
  return true;
}

/** Reload: a fresh magazine's worth, as far as your rounds go. Returns how many are ready (0: nothing to load or already full). */
export function reloadGun(s: AreaState, holder: Entity, item: Entity, w: Weapon): number {
  const mag = weaponTraits(w, item).magazine;
  if (!mag || !w.ammo) return 0;
  const spent = (item.attrs?.spent as number | undefined) ?? 0;
  const have = s.countOf(holder.id, w.ammo);
  if (!spent || !have || loadedIn(s, holder, item, w) >= Math.min(mag, have)) return 0;
  (item.attrs ??= {}).spent = 0;
  s.touch(item);
  return Math.min(mag, have);
}

/** A spent arrow (or steel ball) lands here, often reusable. */
export function dropSpent(s: AreaState, ammo: string, now: number, shooter?: Entity, target?: Entity): void {
  const owner = shooter?.player && !shooter.attrs?.afar && shooter.loc.area === s.area.id ? shooter : undefined;
  const pile = s.here().find((e) => e.kind === "item" && e.template === ammo && e.item?.qty !== undefined && !e.attrs?.structure
    && e.attrs?.projectileTarget === target?.id
    && (owner ? respectedBy(s, e) === owner.id : !protectedPickup(s, e, now)));
  const item = pile ?? s.spawn(ammo, { area: s.area.id }, now);
  if (target) { (item.attrs ??= {}).projectileTarget = target.id; s.touch(item); }
  if (pile?.item) { pile.item.qty = (pile.item.qty ?? 1) + 1; s.touch(pile); }
  if (owner) respectPlayerItem(s, owner, item);
}

/** A gunshot: animals bolt, sleepers wake, and anyone spoiling for a fight turns toward the shooter. */
const lastHeard = new WeakMap<AreaState, number>();

export function gunshot(s: AreaState, shooter: Entity, now: number, flee: (npc: Entity) => Out, landed?: string): Out {
  const out = new Out();
  disturb(s, now);
  // In a battle it never stops, and what's said about it already is enough.
  if (!inBattle(shooter)) out.room(mk("bad", "The crack of the shot echoes off everything."), shooter.id);
  // Next door hears it too (once a minute is plenty: a firefight is one long noise).
  const near = [...new Set((s.area.exits ?? []).map((x) => x.to).filter((id) => id !== landed))]; // Where it landed knows already.
  const last = lastHeard.get(s);
  if (near.length && (last === undefined || now - last >= MINUTE || now < last)) {
    lastHeard.set(s, now);
    out.host.push({ type: "noise", kind: "gunshot", from: s.area.id, areas: near });
  }
  for (const e of s.here()) {
    if (e.id === shooter.id || !e.npc || !isAlive(e) || e.conditions?.bound) continue;
    if (e.conditions?.resting) { delete e.conditions.resting; s.touch(e); }
    if (!isAwake(e, now)) continue;
    if (["prey", "livestock"].includes(e.npc.role ?? "")) out.merge(flee(e));
    else if (e.npc.temper === "aggressive" && !e.attrs?.target && shooter.kind === "player") { (e.attrs ??= {}).target = shooter.id; s.touch(e); }
  }
  return out;
}

// ---------- Two weapons ----------

export function offhandOf(s: AreaState, e: Entity): Entity | undefined {
  const o = s.get(e.equipment?.offhand);
  return o?.weapon && o.loc.in === e.id && o.id !== e.equipment?.weapon ? o : undefined;
}

/** Why this pair can't be dual-wielded, or undefined if it can. */
export function cannotPair(s: AreaState, main: Entity | undefined, off: Entity): string | undefined {
  if (!off.weapon) return `${capitalize(off.name)} isn't a weapon.`;
  if (main && main.id === off.id) return "That's already in your main hand.";
  if (weaponTraits(off.weapon, off).twoHanded) return `${capitalize(off.name)} needs both hands.`;
  if ((off.item?.weight ?? 0) > s.config.combat.offhandMaxWeight) return `${capitalize(off.name)} is too heavy for your off hand.`;
  if (main?.weapon && weaponTraits(main.weapon, main).twoHanded) return `${capitalize(main.name)} needs both hands.`;
  return undefined;
}

// ---------- Commands ----------

type Handler = (s: AreaState, me: Entity, args: string, ctx: { now: number; realNow: number }, verb: string) => Out;
const say = (text: string, me: Entity) => new Out().to(me.id, text);

/** Two players who've traded blows here in the last little while (NPCs have a target; players only have what they last did). */
export function duelling(s: AreaState, a: Entity, b: Entity, now: number): boolean {
  if (!a.player || !b.player) return false;
  const hit = (by: Entity, who: Entity) => !!who.player!.recentAttackers?.some((x) => x.id === by.id && x.area === s.area.id && now - x.at <= s.config.pvp.fightMinutes * MINUTE);
  return hit(a, b) || hit(b, a);
}

/** Everyone in a fight with me here: they target me, I target them, or we have a live range. */
export function opponents(s: AreaState, me: Entity, now: number): Entity[] {
  return s.here().filter((e) => e.id !== me.id && e.stats && isAlive(e) && isAwake(e, now) && !e.conditions?.bound &&
    (e.attrs?.target === me.id || me.player?.combatTarget?.id === e.id && me.player.combatTarget.area === s.area.id || engaged(s, me, e, now) || duelling(s, me, e, now)));
}

/** Take a turn, or (still recovering) line the move up as the next one. */
function spendTurn(s: AreaState, me: Entity, realNow: number, line: string, doing: string, target?: Entity): Out | undefined {
  const busy = queueNext(s, me, realNow, line.trim(), doing, target);
  if (busy) return busy;
  (me.attrs ??= {}).lastAttackAt = realNow;
  s.touch(me);
  return undefined;
}

export function tacticsCommands(base: { wield: Handler; unwield: Handler }) {
  const cover: Handler = (s, me, args, { now, realNow }) => {
    const current = coverOf(s, me);
    const spot = coverHere(s, args);
    if (!spot) return say(args.trim() ? `There's no ${args.trim().replace(/^(behind|under)\s+/, "")} here solid enough to hide behind.` : "There's nothing here solid enough to take cover behind. Open ground.", me);
    if (current && current.name === spot.name) return say(`You're already behind ${spot.name}.`, me);
    const busy = spendTurn(s, me, realNow, `cover ${args}`, `get behind ${spot.name}`);
    if (busy) return busy;
    enterCover(s, me, spot);
    for (const o of opponents(s, me, now)) if (rangeBetween(s, me, o, now) === "close" && o.attrs?.target === me.id) setRange(s, me, o, "close", now);
    return new Out().to(me.id, `You duck behind ${spot.name}. ${mk("sys", "(Cover: much harder to hit from range. Charging or moving leaves it.)")}`)
      .room(`${me.name} ducks behind ${spot.name}.`, me.id);
  };

  const advance: Handler = (s, me, args, { now, realNow }) => {
    const foes = opponents(s, me, now);
    const t = args.trim() ? s.find(args.replace(/^(on|toward|towards|at)\s+/, ""), s.here().filter((e) => e.stats && e.id !== me.id)) : foes.find((f) => f.id === me.player?.combatTarget?.id) ?? foes[0];
    if (!t) return say("Close in on whom?", me);
    if (rangeBetween(s, me, t, now) === "close") return say(`You're already right on ${t.name}.`, me);
    const busy = spendTurn(s, me, realNow, `advance #${t.id}`, `close in on ${t.name}`, t);
    if (busy) return busy;
    const left = leaveCover(s, me);
    setRange(s, me, t, "close", now);
    if (me.player) me.player.combatTarget = { id: t.id, area: s.area.id };
    return new Out().to(me.id, `You ${left ? `break from ${left} and ` : ""}close in on ${t.name}.`).to(t.id, `${capitalize(me.name)} closes in on you!`).room(`${me.name} closes in on ${t.name}.`, me.id, t.id);
  };

  const retreat: Handler = (s, me, _args, { now, realNow }) => {
    const foes = opponents(s, me, now);
    if (!foes.length) return say("Nobody's on you. You can just walk away.", me);
    const busy = spendTurn(s, me, realNow, "retreat", "back off");
    if (busy) return busy;
    const out = new Out();
    // Getting away from someone who's swinging at you takes a quick step: agility against theirs.
    const close = foes.filter((f) => rangeBetween(s, me, f, now) === "close");
    const mod = (e: Entity) => Math.floor(((e.stats?.agi ?? 10) - 10) / 2);
    const blocker = close.find((f) => s.rng.die(20) + mod(f) > s.rng.die(20) + mod(me) + 2);
    if (blocker) return out.to(me.id, `You try to back off, but ${blocker.name} stays right on you.`).room(`${me.name} tries to back away from ${blocker.name}, without luck.`, me.id);
    for (const f of foes) {
      const b = rangeBetween(s, me, f, now);
      setRange(s, me, f, b === "close" ? "near" : "far", now);
    }
    const where = foes.map((f) => `${f.name} (${rangeBetween(s, me, f, now)})`).join(", ");
    return out.to(me.id, `You back off, opening some distance: ${where}.`).room(`${me.name} backs away, putting space between them and the fight.`, me.id);
  };

  const reload: Handler = (s, me, args, { now, realNow }) => {
    const gun = args.trim() ? s.find(args, atHand(s, me).filter((e) => e.weapon)) : s.get(me.equipment?.weapon);
    const off = offhandOf(s, me);
    const guns = [gun, off].filter((g): g is Entity => !!g?.weapon && !!weaponTraits(g.weapon, g).magazine && g.loc.in === me.id);
    if (!guns.length) return say(gun?.weapon?.ranged ? `${capitalize(yours(gun))} doesn't take a magazine; it loads as you shoot.` : "You aren't holding a gun to reload.", me);
    const results: string[] = [];
    let any = false;
    for (const g of guns) {
      const mag = weaponTraits(g.weapon!, g).magazine!;
      const before = loadedIn(s, me, g, g.weapon!);
      const have = s.countOf(me.id, g.weapon!.ammo!);
      if (!have) { results.push(`You have nothing to load into ${yours(g)}.`); continue; }
      if (before >= Math.min(mag, have)) { results.push(`${capitalize(yours(g))} is already loaded (${before}/${mag}).`); continue; }
      if (!any) {
        const busy = spendTurn(s, me, realNow, `reload ${args}`, `reload ${yours(g)}`);
        if (busy) return busy;
      }
      const n = reloadGun(s, me, g, g.weapon!);
      me.attrs!.reloadedAt = me.attrs!.lastAttackAt;
      any = true;
      results.push(`You reload ${yours(g)} (${n}/${mag}).`);
    }
    const out = new Out().to(me.id, results.join(" "));
    if (any) out.room(`${me.name} reloads.`, me.id).event({ type: "use", at: now, actor: me.id, text: `${me.name} reloaded` });
    return out;
  };

  /** Back to the weapon you held before. */
  const switchWeapon: Handler = (s, me, args, ctx, verb) => {
    if (args.trim() && !/^(weapons?|back|hands)$/i.test(args.trim())) return wieldWrapped(s, me, args, ctx, "wield");
    const prev = s.get(me.attrs?.prevWeapon as string | undefined);
    if (!prev || prev.loc.in !== me.id && !atHand(s, me).includes(prev)) return say("You have no other weapon at hand to switch to. ('wield <weapon>')", me);
    return wieldWrapped(s, me, prev.keywords[0] === undefined ? prev.name : `#${prev.id}`, ctx, verb);
  };

  const wieldWrapped: Handler = (s, me, args, ctx, verb) => {
    // "wield knife in off hand", "wield pistol left", "dual wield knives"
    const m = /^(.+?)\s+(?:in\s+(?:my\s+|your\s+)?)?(?:off[\s-]?hand|left(?:\s+hand)?|other\s+hand|second\s+hand)$/i.exec(args.trim());
    const wanted = s.find((m ? m[1]! : args).trim(), atHand(s, me));
    if (wanted?.weapon && isStunned(me, ctx.now) && fighting(s, me, ctx.now)) return say("You're still reeling.", me);
    if (m || verb === "dual") return wieldOffhand(s, me, (m ? m[1]! : args.replace(/^wield\s+/i, "")).trim(), ctx);
    if (verb !== "wear" && wanted?.weapon && weaponTraits(wanted.weapon, wanted).twoHanded && shieldOf(s, me)) return say("Remove your shield before wielding a two-handed weapon.", me);
    const query = args.trim().startsWith("#") ? args.trim().slice(1) : undefined;
    const before = me.equipment?.weapon;
    const old = s.get(before);
    const holding = old && old.loc.in === me.id ? old : undefined;
    const bags = new Map(atHand(s, me).map((e) => [e.id, gearHolding(s, me, e)]));
    let out: Out;
    if (query) {
      const item = s.get(query);
      out = item ? base.wield(s, me, `#${item.id}`, ctx, verb) : say("You aren't carrying that.", me);
    } else out = base.wield(s, me, args, ctx, verb);
    const after = me.equipment?.weapon;
    if (after && after !== before) {
      if (before) (me.attrs ??= {}).prevWeapon = before;
      const main = s.get(after);
      const off = offhandOf(s, me);
      let ms = switchMs(s, me, holding, main, bags.get(after));
      if (off && (off.id === after || (main?.weapon && weaponTraits(main.weapon, main).twoHanded))) {
        delete me.equipment!.offhand;
        if (off.id !== after) ms += stowMs(s, me, off);
        out.to(me.id, `You put away ${off.id === after ? "your off-hand grip" : yours(off)}: ${main ? yours(main) : "it"} takes both hands.`);
      }
      // With empty hands, wait out whatever was being put away first.
      if (fighting(s, me, ctx.now)) beginSwitch(s, me, ms, after, ctx.realNow, !holding);
      s.touch(me);
    }
    return out;
  };

  const wieldOffhand = (s: AreaState, me: Entity, q: string, ctx: { now: number; realNow: number }): Out => {
    if (shieldOf(s, me)) return say("Your shield occupies your off hand. Remove it before dual-wielding.", me);
    const candidates = atHand(s, me).filter((e) => e.weapon && e.id !== me.equipment?.weapon);
    const off = s.find(q.replace(/s$/, ""), candidates) ?? s.find(q, candidates);
    if (!off) return say(`You have no second ${q} to hold in your off hand.`, me);
    const main = s.get(me.equipment?.weapon);
    const why = cannotPair(s, main && main.loc.in === me.id ? main : undefined, off);
    if (why) return say(why, me);
    const bag = gearHolding(s, me, off);
    if (off.loc.in !== me.id) { off.loc = { in: me.id }; s.touch(off); }
    me.equipment = { ...me.equipment, offhand: off.id };
    s.touch(me);
    if (fighting(s, me, ctx.now)) beginSwitch(s, me, drawMs(s, me, off, bag), off.id, ctx.realNow, true);
    return new Out().to(me.id, `You take ${off.name} in your off hand. ${mk("sys", `(Dual-wielding: an extra, weaker strike each attack, but no parrying.${main ? "" : " Wield a main weapon too."})`)}`)
      .room(`${me.name} takes ${off.name} in their other hand.`, me.id);
  };

  const unwieldWrapped: Handler = (s, me, args, ctx, verb) => {
    if (/^(off[\s-]?hand|left(\s+hand)?|other\s+hand)$/i.test(args.trim()) || (args.trim() && offhandOf(s, me) && s.find(args, [offhandOf(s, me)!]) && !s.find(args, [s.get(me.equipment?.weapon)].filter((x): x is Entity => !!x)))) {
      const off = offhandOf(s, me);
      if (!off) return say("Your off hand is empty.", me);
      delete me.equipment!.offhand;
      s.touch(me);
      return say(`You stop holding ${off.name} in your off hand.`, me);
    }
    const held = s.get(me.equipment?.weapon);
    const out = base.unwield(s, me, args, ctx, verb);
    if (held?.weapon && held.loc.in === me.id && !me.equipment?.weapon && fighting(s, me, ctx.now)) beginSwitch(s, me, stowMs(s, me, held), "", ctx.realNow);
    return out;
  };

  return {
    commands: {
      cover, duck: cover, advance, charge: advance, retreat, fallback: retreat,
      reload, switch: switchWeapon,
      dual: (s, me, args, ctx) => wieldWrapped(s, me, args.replace(/^wield\s+/i, ""), ctx, "dual"),
    } as Record<string, Handler>,
    /** Hooks for the core handlers: "take cover", "back off", "close in", "wield X in off hand", "unwield off hand". */
    intercept(verb: string, s: AreaState, me: Entity, args: string, ctx: { now: number; realNow: number }): Out | undefined {
      const a = args.trim();
      if ((verb === "take" || verb === "get") && /^cover\b/i.test(a)) return cover(s, me, a.replace(/^cover\s*/i, ""), ctx, "cover");
      if (verb === "back" && /^(off|away)\b/i.test(a)) return retreat(s, me, "", ctx, "retreat");
      if (verb === "close" && /^(in|the distance|distance)\b/i.test(a)) return advance(s, me, a.replace(/^(in|the distance|distance)\s*/i, ""), ctx, "advance");
      return undefined;
    },
    wield: wieldWrapped,
    unwield: unwieldWrapped,
  };
}

/** One line for 'status' or the fight: ranges to opponents and cover. */
export function tacticalLine(s: AreaState, me: Entity, now: number): string | undefined {
  const foes = opponents(s, me, now);
  const c = coverOf(s, me);
  const up = perchOf(s, me);
  if (!foes.length && !c && !up) return undefined;
  const parts = foes.map((f) => `${f.name}: ${rangeBetween(s, me, f, now)}${coverOf(s, f) ? " (in cover)" : ""}`);
  return `${up ? `Up ${up.name}. ` : ""}${c ? `Behind ${c.name}. ` : ""}${parts.join("; ")}`;
}

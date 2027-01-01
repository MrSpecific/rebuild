import { foeSigns, tideView } from "./battle-signs";
import { itemTags, type ItemTags } from "./item-card";
import { coldInjury, weatherExposure } from "./weather-exposure";
import { changeable } from "./gear-mods";
import { itemHandling, type ItemHandling } from "./item-handling";
import { weaponDamage } from "./ballistics";
/**
 * What the web client's panels show: money, carrying, clock and weather for the top bar, and the
 * inventory panel. Pure functions of the area state, so a future SSH front end can reuse them.
 */
import { shortName } from "./naming";
import { gearActions } from "./gear-uses";
import { CAPABILITIES, capsOf } from "./capabilities";
import { HOUR, MINUTE } from "./config";
import { dayCycle } from "./daylight";
import { timepieceOf } from "./telling-time";
import { canSee, concealed, sneaking } from "./stealth";
import { CURRENCIES, currencyOfTemplate, fmt } from "./currencies";
import { wearText } from "./interact";
import { QUALITY, averageRoll, qualityRank } from "./quality";
import { rowName, portionCount, portionText } from "./portions";
import { BREWS } from "./refreshments";
import { consumableEnergy } from "./nutrition";
import { AreaState, isAlive, isAwake } from "./state";
import type { Entity, WeatherReport } from "./types";
import { burdenNote, gearFor, gearRefuses, isWorn } from "./carry";
import { STATUSES, healingStopped, statusView, type StatusChip } from "./statuses";
import { energyRate as restRate, healRate, idleEnergyRate } from "./recovery";
import { restingFireHours, restingFireIntervals } from "./fire";
import { idleSince, passiveEnergySince } from "./idle";
import { lootView, type LootView } from "./loot";
import { radioView, type RadioView } from "./radio";
import { fishingView, type FishingView } from "./fishing";
import { careKind, conditionWord } from "./upkeep";
import { canReload, coverHere, coverOf, loadedIn, opponents, rangeBetween, weaponTraits } from "./tactics";
import { holderOf } from "./grappling";
import { alliesOf, targetMark, type TargetMark } from "./targets";
import { moonPhase, voiceInDark } from "./light";
import { weaponChoices, type WeaponChoice } from "./switching";
import { copyNote, packOrder, stackKey, stackName } from "./stacks";
import { comparer, markOf, type Mark } from "./compare";
import { TEMPLATES } from "./content";
import { canTrade } from "./trade-access";
import { WARE_KINDS, wareIcon, wareKind, type WareKind } from "./listing";

export interface InvItem extends ItemTags {
  id: string;
  location: { id: string; name: string };
  slot?: string;
  /** For a bag: how full it is, and exactly how much more it takes. */
  storage?: { used: number; capacity: number; free: number; closed?: true; takes?: string };
  /** The other bags whose rules let it in, whether or not there's room just now. */
  fits: string[];
  /** Whether it can be moved about at all: not while it's worn, shut away, or you can't lift a hand. */
  movable?: true;
  /** It comes in piles: put with another of the same `pile`, the two become one. */
  pile?: string;
  name: string;
  count: number;
  /** A word that finds it, for commands ("drop knife"). */
  key: string;
  wielded?: boolean;
  worn?: boolean;
  weight: number;
  /** What kind of thing it is (see WARE_KINDS in listing.ts) and the icon that stands for it. */
  kind: WareKind;
  icon: string;
  handling?: ItemHandling;
  /** Effective base damage, including ammunition balance and item grade/mods. */
  damage?: { dice: string; average: number; per: "shot" | "hit" };
  /** Human-readable compatible ammunition, from this weapon's current configuration. */
  ammo?: string;
  /** Items with the same key are one row: what they're called together, and what sets this copy apart (see stacks.ts). */
  stack: { key: string; name: string; note: string };
  /** Better or worse than what you're using (see compare.ts). */
  vs?: Mark;
  /** What it can be used as ("a blade", "food"). */
  tags: string[];
  /** Uses left, for gear that wears out. */
  wear?: string;
  /** Things you might do with it: label and the command, most likely first. */
  actions: { label: string; cmd: string }[];
}

/** The fight you're in: who, how far, who's behind cover, and what's in your hands. */
export interface FightView {
  foes: ({ id: string; name: string; range: "close" | "near" | "far"; cover?: string; health: string; /** By you, or by somebody else. */ held?: "you" | "other";
    /** How dangerous, 1 to 5, and in a word; and what they look about to do. */ threat?: number; word?: string; leader?: true; about?: string } & Partial<TargetMark>)[];
  /** Who's winning, -2 to 2, from your side. */
  tide?: { value: number; word: string; dire?: true };
  /** Who's on your side in it, and who they're going for. */
  allies?: ({ id: string; name: string; health: string } & Partial<TargetMark>)[];
  /** What you're crouched behind. */
  cover?: string;
  /** Cover you could take here ('cover'), when you aren't in it. */
  coverHere?: string;
  weapon?: string;
  /** "5/8" rounds ready, for a magazine gun. */
  loaded?: string;
  /** Whether 'reload' would do anything. */
  canReload?: boolean;
  offhand?: string;
  /** "dull", "fouled"... */
  condition?: string;
}

export interface PanelView {
  fight?: FightView;
  /** Weapons at hand, to change to. */
  weapons: WeaponChoice[];
  radio?: RadioView;
  fishing?: FishingView;
  loot?: LootView;
  money: { id: string; text: string; amount: number }[];
  weight: number;
  capacity: number;
  /** Current load penalty, if above comfortable carrying capacity. */
  burden?: string;
  clock: string;
  weather?: string;
  /** Going about quietly, until something ends it. */
  sneaking?: true;
  /** For the top bar's sky: game time and how fast it runs, the moon's phase (0 new, 0.5 full), and the weather, unset indoors. */
  sky: { /** They have an exact time from this: "your digital wristwatch". */ by?: string; at: number; scale: number; moon: number; kind?: WeatherReport["condition"] };
  items: InvItem[];
  /** The kinds of thing you're carrying, in the order to show them. */
  kinds: { id: WareKind; icon: string; count: number }[];
  shop?: { name: string; cmd: string };
  /** Buffs, debuffs and conditions, for the status bar. */
  statuses: StatusChip[];
  /** Vitals coming back right now (resting, sleeping, well fed), for the progress rings. */
  recovering: ("hp" | "energy" | "food" | "water")[];
}

export function clockText(now: number): string {
  const { part } = dayCycle(now);
  return `Day ${Math.floor(now / (24 * HOUR)) % 1000}, ${part}`;
}

function actionsFor(i: Entity, key: string, wielded: boolean, worn: boolean, canStow = false, reload = false): { label: string; cmd: string }[] {
  const caps = capsOf(i);
  const out: { label: string; cmd: string }[] = [{ label: "Inspect", cmd: `inspect ${key}` }];
  if (caps.has("food") && portionCount(i)) out.unshift({ label: "Eat", cmd: `eat ${key}` });
  if (caps.has("drink") && portionCount(i)) out.unshift({ label: "Drink", cmd: `drink ${key}` });
  if (i.lamp) {
    if (i.lamp.on || i.lamp.charge > 0) out.unshift({ label: i.lamp.on ? "Turn off" : "Turn on", cmd: `${i.lamp.on ? "douse" : "light"} ${key}` });
    if (i.lamp.charge < 100 && !(i.lamp.flame && i.lamp.on)) out.push({ label: "Refill", cmd: `refill ${key}` });
  }
  if (i.trap || i.template === "snare_kit") out.unshift({ label: "Set trap", cmd: `set ${key}` });
  if (i.template === "apothecary_kit") out.unshift({ label: "Remedy recipes", cmd: "recipes medicine" });
  if (i.template === "camp_still") out.unshift({ label: "Distillation recipes", cmd: "distill recipes" });
  if (i.template === "fermentation_crock") out.unshift(...(i.fermentation
    ? [{ label: "Batch status", cmd: `look ${key}` }, { label: "Collect batch", cmd: `brew collect #${i.id}` }]
    : [{ label: "Brewing recipes", cmd: "brew recipes" }]));
  if (i.medicine && portionCount(i)) out.unshift({ label: "Use", cmd: `use ${key}` });
  out.unshift(...gearActions(i, key));
  const recipe = BREWS.find((r) => r.ingredient === i.template);
  if (recipe && portionCount(i)) out.unshift({ label: "Brew", cmd: `brew ${recipe.id}` });
  if (caps.has("medical")) out.unshift({ label: "Bandage", cmd: `use ${key}` });
  if (caps.has("fishing")) out.unshift({ label: "Fish with this", cmd: `fish with ${key}` });
  if (caps.has("bait")) out.unshift({ label: "Use as bait", cmd: `fish bait ${key}` });
  const care = careKind(i);
  if (care && conditionWord(i) && !/sharp|fresh/.test(conditionWord(i))) out.push(care === "blade" ? { label: "Sharpen", cmd: `sharpen ${key}` } : care === "gun" ? { label: "Clean", cmd: `clean ${key}` } : { label: "Wax", cmd: `wax ${key}` });
  if (reload) out.unshift({ label: "Reload", cmd: `reload ${key}` });
  if (i.weapon) out.push(wielded ? { label: "Put away", cmd: `remove ${key}` } : { label: "Wield", cmd: `wield ${key}` });
  if (i.armor || i.wearable) out.push(worn ? { label: "Take off", cmd: `remove ${key}` } : { label: "Wear", cmd: `wear ${key}` });
  if (changeable(i) && (i.weapon || i.armor || i.wearable)) out.push({ label: "Modify", cmd: `modify ${key}` });
  if (canStow) out.push({ label: "Stow", cmd: `stow ${key}` });
  if (i.attrs?.torch && !i.attrs?.lit) out.push({ label: "Light", cmd: `light ${key}` });
  if (i.template === "note") out.unshift({ label: "Read", cmd: `read ${key}` });
  if (i.container) out.push({ label: "Look inside", cmd: `look in ${key}` });
  if (i.radio) out.unshift({ label: "Select radio", cmd: `radio #${i.id}` });
  out.push({ label: "Drop", cmd: `drop ${key}` }, { label: "Value", cmd: `value ${key}` });
  return out;
}

export function panelView(s: AreaState, me: Entity, now: number, realNow = now): PanelView {
  const roots = s.contents(me.id).filter(e => e.kind === "item");
  const bags = roots.filter(e => e.container);
  const carried = [...roots, ...bags.flatMap(b => s.contents(b.id).filter(e => e.kind === "item"))];
  const bagLabel = (bag: Entity) => {
    const copies = bags.filter(b => b.name === bag.name);
    return rowName(bag) + (copies.length > 1 ? ` (#${copies.indexOf(bag) + 1})` : "");
  };
  const accessible = new Set(s.held(me.id).map(e => e.id));
  const money = Object.values(CURRENCIES)
    .map((c) => ({ id: c.id, amount: s.countOf(me.id, c.template) }))
    .filter((m) => m.amount > 0 || m.id === "usd")
    .map((m) => ({ ...m, text: fmt(m.id, m.amount) }));
  const eq = me.equipment ?? {};
  const canHandleItems = isAlive(me) && isAwake(me, now) && me.conditions?.resting !== "sleep" && !me.conditions?.bound;
  const rows: InvItem[] = [], against = comparer(s, me);
  for (const i of packOrder(carried)) {
    const bag = bags.find(b => b.id === i.loc.in), handling = itemHandling(i);
    if (currencyOfTemplate(i.template) && !bag) continue;
    const wielded = eq.weapon === i.id || eq.offhand === i.id, worn = eq.armor === i.id || isWorn(me, i);
    const slot = eq.weapon === i.id ? "Weapon" : eq.offhand === i.id ? "Offhand" : eq.armor === i.id ? "Armor"
      : Object.entries(eq.gear ?? {}).find(([, id]) => id === i.id)?.[0];
    const key = `#${i.id}`, count = i.item?.qty ?? 1;
    const atHand = accessible.has(i.id);
    const movable = canHandleItems && !worn && !bag?.container!.closed;
    const fits = movable ? bags.filter(b => b.id !== i.id && b.id !== bag?.id && !b.container!.closed
      && !gearRefuses(b, i) && (!b.container!.group || b.container!.group === me.player?.group)).map(b => b.id) : [];
    rows.push({
      id: i.id, name: (i.container ? bagLabel(i) : rowName(i)) + (i.attrs?.lit ? " (burning)" : ""), ...itemTags(i), count, key,
      location: { id: bag?.id ?? me.id, name: bag ? bagLabel(bag) : "Loose items" }, slot,
      storage: i.container ? { used: Math.round(s.carried(i.id) * 10) / 10, capacity: i.container.capacity,
        free: Math.max(0, i.container.capacity - s.carried(i.id)), closed: i.container.closed ? true : undefined, takes: i.wearable?.holds?.length ? i.wearable.holdsLabel ?? i.wearable.holds.join(" or ") : undefined } : undefined,
      fits, movable: movable || undefined, pile: i.item?.qty !== undefined ? i.template : undefined, wielded: wielded || undefined, worn: worn || undefined,
      kind: wareKind(i.template, i), icon: wareIcon(i.template, i), handling, stack: { key: stackKey(i), name: stackName(i), note: copyNote(i) },
      damage: i.weapon ? { dice: weaponDamage(i.weapon), average: averageRoll(weaponDamage(i.weapon)), per: i.weapon.ranged ? "shot" : "hit" } : undefined,
      ammo: i.weapon?.ammo ? TEMPLATES[i.weapon.ammo]?.name ?? "ammunition" : undefined,
      vs: markOf(against(i)),
      weight: (i.item?.weight ?? 0) * count,
      tags: [
        ...(handling ? [handling.label] : []),
        ...(i.lamp ? [`${i.lamp.on ? "on" : "off"}; ${Math.ceil(i.lamp.charge)}% ${i.lamp.flame ? "fuel" : "battery"}`] : []),
        ...(i.attrs?.insulation ? [`insulation ${i.attrs.insulation}`] : []),
        ...(i.portions ? [portionText(i)] : []),
        ...(i.food?.healing ? [`+${i.food.healing} HP`] : []),
        ...(consumableEnergy(i) ? [`+${consumableEnergy(i)} energy`] : []),
        ...(qualityRank(i) ? [QUALITY[i.quality!.tier].label] : []),
        ...(conditionWord(i) ? [conditionWord(i)] : []),
        ...(i.wearable ? [...(i.wearable.carry ? [`+${i.wearable.carry} carry`] : []), ...(i.wearable.quick ? ["quick"] : [])] : []),
        ...[...capsOf(i)].filter((c) => c !== "material" && c !== "currency").map((c) => CAPABILITIES[c].label.replace(/^(a|an|some|something) (to )?/, "")),
      ],
      wear: wearText(i) || undefined,
      actions: !canHandleItems ? [{ label: "Inspect", cmd: `inspect ${key}` }] : [
        ...(atHand ? actionsFor(i, key, wielded, worn, !bag && !worn && !wielded && !!gearFor(s, me, i), canReload(s, me, i)) : []),
        ...(bag ? [{ label: bag.container!.closed ? "Open bag" : "Retrieve", cmd: bag.container!.closed ? `open #${bag.id}` : `get ${key} from #${bag.id}` }] : []),
      ],
    });
  }
  const items = rows.sort((a, b) => Number(!!b.wielded || !!b.worn) - Number(!!a.wielded || !!a.worn)); // the rest is in pack order already
  const w = s.weather, clock = timepieceOf(s, me, now);
  return {
    fight: fightView(s, me, now, realNow),
    weapons: weaponChoices(s, me, now),
    loot: lootView(s, me),
    radio: radioView(s, me, now),
    fishing: fishingView(s, me, now, realNow),
    money,
    weight: Math.round(s.carried(me.id) * 10) / 10,
    capacity: s.capacity(me),
    burden: burdenNote(s, me) || undefined,
    clock: clockText(now),
    weather: s.area.outdoor && w ? `${w.condition} ${Math.round(w.tempC * 1.8 + 32)}°F` : undefined,
    sneaking: concealed(s, me, now) && me.concealment!.mode === "sneaking" ? true : undefined,
    sky: { at: now, scale: s.config.time.scale, moon: Math.round(moonPhase(now) * 1000) / 1000, ...(s.area.outdoor && w ? { kind: w.condition } : {}), ...(clock && !clock.rough ? { by: clock.by } : {}) },
    items,
    kinds: WARE_KINDS.map((k) => ({ id: k.id, icon: k.icon, count: items.filter((i) => i.kind === k.id).length })).filter((k) => k.count),
    shop: s.here().filter(e => e.npc?.role === "trader" && Array.isArray(e.attrs?.sells) && canTrade(s, e, me, now) && canSee(s, me, e, now))
      .sort((a, b) => Number(b.id === me.attrs?.stall) - Number(a.id === me.attrs?.stall)).map(e => ({ name: e.name, cmd: `trade #${e.id}` }))[0],
    statuses: [...statusView(s, me, now), ...(concealed(s, me, now) ? [{ id: "concealment", name: me.concealment!.mode, kind: "status" as const, note: sneaking(me) ? "You move quietly wherever you go, more slowly and with more effort. Each observer may or may not notice. Attacking, rushing, talking or anything else that draws attention ends it." : "Concealment is checked separately by each observer. Noise or ordinary movement reveals you." }] : [])],
    recovering: recovering(s, me, now),
  };
}

function recovering(s: AreaState, me: Entity, now: number): PanelView["recovering"] {
  const out: PanelView["recovering"] = [];
  if (me.conditions?.dead || !me.stats || me.stats.hp <= 0 || !me.player?.online) return out;
  const r = me.conditions?.resting;
  const idle = idleSince(s, me, now) !== undefined;
  const passive = passiveEnergySince(s, me, now) !== undefined;
  let energyRate = passive && !r ? idleEnergyRate(s, me, now) : restRate(s, me, now, restingFireHours(restingFireIntervals(s), now, now + MINUTE) > 0);
  const climate = weatherExposure(s, me, now);
  energyRate -= climate.energyDrain;
  const starving = (me.needs?.hunger ?? 0) >= 100 || (me.needs?.thirst ?? 0) >= 100;
  let hpRate = starving ? -s.config.needs.playerStarveDamagePerHour : healingStopped(me, now) ? 0
    : healRate(s, me, now, idle);
  if (coldInjury(s, me, 0, climate.coldDamage)) hpRate = Math.min(0, hpRate) - climate.coldDamage;
  let hpBuff = false;
  for (const [id, status] of Object.entries(me.statuses ?? {})) {
    if (status.until <= now) continue;
    const rates = STATUSES[id]?.perHour;
    hpRate += ((rates?.hp ?? 0) > 0 && healingStopped(me, now) ? 0 : rates?.hp ?? 0) * status.stacks;
    energyRate += (rates?.energy ?? 0) * status.stacks;
    hpBuff ||= (rates?.hp ?? 0) > 0;
  }
  const bleeding = me.conditions?.bleeding;
  if (bleeding && bleeding.until > now && !bleeding.compression) hpRate -= bleeding.perMinute * 60;
  if ((r || passive) && (me.needs?.energy ?? 100) < 100 && energyRate > 0) out.push("energy");
  if ((r || idle || hpBuff) && me.stats.hp < me.stats.maxHp && hpRate > 0) out.push("hp");
  return out;
}

function healthWord(e: Entity): string {
  const st = e.stats;
  if (!st) return "";
  const f = st.hp / Math.max(1, st.maxHp);
  return f >= 0.95 ? "unhurt" : f >= 0.6 ? "hurt" : f >= 0.3 ? "badly hurt" : "barely standing";
}

/** Only while there's a fight on (or you're sheltering behind something). */
export function fightView(s: AreaState, me: Entity, now: number, realNow = now): FightView | undefined {
  const foes = opponents(s, me, now).filter((f) => canSee(s, me, f, now));
  const mine = coverOf(s, me);
  if (!foes.length && !mine) return undefined;
  const view: FightView = {
    foes: foes.map((f) => {
      const voice = voiceInDark(s, me, f, now);
      return { id: f.id, name: voice ?? shortName(s, me, f, now), range: rangeBetween(s, me, f, now), cover: voice ? undefined : coverOf(s, f)?.name, held: ((by) => by && (by.id === me.id ? "you" : "other"))(holderOf(s, f, now)), health: voice ? "" : healthWord(f), ...targetMark(s, me, f, now), ...(voice || f.kind !== "npc" ? {} : foeSigns(s, me, f, now, realNow)) };
    }),
    tide: tideView(s, me, now),
    allies: foes.length ? alliesOf(s, me, now).filter((a) => !foes.includes(a)).map((a) => ({ id: a.id, name: shortName(s, me, a, now), health: healthWord(a), ...targetMark(s, me, a, now) })) : undefined,
    cover: mine?.name,
  };
  if (!mine) view.coverHere = coverHere(s)?.name;
  const w = s.get(me.equipment?.weapon);
  if (w?.weapon && w.loc.in === me.id) {
    view.weapon = w.name;
    const spec = { ...TEMPLATES[w.template ?? ""]?.weapon, ...w.weapon };
    const tr = weaponTraits(spec, w);
    if (tr.magazine && spec.ammo) {
      const ready = loadedIn(s, me, w, spec);
      view.loaded = `${ready}/${tr.magazine}`;
      view.canReload = ready < tr.magazine && s.countOf(me.id, spec.ammo) > ready;
    }
    view.condition = conditionWord(w) || undefined;
  }
  const off = s.get(me.equipment?.offhand);
  if (off && off.loc.in === me.id && off.id !== w?.id) view.offhand = off.name;
  return view;
}

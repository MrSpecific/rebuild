/**
 * What the web client's panels show: money, carrying, clock and weather for the top bar, and the
 * inventory panel. Pure functions of the area state, so a future SSH front end can reuse them.
 */
import { CAPABILITIES, capsOf } from "./capabilities";
import { HOUR } from "./config";
import { dayCycle } from "./daylight";
import { concealed } from "./stealth";
import { CURRENCIES, currencyOfTemplate, fmt } from "./currencies";
import { wearText } from "./interact";
import { QUALITY, qualityRank } from "./quality";
import { displayItem, portionCount, portionText } from "./portions";
import { BREWS } from "./refreshments";
import { foodEnergy } from "./nutrition";
import { AreaState } from "./state";
import type { Entity } from "./types";
import { gearHolding, isWorn } from "./carry";
import { STATUSES, healingStopped, statusView, type StatusChip } from "./statuses";
import { campfireHere } from "./fire";
import { shelterHere } from "./building";
import { lootView, type LootView } from "./loot";
import { radioView, type RadioView } from "./radio";

export interface InvItem {
  name: string;
  count: number;
  /** A word that finds it, for commands ("drop knife"). */
  key: string;
  wielded?: boolean;
  worn?: boolean;
  weight: number;
  /** What it can be used as ("a blade", "food"). */
  tags: string[];
  /** Uses left, for gear that wears out. */
  wear?: string;
  /** Things you might do with it: label and the command, most likely first. */
  actions: { label: string; cmd: string }[];
}

export interface PanelView {
  radio?: RadioView;
  loot?: LootView;
  money: { id: string; text: string; amount: number }[];
  weight: number;
  capacity: number;
  clock: string;
  weather?: string;
  items: InvItem[];
  /** Buffs, debuffs and conditions, for the status bar. */
  statuses: StatusChip[];
  /** Vitals coming back right now (resting, sleeping, well fed), for the progress rings. */
  recovering: ("hp" | "energy" | "food" | "water")[];
}

export function clockText(now: number): string {
  const { part } = dayCycle(now);
  return `Day ${Math.floor(now / (24 * HOUR)) % 1000}, ${part}`;
}

function actionsFor(i: Entity, key: string, wielded: boolean, worn: boolean, canStow = false): { label: string; cmd: string }[] {
  const caps = capsOf(i);
  const out: { label: string; cmd: string }[] = [{ label: "Look", cmd: `look ${key}` }];
  if (caps.has("food") && portionCount(i)) out.unshift({ label: "Eat", cmd: `eat ${key}` });
  if (caps.has("drink") && portionCount(i)) out.unshift({ label: "Drink", cmd: `drink ${key}` });
  if (i.medicine && portionCount(i)) out.unshift({ label: "Use", cmd: `use ${key}` });
  const recipe = BREWS.find((r) => r.ingredient === i.template);
  if (recipe && portionCount(i)) out.unshift({ label: "Brew", cmd: `brew ${recipe.id}` });
  if (caps.has("medical")) out.unshift({ label: "Bandage", cmd: i.template === "bandage" ? `use ${key}` : "bandage" });
  if (i.weapon) out.push(wielded ? { label: "Put away", cmd: `remove ${key}` } : { label: "Wield", cmd: `wield ${key}` });
  if (i.armor || i.wearable) out.push(worn ? { label: "Take off", cmd: `remove ${key}` } : { label: "Wear", cmd: `wear ${key}` });
  if (canStow) out.push({ label: "Stow", cmd: `stow ${key}` });
  if (i.attrs?.torch && !i.attrs?.lit) out.push({ label: "Light", cmd: `light ${key}` });
  if (i.template === "note") out.unshift({ label: "Read", cmd: `read ${key}` });
  if (i.container) out.push({ label: "Look inside", cmd: `look in ${key}` });
  if (i.radio) out.unshift({ label: "Select radio", cmd: `radio #${i.id}` });
  out.push({ label: "Drop", cmd: `drop ${key}` }, { label: "Value", cmd: `value ${key}` });
  return out;
}

export function panelView(s: AreaState, me: Entity, now: number): PanelView {
  const carried = s.held(me.id).filter((e) => e.kind === "item");
  const wearing = Object.keys(me.equipment?.gear ?? {}).length > 0;
  const money = Object.values(CURRENCIES)
    .map((c) => ({ id: c.id, amount: s.countOf(me.id, c.template) }))
    .filter((m) => m.amount > 0 || m.id === "usd")
    .map((m) => ({ ...m, text: fmt(m.id, m.amount) }));
  const eq = me.equipment ?? {};
  const groups = new Map<string, InvItem>();
  for (const i of carried) {
    if (currencyOfTemplate(i.template)) continue;
    const wielded = eq.weapon === i.id, worn = eq.armor === i.id || isWorn(me, i);
    const bag = gearHolding(s, me, i);
    const label = displayItem(i) + (i.attrs?.lit ? " (burning)" : "") + (bag ? ` (in ${bag.name.replace(/^(a|an|the) /, "")})` : "");
    const k = `${label}|${wielded}|${worn}`;
    const count = i.item?.qty ?? 1;
    const g = groups.get(k);
    if (g) { g.count += count; g.weight += (i.item?.weight ?? 0) * count; continue; }
    const variants = carried.some((other) => other.template === i.template && qualityRank(other) !== qualityRank(i));
    const copies = carried.filter((x) => x.name === i.name);
    const key = i.portions ? `${copies.indexOf(i) + 1}.${i.name}` : qualityRank(i) || variants ? i.name : i.keywords[0] ?? i.name;
    groups.set(k, {
      name: label, count, key, wielded: wielded || undefined, worn: worn || undefined,
      weight: (i.item?.weight ?? 0) * count,
      tags: [
        ...(i.portions ? [portionText(i)] : []),
        ...(foodEnergy(i) ? [`+${foodEnergy(i)} energy`] : []),
        ...(qualityRank(i) ? [QUALITY[i.quality!.tier].label] : []),
        ...(i.wearable ? [`+${i.wearable.carry} carry`, ...(i.wearable.quick ? ["quick"] : [])] : []),
        ...[...capsOf(i)].filter((c) => c !== "material" && c !== "currency").map((c) => CAPABILITIES[c].label.replace(/^(a|an|some|something) (to )?/, "")),
      ],
      wear: wearText(i) || undefined,
      actions: actionsFor(i, key, wielded, worn, wearing && !bag && !worn && !wielded && !currencyOfTemplate(i.template)),
    });
  }
  const items = [...groups.values()].sort((a, b) => Number(!!b.wielded || !!b.worn) - Number(!!a.wielded || !!a.worn) || a.name.localeCompare(b.name));
  const w = s.weather;
  return {
    loot: lootView(s, me),
    radio: radioView(s, me, now),
    money,
    weight: Math.round(s.carried(me.id) * 10) / 10,
    capacity: s.capacity(me),
    clock: clockText(now),
    weather: s.area.outdoor && w ? `${w.condition} ${Math.round(w.tempC)}°C` : undefined,
    items,
    statuses: [...statusView(s, me, now), ...(concealed(s, me, now) ? [{ id: "concealment", name: me.concealment!.mode, kind: "status" as const, note: "Concealment is checked separately by each observer. Noise or ordinary movement reveals you." }] : [])],
    recovering: recovering(s, me, now),
  };
}

function recovering(s: AreaState, me: Entity, now: number): PanelView["recovering"] {
  const out: PanelView["recovering"] = [];
  if (me.conditions?.dead || !me.stats || me.stats.hp <= 0 || !me.player?.online) return out;
  const r = me.conditions?.resting;
  const sheltered = !s.area.outdoor || !!s.area.safe || !!campfireHere(s) || shelterHere(s);
  const ec = s.config.energy;
  let energyRate = r ? (r === "sleep" ? ec.sleepPerHour : ec.restPerHour) * (sheltered ? ec.shelterMult : 1) : -ec.drainPerHour;
  const starving = (me.needs?.hunger ?? 0) >= 100 || (me.needs?.thirst ?? 0) >= 100;
  let hpRate = starving ? -s.config.needs.playerStarveDamagePerHour : healingStopped(me, now) ? 0
    : s.config.health.regenPerHour + (r === "sleep" ? ec.sleepHealPerHour : 0);
  let hpBuff = false;
  for (const [id, status] of Object.entries(me.statuses ?? {})) {
    if (status.until <= now) continue;
    const rates = STATUSES[id]?.perHour;
    hpRate += (rates?.hp ?? 0) * status.stacks;
    energyRate += (rates?.energy ?? 0) * status.stacks;
    hpBuff ||= (rates?.hp ?? 0) > 0;
  }
  const bleeding = me.conditions?.bleeding;
  if (bleeding && bleeding.until > now) hpRate -= bleeding.perMinute * 60;
  if (r && (me.needs?.energy ?? 100) < 100 && energyRate > 0) out.push("energy");
  if ((r || hpBuff) && me.stats.hp < me.stats.maxHp && hpRate > 0) out.push("hp");
  return out;
}

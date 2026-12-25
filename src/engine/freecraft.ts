/**
 * Freeform crafting: "craft animal hide blanket", "make a studded club",
 * "craft bone charm called Lucky". When no recipe matches, the engine finds the
 * kind of thing (an archetype: blanket, cloak, vest, club, spear, shiv, pouch,
 * trinket), picks materials you carry (preferring the ones you named), checks
 * the tools, uses them up and makes the base item with honest stats.
 *
 * Then, if no name was given and the game master is on, it gets one quiet call
 * to name and describe the thing and nudge its stats a step or two within the
 * archetype's ranges ("tune_item"). Better in one way usually costs another:
 * the engine allows one free step up (two with real crafting skill) and clamps
 * everything else.
 */
import { atHand } from "./carry";
import { findWith, type Capability } from "./capabilities";
import { TEMPLATES } from "./content";
import { t as mk } from "./markup";
import { skillBonus } from "./progression";
import { AreaState, Out, capitalize } from "./state";
import type { Entity, HostRequest } from "./types";

type Group = "soft" | "hide" | "wood" | "point" | "metal" | "cord" | "stave" | "any";
const GROUPS: Record<Group, string[]> = {
  soft: ["hide", "rag", "tarp", "fabric_patch"],
  hide: ["hide", "leather_strip"],
  wood: ["plank", "firewood", "pipe"],
  point: ["bone", "glass_shard", "scrap", "nails"],
  metal: ["scrap", "pipe", "wire", "nails", "metal_plate", "fasteners", "copper_coil"],
  cord: ["leather_strip", "sewing_thread", "paracord", "rope", "fishing_line", "pdx_bike_tube"],
  stave: ["plank", "firewood"],
  any: ["fabric_patch", "leather_strip", "metal_plate", "fasteners", "rubber_sheet", "copper_coil", "feather", "bone", "glass_shard", "wire", "rag", "hide", "plank", "firewood", "scrap", "paper", "nails", "tarp"],
};
/** Bits that make a club or spear nastier. */
const STUDS = ["nails", "glass_shard", "scrap", "wire"];

export type StatKey = "damage" | "accuracy" | "soak" | "warmth" | "capacity" | "weight";
export interface Archetype {
  id: string;
  /** Nouns a player might use. The one they typed becomes the item's noun. */
  words: string[];
  needs: { group: Group; n: number }[];
  tools?: Capability[];
  /** Default stats and the ranges the game master can tune within. */
  stats: Partial<Record<StatKey, { base: number; min: number; max: number }>>;
  styles?: ("stab" | "slash" | "bash" | "shoot")[];
  /** A ranged weapon: what it shoots. */
  ammo?: string;
  /** Makes a stack of this template instead of one handmade thing (arrows). */
  stack?: { template: string; qty: number };
  blade?: boolean;
  desc: string;
}

/** Damage steps: index into this list. */
export const DAMAGE_DICE = ["1d3", "1d4", "1d6", "1d8", "1d10"];

export const ARCHETYPES: Archetype[] = [
  { id: "blanket", words: ["blanket", "quilt", "throw", "bedroll", "bedding", "rug", "comforter"], needs: [{ group: "soft", n: 2 }],
    stats: { warmth: { base: 2, min: 1, max: 3 }, weight: { base: 2, min: 1, max: 3 } }, desc: "Pieced together and stitched with care. Sleeping rough is warmer with it." },
  { id: "cloak", words: ["cloak", "poncho", "cape", "shawl", "mantle", "coat", "wrap", "scarf", "hood"], needs: [{ group: "soft", n: 2 }], tools: ["binding"],
    stats: { warmth: { base: 1, min: 0, max: 2 }, soak: { base: 0, min: 0, max: 1 }, weight: { base: 1.5, min: 1, max: 2.5 } }, desc: "Something to wear against wind and rain." },
  { id: "vest", words: ["vest", "jerkin", "armor", "armour", "bracers", "gauntlets", "breastplate", "chestplate", "helmet", "helm", "greaves", "pauldrons"], needs: [{ group: "hide", n: 2 }], tools: ["binding"],
    stats: { soak: { base: 1, min: 0, max: 2 }, weight: { base: 3, min: 2, max: 5 } }, desc: "Layered and laced tight. It will turn a glancing blow." },
  { id: "club", words: ["club", "cudgel", "bat", "mace", "cosh", "bludgeon", "maul", "baton", "truncheon", "flail"], needs: [{ group: "wood", n: 1 }],
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 2, min: 1, max: 4 } }, styles: ["bash"], desc: "Heavy at one end, with a grip worn into the other." },
  { id: "spear", words: ["spear", "pike", "javelin", "lance", "harpoon", "trident", "glaive"], needs: [{ group: "wood", n: 1 }, { group: "point", n: 1 }], tools: ["binding"],
    stats: { damage: { base: 3, min: 2, max: 4 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 3, min: 2, max: 4 } }, styles: ["stab", "bash"], blade: true, desc: "A point lashed to a long haft." },
  { id: "shiv", words: ["shiv", "dagger", "knife", "blade", "stiletto", "shank", "dirk"], needs: [{ group: "point", n: 1 }, { group: "soft", n: 1 }],
    stats: { damage: { base: 1, min: 0, max: 2 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 0.4, min: 0.2, max: 1 } }, styles: ["stab", "slash"], blade: true, desc: "A sharp edge with a wrapped grip." },
  { id: "pouch", words: ["pouch", "bag", "sack", "satchel", "purse", "quiver", "bandolier", "holster", "pack"], needs: [{ group: "soft", n: 1 }], tools: ["blade"],
    stats: { capacity: { base: 2, min: 1, max: 4 }, weight: { base: 0.4, min: 0.2, max: 1 } }, desc: "Cut, folded and laced to hold small things." },
  { id: "bow", words: ["bow", "longbow", "shortbow", "recurve", "flatbow"], needs: [{ group: "stave", n: 1 }, { group: "cord", n: 1 }], tools: ["blade"],
    stats: { damage: { base: 2, min: 1, max: 3 }, accuracy: { base: 0, min: -1, max: 1 }, weight: { base: 1.2, min: 0.8, max: 2 } }, styles: ["shoot", "bash"], ammo: "pdx_arrow",
    desc: "A stave shaved down and strung tight. It takes some strength to draw." },
  { id: "arrows", words: ["arrows", "arrow", "bolts"], needs: [{ group: "stave", n: 1 }, { group: "point", n: 1 }], tools: ["blade"],
    stats: {}, stack: { template: "pdx_arrow", qty: 4 }, desc: "Straight shafts with points bound on." },
  { id: "trinket", words: ["charm", "necklace", "totem", "amulet", "talisman", "figurine", "carving", "doll", "toy", "bracelet", "ring", "mask", "ornament", "chime", "crown", "flute", "whistle", "token", "pendant", "earring", "keepsake", "statue", "dreamcatcher"],
    needs: [{ group: "any", n: 1 }], stats: { weight: { base: 0.2, min: 0.1, max: 0.5 } }, desc: "Made by hand, for no reason but to have it." },
];

const tplName = (t: string) => (TEMPLATES[t]?.name ?? t).replace(/^(a|an|some|the)\s+/i, "");
const ADJ: Record<string, string> = { hide: "hide", rag: "rag", tarp: "tarp", plank: "plank", firewood: "wooden", pipe: "pipe", bone: "bone", glass_shard: "glass", scrap: "scrap", nails: "nail", wire: "wire", feather: "feather", paper: "paper" };

export function findArchetype(words: string[]): { arch: Archetype; noun: string } | undefined {
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i]!.replace(/s$/, "");
    const arch = ARCHETYPES.find((a) => a.words.includes(words[i]!) || a.words.includes(w));
    if (arch) return { arch, noun: arch.words.includes(words[i]!) ? words[i]! : w };
  }
  return undefined;
}

/** Split "animal hide blanket called Grandma's Quilt" into the description and a name. */
export function parseFreeCraft(raw: string): { desc: string; name?: string } {
  const m = /^(.*?)\s+(?:called|named|titled)\s+["']?(.+?)["']?$/i.exec(raw.trim());
  if (m) return { desc: m[1]!.trim(), name: m[2]!.trim().slice(0, 40) };
  return { desc: raw.trim() };
}

function cleanName(name: string): string {
  return name.replace(/[^\p{L}\p{N}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
}

export interface FreeCraftResult { out: Out; made?: Entity }

/**
 * Try to make something no recipe covers. Returns undefined when the words don't
 * name anything we know how to make (the caller shows the recipe list).
 */
export function freeCraft(s: AreaState, me: Entity, raw: string, now: number, gmOn = s.config.gm.enabled): FreeCraftResult | undefined {
  const { desc, name } = parseFreeCraft(raw);
  const words = desc.toLowerCase().replace(/[^a-z0-9\s']/g, " ").split(/\s+/).filter((w) => w && !["a", "an", "the", "some", "of", "from", "with", "out", "made", "and"].includes(w));
  const found = findArchetype(words);
  if (!found) return undefined;
  const { arch, noun } = found;
  const out = new Out();
  const have = (t: string) => s.countOf(me.id, t);
  const named = (t: string) => words.some((w) => TEMPLATES[t]?.keywords.includes(w) || TEMPLATES[t]?.keywords.includes(w.replace(/s$/, "")) || TEMPLATES[t]?.keywords.includes(`${w}s`) || ADJ[t] === w);

  // Pick materials, preferring the ones the player named, then the cheapest.
  const take = new Map<string, number>();
  const missing: string[] = [];
  for (const need of arch.needs) {
    const options = GROUPS[need.group].filter((t) => TEMPLATES[t]).sort((a, b) => Number(named(b)) - Number(named(a)) || (TEMPLATES[a]!.item?.value ?? 0) - (TEMPLATES[b]!.item?.value ?? 0));
    let left = need.n;
    // Use one kind where possible ("2 hides", not a hide and a rag), unless the player named a mix.
    const single = options.find((t) => have(t) - (take.get(t) ?? 0) >= left);
    for (const t of single ? [single] : options) {
      const n = Math.min(left, have(t) - (take.get(t) ?? 0));
      if (n > 0) { take.set(t, (take.get(t) ?? 0) + n); left -= n; }
      if (!left) break;
    }
    if (left > 0) missing.push(`${need.n > 1 ? `${need.n} of ` : ""}${GROUPS[need.group].filter((t) => TEMPLATES[t]).map(tplName).join(", ")}`);
  }
  for (const tool of arch.tools ?? []) {
    if (!findWith(atHand(s, me), tool)) missing.push(tool === "binding" ? "something to tie or stitch with (kept)" : `${tool === "blade" ? "a blade" : tool} (kept)`);
  }
  if (missing.length) {
    out.to(me.id, `To make ${/s$/.test(noun) ? "" : /^[aeiou]/.test(noun) ? "an " : "a "}${noun} you need: ${missing.join("; ")}. ${mk("sys", "(Materials must be in your pack.)")}`);
    return { out };
  }
  // Extras the player named make a club or spear nastier ("nail-studded club").
  let studs = 0;
  if (arch.id === "club" || arch.id === "spear") {
    for (const t of STUDS) if (named(t) && have(t) - (take.get(t) ?? 0) > 0 && studs < 1) { take.set(t, (take.get(t) ?? 0) + 1); studs++; }
  }

  let value = 0;
  let weight = 0;
  for (const [t, n] of take) {
    value += (TEMPLATES[t]?.item?.value ?? 1) * n;
    weight += (TEMPLATES[t]?.item?.weight ?? 0.5) * n;
    s.consume(me.id, t, n);
  }
  if (arch.stack && TEMPLATES[arch.stack.template]) {
    const pile = s.give(me, arch.stack.template, now, arch.stack.qty);
    out.to(me.id, `You make ${arch.stack.qty} ${tplName(arch.stack.template)} from ${[...take].map(([t, n]) => n > 1 ? `${n} ${tplName(t)}` : tplName(t)).join(" and ")}.`).room(`${me.name} makes some ${tplName(arch.stack.template)}.`, me.id);
    out.event({ type: "craft", at: now, actor: me.id, target: pile.id, text: `${me.name} crafted ${arch.stack.qty} ${tplName(arch.stack.template)}` });
    return { out };
  }
  const main = [...take.keys()][0]!;
  const autoName = `${ADJ[main] ?? tplName(main)} ${noun}`;
  const display = name ? cleanName(name) : autoName;
  const article = name ? "" : /^[aeiou]/i.test(display) ? "an " : "a ";
  const made = s.spawn("crafted_thing", { in: me.id }, now, {
    name: `${article}${display}`,
    keywords: [...new Set([noun, arch.id, ...display.toLowerCase().split(/\s+/).filter((w) => w.length > 2)])],
    desc: arch.desc,
  });
  const stats = arch.stats;
  const tune: Record<string, number> = {};
  for (const [k, r] of Object.entries(stats)) tune[k] = r!.base;
  if (studs) tune.damage = Math.min((stats.damage?.max ?? 0) + 1, (tune.damage ?? 0) + 1);
  applyStats(made, arch, tune, Math.max(weight * 0.9, stats.weight?.min ?? 0.1), Math.max(2, Math.round(value * 1.3)));
  made.attrs = { ...(made.attrs ?? {}), crafted: { archetype: arch.id, by: me.name, steps: tune, from: [...take.keys()] } };
  s.touch(made);
  for (const line of statLine(made)) out.to(me.id, line);
  out.to(me.id, `You make ${made.name} from ${[...take].map(([t, n]) => n > 1 ? `${n} ${tplName(t)}` : tplName(t)).join(" and ")}.`).room(`${me.name} makes ${made.name}.`, me.id);
  out.event({ type: "craft", at: now, actor: me.id, target: made.id, text: `${me.name} crafted ${made.name} (${arch.id})` });
  if (!name && gmOn) {
    made.attrs.gm_tunable = me.id;
    const ranges = Object.entries(stats).map(([k, r]) => `${k} ${r!.min}..${r!.max} (now ${tune[k]})`).join(", ");
    const req: HostRequest = {
      type: "gm", player: me.name, beat: true,
      text: `(crafting) ${me.name} just made ${made.id} "${made.name}" (a ${arch.id}) from ${[...take.keys()].map(tplName).join(", ")}, described as: "${desc.slice(0, 80)}". Give it a name and a one or two sentence description true to that, with tune_item. Stat steps you may set, each -1, 0 or 1 from now: ${ranges}.`,
    };
    out.host.push(req);
  } else if (!name) {
    out.to(me.id, mk("sys", `(Name it yourself: 'craft ${desc} called <name>'.)`));
  }
  return { out, made };
}

/** Put archetype stats onto the item. `steps` are absolute values per stat, already clamped. */
function applyStats(e: Entity, arch: Archetype, v: Record<string, number>, weight: number, value: number): void {
  e.item = { weight: Math.round((v.weight ?? weight) * 10) / 10, value, weightVersion: e.item?.weightVersion };
  delete e.weapon; delete e.armor; delete e.container;
  if (v.damage !== undefined) {
    e.weapon = { damage: DAMAGE_DICE[Math.max(0, Math.min(DAMAGE_DICE.length - 1, v.damage))]!, accuracy: v.accuracy ?? 0, styles: arch.styles };
    if (arch.ammo) Object.assign(e.weapon, { ranged: true, ammo: arch.ammo, draw: true, twoHanded: true });
  }
  if (v.soak !== undefined) e.armor = { soak: v.soak, kind: "soft" };
  if (v.capacity !== undefined) e.container = { capacity: v.capacity };
  e.attrs = { ...(e.attrs ?? {}) };
  if (v.warmth !== undefined) e.attrs.warmth = v.warmth; else delete e.attrs.warmth;
  if (arch.blade) e.attrs.blade = true;
}

/** "(1d6 bash, +1 to hit)", "(warmth 2)": what the thing does, in brief. */
export function statLine(e: Entity): string[] {
  const bits: string[] = [];
  if (e.weapon) bits.push(`${e.weapon.damage} ${(e.weapon.styles ?? ["bash"]).join("/")}${e.weapon.accuracy ? `, ${e.weapon.accuracy > 0 ? "+" : ""}${e.weapon.accuracy} to hit` : ""}`);
  if (e.armor) bits.push(`soaks ${e.armor.soak}`);
  if (e.container) bits.push(`holds ${e.container.capacity}`);
  if (typeof e.attrs?.warmth === "number") bits.push(`warmth ${e.attrs.warmth}`);
  return bits.length ? [mk("sys", `(${bits.join(", ")}; weight ${e.item?.weight ?? 0})`)] : [];
}

/**
 * The game master's tune_item: rename, describe and nudge stats. Only on an item the actor
 * just made, once, within the archetype's ranges, and with at most one free step up
 * (two with crafting skill): anything better must be paid for by a step down.
 */
export function tuneItem(s: AreaState, actor: Entity, fx: { item: string; name?: string; desc?: string; steps?: Partial<Record<StatKey, number>> }): string | undefined {
  const e = s.get(fx.item);
  if (!e || e.attrs?.gm_tunable !== actor.id) return "not something the actor just made";
  const info = e.attrs.crafted as { archetype: string; steps: Record<string, number> } | undefined;
  const arch = ARCHETYPES.find((a) => a.id === info?.archetype);
  if (!arch || !info) return "not a crafted thing";
  delete e.attrs.gm_tunable;
  const name = cleanName(fx.name ?? "");
  if (name) {
    e.name = /^(a|an|the)\s/i.test(name) || /^[A-Z]/.test(name) ? name : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
    e.keywords = [...new Set([...e.keywords, ...name.toLowerCase().replace(/^(a|an|the)\s+/, "").split(/\s+/).filter((w) => w.length > 2)])].slice(0, 10);
  }
  if (fx.desc) e.desc = fx.desc.replace(/[<>⟦⟧]/g, "").replace(/\s+/g, " ").trim().slice(0, 240) || e.desc;
  const allowance = 1 + (skillBonus(s, actor, "crafting") >= 2 ? 1 : 0);
  const next = { ...info.steps };
  let up = 0;
  let down = 0;
  const order = Object.entries(fx.steps ?? {}).sort(([, a], [, b]) => (a ?? 0) - (b ?? 0)); // downs first
  for (const [k, raw] of order) {
    const r = arch.stats[k as StatKey];
    const step = Math.max(-1, Math.min(1, Math.round(Number(raw) || 0)));
    if (!r || !step) continue;
    // Weight going up is a cost, going down is a gain.
    const good = k === "weight" ? -step : step;
    if (good > 0 && up + 1 > down + allowance) continue;
    const before = next[k]!;
    const after = Math.max(r.min, Math.min(r.max, before + (k === "weight" ? step * Math.max(0.2, (r.max - r.min) / 4) : step)));
    if (after === before) continue;
    next[k] = Math.round(after * 10) / 10;
    if (good > 0) up++; else down++;
  }
  applyStats(e, arch, next, e.item?.weight ?? 1, e.item?.value ?? 2);
  info.steps = next;
  s.touch(e);
  return undefined;
}

/** What a thing the game master invents may be good for. The parts have to support it. */
export const INVENT_TAGS = ["blade", "pry", "hammer", "dig", "climb", "binding", "light", "ignite", "container", "fishing", "bedding", "cookware", "lure", "signal", "deterrent", "music", "flammable", "scope"] as const satisfies readonly Capability[];

/**
 * The game master's way in, for a new thing made from what the player carries that no recipe or
 * archetype covers. What's in `uses` is spent. Returns why not, or undefined when done.
 */
export function inventItem(_s: AreaState, _me: Entity, _fx: { name: string; desc?: string; uses: string[]; tags?: string[]; steps?: Partial<Record<StatKey, number>> }, _now: number, _out: Out): string | undefined {
  return "that can't be done yet";
}

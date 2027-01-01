/**
 * What somebody fishes with. The gear and the bait they chose are remembered by name as well as by
 * the thing itself, so the choice outlasts a trip, a logout, or running out and buying more.
 */
import { can, qualityOf } from "./capabilities";
import { atHand } from "./carry";
import { conditions } from "./conditions";
import { TEMPLATES } from "./content";
import { fishingHabitat, type FishingHabitat } from "./fishing-habitat";
import { wareIcon } from "./listing";
import type { AreaState } from "./state";
import type { Bait, TackleKind } from "./tackle-catalog";
import type { Entity } from "./types";
export type { TackleKind } from "./tackle-catalog";

/** How each way of fishing suits the water, added to the roll for a bite. */
const SUITS: Record<TackleKind, Partial<Record<FishingHabitat, number>>> = {
  line: {},
  pole: { pond: 2, stream: 1, surf: -3, rocky: -2 },
  rod: {},
  fly: { stream: 2, lake: -1, estuary: -3, surf: -5, rocky: -5 },
  spear: { stream: 1, pond: 1, estuary: 1, rocky: 1, lake: -2, surf: -3 },
};
/** A far cast, for tackle that can make one. */
const FAR: Record<TackleKind, number> = { line: -3, pole: -3, rod: -1, fly: -2, spear: -3 };
const BAIT_BONUS = { best: 4, other: 2 };

interface Choice { gear?: string; template?: string; name?: string; /** Bait by template id: flies apart from the rest, so neither choice loses the other. */ bait?: { fly?: string; hook?: string } }
const choiceOf = (p: Entity) => p.attrs?.tackle as Choice | undefined;

/** How a thing is fished with, if it can be. Any spear will do at a pinch. */
export function tackleKind(e: Entity): TackleKind | undefined {
  const said = (e.attrs?.tackle ?? TEMPLATES[e.template ?? ""]?.attrs?.tackle) as TackleKind | undefined;
  if (said) return said;
  const name = `${e.template?.replaceAll("_", " ") ?? ""} ${e.name}`.toLowerCase();
  if (/\b(?:spear|harpoon|trident|gig)\b/.test(name) && (e.weapon || can(e, "fishing"))) return "spear";
  if (!can(e, "fishing")) return;
  return /\bfly\b/.test(name) ? "fly" : /\brod\b/.test(name) ? "rod" : /\bpole\b/.test(name) ? "pole" : "line";
}

const habitatOf = (s: AreaState): FishingHabitat | undefined => fishingHabitat(s.area);
const suits = (s: AreaState, kind: TackleKind): number => SUITS[kind][habitatOf(s)!] ?? 0;
function gearBonus(s: AreaState, e: Entity): number {
  const q = qualityOf(e, "fishing");
  return (q >= 3 ? 8 : q ? 5 : 3) + suits(s, tackleKind(e)!);
}

/** Everything at hand to fish with: proper tackle first, the best for this water leading. */
export function tackleAtHand(s: AreaState, p: Entity): Entity[] {
  return atHand(s, p).filter((e) => tackleKind(e))
    .sort((a, b) => Number(can(b, "fishing")) - Number(can(a, "fishing")) || gearBonus(s, b) - gearBonus(s, a));
}

/** What they fish with: the one they chose, another like it, or the best they have. */
export function tackleOf(s: AreaState, p: Entity): Entity | undefined {
  const all = tackleAtHand(s, p), c = choiceOf(p);
  if (!c?.gear) return all[0];
  return all.find((e) => e.id === c.gear) ?? all.find((e) => e.template === c.template && e.name === c.name) ?? all.find((e) => e.template === c.template) ?? all[0];
}

export const baitInfo = (e: Entity): Bait | undefined => (e.attrs?.bait ?? TEMPLATES[e.template ?? ""]?.attrs?.bait) as Bait | undefined;
const baitSlot = (kind: TackleKind) => (kind === "fly" ? "fly" : "hook") as "fly" | "hook";
export const baitsAtHand = (s: AreaState, p: Entity): Entity[] => atHand(s, p).filter((e) => baitInfo(e));

/** The bait they chose, if it goes with this tackle and there's some left. Nobody's bait is used without asking. */
export function baitOf(s: AreaState, p: Entity, kind: TackleKind | undefined): Entity | undefined {
  const id = kind && choiceOf(p)?.bait?.[baitSlot(kind)];
  return id ? baitsAtHand(s, p).find((e) => e.template === id && baitInfo(e)!.for.includes(kind)) : undefined;
}
const baitBonus = (s: AreaState, e: Entity | undefined): number =>
  !e ? 0 : baitInfo(e)!.best.includes(habitatOf(s)!) ? BAIT_BONUS.best : BAIT_BONUS.other;

/** What tackle and bait add to the roll for a bite. */
export function tackleBonus(s: AreaState, gear: Entity | undefined, bait: Entity | undefined, depth: "near" | "deep", now: number): number {
  const kind = gear && tackleKind(gear);
  if (!kind) return depth === "deep" ? -3 : 0;
  return gearBonus(s, gear) + baitBonus(s, bait) + (depth === "deep" ? FAR[kind] : 0) + (kind === "spear" ? Math.min(0, conditions(s, now).sight) : 0);
}

export function chooseGear(s: AreaState, p: Entity, e: Entity): void {
  const was = choiceOf(p);
  (p.attrs ??= {}).tackle = { ...was, gear: e.id, template: e.template, name: e.name } satisfies Choice;
  s.touch(p);
}
/** Set bait for tackle of this kind, or go without. */
export function chooseBait(s: AreaState, p: Entity, kind: TackleKind, e: Entity | undefined): void {
  const was = choiceOf(p), bait = { ...was?.bait };
  if (e) bait[baitSlot(kind)] = e.template; else delete bait[baitSlot(kind)];
  (p.attrs ??= {}).tackle = { ...was, bait } satisfies Choice;
  s.touch(p);
}

export interface TackleView {
  gear: { id: string; name: string; icon: string; suits: number; on?: true }[];
  /** Only what goes with the gear in hand. */
  bait: { id: string; name: string; icon: string; qty: number; suits: number; on?: true }[];
}
const plain = (name: string) => name.replace(/^(?:a|an|some|the) /, "");

/** What there is to choose from, one row for things that are the same. */
export function tackleView(s: AreaState, p: Entity): TackleView {
  const gear = tackleOf(s, p), kind = gear && tackleKind(gear), chosen = baitOf(s, p, kind);
  const all = tackleAtHand(s, p), same = (a: Entity, b: Entity) => a.template === b.template && a.name === b.name;
  const baits = new Map<string, TackleView["bait"][number]>();
  for (const e of baitsAtHand(s, p)) {
    if (!kind || !baitInfo(e)!.for.includes(kind)) continue;
    const row = baits.get(e.template!);
    if (row) { row.qty += e.item?.qty ?? 1; continue; }
    baits.set(e.template!, { id: e.template!, name: plain(TEMPLATES[e.template!]?.name ?? e.name), icon: wareIcon(e.template, e), qty: e.item?.qty ?? 1, suits: Number(baitInfo(e)!.best.includes(habitatOf(s)!)), ...(chosen?.template === e.template ? { on: true as const } : {}) });
  }
  return {
    gear: all.filter((e, i) => e === gear || !same(e, gear!) && all.findIndex((x) => same(x, e)) === i)
      .map((e) => ({ id: e.id, name: plain(e.name), icon: wareIcon(e.template, e), suits: Math.sign(suits(s, tackleKind(e)!)), ...(e === gear ? { on: true as const } : {}) })),
    bait: [...baits.values()],
  };
}

/** "bait the hook with worms", "bait worms". Baiting anything else is for somebody cleverer to work out. */
export function asBaiting(s: AreaState, p: Entity, input: string): string | undefined {
  const m = /^bait(?:\s+(?:my\s+|the\s+|a\s+)?(?:hook|line|rod|pole))?(?:\s+with)?(?:\s+(.+?))?[.!]*$/i.exec(input);
  if (!m) return;
  if (!m[1]) return "fish bait";
  return s.find(m[1], baitsAtHand(s, p)) ? `fish bait ${m[1]}` : undefined;
}

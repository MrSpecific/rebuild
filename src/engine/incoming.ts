/**
 * Being shot at, as whoever's on the other end of it lives through it. What they're told depends on
 * what they know: nothing yet (a windowpane breaks above your head), that somebody's shooting but not
 * who or from where, or exactly who it is. What gets hit is whatever is about.
 */
import { MINUTE } from "./config";
import { varyLine } from "./narration";
import { rangedKind } from "./tactics";
import { capitalize, isAwake, type AreaState } from "./state";
import { canSee } from "./stealth";
import type { Entity, Weapon } from "./types";

/** Game minutes after a shot during which the next is no surprise. */
const UNDER_FIRE = 10;
export type Knows = "nothing" | "shots" | "who";

export function knowsOfShot(s: AreaState, target: Entity, shooter: Entity, now: number): Knows {
  if (canSee(s, target, shooter, now)) return "who";
  const last = target.attrs?.shotAt as number | undefined;
  return last !== undefined && now >= last && now - last < UNDER_FIRE * MINUTE ? "shots" : "nothing";
}

/** Players here, awake, who can't see whoever's shooting. */
export function unaware(s: AreaState, shooter: Entity, now: number): Entity[] {
  return s.onlinePlayers().filter((p) => p.id !== shooter.id && p.loc.area === s.area.id && isAwake(p, now) && !canSee(s, p, shooter, now));
}

/** What it is that arrives: an arrow is there to be seen, a bullet is only what it does. */
function missile(w: Weapon, item?: Entity): "arrow" | "bolt" | "stone" | undefined {
  const kind = rangedKind(w, item);
  return kind === "sling" ? "stone" : kind !== "bow" ? undefined : /bolt/.test(w.ammo ?? "") ? "bolt" : "arrow";
}

/** Things about the place, by what a shot does to them. {x} is the thing's own name, {a} the arrow, bolt or stone. */
const HITS: { is: RegExp; stuck: string[]; struck: string[] }[] = [
  { is: /\b(windows?|glass|skylights?|storefronts?|showcases?)$/,
    stuck: ["{A} goes through a windowpane above your head, and glass comes down around you."],
    struck: ["A windowpane breaks above your head.", "Glass bursts behind you and rains down."] },
  { is: /\b(trees?|maples?|elms?|oaks?|firs?|cedars?|pines?|willows?|alders?|birch(?:es)?|redwoods?|poplars?|cottonwoods?|logs?|stumps?)$/,
    stuck: ["{A} thuds into {x}, a hand's width from your head, and stays there humming."],
    struck: ["Bark jumps off {x} beside you.", "Something cracks into {x}, and splinters sting your cheek."] },
  { is: /\b(cars?|vans?|trucks?|bus|buses|trailers?|semi-trailers|streetcars?|boxcars?|taxi|fire engine|dumpsters?|tanks?|barrels?|containers?|generator|hydrant|machinery)$/,
    stuck: ["{A} skips off {x} with a bright clang and spins away."],
    struck: ["{X} rings like a bell beside you, and there's a clean round hole in it that wasn't there before.", "Sparks jump off {x} at your elbow."] },
  { is: /\b(doors?|doorway|counters?|shel(?:f|ves)|tables?|desks?|benches|bench|pews?|crates?|pallets?|fences?|sheds?|bookshelves|booths?|kiosk|barricades?)$/,
    stuck: ["{A} lodges in {x} beside you, still quivering."],
    struck: ["A long splinter leaps out of {x} beside you.", "Something punches a hole in {x}, right by your hand."] },
  { is: /\b(signs?|lamps?|streetlamps?|traffic lights?|marquees?|lanterns?)$/,
    stuck: ["{A} rattles off {x}, just over your head."],
    struck: ["Something hits {x} above you with a flat smack, and bits of it come down."] },
  { is: /\b(river|water|pond|creek|pool|lake|fountain|slough|canal|surf)$/,
    stuck: ["{A} goes into the water next to you with hardly a sound."],
    struck: ["The water beside you jumps up in a thin white spout."] },
];
const WALL = { stuck: ["{A} lodges in the wall next to you.", "{A} clatters off the wall by your head."], struck: ["Plaster bursts out of the wall by your head.", "A puff of dust jumps from the wall next to you."] };
const OPEN = { stuck: ["{A} is suddenly standing in the ground by your foot.", "{A} hisses past your ear and is gone."], struck: ["Dirt kicks up by your foot.", "Something snaps past your ear, close enough to feel."] };
const BUILT = /\b(walls?|house|houses|building|buildings|hotel|church|tower|garage|warehouse|store|shop|market|theatre|school|station|columns|seawall|parapet|brick|bungalows|apartments?|block)\b/;

/** The thing itself: "the shelves of jars" is shelves, and "the card in the door" isn't a door. */
const itself = (name: string) => name.toLowerCase().split(/ (?:of|in|on|at|by|behind|under|and|with) /)[0]!;
/** One shot hits one of them. */
const oneOf = (name: string) => (/^the .*[^su]s$/i.test(itself(name)) ? name.replace(/^the /i, "one of the ") : name);

const fill = (line: string, x: string, a: string | undefined) => line.replaceAll("{x}", x).replaceAll("{X}", capitalize(x))
  .replaceAll("{A}", a === "arrow" ? "An arrow" : a === "bolt" ? "A crossbow bolt" : "A stone");

/** Where a shot that missed them went, in terms of what's here (or of what they're behind). */
export function nearMiss(s: AreaState, target: Entity, w: Weapon, item?: Entity, cover?: string): string {
  const a = missile(w, item), of = (h: { stuck: string[]; struck: string[] }) => (!a ? h.struck : a === "stone" ? h.stuck.map((l) => l.replace(/, and stays there humming|, still quivering/, "").replace("lodges in", "smacks into").replace("is suddenly standing in", "thumps into")) : h.stuck);
  if (cover) return varyLine(s, target, `shot:cover:${a ?? "gun"}`, (a ? ["{A} smacks into {x}, on the side you're not.", "{A} glances off {x} over your head."]
    : ["Something smacks into {x}, on the side you're not.", "Bits fly off {x} just above your head."]).map((l) => fill(l, cover, a)));
  const lines = (s.area.scenery ?? []).filter((x) => !x.talk?.length)
    .flatMap((x) => { const h = HITS.find((k) => k.is.test(itself(x.name))); return h ? of(h).map((l) => fill(l, oneOf(x.name), a)) : []; });
  const built = !s.area.outdoor || (s.area.scenery ?? []).some((x) => BUILT.test(x.name.toLowerCase()));
  return varyLine(s, target, `shot:miss:${a ?? "gun"}`, [...lines, ...of(built ? WALL : OPEN).map((l) => fill(l, "", a))]);
}

/** A shot that missed somebody who can't see who fired it. */
export function missedUnseen(s: AreaState, target: Entity, knows: Knows, w: Weapon, item?: Entity, cover?: string): string {
  const where = nearMiss(s, target, w, item, cover);
  if (knows !== "shots") return where;
  return `${where} ${varyLine(s, target, "shot:still", ["You still can't see who's shooting.", "Whoever it is, they're not done.", "You look for where it came from, and there's nothing to see."])}`;
}

/** A shot that hit them, from nobody they can see. `dmg` is ready to print. */
export function hitUnseen(s: AreaState, target: Entity, knows: Knows, dmg: string, w: Weapon, item?: Entity): string {
  const a = missile(w, item);
  const lines = a === "stone" ? ["Something small and very hard cracks into your ribs", "A stone comes out of nowhere and catches you on the shoulder"]
    : a ? [`${a === "bolt" ? "A crossbow bolt" : "An arrow"} is suddenly standing out of your shoulder`, `Something thumps into your side, and when you look down it's ${a === "bolt" ? "a crossbow bolt" : "an arrow"}`]
    : ["Something punches into your side, hard enough to turn you round", "Your leg goes from under you, and only then does it start to burn", "A blow in the shoulder, out of nowhere, like a swung hammer"];
  const again = a === "stone" ? ["Another stone finds you"] : a ? [`Another ${a} comes out of nowhere, and this one's in you`] : ["The next one finds you", "You're hit, and you still can't see who's shooting"];
  return `${varyLine(s, target, `shot:hit:${a ?? "gun"}:${knows}`, knows === "shots" ? again : lines)}: ${dmg}!`;
}

/** The same shot, to somebody else here who can't see who fired it either. */
export function seenFromBeside(s: AreaState, name: string, hit: boolean, w: Weapon, item?: Entity): string {
  const a = missile(w, item), what = a === "arrow" ? "An arrow" : a === "bolt" ? "A crossbow bolt" : a ? "A stone" : "A shot";
  return hit ? `${what} from nowhere hits ${name}.` : `${what} from nowhere just misses ${name}.`;
}

/** A hidden shooter clearing a jam or loading, to somebody who can only hear it. */
export function heardLoading(jammed: boolean, w: Weapon, item?: Entity): string {
  const bow = rangedKind(w, item) === "bow";
  return `Somewhere close by, ${bow ? "a string is being drawn back" : jammed ? "a gun clicks and doesn't fire" : "a gun is being loaded"}.`;
}

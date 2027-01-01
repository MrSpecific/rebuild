/**
 * Being shot at, as whoever's on the other end of it lives through it. What they're told depends on
 * what they know: nothing yet (a windowpane breaks above your head), that somebody's shooting but not
 * who or from where, or exactly who it is. What gets hit is whatever is about.
 */
import { MINUTE } from "./config";
import { plainName } from "./item-names";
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

/** What it is that arrives. An arrow or a knife is there to be seen; a bullet is only what it does. */
interface Missile { kind: "arrow" | "bolt" | "stone" | "blade" | "thing"; name: string }
function missile(w: Weapon, item?: Entity): Missile | undefined {
  // Whatever's thrown, a gun included, comes without a gun's workings (combat.ts).
  if (!w.ranged) return { kind: item?.attrs?.blade ? "blade" : "thing", name: item && /^an? /i.test(plainName(item)) ? plainName(item) : "something" };
  const kind = rangedKind(w, item);
  return kind === "sling" ? { kind: "stone", name: "a stone" } : kind !== "bow" ? undefined
    : /bolt/.test(w.ammo ?? "") ? { kind: "bolt", name: "a crossbow bolt" } : { kind: "arrow", name: "an arrow" };
}
const sticks = (a: Missile) => a.kind === "arrow" || a.kind === "bolt" || a.kind === "blade";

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

const fill = (line: string, x: string, a: Missile | undefined) => line.replaceAll("{x}", x).replaceAll("{X}", capitalize(x)).replaceAll("{A}", capitalize(a?.name ?? "something"));

/** What a miss does to a thing: blunt things don't stick in it, and only an arrow or a bolt hums. */
function lines(h: { stuck: string[]; struck: string[] }, a: Missile | undefined): string[] {
  if (!a) return h.struck;
  if (a.kind === "arrow" || a.kind === "bolt") return h.stuck;
  const still = h.stuck.map((l) => l.replace(", and stays there humming", "").replace("hisses past", "flies past"));
  return sticks(a) ? still : still.map((l) => l.replace(", still quivering", "").replace("lodges in", "smacks into").replace("is suddenly standing in", "thumps into").replace("with hardly a sound", "with a splash"));
}

/** Where a shot that missed them went, in terms of what's here (or of what they're behind). */
export function nearMiss(s: AreaState, target: Entity, w: Weapon, item?: Entity, cover?: string): string {
  const a = missile(w, item);
  if (cover) return varyLine(s, target, `shot:cover:${a?.kind ?? "gun"}`, (a ? ["{A} smacks into {x}, on the side you're not.", "{A} glances off {x} over your head."]
    : ["Something smacks into {x}, on the side you're not.", "Bits fly off {x} just above your head."]).map((l) => fill(l, cover, a)));
  const about = (s.area.scenery ?? []).filter((x) => !x.talk?.length)
    .flatMap((x) => { const h = HITS.find((k) => k.is.test(itself(x.name))); return h ? lines(h, a).map((l) => fill(l, oneOf(x.name), a)) : []; });
  const built = !s.area.outdoor || (s.area.scenery ?? []).some((x) => BUILT.test(x.name.toLowerCase()));
  return varyLine(s, target, `shot:miss:${a?.kind ?? "gun"}`, [...about, ...lines(built ? WALL : OPEN, a).map((l) => fill(l, "", a))]);
}

/** A shot that missed somebody who can't see who fired it. */
export function missedUnseen(s: AreaState, target: Entity, knows: Knows, w: Weapon, item?: Entity, cover?: string): string {
  const where = nearMiss(s, target, w, item, cover);
  if (knows !== "shots") return where;
  return `${where} ${varyLine(s, target, "shot:still", [w.ranged ? "You still can't see who's shooting." : "You still can't see who's out there.", "Whoever it is, they're not done.", "You look for where it came from, and there's nothing to see."])}`;
}

/** A shot that hit them, from nobody they can see. `dmg` is ready to print. */
export function hitUnseen(s: AreaState, target: Entity, knows: Knows, dmg: string, w: Weapon, item?: Entity): string {
  const a = missile(w, item), A = a && capitalize(a.name);
  const first = !a ? ["Something punches into your side, hard enough to turn you round", "Your leg goes from under you, and only then does it start to burn", "A blow in the shoulder, out of nowhere, like a swung hammer"]
    : a.kind === "stone" ? ["Something small and very hard cracks into your ribs", "A stone comes out of nowhere and catches you on the shoulder"]
    : a.kind === "thing" ? [`${A} comes out of nowhere and catches you on the shoulder`, `${A} hits you in the back, hard`]
    : [`${A} is suddenly standing out of your shoulder`, `Something thumps into your side, and when you look down it's ${a.name}`];
  const again = !a ? ["The next one finds you", "You're hit, and you still can't see who's shooting"]
    : a.kind === "stone" ? ["Another stone finds you"]
    : a.kind === "arrow" || a.kind === "bolt" ? [`Another ${a.kind} comes out of nowhere, and this one's in you`]
    : [`${A} comes out of nowhere, and this one finds you`];
  return `${varyLine(s, target, `shot:hit:${a?.kind ?? "gun"}:${knows}`, knows === "shots" ? again : first)}: ${dmg}!`;
}

/** The same shot, to somebody else here who can't see who fired it either. */
export function seenFromBeside(s: AreaState, name: string, hit: boolean, w: Weapon, item?: Entity): string {
  return `${capitalize(missile(w, item)?.name ?? "a shot")} from nowhere ${hit ? "hits" : "just misses"} ${name}.`;
}

/** A hidden shooter clearing a jam or loading, to somebody who can only hear it. */
export function heardLoading(jammed: boolean, w: Weapon, item?: Entity): string {
  const bow = rangedKind(w, item) === "bow";
  return `Somewhere close by, ${bow ? "a string is being drawn back" : jammed ? "a gun clicks and doesn't fire" : "a gun is being loaded"}.`;
}

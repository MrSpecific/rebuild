/**
 * How the people and animals you could go for look to you: what they are (an icon), whose side they
 * seem to be on, and who they're going for. Only what you can tell from here: a voice in the dark has none of it.
 */
import { battleStance } from "./battles";
import { voiceInDark } from "./light";
import { shortName } from "./naming";
import { attitudeOf } from "./relationships";
import { canSee } from "./stealth";
import { isAlive, isAwake, type AreaState } from "./state";
import { duelling, engaged } from "./tactics";
import type { Entity } from "./types";
import { isAnimal } from "./world-actions";

/** "unknown" is somebody you can hear but not make out. */
export type Stance = "hostile" | "neutral" | "friendly" | "unknown";

/** Animals by the words in their name or template id, first match wins, so one made up during play gets one too. Each icon is a symbol `i-<name>` in public/index.html. */
const ANIMAL_ICONS: [icon: string, words: RegExp][] = [
  ["otter", /\botter/], ["seal", /\b(?:sea lion|seal|walrus)/], ["squirrel", /squirrel|chipmunk/], ["rabbit", /rabbit|\bhare\b|bunny/],
  ["beaver", /beaver/], ["raccoon", /raccoon|badger|skunk/], ["rat", /\brats?\b|muskrat|\bmouse\b|\bmice\b|opossum|nutria/],
  ["fox", /\bfox/], ["wolf", /coyote|wolf|wolves/], ["dog", /\bdogs?\b|hound|\bmutt\b|puppy/], ["bear", /\bbears?\b/],
  ["boar", /\bboar|\bpigs?\b|\bhogs?\b|\bsow\b/], ["deer", /\bdeer\b|\belk\b|moose|\bstag\b|\bgoats?\b/], ["horse", /horse|\bmares?\b|pony|mule|donkey/],
  ["snake", /snake|viper/], ["owl", /\bowl/], ["heron", /heron|crane|egret/], ["duck", /goose|geese|duck|swan/],
  ["chicken", /chicken|\bhen\b|rooster|turkey/], ["bird", /\bcrow|raven|gull|kingfisher|pigeon|hawk|eagle|\bbird/],
];
const PEOPLE_ICONS: Record<string, string> = { guard: "guard", raider: "raider", trader: "trader" };

/** The icon for what somebody is, by what anyone looking at them would see. */
export function targetIcon(e: Entity): string {
  if (e.kind === "player") return "player";
  if (!isAnimal(e)) return PEOPLE_ICONS[e.npc?.role ?? ""] ?? "person";
  // What it is before what somebody named it: "Bear" can be a dog.
  for (const said of [e.template?.replaceAll("_", " "), e.name.toLowerCase()]) {
    const found = said && ANIMAL_ICONS.find(([, words]) => words.test(said));
    if (found) return found[0];
  }
  return "paw";
}

/** Animals that run from trouble: "targeting" somebody means running from them, not going for them. */
const skittish = (e: Entity) => isAnimal(e) && e.npc?.temper === "passive";

/** Who this one is going for, if they're here. */
function goingFor(s: AreaState, e: Entity): Entity | undefined {
  if (skittish(e)) return undefined;
  const t = s.get(e.attrs?.target as string | undefined);
  return t && t.loc.area === s.area.id && isAlive(t) ? t : undefined;
}

/** You, whoever's in your party, and your animals. */
const withMe = (me: Entity, e: Entity) => e.id === me.id || e.npc?.owner === me.name || !!me.player?.group && e.player?.group === me.player.group;

/** Whose side somebody is on, as far as you can tell. Fighting whoever is after you counts as being on yours. */
export function stanceOf(s: AreaState, me: Entity, e: Entity, now: number): Stance {
  if (withMe(me, e)) return "friendly";
  if (voiceInDark(s, me, e, now)) return "unknown";
  const after = goingFor(s, e);
  if (after && withMe(me, after) || duelling(s, me, e, now)) return "hostile";
  if (e.kind !== "npc") return "neutral";
  const side = battleStance(s, me, e);
  if (side) return side;
  const feels = attitudeOf(e, me, now);
  if (feels === "friendly") return feels;
  if (feels === "hostile" && !skittish(e)) return feels;
  const theirs = after && goingFor(s, after);
  return after && (theirs && withMe(me, theirs) || engaged(s, me, after, now)) ? "friendly" : "neutral";
}

export interface TargetMark {
  icon: string;
  stance: Stance;
  /** Who they're going for: "you", or somebody else here. */
  after?: string;
}

export function targetMark(s: AreaState, me: Entity, e: Entity, now: number): TargetMark {
  const stance = stanceOf(s, me, e, now);
  if (stance === "unknown") return { icon: "help", stance };
  const t = goingFor(s, e);
  return {
    icon: targetIcon(e), stance,
    after: !t ? undefined : t.id === me.id ? "you" : canSee(s, me, t, now) ? voiceInDark(s, me, t, now) ?? shortName(s, me, t, now) : undefined,
  };
}

/** Who's on your side in this fight: your party and animals, and anyone going for the people after you. */
export function alliesOf(s: AreaState, me: Entity, now: number): Entity[] {
  return s.here().filter((e) => e.id !== me.id && !!e.stats && isAlive(e) && isAwake(e, now) && !e.conditions?.bound && (e.kind !== "player" || !!e.player?.online)
    && canSee(s, me, e, now) && (withMe(me, e) || !!goingFor(s, e) && stanceOf(s, me, e, now) === "friendly"));
}

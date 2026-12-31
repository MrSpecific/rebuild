/**
 * The ways to go for somebody with what's in your hands, for the client's attack button and its menu:
 * the weapon's own first, then throwing it, getting hold of them, and knocking them out.
 */
import { aimMs, aimView, inHand, type AimView } from "./aiming";
import { TEMPLATES } from "./content";
import type { AreaState } from "./state";
import { canReload, loadedIn, reloading, weaponTraits } from "./tactics";
import { attackRecoveryMs } from "./switching";
import type { AttackStyle, Entity } from "./types";

export interface Way {
  id: string;
  label: string;
  /** What it's good for, in a few words. */
  note: string;
  icon: string;
  /** The command, with {t} where the target goes. */
  cmd: string;
}

const STYLES: Record<Exclude<AttackStyle, "throw">, Omit<Way, "id" | "cmd">> = {
  stab: { label: "Stab", note: "gets through armor", icon: "knife" },
  slash: { label: "Slash", note: "bleeds, weaker against armor", icon: "sword" },
  bash: { label: "Club", note: "can daze", icon: "club" },
  shoot: { label: "Shoot", note: "from a distance", icon: "locate" },
  unarmed: { label: "Punch", note: "quick and clumsy", icon: "hand-one" },
};

export function waysFor(s: AreaState, me: Entity): Way[] {
  const item = s.get(inHand(s, me));
  const spec = item?.weapon && { ...TEMPLATES[item.template ?? ""]?.weapon, ...item.weapon };
  const own = spec ? spec.styles?.length ? spec.styles : [spec.ranged ? "shoot" : "bash"] as AttackStyle[] : ["unarmed"] as AttackStyle[];
  const ways: Way[] = own.filter((x) => x !== "throw").map((x, i) => {
    const verb = x === "unarmed" ? "punch" : x;
    return { id: x, ...STYLES[x as keyof typeof STYLES], cmd: i ? `${verb} {t}` : "attack {t}" };
  });
  if (item && spec && !spec.ranged && (item.item?.weight ?? 0) <= s.config.combat.throwMaxWeight) ways.push({ id: "throw", label: "Throw", note: "leaves your hand", icon: "shot", cmd: `throw #${item.id} at {t}` });
  ways.push({ id: "grapple", label: "Grapple", note: "hold them, then choke them out", icon: "hands-two", cmd: "grapple {t}" });
  ways.push({ id: "subdue", label: "Knock out", note: spec?.ranged ? "with the butt of it" : "to put them down alive", icon: "star", cmd: "subdue {t}" });
  return ways;
}

export interface StrikeView {
  /** What the choice of way is remembered by: the same for every knife. */
  weapon: string;
  ways: Way[];
  aim?: AimView;
  /** What holds them up is a reload, not a swing. */
  reloading: boolean;
  gun?: { ready: number; size: number; canReload: boolean };
  /** Real ms a swing and a careful aim will take, so the page can start the clock when the button's pressed. */
  recoverMs: number;
  aimMs: number;
}

export function strikeView(s: AreaState, me: Entity, realNow: number): StrikeView {
  const item = s.get(inHand(s, me)), out: StrikeView = { weapon: item?.template ?? item?.name ?? "", ways: waysFor(s, me), aim: aimView(s, me, realNow), reloading: reloading(me),
    recoverMs: attackRecoveryMs(s, me), aimMs: aimMs(s, me, item) };
  if (!item?.weapon) return out;
  const spec = { ...TEMPLATES[item.template ?? ""]?.weapon, ...item.weapon };
  const size = weaponTraits(spec, item).magazine;
  if (size && spec.ammo) {
    out.gun = { ready: loadedIn(s, me, item, spec), size, canReload: canReload(s, me, item) };
  }
  return out;
}

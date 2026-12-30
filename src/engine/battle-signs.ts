/** How a fight is going, as the player sees it: said once when it turns, and what each enemy looks about to do. */
import { blockedExits, wayOutOf } from "./commands";
import { TIDE } from "./fight-lines";
import { beat, t } from "./markup";
import { shortName } from "./naming";
import { varyLine } from "./narration";
import { foeView, swingFor } from "./squads";
import type { AreaState, Out } from "./state";
import type { Entity } from "./types";

interface Told { low?: true; dire?: true; won?: true }

/** Says when it turns against somebody, or for them. Once each for a fight, unless it goes back and forth. */
export function battleSigns(s: AreaState, out: Out, now: number): void {
  for (const p of s.onlinePlayers()) {
    if (p.attrs?.afar) continue;
    const swing = swingFor(s, p, now), told = p.attrs?.tide as Told | undefined;
    if (!swing) { if (told) { delete p.attrs!.tide; s.touch(p); } continue; }
    const next: Told = { ...told };
    if (swing.tide < 0) next.low = true;
    if (swing.dire && !told?.dire) {
      next.dire = true; delete next.won;
      const held = blockedExits(s, p, now);
      // Only worth pointing out when some of the ways are taken.
      const clear = Object.keys(held).length ? wayOutOf(s, p) : undefined;
      const way = clear ? ` ${varyLine(s, p, "fight:way", TIDE.way).replace("{way}", clear)}` : "";
      out.to(p.id, t("warn", `${varyLine(s, p, "fight:dire", TIDE.dire)}${way}`) + beat("warn"));
    } else if (swing.tide === 2 && told?.low && !told.won) {
      next.won = true; delete next.low; delete next.dire;
      out.to(p.id, t("good", varyLine(s, p, "fight:won", TIDE.won)));
    }
    if (JSON.stringify(next) !== JSON.stringify(told ?? {})) { (p.attrs ??= {}).tide = next; s.touch(p); }
  }
}

const SWING_WORDS = ["you're losing badly", "it's going against you", "it could go either way", "you're getting the better of it", "you've all but won"];
/** Which way it's going, for the line across the fight controls. */
export function tideView(s: AreaState, me: Entity, now: number): { value: number; word: string; dire?: true } | undefined {
  const x = swingFor(s, me, now);
  return x && { value: x.tide, word: SWING_WORDS[x.tide + 2]!, ...(x.dire ? { dire: true as const } : {}) };
}

/** How dangerous somebody looks, and what they're about to do. */
export function foeSigns(s: AreaState, me: Entity, foe: Entity, now: number, realNow: number): { threat: number; word: string; leader?: true; about?: string } {
  const v = foeView(s, me, foe, now, realNow), i = v.intent, at = i && s.get(i.target);
  const who = !at ? "somebody" : at.id === me.id ? "you" : shortName(s, me, at, now);
  const about = i ? { aim: `taking aim at ${who}`, windup: `winding up to hit ${who} hard`, flank: `getting behind ${who}`, fallback: "falling back to patch up", drag: `dragging ${who} away` }[i.kind]
    : v.leaving ? "pulling out" : undefined;
  return { threat: v.threat, word: v.word, ...(v.leader ? { leader: true as const } : {}), ...(about ? { about } : {}) };
}

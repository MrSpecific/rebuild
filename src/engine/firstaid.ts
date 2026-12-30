/**
 * First aid beyond the bandage itself (commands.ts): what a practised hand adds.
 *
 * - Each level heals a little more, and gets a knocked-out friend up in better shape.
 * - From `eases` up, dressing somebody also takes the edge off what ails them.
 * - Patching up a stranger is remembered, and gets around. Once every half day each, so nobody
 *   can be bandaged into loving you.
 */
import { factionOf, shiftStanding } from "./factions";
import { HOUR } from "./config";
import { kinHears, owes } from "./kin";
import { t as mk } from "./markup";
import { commonName } from "./naming";
import { varyLine } from "./narration";
import { skillPower } from "./progression";
import { moralsOf, relationship, remember } from "./relationships";
import { recordDeed } from "./reputation";
import { woundWords } from "./self";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { statusView } from "./statuses";
import type { Entity } from "./types";

export const FIRST_AID = { eases: 3, thanksHours: 12, thanks: 12, deed: 4, revivePerLevel: 0.03 };
const EASED = ["poisoned", "sick", "burned"];

/** After a dressing: ease what ails them, and let an NPC be grateful. */
export function tended(s: AreaState, me: Entity, target: Entity, injured: boolean, now: number, out: Out): void {
  if (skillPower(s, me, "medicine") >= FIRST_AID.eases) {
    for (const id of EASED) {
      const st = target.statuses?.[id];
      if (!st || st.until <= now) continue;
      st.until = now + (st.until - now) / 2;
      s.touch(target);
      out.to(target.id, mk("good", target.id === me.id ? "You do what you can for the rest of it, and it eases." : `${me.name} does what they can for the rest of it, and it eases.`));
    }
  }
  if (!target.npc || !injured || target.id === me.id || target.npc.owner === me.name) return;
  const last = relationship(target, me)?.treatedAt;
  if (last !== undefined && now - last < FIRST_AID.thanksHours * HOUR) return;
  remember(s, target, me, now, "care", `${me.name} patched me up`, FIRST_AID.thanks).treatedAt = now;
  if (moralsOf(target) === "feral") { out.to(me.id, `${capitalize(target.name)} holds still for it, trembling.`); return; }
  recordDeed(s, me, "kindness", `patched up ${commonName(target)}`, FIRST_AID.deed, now);
  owes(s, target, me, "patched", now);
  kinHears(s, me, target, "patched", now);
  const side = factionOf(target);
  if (side) shiftStanding(s, me, side.id, 3, now);
  if (isAwake(target, now)) out.to(me.id, `${capitalize(target.name)} ${varyLine(s, me, "tended", ["flexes the hand, and looks at you differently. \"Thanks.\"", "says, \"You didn't have to do that.\" They mean it as thanks.", "watches you work. \"Where'd you learn that?\""])}`);
}

/** 'diagnose <someone>': what's wrong with them. */
export function diagnose(s: AreaState, me: Entity, target: Entity, now: number): string {
  const you = target.id === me.id;
  const who = you ? "You" : capitalize(target.name);
  if (!target.stats) return `${who} doesn't need a doctor.`;
  if (!isAlive(target)) return `${who}: past helping.`;
  const skill = skillPower(s, me, "medicine");
  const ails = statusView(s, target, now).filter((c) => c.kind === "debuff");
  const lines = [`${you ? "" : `${who}. `}${woundWords(target, you)}`];
  if (ails.length) lines.push(`${capitalize(ails.map((c) => (skill >= FIRST_AID.eases ? `${c.name} (${c.secondsLeft === undefined ? "until someone sees to it" : c.secondsLeft >= 90 ? `another ${Math.round(c.secondsLeft / 60)} minutes or so` : "nearly over"})` : c.name)).join(", "))}.`);
  else if (target.stats.hp >= target.stats.maxHp) lines.push("Nothing here a night's sleep won't fix.");
  return lines.join(" ");
}

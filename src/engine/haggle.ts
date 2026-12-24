/**
 * Bartering: what your tongue is worth at a stall (the price itself is worked out in economy.ts).
 *
 * The skill moves every price a little, both ways, and 'haggle' has one go at a better deal for the
 * next hour. Both are the player's own: what someone else pays doesn't change. Even a master buys
 * for more than the same trader would pay for the thing, so nobody can stand at one stall turning a profit.
 */
import { HOUR } from "./config";
import { t as mk } from "./markup";
import { feel } from "./minds";
import { varyLine } from "./narration";
import { practice, skillBonus, skillPower } from "./progression";
import { opinionOf, relationship, remember } from "./relationships";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { AreaState, Out, capitalize } from "./state";
import type { Entity } from "./types";

export const BARTER = {
  /** A good haggle, and what a bad one costs you. */
  deal: 0.08, insult: 0.05,
  dealHours: 1, retryHours: 12,
  dc: 10, fumble: 7,
  /** Trades worth less than this teach nothing. */
  minValue: 3,
};

/** A trade went through. */
export function traded(s: AreaState, me: Entity, value: number, now: number, out: Out): void {
  if (value >= BARTER.minValue) practice(s, me, "bartering", now, out);
}

export function haggle(s: AreaState, me: Entity, trader: Entity, now: number): Out {
  const rel = relationship(trader, me) ?? remember(s, trader, me, now, "conversation", `talked with ${me.name}`, 0);
  const name = capitalize(trader.name);
  const last = rel.haggle;
  if (last && last.until > now && last.off > 0) return new Out().to(me.id, `${name} has already come down for you. Don't push it.`);
  if (last && now - last.at < BARTER.retryHours * HOUR) return new Out().to(me.id, `${name}: "${varyLine(s, me, "haggle-again", ["We've done this dance today.", "The price is the price. Ask me tomorrow.", "No. And I liked you better before you asked twice."])}"`);
  const out = new Out();
  const roll = s.rng.die(20) + mod((me.stats?.wits ?? 10) + statusMod(me, "wits", now)) + skillPower(s, me, "bartering");
  const dc = BARTER.dc + skillBonus(s, trader, "bartering") + mod(trader.stats?.wits ?? 10) - Math.round(opinionOf(trader, me, now) / 20);
  const won = roll >= dc, insulted = roll < dc - BARTER.fumble;
  practice(s, me, "bartering", now, out, won);
  rel.haggle = { at: now, until: now + BARTER.dealHours * HOUR, off: won ? BARTER.deal : insulted ? -BARTER.insult : 0 };
  s.touch(trader);
  out.room(`${me.name} haggles with ${trader.name}.`, me.id);
  if (won) return out.to(me.id, `${name} ${varyLine(s, me, "haggle-won", ["sighs, and scratches out a few numbers.", "laughs. \"All right, all right. For the next hour. Then I never met you.\"", "looks at you, then at the stall. \"You're robbing me. Fine.\""])} ${mk("good", "Prices are better for a while.")}`);
  if (insulted) {
    feel(s, trader, -5, `insulted by ${me.name}'s offer`, now);
    return out.to(me.id, `${name} ${varyLine(s, me, "haggle-insult", ["stares at you. \"I have children to feed.\"", "folds their arms. \"For you? It just went up.\""])} ${mk("bad", "Prices are worse for a while.")}`);
  }
  return out.to(me.id, `${name} ${varyLine(s, me, "haggle-no", ["shakes their head. \"It costs what it costs.\"", "lets you finish, and names the same price.", "isn't having it. No hard feelings."])}`);
}

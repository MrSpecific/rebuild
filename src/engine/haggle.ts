/**
 * Bartering: what your tongue is worth at a stall (the price itself is worked out in economy.ts).
 *
 * The skill moves every price a little, both ways, and 'haggle' has one go at a better deal for the
 * next hour. It can be done with figures (bartering), with charm (persuasion, 'haggle nicely') or by leaning
 * on them (coercion, 'haggle hard'); a plain 'haggle' is whichever of the first two you're better at. Charm
 * rests on what they think of you. Leaning works on the timid, gets a little more, and is remembered. Both are the player's own: what someone else pays doesn't change. Even a master buys
 * for more than the same trader would pay for the thing, so nobody can stand at one stall turning a profit.
 */
import { HOUR } from "./config";
import { t as mk } from "./markup";
import { varyLine } from "./narration";
import { feel, profileOf } from "./minds";
import { practice, skillBonus, skillPower } from "./progression";
import { opinionOf, relationship, remember } from "./relationships";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { AreaState, Out, capitalize } from "./state";
import type { Entity, Skill } from "./types";

export const BARTER = {
  /** A good haggle, and what a bad one costs you. */
  deal: 0.08, insult: 0.05,
  dealHours: 1, retryHours: 12,
  dc: 10, fumble: 7,
  /** Leaning on them: what it gets, how hard it is (plus their bravery), and what they think of it. */
  hard: { deal: 0.1, dc: 7, bravery: 10, safe: 2, opinion: -8 },
  /** Trades worth less than this teach nothing. */
  minValue: 3,
};

/** A trade went through. */
export function traded(s: AreaState, me: Entity, value: number, now: number, out: Out): void {
  if (value >= BARTER.minValue) practice(s, me, "bartering", now, out);
}

export type Manner = "figures" | "nicely" | "hard";
const USES: Record<Manner, Skill> = { figures: "bartering", nicely: "persuasion", hard: "coercion" };

/** 'haggle hard with tom', 'haggle nicely': how, and with whom. */
export function mannerOf(args: string): { manner?: Manner; who: string } {
  let manner: Manner | undefined;
  const who = args.replace(/\b(?:(nicely|kindly|politely|sweetly|gently|warmly)|(hard|harder|roughly|firmly|aggressively))\b/i, (_m, nice) => { manner = nice ? "nicely" : "hard"; return ""; })
    .trim().replace(/^with\s+/i, "").trim();
  return { manner, who };
}

export function haggle(s: AreaState, me: Entity, trader: Entity, now: number, asked?: Manner): Out {
  const rel = relationship(trader, me) ?? remember(s, trader, me, now, "conversation", `talked with ${me.name}`, 0);
  const name = capitalize(trader.name);
  const last = rel.haggle;
  if (last && last.until > now && last.off > 0) return new Out().to(me.id, `${name} has already come down for you. Don't push it.`);
  if (last && now - last.at < BARTER.retryHours * HOUR) return new Out().to(me.id, `${name}: "${varyLine(s, me, "haggle-again", ["We've done this dance today.", "The price is the price. Ask me tomorrow.", "No. And I liked you better before you asked twice."])}"`);
  const out = new Out();
  const manner = asked ?? (skillPower(s, me, "persuasion") > skillPower(s, me, "bartering") ? "nicely" : "figures"), hard = manner === "hard";
  const stat = (k: "str" | "wits") => mod((me.stats?.[k] ?? 10) + statusMod(me, k, now));
  const roll = s.rng.die(20) + (hard ? Math.max(stat("str"), stat("wits")) : stat("wits")) + skillPower(s, me, USES[manner]);
  const dc = hard ? BARTER.hard.dc + Math.round(profileOf(trader).personality.bravery * BARTER.hard.bravery) + (s.area.safe ? BARTER.hard.safe : 0)
    : BARTER.dc + skillBonus(s, trader, "bartering") + mod(trader.stats?.wits ?? 10) - Math.round(opinionOf(trader, me, now) / (manner === "nicely" ? 10 : 20));
  const won = roll >= dc, insulted = roll < dc - BARTER.fumble;
  practice(s, me, USES[manner], now, out, won);
  rel.haggle = { at: now, until: now + BARTER.dealHours * HOUR, off: won ? (hard ? BARTER.hard.deal : BARTER.deal) : insulted ? -BARTER.insult : 0 };
  s.touch(trader);
  out.room(`${me.name} haggles with ${trader.name}.`, me.id);
  if (hard) remember(s, trader, me, now, "threat", `${me.name} leaned on me over a price`, BARTER.hard.opinion);
  if (won && hard) return out.to(me.id, `${name} ${varyLine(s, me, "haggle-hard", ["looks at your hands, then at the door. \"Fine. Fine.\"", "names a new price without looking up. They want you gone.", "swallows. \"Call it a discount.\""])} ${mk("good", "Prices are better for a while.")}`);
  if (won) return out.to(me.id, `${name} ${varyLine(s, me, "haggle-won", ["sighs, and scratches out a few numbers.", "laughs. \"All right, all right. For the next hour. Then I never met you.\"", "looks at you, then at the stall. \"You're robbing me. Fine.\""])} ${mk("good", "Prices are better for a while.")}`);
  if (insulted) {
    feel(s, trader, -5, `insulted by ${me.name}'s offer`, now);
    return out.to(me.id, `${name} ${varyLine(s, me, "haggle-insult", ["stares at you. \"I have children to feed.\"", "folds their arms. \"For you? It just went up.\""])} ${mk("bad", "Prices are worse for a while.")}`);
  }
  return out.to(me.id, `${name} ${varyLine(s, me, "haggle-no", ["shakes their head. \"It costs what it costs.\"", "lets you finish, and names the same price.", "isn't having it. No hard feelings."])}`);
}

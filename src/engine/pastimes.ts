/**
 * Passing the time, mostly with each other: arm wrestling, dice, cards, skipping stones, snow and
 * rain. A game with another player needs both to say so; whoever's asked plays by asking back.
 * A stake is only ever what both sides have on them.
 */
import { roofed } from "./shelter";
import type { Hooks } from "./affordances";
import { HOUR } from "./config";
import { offerLoot } from "./loot";
import { varyLine } from "./narration";
import { practice, skillBonus } from "./progression";
import { attitudeOf, moralsOf, regard } from "./relationships";
import { mod } from "./rng";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { canSee } from "./stealth";
import { leaveTrace, traceKey, traceOf } from "./traces";
import type { Entity } from "./types";

export const PASTIMES = { dareMs: 5 * 60_000, npcStake: 5, npcHours: 24, maxStake: 500, recordDays: 60, snowmanHours: 48, rainMinutes: 60 };

type Game = "arm" | "dice" | "cards";
interface Dare { by: string; game: Game; stake: number; at: number }

const NAMES: Record<Game, string> = { arm: "arm wrestle", dice: "roll dice against", cards: "cut cards with" };

export function pastime(s: AreaState, me: Entity, raw: string, now: number, realNow: number, hooks: Hooks): Out | undefined {
  const line = raw.trim().replace(/[.!?]+$/, "");
  const go = (f: () => Out | undefined): Out | undefined => {
    const no = hooks.blocked() ?? (hooks.fighting() ? "Not now!" : undefined);
    return no ? new Out().to(me.id, no) : f();
  };
  const arm = /^(?:arm[- ]?wrestle)(?:\s+with|\s+against)?\s+(.+)$/i.exec(line) ?? /^challenge\s+(.+?)\s+to\s+(?:an?\s+)?arm[- ]?wrestl(?:e|ing)(?: match| contest)?(\s+for\s+.+)?$/i.exec(line);
  if (arm) return go(() => dare(s, me, "arm", arm[1]! + (arm[2] ?? ""), now, realNow));
  const luck = /^(?:play|roll|shoot|throw|cut|draw)\s+(?:some |a game of |the )?(dice|cards)\s+(?:with|against)\s+(.+)$/i.exec(line) ?? /^challenge\s+(.+?)\s+to\s+(?:a game of )?(dice|cards)(\s+for\s+.+)?$/i.exec(line);
  if (luck) {
    const [game, who] = /^(dice|cards)$/i.test(luck[1]!) ? [luck[1]!, luck[2]!] : [luck[2]!, luck[1]! + (luck[3] ?? "")];
    return go(() => dare(s, me, game.toLowerCase() as Game, who, now, realNow));
  }
  if (/^(?:flip|toss) (?:a |the )?coin$/i.test(line)) {
    const side = s.rng.next() < 0.5 ? "Heads" : "Tails";
    return go(() => new Out().to(me.id, `Up it goes, over and over. ${side}.`).room(`${me.name} flips a coin. ${side}.`, me.id));
  }
  if (/^(?:roll|throw) (?:a |the |some )?(?:dice|die)$/i.test(line)) {
    const [a, b] = [s.rng.die(6), s.rng.die(6)];
    return go(() => new Out().to(me.id, `You roll ${a} and ${b}.`).room(`${me.name} rolls two dice: ${a} and ${b}.`, me.id));
  }
  if (/^(?:skip|skim|skip some|skim some) (?:a |some )?(?:stones?|rocks?|pebbles?)(?:\s+(?:on|across|over|in)\s+.+)?$/i.test(line)) return go(() => skipStone(s, me, now));
  if (roofed(s)) return undefined;
  const sky = s.weather?.condition;
  // Lying snow does as well as falling snow.
  const snowy = (s.ground?.snowCm ?? 0) >= 3 ? "snow" : sky;
  if (/^(?:catch|collect|gather) (?:some |the )?(?:rain|rain ?water)$/i.test(line)) return go(() => catchRain(s, me, now, sky));
  const ball = /^(?:throw|chuck|lob|hurl) (?:a )?snowballs?(?: at)?\s+(.+)$/i.exec(line);
  if (ball) return go(() => snowball(s, me, ball[1]!, now, snowy));
  if (/^(?:build|make) (?:a )?snow ?(?:man|woman|person)$/i.test(line)) return go(() => snowman(s, me, now, snowy));
  if (/^(?:kick|smash|destroy|knock over|knock down) (?:the )?snow ?(?:man|woman|person)$/i.test(line)) {
    if (!traceOf(s, "snow", "man", now)) return undefined;
    return go(() => {
      delete s.traces[traceKey("snow", "man")];
      return new Out().to(me.id, "The head comes off first. It looks up at you. You feel terrible.").room(`${me.name} kicks the snowman to bits.`, me.id);
    });
  }
  return undefined;
}

function dollars(s: AreaState, e: Entity): number { return s.countOf(e.id, "dollars"); }

function dare(s: AreaState, me: Entity, game: Game, text: string, now: number, realNow: number): Out | undefined {
  const m = /^(.+?)(?:\s+for\s+\$?(\d+)(?:\s*(?:dollars?|bucks?))?)?$/i.exec(text.trim())!;
  const who = s.find(m[1]!.replace(/^the /i, ""), s.here().filter((e) => e.id !== me.id && (e.kind === "player" ? e.player?.online : e.kind === "npc") && canSee(s, me, e, now)));
  const say = (t: string) => new Out().to(me.id, t);
  if (!who) return say("You look round for them. No.");
  if (!isAlive(who) || !isAwake(who, now)) return say(`${capitalize(who.name)} isn't up to it.`);
  if (who.conditions?.bound) return say("They seem a bit tied up.");
  const named = m[2] === undefined ? undefined : Math.min(PASTIMES.maxStake, Number(m[2]));
  if (game === "arm" && (me.needs?.energy ?? 100) < 5) return say("Your arm's already shaking.");
  if (who.kind === "npc") {
    if (moralsOf(who) === "feral") return say(`${capitalize(who.name)} looks at your hand, and thinks about it as food.`);
    if (who.npc?.temper === "aggressive" || attitudeOf(who, me) === "hostile") return say(`${capitalize(who.name)} isn't in the mood for games.`);
    const stake = named ?? 0;
    if (stake > dollars(s, me)) return say("You haven't got that much to lose.");
    const played = who.attrs?.playedAt as number | undefined;
    if (stake && (stake > PASTIMES.npcStake || stake > dollars(s, who))) return new Out().room(`${capitalize(who.name)} laughs. "Do I look like I've got that kind of money?"`);
    if (stake && played !== undefined && now - played < PASTIMES.npcHours * HOUR) return new Out().room(`${capitalize(who.name)} pats a pocket. "Not for money. Not twice in one day."`);
    if (stake) { (who.attrs ??= {}).playedAt = now; s.touch(who); }
    const out = play(s, me, who, game, stake, now);
    const last = who.attrs?.gameAt as number | undefined;
    if (last === undefined || now - last >= PASTIMES.npcHours * HOUR) {
      (who.attrs ??= {}).gameAt = now;
      regard(s, who, me, `played a game with ${me.name}`, 4, now);
    }
    return out;
  }
  // They asked first: this is the answer.
  const asked = me.attrs?.dare as Dare | undefined;
  if (asked && asked.by === who.id && asked.game === game && realNow - asked.at < PASTIMES.dareMs && (named === undefined || named === asked.stake)) {
    if (asked.stake > dollars(s, me)) return say("You haven't got that much to lose.");
    delete me.attrs!.dare;
    s.touch(me);
    if (asked.stake > dollars(s, who)) return say(`${who.name} turns out their pockets. They can't cover it any more.`).to(who.id, `${me.name} is ready, but you can't cover the bet any more.`);
    return play(s, me, who, game, asked.stake, now);
  }
  const stake = named ?? 0;
  if (stake > dollars(s, me)) return say("You haven't got that much to lose.");
  (who.attrs ??= {}).dare = { by: me.id, game, stake, at: realNow } satisfies Dare;
  s.touch(who);
  const terms = stake ? ` for $${stake}` : "";
  const mine = { arm: "You put your elbow down and hold out a hand", dice: "You rattle a pair of dice", cards: "You fan out a soft old pack of cards" }[game];
  return say(`${mine}, looking at ${who.name}${stake ? `. $${stake}` : ""}.`)
    .to(who.id, `${me.name} wants to ${NAMES[game]} you${terms}.`)
    .room(`${me.name} dares ${who.name} to a game.`, me.id, who.id);
}

const CARDS = ["two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "jack", "queen", "king", "ace"];

function play(s: AreaState, me: Entity, who: Entity, game: Game, stake: number, now: number): Out {
  const out = new Out();
  let a: number, b: number;
  if (game === "arm") {
    const pull = (p: Entity) => s.rng.die(20) + 2 * mod(p.stats?.str ?? 10) + (p.kind === "player" ? skillBonus(s, p, "athletics") : 0);
    [a, b] = [pull(me), pull(who)];
    for (const p of [me, who]) if (p.needs) { p.needs.energy = Math.max(0, (p.needs.energy ?? 100) - 3); s.touch(p); }
    for (const [p, won] of [[me, a > b], [who, b > a]] as const) if (p.kind === "player") practice(s, p, "athletics", now, out, won);
    out.room(`${capitalize(me.name)} and ${who.name} lock hands. ${Math.abs(a - b) <= 3 ? "Nothing moves for a long time. Somebody's elbow creaks." : "It's over almost before it starts."}`);
  } else if (game === "dice") {
    const roll = (p: Entity) => { const [x, y] = [s.rng.die(6), s.rng.die(6)]; out.room(`${capitalize(p.name)} rolls ${x} and ${y}.`); return x + y; };
    [a, b] = [roll(me), roll(who)];
  } else {
    const cut = (p: Entity) => { const n = s.rng.die(13) - 1; out.room(`${capitalize(p.name)} turns over the ${CARDS[n]}.`); return n; };
    [a, b] = [cut(me), cut(who)];
  }
  if (a === b) return out.room(game === "arm" ? "Neither will give. They let go at the same moment, and shake out their hands." : "Dead even. Nobody pays.");
  const [win, lose] = a > b ? [me, who] : [who, me];
  // Nothing changes hands unless the loser really had it.
  const paid = stake > 0 && s.consume(lose.id, "dollars", stake);
  if (paid) s.give(win, "dollars", now, stake);
  out.room(`${capitalize(win.name)} wins${paid ? `, and takes $${stake} off ${lose.name}` : ""}.`);
  return out.event({ type: "use", at: now, actor: win.id, target: lose.id, text: `${win.name} beat ${lose.name} at ${game === "arm" ? "arm wrestling" : game}`, data: { game, stake: paid ? stake : 0 } });
}

function skipStone(s: AreaState, me: Entity, now: number): Out | undefined {
  const water = (s.area.scenery ?? []).find((x) => !x.talk?.length && /\b(river|willamette|columbia|creek|ponds?|lakes?|lagoon|slough|reservoir|pools?)\b/i.test(`${x.name} ${x.keywords.join(" ")}`));
  if (!water) return new Out().to(me.id, "It wants flat water. This is not that.");
  const n = Math.max(0, Math.floor((s.rng.die(20) + mod(me.stats?.agi ?? 10) + skillBonus(s, me, "athletics") - 3) / 2));
  const best = traceOf(s, "stones", "skipped", now);
  const word = `${n} skip${n === 1 ? "" : "s"}`;
  const out = new Out();
  if (n < 1) return out.to(me.id, "Plop.").room(`${me.name} throws a stone into the water. Plop.`, me.id);
  if (n > (best?.n ?? 2)) {
    const beaten = best?.n ? `, past ${best.by === me.name ? "your own" : `${best.by}'s`} ${best.n}` : "";
    leaveTrace(s, "stones", "skipped", { at: now, until: now + PASTIMES.recordDays * 24 * HOUR, n, by: me.name, note: `Somebody has scratched into the stone by the water: ${me.name.toUpperCase()}, ${n}.` });
    return out.to(me.id, `You pick a flat one, and flick. ${capitalize(word)}${beaten}. You scratch it into the stone, so people know.`).room(`${me.name} skips a stone across the water: ${word}${best?.n ? ", a new best" : ""}!`, me.id);
  }
  return out.to(me.id, `You pick a flat one, and flick. ${capitalize(word)}.`).room(`${me.name} skips a stone across the water: ${word}.`, me.id);
}

function catchRain(s: AreaState, me: Entity, now: number, sky?: string): Out {
  if (!sky || !["rain", "storm", "drizzle"].includes(sky)) return new Out().to(me.id, "You hold out your hands to a dry sky.");
  if (sky === "drizzle") return new Out().to(me.id, "You stand there with your mouth open until you feel silly. It's barely spitting.");
  if (traceOf(s, "sky", "caught", now)) return new Out().to(me.id, "Every awning's edge has something under it already, filling a drop at a time.");
  leaveTrace(s, "sky", "caught", { at: now, until: now + PASTIMES.rainMinutes * 60_000 });
  const out = new Out().to(me.id, "You prop an old bottle under a gutter's broken lip, and wait, and get wet. It fills.").room(`${me.name} stands under a gutter, catching rain.`, me.id);
  offerLoot(s, me, [s.spawn("water_bottle", { area: s.area.id }, now)], out, "Caught");
  return out;
}

function snowball(s: AreaState, me: Entity, q: string, now: number, sky?: string): Out {
  if (sky !== "snow") return new Out().to(me.id, "You'd need snow.");
  const who = s.find(q, s.here().filter((e) => e.id !== me.id && (e.kind === "player" ? e.player?.online : e.kind === "npc") && isAlive(e) && canSee(s, me, e, now)));
  if (!who) return new Out().to(me.id, "Your snowball sails off into the white.").room(`${me.name} throws a snowball at nothing.`, me.id);
  const hit = s.rng.die(20) + mod(me.stats?.agi ?? 10) >= 8 + mod(who.stats?.agi ?? 10);
  const out = new Out().to(me.id, hit ? `Smack. Right in the ear.` : `It goes past ${who.name} and bursts on a wall.`)
    .to(who.id, hit ? `A snowball from ${me.name} gets you right in the ear.` : `A snowball from ${me.name} goes past your nose.`)
    .room(`${me.name} throws a snowball at ${who.name}${hit ? ". Smack" : ", and misses"}.`, me.id, who.id);
  if (hit && who.kind === "npc" && isAwake(who, now) && moralsOf(who) !== "feral" && who.npc?.temper !== "aggressive" && !who.conditions?.bound) {
    out.room(`${capitalize(who.name)} ${varyLine(s, who, "snowball", ["stoops, packs one very carefully, and gets you back.", "wipes snow off slowly. The corner of a smile gets out.", 'says, "Oh, it\'s like that, is it?"'])}`);
  }
  return out;
}

function snowman(s: AreaState, me: Entity, now: number, sky?: string): Out {
  if (sky !== "snow") return new Out().to(me.id, "Out of what?");
  if (traceOf(s, "snow", "man", now)) return new Out().to(me.id, "You give the one that's here a better nose.");
  if ((me.needs?.energy ?? 100) < 5) return new Out().to(me.id, "You haven't the strength for that right now.");
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - 4);
  s.touch(me);
  leaveTrace(s, "snow", "man", { at: now, until: now + PASTIMES.snowmanHours * HOUR, by: me.name, note: "A snowman stands here, with bottle-cap eyes, looking pleased about something." });
  return new Out().to(me.id, "Three balls, two bottle caps, a stick for each arm. You step back. It looks like someone you knew.").room(`${me.name} builds a snowman.`, me.id);
}


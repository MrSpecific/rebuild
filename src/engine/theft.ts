/**
 * Stealing: picking pockets, lifting a trader's wares, and what comes of it.
 *
 * One roll decides it: the thief's d20 + agility + Sleight of Hand against how watchful the mark is
 * and how awkward the thing is to lift. There are three ways it goes: you get it, you come away with
 * nothing and nobody the wiser, or you're caught. Being unseen (stealth.ts) helps a lot, and so
 * does a friend holding the mark's attention ('distract'), which one person can't do alone.
 *
 * Anyone else watching gets their own look at a clean theft, and may say what they saw.
 * Being caught costs the mark's good opinion and your name (reputation.ts); they won't deal with
 * you for a day unless you give the thing back, or something worth as much.
 *
 * Other players can only be stolen from under the same rules as fighting them: both have opted into
 * PvP, not on safe ground, never in your own party. Even then it's one small thing or a little
 * money, not again for a while, and never anything worn or in hand. Company makes them harder marks.
 */
import { currencyOfTemplate, fmt } from "./currencies";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { onBought, onSold, stockOf } from "./economy";
import { conditions } from "./conditions";
import { around, t as mk } from "./markup";
import { feel } from "./minds";
import { varyLine } from "./narration";
import { practice, skillPower } from "./progression";
import { caughtStealing, forgiveTheft, heldAgainst, moralsOf, responseOf, remember } from "./relationships";
import { recordDeed } from "./reputation";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { canSee, reveal } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import type { Entity } from "./types";

export const THEFT = {
  /** What the mark's side starts from, before their wits, perception and wariness. */
  base: 10,
  energy: 2,
  /** What it takes to settle a picked pocket (item value; a dollar is 0.2). Wares cost what they're worth. */
  amends: 5,
  /** Help for the thief. */
  unseen: 5, distracted: 5, asleep: 6,
  /** Going for one particular thing, rather than whatever comes to hand. */
  particular: 2,
  /** Missing by more than this is being caught. */
  fumble: 4,
  /** Someone else has to beat the thief's roll by this much to have noticed. */
  witness: 3,
  /** Each recent attempt makes a mark this much harder; one is forgotten every few game hours. */
  wary: 3, waryHours: 3, waryMax: 5,
  /** Nothing heavier comes out of a pocket or off a stall unnoticed (kg), nor worth more out of a pocket. */
  maxWeight: 3, pocketWeight: 2, pocketValue: 30,
  /** A stall's better goods are kept closer: +1 for this much value, up to a limit. */
  valueStep: 5, valueMax: 14,
  /** How often people have something new in their pockets (game hours). */
  pocketHours: 48,
  distractMinutes: 8, distractRetryMinutes: 2,
  /** Between players: hours before the same person can be stolen from again, and the most money taken. */
  playerHours: 12, playerMoneyShare: 0.1, playerMoneyMax: 20,
  /** Each of the mark's party standing with them. */
  company: 3,
  /** Game minutes before another player finds something gone. */
  missedMinutes: 10,
  /** How long goods are recognised as stolen. */
  hotHours: 14 * 24,
};

const PEOPLE = ["raider", "survivor", "trader", "guard"];
/** Odds and ends for people whose template doesn't say what they carry. */
const POCKETS = ["matches", "crackers", "rag", "marker", "aspirin", "battery_cells", "paper", "trail_mix"];

type Stolen = { from: string; name: string; at: number };
/** Something an NPC thief lifted from a player: one thing by id, or an amount of money. */
export interface Taken { from: string; name: string; template: string; at: number; id?: string; qty?: number }
/** A loss a player hasn't noticed yet, and who (and which way they went) if it was an NPC. */
interface Missed { at: number; what: string; who?: string; name?: string; dir?: string }
export const missing = (p: Entity) => (p.attrs?.missed as Missed[] | undefined) ?? [];
const stolenFrom = (i: Entity) => i.attrs?.stolen as Stolen | undefined;
const say = (me: Entity, text: string) => new Out().to(me.id, text);
export const mindedPerson = (e: Entity) => !!e.npc && (PEOPLE.includes(e.npc.role ?? "") || !!e.npc.talk?.length);

function wariness(npc: Entity, now: number): number {
  const w = npc.attrs?.wary as { n: number; at: number } | undefined;
  return w ? Math.max(0, w.n - Math.floor((now - w.at) / (THEFT.waryHours * HOUR))) : 0;
}

function alarm(s: AreaState, npc: Entity, now: number, by: number): void {
  (npc.attrs ??= {}).wary = { n: Math.min(THEFT.waryMax, wariness(npc, now) + by), at: now };
  s.touch(npc);
}

/** Whoever is holding this person's attention, unless it's the thief. */
function distractedBy(s: AreaState, mark: Entity, thief: Entity, now: number): Entity | undefined {
  const d = mark.attrs?.distracted as { by: string; until: number } | undefined;
  if (!d || d.until <= now || d.by === thief.id) return undefined;
  const who = s.get(d.by);
  return who?.loc.area === s.area.id && isAwake(who, now) ? who : undefined;
}

/** What this NPC still has of what they stole from players. */
export function holdings(s: AreaState, npc: Entity): { taken: Taken; item: Entity; qty?: number }[] {
  return ((npc.attrs?.took as Taken[] | undefined) ?? []).flatMap((taken) => {
    const item = taken.id ? s.get(taken.id) : s.held(npc.id).find((i) => i.template === taken.template);
    if (!item || item.loc.in !== npc.id) return [];
    return [{ taken, item, ...(taken.qty !== undefined ? { qty: Math.min(taken.qty, item.item?.qty ?? 0) } : {}) }];
  });
}

/** Something of this player's has found its way back to them. */
export function regained(s: AreaState, p: Entity, item: Entity): boolean {
  if (stolenFrom(item)?.from !== p.id) return false;
  delete item.attrs!.stolen;
  const lost = (p.attrs?.lost as Taken[] | undefined)?.filter((x) => x.id !== item.id);
  if (lost?.length) p.attrs!.lost = lost;
  else delete p.attrs?.lost;
  s.touch(item);
  s.touch(p);
  return true;
}

/** A successful physical pickup, not a pocket roll. An unconscious victim cannot identify an unseen thief. */
export function lootedPerson(s: AreaState, me: Entity, mark: Entity, item: Entity, now: number, out: Out): void {
  if (!isAlive(mark) || !mindedPerson(mark) || mark.npc?.owner === me.name) return;
  const goods = [item, ...s.held(item.id)].filter(i => !regained(s, me, i));
  if (!goods.length) return;
  for (const i of goods) {
    (i.attrs ??= {}).stolen ??= { from: mark.id, name: mark.name, at: now } satisfies Stolen;
    s.touch(i);
  }
  const worth = goods.reduce((n, i) => n + (i.item?.value ?? 0) * (i.item?.qty ?? 1), 0);
  const already = out.events.some(e => e.data?.theft && e.data?.victim === mark.id);
  if (!already) {
    if (isAwake(mark, now) && canSee(s, mark, me, now)) caughtStealing(s, mark, me, now, worth);
    else {
      const observers = s.here().filter(w => w.id !== me.id && w.id !== mark.id && isAlive(w) && isAwake(w, now)
        && w.conditions?.resting !== "sleep" && !w.conditions?.bound && canSee(s, w, me, now) && canSee(s, w, mark, now)
        && (w.player?.online || mindedPerson(w)));
      for (const w of observers) {
        if (w.player) out.to(w.id, `You see ${me.name} take ${item.name} from ${mark.name}.`);
        else if (["peaceful", "honorable"].includes(moralsOf(w))) {
          remember(s, w, me, now, "saw", `Saw ${me.name} take belongings from the helpless ${mark.name}`, -10);
          out.to(me.id, `${capitalize(w.name)} notices you taking ${mark.name}'s belongings.`);
        }
      }
      if (observers.some(w => w.npc && ["peaceful", "honorable"].includes(moralsOf(w))) && moralsOf(mark) !== "ruthless") {
        recordDeed(s, me, "theft", `were seen taking belongings from ${mark.name}`, -8, now, false);
      }
    }
  }
  out.event({ type: "take", at: now, actor: me.id, target: item.id, text: `${me.name} stole ${item.name} from ${mark.name}`,
    data: { theft: true, victim: mark.id, template: item.template, mark: mark.template, credit: [me.id] } });
}

/** Things that could be slipped away from someone: not worn, not in hand, not big. */
export function pickable(s: AreaState, mark: Entity): Entity[] {
  const worn = new Set([mark.equipment?.weapon, mark.equipment?.offhand, mark.equipment?.armor, ...Object.values(mark.equipment?.gear ?? {})]);
  return s.contents(mark.id).filter((i) => i.kind === "item" && !i.fixed && !worn.has(i.id) && !s.contents(i.id).length
    && (i.item?.weight ?? 0) <= THEFT.pocketWeight && (i.item?.value ?? 0) <= THEFT.pocketValue);
}

/** Now and then there's something new in people's pockets. */
export function fillPockets(s: AreaState, npc: Entity, now: number): void {
  const at = npc.attrs?.pocketsAt as number | undefined;
  if (at !== undefined && now - at < THEFT.pocketHours * HOUR) return;
  (npc.attrs ??= {}).pocketsAt = now;
  s.give(npc, "dollars", now, 1 + s.rng.die(6));
  const loot = (npc.npc?.loot ?? TEMPLATES[npc.template ?? ""]?.npc?.loot ?? POCKETS)
    .filter((id) => (TEMPLATES[id]?.item?.weight ?? 9) <= 1 && (TEMPLATES[id]?.item?.value ?? 99) <= THEFT.pocketValue / 2);
  const pick = s.rng.pick(loot);
  if (pick) s.give(npc, pick, now);
  s.touch(npc);
}

/** Why another player can't be stolen from, if they can't. */
export function playerProblem(s: AreaState, me: Entity, mark: Entity, now: number): string | undefined {
  if (s.area.safe) return "This is a safe place. Not from each other, not here.";
  if (!me.player?.pvp) return "You haven't opted into PvP, and stealing from other players counts.";
  if (!mark.player?.pvp) return `${mark.name} hasn't opted into PvP.`;
  if (me.player.group && me.player.group === mark.player.group) return "They're in your group!";
  if (!isAwake(mark, now)) return `${mark.name} is down. Even you have limits.`;
  const last = mark.attrs?.robbedAt as number | undefined;
  if (last !== undefined && now - last < THEFT.playerHours * HOUR) return `${mark.name} is keeping a hand on everything they own.`;
  return undefined;
}

interface Roll { total: number; dc: number; helper?: Entity }

function rollFor(s: AreaState, me: Entity, mark: Entity, now: number, extra: number): Roll {
  const helper = distractedBy(s, mark, me, now);
  const total = s.rng.die(20) + mod((me.stats?.agi ?? 10) + statusMod(me, "agi", now)) + skillPower(s, me, "sleight")
    + (canSee(s, mark, me, now) ? 0 : THEFT.unseen) - conditions(s, now).sight
    + (helper ? THEFT.distracted : 0) + (mark.conditions?.resting === "sleep" ? THEFT.asleep : 0);
  const company = mark.kind === "player" ? s.groupmatesHere(mark).length * THEFT.company : 0;
  const dc = THEFT.base + mod((mark.stats?.wits ?? 10) + statusMod(mark, "wits", now)) + skillPower(s, mark, "perception")
    + (mark.npc ? wariness(mark, now) * THEFT.wary : 0) + company + extra;
  return { total, dc, helper };
}

/** Everyone else who could have seen it. Raiders don't tell. */
function witnesses(s: AreaState, me: Entity, mark: Entity, roll: Roll, what: string, worth: number, now: number, out: Out): void {
  let told = false;
  for (const w of s.here()) {
    if (w.id === me.id || w.id === mark.id || w.id === roll.helper?.id || !w.stats || !isAlive(w) || !isAwake(w, now) || w.conditions?.resting === "sleep" || !canSee(s, w, me, now)) continue;
    if (w.kind === "player" ? !w.player?.online : !mindedPerson(w) || distractedBy(s, w, me, now)) continue;
    const friend = w.kind === "player" && !!me.player?.group && w.player?.group === me.player.group;
    const saw = friend || s.rng.die(20) + mod(w.stats.wits) + skillPower(s, w, "perception") >= roll.total + THEFT.witness;
    if (!saw) continue;
    if (w.kind === "player") out.to(w.id, `You see ${me.name} lift ${what} from ${mark.name}.`);
    else if (!told && mark.npc && ["peaceful", "honorable"].includes(moralsOf(w)) && moralsOf(mark) !== "ruthless" && w.attrs?.target !== me.id) {
      told = true;
      out.room(`${capitalize(w.name)} ${varyLine(s, w, "theft-told", ["points at", "calls out and points at", "catches the eye of someone nearby and nods toward"])} ${me.name}. "I saw that. That was ${/^[A-Z]/.test(mark.name) ? `${mark.name}'s` : "theirs"}."`);
      caughtStealing(s, mark, me, now, worth);
      alarm(s, mark, now, 1);
    }
  }
}

function caught(s: AreaState, me: Entity, mark: Entity, now: number, worth: number, out: Out): Out {
  reveal(s, me);
  if (mark.kind === "player") {
    return out.to(me.id, mk("bad", `${mark.name}'s hand closes on your wrist.`))
      .to(mark.id, mk("bad", `You catch ${me.name} with a hand in your things!`))
      .room(`${mark.name} catches ${me.name} stealing.`, me.id, mark.id);
  }
  // Nobody holds it against you when it was yours to begin with.
  if (holdings(s, mark).some((h) => h.taken.from === me.id)) {
    return out.to(me.id, `${capitalize(mark.name)} slaps your hand away. "Do you mind?" Which is rich.`);
  }
  caughtStealing(s, mark, me, now, worth);
  alarm(s, mark, now, 2);
  feel(s, mark, -15, `robbed by ${me.name}`, now);
  if (mark.conditions?.resting) delete mark.conditions.resting;
  out.to(me.id, mk("bad", `${capitalize(mark.name)} ${varyLine(s, mark, "theft-caught", ["catches your wrist.", "turns round at exactly the wrong moment.", "looks down at your hand, and then up at you."])}`));
  out.room(`${capitalize(mark.name)} catches ${me.name} stealing!`, me.id);
  const response = responseOf(mark);
  if (!s.area.safe && (response === "retaliate" || response === "lethal") && mark.npc?.role !== "trader") {
    (mark.attrs ??= {}).target = me.id;
    out.room(`${capitalize(mark.name)} means to have it out of ${me.name}'s hide.`);
  } else out.room(`${capitalize(mark.name)}: "${varyLine(s, mark, "theft-said", ["Thief!", "Hands where I can see them.", "Get away from my things."])}"`);
  return out;
}

function begin(s: AreaState, me: Entity): string | undefined {
  if (s.here().some((e) => e.npc && e.attrs?.target === me.id && isAlive(e) && isAwake(e, s.now) && !e.conditions?.bound)) return "Not with a fight on.";
  if ((me.needs?.energy ?? 100) < THEFT.energy) return "Your hands are shaking. Rest first.";
  if (me.needs) me.needs.energy = Math.max(0, (me.needs.energy ?? 100) - THEFT.energy);
  if (me.conditions?.resting) delete me.conditions.resting;
  s.touch(me);
  return undefined;
}

const NOTHING = ["They shift their weight. You let it go, and nobody's any the wiser.", "Your fingers find cloth, then more cloth. Not this time.", "They half turn. You study the sky until they turn back."];

/** Shared by pockets and stalls. Returns the roll when it came off. */
function attempt(s: AreaState, me: Entity, mark: Entity, now: number, extra: number, worth: number, out: Out): Roll | undefined {
  const roll = rollFor(s, me, mark, now, extra);
  const ok = roll.total >= roll.dc;
  practice(s, me, "sleight", now, out, ok);
  if (ok) {
    if (mark.npc) alarm(s, mark, now, 1);
    return roll;
  }
  if (roll.dc - roll.total > THEFT.fumble) caught(s, me, mark, now, worth, out);
  else {
    if (mark.npc) alarm(s, mark, now, 1);
    out.to(me.id, varyLine(s, me, "theft-nothing", NOTHING));
  }
  return undefined;
}

/** 'steal from raider', 'steal knife from raider'. */
export function pickPocket(s: AreaState, me: Entity, mark: Entity, what: string, now: number): Out {
  if (mark.id === me.id) return say(me, "You pat your own pockets. Everything's there.");
  if (!isAlive(mark)) return say(me, "They won't miss it. Just take it.");
  if (mark.npc && !mindedPerson(mark)) return say(me, `${capitalize(mark.name)} owns nothing you could carry off.`);
  if (mark.npc?.owner) return say(me, `${capitalize(mark.name)} owns nothing you could carry off.`);
  const player = mark.kind === "player";
  const problem = player ? playerProblem(s, me, mark, now) : undefined;
  if (problem) return say(me, problem);
  const inHand = what ? s.find(what, [mark.equipment?.weapon, mark.equipment?.offhand, mark.equipment?.armor].map((id) => s.get(id)).filter((x): x is Entity => !!x)) : undefined;
  if (inHand && !s.find(what, pickable(s, mark))) return say(me, `${capitalize(mark.name)} would notice losing ${inHand.name}.`);
  const no = begin(s, me);
  if (no) return say(me, no);
  if (player) {
    me.player!.hostileUntil = now + s.config.pvp.hostileMinutes * MINUTE;
    (mark.attrs ??= {}).robbedAt = now;
    s.touch(mark);
  } else fillPockets(s, mark, now);
  const pool = pickable(s, mark);
  const out = new Out();
  const roll = attempt(s, me, mark, now, what ? THEFT.particular : 0, THEFT.amends, out);
  if (!roll) return out;
  const mine = pool.filter((i) => stolenFrom(i)?.from === me.id);
  const item = what ? s.find(what, pool) : mine[0] ?? s.rng.pick(pool);
  if (!item) return out.to(me.id, what ? `You go through every pocket. No ${what}.` : "Empty pockets. They're worse off than you are.");
  // Part of a stack, all of anything else.
  const have = item.item?.qty;
  const money = currencyOfTemplate(item.template);
  let qty = have;
  if (have !== undefined) {
    qty = Math.max(1, Math.ceil(have / 2));
    if (player) qty = money ? Math.min(THEFT.playerMoneyMax, Math.max(1, Math.floor(have * THEFT.playerMoneyShare))) : Math.min(5, qty);
  }
  if (stolenFrom(item)?.from === me.id) {
    item.loc = { in: me.id };
    regained(s, me, item);
    return out.to(me.id, mk("good", `Your own ${item.name.replace(/^(?:a|an|the|some) /, "")}, back where it belongs. They haven't noticed.`));
  }
  const label = money && qty ? fmt(money.id, qty) : qty !== undefined && qty > 1 ? `${qty} ${item.name}` : item.name;
  if (qty !== undefined && item.template) {
    s.consumeItem(mark.id, item, qty);
    s.give(me, item.template, now, qty);
  } else {
    item.loc = { in: me.id };
    (item.attrs ??= {}).stolen = { from: mark.id, name: mark.name, at: now } satisfies Stolen;
    s.touch(item);
  }
  if (player) (((mark.attrs ??= {}).missed ??= []) as Missed[]).push({ at: now + THEFT.missedMinutes * MINUTE, what: label });
  return finish(s, me, mark, roll, label, item.template, THEFT.amends, now, out);
}

/** 'steal rope' at a stall. */
export function shoplift(s: AreaState, me: Entity, trader: Entity, id: string, now: number): Out {
  const ware = TEMPLATES[id]!;
  const weight = ware.item?.weight ?? 0, value = ware.item?.value ?? 0;
  if (stockOf(s, trader, id) < 1) return say(me, `${capitalize(trader.name)} is out of ${ware.name}.`);
  if (weight > THEFT.maxWeight) return say(me, `There's no quiet way to walk off with ${ware.name}.`);
  const no = begin(s, me);
  if (no) return say(me, no);
  const out = new Out();
  const roll = attempt(s, me, trader, now, Math.min(THEFT.valueMax, Math.floor(value / THEFT.valueStep)) + Math.floor(weight), value, out);
  if (!roll) return out;
  onBought(s, trader, id);
  const it = s.give(me, id, now);
  if (it.item?.qty === undefined) {
    (it.attrs ??= {}).stolen = { from: trader.id, name: trader.name, at: now } satisfies Stolen;
    s.touch(it);
  }
  return finish(s, me, trader, roll, ware.name, id, value, now, out);
}

function finish(s: AreaState, me: Entity, mark: Entity, roll: Roll, label: string, template: string | undefined, worth: number, now: number, out: Out): Out {
  out.to(me.id, mk("good", `${varyLine(s, me, "theft-got", ["Light fingers, a slow breath, and you have", "You brush past, and come away with", "Nobody looks round. You have"])} ${label}.`));
  if (roll.helper) out.to(roll.helper.id, `Over ${mark.name}'s shoulder, you see ${me.name} pocket ${label}.`);
  witnesses(s, me, mark, roll, label, worth, now, out);
  return out.event({ type: "take", at: now, actor: me.id, target: mark.id, text: `${me.name} stole ${label} from ${mark.name}`, data: { theft: true, template, mark: mark.npc ? mark.template : undefined, credit: [me.id, ...(roll.helper ? [roll.helper.id] : [])] } });
}

/** 'distract trader': hold someone's attention while somebody else gets on with it. */
export function distract(s: AreaState, me: Entity, mark: Entity, now: number): Out {
  if (!mindedPerson(mark)) return say(me, `${capitalize(mark.name)} pays you no attention.`);
  if (!isAlive(mark) || !isAwake(mark, now) || mark.conditions?.resting === "sleep") return say(me, `${capitalize(mark.name)} isn't paying attention to anything.`);
  if (mark.attrs?.target) return say(me, `${capitalize(mark.name)} has other things on their mind.`);
  if (heldAgainst(mark, me, now)) return say(me, `${capitalize(mark.name)} doesn't take their eyes off your hands.`);
  const last = me.attrs?.distractAt as number | undefined;
  if (last !== undefined && now - last < THEFT.distractRetryMinutes * MINUTE) return say(me, "Think of something better to say first.");
  (me.attrs ??= {}).distractAt = now;
  s.touch(me);
  reveal(s, me);
  const out = new Out();
  const held = s.rng.die(20) + mod(me.stats?.wits ?? 10) + skillPower(s, me, "persuasion") >= 7 + mod(mark.stats?.wits ?? 10) + wariness(mark, now);
  practice(s, me, "persuasion", now, out, held);
  if (!held) {
    return out.to(me.id, `${capitalize(mark.name)} ${varyLine(s, mark, "distract-no", ["nods along, and keeps looking past you.", "says, \"Uh-huh,\" and goes on watching everything."])}`)
      .room(`${me.name} tries to get ${mark.name} talking.`, me.id);
  }
  (mark.attrs ??= {}).distracted = { by: me.id, until: now + THEFT.distractMinutes * MINUTE };
  s.touch(mark);
  return out.to(me.id, varyLine(s, me, "distract", ["You start on a long story with a dog in it. They're hooked.", "You ask about the old days. That'll keep them going a while.", "You drop something, swear, and make a great performance of picking it up."]))
    .room(`${me.name} has ${mark.name}'s full attention.`, me.id);
}

/** Selling someone their own property. Undefined when they don't recognise it. */
export function recognised(s: AreaState, me: Entity, trader: Entity, item: Entity, now: number): Out | undefined {
  const st = stolenFrom(item);
  if (!st || trader.attrs?.fence || st.from !== trader.id || now - st.at > THEFT.hotHours * HOUR) return undefined;
  s.unequipIfNeeded(me.id, item.id);
  s.remove(item.id);
  onSold(s, trader, item.template ?? "");
  caughtStealing(s, trader, me, now, 0);
  alarm(s, trader, now, 2);
  return new Out().to(me.id, `${capitalize(trader.name)} turns ${item.name} over, and over again. "This is mine." It goes back where it came from.`)
    .room(`${capitalize(trader.name)} takes ${item.name} back from ${me.name}. "This is mine."`, me.id);
}

/** Something handed to a person it was stolen from, or worth what they lost, settles it. Call before the item changes hands. */
export function makeAmends(s: AreaState, me: Entity, npc: Entity, item: Entity, qty: number, now: number): Out {
  const out = new Out();
  if (!npc.npc) return out;
  const theirs = stolenFrom(item)?.from === npc.id;
  if (theirs) { delete item.attrs!.stolen; s.touch(item); }
  const owed = heldAgainst(npc, me, now);
  if (owed === undefined) return theirs ? out.to(me.id, `${capitalize(npc.name)} looks at it. "I wondered where that went."`) : out;
  if (!theirs && (item.item?.value ?? 0) * qty < Math.max(1, owed)) return out;
  forgiveTheft(s, npc, me, now);
  return out.to(me.id, `${capitalize(npc.name)} looks at it for a while, then at you. "All right. We'll say no more about it."`);
}

function suspicion(s: AreaState, m: Missed): string {
  if (!m.name) return "";
  const who = m.name.replace(/^an? /, "the ");
  if (m.who && s.get(m.who)?.loc.area === s.area.id) return ` And ${who} is standing very close.`;
  return ` You think of ${who}${m.dir ? `, who went ${mk("dir", m.dir)}` : ""}.`;
}

/** Players find out, a little later, that something has gone. */
export function noticeLosses(s: AreaState, now: number): Out {
  const out = new Out();
  for (const p of s.onlinePlayers()) {
    const missed = missing(p);
    const due = missed.filter((m) => m.at <= now);
    if (!due.length || !isAwake(p, now)) continue;
    const left = missed.filter((m) => m.at > now);
    if (left.length) p.attrs!.missed = left;
    else delete p.attrs!.missed;
    s.touch(p);
    for (const m of due) out.to(p.id, around("warn", `You reach for ${m.what.startsWith("$") ? "your money" : m.what}. ${m.what.startsWith("$") ? `You're ${m.what} short.` : "It's gone."} Somebody has been in your things.${suspicion(s, m)}`));
  }
  return out;
}


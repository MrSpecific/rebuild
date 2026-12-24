/**
 * NPC thieves: people who'd rather have your things than a fight (template `attrs.thief`).
 *
 * It's meant to be a nuisance with a story in it, never a disaster. A thief first drifts closer, in
 * plain sight; look at them or speak to them in that time and they think better of it. Then it's their Sleight of
 * Hand against your wits and Perception, with every companion beside you counting on your side. If
 * they miss, you always notice. If they don't, it's one small thing or a few dollars, you find out
 * within minutes, and they've only gone next door. Confront them, steal it back, or knock them down.
 * What nobody recovers turns up at a fence, who will sell it back.
 *
 * They leave alone: safe places, newcomers, anyone idle, fighting or down, and food, drink, medicine,
 * lights, bags, special finds and whatever a job needs.
 */
import { barrierOn, mayPass } from "./building";
import { can } from "./capabilities";
import { conditions } from "./conditions";
import { fmt } from "./currencies";
import { HOUR, MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { priceFor } from "./economy";
import { idleSince } from "./idle";
import { exitsFor, feel, sendAway } from "./minds";
import { t as mk } from "./markup";
import { varyLine } from "./narration";
import { levelFor, practice, skillPower } from "./progression";
import { questLog } from "./quests";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { canSee, reveal } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import { holdings, missing, pickable, regained, type Taken } from "./theft";
import type { Entity } from "./types";

export const THIEVES = {
  /** Chance each tick that a thief with someone worth robbing starts to move in. */
  chance: 0.15,
  /** Game minutes between drifting closer and trying it: the time you have to notice. */
  eyeMinutes: 3,
  /** What a thief rolls against, before your wits, Perception and company. */
  base: 12, company: 3,
  /** Game hours before the same player is a mark again, and before the same thief tries anyone. */
  markHours: 48, restHours: 6,
  minLevel: 2,
  /** One small thing worth this much, or this share of your dollars up to the limit. */
  minValue: 2, maxValue: 15, moneyShare: 0.1, moneyMax: 10, moneyFloor: 20,
  /** They leave after this long, you find out after that. Then they stay where they went. */
  leaveMinutes: 3, noticeMinutes: 5, layLowHours: 3,
  /** After this long it's been sold on. */
  sellHours: 48,
  /** Confronting them: what you roll against, with your strength or wits, company and a weapon in hand. */
  nerve: 8, armed: 2,
  /** What a fence asks for your own things back, as a share of the usual price. */
  buyBack: 0.5,
};

interface Eyeing { who: string; at: number }
const isThief = (e: Entity) => e.kind === "npc" && !!e.attrs?.thief;

function free(s: AreaState, npc: Entity, now: number): boolean {
  return isAlive(npc) && isAwake(npc, now) && !npc.conditions?.bound && !npc.attrs?.target && npc.npc?.mind?.goal?.kind !== "flee"
    && !s.here().some((e) => e.attrs?.target === npc.id && isAlive(e));
}

/** Small, ordinary things a person can do without. */
function wanted(s: AreaState, p: Entity): Entity[] {
  const needed = new Set(Object.entries(questLog(p)).flatMap(([id, prog]) => prog.done ? [] : (s.quests[id]?.objectives ?? []).flatMap((o) => o.type === "collect" ? [o.template] : [])));
  return pickable(s, p).filter((i) => i.item?.qty === undefined && !i.food && !i.medicine && !i.portions && !i.lamp && !i.radio && !i.container && !i.quality && !i.attrs?.heals && !can(i, "light")
    && (i.item?.value ?? 0) >= THIEVES.minValue && (i.item?.value ?? 0) <= THIEVES.maxValue
    && i.name === TEMPLATES[i.template ?? ""]?.name && !needed.has(i.template!));
}

const dollars = (s: AreaState, p: Entity) => s.held(p.id).find((i) => i.template === "dollars" && (i.item?.qty ?? 0) >= THIEVES.moneyFloor);

function robbable(s: AreaState, npc: Entity, p: Entity, now: number): boolean {
  const last = p.attrs?.pickedAt as number | undefined;
  return p.loc.area === s.area.id && !!p.player?.online && isAlive(p) && isAwake(p, now) && !p.conditions?.bound && p.conditions?.resting !== "sleep"
    && levelFor(s, p.player.xp) >= THIEVES.minLevel && idleSince(s, p, now) === undefined && canSee(s, npc, p, now)
    && !s.here().some((e) => e.npc && e.attrs?.target === p.id && isAlive(e))
    && (last === undefined || now - last >= THIEVES.markHours * HOUR) && (wanted(s, p).length > 0 || !!dollars(s, p));
}

/** What a thief has had too long is sold, and the money spent. */
export function sellOn(s: AreaState, now: number): void {
  for (const npc of s.here()) {
    const took = npc.attrs?.took as Taken[] | undefined;
    if (!took?.some((x) => now - x.at >= THIEVES.sellHours * HOUR)) continue;
    for (const { taken, item, qty } of holdings(s, npc)) {
      if (now - taken.at < THIEVES.sellHours * HOUR) continue;
      if (qty !== undefined) s.consumeItem(npc.id, item, qty);
      else s.remove(item.id);
    }
    npc.attrs!.sold = [...((npc.attrs!.sold as string[] | undefined) ?? []), ...took.filter((x) => now - x.at >= THIEVES.sellHours * HOUR).map((x) => x.from)].slice(-6);
    npc.attrs!.took = took.filter((x) => now - x.at < THIEVES.sellHours * HOUR);
    s.touch(npc);
  }
}

/** Off by an ordinary way, somewhere they can be followed if there is one. */
function slipAway(s: AreaState, npc: Entity, now: number): Out {
  const open = exitsFor(s, npc).filter((x) => { const bar = barrierOn(s, x); return !bar || mayPass(s, npc, bar.b); });
  const near = open.filter((x) => !s.neighbourSafe[x.to]);
  const exit = s.rng.pick(near.length ? near : open);
  if (!exit) return new Out();
  const out = sendAway(s, npc, now, exit.dir);
  const went = out.transfers.find((x) => x.entity === npc.id);
  if (!went) return out;
  if (npc.npc?.mind) npc.npc.mind.goal = { kind: "idle", since: now, until: now + THIEVES.layLowHours * HOUR };
  for (const p of s.onlinePlayers()) for (const m of missing(p)) if (m.who === npc.id) { m.dir = exit.dir; s.touch(p); }
  return out;
}

function leaveSoon(s: AreaState, npc: Entity, now: number, minutes: number): void {
  const attrs = (npc.attrs ??= {});
  delete attrs.eyeing;
  attrs.leaveAt = now + minutes * MINUTE;
  attrs.restUntil = now + THIEVES.restHours * HOUR;
  if (npc.npc?.mind) npc.npc.mind.goal = { kind: "idle", since: now, until: attrs.leaveAt as number };
  s.touch(npc);
}

/** Someone who's been noticed gives it up. True when they were up to something. */
export function catchEye(s: AreaState, me: Entity, npc: Entity, now: number): Out | undefined {
  const eyeing = npc.attrs?.eyeing as Eyeing | undefined;
  if (!eyeing || !free(s, npc, now)) return undefined;
  const mark = s.get(eyeing.who);
  if (mark?.player) { (mark.attrs ??= {}).pickedAt = now; s.touch(mark); }
  leaveSoon(s, npc, now, 1);
  return new Out().to(me.id, `${capitalize(npc.name)} ${varyLine(s, me, "thief-seen", ["meets your eye, and finds a reason to be further away.", "sees you looking, and puts both hands in their own pockets.", "smiles, a beat too late, and steps back."])}`);
}

function lift(s: AreaState, npc: Entity, p: Entity, now: number): Out {
  const out = new Out();
  (p.attrs ??= {}).pickedAt = now;
  s.touch(p);
  const total = s.rng.die(20) + mod((npc.stats?.agi ?? 10) + statusMod(npc, "agi", now)) + skillPower(s, npc, "sleight") - conditions(s, now).sight;
  const dc = THIEVES.base + mod((p.stats?.wits ?? 10) + statusMod(p, "wits", now)) + skillPower(s, p, "perception") + s.groupmatesHere(p).length * THIEVES.company;
  const noticed = total < dc;
  practice(s, p, "perception", now, out, noticed);
  if (noticed) {
    leaveSoon(s, npc, now, 1);
    // Whatever you do about it now, they started it.
    (npc.attrs!.tried ??= [] as string[]);
    npc.attrs!.tried = [...new Set([...(npc.attrs!.tried as string[]), p.id])].slice(-6);
    return out.to(p.id, mk("warn", `Fingers at your pocket. You turn, and ${npc.name} ${varyLine(s, p, "thief-caught", ["is suddenly very interested in the ground.", "snatches back an empty hand.", "is holding nothing, and looking sorry about it."])}`))
      .room(`${p.name} catches ${npc.name} reaching for their pocket.`, p.id);
  }
  const things = wanted(s, p), cash = dollars(s, p);
  const item = cash && (!things.length || s.rng.next() < 0.5) ? cash : s.rng.pick(things);
  if (!item) { leaveSoon(s, npc, now, 1); return out; }
  const money = item === cash;
  const qty = money ? Math.max(1, Math.min(THIEVES.moneyMax, Math.floor((item.item!.qty ?? 1) * THIEVES.moneyShare))) : undefined;
  const taken: Taken = { from: p.id, name: money ? fmt("dollars", qty!) : item.name, template: item.template!, at: now, ...(money ? { qty } : { id: item.id }) };
  if (money) { s.consumeItem(p.id, item, qty!); s.give(npc, "dollars", now, qty!); }
  else {
    item.loc = { in: npc.id };
    (item.attrs ??= {}).stolen = { from: p.id, name: p.name, at: now };
    s.touch(item);
    p.attrs!.lost = [...((p.attrs!.lost as Taken[] | undefined) ?? []), taken].slice(-5);
  }
  npc.attrs!.took = [...((npc.attrs!.took as Taken[] | undefined) ?? []), taken];
  p.attrs!.missed = [...missing(p), { at: now + THIEVES.noticeMinutes * MINUTE, what: taken.name, who: npc.id, name: npc.name }];
  leaveSoon(s, npc, now, THIEVES.leaveMinutes);
  return out.event({ type: "take", at: now, actor: npc.id, target: p.id, text: `${npc.name} stole ${taken.name} from ${p.name}`, data: { theft: true, template: item.template } });
}

/** Every thief here takes a turn, once a tick. */
export function thiefTurns(s: AreaState, now: number): Out {
  const out = new Out();
  sellOn(s, now);
  if (Number(s.worldFlags["npc:thieves"] ?? 1) <= 0) return out;
  for (const npc of s.here().filter(isThief)) {
    const attrs = npc.attrs!;
    if (!free(s, npc, now)) { if (attrs.eyeing) { delete attrs.eyeing; s.touch(npc); } continue; }
    if (attrs.leaveAt !== undefined) {
      if ((attrs.leaveAt as number) > now) continue;
      delete attrs.leaveAt;
      s.touch(npc);
      out.merge(slipAway(s, npc, now));
      continue;
    }
    if (s.area.safe || (attrs.restUntil as number ?? 0) > now) continue;
    const eyeing = attrs.eyeing as Eyeing | undefined;
    if (eyeing) {
      const mark = s.get(eyeing.who);
      if (!mark || !robbable(s, npc, mark, now)) { delete attrs.eyeing; s.touch(npc); continue; }
      if (now - eyeing.at < THIEVES.eyeMinutes * MINUTE) continue;
      out.merge(lift(s, npc, mark, now));
      continue;
    }
    const marks = s.onlinePlayers().filter((p) => robbable(s, npc, p, now));
    if (!marks.length || s.rng.next() >= THIEVES.chance) continue;
    const mark = s.rng.pick(marks)!;
    attrs.eyeing = { who: mark.id, at: now } satisfies Eyeing;
    if (npc.npc?.mind) npc.npc.mind.goal = { kind: "idle", since: now, until: now + 2 * THIEVES.eyeMinutes * MINUTE };
    s.touch(npc);
    reveal(s, npc);
    const line = varyLine(s, npc, "thief-near", ["drifts closer, looking everywhere but at", "finds something to read on the wall right behind", "steps in beside", "asks nobody in particular about the weather, a little too close to"]);
    out.to(mark.id, `${capitalize(npc.name)} ${line} you.`).room(`${capitalize(npc.name)} ${line} ${mark.name}.`, mark.id);
  }
  return out;
}

/** 'accuse stranger': have it out with someone about what they took. */
export function confront(s: AreaState, me: Entity, npc: Entity, now: number): Out {
  const out = new Out();
  const name = capitalize(npc.name);
  const seen = catchEye(s, me, npc, now);
  if (seen) return seen;
  sellOn(s, now);
  const mine = holdings(s, npc).filter((h) => h.taken.from === me.id);
  if (!mine.length) {
    if ((npc.attrs?.sold as string[] | undefined)?.includes(me.id)) return out.to(me.id, `${name} turns out their pockets. "Sold it. There's someone with a lamp, down in the tunnels under Old Town. They might still have it."`);
    feel(s, npc, -3, `accused by ${me.name}`, now);
    return out.to(me.id, `${name} ${varyLine(s, npc, "accused", ["spreads their hands. \"Search me. Actually, don't.\"", "looks at you as if you'd spat. \"I never touched a thing of yours.\"", "says, \"You've got the wrong person.\""])}`);
  }
  reveal(s, me);
  const total = s.rng.die(20) + Math.max(mod(me.stats?.str ?? 10), mod(me.stats?.wits ?? 10)) + s.groupmatesHere(me).length * THIEVES.company + (s.get(me.equipment?.weapon) ? THIEVES.armed : 0);
  if (total < THIEVES.nerve) {
    delete npc.attrs!.leaveAt;
    const gone = slipAway(s, npc, now);
    if (gone.transfers.length) return out.to(me.id, `${name} looks at you, looks at the way out, and runs.`).merge(gone);
  }
  const back: string[] = [];
  for (const { taken, item, qty } of mine) {
    if (qty !== undefined) { s.consumeItem(npc.id, item, qty); s.give(me, taken.template, now, qty); back.push(fmt("dollars", qty)); }
    else { item.loc = { in: me.id }; s.touch(item); regained(s, me, item); back.push(item.name); }
  }
  npc.attrs!.took = (npc.attrs!.took as Taken[]).filter((x) => x.from !== me.id);
  if (me.attrs?.missed) { me.attrs.missed = missing(me).filter((m) => m.who !== npc.id); if (!missing(me).length) delete me.attrs.missed; }
  s.touch(me);
  leaveSoon(s, npc, now, 1);
  const what = back.join(" and ");
  return out.to(me.id, mk("good", `${name} ${varyLine(s, npc, "thief-returns", ["sighs, and hands over", "says, \"Must have fallen in there,\" and gives you", "can't meet your eye. You get back"])} ${what}.`))
    .room(`${name} hands ${what} back to ${me.name}.`, me.id);
}

/** Have they got something of yours, that you know about? */
export function knownThief(s: AreaState, me: Entity, npc: Entity): boolean {
  return holdings(s, npc).some((h) => h.taken.from === me.id) && !missing(me).some((m) => m.who === npc.id);
}

// ---------- Getting it back from a fence ----------

export interface OwnGoods { taken: Taken; price: number }

/** Things stolen from this player that have made their way to a fence. */
export function ownGoods(s: AreaState, me: Entity, fence: Entity, now: number): OwnGoods[] {
  if (!fence.attrs?.fence) return [];
  return ((me.attrs?.lost as Taken[] | undefined) ?? [])
    .filter((x) => now - x.at >= THIEVES.sellHours * HOUR && TEMPLATES[x.template]?.item && !(x.id && s.get(x.id)))
    .map((taken) => ({ taken, price: Math.round(priceFor(s, fence, taken.template, "buy") * THIEVES.buyBack * 100) / 100 }));
}

export function boughtBack(s: AreaState, me: Entity, goods: OwnGoods, now: number): void {
  me.attrs!.lost = (me.attrs!.lost as Taken[]).filter((x) => x !== goods.taken);
  if (!(me.attrs!.lost as Taken[]).length) delete me.attrs!.lost;
  s.touch(me);
  s.give(me, goods.taken.template, now);
}

/**
 * Coercion: frightening somebody into giving way.
 *
 * 'threaten <someone>' for a little money, for one small thing, or to make them leave. It's the bigger
 * of strength and wits plus the skill, helped by friends beside you, a weapon in hand and a violent
 * name, against how brave they are, who's with them, and whether anyone keeps order here.
 *
 * It works, and it costs: they remember it, won't deal with you for a day unless you make good
 * (as with stealing, theft.ts), and people hear. Those who'd fight back do, when it fails. Each person
 * can be leaned on once a day. Someone already coming at you is the old stand-off (conversation.ts).
 * It only works on NPCs: what players say to each other is up to them.
 */
import { factionOf, wronged } from "./factions";
import { currencyOfTemplate, fmt } from "./currencies";
import { HOUR } from "./config";
import { TEMPLATES } from "./content";
import { parley } from "./conversation";
import { onBought, stockOf } from "./economy";
import { t as mk } from "./markup";
import { feel, profileOf, sendAway } from "./minds";
import { commonName } from "./naming";
import { varyLine } from "./narration";
import { practice, skillLevel } from "./progression";
import { heldAgainst, moralsOf, relationship, remember, responseOf, witnessed } from "./relationships";
import { deedsOf, recordDeed } from "./reputation";
import { mod } from "./rng";
import { statusMod } from "./statuses";
import { reveal } from "./stealth";
import { AreaState, Out, capitalize, isAlive, isAwake, matchTier } from "./state";
import { fillPockets, holdings, pickable, regained } from "./theft";
import type { Entity } from "./types";

export const COERCION = {
  dc: 9, bravery: 9, safe: 4, company: 2,
  friend: 2, armed: 2, feared: 3,
  /** Hours before the same person can be leaned on again. */
  every: 24,
  opinion: -20, failed: -10, deed: -6,
  moneyMax: 12, wareValue: 12, amends: 6,
};

const say = (me: Entity, text: string) => new Out().to(me.id, text);
const PEOPLE = ["raider", "survivor", "trader", "guard"];

/** 'raider for money', 'the scavenger to leave': who, and what's wanted. */
export function demand(args: string): { who: string; want: "money" | "leave" | "any" | "item"; item: string } {
  const q = args.trim().toLowerCase().replace(/[.!?]+$/, "");
  const m = /^(.+?)\s+(?:for|into giving(?: me)?|to give(?: me)?|to hand over)\s+(?:(?:the|their|his|her|a|an|some|my)\s+)?(.+)$/.exec(q);
  if (m) return /^(?:money|cash|dollars|bucks|wallet|toll)$/.test(m[2]!) ? { who: m[1]!, want: "money", item: "" } : { who: m[1]!, want: "item", item: m[2]! };
  const away = /^(.+?)\s+(?:to|into)\s+(?:leave|leaving|go|go away|going away|get out|get lost|scram|back off|move)$/.exec(q) ?? /^(.+?)\s+(?:away|off)$/.exec(q);
  return away ? { who: away[1]!, want: "leave", item: "" } : { who: q, want: "any", item: "" };
}

function fear(s: AreaState, me: Entity, npc: Entity, now: number): { bonus: number; dc: number } {
  const stat = Math.max(mod((me.stats?.str ?? 10) + statusMod(me, "str", now)), mod((me.stats?.wits ?? 10) + statusMod(me, "wits", now)));
  const feared = deedsOf(me).some((d) => d.kind === "violence" && !d.unseen && d.delta <= -10);
  const company = s.here().filter((e) => e.id !== npc.id && e.npc && isAlive(e) && isAwake(e, now) && PEOPLE.includes(e.npc.role ?? "") && !e.npc.owner && moralsOf(e) === moralsOf(npc)).length;
  return {
    bonus: stat + skillLevel(s, me, "coercion") + s.groupmatesHere(me).length * COERCION.friend + (s.get(me.equipment?.weapon) ? COERCION.armed : 0) + (feared ? COERCION.feared : 0),
    dc: COERCION.dc + Math.round(profileOf(npc).personality.bravery * COERCION.bravery) + mod(npc.stats?.str ?? 10) + Math.min(3, company) * COERCION.company + (s.area.safe ? COERCION.safe : 0),
  };
}

export function threaten(s: AreaState, me: Entity, npc: Entity, want: ReturnType<typeof demand>, now: number, fighting: boolean): Out {
  const name = capitalize(npc.name);
  if (npc.kind === "player") return say(me, `Nothing you do makes that decision for ${npc.name}. Tell them yourself.`);
  if (!npc.npc || !(PEOPLE.includes(npc.npc.role ?? "") || npc.npc.talk?.length)) return say(me, `${name} doesn't follow the argument.`);
  if (!isAlive(npc) || !isAwake(npc, now) || npc.conditions?.resting === "sleep") return say(me, `${name} isn't listening.`);
  if (npc.attrs?.target === me.id || npc.npc.temper === "aggressive") return parley(s, me, npc, "threat", now);
  if (fighting) return say(me, "Not with a fight on.");
  const rel = relationship(npc, me);
  if (rel?.leanedAt !== undefined && now - rel.leanedAt < COERCION.every * HOUR) return say(me, `${name} has had all they're going to take from you today.`);
  const stays = npc.npc.role === "trader" || !profileOf(npc).roams;
  if (want.want === "leave" && stays) return say(me, `${name} belongs here. More than you do, their face says.`);
  // Asking for something they can see they haven't got is just shouting.
  const mine = holdings(s, npc).filter((h) => h.taken.from === me.id);
  if (want.want !== "leave") fillPockets(s, npc, now);
  const pool = pickable(s, npc).filter((i) => !currencyOfTemplate(i.template));
  const ware = want.want === "item" ? ((npc.attrs?.sells as string[] | undefined) ?? []).filter((id) => stockOf(s, npc, id) >= 1 && matchTier(TEMPLATES[id]!, want.item) >= 2)
    .sort((a, b) => matchTier(TEMPLATES[b]!, want.item) - matchTier(TEMPLATES[a]!, want.item))[0] : undefined;
  const item = want.want === "item" ? s.find(want.item, pool) : want.want === "any" ? mine.find((h) => h.qty === undefined)?.item : undefined;
  if (want.want === "item" && !item && !ware) return say(me, `${name} hasn't got ${/s$/.test(want.item) ? "any" : "a"} ${want.item} on them.`);
  if (!item && ware && (TEMPLATES[ware]!.item?.value ?? 0) > COERCION.wareValue) return say(me, `Nobody hands over ${TEMPLATES[ware]!.name} for a hard look.`);

  if (me.conditions?.resting) delete me.conditions.resting;
  reveal(s, me);
  s.touch(me);
  const out = new Out();
  const { bonus, dc } = fear(s, me, npc, now);
  const ok = s.rng.die(20) + bonus >= dc;
  practice(s, me, "coercion", now, out, ok);
  out.room(`${me.name} steps in close to ${npc.name} and says something, quietly.`, me.id);
  const owed = !!item && mine.some((h) => h.item.id === item.id);
  const entry = remember(s, npc, me, now, "threat", `${me.name} threatened me`, owed ? -3 : ok ? COERCION.opinion : COERCION.failed);
  entry.leanedAt = now;
  if (!owed && moralsOf(npc) !== "ruthless") {
    recordDeed(s, me, "violence", `threatened ${commonName(npc)}`, COERCION.deed, now, false, factionOf(npc)?.id);
    wronged(s, npc, me, "struck", now);
    witnessed(s, me, npc, "violence", -8, `saw ${me.name} threaten ${commonName(npc)}`, now);
  }
  if (!ok) {
    feel(s, npc, -10, `threatened by ${me.name}`, now);
    const response = responseOf(npc);
    if (!s.area.safe && npc.npc.role !== "trader" && (response === "retaliate" || response === "lethal")) {
      (npc.attrs ??= {}).target = me.id;
      return out.to(me.id, mk("warn", `${name} hears you out, and then goes for you!`)).room(`${name} goes for ${me.name}!`, me.id);
    }
    return out.to(me.id, `${name} ${varyLine(s, me, "coerce-no", ["looks at you until you feel foolish.", "says, \"No,\" and goes on with what they were doing.", "laughs. It isn't a nice laugh. \"Try that on someone else.\""])}`);
  }
  feel(s, npc, -20, `frightened by ${me.name}`, now);
  if (want.want === "leave") {
    out.to(me.id, `${name} ${varyLine(s, me, "coerce-go", ["decides they were just leaving.", "picks up their things without taking their eyes off you."])}`);
    return out.merge(sendAway(s, npc, now));
  }
  const how = varyLine(s, me, "coerce-ok", ["swallows, and does as they're told.", "won't meet your eye.", "holds it out at arm's length. Their hand shakes."]);
  const event = (label: string, template?: string) => out.event({ type: "take", at: now, actor: me.id, target: npc.id, text: `${me.name} frightened ${npc.name} into handing over ${label}`, data: { coerced: true, template } });
  if (item) {
    if (s.carried(me.id) + (item.item?.weight ?? 0) * (item.item?.qty ?? 1) > s.capacity(me)) return out.to(me.id, `${name} holds out ${item.name}. You've no room for it.`);
    item.loc = { in: me.id };
    if (!regained(s, me, item)) { owe(s, npc, me, now, item.item?.value ?? 0); if (item.item?.qty === undefined) (item.attrs ??= {}).stolen = { from: npc.id, name: npc.name, at: now }; }
    s.touch(item);
    out.to(me.id, `${name} ${how} You have ${item.name}.`);
    return event(item.name, item.template);
  }
  if (ware) {
    const it = s.give(me, ware, now);
    onBought(s, npc, ware);
    if (it.item?.qty === undefined) (it.attrs ??= {}).stolen = { from: npc.id, name: npc.name, at: now };
    owe(s, npc, me, now, TEMPLATES[ware]!.item?.value ?? 0);
    out.to(me.id, `${name} ${how} You have ${TEMPLATES[ware]!.name}.`);
    return event(TEMPLATES[ware]!.name, ware);
  }
  const cash = s.held(npc.id).find((i) => currencyOfTemplate(i.template) && (i.item?.qty ?? 0) > 0);
  if (!cash) return out.to(me.id, `${name} turns out their pockets. Lint, and a button. You feel about as big as the button.`);
  const n = Math.min(COERCION.moneyMax, Math.max(1, Math.ceil((cash.item?.qty ?? 1) / 2)));
  const label = fmt(currencyOfTemplate(cash.template)!.id, n);
  s.consumeItem(npc.id, cash, n);
  s.give(me, cash.template!, now, n);
  owe(s, npc, me, now, COERCION.amends);
  out.to(me.id, `${name} ${how} You have ${label}.`);
  return event(label, cash.template);
}

/** They want it back, and won't deal with you until then. */
function owe(s: AreaState, npc: Entity, me: Entity, now: number, worth: number): void {
  relationship(npc, me)!.stole = { at: now, worth: Math.max(1, worth, heldAgainst(npc, me, now) ?? 0) };
  s.touch(npc);
}

export const CALM = { dc: 10, mood: 15, opinion: 3, everyHours: 6 };

/** 'calm <someone>': talk down whoever is after you, or settle somebody's nerves. */
export function calm(s: AreaState, me: Entity, npc: Entity, now: number): Out {
  const name = capitalize(npc.name);
  if (!isAlive(npc) || !isAwake(npc, now)) return say(me, `${name} couldn't be calmer.`);
  if (npc.attrs?.target === me.id || npc.npc?.temper === "aggressive") return parley(s, me, npc, "passing", now);
  if ((npc.npc?.mind?.mood ?? 0) >= 0) return say(me, `${name} seems calm enough.`);
  const last = relationship(npc, me)?.calmedAt;
  if (last !== undefined && now - last < CALM.everyHours * HOUR) return say(me, `${name} has heard what you have to say. Give it time.`);
  const out = new Out();
  const ok = s.rng.die(20) + mod((me.stats?.wits ?? 10) + statusMod(me, "wits", now)) + skillLevel(s, me, "persuasion") >= CALM.dc + (heldAgainst(npc, me, now) !== undefined ? 6 : 0);
  practice(s, me, "persuasion", now, out, ok);
  remember(s, npc, me, now, "conversation", `talked with ${me.name}`, ok ? CALM.opinion : 0).calmedAt = now;
  if (!ok) return out.to(me.id, `${name} ${varyLine(s, me, "calm-no", ["doesn't want to hear it.", "turns away. Not now."])}`);
  feel(s, npc, CALM.mood, `${me.name} listened`, now);
  return out.to(me.id, `${name} ${varyLine(s, me, "calm-ok", ["breathes out. Some of the tightness goes out of their shoulders.", "talks for a while, mostly about nothing. It helps.", "nods, slowly. \"Yeah. All right. Thanks.\""])}`)
    .room(`${me.name} talks quietly with ${npc.name}.`, me.id);
}

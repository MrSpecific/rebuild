import { recoveryLeft } from "./switching";
import { respectPlayerItem } from "./loot";
import { HOUR } from "./config";
import { durationWords } from "./duration";
import { TEMPLATES } from "./content";
import { fireHere, toolsFor, wear } from "./interact";
import { placeStructure } from "./building";
import { reveal } from "./stealth";
import { addStatus } from "./statuses";
import { AreaState, Out, capitalize, isAlive, isAwake } from "./state";
import type { Entity } from "./types";

export function advanceLamp(s: AreaState, item: Entity, now: number, out?: Out): void {
  const lamp = item.lamp;
  if (!lamp) return;
  const last = lamp.updatedAt ?? item.updatedAt;
  if (now <= last) return;
  if (lamp.on) {
    lamp.charge = Math.max(0, lamp.charge - (now - last) / HOUR / lamp.hours * 100);
    if (!lamp.charge) {
      lamp.on = false;
      // Only announce an accessible light, not one left inside a closed stash.
      if (item.loc.area === s.area.id || s.onlinePlayers().some(p => s.held(p.id).includes(item))) out?.room(`${capitalize(item.name)} goes dark; its ${lamp.flame ? "fuel" : "battery"} is exhausted.`);
    }
  }
  lamp.updatedAt = now;
  s.touch(item);
}

export function lampDetails(item: Entity): string {
  const lamp = item.lamp!;
  return `Light: ${lamp.on ? "on" : "off"}; ${Math.ceil(lamp.charge)}% ${lamp.flame ? "fuel" : "battery"} (${lamp.charge > 0 ? `${durationWords(lamp.hours * lamp.charge / 100 * 60)} remaining` : "empty"}). Refill with ${TEMPLATES[lamp.refill]?.name ?? "compatible fuel or batteries"}.`;
}

export function switchLamp(s: AreaState, me: Entity, item: Entity, on: boolean, now: number): Out {
  const out = new Out();
  advanceLamp(s, item, now, out);
  const lamp = item.lamp!;
  if (lamp.on === on) return out.to(me.id, `${capitalize(item.name)} is already ${on ? "on" : "off"}.`);
  if (on && lamp.charge <= 0) return out.to(me.id, `${capitalize(item.name)} is empty. 'refill ${item.keywords[0]}' with ${TEMPLATES[lamp.refill]!.name}.`);
  if (on && lamp.flame) {
    const source = toolsFor(s, me, "ignite").find(i => i.id !== item.id);
    if (!source && !fireHere(s)) return out.to(me.id, "You need an ignition source or a fire here to light it.");
    if (source) wear(s, me, source, out);
  }
  lamp.on = on;
  lamp.updatedAt = now;
  s.touch(item);
  return out.to(me.id, `You turn ${on ? "on" : "off"} ${item.name}. ${lampDetails(item)}`)
    .event({ type: "use", at: now, actor: me.id, target: item.id, text: `${me.name} turned ${on ? "on" : "off"} ${item.name}` });
}

export function refillLamp(s: AreaState, me: Entity, item: Entity, now: number): Out {
  const out = new Out();
  advanceLamp(s, item, now, out);
  const lamp = item.lamp!;
  if (lamp.charge >= 100) return out.to(me.id, `${capitalize(item.name)} is already full.`);
  if (lamp.flame && lamp.on) return out.to(me.id, `Put it out first: 'douse ${item.keywords[0]}'.`);
  if (!s.consume(me.id, lamp.refill, 1)) return out.to(me.id, `You need ${TEMPLATES[lamp.refill]!.name} to refill it.`);
  lamp.charge = 100;
  lamp.updatedAt = now;
  s.touch(item);
  return out.to(me.id, `You refill ${item.name}. ${lampDetails(item)}`)
    .event({ type: "use", at: now, actor: me.id, target: item.id, text: `${me.name} refilled ${item.name}` });
}

export function setFieldTrap(s: AreaState, me: Entity, query: string, now: number, realNow: number): Out {
  const out = new Out();
  const item = s.find(query, s.held(me.id).filter(i => i.trap || i.template === "snare_kit"));
  if (!item) return out.to(me.id, "Carry a trap first. Try 'set caltrops', 'set noise trap', or 'set snare'.");
  if (item.template === "snare_kit") {
    if (!s.area.outdoor) return out.to(me.id, "Set wildlife snares outdoors where small game lives.");
    if (s.here().some(i => i.template === "snare" && i.attrs?.by === me.name)) return out.to(me.id, "You already have a snare set here. Check it or dismantle it first.");
    s.consumeItem(me.id, item);
    placeStructure(s, me, "snare", undefined, now, out);
    return out.to(me.id, "You set the snare. Check back later with 'look in snare'.");
  }
  if (s.area.safe) return out.to(me.id, "You can't set combat traps in a safe area.");
  if (s.here().some(i => i.trap?.armed && i.trap.owner === me.id)) return out.to(me.id, "You already have a trap armed here. Disarm it first.");
  if (recoveryLeft(s, me, realNow) > 0) return out.to(me.id, "You're still recovering. Wait before setting a trap.");
  if ((me.needs?.energy ?? 100) < 5) return out.to(me.id, "You're too tired to set a trap. Rest first.");
  s.unequipIfNeeded(me.id, item.id);
  item.loc = { area: s.area.id };
  respectPlayerItem(s, me, item);
  item.fixed = true;
  item.trap = { ...item.trap!, owner: me.id, armed: true };
  if (me.needs) me.needs.energy = (me.needs.energy ?? 100) - 5;
  (me.attrs ??= {}).lastAttackAt = realNow;
  s.touch(item); s.touch(me);
  return out.to(me.id, `You set ${item.name}. It will trigger once against an NPC attacking you or your party. 'disarm ${item.keywords[0]}' recovers it before then.`)
    .room(`${me.name} sets ${item.name}.`, me.id)
    .event({ type: "use", at: now, actor: me.id, target: item.id, text: `${me.name} set ${item.name}` });
}

export function disarmFieldTrap(s: AreaState, me: Entity, query: string): Out {
  const out = new Out();
  const item = s.find(query, s.here().filter(i => i.trap?.armed));
  if (!item) return out.to(me.id, "There's no armed trap by that name here.");
  if (item.trap!.owner !== me.id) return out.to(me.id, "Only the person who set that trap can disarm it.");
  item.trap = { kind: item.trap!.kind };
  item.fixed = false;
  respectPlayerItem(s, me, item);
  s.touch(item);
  return out.to(me.id, `You disarm ${item.name}. It is on the ground, ready to take.`);
}

/** Called only when an NPC has chosen to attack; never fires on bystanders or players. */
export function triggerFieldTrap(s: AreaState, npc: Entity, target: Entity, close: boolean, now: number): Out | undefined {
  if (s.area.safe || npc.kind !== "npc") return;
  const trap = s.here().find(i => {
    if (!i.trap?.armed || i.trap.kind === "caltrops" && !close) return false;
    const owner = s.get(i.trap.owner);
    return owner?.loc.area === s.area.id && owner.player?.online && isAlive(owner) && isAwake(owner, now)
      && (owner.id === target.id || !!owner.player.group && owner.player.group === target.player?.group)
      && npc.npc?.owner !== owner.name;
  });
  if (!trap) return;
  const out = new Out();
  const kind = trap.trap!.kind;
  s.remove(trap.id);
  reveal(s, npc);
  if (kind === "caltrops") {
    addStatus(s, npc, "knocked_down", now, out);
    out.room(`${capitalize(npc.name)} stumbles across the caltrops and falls, losing the attack. The scattered obstacle is spent.`);
  } else out.room(`${capitalize(npc.name)} trips the salvage alarm! The clatter reveals their position and startles them out of attacking. The trap is spent.`);
  return out.event({ type: "use", at: now, actor: trap.trap!.owner, target: npc.id, text: `${trap.name} stopped ${npc.name}'s attack` });
}

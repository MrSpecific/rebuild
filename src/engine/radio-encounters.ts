/** Live NPC radio traffic. Replies wait for a tick so remote delivery never recursively relays. */
import { MINUTE } from "./config";
import { TEMPLATES } from "./content";
import { varyLine } from "./narration";
import { attitudeOf, rememberConversation } from "./relationships";
import { radioRange, radiosHeld, receiveRadio } from "./radio";
import { Out, isAlive, isAwake, type AreaState } from "./state";
import type { Entity, RadioTransmission } from "./types";

export const RADIO_ENCOUNTERS = { broadcastInterval: 30 * MINUTE, areaInterval: 5 * MINUTE, replyInterval: 2 * MINUTE, replyExpiry: 5 * MINUTE };
interface PendingReply { sender: string; name: string; origin: string; text: string; band: RadioTransmission["band"]; channel: number; at: number }
const ready = (s: AreaState, npc: Entity) => npc.kind === "npc" && isAlive(npc) && isAwake(npc, s.now)
  && !npc.conditions?.bound && npc.conditions?.resting !== "sleep" && !npc.attrs?.target;
const cost = (radio: Entity) => Math.max(1, Math.ceil(radio.radio!.powerW / 2));
const transmitter = (s: AreaState, npc: Entity, band?: RadioTransmission["band"], channel?: number) => radiosHeld(s, npc)
  .find(item => item.radio!.on && item.radio!.maxPowerW > 0 && item.radio!.charge >= cost(item)
    && (!band || item.radio!.band === band) && (channel === undefined || item.radio!.channel === channel));

/** One-time equipment migration for existing operators; a lost or stolen set is never replaced. */
export function prepareRadioOperators(s: AreaState): void {
  for (const npc of s.here()) {
    if (!ready(s, npc) || npc.attrs?.radioEquipped || !(npc.attrs?.radioOperator ?? TEMPLATES[npc.template ?? ""]?.attrs?.radioOperator)) continue;
    const radio = radiosHeld(s, npc)[0] ?? s.give(npc, "gmrs_radio", s.now);
    radio.radio!.on = true;
    (npc.attrs ??= {}).radioEquipped = true;
    s.touch(radio); s.touch(npc);
  }
}

/** Only one matching NPC queues a reply, using words actually heard through the static. */
export function queueRadioReply(s: AreaState, tx: RadioTransmission, heard: string): void {
  if (tx.npc) return;
  prepareRadioOperators(s);
  const candidates = s.here().filter(npc => ready(s, npc) && npc.id !== tx.sender && !npc.attrs?.radioReply
    && s.now - Number(npc.attrs?.radioReplyAt ?? -Infinity) >= RADIO_ENCOUNTERS.replyInterval
    && transmitter(s, npc, tx.band, tx.channel));
  const words = heard.toLowerCase().split(/[^a-z0-9]+/);
  const npc = candidates.find(npc => npc.keywords.some(key => words.includes(key))) ?? candidates[0];
  if (!npc) return;
  (npc.attrs ??= {}).radioReply = { sender: tx.sender, name: tx.from, origin: tx.origin, text: heard.slice(0, 280), band: tx.band, channel: tx.channel, at: s.now } satisfies PendingReply;
  npc.attrs.radioReplyAt = s.now; s.touch(npc);
}

function transmit(s: AreaState, npc: Entity, radio: Entity, text: string, now: number, out: Out): void {
  const r = radio.radio!;
  r.charge -= cost(radio); if (r.charge <= 0) r.on = false;
  (npc.attrs ??= {}).radioBroadcastAt = now;
  s.interactionClock.radioBroadcast = now;
  s.touch(npc); s.touch(radio);
  const tx: RadioTransmission = { from: npc.name, sender: npc.id, origin: s.area.id, band: r.band, channel: r.channel,
    rangeKm: radioRange(radio), weather: s.weather && { ...s.weather }, text, npc: true };
  out.merge(receiveRadio(s, tx, s.area, 0));
  out.host.push({ type: "radio", transmission: tx });
}

export function radioEncounters(s: AreaState, now: number): Out {
  const out = new Out(); prepareRadioOperators(s);
  const operators = s.here().filter(npc => ready(s, npc));
  // Replies take priority. Queueing and sending are separate, and never create radio-to-radio loops.
  for (const npc of operators) {
    const pending = npc.attrs?.radioReply as PendingReply | undefined;
    if (!pending) continue;
    delete npc.attrs!.radioReply; s.touch(npc);
    const radio = transmitter(s, npc, pending.band, pending.channel);
    if (!radio || now - pending.at > RADIO_ENCOUNTERS.replyExpiry) continue;
    const sender = s.get(pending.sender) ?? { id: pending.sender, kind: "player", name: pending.name, keywords: [], desc: "", loc: { area: pending.origin }, updatedAt: now } as Entity;
    const attitude = attitudeOf(npc, sender), question = pending.text.toLowerCase();
    let line: string;
    if (attitude === "hostile") line = varyLine(s, npc, "radio:refusal", ["I know that voice. Stay off my channel.", "Nothing for you. Don't come looking for me."]);
    else if (/\b(trade|trader|traders|trading|buy|sell|supplies|wares)\b/.test(question) && npc.npc?.role === "trader") {
      line = varyLine(s, npc, `radio:trade:${attitude}`, attitude === "friendly"
        ? [`${sender.name}, good to hear you. I'm trading at ${s.area.name}. Come see what I've got.`, `${sender.name}, come find me at ${s.area.name}. Always happy to trade with you.`]
        : [`Trading at ${s.area.name}. Approach with your hands visible.`, `You can look over my wares at ${s.area.name}. No trouble, understood?`]);
    } else if (/\b(help|hurt|mayday|bandage)\b/.test(question)) {
      line = varyLine(s, npc, `radio:help:${attitude}`, attitude === "friendly"
        ? [`${sender.name}, I hear you. I'm at ${s.area.name}. Tell me what you need.`, `Keep talking, ${sender.name}. I'm at ${s.area.name}. What happened?`]
        : [`I hear your call. I'm at ${s.area.name}, but I don't know you. What happened?`, `Receiving from ${s.area.name}. Tell me who you are and what you need.`]);
    } else line = attitude === "friendly" ? varyLine(s, npc, "radio:friendly", [`${sender.name}, it's good to hear your voice. I'm at ${s.area.name}.`, `Receiving you, ${sender.name}. Still at ${s.area.name}. How are you holding up?`])
      : varyLine(s, npc, "radio:reply", ["Receiving you. Who am I speaking to?", "Your signal is getting through. What do you need?"]);
    rememberConversation(s, npc, sender, now);
    transmit(s, npc, radio, line, now, out);
    return out;
  }
  if (now - (s.interactionClock.radioBroadcast ?? -Infinity) < RADIO_ENCOUNTERS.areaInterval) return out;
  const eligible = operators.filter(npc => now - Number(npc.attrs?.radioBroadcastAt ?? -Infinity) >= RADIO_ENCOUNTERS.broadcastInterval && transmitter(s, npc))
    .sort((a, b) => Number(a.attrs?.radioBroadcastAt ?? -Infinity) - Number(b.attrs?.radioBroadcastAt ?? -Infinity));
  for (const npc of eligible) {
    const injured = !!npc.stats && npc.stats.hp < npc.stats.maxHp / 2;
    const hungry = (npc.needs?.hunger ?? npc.npc?.mind?.hunger ?? 0) >= 70;
    const trader = npc.npc?.role === "trader", guard = npc.npc?.role === "guard";
    if (!injured && !hungry && !trader && !guard) continue;
    const lines = injured ? [`Mayday. I'm hurt at ${s.area.name}. Can anyone bring a bandage?`, `If anyone hears this, I need medical help at ${s.area.name}.`]
      : hungry ? [`Running short of food at ${s.area.name}. Does anyone have something to spare?`, `This is ${s.area.name}. I could use a meal if anyone is passing through.`]
      : trader ? [`Trading at ${s.area.name}. Supplies and salvage welcome.`, `Passing through ${s.area.name}? Stop by and see what I've got to trade.`]
      : [`Sentry check from ${s.area.name}. Keep your radio on and report trouble.`, `Listening from ${s.area.name}. Call ahead before approaching.`];
    transmit(s, npc, transmitter(s, npc)!, varyLine(s, npc, `radio:${injured ? "injured" : hungry ? "hungry" : trader ? "trade" : "sentry"}`, lines), now, out);
    break;
  }
  return out;
}

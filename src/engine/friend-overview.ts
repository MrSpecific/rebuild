/** Read-only friend inspection and a radio reachability check. No tuning or charge spent here. */
import { isWorn } from "./carry";
import { hygieneDescription } from "./hygiene";
import { displayItem } from "./portions";
import { describe, woundWords } from "./self";
import { agree, pronounLine } from "./pronouns";
import { isAlive, isAwake, type AreaState } from "./state";
import { stackedNames } from "./stacks";
import { RADIO_BANDS, RADIO_COOLDOWN_MS, radioLink, radioRange, radiosHeld, selectedRadio } from "./radio";
import type { AreaDef, Entity, RadioTransmission } from "./types";

export interface FriendOverview {
  name: string;
  online: boolean;
  appearance: string;
  condition: string;
  hands: string[];
  worn: string[];
  carrying: string[];
  radio: { available: boolean; reason: string };
}
export type FriendOverviewResult = { ok: true; view: FriendOverview } | { ok: false; error: string };

export function friendOverview(s: AreaState, p: Entity, now: number): FriendOverview {
  const items = s.contents(p.id).filter(e => e.kind === "item"), eq = p.equipment ?? {};
  const hands = items.filter(e => e.id === eq.weapon || e.id === eq.offhand);
  const worn = items.filter(e => (isWorn(p, e) || e.id === eq.armor) && !hands.includes(e));
  const labels = (list: Entity[]) => stackedNames(list, e => {
    const qty = e.item?.qty ?? 1;
    return `${qty > 1 ? `${qty} ` : ""}${displayItem(e)}`;
  });
  return {
    name: p.name, online: !!p.player?.online,
    appearance: [p.desc, pronounLine(p), describe(s, p, false), hygieneDescription(p, false, now)].filter(Boolean).join(" "),
    condition: !isAlive(p) ? `${agree(p, "is", "are")} dead.` : !isAwake(p, now) ? `${agree(p, "is", "are")} unconscious.` : `${woundWords(p, false)}${p.conditions?.resting === "sleep" ? ` ${agree(p, "is", "are")} asleep.` : ""}`,
    hands: labels(hands), worn: labels(worn), carrying: labels(items.filter(e => !hands.includes(e) && !worn.includes(e))),
    radio: { available: false, reason: "Select and switch on a charged transmitting radio to check contact." },
  };
}

export function friendRadioProbe(s: AreaState, p: Entity, now: number, realNow: number): { item: string; tx: RadioTransmission } | { error: string } {
  if (!isAlive(p) || !isAwake(p, now) || p.conditions?.bound || p.conditions?.resting === "sleep") return { error: "You need to be awake and free to use a radio." };
  const item = selectedRadio(s, p), r = item?.radio;
  if (!item || !r) return { error: "Choose an accessible radio in the Radio panel first." };
  if (!r.maxPowerW) return { error: "Your selected radio receives only." };
  if (!r.on || r.charge <= 0) return { error: "Switch on a charged radio first." };
  if (r.charge < Math.max(1, Math.ceil(r.powerW / 2))) return { error: "Your radio needs a fresh battery or lower power." };
  const last = p.attrs?.radioTransmitAt;
  if (typeof last === "number" && realNow >= last && realNow - last < RADIO_COOLDOWN_MS) return { error: "Let the channel clear before transmitting again." };
  return { item: item.id, tx: { from: p.name, sender: p.id, origin: s.area.id, band: r.band, channel: r.channel, rangeKm: radioRange(item), weather: s.weather && { ...s.weather }, text: "" } };
}

export function friendRadioReception(s: AreaState, p: Entity, tx: RadioTransmission, origin: AreaDef, distanceKm: number, now: number): FriendOverview["radio"] {
  const no = (reason: string) => ({ available: false, reason });
  if (!p.player?.online) return no("Offline — leave a message instead.");
  if (!isAlive(p) || !isAwake(p, now) || p.conditions?.resting === "sleep") return no(`${agree(p, "isn't", "aren't")} awake to hear a radio.`);
  const listening = radiosHeld(s, p).filter(e => e.radio!.on && e.radio!.charge > 0);
  if (!listening.length) return no(`${agree(p, "has", "have")} no powered radio at hand.`);
  if (!listening.some(e => e.radio!.band === tx.band && e.radio!.channel === tx.channel)) {
    const channels = [...new Set(listening.map(e => `${RADIO_BANDS[e.radio!.band]} channel ${e.radio!.channel}`))];
    return no(`Different band or channel. ${agree(p, "is", "are")} listening on ${channels.join(", ")}.`);
  }
  const link = radioLink(tx, origin, s.area, distanceKm, s.weather);
  if (link.quality === "lost") return no("Out of radio range at your current power and conditions.");
  return { available: true, reason: `${RADIO_BANDS[tx.band]} channel ${tx.channel} · ${link.quality === "clear" ? "clear reception" : "broken by static"}. Others listening can hear you.` };
}

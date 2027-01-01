import { tideLine } from "./tides";
import { wornGear } from "./carry";
import { ownTrip } from "./trips";
import { forecastLine, weatherTexture } from "./weather-details";
/** A playable radio prototype: shared channels, charge and deterministic endpoint signal loss. */
import { groundWords } from "./ground";
import { environmentOf } from "./environment";
import { placesToTell, toldFromAfar } from "./hearsay";
import { showMenu } from "./menus";
import { varyLine } from "./narration";
import { AreaState, Out, isAlive, isAwake } from "./state";
import { concealed, reveal, stopSneaking } from "./stealth";
import { queueRadioReply } from "./radio-encounters";
import { decodedRadioText, type RadioScan, type RadioReceipt } from "./radio-signals";
import { learnReport, TERRITORY } from "./territory";
import type { AreaDef, Entity, EnvironmentProfile, RadioBand, RadioTransmission, WeatherReport } from "./types";

export const RADIO_BANDS: Record<RadioBand, string> = {
  personal: "FRS/GMRS", amateur_vhf: "ham VHF", amateur_hf: "ham HF", cb: "CB", weather: "weather",
};
export const RADIO_COOLDOWN_MS = 3000;
export const RADIO_MESSAGE_LIMIT = 280;
export const RADIO_RANGE_BOOST = 1.25;
export const RADIO_MAX_HEIGHT_GAIN = 2.5;

export function radiosHeld(s: AreaState, me: Entity): Entity[] { return s.outOrWorn(me.id).filter(e => !!e.radio); }
export function radioRange(item: Entity): number {
  const r = item.radio;
  return r ? RADIO_RANGE_BOOST * r.rangePerWattKm * Math.sqrt(Math.max(0, Math.min(r.powerW, r.maxPowerW))) : 0;
}
function weatherFactor(w?: WeatherReport): number {
  if (!w) return 1;
  // Gameplay penalties. Fog/cloud cover alone is not an opaque barrier to radio.
  return w.condition === "storm" ? 0.6 : w.condition === "rain" || w.condition === "snow" ? 0.9 : 1;
}
function obstruction(e: EnvironmentProfile, band: RadioBand): number {
  const terrain = e.terrain === "underground" ? 0.08 : e.terrain === "mountains" ? 0.4 : e.terrain === "hills" ? 0.7 : 1;
  const walls = e.building ? { wood: 0.85, masonry: 0.65, concrete: 0.4, metal: 0.3 }[e.building.material] : 1;
  const density = 1 - e.buildingDensity * 0.35 - e.treeCover * (band === "amateur_hf" ? 0.15 : 0.3);
  return terrain * walls * density;
}

export interface RadioLink { rangeKm: number; strength: number; quality: "clear" | "scratchy" | "lost" }
/** First pass: obstruction at both endpoints; no repeaters, intermediate ridgelines or ionosphere model yet. */
export function radioLink(tx: RadioTransmission, origin: AreaDef, destination: AreaDef, distanceKm: number, weather?: WeatherReport): RadioLink {
  const a = environmentOf(origin), b = environmentOf(destination);
  // Endpoint approximation: relative high ground and occupied structure height aid reception.
  // Equal-height plateaus get no sea-level bonus; being under a mountain is not a lookout.
  const groundDifference = Number.isFinite(a.elevationM) && Number.isFinite(b.elevationM) ? Math.abs(a.elevationM - b.elevationM) : 0;
  const structure = (e: EnvironmentProfile) => Number.isFinite(e.heightAboveGroundM) ? Math.max(0, e.heightAboveGroundM ?? 0) : 0;
  const height = a.terrain === "underground" || b.terrain === "underground" ? 1
    : Math.min(RADIO_MAX_HEIGHT_GAIN, 1 + 0.45 * Math.sqrt(groundDifference / 100)
      + 0.25 * Math.sqrt(Math.max(structure(a), structure(b)) / 10));
  const rangeKm = tx.rangeKm * Math.sqrt(obstruction(a, tx.band) * obstruction(b, tx.band))
    * Math.min(weatherFactor(tx.weather), weatherFactor(weather)) * height;
  const strength = !Number.isFinite(distanceKm) || distanceKm < 0 || !Number.isFinite(rangeKm) || rangeKm <= 0 ? 0
    : Math.max(0, Math.min(1, 1 - distanceKm / rangeKm));
  return { rangeKm, strength, quality: strength >= 0.45 ? "clear" : strength >= 0.12 ? "scratchy" : "lost" };
}

export function receiveRadio(s: AreaState, tx: RadioTransmission, origin: AreaDef, distanceKm: number, allowNpcReply = true): Out {
  const out = new Out(), link = radioLink(tx, origin, s.area, distanceKm, s.weather);
  if (link.quality === "lost") return out;
  const text = decodedRadioText(tx.text, link.quality === "clear");
  queueRadioReply(s, tx, text, link.quality === "clear", out, allowNpcReply);
  for (const listener of s.onlinePlayers()) {
    if (listener.id === tx.sender || !isAlive(listener) || !isAwake(listener, s.now) || listener.conditions?.resting === "sleep") continue;
    if (!radiosHeld(s, listener).some(e => e.radio!.on && e.radio!.charge > 0 && e.radio!.band === tx.band && e.radio!.channel === tx.channel)) continue;
    out.to(listener.id, `[${RADIO_BANDS[tx.band]} ${tx.channel}${link.quality === "scratchy" ? ", broken by static" : ""}] ${tx.from}: "${text}"`);
    const moving = ownTrip(s, listener)?.goal;
    if ((listener.concealment?.mode === "sneaking" && concealed(s, listener, s.now) || moving?.kind === "way" && moving.verb === "sneak")
      && !wornGear(s, listener).some(e => e.attrs?.radioHeadset && e.wearable && listener.equipment?.gear?.[e.wearable.slot] === e.id)) {
      stopSneaking(s, listener);
      out.to(listener.id, "Your radio crackles aloud, giving you away. You're no longer sneaking.");
    }
    const inbox = (listener.attrs?.radioInbox as RadioReceipt[] | undefined) ?? [];
    (listener.attrs ??= {}).radioInbox = [{ band: tx.band, channel: tx.channel, from: tx.from, text, at: Date.now(), quality: link.quality, strength: Math.round(link.strength * 100) }, ...inbox].slice(0, 8);
    s.touch(listener);
    if (link.quality === "clear" && tx.report && tx.report.hops < TERRITORY.maxHops) learnReport(s, listener, { ...tx.report, source: "rumor", via: tx.from, receivedAt: s.now, hops: tx.report.hops + 1 }, out);
    if (link.quality === "clear" && tx.places?.length) out.merge(toldFromAfar(s, listener, tx.places, tx.from));
  }
  return out;
}

export function selectedRadio(s: AreaState, me: Entity): Entity | undefined {
  const all = radiosHeld(s, me);
  if (me.attrs?.selectedRadio) return all.find(e => e.id === me.attrs!.selectedRadio);
  const on = all.filter(e => e.radio!.on); // picking up a second set doesn't put the one you're using aside
  return all.length === 1 ? all[0] : on.length === 1 ? on[0] : undefined;
}
export interface RadioView {
  scan?: RadioScan;
  inbox?: RadioReceipt[];
  selected?: string;
  canAct: boolean;
  readyAt: number;
  scanReadyAt?: number;
  sets: { id: string; name: string; model?: string; band: string; channel: number; channels: number; on: boolean; charge: number;
    power: "low" | "high"; watts: number; rangeKm: number; canTransmit: boolean; canReplaceBattery: boolean }[];
}

/** Pure status projection: looking at the controls must never tune, spend charge, or roll dice. */
export function radioView(s: AreaState, me: Entity, now: number): RadioView | undefined {
  const all = radiosHeld(s, me);
  if (!all.length) return;
  const selected = selectedRadio(s, me), scan = me.attrs?.radioScan as RadioScan | undefined;
  return { selected: selected?.id, canAct: isAlive(me) && isAwake(me, now) && !me.conditions?.bound,
    ...(scan?.radio === selected?.id && scan?.band === selected?.radio?.band ? { scan } : {}),
    inbox: ((me.attrs?.radioInbox as RadioReceipt[] | undefined) ?? []).filter(r => r.band === selected?.radio?.band).slice(0, 6),
    readyAt: typeof me.attrs?.radioTransmitAt === "number" ? me.attrs.radioTransmitAt + RADIO_COOLDOWN_MS : 0,
    scanReadyAt: typeof me.attrs?.radioScanAt === "number" ? me.attrs.radioScanAt + RADIO_COOLDOWN_MS : 0,
    sets: all.map(item => {
      const r = item.radio!;
      return { id: item.id, name: item.name, model: item.template, band: RADIO_BANDS[r.band], channel: r.channel, channels: r.channels,
        on: r.on, charge: Math.round(r.charge), power: r.powerW === r.maxPowerW ? "high" : "low", watts: r.powerW,
        rangeKm: Math.round(radioRange(item) * 10) / 10, canTransmit: r.maxPowerW > 0,
        canReplaceBattery: r.charge < 100 && s.countOf(me.id, "radio_battery") > 0 };
    }) };
}
export function radioStatus(item: Entity): string {
  const r = item.radio!;
  return `${item.name}: ${r.on ? "on" : "off"}, ${RADIO_BANDS[r.band]} channel ${r.channel}, battery ${Math.round(r.charge)}%. `
    + (r.maxPowerW ? `${r.powerW} W; open-country range about ${radioRange(item).toFixed(1)} km before terrain/weather losses.` : "Receive only.");
}

export function radioCommand(s: AreaState, me: Entity, args: string, now: number, realNow: number): Out {
  const out = new Out(), all = radiosHeld(s, me);
  let q = args.trim();
  if (!all.length) return out.to(me.id, "You need a radio at hand. Carry one or keep it in a bag you're wearing.");
  let item = selectedRadio(s, me);
  const addressed = /^#(\S+)\s+(.+)$/s.exec(q);
  if (addressed) {
    item = all.find(e => e.id === addressed[1]);
    if (!item) return out.to(me.id, "That radio is no longer at hand. Choose an accessible set.");
    q = addressed[2]!.trim();
  }
  if (q && !/^(?:status|on|off|listen|scan|battery|tune|power|say|transmit)(?:\s|$)/i.test(q)) {
    if (addressed) return out.to(me.id, "Use on, off, tune, power, listen, scan, battery, or say with that radio.");
    item = q.startsWith("#") ? all.find(e => e.id === q.slice(1)) : s.find(q, all);
    if (!item) return out.to(me.id, `You don't have "${q}" as an accessible radio.`);
    (me.attrs ??= {}).selectedRadio = item.id; s.touch(me);
    return out.to(me.id, `${radioStatus(item)}`);
  }
  if (!item || !q) return out.to(me.id, showMenu(me, {
    title: item ? radioStatus(item) : "Choose a radio to operate:",
    options: all.map(e => ({ label: radioStatus(e), cmd: `radio #${e.id}` })),
    hint: "'help radio' lists what a set can do.",
  }));
  const r = item.radio!, lower = q.toLowerCase();
  if (lower === "status") return out.to(me.id, radioStatus(item));
  if (lower === "on" || lower === "off") {
    if (lower === "on" && r.charge <= 0) return out.to(me.id, "The battery is flat. Replace it with 'radio battery'.");
    if (r.on === (lower === "on")) return out.to(me.id, `${item.name} is already ${lower}.`);
    r.on = lower === "on"; s.touch(item);
    const sound = r.on ? varyLine(s, item, "radio:on", ["The speaker gives a brief crackle.", "A thin hiss settles as the receiver wakes.", "The receiver clicks on with a whisper of static."])
      : "The speaker falls quiet.";
    return out.to(me.id, `You switch ${item.name} ${lower}. ${sound}`);
  }
  if (lower === "battery") {
    if (r.charge >= 100) return out.to(me.id, "The radio battery is already full.");
    if (!s.countOf(me.id, "radio_battery")) return out.to(me.id, "You need a replacement radio battery pack.");
    s.consume(me.id, "radio_battery", 1); r.charge = 100; s.touch(item);
    return out.to(me.id, `You fit a fresh battery in ${item.name} and click the cover shut.${r.on ? "" : " The set is still off."}`);
  }
  if (lower.startsWith("tune")) {
    const channel = /^tune\s+(?:to\s+)?(?:(?:the\s+)?(?:channel|ch\.?)\s+)?#?(\d+)[.!?]?$/i.exec(q);
    if (!channel || Number(channel[1]) < 1 || Number(channel[1]) > r.channels) return out.to(me.id, `Choose a channel from 1 to ${r.channels}: 'radio tune channel <number>'.`);
    if (r.channel === Number(channel[1])) return out.to(me.id, `Already tuned to ${RADIO_BANDS[r.band]} channel ${r.channel}.`);
    r.channel = Number(channel[1]); s.touch(item);
    const tuning = r.on && r.charge > 0 ? varyLine(s, item, "radio:tune", ["The selector clicks through a brief hiss.", "A little static brushes the speaker as you change channels.", "You turn the selector; the receiver crackles softly."])
      : "You turn the selector on the silent set.";
    return out.to(me.id, `${tuning} Tuned to ${RADIO_BANDS[r.band]} channel ${r.channel}.`);
  }
  if (lower.startsWith("power")) {
    if (!r.maxPowerW) return out.to(me.id, "This set receives only; it has no transmitter.");
    const power = /^power\s+(low|high)$/i.exec(q);
    if (!power) return out.to(me.id, "Use 'radio power low' or 'radio power high'.");
    const mode = power[1]!.toLowerCase(), watts = mode === "high" ? r.maxPowerW : r.maxPowerW / 4;
    if (r.powerW === watts) return out.to(me.id, `Already in ${mode} power mode (${watts} W).`);
    r.powerW = watts;
    s.touch(item); return out.to(me.id, `You toggle to ${mode} power mode (${watts} W). ${mode === "high" ? "More range, more battery use." : "Less range, less battery use."}${r.on ? "" : " The set is still off."}`);
  }
  if (!r.on || r.charge <= 0) return out.to(me.id, "Switch on a charged radio first: 'radio on'.");
  if (lower === "listen" || lower === "scan") {
    if (r.band === "weather") return out.to(me.id, s.weather
      ? `The speaker carries a measured weather report. Weather bulletin: ${weatherTexture(s.weather) ?? s.weather.condition}, ${Math.round(s.weather.tempC * 1.8 + 32)}°F (${s.weather.tempC}°C), wind ${Math.round(s.weather.windKph * 0.621)} mph.${s.weather.gustKph !== undefined && s.weather.gustKph > s.weather.windKph + 10 ? ` Gusts to ${Math.round(s.weather.gustKph * 0.621)} mph.` : ""}${s.weather.stale ? " This is the last available report; an update is overdue." : ` ${forecastLine(s.weather, realNow) ?? ""}`}${tideLine(s) ? ` ${tideLine(s)}` : ""}${groundWords(s.ground).length ? ` Travellers are warned of ${groundWords(s.ground).join(", ")}.` : ""}`
      : "The weather channel hisses. No local bulletin is available yet.");
    if (lower === "scan") {
      const last = Number(me.attrs?.radioScanAt ?? -Infinity);
      if (realNow >= last && realNow - last < RADIO_COOLDOWN_MS) return out.to(me.id, "Let the channel sweep finish before scanning again.");
      (me.attrs ??= {}).radioScanAt = realNow; s.touch(me);
      out.host.push({ type: "radio-scan", player: me.id, item: item.id, at: realNow });
      return out.to(me.id, "You start a channel sweep. Brief bursts of static pass through the speaker.");
    }
    const heard = ((me.attrs?.radioInbox as RadioReceipt[] | undefined) ?? []).find(x => x.band === r.band && x.channel === r.channel && realNow - x.at <= 10 * 60_000);
    if (heard) return out.to(me.id, `Last received on ${RADIO_BANDS[r.band]} ${r.channel}: ${heard.from}: "${heard.text}". Listening for new traffic.`);
    const probe: RadioTransmission = { from: me.name, sender: me.id, origin: s.area.id, band: r.band, channel: r.channel, rangeKm: radioRange(item), weather: s.weather, text: "" };
    const estimate = radioLink(probe, s.area, { ...s.area, outdoor: true, environment: { ...environmentOf(s.area), treeCover: 0, buildingDensity: 0, building: undefined, terrain: "plains" } }, 0);
    const listening = varyLine(s, item, "radio:listen", ["You hold the set closer, listening past a faint hiss.", "The radio crackles softly as you listen.", "You pause with the receiver close to your ear."]);
    return out.to(me.id, `${listening} Listening on ${RADIO_BANDS[r.band]} channel ${r.channel}. Estimated range toward open ground: ${estimate.rangeKm.toFixed(1)} km; terrain and weather can cut it further.`);
  }
  const message = /^(?:say|transmit)\s+(.+)$/is.exec(q)?.[1]?.trim();
  if (!message) return out.to(me.id, "Use 'radio say <message>' to transmit, or 'radio status' for your settings.");
  if (!r.maxPowerW) return out.to(me.id, "This radio can receive weather bulletins but cannot transmit.");
  if (message.length > RADIO_MESSAGE_LIMIT) return out.to(me.id, `Keep radio messages to ${RADIO_MESSAGE_LIMIT} characters or fewer.`);
  const last = me.attrs?.radioTransmitAt;
  if (typeof last === "number" && realNow >= last && realNow - last < RADIO_COOLDOWN_MS) return out.to(me.id, "Let the channel clear before transmitting again.");
  const cost = Math.max(1, Math.ceil(r.powerW / 2));
  if (r.charge < cost) return out.to(me.id, "The battery is too low for that power setting. Use low power or fit a fresh battery.");
  r.charge -= cost; if (r.charge <= 0) r.on = false;
  (me.attrs ??= {}).radioTransmitAt = realNow;
  if (me.conditions?.resting) delete me.conditions.resting;
  s.touch(me); s.touch(item); reveal(s, me);
  const tx: RadioTransmission = { from: me.name, sender: me.id, origin: s.area.id, band: r.band, channel: r.channel, rangeKm: radioRange(item), weather: s.weather && { ...s.weather }, text: message, places: placesToTell(s, me, message) };
  out.to(me.id, `You press the talk switch and transmit on ${RADIO_BANDS[r.band]} channel ${r.channel}: "${message}" (battery ${r.charge}%).${r.on ? "" : " The radio falls silent as the battery runs flat."}`);
  out.room(`${me.name} speaks into a radio.`, me.id);
  out.merge(receiveRadio(s, tx, s.area, 0));
  out.host.push({ type: "radio", transmission: tx });
  out.event({ type: "use", at: now, actor: me.id, target: item.id, text: `${me.name} transmitted on ${RADIO_BANDS[r.band]} ${r.channel}`, data: { interaction: "radio", channel: r.channel, band: r.band } });
  return out;
}

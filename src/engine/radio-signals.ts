/** Scans contain only actual recent transmissions that can reach this receiver. */
import { areaDistanceKm } from "./environment";
import { radioLink } from "./radio";
import type { AreaDef, RadioBand, RadioTransmission, WeatherReport } from "./types";

export const RADIO_SCAN_WINDOW_MS = 10 * 60_000;
export interface RadioSignal { channel: number; from: string; text: string; at: number; strength: number; quality: "clear" | "scratchy" }
export interface RadioScan { radio: string; band: RadioBand; at: number; signals: RadioSignal[]; error?: string }
export interface RadioReceipt { band: RadioBand; channel: number; from: string; text: string; at: number; quality: "clear" | "scratchy"; strength?: number }
export interface RadioActivity { tx: RadioTransmission; at: number }
export const decodedRadioText = (text: string, clear: boolean) => clear ? text : text.split(/\s+/).map((word, i) => i % 3 === 1 ? "…" : word).join(" ");

export function scanSignals(activity: RadioActivity[], destination: AreaDef, band: RadioBand, channels: number, weather: WeatherReport | undefined, now: number, areas: AreaDef[], sender?: string): RadioSignal[] {
  const byChannel = new Map<number, RadioSignal>();
  for (const { tx, at } of activity.slice().sort((a, b) => b.at - a.at)) {
    if (at > now || now - at > RADIO_SCAN_WINDOW_MS || tx.band !== band || tx.channel < 1 || tx.channel > channels || tx.sender === sender || byChannel.has(tx.channel)) continue;
    const origin = areas.find(a => a.id === tx.origin);
    if (!origin) continue;
    const distance = origin.id === destination.id ? 0 : areaDistanceKm(origin, destination, areas);
    if (distance === undefined) continue;
    const link = radioLink(tx, origin, destination, distance, weather);
    if (link.quality === "lost") continue;
    byChannel.set(tx.channel, { channel: tx.channel, from: tx.from, text: decodedRadioText(tx.text, link.quality === "clear"), at, strength: Math.round(link.strength * 100), quality: link.quality });
  }
  return [...byChannel.values()].sort((a, b) => a.channel - b.channel);
}

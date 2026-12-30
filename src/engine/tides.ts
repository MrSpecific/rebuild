import { predictedHeight, simulatedHeight, TIDE_STATIONS } from "../data/tides";
import type { AreaState } from "./state";
import type { Exit } from "./types";
import { commandLink } from "./markup";

const MINUTE = 60_000;
export function tideNow(s: AreaState): number { return s.now / s.config.time.scale; }
export function tideHeight(s: AreaState, station: string, at = tideNow(s)): number {
  return predictedHeight(s.tides, station, at) ?? simulatedHeight(station, at);
}

/** Leave a fifteen-minute margin. A boat route is a separate exit and never has this gate. */
export function tideShut(s: AreaState, x: Exit, at = tideNow(s)): boolean {
  if (!x.tide) return false;
  for (let m = 0; m <= 15; m += 3) if (tideHeight(s, x.tide.station, at + m * MINUTE) > x.tide.belowM) return true;
  return false;
}

/** Small game bonus for a moving tide, never presented as measured currents. */
export function tideFishingBonus(s: AreaState): number {
  const station = s.area.tide?.station;
  return station && Math.abs(tideHeight(s, station, tideNow(s) + 10 * MINUTE) - tideHeight(s, station)) > 0.04 ? 1 : 0;
}

export function tideLine(s: AreaState): string | undefined {
  const station = s.area.tide?.station;
  if (!station) return undefined;
  const now = tideNow(s), h = tideHeight(s, station, now), delta = tideHeight(s, station, now + 10 * MINUTE) - h;
  const motion = Math.abs(delta) < 0.025 ? "near the turn" : delta > 0 ? "coming in" : "going out";
  const source = predictedHeight(s.tides, station, now) === undefined ? "The local tide estimate" : `The tide board's ${TIDE_STATIONS[station]?.name ?? "coastal"} prediction`;
  const crossings = s.area.exits.filter(x => x.tide);
  const closed = crossings.filter(x => tideShut(s, x));
  const closure = closed.some(x => tideHeight(s, x.tide!.station) > x.tide!.belowM) ? "Water covers the foot crossing" : "The rising water leaves too little time to start the foot crossing";
  return `${source} has the water ${motion}.${crossings.length ? closed.length === crossings.length ? ` ${closure}; use the boat landing or wait for low tide.` : closed.length ? " Some foot crossings are covered; check the tide board before leaving." : " The low-tide foot crossing is exposed for now." : ""}`;
}

export function tideReport(s: AreaState): string {
  if (!s.area.tide) return "There is no coastal tide board here.";
  const station = s.area.tide.station, now = tideNow(s);
  const lines = [tideLine(s)!];
  lines.push(predictedHeight(s.tides, station, now) === undefined ? "No current NOAA prediction is available. This board is using the shared game tide estimate." : "Based on NOAA tide predictions, not a live water-level measurement.");
  for (const x of s.area.exits.filter(x => x.tide)) {
    let minutes = 0;
    const closed = tideShut(s, x);
    for (minutes = 5; minutes <= 24 * 60; minutes += 5) if (tideShut(s, x, now + minutes * MINUTE) !== closed) break;
    const wait = minutes > 60 ? `about ${Math.floor(minutes / 60)}h ${minutes % 60}m` : `about ${minutes} minutes`;
    lines.push(`${s.neighbourNames[x.to] ?? x.desc ?? x.dir}: ${closed ? "covered" : "open"}${minutes <= 24 * 60 ? `; ${closed ? "next crossing window in" : "closes in"} ${wait} of real time` : "; no change expected in the next day"}.`);
  }
  return lines.join("\n");
}

export function tideRefusal(s: AreaState): string {
  return `The tide cuts off the foot crossing, or is too close to covering it. Take the boat route or ${commandLink("tides", "check the tide board")} for the next crossing window.`;
}

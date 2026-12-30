import { describe, expect, it, vi } from "vitest";
import { NoaaTides, predictedHeight, simulatedHeight, TIDE_REFRESH_MS } from "../src/data/tides";
import { withConfig } from "../src/engine/config";
import { AreaState } from "../src/engine/state";
import { mulberry32 } from "../src/engine/rng";
import { tideHeight, tideLine, tideShut, tideReport } from "../src/engine/tides";
import { exitOpen } from "../src/engine/interact";
import { getArea } from "../src/world/world";

const DAY = 86_400_000, START = Date.UTC(2026, 11, 30), NOW = START + 12 * 3_600_000;
const station = "9435380";
const predictions = () => Array.from({ length: 720 }, (_, i) => ({ t: new Date(START + i * 360_000).toISOString().slice(0, 16).replace("T", " "), v: (1.3 + Math.cos(i / 20)).toFixed(3) }));
const response = (data: unknown) => ({ ok: true, status: 200, json: async () => data });

describe("NOAA tide predictions", () => {
  it("requests explicit GMT, metres and MLLW; caches resolved station tables", async () => {
    const fetch = vi.fn(async (_url: string) => response({ predictions: predictions() }));
    const source = new NoaaTides(fetch);
    const table = await source.table(station, NOW);
    expect(table?.points).toHaveLength(720);
    expect(await source.table(station, NOW + 60_000)).toBe(table);
    expect(fetch).toHaveBeenCalledTimes(1);
    const url = new URL(fetch.mock.calls[0]![0]);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ product: "predictions", datum: "MLLW", units: "metric", time_zone: "gmt", interval: "6", station, begin_date: "20261230", end_date: "20270101" });
    expect(predictedHeight(table, station, NOW)).toBeCloseTo(Number(predictions()[120]!.v));
  });

  it("keeps a still-useful forecast during failure, with retry backoff", async () => {
    const fetch = vi.fn(async (_url: string) => response({ predictions: predictions() }));
    const source = new NoaaTides(fetch), table = await source.table(station, NOW);
    fetch.mockRejectedValue(new Error("offline"));
    expect(await source.table(station, NOW + 7 * 3_600_000)).toBe(table);
    expect(await source.table(station, NOW + 7 * 3_600_000 + 1)).toBe(table);
    expect(fetch).toHaveBeenCalledTimes(2);
    await source.table(station, NOW + 7 * 3_600_000 + TIDE_REFRESH_MS);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(predictedHeight(table, station, NOW + 4 * DAY)).toBeUndefined();
  });

  it.each(["missing", "blank", "gap", "duplicate", "short", "error", "enormous"])("rejects %s forecasts instead of inventing water levels", async kind => {
    const points = predictions();
    if (kind === "blank") points[10]!.v = "";
    if (kind === "gap") points.splice(10, 1);
    if (kind === "duplicate") points[10]!.t = points[9]!.t;
    if (kind === "short") points.splice(20);
    if (kind === "enormous") points[10]!.v = "500";
    const data = kind === "missing" ? {} : kind === "error" ? { error: { message: "No data" } } : { predictions: points };
    const fetch = vi.fn(async (_url: string) => response(data));
    const source = new NoaaTides(fetch);
    expect(await source.table(station, NOW)).toBeUndefined();
    expect(await source.table(station, NOW + 1)).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("does not request unknown stations or mix station heights", async () => {
    const fetch = vi.fn(async (_url: string) => response({ predictions: predictions() }));
    const source = new NoaaTides(fetch);
    expect(await source.table("untrusted", NOW)).toBeUndefined();
    expect(fetch).not.toHaveBeenCalled();
    const table = await source.table(station, NOW);
    expect(predictedHeight(table, "9431647", NOW)).toBeUndefined();
    expect(predictedHeight(table, station, START - 1)).toBeUndefined();
  });

  it("aborts a stalled provider and releases the game to its fallback", async () => {
    vi.useFakeTimers();
    try {
      const source = new NoaaTides(async (_u, init) => new Promise((_resolve, reject) => init!.signal!.addEventListener("abort", () => reject(new Error("aborted")))));
      const pending = source.table(station, NOW);
      await vi.advanceTimersByTimeAsync(3_000);
      expect(await pending).toBeUndefined();
    } finally { vi.useRealTimers(); }
  });
});

describe("shared tidal crossings", () => {
  function setup(scale = 1) {
    const s = new AreaState(getArea("or_seal_shelf")!, withConfig({ time: { scale } }), mulberry32(1));
    s.now = NOW * scale;
    s.tides = { station, fetchedAt: NOW, points: Array.from({ length: 481 }, (_, i) => ({ at: NOW + i * 360_000, metres: 0.2 })) };
    return s;
  }
  it("gates both ends by water height, while leaving the boat passage open", () => {
    const s = setup(), foot = s.area.exits.find(x => x.tide)!, boat = s.area.exits.find(x => x.kind === "boat")!;
    const reverse = getArea(foot.to)!.exits.find(x => x.to === s.area.id)!;
    expect(tideShut(s, foot)).toBe(false);
    expect(tideShut(s, reverse)).toBe(false);
    s.tides!.points.forEach(p => p.metres = 2);
    expect(exitOpen(s, foot)).toBe(false);
    expect(exitOpen(s, reverse)).toBe(false);
    expect(exitOpen(s, boat)).toBe(true);
    expect(tideLine(s)).toContain("boat landing");
  });
  it("refuses to start a crossing just before water returns", () => {
    const s = setup(), foot = s.area.exits.find(x => x.tide)!;
    s.tides!.points[2]!.metres = 1.5;
    expect(tideHeight(s, station)).toBe(0.2);
    expect(tideShut(s, foot)).toBe(true);
  });
  it("uses real time across different game speeds and labels missing data honestly", () => {
    const a = setup(1), b = setup(120);
    a.tides = b.tides = undefined;
    expect(tideHeight(a, station)).toBe(tideHeight(b, station));
    expect(tideHeight(a, station)).toBe(simulatedHeight(station, NOW));
    expect(tideReport(a)).toContain("shared game tide estimate");
    expect(tideReport(a)).not.toContain("Based on NOAA tide predictions");
  });
  it("updates a forecast as time passes without another API request", () => {
    const s = setup(), foot = s.area.exits.find(x => x.tide)!;
    s.tides!.points.forEach((p, i) => { if (i >= 10) p.metres = 2; });
    expect(tideShut(s, foot)).toBe(false);
    s.now += 60 * 60_000;
    expect(tideShut(s, foot)).toBe(true);
    expect(tideReport(s)).toContain("not a live water-level measurement");
  });
});

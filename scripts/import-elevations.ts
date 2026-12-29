/** Cache public terrain samples offline. Run npm run world:elevations; --refresh resamples all points.
 * --input <JSON> accepts an { areas: AreaDef[] } export, including generated regions.
 * Batches are checkpointed so a failed request can be resumed without repeating successful calls.
 */
import { readFile, writeFile, rename } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { ELEVATION_ENDPOINT, elevationKey, parseElevations, type ElevationCache } from "../src/data/elevation";
import type { AreaDef, Coordinates } from "../src/engine/types";

async function main() {
  const args = process.argv.slice(2), input = args.indexOf("--input");
  // Match the engine's normal entry point before loading its mutually referenced world modules.
  if (input < 0) await import("../src/engine/engine");
  const areas: AreaDef[] = input >= 0 ? JSON.parse(await readFile(args[input + 1]!, "utf8")).areas
    : (await import("../src/world/world")).allAreas();
  const file = new URL("../src/world/elevations.json", import.meta.url);
  let cache: ElevationCache = { source: ELEVATION_ENDPOINT, updatedAt: "", points: {} };
  try { cache = JSON.parse(await readFile(file, "utf8")); }
  catch (err) { if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err; }
  const unique = new Map<string, Coordinates>();
  for (const a of areas) if (a.coords) {
    const { lat, lon } = a.coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error(`Invalid coordinates: ${a.id}`);
    unique.set(elevationKey(a.coords), a.coords);
  }
  // Hand estimates ("estimate") are always replaced by a real sample.
  const pending = [...unique].filter(([key]) => args.includes("--refresh") || !cache.points[key] || cache.points[key]!.dataset === "estimate");
  console.log(`${unique.size} coordinate pairs; ${pending.length} need elevation samples.`);
  for (let i = 0; i < pending.length; i += 100) {
    const coords = pending.slice(i, i + 100).map(([, c]) => c);
    const url = new URL(ELEVATION_ENDPOINT);
    url.searchParams.set("locations", coords.map(elevationKey).join("|"));
    url.searchParams.set("interpolation", "bilinear");
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`Elevation service HTTP ${res.status}; completed batches remain cached. Run again to resume.`);
    Object.assign(cache.points, parseElevations(await res.json(), coords));
    cache.source = ELEVATION_ENDPOINT; cache.updatedAt = new Date().toISOString();
    // One point per line makes source changes reviewable, with an atomic checkpoint after each batch.
    const entries = Object.entries(cache.points).sort(([a], [b]) => a.localeCompare(b));
    const text = `{\n  "source": ${JSON.stringify(cache.source)},\n  "updatedAt": ${JSON.stringify(cache.updatedAt)},\n  "points": {\n`
      + entries.map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n  }\n}\n";
    const temp = new URL(`${file.href}.tmp`);
    await writeFile(temp, text); await rename(temp, file);
    console.log(`Cached ${Math.min(i + 100, pending.length)}/${pending.length} new samples.`);
    if (i + 100 < pending.length) await setTimeout(1100);
  }
}
main().catch(err => { console.error(err); process.exitCode = 1; });

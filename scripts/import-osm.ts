// Build a world file from OpenStreetMap places around a point.
//
//   npm run world:import -- --lat 45.52 --lon -122.68 --radius 800 --out world/generated/test.json
//
// Calls the Overpass API once (see the usage notes in src/data/places.ts). The
// output is a derivative database of OSM data under the ODbL; keep its attribution.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { OSM_ATTRIBUTION, buildWorld, fetchPlaces } from "../src/data/places";
import type { FetchLike } from "../src/data/weather";

function parseArgs(argv: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split("=", 2);
      if (v !== undefined) out[k!] = v;
      else out[k!] = argv[++i] ?? "";
    }
  }
  return out;
}

function usage(msg?: string): never {
  if (msg) console.error(`error: ${msg}`);
  console.error(
    "usage: npm run world:import -- --lat <deg> --lon <deg> [--radius <m, default 800>] " +
      "[--neighbors <n, default 3>] [--out <file, default world/generated/world.json>]",
  );
  process.exit(2);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const lat = Number(args.lat);
  const lon = Number(args.lon);
  const radius = Number(args.radius ?? 800);
  const neighbors = Number(args.neighbors ?? 3);
  const out = args.out ?? "world/generated/world.json";
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) usage("--lat must be a number between -90 and 90");
  if (!Number.isFinite(lon) || lon < -180 || lon > 180) usage("--lon must be a number between -180 and 180");
  if (!Number.isFinite(radius) || radius <= 0 || radius > 5000) usage("--radius must be 1..5000 metres");
  if (!Number.isInteger(neighbors) || neighbors < 1) usage("--neighbors must be a positive integer");

  const center = { lat, lon };
  console.log(`Querying Overpass for places within ${radius} m of ${lat}, ${lon} ...`);
  let places;
  try {
    places = await fetchPlaces(globalThis.fetch as unknown as FetchLike, center, radius);
  } catch (err) {
    console.error(`Overpass request failed: ${err instanceof Error ? err.message : String(err)}`);
    console.error("Nothing was written. Try again later, or with a smaller --radius.");
    process.exit(1);
  }
  if (places.length === 0) {
    console.error("No usable places found; nothing was written. Try a larger --radius.");
    process.exit(1);
  }

  const areas = buildWorld(places, { maxNeighbors: neighbors });
  const world = {
    attribution: OSM_ATTRIBUTION,
    generatedAt: new Date().toISOString(),
    center: { ...center, radiusM: radius },
    areas,
  };
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(world, null, 2) + "\n");
  console.log(`Wrote ${areas.length} areas to ${out}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack ?? err.message : err);
  process.exit(1);
});

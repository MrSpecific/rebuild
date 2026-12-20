// Build a world file from OpenStreetMap places around a point.
//
//   npm run world:import -- --lat 45.52 --lon -122.68 --radius 800 --out world/generated/test.json
//
// Options:
//   --zone <id> --name <text> --desc <text>   region details written into the file (for addGeneratedZone)
//   --save-raw <file>    also keep the raw Overpass response, so later builds can run offline
//   --input <file>       build from a saved Overpass response instead of querying (no network)
//
// Every build is checked with the world validator; problems are printed (and nothing is written
// if the generated areas would break the world).
//
// Calls the Overpass API once (see the usage notes in src/data/places.ts). The
// output is a derivative database of OSM data under the ODbL; keep its attribution.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { OSM_ATTRIBUTION, buildWorld, overpassQuery, OVERPASS_ENDPOINT, OVERPASS_USER_AGENT, parseOverpass, slugify } from "../src/data/places";
import { validateWorld } from "../src/world/validate";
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
      "[--neighbors <n, default 3>] [--out <file, default world/generated/world.json>] " +
      "[--zone <id>] [--name <text>] [--desc <text>] [--save-raw <file>] [--input <saved overpass json>]",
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
  let raw: unknown;
  if (args.input) {
    console.log(`Reading saved Overpass data from ${args.input} ...`);
    raw = JSON.parse(await readFile(args.input, "utf8"));
  } else {
    console.log(`Querying Overpass for places within ${radius} m of ${lat}, ${lon} ...`);
    try {
      const fetch = globalThis.fetch as unknown as FetchLike;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 60_000);
      const res = await fetch(OVERPASS_ENDPOINT, {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": OVERPASS_USER_AGENT },
        body: `data=${encodeURIComponent(overpassQuery(center, radius))}`,
      });
      if (!res.ok) throw new Error(`Overpass HTTP ${res.status}`);
      raw = await res.json();
      clearTimeout(timer);
    } catch (err) {
      console.error(`Overpass request failed: ${err instanceof Error ? err.message : String(err)}`);
      console.error("Nothing was written. Try again later, or with a smaller --radius.");
      process.exit(1);
    }
    if (args["save-raw"]) {
      await mkdir(dirname(args["save-raw"]), { recursive: true });
      await writeFile(args["save-raw"], JSON.stringify(raw) + "\n");
      console.log(`Saved the raw response to ${args["save-raw"]} (reuse it with --input).`);
    }
  }
  const places = parseOverpass(raw);
  if (places.length === 0) {
    console.error("No usable places found; nothing was written. Try a larger --radius.");
    process.exit(1);
  }

  const areas = buildWorld(places, { maxNeighbors: neighbors });
  const zoneId = args.zone ?? `gen_${slugify(args.name ?? `${lat.toFixed(3)}_${lon.toFixed(3)}`).replace(/-/g, "_")}`;
  const zone = { id: zoneId, name: args.name ?? `Near ${lat.toFixed(3)}, ${lon.toFixed(3)}`, desc: args.desc ?? "Ruins built from real map data." };
  for (const a of areas) a.zone = zoneId;
  // Check it the way the game will: as its own region, hub made safe like addGeneratedZone does.
  const hub = areas.find((a) => a.safe) ?? areas[0]!;
  const issues = validateWorld(areas.map((a) => (a.id === hub.id ? { ...a, safe: true } : a)), [{ ...zone, hub: hub.id }])
    .filter((x) => areas.some((a) => x.startsWith(`${a.id}:`) || x.startsWith(`${a.id} `)));
  if (issues.length) {
    console.error(`The generated areas have ${issues.length} problem(s); nothing was written:`);
    for (const i of issues) console.error(`  - ${i}`);
    process.exit(1);
  }
  const counts: Record<string, number> = {};
  for (const p of places) counts[p.category] = (counts[p.category] ?? 0) + 1;
  console.log(`Places by kind: ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  const world = {
    attribution: OSM_ATTRIBUTION,
    zone: { ...zone, hub: hub.id },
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

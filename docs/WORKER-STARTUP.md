# Worker startup CPU

Cloudflare validates module initialization before accepting a Worker version. Error `10021: Script startup exceeded CPU time limit` concerns the [one-second startup CPU limit](https://developers.cloudflare.com/workers/observability/errors/#validation-errors-10021), not the request-handler CPU budget. Increasing request CPU limits does not address this failure.

This game assembles the shared world during module initialization. Keep `minify: true` in `wrangler.jsonc` to reduce parsing cost; `upload_source_maps: true` preserves useful production stack traces. Portland's street builder rejects distant coordinates before exact distance calculations, preserves stable nearest-neighbor ordering, and uses a set to deduplicate corners. NPC home lookups are indexed once instead of rescanning the entire catalog for each location.

Run `npm run profile:startup` to build the configured Worker and capture local startup in `.wrangler/startup.cpuprofile`. Open that file in Chrome DevTools or VS Code's CPU profile viewer. This command uses a local inspector port and does not deploy. Run it separately from the test suite to reduce measurement noise. Local hardware differs from Cloudflare's runtime; use these profiles to compare bottlenecks, not to claim a remote CPU allowance.

After changing generation logic, compare the assembled world with the previous build and run `npm run check`. In the initial optimization, serialized output for all 2,378 areas and 49 zones was identical, including exits, scenery, spawns and elevations. Local sampled active startup fell from about 243 ms to 125 ms; the uncompressed bundle fell from about 6.55 MiB to 4.53 MiB. These are individual local captures, not guaranteed deployment timings.

A dry run checks bundling but does not reproduce Cloudflare's deployment CPU validation. `wrangler versions upload` validates and stages a version without automatically sending it live; `wrangler deploy` validates and deploys. Use the existing account and configuration, preserve remote settings, and inspect the returned startup time. Do not work around the limit by stripping locations, changing persistent IDs, or dropping authored spawns.

Cloudflare accepted the optimized build on 2026-12-29 UTC and reported 259 ms startup time (version `191640ea-699c-4391-a248-696665e1a016`, staged without changing production traffic).

Cloudflare recommends evaluating a migration to `cf` 1.0 for existing Wrangler projects via `cf migrate`. Treat that as a separate maintenance change requiring approval; this fix uses the project's installed Wrangler and existing configuration.

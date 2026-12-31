# Worker startup

Cloudflare error 10021 with “Script startup exceeded CPU time limit” concerns module parsing and top-level execution, before handlers run. The startup budget is separate from request CPU settings. Increasing request CPU limits does not address it. See [Cloudflare's startup limits](https://developers.cloudflare.com/workers/platform/limits/#worker-startup-time).

`initializeWorld()` in `src/world/world.ts` builds the static world once per isolate. Worker `setup()` calls it during request or Durable Object initialization. Public world lookup/build functions also initialize it for authoring tools. Importing world modules alone must not generate Portland's streets/buildings, weave the world NPCs, or construct the atlas. Repeated initialization reuses the same objects. Initialization failures remain failures instead of replaying mutations against partial state.

Code that reads `ZONES`, world-registered templates, or the `MISSING_*` validation exports directly must call `initializeWorld()` first. Tests do this in `test/fixtures/world.ts`; tools without world lookups do it explicitly. `test/startup.test.ts` starts with fresh modules and verifies deferred generation, host/tool entry points, and idempotence. The existing world and travel tests verify the initialized content and runtime additions.

The optional Anthropic SDK loads on the first GM request, with its client reused afterward. No game data is removed, and no saved player or Durable Object storage format changes for these optimizations.

Keep `minify: true` and `uploadSourceMaps: true` in `wrangler.config.ts`: the large content catalog still needs parsing. Existing nearest-corner filtering and indexed NPC home lookups also remain useful for keeping the first request's initialization work bounded as the world grows.

## Checking a change

Run `npm run profile:startup`. It builds the Worker, reports local sampled active time, garbage collection and bundle size, and writes `.wrangler/startup.cpuprofile`. Compare captures on the same machine under similar load; local milliseconds are **not** Cloudflare's deployment measurement. Open the profile in DevTools or VS Code, using the matching `.cloudflare/output/v1/workers/default/bundle/index.js.map` to interpret minified locations.

`npm run deploy` now runs tests, profiles startup, and deploys the exact profiled build with `cf deploy --prebuilt`. Profiling failures stop deployment. The cold-start regression test catches accidental reintroduction of eager world generation; the profile exposes growth in other top-level work. Cloudflare's upload validation remains the authoritative startup check.

To validate a candidate on Cloudflare without switching live traffic, run `cf workers versions create --prebuilt` after building/profiling it. This uploads an undeployed version. Use `cf workers versions get` to inspect its `startup_time_ms`; keep the Worker name, bindings, and Durable Object classes unchanged.

## December 2026 validation

Before/after serialization hashes matched for all 2,483 rooms, 56 zones, 1,476 places, 1,146 templates, 233 characters, 262 quests and 27 plots. Local sampled active startup fell from 167.609 ms to 92.683 ms in these captures. Cloudflare accepted candidate `d76d7ec2-d285-4f36-b3fd-bb573171863e` with `startup_time_ms: 629`, below its 1,000 ms startup limit. This is measured headroom for that build, not a guarantee for future content growth. The candidate was uploaded without switching live traffic.

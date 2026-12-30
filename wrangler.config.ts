import { defineWranglerConfig } from "wrangler/experimental-config";

// Build settings only. `cf` uses Wrangler to bundle the Worker; everything about the deployed
// Worker (name, domains, vars, Durable Objects) is in cloudflare.config.ts.
export default defineWranglerConfig({
  // Reduce parsing/startup CPU for the world catalog; keep readable production stack traces.
  minify: true,
  uploadSourceMaps: true,
  assetsDirectory: "public",
  // The Worker's Env type is written by hand in src/worker/shared.ts.
  types: { generate: false },
});

import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
  worker: {
    // The live world belongs to this Worker name. Renaming it would start an empty one.
    name: "rebuild",
    compatibilityDate: "2026-12-01",
    entrypoint: "src/worker/index.ts",
    // Served at the custom domains, with the workers.dev address kept as a fallback.
    // Each domain needs to be a zone on the same Cloudflare account.
    workersDev: true,
    domains: ["rebuild.willchristenson.com", "rebuild.crosstheboard.org"],
    assets: { runWorkerFirst: ["/api/*", "/ws"] },
    // The Durable Object classes that hold the live world and its accounts. These replace the old
    // `migrations` list. Never mark one "deleted" or change its storage: that erases its data.
    exports: {
      AreaDO: exports.durableObject({ storage: "sqlite" }),
      WorldDO: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      AREA: bindings.durableObject({ worker: "rebuild", exportName: "AreaDO" }),
      WORLD: bindings.durableObject({
        worker: "rebuild",
        exportName: "WorldDO",
      }),
      ASSETS: bindings.assets(),
      PUBLIC_APP_URL: bindings.text("https://rebuild.crosstheboard.org"),
      // Set a sender on your verified Resend domain. RESEND_API_KEY is a Worker secret: see docs/EMAIL.md.
      EMAIL_FROM: bindings.text("info@rebuild.crosstheboard.org"),
      // "procedural" (offline, free) or "open-meteo" (real-world weather where areas have coordinates).
      WEATHER: bindings.text("open-meteo"),
      TIDES: bindings.text("noaa"),
      // Optional: real-world coordinates for the hand-built starter regions, e.g. "45.52,-122.68".
      OLDTOWN_COORDS: bindings.text(""),
      RIVERSIDE_COORDS: bindings.text(""),
      // Optional JSON overrides for src/engine/config.ts, e.g. "{\"time\":{\"scale\":8}}".
      CONFIG_JSON: bindings.text(""),
      // Comma-separated account names with admin powers (@ commands and the admin panel).
      // Trusted immutable account names only; local testing can override this in .dev.vars.
      // MrSpecific's original account key is ash; character renames do not change it.
      ADMINS: bindings.text("ash"),
    },
  },
});

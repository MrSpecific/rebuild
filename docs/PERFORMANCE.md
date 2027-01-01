# Action response performance

Run `npm run profile:actions` for a repeatable local CPU benchmark. It creates disposable
starter and loaded-backpack characters, warms the engine, and reports median and p95
milliseconds over 100 samples. Use `SAMPLES=500 npm run profile:actions` for a longer run.
The fixture fixes game time and random IDs; it never connects to production or loads saved players.

The `command` stage runs `score`. `suggestions` builds and serializes the autocomplete
choices. `status` includes those choices, inventory, action controls, trading, and jobs;
do not add `suggestions` and `status` together. These timings exclude world initialization,
durable storage, RPCs, network transit, and browser rendering. They are not end-to-end latency.

For a Node CPU profile:

```sh
node --cpu-prof --cpu-prof-dir=/tmp --import tsx scripts/profile-actions.ts
```

Open the resulting `.cpuprofile` in DevTools or VS Code. TypeScript loader frames may
refer to generated JavaScript line numbers; use function names to locate the source.
Run before/after benchmarks with the same fixture and without profiling enabled for
the timing comparison. Run benchmarks separately from the test suite to avoid CPU contention.

## January 2027 optimization

On the same local machine, with 138 entities including 120 additional inventory items:

| Stage | Before median / p95 | After median / p95 |
| --- | --- | --- |
| Suggestions | 14.02 / 15.92 ms | 9.89 / 10.74 ms |
| Status preparation | 17.32 / 19.28 ms | 12.78 / 13.92 ms |

The changes reuse counts and recursive carrying weights within a suggestion pass, retain
the sorted static command dictionary, and test individual tool capabilities without
allocating a complete capability list. The next suggestion pass always starts fresh;
changing inventory, equipment, light, or time must be reflected immediately. The catalog
cache is initialized on first use to avoid adding work to Worker startup.

## Checking remaining live delays

Use a bounded `wrangler tail rebuild --format json` capture while reproducing the affected
action. Separate WebSocket actions from alarms and RPCs. `cpuTime` measures execution;
`wallTime` can include storage, network, and background work after the reply. A slow alarm
alone does not establish the player's response time. Compare a cold first action or area
arrival with repeated warm actions before choosing the next optimization.

For CPU-heavy actions, extend the local fixture to match the affected inventory, place,
and command. For low-CPU but slow responses, trace loading, durable commits, and required
cross-object requests. Preserve character-save durability and authorization checks when
moving work off the response path. Local responses already precede neighboring-area host
requests; tests in `test/faster-host.test.ts` protect that ordering.

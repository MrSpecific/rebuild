import { defineConfig } from "vitest/config";
import { WorldTestSequencer } from "./test/sequencer";

export default defineConfig({ test: {
  setupFiles: ["./test/fixtures/quiet-people.ts", "./test/fixtures/even-stock.ts", "./test/fixtures/world.ts"],
  sequence: { sequencer: WorldTestSequencer },
} });

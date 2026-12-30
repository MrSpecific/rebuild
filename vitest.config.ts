import { defineConfig } from "vitest/config";

export default defineConfig({ test: { setupFiles: ["./test/fixtures/quiet-people.ts", "./test/fixtures/even-stock.ts"] } });

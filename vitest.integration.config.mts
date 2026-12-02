import path from "node:path";
import { defineConfig } from "vitest/config";

const serverConditions = ["react-server", "node"];

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
    conditions: serverConditions,
  },
  ssr: { resolve: { conditions: serverConditions, externalConditions: ["react-server"] } },
  test: {
    name: "integration",
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    globalSetup: ["./tests/integration/global-setup.ts"],
    setupFiles: ["./tests/setup/integration-env.ts"],
    fileParallelism: false,
    maxWorkers: 1,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});

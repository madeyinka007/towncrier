import { defineConfig } from "vitest/config";
import base from "./vitest.config.mts";

/**
 * Coverage gate (constitution §12.4): ≥ 80% lines on src/server/services and src/lib, measured
 * across unit, component AND integration tests (services are exercised against real PostgreSQL).
 * Needs the test database: docker compose --profile test up -d db-test
 */
export default defineConfig({
  test: {
    projects: [...(base.test?.projects ?? []), "./vitest.integration.config.mts"],
    coverage: {
      provider: "v8",
      include: ["src/server/services/**", "src/lib/**"],
      exclude: ["**/*.test.*"],
      thresholds: { lines: 80 },
      reporter: ["text-summary", "text"],
    },
  },
});

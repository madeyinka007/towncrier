import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const alias = { "@": path.resolve(import.meta.dirname, "src") };

// `server-only` throws unless resolved under the `react-server` condition (research.md R-16).
const serverConditions = ["react-server", "node"];

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias, conditions: serverConditions },
        ssr: { resolve: { conditions: serverConditions, externalConditions: ["react-server"] } },
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
          setupFiles: ["./tests/setup/unit-env.ts"],
        },
      },
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: "component",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./tests/setup/component.ts"],
        },
      },
    ],
  },
});

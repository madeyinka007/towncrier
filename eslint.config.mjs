import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import jsxA11y from "eslint-plugin-jsx-a11y";

// Layer boundaries from constitution Principle II and §15.5.
const PRESENTATION_FORBIDDEN = [
  {
    group: ["drizzle-orm", "drizzle-orm/*", "pg"],
    message: "Presentation code must not talk to the database (constitution Principle II).",
  },
  {
    group: ["@/server/db", "@/server/db/*", "@/server/db/**"],
    message: "Presentation code must not import the DB client or schema (constitution §15.5).",
  },
];

const LIB_FORBIDDEN = [
  {
    group: ["@/server", "@/server/*", "@/server/**", "drizzle-orm", "drizzle-orm/*"],
    message: "src/lib holds framework-agnostic utilities and must not depend on src/server.",
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // eslint-config-next already registers the jsx-a11y plugin; reuse its recommended rules.
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // Scroll containers are labelled regions that must be keyboard reachable (WCAG 2.1.1).
      "jsx-a11y/no-noninteractive-tabindex": ["error", { roles: ["tabpanel", "region"], tags: [] }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", ignoreRestSiblings: true },
      ],
      "no-console": "error",
    },
  },
  {
    files: ["src/app/**", "src/components/**"],
    rules: { "no-restricted-imports": ["error", { patterns: PRESENTATION_FORBIDDEN }] },
  },
  {
    files: ["src/lib/**"],
    rules: { "no-restricted-imports": ["error", { patterns: LIB_FORBIDDEN }] },
  },
  {
    files: ["src/lib/logger.ts", "src/server/db/seed.ts", "scripts/**", "tests/**", "*.config.*"],
    rules: { "no-console": "off" },
  },
  {
    // Playwright fixtures receive a `use` callback that is not a React hook.
    files: ["tests/e2e/**"],
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "drizzle/**",
    "next-env.d.ts",
    "test-results/**",
    "playwright-report/**",
    ".lighthouseci/**",
  ]),
]);

export default eslintConfig;

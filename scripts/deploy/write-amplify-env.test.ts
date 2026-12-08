import { describe, expect, it } from "vitest";
import { serverEnvSchema } from "@/config/env";
import { buildEnvFile, SERVER_ENV_KEYS } from "./write-amplify-env.mjs";

describe("write-amplify-env", () => {
  it("allowlists every variable the server validates at startup, and nothing else", () => {
    // NEXT_PUBLIC_* included: env.ts parses process.env as a whole, which build-time inlining
    // does not cover (staging 500 on 2026-12-07).
    const schemaKeys = Object.keys(serverEnvSchema.shape).filter(
      (k) => k !== "NODE_ENV" && k !== "GIT_SHA",
    );
    expect([...SERVER_ENV_KEYS].sort()).toEqual(schemaKeys.sort());
    expect(SERVER_ENV_KEYS).not.toContain("MIGRATION_DATABASE_URL");
  });

  it("writes set values single-quoted, skips empty ones and adds GIT_SHA", () => {
    const body = buildEnvFile({
      SITE_ENV: "preview",
      DATABASE_URL: "postgres://app:pw@host/db?sslmode=require",
      AUTH_SECRET: "",
      MIGRATION_DATABASE_URL: "postgres://ddl@host/db",
      NEXT_PUBLIC_SITE_URL: "https://staging.example.com",
      AWS_COMMIT_ID: "abc123",
    });
    expect(body).toBe(
      "SITE_ENV='preview'\nNEXT_PUBLIC_SITE_URL='https://staging.example.com'\nDATABASE_URL='postgres://app:pw@host/db?sslmode=require'\nGIT_SHA='abc123'\n",
    );
  });

  it("rejects values dotenv would alter, naming only the key", () => {
    expect(() => buildEnvFile({ IP_HASH_SECRET: "abc$def" })).toThrow(/^IP_HASH_SECRET contains/);
    expect(() => buildEnvFile({ IP_HASH_SECRET: "abc$def" })).not.toThrow(/abc/);
  });
});

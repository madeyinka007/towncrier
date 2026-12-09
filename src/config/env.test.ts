import { describe, expect, it } from "vitest";
import { serverEnvSchema } from "./env";
import { TEST_ENV } from "../../tests/setup/test-env";

const parse = (extra: Record<string, string>) =>
  serverEnvSchema.safeParse({ ...TEST_ENV, ...extra });

describe("server env (feature 002 additions)", () => {
  it("defaults the reader-accounts flag to off and tip retention to 365 days", () => {
    const result = parse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.FEATURE_READER_ACCOUNTS).toBe(false);
      expect(result.data.TIP_RETENTION_DAYS).toBe(365);
    }
  });

  it("rejects a tip retention period longer than 12 months (§8.9)", () => {
    expect(parse({ TIP_RETENTION_DAYS: "366" }).success).toBe(false);
    expect(parse({ TIP_RETENTION_DAYS: "0" }).success).toBe(false);
    expect(parse({ TIP_RETENTION_DAYS: "90" }).success).toBe(true);
  });

  it("requires AUTH_SECRET and EMAIL_FROM when reader accounts are enabled", () => {
    expect(
      parse({ FEATURE_READER_ACCOUNTS: "true", AUTH_SECRET: "", EMAIL_FROM: "" }).success,
    ).toBe(false);
    expect(
      parse({
        FEATURE_READER_ACCOUNTS: "true",
        AUTH_SECRET: "a".repeat(32),
        EMAIL_FROM: "Towncrier <signin@localhost>",
      }).success,
    ).toBe(true);
  });

  it("refuses outbox or log email transports in production", () => {
    const base = {
      SITE_ENV: "production",
      FEATURE_READER_ACCOUNTS: "true",
      AUTH_SECRET: "a".repeat(32),
      EMAIL_FROM: "Towncrier <signin@example.org>",
    };
    expect(parse({ ...base, EMAIL_TRANSPORT: "outbox" }).success).toBe(false);
    expect(parse({ ...base, EMAIL_TRANSPORT: "postmark" }).success).toBe(false);
    expect(
      parse({ ...base, EMAIL_TRANSPORT: "postmark", POSTMARK_SERVER_TOKEN: "token" }).success,
    ).toBe(true);
  });
});

describe("server env (feature 003 additions)", () => {
  const issue = (extra: Record<string, string>, key: string) => {
    const result = parse(extra);
    return result.success ? undefined : result.error.issues.find((i) => i.path[0] === key)?.message;
  };

  it("keeps the management route off and real uploads by default", () => {
    const result = parse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.FEATURE_MANAGE_ROUTE).toBe(false);
      expect(result.data.IMAGE_UPLOAD_TRANSPORT).toBe("cloudinary");
    }
  });

  it("allows the management route outside production", () => {
    expect(parse({ SITE_ENV: "preview", FEATURE_MANAGE_ROUTE: "true" }).success).toBe(true);
    expect(parse({ SITE_ENV: "local", FEATURE_MANAGE_ROUTE: "true" }).success).toBe(true);
  });

  it("refuses the management route in production (§7.1, §14.5)", () => {
    expect(
      issue({ SITE_ENV: "production", FEATURE_MANAGE_ROUTE: "true" }, "FEATURE_MANAGE_ROUTE"),
    ).toBe("must be false in production");
    expect(parse({ SITE_ENV: "production", FEATURE_MANAGE_ROUTE: "false" }).success).toBe(true);
  });

  it("refuses the fake upload transport in production", () => {
    expect(
      issue({ SITE_ENV: "production", IMAGE_UPLOAD_TRANSPORT: "fake" }, "IMAGE_UPLOAD_TRANSPORT"),
    ).toBe("must be cloudinary in production");
    expect(parse({ SITE_ENV: "preview", IMAGE_UPLOAD_TRANSPORT: "fake" }).success).toBe(true);
  });
});

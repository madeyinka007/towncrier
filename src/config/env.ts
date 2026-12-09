import "server-only";
import { z } from "zod";

export { publicEnv } from "./public-env";

const secret = z.string().min(32, "must be at least 32 characters");

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() !== "" ? v : undefined));

const booleanFlag = z
  .enum(["true", "false", "1", "0", ""])
  .optional()
  .transform((v) => v === "true" || v === "1");

export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    SITE_ENV: z.enum(["local", "preview", "production"]),
    NEXT_PUBLIC_SITE_URL: z.url(),
    DATABASE_URL: z.url(),
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    IP_HASH_SECRET: secret,
    FORM_SIGNING_SECRET: secret,
    REVALIDATE_SECRET: secret,
    TRUSTED_PROXY_HEADER: z
      .string()
      .min(1)
      .transform((h) => h.toLowerCase()),
    /** 0 = left-most entry; N ≥ 1 = Nth entry from the right of an appended chain (§11.4). */
    TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    CLOUDINARY_API_KEY: z.string().min(1),
    CLOUDINARY_API_SECRET: z.string().min(1),
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1),
    GIT_SHA: z.string().default("dev"),
    // Feature 002 ------------------------------------------------------------------------------
    /** Tips are kept at most 12 months; only a shorter period may be configured (§8.9). */
    TIP_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(365),
    /** Release B switch (research.md R-19). Read only through src/config/features.ts. */
    FEATURE_READER_ACCOUNTS: booleanFlag,
    AUTH_SECRET: optionalNonEmpty,
    EMAIL_TRANSPORT: z.enum(["postmark", "outbox", "log"]).default("outbox"),
    POSTMARK_SERVER_TOKEN: optionalNonEmpty,
    EMAIL_FROM: optionalNonEmpty,
    GOOGLE_CLIENT_ID: optionalNonEmpty,
    GOOGLE_CLIENT_SECRET: optionalNonEmpty,
    APPLE_CLIENT_ID: optionalNonEmpty,
    APPLE_TEAM_ID: optionalNonEmpty,
    APPLE_KEY_ID: optionalNonEmpty,
    APPLE_PRIVATE_KEY: optionalNonEmpty,
    // Feature 003 ------------------------------------------------------------------------------
    /** The /manage route (constitution v4 §7.1). Read only through src/config/features.ts. */
    FEATURE_MANAGE_ROUTE: booleanFlag,
    /** `fake` stores nothing and is for CI/E2E only (research.md R-08). */
    IMAGE_UPLOAD_TRANSPORT: z.enum(["cloudinary", "fake"]).default("cloudinary"),
  })
  .superRefine((value, ctx) => {
    const require = (key: keyof typeof value, message: string) =>
      ctx.addIssue({ code: "custom", path: [key], message });
    // Feature 003: the open management route never runs in production (§7.1, §14.5).
    if (value.SITE_ENV === "production" && value.FEATURE_MANAGE_ROUTE) {
      require("FEATURE_MANAGE_ROUTE", "must be false in production");
    }
    if (value.SITE_ENV === "production" && value.IMAGE_UPLOAD_TRANSPORT === "fake") {
      require("IMAGE_UPLOAD_TRANSPORT", "must be cloudinary in production");
    }
    if (!value.FEATURE_READER_ACCOUNTS) return;
    if (!value.AUTH_SECRET || value.AUTH_SECRET.length < 32) {
      require("AUTH_SECRET", "must be at least 32 characters when reader accounts are enabled");
    }
    if (!value.EMAIL_FROM) require("EMAIL_FROM", "is required when reader accounts are enabled");
    if (value.SITE_ENV === "production" && value.EMAIL_TRANSPORT !== "postmark") {
      require("EMAIL_TRANSPORT", "must be postmark in production");
    }
    if (value.EMAIL_TRANSPORT === "postmark" && !value.POSTMARK_SERVER_TOKEN) {
      require("POSTMARK_SERVER_TOKEN", "is required when EMAIL_TRANSPORT=postmark");
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

/**
 * Parsed once at startup; the process fails fast on missing or invalid values (§4.5).
 * `SKIP_ENV_VALIDATION=1` is honoured only for `next build` inside the Docker builder, where
 * runtime secrets must not exist (§13.1). Nothing reads secrets during that build because every
 * route renders per request (research.md R-02).
 */
function parseServerEnv(): ServerEnv {
  const result = serverEnvSchema.safeParse(process.env);
  if (result.success) return result.data;
  if (process.env.SKIP_ENV_VALIDATION === "1") {
    return process.env as unknown as ServerEnv;
  }
  const issues = result.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const env: ServerEnv = parseServerEnv();

export const isProduction = env.SITE_ENV === "production";

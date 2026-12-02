import "server-only";
import { z } from "zod";

export { publicEnv } from "./public-env";

const secret = z.string().min(32, "must be at least 32 characters");

const serverEnvSchema = z.object({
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
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1),
  GIT_SHA: z.string().default("dev"),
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

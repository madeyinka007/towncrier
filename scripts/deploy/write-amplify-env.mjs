/**
 * Runs inside the AWS Amplify build only (constitution §11.5 exception, §13.4).
 *
 * Amplify does not pass environment variables to the Next.js SSR runtime, so the server
 * variables set on the Amplify branch are written to `.env.production`, which `next start`
 * loads at runtime. Only the allowlisted keys below are written, never MIGRATION_DATABASE_URL
 * (the app has no DDL rights, §11.7). The NEXT_PUBLIC_* keys in serverEnvSchema are included:
 * `next build` inlines only literal `process.env.NEXT_PUBLIC_X` reads, but src/config/env.ts
 * validates the whole `process.env` at startup, so they must exist at runtime too.
 * Values are never printed. GIT_SHA comes from Amplify's AWS_COMMIT_ID so /api/health reports
 * the deployed commit.
 */
import { writeFileSync } from "node:fs";

/** Keep in sync with serverEnvSchema (checked by write-amplify-env.test.ts). */
export const SERVER_ENV_KEYS = [
  "SITE_ENV",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
  "DATABASE_URL",
  "DB_POOL_MAX",
  "IP_HASH_SECRET",
  "FORM_SIGNING_SECRET",
  "REVALIDATE_SECRET",
  "TRUSTED_PROXY_HEADER",
  "TRUSTED_PROXY_HOPS",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "TIP_RETENTION_DAYS",
  "FEATURE_READER_ACCOUNTS",
  "AUTH_SECRET",
  "EMAIL_TRANSPORT",
  "POSTMARK_SERVER_TOKEN",
  "EMAIL_FROM",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "APPLE_CLIENT_ID",
  "APPLE_TEAM_ID",
  "APPLE_KEY_ID",
  "APPLE_PRIVATE_KEY",
  "FEATURE_MANAGE_ROUTE",
  "IMAGE_UPLOAD_TRANSPORT",
];

/**
 * Builds the file body. Values are single-quoted so dotenv takes them literally; a value that
 * contains a quote, `$` (dotenv-expand) or a line break is rejected by key name only.
 * Multi-line keys such as APPLE_PRIVATE_KEY are entered with `\n` escapes (see .env.example).
 */
export function buildEnvFile(env) {
  const lines = [];
  for (const key of SERVER_ENV_KEYS) {
    const value = env[key];
    if (value === undefined || value === "") continue;
    if (/['$\r\n]/.test(value)) {
      throw new Error(`${key} contains ' or $ or a line break; regenerate or escape it.`);
    }
    lines.push(`${key}='${value}'`);
  }
  if (env.AWS_COMMIT_ID) lines.push(`GIT_SHA='${env.AWS_COMMIT_ID.replace(/[^0-9a-f]/gi, "")}'`);
  return `${lines.join("\n")}\n`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const body = buildEnvFile(process.env);
    writeFileSync(".env.production", body, { mode: 0o600 });
    console.log(`Wrote ${body.trim().split("\n").length} server variables to .env.production.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

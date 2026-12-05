// Deterministic, non-secret values so `src/config/env.ts` parses in tests.
export const TEST_ENV: Record<string, string> = {
  NODE_ENV: "test",
  SITE_ENV: "local",
  NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
  DATABASE_URL: "postgres://towncrier_app:app_password@127.0.0.1:5433/towncrier_test",
  MIGRATION_DATABASE_URL:
    "postgres://towncrier_migrator:migrator_password@127.0.0.1:5433/towncrier_test",
  IP_HASH_SECRET: "test-ip-hash-secret-0123456789abcdef",
  FORM_SIGNING_SECRET: "test-form-signing-secret-0123456789",
  REVALIDATE_SECRET: "test-revalidate-secret-0123456789ab",
  TRUSTED_PROXY_HEADER: "x-real-ip",
  CLOUDINARY_API_KEY: "test-key",
  CLOUDINARY_API_SECRET: "test-secret",
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: "demo",
  // Feature 002 Release B services sign intents and OAuth state; the flag itself stays off.
  AUTH_SECRET: "test-auth-secret-0123456789abcdef0123",
  EMAIL_TRANSPORT: "log",
  EMAIL_FROM: "Towncrier <signin@localhost>",
};

export function applyTestEnv(): void {
  for (const [key, value] of Object.entries(TEST_ENV)) {
    process.env[key] ??= value;
  }
}

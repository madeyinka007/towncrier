import { z } from "zod";

/**
 * The DDL role's connection string (constitution §11.7). Read ONLY by drizzle.config.ts and
 * scripts/db-migrate.ts — the running app never imports this module.
 */
const migrationEnvSchema = z.object({ MIGRATION_DATABASE_URL: z.url() });

function load(): z.infer<typeof migrationEnvSchema> {
  if (!process.env.MIGRATION_DATABASE_URL) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // No .env file: rely on the real environment (CI, containers).
    }
  }
  const result = migrationEnvSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error("MIGRATION_DATABASE_URL is missing or invalid (see .env.example).");
  }
  return result.data;
}

export const migrationEnv = load();

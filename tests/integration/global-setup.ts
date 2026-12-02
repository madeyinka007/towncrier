import { Pool } from "pg";
import { applyTestEnv } from "../setup/test-env";

/**
 * Starts every integration run from an empty, freshly migrated `towncrier_test` database
 * (constitution §12.4: "migrations apply cleanly from empty"). Runs as the migrator role.
 * Requires: docker compose --profile test up -d db-test
 */
export default async function globalSetup(): Promise<void> {
  applyTestEnv();
  const url = process.env.MIGRATION_DATABASE_URL as string;
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await pool.query(`
      DO $$
      DECLARE r record;
      BEGIN
        FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
          EXECUTE format('DROP TABLE IF EXISTS public.%I CASCADE', r.tablename);
        END LOOP;
        FOR r IN SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
                 WHERE n.nspname = 'public' AND t.typtype = 'e' LOOP
          EXECUTE format('DROP TYPE IF EXISTS public.%I CASCADE', r.typname);
        END LOOP;
      END $$;
      DROP SCHEMA IF EXISTS drizzle CASCADE;
    `);
  } catch (error) {
    throw new Error(
      `Cannot reach the test database at ${url.replace(/:[^:@/]+@/, ":***@")}. ` +
        `Start it with: docker compose --profile test up -d db-test\n${String(error)}`,
    );
  } finally {
    await pool.end();
  }
  const { runMigrations } = await import("../../scripts/db-migrate");
  await runMigrations(url);
}

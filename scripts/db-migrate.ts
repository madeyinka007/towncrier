/**
 * Applies committed migrations from ./drizzle using the DDL role (constitution §6.1, §11.7).
 * Run as a separate release step before new app versions receive traffic (§13.4).
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { migrationEnv } from "../src/config/migration-env";

export async function runMigrations(connectionString: string): Promise<void> {
  const pool = new Pool({ connectionString, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: "drizzle" });
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations(migrationEnv.MIGRATION_DATABASE_URL)
    .then(() => console.log("Migrations applied."))
    .catch((error: unknown) => {
      console.error("Migration failed:", error instanceof Error ? error.message : error);
      process.exit(1);
    });
}

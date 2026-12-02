import { defineConfig } from "drizzle-kit";
import { migrationEnv } from "./src/config/migration-env";

// Migrations run with the DDL role only, never the app role (constitution §11.7).
export default defineConfig({
  schema: "./src/server/db/schema/*.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: migrationEnv.MIGRATION_DATABASE_URL },
  strict: true,
  verbose: true,
});

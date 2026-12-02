import { execSync } from "node:child_process";

/**
 * E2E runs against a migrated, seeded database (constitution §12.4: never production data).
 * Set E2E_SKIP_DB_SETUP=1 when the database is prepared separately (e.g. CI's db:setup step).
 */
export default function globalSetup(): void {
  if (process.env.E2E_SKIP_DB_SETUP === "1") return;
  execSync("npm run db:setup", { stdio: "inherit" });
}

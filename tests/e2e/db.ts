import { Pool } from "pg";

/** Direct DB access for E2E setup steps (DML only, app role). Loads .env when run locally. */
export function e2eDb(): Pool {
  if (!process.env.DATABASE_URL) {
    try {
      process.loadEnvFile(".env");
    } catch {
      // CI provides the environment.
    }
  }
  return new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
}

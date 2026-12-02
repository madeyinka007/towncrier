import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/config/env";
import * as schema from "./schema";

/**
 * One connection pool per process (constitution §6.5). Production connections use TLS (§11.7).
 * Kept on globalThis so dev hot-reloads do not leak pools.
 */
const globalForDb = globalThis as unknown as { towncrierPool?: Pool };

function createPool(): Pool {
  return new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: env.SITE_ENV === "production" ? { rejectUnauthorized: true } : undefined,
  });
}

export const pool: Pool = globalForDb.towncrierPool ?? createPool();
if (env.NODE_ENV !== "production") globalForDb.towncrierPool = pool;

export const db = drizzle({ client: pool, schema, casing: "snake_case" });

export type Database = typeof db;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;

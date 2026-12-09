import "server-only";
import { env } from "./env";

/**
 * Feature switches, read in exactly one place (research.md R-19).
 * Release B (reader accounts, Save, Follow) stays hidden and its routes return 404 until
 * `FEATURE_READER_ACCOUNTS=true`.
 */
export function readerAccountsEnabled(): boolean {
  return env.FEATURE_READER_ACCOUNTS === true;
}

/**
 * Feature 003: the open /manage route (constitution v5 §7.1). Off unless enabled per environment,
 * production included (the owner's accepted risk: it has no sign-in). Pages must call this after
 * `await connection()`.
 */
export function manageRouteEnabled(): boolean {
  return env.FEATURE_MANAGE_ROUTE === true;
}

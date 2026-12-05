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

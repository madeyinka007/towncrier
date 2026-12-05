import "server-only";
import { cookies } from "next/headers";
import { readerAccountsEnabled } from "@/config/features";
import type { ReaderAccount } from "@/server/db/schema";
import { sessionCookieName, validateSession } from "./sessions";

/**
 * The signed-in reader for this request, or null. Reads the session cookie, so it must never be
 * called inside a `"use cache"` scope: personalised state stays out of the shared cache
 * (constitution §4.3, research.md R-26). Always null while reader accounts are disabled.
 */
export async function getCurrentReader(): Promise<ReaderAccount | null> {
  if (!readerAccountsEnabled()) return null;
  const store = await cookies();
  return validateSession(store.get(sessionCookieName())?.value);
}

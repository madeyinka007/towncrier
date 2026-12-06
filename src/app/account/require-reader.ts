import "server-only";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { readerAccountsEnabled } from "@/config/features";
import { getCurrentReader } from "@/server/services/auth/current-reader";

/** Account pages: 404 while accounts are off; signed-out readers go to sign in first. */
export async function requireReader(next: string) {
  // Request time first, so the runtime flag is never read during the build prerender.
  await connection();
  if (!readerAccountsEnabled()) notFound();
  const reader = await getCurrentReader();
  if (!reader) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return reader;
}

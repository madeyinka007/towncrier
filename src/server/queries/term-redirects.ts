import "server-only";
import { and, eq } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { termRedirects, type TermKind } from "@/server/db/schema";

/**
 * Retired archive slugs (feature 003 data-model.md § term_redirects, research.md R-10).
 * Every rename re-points older redirects, so a redirect never chains; a live slug never redirects.
 */
export async function writeRename(
  kind: TermKind,
  fromSlug: string,
  toSlug: string,
  executor: Executor,
): Promise<void> {
  if (fromSlug === toSlug) return;
  // The new slug is live now: it must not redirect anywhere.
  await executor
    .delete(termRedirects)
    .where(and(eq(termRedirects.kind, kind), eq(termRedirects.fromSlug, toSlug)));
  // Older redirects to the old slug now point at the new one (X→Y then Y→Z leaves X→Z).
  await executor
    .update(termRedirects)
    .set({ toSlug })
    .where(and(eq(termRedirects.kind, kind), eq(termRedirects.toSlug, fromSlug)));
  await executor
    .insert(termRedirects)
    .values({ kind, fromSlug, toSlug })
    .onConflictDoUpdate({ target: [termRedirects.kind, termRedirects.fromSlug], set: { toSlug } });
}

/** A deleted term's slug stops being a redirect target. */
export async function deleteRedirectsTo(
  kind: TermKind,
  slug: string,
  executor: Executor,
): Promise<void> {
  await executor
    .delete(termRedirects)
    .where(and(eq(termRedirects.kind, kind), eq(termRedirects.toSlug, slug)));
}

export async function findTermRedirect(kind: TermKind, slug: string): Promise<string | null> {
  const [row] = await db
    .select({ toSlug: termRedirects.toSlug })
    .from(termRedirects)
    .where(and(eq(termRedirects.kind, kind), eq(termRedirects.fromSlug, slug)))
    .limit(1);
  return row?.toSlug ?? null;
}

/** Every redirect, for the proxy's route-gate snapshot. */
export async function listTermRedirects(): Promise<
  Array<{ kind: TermKind; fromSlug: string; toSlug: string }>
> {
  return db
    .select({
      kind: termRedirects.kind,
      fromSlug: termRedirects.fromSlug,
      toSlug: termRedirects.toSlug,
    })
    .from(termRedirects);
}

import "server-only";
import { and, desc, eq, lt } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { contentChanges, type ContentChange } from "@/server/db/schema";

/**
 * The editorial change log (feature 003 data-model.md § content_changes). Written only through
 * `recordChange` in src/server/services/changes.ts, inside the change's own transaction.
 */
export { CHANGE_ENTITIES } from "@/server/db/schema";

export const SUMMARY_MAX = 500;
export const CHANGE_RETENTION_DAYS = 180;

export type NewChange = Omit<ContentChange, "id" | "createdAt">;

/** Truncates the summary to 500 characters; a script change never carries an ip_hash. */
export async function insertChange(row: NewChange, executor: Executor = db): Promise<void> {
  const summary =
    row.summary.length > SUMMARY_MAX ? `${row.summary.slice(0, SUMMARY_MAX - 1)}…` : row.summary;
  await executor.insert(contentChanges).values({
    ...row,
    summary,
    ipHash: row.source === "script" ? null : row.ipHash,
  });
}

export async function listChanges(
  filter: { entity?: ContentChange["entity"]; entityId?: string; limit?: number } = {},
): Promise<ContentChange[]> {
  const where = and(
    filter.entity ? eq(contentChanges.entity, filter.entity) : undefined,
    filter.entityId ? eq(contentChanges.entityId, filter.entityId) : undefined,
  );
  return db
    .select()
    .from(contentChanges)
    .where(where)
    .orderBy(desc(contentChanges.createdAt))
    .limit(Math.min(filter.limit ?? 100, 500));
}

/** Prune: rows older than 180 days (the spec requires at least 90, research.md R-05). */
export async function deleteChangesBefore(cutoff: Date): Promise<number> {
  const result = await db.delete(contentChanges).where(lt(contentChanges.createdAt, cutoff));
  return result.rowCount ?? 0;
}

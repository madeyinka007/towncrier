import "server-only";
import { and, desc, eq, gte, inArray, lt, type SQL } from "drizzle-orm";
import { db } from "@/server/db/client";
import { authors, tips, type NewTip, type Tip } from "@/server/db/schema";

/** Reader tips (feature 002 data-model.md § tips). Never cached, never public. */
export async function insertTip(values: NewTip): Promise<Tip> {
  const [row] = await db.insert(tips).values(values).returning();
  if (!row) throw new Error("insert failed");
  return row;
}

export async function findRecentDuplicateTip(
  ipHash: string,
  messageHash: string,
  since: Date,
): Promise<boolean> {
  const [row] = await db
    .select({ id: tips.id })
    .from(tips)
    .where(
      and(eq(tips.ipHash, ipHash), eq(tips.messageHash, messageHash), gte(tips.createdAt, since)),
    )
    .limit(1);
  return Boolean(row);
}

export interface TipRow {
  id: string;
  createdAt: Date;
  status: Tip["status"];
  authorSlug: string | null;
  source: string;
  name: string | null;
  contactEmail: string | null;
  message: string;
}

export async function listTips(filters: {
  status?: Tip["status"];
  authorSlug?: string;
  limit?: number;
}): Promise<TipRow[]> {
  const where: SQL[] = [];
  if (filters.status) where.push(eq(tips.status, filters.status));
  if (filters.authorSlug) where.push(eq(authors.slug, filters.authorSlug));
  return db
    .select({
      id: tips.id,
      createdAt: tips.createdAt,
      status: tips.status,
      authorSlug: authors.slug,
      source: tips.source,
      name: tips.name,
      contactEmail: tips.contactEmail,
      message: tips.message,
    })
    .from(tips)
    .leftJoin(authors, eq(authors.id, tips.authorId))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(tips.createdAt))
    .limit(Math.max(1, Math.min(500, filters.limit ?? 50)));
}

export async function findTip(id: string): Promise<TipRow | null> {
  const [row] = await db
    .select({
      id: tips.id,
      createdAt: tips.createdAt,
      status: tips.status,
      authorSlug: authors.slug,
      source: tips.source,
      name: tips.name,
      contactEmail: tips.contactEmail,
      message: tips.message,
    })
    .from(tips)
    .leftJoin(authors, eq(authors.id, tips.authorId))
    .where(eq(tips.id, id))
    .limit(1);
  return row ?? null;
}

export async function setTipStatus(ids: string[], status: Tip["status"]): Promise<number> {
  if (ids.length === 0) return 0;
  const rows = await db
    .update(tips)
    .set({ status })
    .where(inArray(tips.id, ids))
    .returning({ id: tips.id });
  return rows.length;
}

export async function deleteTips(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const rows = await db.delete(tips).where(inArray(tips.id, ids)).returning({ id: tips.id });
  return rows.length;
}

/** Retention pruning (constitution §8.9): tips older than `before` are deleted. */
export async function deleteTipsBefore(before: Date): Promise<number> {
  const rows = await db.delete(tips).where(lt(tips.createdAt, before)).returning({ id: tips.id });
  return rows.length;
}

/** True when the author exists and has public posts (author-page tips only). */
export async function authorIdExists(id: string): Promise<boolean> {
  const [row] = await db
    .select({ id: authors.id })
    .from(authors)
    .where(eq(authors.id, id))
    .limit(1);
  return Boolean(row);
}

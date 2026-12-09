import "server-only";
import { and, count, eq, inArray, ne, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  authors,
  categories,
  posts,
  postTags,
  postTopics,
  siteSettings,
  tags,
  topics,
} from "@/server/db/schema";

/**
 * Write-side queries for categories, tags, topics and authors (feature 003 research.md R-06).
 * Called only by src/server/services/taxonomy.ts, inside its transactions.
 */

export const TERM_TABLES = { category: categories, tag: tags, topic: topics, author: authors };
export type TermEntity = keyof typeof TERM_TABLES;

type Row<K extends TermEntity> = (typeof TERM_TABLES)[K]["$inferSelect"];

/** The columns every term table shares (id, name, slug, updated_at), for generic lookups. */
const common = (kind: TermEntity) => TERM_TABLES[kind] as unknown as typeof tags;

/** Reads a row and locks it until the transaction ends. */
export async function lockTerm<K extends TermEntity>(
  kind: K,
  id: string,
  executor: Executor,
): Promise<Row<K> | null> {
  const table = common(kind);
  const [row] = await executor.select().from(table).where(eq(table.id, id)).for("update");
  return (row as unknown as Row<K> | undefined) ?? null;
}

export async function lockTermBySlug<K extends TermEntity>(
  kind: K,
  slug: string,
  executor: Executor,
): Promise<Row<K> | null> {
  const table = common(kind);
  const [row] = await executor.select().from(table).where(eq(table.slug, slug)).for("update");
  return (row as unknown as Row<K> | undefined) ?? null;
}

/** Another row with the same name (case-insensitive) or slug. */
export async function findClash(
  kind: TermEntity,
  name: string,
  slug: string,
  exceptId: string | null,
  executor: Executor,
): Promise<{ field: "name" | "slug" } | null> {
  const table = common(kind);
  const except = exceptId ? ne(table.id, exceptId) : undefined;
  // Authors may share a name (two people called the same); only their slug must differ.
  if (kind !== "author") {
    const [byName] = await executor
      .select({ id: table.id })
      .from(table)
      .where(and(sql`lower(${table.name}) = lower(${name})`, except))
      .limit(1);
    if (byName) return { field: "name" };
  }
  const [bySlug] = await executor
    .select({ id: table.id })
    .from(table)
    .where(and(eq(table.slug, slug), except))
    .limit(1);
  return bySlug ? { field: "slug" } : null;
}

export async function insertTerm<K extends TermEntity>(
  kind: K,
  values: (typeof TERM_TABLES)[K]["$inferInsert"],
  executor: Executor,
): Promise<Row<K>> {
  const table = common(kind);
  const [row] = await executor
    .insert(table)
    .values(values as never)
    .returning();
  if (!row) throw new Error(`insert ${kind} failed`);
  return row as unknown as Row<K>;
}

export async function updateTerm<K extends TermEntity>(
  kind: K,
  id: string,
  values: Partial<(typeof TERM_TABLES)[K]["$inferInsert"]>,
  executor: Executor,
): Promise<Row<K>> {
  const table = common(kind);
  const [row] = await executor
    .update(table)
    .set({ ...values, updatedAt: new Date() } as never)
    .where(eq(table.id, id))
    .returning();
  if (!row) throw new Error(`update ${kind} failed`);
  return row as unknown as Row<K>;
}

export async function deleteTerm(kind: TermEntity, id: string, executor: Executor): Promise<void> {
  const table = common(kind);
  await executor.delete(table).where(eq(table.id, id));
}

export async function countPostsInCategory(
  categoryId: string,
  executor: Executor,
): Promise<number> {
  const [row] = await executor
    .select({ n: count() })
    .from(posts)
    .where(eq(posts.categoryId, categoryId));
  return row?.n ?? 0;
}

/** Post ids carrying a tag or topic (for cache tags after a merge or delete). */
export async function postIdsWithTag(tagId: string, executor: Executor): Promise<string[]> {
  const rows = await executor
    .select({ id: postTags.postId })
    .from(postTags)
    .where(eq(postTags.tagId, tagId));
  return rows.map((r) => r.id);
}

export async function postIdsWithTopic(topicId: string, executor: Executor): Promise<string[]> {
  const rows = await executor
    .select({ id: postTopics.postId })
    .from(postTopics)
    .where(eq(postTopics.topicId, topicId));
  return rows.map((r) => r.id);
}

/** Merge: every post with the source tag also gets the target tag (duplicates ignored). */
export async function copyTagToTarget(
  sourceId: string,
  targetId: string,
  executor: Executor,
): Promise<number> {
  const result = await executor.execute(sql`
    INSERT INTO post_tags (post_id, tag_id)
    SELECT post_id, ${targetId}::uuid FROM post_tags WHERE tag_id = ${sourceId}::uuid
    ON CONFLICT DO NOTHING`);
  return result.rowCount ?? 0;
}

/** Keeps posts.tag_text (search) in step with a tag rename, merge or delete. */
export async function refreshTagText(postIds: string[], executor: Executor): Promise<void> {
  if (!postIds.length) return;
  await executor.execute(sql`
    UPDATE posts p SET tag_text = coalesce((
      SELECT string_agg(t.name, ' ' ORDER BY t.name)
      FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id = p.id
    ), '')
    WHERE p.id IN (${sql.join(
      postIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    )})`);
}

export async function setNavOrder(
  rows: Array<{ id: string; navOrder: number }>,
  executor: Executor,
): Promise<void> {
  for (const row of rows) {
    await executor
      .update(categories)
      .set({ navOrder: row.navOrder, updatedAt: new Date() })
      .where(eq(categories.id, row.id));
  }
}

export async function lockCategories(ids: string[], executor: Executor) {
  if (!ids.length) return [];
  return executor
    .select({ id: categories.id, updatedAt: categories.updatedAt, slug: categories.slug })
    .from(categories)
    .where(inArray(categories.id, ids))
    .for("update");
}

/** Whether a setting points at this category (deleting it clears the block). */
export async function settingsUsingCategory(categoryId: string, executor: Executor) {
  const [row] = await executor.select().from(siteSettings).limit(1);
  return {
    community: row?.communityCategoryId === categoryId,
    pictureNews: row?.pictureNewsCategoryId === categoryId,
  };
}

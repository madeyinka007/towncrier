import "server-only";
import { pruneReaderTokens } from "./readers";
import { deleteTipsBefore } from "./tips";
import { lt, sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { CHANGE_RETENTION_DAYS, deleteChangesBefore } from "./changes";
import { postViewEvents } from "@/server/db/schema";
import { deleteRateLimitsBefore } from "./rate-limits";

export interface CounterDrift {
  slug: string;
  field: "like_count" | "comment_count" | "view_count";
  stored: number;
  actual: number;
}

/**
 * Finds counter drift against the source tables (constitution §6.3). Views are pruned after
 * 90 days, so `view_count` is only raised when it is below the retained event count.
 */
export async function findCounterDrift(): Promise<CounterDrift[]> {
  const { rows } = await db.execute<{
    slug: string;
    field: CounterDrift["field"];
    stored: number;
    actual: number;
  }>(sql`
    with actual as (
      select p.id, p.slug, p.like_count, p.comment_count, p.view_count,
        (select count(*)::int from post_likes l where l.post_id = p.id) as likes,
        (select count(*)::int from comments c where c.post_id = p.id and c.status = 'approved') as approved,
        (select count(*)::int from post_view_events v where v.post_id = p.id) as retained_views
      from posts p
    )
    select slug, 'like_count' as field, like_count as stored, likes as actual from actual where like_count <> likes
    union all
    select slug, 'comment_count', comment_count, approved from actual where comment_count <> approved
    union all
    select slug, 'view_count', view_count, retained_views from actual where view_count < retained_views
    order by 1, 2
  `);
  return rows;
}

/** Applies the reconciliation in one transaction; returns the number of posts updated. */
export async function reconcileCounters(): Promise<number> {
  const result = await db.execute(sql`
    update posts p set
      like_count = (select count(*) from post_likes l where l.post_id = p.id),
      comment_count = (select count(*) from comments c where c.post_id = p.id and c.status = 'approved'),
      view_count = greatest(p.view_count, (select count(*) from post_view_events v where v.post_id = p.id))
    where p.like_count <> (select count(*) from post_likes l where l.post_id = p.id)
       or p.comment_count <> (select count(*) from comments c where c.post_id = p.id and c.status = 'approved')
       or p.view_count < (select count(*) from post_view_events v where v.post_id = p.id)
  `);
  return result.rowCount ?? 0;
}

/** Daily pruning (research.md R-06, §8.4): expired rate-limit windows, view events > 90 days. */
export async function prune(
  now: Date = new Date(),
  tipRetentionDays = 365,
): Promise<{
  rateLimits: number;
  viewEvents: number;
  tips: number;
  signInTokens: number;
  sessions: number;
  changes: number;
}> {
  const rateLimits = await deleteRateLimitsBefore(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const cutoff = new Date(now.getTime() - 90 * 86_400_000).toISOString().slice(0, 10);
  const deleted = await db
    .delete(postViewEvents)
    .where(lt(postViewEvents.viewDate, cutoff))
    .returning({ postId: postViewEvents.postId });
  // Tips are kept at most 12 months (constitution §8.9, feature 002 data-model.md § tips).
  const tipsDeleted = await deleteTipsBefore(
    new Date(now.getTime() - tipRetentionDays * 86_400_000),
  );
  // Release B: used or expired sign-in links and expired sessions (data-model.md).
  const reader = await pruneReaderTokens(now);
  // Feature 003: the editorial change log is kept 180 days (data-model.md § content_changes).
  const changes = await deleteChangesBefore(
    new Date(now.getTime() - CHANGE_RETENTION_DAYS * 86_400_000),
  );
  return {
    changes,
    rateLimits,
    viewEvents: deleted.length,
    tips: tipsDeleted,
    signInTokens: reader.tokens,
    sessions: reader.sessions,
  };
}

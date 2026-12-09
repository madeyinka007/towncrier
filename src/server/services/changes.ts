import "server-only";
import type { Executor } from "@/server/db/client";
import type { ContentChange } from "@/server/db/schema";
import { insertChange } from "@/server/queries/changes";

/**
 * Who is making an editorial change (feature 003 research.md R-05–R-07). Every shared service
 * write takes one: the /manage actions pass `source: "manage"` with the requester's ip_hash,
 * operator scripts pass `source: "script"` with none. `expectedUpdatedAt` is the row's
 * `updated_at` when the editor loaded it; a mismatch is a ConflictError (no silent overwrite).
 */
export interface ChangeContext {
  source: "manage" | "script";
  ipHash: string | null;
  expectedUpdatedAt?: Date;
}

export const SCRIPT_CONTEXT: ChangeContext = { source: "script", ipHash: null };

/** Records one change in the same transaction as the change itself. */
export async function recordChange(
  ctx: ChangeContext,
  entity: ContentChange["entity"],
  entityId: string,
  action: ContentChange["action"],
  summary: string,
  executor: Executor,
): Promise<void> {
  await insertChange(
    { source: ctx.source, ipHash: ctx.ipHash, entity, entityId, action, summary },
    executor,
  );
}

/** Same instant check used by every service (timestamps round-trip through ISO strings). */
export function isStale(ctx: ChangeContext, updatedAt: Date): boolean {
  return (
    ctx.expectedUpdatedAt !== undefined && ctx.expectedUpdatedAt.getTime() !== updatedAt.getTime()
  );
}

import { revalidateTag } from "next/cache";
import { env } from "@/config/env";
import { logger } from "@/lib/logger";
import { isAuthorizedBearer, revalidateInput } from "@/server/services/revalidation";

/**
 * Operator-only cache invalidation (contracts/http-api.md `POST /api/revalidate`, research R-09).
 * `{ expire: 0 }` = never serve stale for these tags (verified against Next.js 16.4 docs).
 */
export async function POST(request: Request): Promise<Response> {
  if (!isAuthorizedBearer(request.headers.get("authorization"), env.REVALIDATE_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const parsed = revalidateInput.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "invalid tags" }, { status: 400 });
  }
  const tags = [...new Set(parsed.data.tags)];
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  logger.info("Revalidated cache tags", { route: "/api/revalidate", tags: tags.join(",") });
  return Response.json({ revalidated: tags });
}

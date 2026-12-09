import "server-only";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { env } from "@/config/env";
import { manageRouteEnabled } from "@/config/features";
import { ipHashFrom } from "@/lib/ip-hash";
import { logger } from "@/lib/logger";
import { isSameOrigin } from "@/lib/same-origin";
import { isWithinLimit } from "@/server/services/rate-limit";

/**
 * Common steps for every /manage Server Action (feature 003 contracts/server-actions.md,
 * research.md R-01, R-04, R-05). The route has no sign-in (owner decision, 2026-12-09), so these
 * checks are what stands between the open internet and editorial writes.
 */

export type ActionState =
  | { ok: true; markdown?: string }
  | {
      ok: false;
      errors?: Record<string, string>;
      values?: Record<string, string>;
      conflict?: true;
    };

export class ForbiddenOriginError extends Error {
  override name = "ForbiddenOriginError";
}

/** Step 1: 404 while the route is off. Action IDs exist in every build, so each action checks. */
export function assertManageEnabled(): void {
  if (!manageRouteEnabled()) notFound();
}

/**
 * Step 2: the request's Origin must be this site. Next's own check lets a request with NO Origin
 * header through (with a warning); with no sign-in on this route that is not acceptable.
 */
export function assertSameOrigin(requestHeaders: Headers): void {
  if (!isSameOrigin(requestHeaders.get("origin"), env.NEXT_PUBLIC_SITE_URL)) {
    logger.warn("manage.origin_rejected", { hasOrigin: requestHeaders.has("origin") });
    throw new ForbiddenOriginError("Request origin not allowed.");
  }
}

export function manageIpHash(requestHeaders: Headers): string {
  return ipHashFrom(
    requestHeaders,
    env.TRUSTED_PROXY_HEADER,
    env.IP_HASH_SECRET,
    env.TRUSTED_PROXY_HOPS,
  );
}

export const RATE_LIMITED_MESSAGE = "Too many changes. Please wait a minute and try again.";

/**
 * Runs steps 1–3 and returns the requester's ip_hash, or a ready error state when rate-limited.
 * `kind` is `upload` for any request that carries a file.
 */
export async function beginManageAction(
  kind: "write" | "upload" = "write",
): Promise<{ ipHash: string; limited: ActionState | null }> {
  assertManageEnabled();
  const requestHeaders = await headers();
  assertSameOrigin(requestHeaders);
  const ipHash = manageIpHash(requestHeaders);
  const action = kind === "upload" ? "manage_upload" : "manage_write";
  if (!(await isWithinLimit(action, ipHash))) {
    logger.warn("manage.rate_limited", { action, ip_hash: ipHash });
    return { ipHash, limited: { ok: false, errors: { _form: RATE_LIMITED_MESSAGE } } };
  }
  return { ipHash, limited: null };
}

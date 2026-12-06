import "server-only";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

/** Cache tags operators may revalidate (data-model.md § Validation schemas › revalidateInput). */
export const CACHE_TAG_PATTERN =
  /^(posts|nav|tags|topics|authors|settings|trending|(post|category|topic|tag|author):[0-9a-f-]{36})$/;

export const revalidateInput = z.object({
  tags: z.array(z.string().regex(CACHE_TAG_PATTERN, "unknown cache tag")).min(1).max(50),
});

/** Constant-time bearer-token check (constitution §11.3). */
export function isAuthorizedBearer(header: string | null, secret: string): boolean {
  if (!header?.startsWith("Bearer ")) return false;
  const provided = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) {
    timingSafeEqual(expected, expected);
    return false;
  }
  return timingSafeEqual(provided, expected);
}

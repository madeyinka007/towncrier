import { cookies } from "next/headers";
import { z } from "zod";
import { env } from "@/config/env";
import { ipHashFrom } from "@/lib/ip-hash";
import { isValidVisitorId, VISITOR_COOKIE } from "@/lib/visitor";
import { isWithinLimit } from "@/server/services/rate-limit";
import { recordView } from "@/server/services/views";

/** data-model.md § Validation schemas › viewBeacon. */
const viewBeacon = z.object({ postId: z.uuid() }).strict();
const SITE_ORIGIN = new URL(env.NEXT_PUBLIC_SITE_URL).origin;

/**
 * View beacon (contracts/http-api.md `POST /api/views`, research.md R-08). Checks run in the
 * documented order; accepted requests always get 204 so the response never reveals whether a
 * view was counted. Sent with navigator.sendBeacon (text/plain body).
 */
export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("origin") !== SITE_ORIGIN) return new Response(null, { status: 403 });
  const raw = await request.text().catch(() => "");
  let body: unknown = null;
  try {
    body = raw.length <= 200 ? JSON.parse(raw) : null;
  } catch {
    body = null;
  }
  const parsed = viewBeacon.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });
  const visitorId = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!isValidVisitorId(visitorId)) return new Response(null, { status: 204 });
  const ipHash = ipHashFrom(
    request.headers,
    env.TRUSTED_PROXY_HEADER,
    env.IP_HASH_SECRET,
    env.TRUSTED_PROXY_HOPS,
  );
  if (!(await isWithinLimit("view", ipHash))) return new Response(null, { status: 429 });
  await recordView(parsed.data.postId, visitorId, request.headers.get("user-agent"));
  return new Response(null, { status: 204 });
}

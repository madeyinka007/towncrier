import type { NextRequest } from "next/server";
import { finishOAuth } from "@/server/services/auth/oauth-flow";

type Ctx = { params: Promise<{ provider: string }> };

/** Google returns here by GET redirect (no Origin header; checked by state, PKCE and nonce). */
export async function GET(request: NextRequest, { params }: Ctx) {
  const q = request.nextUrl.searchParams;
  return finishOAuth(request, (await params).provider, {
    code: q.get("code"),
    state: q.get("state"),
    error: q.get("error"),
    user: null,
  });
}

/**
 * Apple returns here by a cross-site form POST (`response_mode=form_post`): the one named
 * exception to the Origin check, validated by state and the ID token's nonce, aud and iss.
 */
export async function POST(request: NextRequest, { params }: Ctx) {
  const form = await request.formData();
  const field = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : null;
  };
  return finishOAuth(request, (await params).provider, {
    code: field("code"),
    state: field("state"),
    error: field("error"),
    user: field("user"),
  });
}

import type { NextRequest } from "next/server";
import { startOAuth } from "@/server/services/auth/oauth-flow";

/** POST /auth/[provider]: start Google or Apple sign-in (contracts/http-api.md). */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> },
) {
  return startOAuth(request, (await params).provider);
}

import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/config/env";
import { readerAccountsEnabled } from "@/config/features";
import { SITE } from "@/config/site";
import { logger } from "@/lib/logger";
import { safeNextPath } from "@/lib/safe-redirect";
import { verifyIntent } from "@/lib/signed-intent";
import {
  completeAuthorization,
  configuredProviders,
  startAuthorization,
  type Provider,
} from "@/server/integrations/oauth";
import { applyIntent } from "./intents";
import { resolveOAuthAccount } from "./oauth-accounts";
import { openRoundTrip, sameValue, sealRoundTrip } from "./oauth-state";
import { createSession, secureCookies, sessionCookie } from "./sessions";
import { updateDisplayName } from "@/server/queries/readers";

/**
 * Google and Apple sign-in round trip (contracts/http-api.md, research.md R-23, constitution
 * §11.3 v2.0.2). The start is an Origin-checked POST; Google returns by GET redirect and Apple by
 * a cross-site form POST, both checked by `state` from the sealed cookie plus the ID token claims.
 */
const NO_STORE = { "cache-control": "no-store" };
const oauthCookie = (provider: Provider) => `tc_oauth_${provider}`;

export function providerFrom(raw: string): Provider | null {
  if (!readerAccountsEnabled()) return null;
  return configuredProviders().find((p) => p === raw) ?? null;
}

const notFound = () => new NextResponse("Not found", { status: 404, headers: NO_STORE });

function redirectTo(path: string): NextResponse {
  return NextResponse.redirect(new URL(path, SITE.url), { status: 303, headers: NO_STORE });
}

export async function startOAuth(request: NextRequest, rawProvider: string) {
  const provider = providerFrom(rawProvider);
  if (!provider) return notFound();
  if (request.headers.get("origin") !== new URL(SITE.url).origin) {
    return new NextResponse("Forbidden", { status: 403, headers: NO_STORE });
  }
  const form = await request.formData();
  const next = safeNextPath(String(form.get("next") ?? ""));
  const rawIntent = String(form.get("intent") ?? "");
  const intent = verifyIntent(rawIntent, env.AUTH_SECRET ?? "") ? rawIntent : undefined;
  const start = startAuthorization(provider);
  const response = NextResponse.redirect(start.url, { status: 303, headers: NO_STORE });
  response.cookies.set({
    name: oauthCookie(provider),
    value: sealRoundTrip(
      {
        state: start.state,
        nonce: start.nonce,
        codeVerifier: start.codeVerifier,
        next,
        intent,
        issuedAt: Date.now(),
      },
      env.AUTH_SECRET ?? "",
    ),
    httpOnly: true,
    secure: secureCookies(),
    // Apple's form_post callback is cross-site: the one SameSite=None exception (§11.3).
    sameSite: provider === "apple" ? "none" : "lax",
    path: "/auth",
    maxAge: 600,
  });
  return response;
}

function appleName(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const user = JSON.parse(raw) as { name?: { firstName?: string; lastName?: string } };
    const name = [user.name?.firstName, user.name?.lastName].filter(Boolean).join(" ").trim();
    return name || null;
  } catch {
    return null;
  }
}

export async function finishOAuth(
  request: NextRequest,
  rawProvider: string,
  params: { code: string | null; state: string | null; error: string | null; user: string | null },
) {
  const provider = providerFrom(rawProvider);
  if (!provider) return notFound();
  const fail = (reason: string) => {
    logger.warn("reader.sign_in_failed", { reason, provider });
    const response = redirectTo("/sign-in?error=provider");
    response.cookies.delete({ name: oauthCookie(provider), path: "/auth" });
    return response;
  };
  const stored = openRoundTrip(
    request.cookies.get(oauthCookie(provider))?.value,
    env.AUTH_SECRET ?? "",
  );
  if (params.error) return fail("provider-error");
  if (!stored || !params.state || !params.code) return fail("missing-state");
  if (!sameValue(stored.state, params.state)) return fail("state-mismatch");
  try {
    const identity = await completeAuthorization(provider, params.code, stored);
    const name = provider === "apple" ? appleName(params.user) : identity.name;
    const { account, created } = await resolveOAuthAccount({
      ...identity,
      name: name ?? identity.name,
    });
    if (created && name) await updateDisplayName(account.id, name.slice(0, 80));
    const token = await createSession(account.id);
    await applyIntent(account.id, verifyIntent(stored.intent, env.AUTH_SECRET ?? ""));
    if (created) logger.info("reader.account_created", { method: provider });
    logger.info("reader.signed_in", { method: provider });
    const response = redirectTo(safeNextPath(stored.next));
    response.cookies.set(sessionCookie(token));
    response.cookies.delete({ name: oauthCookie(provider), path: "/auth" });
    return response;
  } catch (error) {
    logger.warn("reader.sign_in_failed", {
      reason: error instanceof Error ? error.message.slice(0, 60) : "error",
      provider,
    });
    return fail("exchange");
  }
}

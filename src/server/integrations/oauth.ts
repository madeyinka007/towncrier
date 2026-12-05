import "server-only";
import { Apple, decodeIdToken, generateCodeVerifier, generateState, Google } from "arctic";
import { env } from "@/config/env";
import { SITE } from "@/config/site";

/**
 * The only module that imports `arctic` (constitution §4.6, research.md R-20, R-23). Google uses
 * PKCE; Apple does not support it, so both rely on `state` plus our own OIDC `nonce`
 * (constitution §11.3 v2.0.1). Every provider call is bounded by a 10 s timeout (§4.6).
 */
export type Provider = "google" | "apple";
export const PROVIDERS: readonly Provider[] = ["google", "apple"];
const TIMEOUT_MS = 10_000;

export interface VerifiedIdentity {
  provider: Provider;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

export class OAuthError extends Error {
  constructor(public readonly reason: string) {
    super(`oauth: ${reason}`);
  }
}

export function configuredProviders(): Provider[] {
  const out: Provider[] = [];
  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) out.push("google");
  if (env.APPLE_CLIENT_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY) {
    out.push("apple");
  }
  return out;
}

export const callbackUrl = (provider: Provider) => `${SITE.url}/auth/${provider}/callback`;

function pemToPkcs8(pem: string): Uint8Array {
  const base64 = pem
    .replace(/\\n/g, "\n")
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  return Uint8Array.from(Buffer.from(base64, "base64"));
}

const google = () =>
  new Google(env.GOOGLE_CLIENT_ID ?? "", env.GOOGLE_CLIENT_SECRET ?? "", callbackUrl("google"));
const apple = () =>
  new Apple(
    env.APPLE_CLIENT_ID ?? "",
    env.APPLE_TEAM_ID ?? "",
    env.APPLE_KEY_ID ?? "",
    pemToPkcs8(env.APPLE_PRIVATE_KEY ?? ""),
    callbackUrl("apple"),
  );

/** Races a provider call against the timeout; Arctic's fetch takes no AbortSignal. */
export async function withTimeout<T>(work: Promise<T>, ms = TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new OAuthError("timeout")), ms);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export interface AuthorizationStart {
  url: URL;
  state: string;
  nonce: string;
  codeVerifier?: string;
}

export function startAuthorization(provider: Provider): AuthorizationStart {
  const state = generateState();
  const nonce = generateState();
  if (provider === "google") {
    const codeVerifier = generateCodeVerifier();
    const url = google().createAuthorizationURL(state, codeVerifier, [
      "openid",
      "email",
      "profile",
    ]);
    url.searchParams.set("nonce", nonce);
    return { url, state, nonce, codeVerifier };
  }
  const url = apple().createAuthorizationURL(state, ["name", "email"]);
  // Apple only returns name and email to a form POST callback.
  url.searchParams.set("response_mode", "form_post");
  url.searchParams.set("nonce", nonce);
  return { url, state, nonce };
}

const ISSUERS: Record<Provider, string[]> = {
  google: ["https://accounts.google.com", "accounts.google.com"],
  apple: ["https://appleid.apple.com"],
};

/**
 * Checks the ID token claims. Tokens come straight from the provider's token endpoint over TLS,
 * so decoding without a signature check is permitted (OIDC Core §3.1.3.7).
 */
export function checkIdTokenClaims(
  provider: Provider,
  claims: Record<string, unknown>,
  expected: { nonce: string; audience: string; now?: number },
): VerifiedIdentity {
  const now = Math.floor((expected.now ?? Date.now()) / 1000);
  const aud = claims.aud;
  const audiences = Array.isArray(aud) ? aud : [aud];
  if (!ISSUERS[provider].includes(String(claims.iss))) throw new OAuthError("issuer");
  if (!audiences.includes(expected.audience)) throw new OAuthError("audience");
  if (typeof claims.exp !== "number" || claims.exp < now) throw new OAuthError("expired");
  if (claims.nonce !== expected.nonce) throw new OAuthError("nonce");
  if (typeof claims.sub !== "string" || claims.sub.length === 0) throw new OAuthError("subject");
  const verified = claims.email_verified === true || claims.email_verified === "true";
  return {
    provider,
    subject: claims.sub,
    email: typeof claims.email === "string" ? claims.email.trim().toLowerCase() : null,
    emailVerified: verified,
    name: typeof claims.name === "string" ? claims.name : null,
  };
}

export async function completeAuthorization(
  provider: Provider,
  code: string,
  stored: { nonce: string; codeVerifier?: string },
): Promise<VerifiedIdentity> {
  const tokens =
    provider === "google"
      ? await withTimeout(google().validateAuthorizationCode(code, stored.codeVerifier ?? ""))
      : await withTimeout(apple().validateAuthorizationCode(code));
  const claims = decodeIdToken(tokens.idToken()) as Record<string, unknown>;
  const audience = (provider === "google" ? env.GOOGLE_CLIENT_ID : env.APPLE_CLIENT_ID) ?? "";
  return checkIdTokenClaims(provider, claims, { nonce: stored.nonce, audience });
}

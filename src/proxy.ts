import { NextResponse, type NextRequest } from "next/server";
import { manageRouteEnabled, readerAccountsEnabled } from "@/config/features";
import { SITE } from "@/config/site";
import {
  gateArticle,
  gateAuthor,
  gateCategory,
  gateHome,
  gateTag,
  gateTopic,
  type GateDecision,
} from "@/server/services/route-gate";
import {
  isValidVisitorId,
  VISITOR_COOKIE,
  VISITOR_HEADER,
  VISITOR_MAX_AGE_SECONDS,
} from "@/lib/visitor";

/**
 * Runs before every page request (research.md R-01, R-02; constitution §11.2, §13.3):
 *  - issues the anonymous `tc_vid` cookie and forwards it so the first render already has it
 *  - generates a per-request CSP nonce (pages therefore render per request; data stays cached)
 *  - sets the security headers and, outside production, `X-Robots-Tag: noindex`
 */
const isProductionSite = () => process.env.SITE_ENV === "production";
const isDev = () => process.env.NODE_ENV === "development";

const GOOGLE_SCRIPT_HOSTS = "https://www.googletagmanager.com";
const GOOGLE_CONNECT_HOSTS =
  "https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com";
const GOOGLE_IMG_HOSTS = "https://*.google-analytics.com https://www.googletagmanager.com";

/** Sign-in hosts a POST to /auth/[provider] redirects to (constitution §11.2 v2.0.1, R-24). */
export const SIGN_IN_FORM_HOSTS = "https://accounts.google.com https://appleid.apple.com";

export function buildCsp(nonce: string, accounts = false, manage = false): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${GOOGLE_SCRIPT_HOSTS}${isDev() ? " 'unsafe-eval'" : ""}`,
    // Style attributes (next/image, next/font) cannot carry a nonce; scripts stay strict.
    "style-src 'self' 'unsafe-inline'",
    // blob: only on /manage, for the preview of an image before upload (feature 003).
    `img-src 'self' https://res.cloudinary.com data:${manage ? " blob:" : ""} ${GOOGLE_IMG_HOSTS}`,
    "font-src 'self'",
    `connect-src 'self' ${GOOGLE_CONNECT_HOSTS}`,
    "object-src 'none'",
    "base-uri 'self'",
    accounts ? `form-action 'self' ${SIGN_IN_FORM_HOSTS}` : "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (isProductionSite()) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

function applySecurityHeaders(response: NextResponse, csp: string | null): void {
  if (csp) response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  );
  response.headers.set("X-Frame-Options", "DENY");
  if (isProductionSite()) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  } else {
    response.headers.set("X-Robots-Tag", "noindex");
  }
}

const ARTICLE_PATH = /^\/article\/([^/]+)\/?$/;
const CATEGORY_PATH = /^\/category\/([^/]+)\/?$/;
/** Feature 002 listing routes, gated like categories (research.md R-29). */
const LISTING_GATES: Array<[RegExp, (slug: string, page: string | null) => Promise<GateDecision>]> =
  [
    [/^\/topic\/([^/]+)\/?$/, gateTopic],
    [/^\/tag\/([^/]+)\/?$/, gateTag],
    [/^\/author\/([^/]+)\/?$/, gateAuthor],
  ];
/** An unmatched path: Next.js renders the branded not-found page with a real 404. */
const NOT_FOUND_PATH = "/__not-found";

/** Minimal branded page for archived articles (HTTP 410, research.md R-15). */
function goneResponse(): NextResponse {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Article Removed | ${SITE.name}</title><style>body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#555;background:#fff}main{max-width:640px;margin:0 auto;padding:40px 15px;text-align:center}h1{font-family:Georgia,serif;font-weight:400;color:#000;font-size:28px}a{color:#2845d6}</style></head><body><main><p><a href="/">${SITE.name}</a></p><h1>This Article Is No Longer Available</h1><p>It has been archived by the editors.</p><p><a href="/">Go to the homepage</a> or <a href="/search">search the archive</a>.</p></main></body></html>`;
  const response = new NextResponse(html, {
    status: 410,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
  return response;
}

/**
 * Status codes must be decided before streaming starts (research.md R-17): 410 for archived
 * articles, 308 for retired slugs and `?page=1`, 404 for anything not public or out of range.
 */
async function gate(request: NextRequest): Promise<NextResponse | null> {
  const { pathname, searchParams } = request.nextUrl;
  let decision: GateDecision | null = null;
  const article = ARTICLE_PATH.exec(pathname);
  const category = CATEGORY_PATH.exec(pathname);
  const page = searchParams.get("page");
  if (article?.[1]) decision = await gateArticle(decodeURIComponent(article[1]));
  else if (category?.[1]) {
    decision = await gateCategory(decodeURIComponent(category[1]), page);
  } else if (pathname === "/" && page !== null) {
    decision = await gateHome(page);
  } else {
    for (const [pattern, gateFn] of LISTING_GATES) {
      const match = pattern.exec(pathname);
      if (match?.[1]) {
        decision = await gateFn(decodeURIComponent(match[1]), page);
        break;
      }
    }
  }
  if (!decision || decision.kind === "pass") return null;
  if (decision.kind === "redirect") {
    const url = request.nextUrl.clone();
    url.pathname = decision.location;
    if (!decision.keepQuery) url.searchParams.delete("page");
    return NextResponse.redirect(url, 308);
  }
  if (decision.kind === "gone") {
    const gone = goneResponse();
    applySecurityHeaders(
      gone,
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    );
    gone.headers.set("X-Robots-Tag", "noindex");
    return gone;
  }
  const url = request.nextUrl.clone();
  url.pathname = NOT_FOUND_PATH;
  url.search = "";
  return NextResponse.rewrite(url);
}

/** Session cookie names (see src/server/services/auth/sessions.ts). */
const SESSION_COOKIES = ["__Host-tc_session", "tc_session"] as const;

/** Reader-account routes (feature 002 Release B, contracts/routes.md). */
const ACCOUNT_PATH = /^\/(?:sign-in|account|auth)(?:\/|$)/;

export function isAccountPath(pathname: string): boolean {
  return ACCOUNT_PATH.test(pathname);
}

/** The open management route (feature 003, constitution v4 §7.1). */
const MANAGE_PATH = /^\/manage(?:\/|$)/;

export function isManagePath(pathname: string): boolean {
  return MANAGE_PATH.test(pathname);
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const accounts = readerAccountsEnabled();
  const accountPath = isAccountPath(request.nextUrl.pathname);
  if (accountPath && !accounts) {
    // While reader accounts are off, these routes don't exist (research.md R-19).
    const url = request.nextUrl.clone();
    url.pathname = NOT_FOUND_PATH;
    url.search = "";
    return NextResponse.rewrite(url);
  }
  const managePath = isManagePath(request.nextUrl.pathname);
  if (managePath && !manageRouteEnabled()) {
    // While the route is off it does not exist, for pages and Server Actions alike (R-01).
    // A POST (Server Action) gets a bare 404: rewriting it would still reach action dispatch.
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    }
    const url = request.nextUrl.clone();
    url.pathname = NOT_FOUND_PATH;
    url.search = "";
    return NextResponse.rewrite(url);
  }
  const isApi = request.nextUrl.pathname.startsWith("/api/");
  const gated = await gate(request);
  if (gated) return gated;
  // Signed-out readers go to sign in first. Decided here because a page-level redirect would
  // stream with a 200 (research.md R-17); the page re-checks the session itself.
  if (
    accounts &&
    /^\/account(?:\/|$)/.test(request.nextUrl.pathname) &&
    !request.cookies.has(SESSION_COOKIES[0]) &&
    !request.cookies.has(SESSION_COOKIES[1])
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url, 307);
  }
  const requestHeaders = new Headers(request.headers);

  const existing = request.cookies.get(VISITOR_COOKIE)?.value;
  const visitorId = isValidVisitorId(existing) ? existing : crypto.randomUUID();
  requestHeaders.set(VISITOR_HEADER, visitorId);

  let csp: string | null = null;
  if (!isApi) {
    const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
    csp = buildCsp(nonce, accounts, managePath);
    requestHeaders.set("x-nonce", nonce);
    // Lets the server-rendered header mark the current section without client JS (FR-002).
    requestHeaders.set("x-pathname", request.nextUrl.pathname);
    requestHeaders.set("Content-Security-Policy", csp);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  applySecurityHeaders(response, csp);
  if (accountPath) {
    // Personal pages: never cached, never indexed, no referrer leaks (FR-026, §4.3).
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Referrer-Policy", "no-referrer");
  }
  if (managePath) {
    // Management pages: never cached for others, never indexed (feature 003 research.md R-13).
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Referrer-Policy", "no-referrer");
  }

  if (!isValidVisitorId(existing) && !isApi) {
    response.cookies.set({
      name: VISITOR_COOKIE,
      value: visitorId,
      httpOnly: true,
      secure: isProductionSite() || request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: VISITOR_MAX_AGE_SECONDS,
    });
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|brand/|icon\\.png|apple-icon\\.png|favicon\\.ico).*)",
    },
  ],
};

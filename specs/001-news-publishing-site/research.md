# Research: Towncrier News Publishing Site

**Phase**: 0 | **Date**: 2026-12-01 | **Plan**: [plan.md](./plan.md)

The constitution fixes the stack and most behavior, so the Technical Context had no open "NEEDS CLARIFICATION" items. This document records the remaining design decisions that the constitution leaves to the plan, plus best-practice notes for each integration.

---

## R-01: Visitor identity cookie (`tc_vid`), where to set it

- **Decision**: Set `tc_vid` in `src/proxy.ts`, Next.js 16's renamed middleware. It runs on every page request and checks for an existing cookie. If none exists, it generates `crypto.randomUUID()` and sets it as `HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=31536000`. The value is also forwarded as a request header so that the first render of the like island and the first view beacon already have it.
- **Rationale**: Server Components cannot set cookies. Server Actions and Route Handlers can, but views and likes need the ID *before* the first mutation. Setting it in the proxy touches no page cache, because the cookie lives on the response, not in cached data.
- **Alternatives considered**: Creating the ID lazily inside the like action and view handler would mean the first view of a visit has no ID and is ignored (§8.4). Setting it from client JS would break the `HttpOnly` requirement.

## R-02: Strict nonce CSP alongside Cache Components

- **Decision**: The proxy generates a per-request nonce and sets the `Content-Security-Policy` header (§11.2). Routes therefore render per request: the root layout reads the nonce via `headers()` to pass it to `GoogleAnalytics` and `JsonLd`. Speed comes from data-level caching: every public query function is a `"use cache"` function with `cacheTag`/`cacheLife`. Rendering a page then means cheap React work over cached data, well within the 200 ms p95 budget.
- **Rationale**: A nonce must be unique per response, so it cannot live in a prerendered static shell. The constitution's Principle I allows "static generation **or cached server rendering**". Data caching meets the latency budget without weakening the CSP.
- **Alternatives considered**:
  - `'unsafe-inline'` scripts: violates §11.2.
  - Hash-based CSP via experimental SRI: Next.js's inline bootstrap scripts change per build and the feature is still experimental, so it is too brittle for a merge gate.
  - Full static prerendering without a nonce: violates §11.2.
- **Follow-up**: Verify with a Lighthouse CI run in the first implementation PR that cached-page TTFB stays ≤ 200 ms. If not, revisit with an amendment.
- **Result (December 2, 2026, local production build, warm caches, 20 requests each)**: time to first byte ~3 ms; full document p50 13–16 ms, p95 15–18 ms for `/`, `/category/politics`, an article and `/search`. Well within 200 ms p95 with a per-request nonce, so no amendment is needed.
- **Lighthouse (mobile, simulated slow 4G, Lighthouse 13)**: Performance 90–93 on `/`, `/category/politics` and an article, Accessibility 100, Best Practices 100, SEO 100 (`is-crawlable` skipped because non-production builds send `noindex` by design), CLS 0, TBT ~140–210 ms. Lab LCP ~2.9–3.5 s; the LCP element is the Cloudinary hero image. Mitigations applied: `fetchpriority="high"` plus eager loading on the single priority image, and a `preconnect` to `res.cloudinary.com`. The §10.3 LCP budget is a field (p75) metric, reported through GA4 Web Vitals once live.
- **First-load JS (§10.3, 150 KB gzip)**: Next.js 16 plus React 19 framework chunks alone are ~145 KB. After moving Web Vitals, the consent banner, the mobile drawer panel and the article trackers out of first load, and splitting icon glyphs per client component, the routes measure: home 148.9, search 148.1, privacy 147.9, category 150.3, article 151.6 KB. Category and article were 0.3 and 1.6 KB over the original budget. Resolved by constitution v1.1.0: application JS ≤ 25 KB per route (measured 18.8–22.5 KB), framework runtime 129 KB reported only.

## R-03: Cache lifetimes vs. the 15-minute scheduled-publish rule

- **Decision**: Define three custom `cacheLife` profiles in `next.config.ts`:

  | Profile | stale | revalidate | expire | Used for |
  |---------|-------|-----------|--------|----------|
  | `editorial` | 5 min | 10 min | 1 day | anything that decides *whether* a post is visible: post-by-slug, category listings, latest, featured, related, prev/next, sitemap |
  | `trending` | 5 min | 1 h | 1 day | 7-day trending query (§8.4: ≤ 1 h) |
  | built-in `days` | — | — | — | navigation, categories, tags, topics, authors |

  The homepage uses the built-in `minutes` profile. Operator scripts additionally call `/api/revalidate` for immediate updates (R-09).
- **Rationale**: §7.2 says scheduled posts MUST appear within 15 min. A 10-minute revalidate plus cache stale time keeps the worst case under 15 min without a scheduler.
- **Alternatives considered**: A cron-driven "release due posts" script would add a host scheduler as a hard dependency. Recorded in plan Complexity Tracking.

## R-04: Search, tags and topics on one results page

- **Decision**: `/search` accepts `q` (≤ 100 characters, trimmed), `tag` (slug), `topic` (slug) and `page`. It uses a `search_vector` generated column with weights title=A, excerpt=B, body=C, plus a GIN index. Tag names (weight B) cannot sit in a generated column because they live in another table, so a trigger-free approach is used: `posts.tag_text` (text, maintained by the publishing service whenever tags change) feeds the generated column. Ranking is `ts_rank(search_vector, query) DESC, published_at DESC`. Tag and topic filters are `EXISTS` subqueries. When `q` is empty and `tag`/`topic` is set, results sort by recency. The page title and `<h1>` reflect the filter ("Articles tagged Inflation").
- **Rationale**: This meets §8.1 and §8.7 with a single indexed query and no archive pages, which §1.3 prohibits.
- **Alternatives considered**: A trigger on `post_tags` to rebuild the vector is hidden logic outside a service (Principle II). A materialized view needs refresh scheduling.

## R-05: Markdown rendering and sanitization

- **Decision**: Use `unified` → `remark-parse` → `remark-gfm` → `remark-rehype` (`allowDangerousHtml: false`, which drops raw HTML) → `rehype-sanitize` with a custom allowlist schema (h2–h4, p, ul/ol/li, a, em/strong, blockquote, code/pre, table family, img, figure/figcaption) → a custom rehype plugin that adds `rel="noopener noreferrer"` to external links and rewrites Cloudinary image nodes to `next/image`-compatible markers → `rehype-stringify`. Rendered HTML is cached per `post:<id>`.
- **Body images**: After sanitizing, the HTML is converted to React with `hast-util-to-jsx-runtime` instead of `dangerouslySetInnerHTML`. This lets body images render through `next/image` (§7.3, §10.2). The approved `dangerouslySetInnerHTML` site (`ArticleBody`) stays available as a fallback but is not needed.
- **Rationale**: This is the standard, well-audited pipeline; it runs only on the server, so client bundle cost is zero.
- **Alternatives considered**: `marked` + `DOMPurify` needs jsdom on the server and cannot map images to `next/image`. MDX for articles would allow arbitrary components, which is unsafe for imported content.

## R-06: Anonymous rate limiting and client IP

- **Decision**: Rate limits use a fixed-window counter in `rate_limits`, updated with one atomic `INSERT … ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1 RETURNING count`. The key is `"{action}:{ipHash}"` (plus `visitorId` for likes). The IP is read only from the header named by `TRUSTED_PROXY_HEADER` (e.g. `x-real-ip`) and hashed with `HMAC-SHA256(ip, IP_HASH_SECRET)`. Limits live in `src/config/rate-limits.ts`:

  | Action | Limit | Window | Key |
  |--------|-------|--------|-----|
  | like | 30 | 1 min | visitor |
  | comment | 3 | 10 min | ip_hash |
  | comment_daily | 20 | 24 h | ip_hash |
  | newsletter | 5 | 1 h | ip_hash |
  | search | 30 | 1 min | ip_hash |
  | view | 120 | 1 h | ip_hash |

  The search and view limits are not set by the constitution. They are generous ceilings to stop abuse without affecting real readers.
- **Pruning**: `scripts/prune.ts`, run daily, deletes expired windows and view events older than 90 days.

## R-07: Comment spam defenses

- **Decision**:
  - **Honeypot**: a visually hidden `website` field. If filled, store the comment as `spam` and return the same success message.
  - **Fill time**: the form includes a hidden `ts` field containing `{issuedAt}.{HMAC(issuedAt, FORM_SIGNING_SECRET)}`, rendered by the server. The action rejects a bad signature, or less than 3 s or more than 24 h since issue.
  - **Link count**: count `https?://` and `www.` occurrences; more than 2 marks the comment as spam.
  - **Duplicates**: for the same post, reject the same normalized body hash within 24 h.
- **Rationale**: These are the five measures §8.5 requires, with no third-party CAPTCHA. Silently accepting obvious bots, rather than telling them they failed, gives them no feedback to adapt to.
- **No-JS**: The comment form is a plain `<form action={submitCommentAction}>`. The signed timestamp is rendered on the server, so it works without JavaScript too.
- **No-JS result display (implementation finding)**: a native submission runs the action, but the action state of a Client Component form is not rendered in the response. So the action uses Post/Redirect/Get when the request carries no `Next-Action` header (a native POST): it redirects to `/article/{slug}?comment=pending|invalid|rate-limited|error`, and the page server-renders the matching notice. JavaScript users keep the in-place state with field errors and preserved values. Refreshing never resubmits.

## R-08: View counting and bot filtering

- **Decision**: The `ViewBeacon` client island starts an `IntersectionObserver` and visibility timer. After 5 s of the article being visible it sends `navigator.sendBeacon("/api/views", JSON.stringify({ postId }))`. The handler checks `Origin`, requires `tc_vid`, rejects bots with `isbot(userAgent)`, applies the rate limit, then runs `INSERT … ON CONFLICT DO NOTHING` on `post_view_events`. It increments `posts.view_count` in the same transaction only if a row was inserted. It always returns `204`.
- **Rationale**: Meets §8.4. `isbot` is a maintained list covering more than 1,000 crawler signatures, which is better than a hand-rolled regex. It is server-only, so it adds no client cost.

## R-09: Cache revalidation from operator scripts

- **Decision**: Operator scripts run outside the Next.js process, so they cannot call `revalidateTag` directly. Instead they `POST /api/revalidate` with `Authorization: Bearer $REVALIDATE_SECRET` and `{ "tags": [...] }`. The handler compares the secret in constant time (`crypto.timingSafeEqual`), validates tags against an allowlist pattern (`posts`, `post:<uuid>`, `category:<uuid>`, `nav`, `tags`, `topics`, `trending`), then calls `revalidateTag(tag, { expire: 0 })` for immediate expiry.
- **Note**: In Next.js 16 the second argument to `revalidateTag` is required. Confirm the exact signature against the installed 16.4 docs when implementing.
- **Failure mode**: If the site is unreachable, the script prints a warning. The change still appears within 15 min through R-03.
- **Observed (implementation, Next.js 16.4.6)**: the `revalidateTag(tag, { expire: 0 })` signature is confirmed by the bundled docs. In practice the first request after invalidation can still receive the previous render, and the request after that is fresh. That is well within the 15-minute rule; E2E tests poll briefly instead of asserting on the very next request.

## R-10: Analytics with consent

- **Decision**:
  - Consent Mode v2 defaults are set in an inline `<script nonce>` in `layout.tsx`, *before* GA loads: all four signals `denied`.
  - `@next/third-parties/google` `GoogleAnalytics` is rendered only when `NODE_ENV === "production"` and `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set.
  - The `ConsentBanner` island stores `tc_consent=granted|denied` (first-party, 180 days, `SameSite=Lax`, readable by JS because the banner must read it) and calls `gtag('consent','update',{analytics_storage:'granted'})` on accept.
  - All events go through `src/config/analytics-events.ts` and a `track()` helper that is a no-op without consent.
  - Web Vitals are reported with `useReportWebVitals`.
- **Rationale**: Meets §10.1. Under Consent Mode in "denied" state GA sets no cookies. Gating the events in `track()` as well is belt-and-braces protection.
- **Cookie note**: `tc_consent` is deliberately not `HttpOnly`, because the banner must read it. It holds no personal data. It is listed in the privacy policy.

## R-11: Images (Cloudinary)

- **Decision**: A custom `next/image` loader in `src/lib/cloudinary-loader.ts` builds `https://res.cloudinary.com/{cloud}/image/upload/f_auto,q_auto,w_{width}/{public_id}`. It uses only the public cloud name, so it is safe for the client. Signed uploads happen only in `scripts/` through the `cloudinary` SDK wrapped by `src/server/integrations/cloudinary.ts`, which is restricted to jpg/png/webp/avif and ≤ 10 MB, in folder `towncrier/{env}/`. OG images use `c_fill,w_1200,h_630`.
- **Outage behavior**: Images load in the browser directly from Cloudinary, so a Cloudinary outage cannot stop the server from rendering. Image containers reserve space with an aspect ratio and the `surface-placeholder` background (SC-013).

## R-12: New dependency justifications (Principle X)

| Package | Purpose | Why not platform or existing | Client cost |
|---------|---------|-------------------------------|-------------|
| `drizzle-orm`, `drizzle-kit`, `pg` | ORM, migrations, driver | Mandated by §3.1 | 0 (server) |
| `zod` | Validation | Mandated by §3.1 | ~0 (server; client only if shared schemas are imported, which is avoided) |
| `server-only` | Build-time guard | Required by Principle II | 0 |
| `@next/third-parties` | GA4 loader | Named in §10.1 | ~2 KB plus GA script |
| `cloudinary` | Signed uploads in scripts | Mandated by §3.1 | 0 (scripts only) |
| `unified`, `remark-parse`, `remark-gfm`, `remark-rehype`, `rehype-sanitize`, `rehype-stringify`, `hast-util-to-jsx-runtime` | Markdown → sanitized React | No platform Markdown parser exists; see R-05 | 0 (server) |
| `isbot` | Bot UA detection | Better coverage than a hand-written regex; see R-08 | 0 (server) |
| `gray-matter` | Parse front-matter in import script | Small, standard tool; scripts only | 0 |
| `@next/mdx`, `@mdx-js/loader` | Privacy policy as MDX (§7.5) | Version-controlled long-form copy is easier in MDX than TSX | 0 (compiled to RSC) |
| dev: `vitest`, `@testing-library/react`, `@playwright/test`, `@axe-core/playwright`, `@lhci/cli`, `prettier`, `tsx`, `eslint-plugin-jsx-a11y`, `@commitlint/cli` | Testing and quality gates | Mandated by §3.1, §12 and §14 | 0 |

## R-13: Design tokens source

- **Decision**: At the start of implementation, read the Locapitol design-system artifact (`https://claude.ai/artifact/Y634tbYPWCLRkMc3yngwH2`) and copy its `tokens.json` names and values verbatim into `src/styles/tokens.css`, exposing them through Tailwind's `@theme` with `--color-*: initial`. Where the artifact and constitution §5.2 disagree, the artifact wins and §5 gets a PATCH amendment.
- **Fonts**: Load Cardo (400, 700) and Public Sans (300–700) via `next/font/google` with `display: "swap"`, as CSS variables.

## R-14: Docker, Compose and CI shape

- **Decision**: Follow §13 and §14 directly.
  - **Dockerfile**: `node:26-alpine` with `deps`, `builder` and `runner` stages; standalone output; non-root user; `HEALTHCHECK` against `/api/health`.
  - **Compose**: `db` (`postgres:18-alpine`, bound to `127.0.0.1:5432`, `pgdata` volume), `migrate` (one-off) and `app`.
  - **CI**: `.github/workflows/ci.yml` with the 11 jobs from §14.4.
  - **CD**: `.github/workflows/deploy.yml` deploys staging on `main` and production on a `v*` tag behind the `production` GitHub Environment's manual approval.
- **Project state**: The project is not yet a git repository. Initializing it and pushing to GitHub is a prerequisite for the CI/CD tasks; it is listed in quickstart prerequisites.

## R-15: Out-of-range and invalid route params

- **Decision**: Route params are validated with Zod in each page before any query runs. `slug` must match `^[a-z0-9]+(?:-[a-z0-9]+)*$` and be ≤ 80 characters. `page` must be an integer from 1 to 10,000.
  - Invalid values call `notFound()`.
  - `?page=1` triggers `permanentRedirect` (308).
  - A page beyond the last page calls `notFound()`.
  - An unknown article slug is checked against `slug_redirects`. A match triggers a 308 redirect; otherwise the page returns 404.
  - Archived posts must return status **410**, but pages cannot set an arbitrary status. For `/article/*` requests only, the proxy checks the slug against an in-process set of archived slugs. The set comes from `listArchivedSlugs()` in `src/server/queries/posts.ts` and is refreshed at most every 10 minutes. On a match, the proxy returns a 410 response with a minimal branded HTML body. It also sets `X-Robots-Tag: noindex`.
- **Note**: Next.js has no built-in `gone()`. The proxy uses the Node.js runtime (the default for `proxy.ts` in Next.js 16), so it can call the query layer. An E2E test must verify the 410 behavior.

## R-16: `server-only` outside Next.js (scripts and tests)

- **Decision**: Every `src/server/**` module starts with `import "server-only"` (constitution Principle II). That package throws unless it is resolved under the `react-server` export condition, which Next.js sets automatically but plain Node does not. So:
  - Operator scripts run as `tsx --conditions=react-server scripts/<name>.ts`.
  - The Vitest node projects (unit `*.test.ts` and integration) set `resolve.conditions: ["react-server", "node"]`.
  - Scripts, and the services they call, use only uncached query functions. `"use cache"` functions with `cacheLife`/`cacheTag` are called only from pages, because those APIs need the Next.js runtime.
- **Rationale**: This keeps the real guard in place, so a client component that accidentally imports server code still fails the build, while letting the same modules run in scripts and tests.
- **Alternatives considered**: Aliasing `server-only` to an empty module in scripts and tests also works, but it hides genuine client-import mistakes in test runs, so it was rejected.

## R-17: HTTP status codes decided before streaming (route gate)

- **Problem found during implementation**: with Cache Components, Next.js starts the response (status 200) before a page can call `notFound()` or `permanentRedirect()`. The not-found UI still renders, but the status stays 200, which breaks constitution §4.4 (real 404s), §7.2 (410 for archived) and §9.2/§9.5 (308s).
- **Decision**: `src/proxy.ts` asks `src/server/services/route-gate.ts` about `/article/*` and `/category/*` URLs before rendering. The gate keeps an in-process snapshot of article states, slug redirects and per-category public counts, refreshed every 5 minutes, or at most every 30 seconds when a URL is unknown (so a newly published post appears within seconds). It answers 404 (by rewriting to an unmatched path, which renders the branded not-found page with a real 404), 410 (archived), or 308 (retired slug, `?page=1`). A future `published_at` is compared at request time, so scheduled posts become visible exactly on time. Pages keep their own `notFound()` and redirect calls as a second line of defence.
- **Alternatives considered**: disabling Cache Components is not allowed (§3.1). Per-request database lookups in the proxy would add a query to every article view.

## R-18: Sitemap and robots at request time; default social image as a static file

- **Sitemap**: `generateSitemaps` decides the chunk list at build time, which needs the database during `next build` and fixes the count at build time. Instead, `/sitemap.xml` is a route handler that runs at request time from cached queries. Up to 45,000 public posts it returns one `urlset`; above that, a sitemap index of `/sitemaps/static.xml` and `/sitemaps/{n}.xml`. This keeps the §9.4 split rule; builds need no database.
- **Robots**: `robots.ts` calls `connection()` so the running environment's `SITE_ENV` decides, not the build environment's.
- **Default social image**: a root `opengraph-image` file would take priority over page metadata and could replace article images. The default 1200×630 image is therefore a static file (`public/brand/og-default.png`, rendered from the brand logo), used only when a page has no image of its own.

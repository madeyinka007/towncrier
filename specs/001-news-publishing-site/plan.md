# Implementation Plan: Towncrier News Publishing Site

**Branch**: `001-news-publishing-site` | **Date**: 2026-12-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-news-publishing-site/spec.md`

## Summary

Build Towncrier, a public, account-free editorial news site. Readers can read articles, browse the homepage and five data-driven categories, search by keyword, tag or topic, like and share articles, see view counts, post moderated comments and subscribe to a newsletter. Editors manage all content through operator CLI scripts; there is no web admin.

The technical approach follows the constitution:

- A single Next.js 16 App Router app with Cache Components renders every page on the server, with small client islands for interactivity.
- PostgreSQL 18, accessed via Drizzle, stores content, engagement and rate-limit state. PostgreSQL full-text search powers search.
- Cloudinary serves all images.
- GA4 loads behind Consent Mode v2.
- The app ships as one Docker image through a GitHub Actions pipeline.

Engagement is anonymous: a random `tc_vid` cookie identifies a browser, and IPs are stored only as HMACs. SEO (metadata, JSON-LD, sitemap, robots) is produced entirely on the server.

## Technical Context

**Language/Version**: TypeScript 5 (`strict`, plus `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`) on Node.js 26 LTS (v26.13.1 installed locally).

**Primary Dependencies**:

- Already installed: Next.js 16.4.6 (App Router, `cacheComponents: true`), React 19.3, Tailwind CSS v4.3.
- To add: Drizzle ORM and drizzle-kit, `pg`, Zod, `@next/third-parties`, `cloudinary` (server/scripts only), `unified`/`remark-parse`/`remark-gfm`/`remark-rehype`/`rehype-sanitize`/`rehype-stringify` (server-only Markdown pipeline), `isbot` (server-only), `gray-matter` (scripts only), `server-only`.
- Dependency justifications are in [research.md](./research.md) §R-12.

**Storage**: PostgreSQL 18 (Drizzle schema and committed SQL migrations). Cloudinary stores media; the database keeps only `public_id`s.

**Testing**: Vitest + React Testing Library (unit, component, integration against a real PostgreSQL `towncrier_test`), Playwright + `@axe-core/playwright` (E2E), Lighthouse CI.

**Target Platform**: Linux OCI container (`node:26-alpine`, standalone output) behind a reverse proxy, with managed PostgreSQL. Browsers: last 2 versions of evergreen browsers and iOS Safari, from 320px wide.

**Project Type**: Web application. It is a single full-stack Next.js project, not split into frontend and backend.

**Performance Goals**:

- Core Web Vitals at p75 on mobile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
- Lighthouse (mobile): Performance ≥ 90; Accessibility, Best Practices and SEO ≥ 95.
- First-load JS ≤ 150 KB gzipped per route.
- Server response for a cached page ≤ 200 ms at p95.
- Any single DB query ≤ 50 ms at p95 with 10k posts.

**Constraints**:

- No accounts of any kind. No web admin.
- No Redis, queues or external search.
- Strict nonce-based CSP.
- No raw IPs stored.
- GA4 is consent-gated.
- Scheduled and newly published posts become visible within 15 min.
- Engagement counts may be stale by up to 5 min.
- Comment and newsletter forms must work without JavaScript.
- WCAG 2.2 AA.

**Scale/Scope**: 5 public page types plus search, sitemap and robots. Designed for 10k+ posts (sitemap splits beyond 45k) and moderate news-site traffic served from cached data. The scope is 9 user stories and 41 functional requirements.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

### Principles (§2)

| # | Principle | How this plan complies | Status |
|---|-----------|------------------------|--------|
| I | Server-First Rendering | All routes are Server Components. Client islands are limited to: `LikeButton`, `ShareBar` (copy link and `navigator.share`), `CommentForm` enhancement, `NewsletterForm` enhancement, `MobileNav`, `ConsentBanner` (with the footer's "Cookie settings" trigger), `ViewBeacon`, `ReadDepthTracker`, `SearchTracker`, and `WebVitals`. Each starts with a one-line justification comment. | ✅ |
| II | Strict Layered Architecture | The layout follows §4.1 (see Project Structure). ESLint `no-restricted-imports` enforces the layer boundaries. Every `src/server/**` module starts with `import "server-only"`. Each business rule lives in exactly one service. | ✅ |
| III | Data-Driven Content | Navigation is built from `categories` where `in_nav` is true, ordered by `nav_order`. Category slugs appear only in `seed.ts`, and a CI grep guards this. Site constants live in `src/config/site.ts`. | ✅ |
| IV | Design System Fidelity | `src/styles/tokens.css` mirrors the Locapitol `tokens.json`. Tailwind's default palette is reset. Logos come from `assets/TOWNCRIER — *`. There is no dark mode. | ✅ |
| V | SEO Is a Build Requirement | `generateMetadata` runs on every indexable route. `NewsArticle`, `BreadcrumbList`, `WebSite` and `Organization` JSON-LD are server-rendered. Unpublished content returns 404 and archived content returns 410. | ✅ |
| VI | Anonymous by Design | The `tc_vid` cookie (UUIDv4, HttpOnly, Secure, Lax, 1 year) is set in `src/proxy.ts`. Only `HMAC-SHA256(ip)` is stored. There are no user, session or account tables. | ✅ |
| VII | Untrusted Input, Trusted Output | Every action and handler validates input with Zod first. Reader text renders as plain text. Markdown goes through `rehype-sanitize` with an allowlist. `dangerouslySetInnerHTML` appears only in `ArticleBody` and `JsonLd`. All write endpoints are rate-limited. | ✅ |
| VIII | Performance Budgets | Lighthouse CI and the bundle-size check run as CI gates. All images use `next/image` with a Cloudinary loader. Only the LCP image is marked `priority`. | ✅ |
| IX | Verified Before Merged | All 11 CI jobs from §14.4 are required. Each acceptance scenario maps to a test (see [quickstart.md](./quickstart.md)). | ✅ |
| X | Simplicity Over Abstraction | There is no repository or DI layer. Every new dependency is justified (R-12). No new infrastructure services are added. | ✅ |

### Architectural Constraints (§15)

| # | Constraint | Status |
|---|-----------|--------|
| 1 | No auth or registration | ✅ No identity tables, login routes or roles. |
| 2 | No enterprise complexity | ✅ Single app. Rate limiting uses a PostgreSQL table; there is no Redis or queue. |
| 3 | No duplicated business logic | ✅ One service per rule: `likes`, `views`, `comments`, `newsletter`, `search`, `rate-limit`, `publishing`. |
| 4 | No hardcoded categories | ✅ Enforced by the CI grep. |
| 5 | No DB queries in presentation | ✅ Enforced by the ESLint boundary rule. |
| 6 | No credentials client-side | ✅ Only `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID` and `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` reach the browser. |
| 7 | No unnecessary Client Components | ✅ The island list above is exhaustive. |
| 8 | No client-only SEO | ✅ E2E tests run with JavaScript disabled. |
| 9 | No unoptimized images or unjustified dependencies | ✅ `next/image` with a Cloudinary loader; dependencies justified in R-12. |
| 10 | No design-system deviation | ✅ Tokens and the §5.5 component set only. |

**Gate result (pre-research)**: PASS. One internal tension in the constitution is resolved in research (R-03) and recorded under Complexity Tracking. It is not a violation.

**Gate result (post-design re-check)**: PASS. The data model matches §6.2–§6.4 exactly, with one addition (`slug_redirects`) that §9.5 itself mandates. The contracts expose no content-editing endpoint (§7.1). The only mutating Route Handlers are `/api/views` and `/api/revalidate`: the first checks `Origin`, the second requires a bearer secret.

## Project Structure

### Documentation (this feature)

```text
specs/001-news-publishing-site/
├── plan.md              # This file
├── research.md          # Phase 0: decisions and rationale
├── data-model.md        # Phase 1: tables, constraints, state machines
├── quickstart.md        # Phase 1: run and validation guide
├── contracts/
│   ├── routes.md            # Public pages: URLs, status codes, metadata, caching
│   ├── server-actions.md    # like / comment / newsletter actions
│   ├── http-api.md          # /api/health, /api/views, /api/revalidate, sitemap, robots
│   ├── operator-cli.md      # scripts/ commands for editors and operators
│   └── analytics-events.md  # GA4 events and consent behavior
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks; not created here)
```

### Source Code (repository root)

```text
src/
├── proxy.ts                       # tc_vid cookie, CSP nonce, security headers, non-prod noindex
├── app/
│   ├── layout.tsx                 # fonts, Header/Footer, metadataBase, GA + consent
│   ├── page.tsx                   # Homepage
│   ├── category/[slug]/page.tsx   # Category listing (+ ?page=N)
│   ├── article/[slug]/page.tsx    # Post detail
│   ├── search/page.tsx            # Search (q, tag, topic, page)
│   ├── privacy-policy/page.mdx
│   ├── sitemap.ts  robots.ts  opengraph-image.tsx
│   ├── not-found.tsx  error.tsx  global-error.tsx
│   └── api/
│       ├── health/route.ts
│       ├── views/route.ts
│       └── revalidate/route.ts
├── components/
│   ├── ui/          # Button, CategoryTag, TextField, Pagination, SectionHeading, Icon/*
│   ├── layout/      # Header, MobileNav, Footer, Breadcrumbs, SkipLink, ConsentBanner
│   ├── article/     # PostCard, HeroTile, PostMeta, ArticleBody, ShareBar, PrevNextPost,
│   │                # RelatedPosts, JsonLd, ViewBeacon, ReadDepthTracker
│   └── engagement/  # LikeButton, CommentForm, CommentList, NewsletterForm
├── server/
│   ├── db/          # client.ts, schema/{content,engagement,newsletter,ops}.ts, seed.ts
│   ├── queries/     # posts.ts, categories.ts, taxonomy.ts, comments.ts, likes.ts,
│   │                # views.ts, newsletter.ts, rate-limits.ts, redirects.ts, published.ts
│   ├── services/    # likes.ts, views.ts, comments.ts, newsletter.ts, search.ts,
│   │                # rate-limit.ts, publishing.ts, related.ts, errors.ts
│   ├── actions/     # like-actions.ts, comment-actions.ts, newsletter-actions.ts
│   └── integrations/# cloudinary.ts, markdown.ts, analytics.ts
├── lib/             # slug.ts, reading-time.ts, dates.ts, seo/{metadata,jsonld}.ts,
│                    # visitor.ts, ip-hash.ts, form-signature.ts, logger.ts, result.ts
├── config/          # env.ts, site.ts, rate-limits.ts, analytics-events.ts
└── styles/          # globals.css, tokens.css
drizzle/             # generated migrations (committed)
scripts/             # operator CLI (see contracts/operator-cli.md)
tests/
├── integration/     # Vitest + real PostgreSQL
└── e2e/             # Playwright + axe
Dockerfile  compose.yaml  .dockerignore  .env.example  .nvmrc
.github/workflows/   # ci.yml, deploy.yml
```

**Structure Decision**: A single Next.js project laid out exactly as constitution §4.1 requires. Two additions:

- `src/proxy.ts`: Next.js 16's renamed middleware, required for the visitor cookie and CSP nonce.
- `src/server/integrations/markdown.ts`: keeps the Markdown pipeline behind one integration module, per §4.6.

The existing create-next-app files in `src/app/` (`page.tsx`, `layout.tsx`, `globals.css`) will be replaced. `globals.css` moves to `src/styles/`.

## Complexity Tracking

> No constitutional violations. One clarification is recorded for transparency.

| Item | Why Needed | Simpler Alternative Rejected Because |
|------|------------|--------------------------------------|
| Listing caches use a custom `cacheLife("editorial")` profile (revalidate 10 min) instead of `"hours"` for queries that list posts or resolve a post by slug (§4.3 "default") | §7.2 requires scheduled posts to appear within 15 min, and §4.3 states `hours` only as a *default*. A shorter profile on post-visibility queries satisfies both. Content-only data (navigation, categories, tags, article bodies keyed by id) keeps `days`/`hours`. | A cron job that calls `/api/revalidate` when scheduled posts fall due would need host-level scheduling and adds a moving part that, if missed, silently breaks scheduling. Recommend a PATCH amendment to §4.3 noting the exception. |
| First-load JS on category and article pages measures 150.3 and 151.6 KB gzip against the 150 KB budget (§10.3), recorded December 2, 2026 | The Next.js 16 + React 19 runtime alone is ~145 KB, leaving ~5 KB for all client islands. Every non-essential island is already lazy-loaded (research.md R-02 results). | Removing reader features (likes, share, comments, newsletter) or the constitution-mandated `next/image`. **Needs an owner decision**: amend §10.3 (e.g. 155 KB, or budget app code separately from the framework), or accept a waiver per §16.4. |


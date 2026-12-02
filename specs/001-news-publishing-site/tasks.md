---
description: "Task list for the Towncrier News Publishing Site"
---

# Tasks: Towncrier News Publishing Site

**Input**: Design documents from `specs/001-news-publishing-site/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included. Tests are mandatory here because of constitution Principle IX ("each acceptance scenario MUST map to at least one automated test"), §12.4 and spec FR-041. Within each story, write the tests first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story. Story phases run in spec priority order: P1 (US1, US2), then P2 (US3, US4, US8, US9), then P3 (US5, US6, US7). Story labels keep the spec's numbering.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task).
- **[Story]**: The user story from spec.md that this task belongs to.
- **Field citations**: Constraints are cited as `data-model.md <table>.<column>` and are not restated. data-model.md is canonical.

## Path Conventions

This is a single Next.js project at the repository root, laid out per plan.md:

| Path | Contents |
|------|----------|
| `src/` | application code |
| `drizzle/` | generated migrations |
| `scripts/` | operator CLI |
| `tests/integration/` | integration tests |
| `tests/e2e/` | end-to-end tests |
| `*.test.ts(x)` beside the source | unit and component tests |

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Turn the create-next-app skeleton into the constitution's toolchain.

- [ ] T001 Initialize git (`git init`, first commit of the current tree), add `.nvmrc` containing `26`, and add `"engines": { "node": ">=26 <27" }` to package.json
- [ ] T002 Install runtime dependencies from research.md R-12 (`drizzle-orm pg zod server-only @next/third-parties cloudinary unified remark-parse remark-gfm remark-rehype rehype-sanitize rehype-stringify hast-util-to-jsx-runtime isbot @next/mdx @mdx-js/loader`) and dev dependencies (`drizzle-kit @types/pg vitest @vitest/coverage-v8 @testing-library/react @testing-library/user-event jsdom @playwright/test @axe-core/playwright @lhci/cli prettier tsx gray-matter eslint-plugin-jsx-a11y @commitlint/cli @commitlint/config-conventional`) in package.json
- [ ] T003 [P] Enable `noUncheckedIndexedAccess`, `noImplicitOverride` and `noFallthroughCasesInSwitch`, and set target `ES2022`, in tsconfig.json (constitution §12.1)
- [ ] T004 [P] Extend eslint.config.mjs with: jsx-a11y recommended; `@typescript-eslint/no-explicit-any: error`; `no-console` (off for `src/lib/logger.ts` and `scripts/**`); and `no-restricted-imports` layer boundaries from constitution Principle II (presentation must not import `drizzle-orm`, `@/server/db/**` or `@/server/queries/**` schema internals; `src/lib` must not import `@/server/**`)
- [ ] T005 [P] Add Prettier config `.prettierrc` and `.prettierignore`, and commitlint config `commitlint.config.mjs` (Conventional Commits, constitution §14.2)
- [ ] T006 [P] Create Vitest configs: vitest.config.ts (jsdom for `*.test.tsx`; node for `*.test.ts`; coverage thresholds of 80% lines on `src/server/services/**` and `src/lib/**`) and vitest.integration.config.ts (node, `tests/integration/**`, single thread, global setup `tests/integration/global-setup.ts`). Both node projects set `resolve.conditions: ["react-server", "node"]` so `server-only` resolves to its no-op build (research.md R-16).
- [ ] T007 [P] Create playwright.config.ts (Chromium desktop, plus a WebKit iPhone viewport smoke project; webServer runs `npm run start` against a seeded DB) and tests/e2e/fixtures.ts, which exports a `test` fixture that runs `@axe-core/playwright` after each page visit and fails on serious or critical violations
- [ ] T008 [P] Create compose.yaml with services `db` (postgres:18-alpine; `127.0.0.1:5432`; volume `pgdata`; `pg_isready` healthcheck), `migrate` (one-off, runs `npm run db:migrate` with `MIGRATION_DATABASE_URL`), `app` (depends on db healthy; uses the DML-only `DATABASE_URL`) and `db-test` (profile `test`; database `towncrier_test`; port 5433), per constitution §13.2. Mount `docker/postgres/init/01-roles.sql` into `db`: it creates `towncrier_migrator` (owns the schema, runs DDL) and `towncrier_app` (SELECT, INSERT, UPDATE and DELETE only, with default privileges on future tables), per constitution §11.7.
- [ ] T009 [P] Create a multi-stage Dockerfile (deps → builder → runner; `node:26-alpine`; non-root user; standalone output; `HEALTHCHECK` curl `/api/health`; port 3000) and `.dockerignore`, per constitution §13.1
- [ ] T010 [P] Create .env.example with every variable listed in quickstart.md § Setup plus `MIGRATION_DATABASE_URL` (the DDL role, used only by migrations), each with a description and a safe dummy value. Ensure `.gitignore` ignores `.env*` except `.env.example`.
- [ ] T011 [P] Create drizzle.config.ts (schema `src/server/db/schema/*.ts`, out `drizzle/`, dialect postgresql, credentials from `MIGRATION_DATABASE_URL`, never the app role)
- [ ] T012 Add npm scripts to package.json: `typecheck`, `format`, `format:check`, `test`, `test:integration`, `test:e2e`, `lhci`, `db:generate`, `db:migrate`, `db:seed`, `db:setup`, plus `tsx --conditions=react-server` aliases for every command in contracts/operator-cli.md (e.g. `"post:import": "tsx --conditions=react-server scripts/post-import.ts"`, research.md R-16)
- [ ] T013 Remove the create-next-app boilerplate (`src/app/page.tsx` content, `public/{file,globe,next,vercel,window}.svg`), move `src/app/globals.css` to `src/styles/globals.css`, and copy the `assets/TOWNCRIER — *` logos and favicon into `public/brand/` with kebab-case names, replacing `src/app/favicon.ico`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Config, database core, design system, layout shell, security proxy, rate limiting, SEO helpers and CI. Every story depends on these.

**⚠️ CRITICAL**: No user-story work can begin until this phase is complete.

### Config and utilities

- [ ] T014 Create src/config/env.ts: a Zod schema parsing every variable in .env.example (including `SITE_ENV` as `local | preview | production` and `DB_POOL_MAX` defaulting to 10). The running app never reads `MIGRATION_DATABASE_URL`; it is parsed only by a separate src/config/migration-env.ts used by drizzle.config.ts and the migrate step. It fails fast on invalid values and exports `env` (server-only) and `publicEnv` (only the 3 allowed `NEXT_PUBLIC_*` variables, constitution §4.5).
- [ ] T015 [P] Create src/config/site.ts with the site name "Towncrier", tagline, description, base URL (from publicEnv), social handles, default OG image public_id, logo paths and privacy contact email
- [ ] T016 [P] Create src/lib/logger.ts: a JSON-lines logger with fields `level`, `msg`, `route`, `requestId`, `durationMs` and `error`. It redacts emails and IPs (constitution §10.4).
- [ ] T017 [P] Create src/lib/result.ts (the `ActionResult<T>` and `ErrorCode` types from contracts/server-actions.md) and src/server/services/errors.ts (`NotFoundError`, `ValidationError`, `RateLimitedError`, `ConflictError`, plus a `toActionError()` mapper that produces the user-safe messages from contracts/server-actions.md)
- [ ] T018 [P] Create src/lib/slug.ts (`slugify`, `isValidSlug`, using the slug pattern in data-model.md), src/lib/reading-time.ts (`readingMinutes(wordCount)` = ceil(÷200)), and src/lib/dates.ts (`formatLongDate` → "July 2, 2026", UTC-safe), with unit tests beside each (`*.test.ts`)

### Database core

- [ ] T019 Create src/server/db/client.ts: a single `pg` Pool (max `env.DB_POOL_MAX`, TLS when `SITE_ENV=production`) wrapped by drizzle, starting with `import "server-only"`
- [ ] T020 Create the content schema in src/server/db/schema/content.ts with the `authors`, `categories`, `tags`, `topics`, `post_tags` and `post_topics` tables, the slug CHECK constraints and the reverse join indexes. Field citations:
  - data-model.md `authors.id`, `authors.name`, `authors.slug`, `authors.bio`, `authors.avatar_public_id`, `authors.created_at`, `authors.updated_at`
  - data-model.md `categories.id`, `categories.name`, `categories.slug`, `categories.description`, `categories.nav_order`, `categories.in_nav`, `categories.seo_title`, `categories.seo_description`, `categories.og_image_public_id`, `categories.canonical_url`, `categories.created_at`, `categories.updated_at`
  - data-model.md `tags.id`, `tags.name`, `tags.slug`
  - data-model.md `topics.id`, `topics.name`, `topics.slug`, `topics.description`, `topics.is_featured`
  - data-model.md `post_tags.post_id`, `post_tags.tag_id`, `post_topics.post_id`, `post_topics.topic_id`
- [ ] T021 Add the `posts` table and `post_status` enum to src/server/db/schema/content.ts, including the generated `search_vector` column, the CHECK constraints, and all indexes from data-model.md § Required indexes. Field citations: data-model.md `posts.id`, `posts.slug`, `posts.title`, `posts.excerpt`, `posts.body_markdown`, `posts.featured_image_public_id`, `posts.featured_image_alt`, `posts.category_id`, `posts.author_id`, `posts.status`, `posts.published_at`, `posts.updated_at`, `posts.created_at`, `posts.is_featured`, `posts.like_count`, `posts.view_count`, `posts.comment_count`, `posts.word_count`, `posts.tag_text`, `posts.search_vector`, `posts.seo_title`, `posts.seo_description`, `posts.og_image_public_id`, `posts.canonical_url`
- [ ] T022 [P] Create src/server/db/schema/ops.ts with the `rate_limits` table. Field citations: data-model.md `rate_limits.key`, `rate_limits.window_start`, `rate_limits.count`
- [ ] T023 Generate and commit the initial migration with `npm run db:generate` into `drizzle/`. Review the SQL for every CHECK constraint, enum and index listed in data-model.md.
- [ ] T024 Create src/server/queries/published.ts, exporting `publishedPostsWhere()` per the data-model.md § posts visibility rule. Every public post query must use it (constitution §7.2). Unit-test that a future `published_at` is hidden and a past one is visible.
- [ ] T025 Create src/server/db/seed.ts as an idempotent upsert by slug. It seeds the 5 categories (Politics, Business, Policies, Leadership, Branding; `nav_order` 1–5; `in_nav`) and, only when `SITE_ENV !== "production"`, 2 authors, about 20 tags, 3 topics (2 featured) and about 40 sample posts. In production it seeds categories only (constitution §6.6). The sample posts must include: 15 or more in one category; drafts, a published post with a future `published_at` and an archived post; featured posts; and Markdown bodies exercising h2–h4, lists, quotes, code, tables, links and captioned images. This is the only file allowed to contain category literals (constitution Principle III).
- [ ] T026 Create tests/integration/global-setup.ts and tests/integration/helpers.ts: reset `towncrier_test`, run migrations from empty, provide a `seedFixtures()` helper and transaction-per-test isolation

### Design system and shell

- [ ] T027 Read the Locapitol design-system artifact (`https://claude.ai/artifact/Y634tbYPWCLRkMc3yngwH2`) and write every `tokens.json` token as CSS custom properties with matching names into src/styles/tokens.css (research R-13). Expose them in src/styles/globals.css with `@import "tailwindcss"`, `@theme` and `--color-*: initial`. Add breakpoints 768/1024/1280 and the `article-title` clamp token (constitution §5.2–§5.4).
- [ ] T028 [P] Create Font Awesome 4 glyphs as inline-SVG React components in `currentColor`, in src/components/ui/icons/ (search, bars, times, facebook, x/twitter, linkedin, whatsapp, envelope, link, heart, heart-o, eye, comment, clock, chevron-left, chevron-right), each with optional `aria-label` (constitution §5.5)
- [ ] T029 [P] Create design-system primitives with typed `variant` props and no data fetching, in src/components/ui/: Button.tsx, CategoryTag.tsx, TextField.tsx (label, `aria-describedby` error, `aria-invalid`), SectionHeading.tsx and Pagination.tsx (real `<a href>`, `aria-current`). Add RTL tests beside each.
- [ ] T030 Create src/server/queries/categories.ts with `listNavCategories()` (`"use cache"`, `cacheLife("days")`, `cacheTag("nav")`; `in_nav` ordered by `nav_order`) and `getCategoryBySlug()` (`cacheTag("category:<id>")`)
- [ ] T031 [P] Create layout components in src/components/layout/: SkipLink.tsx, Header.tsx (logo from `public/brand`, nav from props, search link), MobileNav.tsx (`"use client"`; drawer with focus trap, Escape to close and focus restore, constitution §5.6), Footer.tsx (category links, privacy link, a "Cookie settings" slot) and Breadcrumbs.tsx (`<nav aria-label="Breadcrumb">`). Add an RTL test for MobileNav keyboard behavior.
- [ ] T032 Rewrite src/app/layout.tsx: Cardo and Public Sans via `next/font/google` (constitution §5.3), `metadataBase` from site config, default title template `%s | Towncrier`, SkipLink, Header (fed by `listNavCategories()`), `<main id="main">` and Footer
- [ ] T033 [P] Create src/app/not-found.tsx (branded 404 with search box and category links), src/app/error.tsx (`"use client"`; "Something went wrong" plus "Try again" calling `reset()`; no error details) and src/app/global-error.tsx, per contracts/routes.md § Error pages. Add an RTL test for error.tsx: renders without error details; Try again calls `reset`.

### Security, identity and rate limiting

- [ ] T034 Create src/proxy.ts per research.md R-01 and R-02:
  - set the `tc_vid` cookie if missing, and forward it as a request header
  - generate a per-request nonce and set CSP and the other §11.2 headers (forwarding the nonce as `x-nonce`)
  - when `SITE_ENV !== "production"`, add `X-Robots-Tag: noindex`
  - exclude static assets from the matcher
- [ ] T035 [P] Create src/lib/visitor.ts (`getVisitorId()` from the cookie or forwarded header; returns null if absent) and src/lib/ip-hash.ts (`getIpHash()` reads only `env.TRUSTED_PROXY_HEADER` and returns `HMAC-SHA256(ip, IP_HASH_SECRET)`), with unit tests. Note: `src/lib` modules that read secrets must import `server-only`.
- [ ] T036 Implement rate limiting:
  - src/config/rate-limits.ts: the limits table from research.md R-06
  - src/server/queries/rate-limits.ts: an atomic upsert that returns the count
  - src/server/services/rate-limit.ts: `assertWithinLimit(action, subject)`, which throws `RateLimitedError`
- [ ] T037 [P] Add an integration test for the rate-limit window, atomicity and expiry in tests/integration/rate-limit.test.ts

### SEO, media and caching infrastructure

- [ ] T038 Update next.config.ts:
  - `output: "standalone"`
  - `cacheLife` profiles `editorial` and `trending` from research.md R-03
  - a custom image loader at `src/lib/cloudinary-loader.ts`
  - MDX page extension (`@next/mdx`)
  - keep `cacheComponents`
- [ ] T039 [P] Create src/lib/cloudinary-loader.ts (`f_auto,q_auto,w_{w}`, using the public cloud name only) and src/server/integrations/cloudinary.ts (signed upload; allows jpg/png/webp/avif up to 10 MB in folder `towncrier/{SITE_ENV}/`; builds the OG URL `c_fill,w_1200,h_630`; 10 s timeout), per research.md R-11
- [ ] T040 [P] Create src/lib/seo/metadata.ts (`buildTitle`, `truncateDescription` to at most 160 characters at a word boundary, `absoluteUrl`, `buildOpenGraph`) and src/components/article/JsonLd.tsx (serializes with `<` escaped, nonce attribute). Add unit tests. This is one of the two `dangerouslySetInnerHTML` sites allowed by constitution Principle VII.
- [ ] T041 Create src/app/api/health/route.ts per contracts/http-api.md `GET /api/health` (`SELECT 1` with a 2 s timeout; version from `GIT_SHA` env; `dynamic`, uncached)
- [ ] T042 Create src/app/api/revalidate/route.ts per contracts/http-api.md `POST /api/revalidate`: a constant-time bearer check, the `revalidateInput` schema from data-model.md § Validation schemas, and a `revalidateTag` call. Verify the `revalidateTag` second-argument signature against the installed Next.js 16.4 docs (research.md R-09). Add an integration test.
- [ ] T043 [P] Create the shared operator-CLI helpers in scripts/lib/: cli.ts (arg parsing, summary printing, non-zero exit on error) and revalidate.ts (POSTs tags to `/api/revalidate`, printing a warning rather than failing). Scripts and the services they call must use only uncached query functions; `"use cache"` functions are called only from pages (research.md R-16).

### CI

- [ ] T044 [P] Create scripts/ci/check-category-literals.sh (fails if seeded category slugs appear in `src/app`, `src/components` or `src/server/services`) and scripts/ci/check-dangerous-html.sh (fails if `dangerouslySetInnerHTML` appears outside `ArticleBody.tsx` and `JsonLd.tsx`)
- [ ] T045 Create .github/workflows/ci.yml with the 11 jobs from constitution §14.4: install, lint (plus both grep scripts), typecheck, unit, integration (postgres:18 service), migration-check, build (plus a JS budget check), e2e, lighthouse, security (npm audit and gitleaks) and docker. Add .github/dependabot.yml for npm, docker and github-actions.

**Checkpoint**: `docker compose up -d && npm run db:setup` serves an empty branded shell with navigation from the database. CI runs green.

---

## Phase 3: User Story 1 - Read an Article (Priority: P1) 🎯 MVP

**Goal**: A published article renders fully on the server with every piece of metadata. Non-public, archived and renamed articles behave correctly.

**Independent Test**: Open a seeded article at 375px and at 1280px and see all article content. Draft URLs return 404, archived URLs return 410, and old slugs return 308.

### Tests for User Story 1 ⚠️

- [ ] T046 [P] [US1] Unit-test the Markdown pipeline in src/server/integrations/markdown.test.ts:
  - the allowlisted elements render
  - raw HTML and `<script>` are stripped
  - external links get `rel="noopener noreferrer"`
  - internal links become relative
  - images missing alt text are flagged
- [ ] T047 [P] [US1] Unit-test the `NewsArticle` and `BreadcrumbList` builders in src/lib/seo/jsonld.test.ts
- [ ] T048 [P] [US1] Integration-test post queries in tests/integration/posts.test.ts:
  - `getPublicPostBySlug` hides drafts, archived posts and posts whose `published_at` is in the future
  - a published post becomes visible once its `published_at` passes
  - related ranking follows constitution §8.7 (shared tags and topics, then category, then recency, excluding self, max 4)
  - prev/next stays within the category
  - slug redirect lookup works
- [ ] T049 [P] [US1] Write the E2E test tests/e2e/article.spec.ts covering spec US1 scenarios 1–6: full content at 375px and 1280px, no horizontal scroll at 320px, draft returns 404, archived returns 410, renamed slug returns 308, and body text is at least 14px

### Implementation for User Story 1

- [ ] T050 [US1] Add the `slug_redirects` table to src/server/db/schema/content.ts and generate a migration. Field citations: data-model.md `slug_redirects.from_slug`, `slug_redirects.to_post_id`, `slug_redirects.created_at`
- [ ] T051 [US1] Create src/server/queries/posts.ts with:
  - `getPublicPostBySlug` (`"use cache"`, `cacheLife("editorial")`, tags `posts` and `post:<id>`; joins category and author; omits `body_markdown` from list helpers)
  - `getPostNeighbors`
  - `listArchivedSlugs`
  - a `PostSummary` card-column selector
  - all built on `publishedPostsWhere()`
- [ ] T052 [P] [US1] Create src/server/queries/taxonomy.ts with `listTagsForPost` and `listTopicsForPost` (cached, tags `tags`/`topics`), and src/server/queries/redirects.ts with `getRedirectTarget(fromSlug)`, which returns the target's current slug if public
- [ ] T053 [US1] Create src/server/services/related.ts with `getRelatedPosts(postId)` (ranking per constitution §8.7, a single SQL query in posts.ts, cached `editorial`) and a unit test
- [ ] T054 [US1] Create src/server/integrations/markdown.ts per research.md R-05: unified → remark-gfm → rehype-sanitize allowlist → link rel plugin → `cloudinary:` image markers → React via `hast-util-to-jsx-runtime`, with images mapped to `next/image`. Results are cached per `post:<id>`.
- [ ] T055 [P] [US1] Create src/lib/seo/jsonld.ts with the `newsArticleJsonLd` and `breadcrumbJsonLd` builders, per contracts/routes.md § article JSON-LD
- [ ] T056 [P] [US1] Create article components in src/components/article/:
  - PostMeta.tsx: "By {Author}", `<time dateTime>`, "{n} min read", view and comment counts
  - PostCard.tsx: variants `lg`/`md`/`sm`; 3:2 image with `surface-placeholder`
  - ArticleBody.tsx
  - PrevNextPost.tsx
  - RelatedPosts.tsx
  - TagList.tsx: pills linking to `/search?tag=` and `/search?topic=`
  - RTL tests for PostCard and PostMeta
- [ ] T057 [US1] Create src/app/article/[slug]/page.tsx:
  - Zod `slugParam` validation (data-model.md § Validation schemas)
  - resolve per contracts/routes.md § Resolution order: render, `permanentRedirect` or `notFound()`
  - breadcrumb, a single `<h1>`, the featured image as the only `priority` image, body, tags, prev/next and related posts
  - placeholder slots for share, like and comments
  - `generateMetadata` per contracts/routes.md § article metadata
  - JSON-LD
- [ ] T058 [P] [US1] Create src/app/article/[slug]/error.tsx (branded error boundary with retry)
- [ ] T059 [US1] Add the archived-slug 410 response to src/proxy.ts per research.md R-15 (in-process set refreshed at most every 10 minutes, `/article/*` only, minimal branded HTML with `X-Robots-Tag: noindex`)

**Checkpoint**: Seeded articles are fully readable. US1 tests pass.

---

## Phase 4: User Story 2 - Discover Content via the Homepage and Categories (Priority: P1)

**Goal**: The homepage block stack and paginated category pages. Navigation is driven by the database.

**Independent Test**: The homepage shows the blocks in order, the navigation reaches each of the 5 categories, a category paginates by 12, and out-of-range pages return 404.

### Tests for User Story 2 ⚠️

- [ ] T060 [P] [US2] Integration-test listing queries in tests/integration/listings.test.ts:
  - featured, latest (excludes featured ids), by-category paging and count
  - trending over the 7-day window, counting only public posts
  - navigation order and `in_nav`
- [ ] T061 [P] [US2] Write the E2E test tests/e2e/home.spec.ts covering spec US2 scenarios 1 and 2 (block order, empty blocks hidden, navigation from DB) and scenario 6 (run `category:upsert` to reorder, then the navigation updates after revalidation)
- [ ] T062 [P] [US2] Write the E2E test tests/e2e/category.spec.ts covering spec US2 scenarios 3–5: 12 per page, page 3 remainder, `?page=999` returns 404, `?page=abc` returns 404, and the mobile drawer closes on Escape and restores focus

### Implementation for User Story 2

- [ ] T063 [US2] Add the `post_view_events` table to src/server/db/schema/engagement.ts and generate a migration. It is needed here for trending; recording views comes in US5. Field citations: data-model.md `post_view_events.post_id`, `post_view_events.visitor_id`, `post_view_events.view_date`, `post_view_events.created_at`
- [ ] T064 [US2] Add to src/server/queries/posts.ts:
  - `listFeaturedPosts(limit)`, `listLatestPosts(limit, excludeIds)`, `listPostsByCategory(categoryId, page)` and `countPostsByCategory(categoryId)`, all cached `editorial` with tags `posts`/`category:<id>`, using card columns only and a page size of 12
  - `listTrendingPosts(limit)`, cached `trending` with tag `trending`, per data-model.md § post_view_events trending rule
- [ ] T065 [P] [US2] Add `listFeaturedTopics()` to src/server/queries/taxonomy.ts, cached `days` with tag `topics`
- [ ] T066 [P] [US2] Create src/components/article/HeroTile.tsx (lead story, hero gradient overlay, `priority` prop) with an RTL test
- [ ] T067 [US2] Create src/app/page.tsx: the homepage blocks in the order given in contracts/routes.md § `/` (newsletter slot reserved for US7), each block omitted when empty, data cached with `cacheLife("minutes")`, and static `metadata` (title `Towncrier — {tagline}`, canonical `/`)
- [ ] T068 [US2] Create src/app/category/[slug]/page.tsx:
  - Zod `slugParam` and `pageParam` validation (data-model.md § Validation schemas)
  - `?page=1` triggers `permanentRedirect` (308); out-of-range or unknown categories call `notFound()`
  - breadcrumb, `<h1>` with description, 12 PostCards, Pagination, the "No articles in {Category} yet." empty state
  - trending sidebar from `lg`, stacked below on smaller screens
  - `generateMetadata` with the "— Page N" suffix and self-canonical, per contracts/routes.md § category
- [ ] T069 [P] [US2] Create src/app/category/[slug]/error.tsx (branded error boundary)

**Checkpoint**: The P1 MVP is complete. Readers can browse and read all seeded content.

---

## Phase 5: User Story 3 - Search and Explore by Tag or Topic (Priority: P2)

**Goal**: Keyword, tag and topic results on `/search`, ranked by relevance and paginated.

**Independent Test**: A title word ranks its post first, and a tag link lists only posts with that tag.

### Tests for User Story 3 ⚠️

- [ ] T070 [P] [US3] Unit-test the `searchParams` schema in src/server/services/search.test.ts: `q` is truncated to 100 characters, invalid tag/topic/page values are ignored, and malicious payloads are handled. Schema per data-model.md § Validation schemas.
- [ ] T071 [P] [US3] Integration-test search ranking in tests/integration/search.test.ts:
  - a title match outranks a body-only match
  - recency breaks ties
  - drafts and future-dated posts are excluded
  - tag and topic filters work
  - each page holds 12 results
- [ ] T072 [P] [US3] Write the E2E test tests/e2e/search.spec.ts covering spec US3 scenarios 1–6, plus the `noindex, follow` meta

### Implementation for User Story 3

- [ ] T073 [US3] Create src/server/queries/search.ts with `searchPosts({ q, tagSlug, topicSlug, page })`: `websearch_to_tsquery('english', $q)` against data-model.md `posts.search_vector`, ordered by `ts_rank` then `published_at`, with `EXISTS` filters, `publishedPostsWhere()`, bound parameters only, and a total count
- [ ] T074 [US3] Create src/server/services/search.ts with the `searchParams` Zod schema and `runSearch()`, which applies the `search` rate limit and returns results with their headings, per contracts/routes.md § `/search`
- [ ] T075 [US3] Create src/app/search/page.tsx: render from `searchParams` on the server; search form; heading variants; the "no results" and "Please try again shortly" states; a categories list when there is no input; Pagination; metadata `robots: { index: false, follow: true }`, title "Search"
- [ ] T076 [P] [US3] Point the Header search link and the not-found page search box at `/search` with a `q` form field (GET form, works without JS), in src/components/layout/Header.tsx and src/app/not-found.tsx

**Checkpoint**: Search, tag pills and topic pills work end to end.

---

## Phase 6: User Story 4 - Be Found by Search Engines and Look Good When Shared (Priority: P2)

**Goal**: Complete server-rendered SEO: sitemap, robots, homepage and category structured data, OG images, and pagination canonicals.

**Independent Test**: With JavaScript disabled, the HTML carries the title, canonical, OG tags and JSON-LD. The sitemap lists exactly the public URLs. Robots blocks crawlers outside production.

### Tests for User Story 4 ⚠️

- [ ] T077 [P] [US4] Write the E2E test tests/e2e/seo.spec.ts with `javaScriptEnabled: false`:
  - spec US4 scenarios 1 and 2 on the homepage, a category page (pages 1 and 2) and an article (title format, description length ≤ 160, canonical, `og:*`, `twitter:card`, JSON-LD types)
  - scenario 6 (`?page=1` returns 308)
- [ ] T078 [P] [US4] Write the E2E test tests/e2e/sitemap-robots.spec.ts covering spec US4 scenarios 3–5: the sitemap contains the expected URLs and none of the draft, future-dated, archived or search URLs; robots in a non-production environment returns `Disallow: /` with `X-Robots-Tag`
- [ ] T079 [P] [US4] Unit-test the sitemap entry builder, including the 45,000-entry split, in src/lib/seo/sitemap.test.ts

### Implementation for User Story 4

- [ ] T080 [US4] Add to src/server/queries/posts.ts and src/server/queries/categories.ts: `listSitemapPosts(offset, limit)` (slug and `updated_at` only; cached `editorial`, tag `posts`), `countPublicPosts()` and `listCategoryPageCounts()`
- [ ] T081 [US4] Create src/lib/seo/sitemap.ts (pure entry builder) and src/app/sitemap.ts per contracts/http-api.md `GET /sitemap.xml`, using `generateSitemaps` when public posts exceed 45,000
- [ ] T082 [P] [US4] Create src/app/robots.ts per contracts/http-api.md `GET /robots.txt`, branching only on `SITE_ENV`
- [ ] T083 [P] [US4] Add `websiteJsonLd` (with `SearchAction`) and `organizationJsonLd` to src/lib/seo/jsonld.ts and render them on src/app/page.tsx. Add `breadcrumbJsonLd` to src/app/category/[slug]/page.tsx.
- [ ] T084 [P] [US4] Create src/app/opengraph-image.tsx as the site-wide default 1200×630 OG image with the Towncrier logo and tagline. Ensure article and category metadata use the Cloudinary 1200×630 crop of `posts.og_image_public_id` or `featured_image_public_id` (data-model.md).
- [ ] T085 [US4] Audit every indexable route's `generateMetadata` for the title format, description fallbacks and absolute canonicals per constitution §9.1–§9.2, and fix any gaps in src/app/**/page.tsx

**Checkpoint**: SEO verified with JavaScript off. Sitemap and robots are correct per environment.

---

## Phase 7: User Story 8 - Privacy Policy and Analytics Consent (Priority: P2)

**Goal**: A consent-gated GA4 setup, the typed event layer and the privacy policy page.

**Independent Test**: In a fresh profile on a production build, there are no `_ga` cookies or collect requests before accepting, and both appear after accepting. The privacy policy lists every cookie.

### Tests for User Story 8 ⚠️

- [ ] T086 [P] [US8] Unit-test `track()` in src/lib/analytics.test.ts: no-op without consent, no-op without `gtag`, sends with consent, and rejects unknown event names at type level
- [ ] T087 [P] [US8] Component-test ConsentBanner in src/components/layout/ConsentBanner.test.tsx: shows when there is no cookie; Accept sets `tc_consent=granted` and calls the consent update; Decline sets `denied`; hidden when the cookie exists
- [ ] T088 [P] [US8] Write the E2E test tests/e2e/consent.spec.ts (production build with a test GA ID; intercepts `google-analytics.com`) covering spec US8 scenarios 1–5

### Implementation for User Story 8

- [ ] T089 [P] [US8] Create src/config/analytics-events.ts with the event names and param types listed in contracts/analytics-events.md
- [ ] T090 [P] [US8] Create src/lib/analytics.ts: `hasAnalyticsConsent()` and a typed `track(event, params)` per contracts/analytics-events.md
- [ ] T091 [US8] Update src/app/layout.tsx:
  - an inline nonce'd Consent Mode v2 default script (everything `denied`) placed before GA
  - `<GoogleAnalytics>` from `@next/third-parties/google` only when `NODE_ENV=production` and the measurement ID is set
  - pass the nonce from the `x-nonce` header
  - per research.md R-10
- [ ] T092 [US8] Create src/components/layout/ConsentBanner.tsx (`"use client"`; a non-modal bottom bar with Accept, Decline and a privacy link; `tc_consent` lasting 180 days; consent update on accept) and src/components/layout/CookieSettingsButton.tsx (`"use client"`; clears the cookie and reopens the banner). Mount both in the layout and Footer. Add an RTL test for CookieSettingsButton: clears the cookie and reopens the banner.
- [ ] T093 [P] [US8] Create src/components/WebVitals.tsx (`"use client"`; `useReportWebVitals` → `track`) and mount it in the layout. Add an RTL test: it calls `track` with the metric.
- [ ] T094 [P] [US8] Create src/components/article/ReadDepthTracker.tsx (`"use client"`; fires `article_read_75` once at 75% of the article body) and mount it on src/app/article/[slug]/page.tsx. Add an RTL test: fires once at 75%, never twice.
- [ ] T095 [P] [US8] Create src/components/SearchTracker.tsx (`"use client"`; fires `search` with the server-used term) and mount it on src/app/search/page.tsx. Add an RTL test: fires once with the term; silent when the term is empty.
- [ ] T096 [US8] Create src/app/privacy-policy/page.mdx and mdx-components.tsx (styled with design-system typography) with the content required by constitution §7.5 and contracts/routes.md § `/privacy-policy`: the cookie table, data stored for comments and newsletter, 90-day view-event retention, rate-limit pruning, a deletion request contact, and metadata

**Checkpoint**: Analytics is legally gated and the privacy policy is published.

---

## Phase 8: User Story 9 - Editors Publish and Manage Content Without a Web Admin (Priority: P2)

**Goal**: The operator CLI to import, publish, schedule, unpublish, archive and restore posts and to manage taxonomy. Changes revalidate the caches.

**Independent Test**: Importing a post without alt text fails and writes nothing. A published import appears on all listings within 15 minutes. A scheduled post appears after its time passes.

### Tests for User Story 9 ⚠️

- [ ] T097 [P] [US9] Unit-test the publishing schemas in src/server/services/publishing.test.ts: `postFrontMatter` and `publishablePostSchema` (missing fields are listed by name), slug derivation, and computing `word_count`/`tag_text`
- [ ] T098 [P] [US9] Integration-test publishing in tests/integration/publishing.test.ts: every transition in data-model.md § State transitions › Post with its guards, refusal of slug changes after publish without `--rename-slug`, and redirect insertion
- [ ] T099 [P] [US9] Write the E2E test tests/e2e/publishing.spec.ts covering spec US9 scenarios 1–3 and 5: run the scripts through `child_process`, then assert the post appears on `/`, its category, `/search` and the sitemap after revalidation, and that no public write route exists

### Implementation for User Story 9

- [ ] T100 [US9] Create src/server/services/publishing-schemas.ts with:
  - `postFrontMatter` per contracts/operator-cli.md `post:import`
  - `publishablePostSchema`
  - field citations: data-model.md `posts.title`, `posts.slug`, `posts.excerpt`, `posts.featured_image_public_id`, `posts.featured_image_alt`, `posts.category_id`, `posts.author_id`, `posts.seo_title`, `posts.seo_description`, `posts.is_featured`
  - task-specific addition: at least 1 tag is required to publish (constitution §7.3)
- [ ] T101 [US9] Add write queries to src/server/queries/posts.ts (`upsertPostBySlug`, `setPostStatus`, `replacePostTags`, `replacePostTopics`, `insertSlugRedirect`) and to src/server/queries/taxonomy.ts and categories.ts (`upsertTag`, `upsertTopic`, `upsertCategory`, `upsertAuthor`). All writes run in transactions.
- [ ] T102 [US9] Create src/server/services/publishing.ts:
  - `importPost`, `publishPost(slug, at?)` (sets `status='published'` and `published_at = at ?? now()`; never writes `scheduled`, per data-model.md § posts visibility rule), `unpublishPost`, `archivePost`, `restorePost`, `setFeatured`
  - transition guards per data-model.md § State transitions › Post
  - slug immutability after first publish (data-model.md `posts.slug`)
  - maintains `posts.word_count` and `posts.tag_text`
  - returns the cache tags to revalidate
- [ ] T103 [US9] Create scripts/post-import.ts per contracts/operator-cli.md `post:import`: gray-matter parsing, Cloudinary upload of featured and body images (rejecting empty alt text), `--publish`, `--at`, `--rename-slug`, a summary, and revalidation
- [ ] T104 [P] [US9] Create scripts/post-publish.ts, scripts/post-unpublish.ts, scripts/post-archive.ts, scripts/post-restore.ts, scripts/post-feature.ts and scripts/post-list.ts per contracts/operator-cli.md § Post lifecycle
- [ ] T105 [P] [US9] Create scripts/category-upsert.ts, scripts/tag-upsert.ts, scripts/topic-upsert.ts and scripts/author-upsert.ts per contracts/operator-cli.md § Taxonomy and authors (the category script revalidates `nav`)
- [ ] T106 [P] [US9] Create scripts/cache-revalidate.ts per contracts/operator-cli.md § Maintenance
- [ ] T107 [US9] Add an "Editorial operations" section to README.md documenting each script with examples

**Checkpoint**: Editors can run the full content lifecycle with no web admin.

---

## Phase 9: User Story 5 - Like and Share an Article (Priority: P3)

**Goal**: Anonymous idempotent likes, de-duplicated view counting and share links.

**Independent Test**: A like persists across reload and counts once. A view counts once per day. Share links open the right destinations with the canonical URL.

### Tests for User Story 5 ⚠️

- [ ] T108 [P] [US5] Integration-test likes in tests/integration/likes.test.ts: like/unlike idempotency, concurrent likes from the same visitor produce 1 row, and `like_count` stays transactionally consistent
- [ ] T109 [P] [US5] Integration-test views in tests/integration/views.test.ts: one view per visitor per UTC day, the counter increments only on insert, non-public posts are ignored, and the `/api/views` handler returns 403 for a bad Origin, 204 for a bot or missing cookie, and 429 over the limit
- [ ] T110 [P] [US5] Component-test LikeButton in src/components/engagement/LikeButton.test.tsx: idle, optimistic, success reconcile, error revert with an `aria-live` message, and the `NO_VISITOR` message
- [ ] T111 [P] [US5] Write the E2E test tests/e2e/engagement.spec.ts covering spec US5 scenarios 1–6: like persists after reload, a double like stays single, share intent URLs carry the canonical URL plus UTM, and the view counts after 5 s visibility

### Implementation for User Story 5

- [ ] T112 [US5] Add the `post_likes` table to src/server/db/schema/engagement.ts and generate a migration. Field citations: data-model.md `post_likes.post_id`, `post_likes.visitor_id`, `post_likes.created_at`
- [ ] T113 [P] [US5] Create src/server/queries/likes.ts (`insertLike`, `deleteLike`, `hasVisitorLiked`; the transactional counter update on data-model.md `posts.like_count`) and src/server/queries/views.ts (`insertViewEvent` with `ON CONFLICT DO NOTHING` plus the conditional increment of data-model.md `posts.view_count`)
- [ ] T114 [US5] Create src/server/services/likes.ts (`setLike(postId, visitorId, liked)`: checks the post is public, idempotent) and src/server/services/views.ts (`recordView`: bot check with `isbot`, public check)
- [ ] T115 [US5] Create src/server/actions/like-actions.ts with `toggleLikeAction` per contracts/server-actions.md, using the `likeInput` schema from data-model.md § Validation schemas
- [ ] T116 [US5] Create src/app/api/views/route.ts per contracts/http-api.md `POST /api/views`, using the `viewBeacon` schema (checks run in the stated order; always 204 when accepted)
- [ ] T117 [P] [US5] Create src/components/engagement/LikeButton.tsx (`"use client"`; `useOptimistic` plus the action; fires `article_like` via `track`; 44×44 target)
- [ ] T118 [P] [US5] Create src/components/article/ViewBeacon.tsx (`"use client"`; IntersectionObserver plus a 5 s visible timer, then `sendBeacon`, per research.md R-08). Add an RTL test with fake timers: no beacon before 5 s or while hidden; exactly one after.
- [ ] T119 [P] [US5] Create src/components/article/ShareBar.tsx (Facebook, X, LinkedIn, WhatsApp and email intent links with `utm_source`/`utm_medium=social`; a `"use client"` copy-link and `navigator.share` button; fires `article_share`), per constitution §8.2. Add an RTL test: intent URLs are correct; copy-link shows success and error states; the native share button appears only when `navigator.share` exists.
- [ ] T120 [US5] Wire ShareBar, ViewBeacon and LikeButton into src/app/article/[slug]/page.tsx. Resolve the visitor's liked state in a `<Suspense>` boundary, outside cached data (constitution §4.3).

**Checkpoint**: Engagement counts work and never double-count.

---

## Phase 10: User Story 6 - Comment on an Article (Priority: P3)

**Goal**: Pre-moderated, spam-protected plain-text comments that work without JavaScript.

**Independent Test**: Submitting a comment shows the awaiting-moderation message. After `comments:moderate --approve` it appears. Spam and rate-limit rules hold.

### Tests for User Story 6 ⚠️

- [ ] T121 [P] [US6] Unit-test src/lib/form-signature.test.ts (sign/verify, too fast, expired, tampered) and src/server/services/comments.test.ts (honeypot becomes spam, more than 2 URLs becomes spam, duplicate is silently dropped, validation boundaries, a `<script>` payload is stored as text)
- [ ] T122 [P] [US6] Integration-test comments in tests/integration/comments.test.ts: public lists show approved comments only, oldest first, 50 per page; moderation transitions adjust `comment_count` correctly; the 3-per-10-minutes and 20-per-day limits hold
- [ ] T123 [P] [US6] Component-test CommentForm in src/components/engagement/CommentForm.test.tsx: field errors are announced, values are kept on error, the success notice shows and the body clears
- [ ] T124 [P] [US6] Write the E2E test tests/e2e/comments.spec.ts covering spec US6 scenarios 1–8, including a no-JS project submission and approval through the moderation script

### Implementation for User Story 6

- [ ] T125 [US6] Add the `comments` table and `comment_status` enum to src/server/db/schema/engagement.ts with both indexes, and generate a migration. Field citations: data-model.md `comments.id`, `comments.post_id`, `comments.author_name`, `comments.author_email`, `comments.body`, `comments.body_hash`, `comments.status`, `comments.ip_hash`, `comments.created_at`, `comments.moderated_at`
- [ ] T126 [P] [US6] Create src/lib/form-signature.ts (`signTimestamp()` and `verifyTimestamp(token, { minMs: 3000, maxMs: 86_400_000 })` using `FORM_SIGNING_SECRET`; server-only)
- [ ] T127 [US6] Create src/server/queries/comments.ts: `insertComment`, `listApprovedComments(postId, page)` (never selects data-model.md `comments.author_email`), `findDuplicate(postId, bodyHash, since)`, and `setCommentStatus` with a transactional `posts.comment_count` adjustment per data-model.md § State transitions › Comment
- [ ] T128 [US6] Create src/server/services/comments.ts with `submit()`, implementing the rule table in contracts/server-actions.md `submitCommentAction` and research.md R-07, plus `moderate(ids, status)`
- [ ] T129 [US6] Create src/server/actions/comment-actions.ts with `submitCommentAction` per contracts/server-actions.md, using the `commentInput` schema (data-model.md § Validation schemas). It applies the `comment` and `comment_daily` rate limits and echoes values back on error.
- [ ] T130 [P] [US6] Create src/components/engagement/CommentList.tsx (plain text, preserved line breaks, URLs not linked, name and date, `?comments=N` pagination) and src/components/engagement/CommentForm.tsx (`<form action>` with `useActionState`; hidden honeypot `website`; server-rendered signed `ts`; TextFields with announced errors; Cardo heading; fires `comment_submit`)
- [ ] T131 [US6] Wire CommentList and CommentForm into src/app/article/[slug]/page.tsx (approved list cached `editorial` with tag `post:<id>`; the form rendered with a fresh signed timestamp)
- [ ] T132 [P] [US6] Create scripts/comments-list.ts and scripts/comments-moderate.ts per contracts/operator-cli.md § Moderation (both revalidate `post:<id>`)

**Checkpoint**: Comments are collected safely and appear only after moderation.

---

## Phase 11: User Story 7 - Subscribe to the Newsletter (Priority: P3)

**Goal**: Privacy-preserving email collection.

**Independent Test**: Subscribing with any capitalization gives an identical message and creates one row. An unsubscribed address reactivates. The 6th attempt in an hour is rate-limited.

### Tests for User Story 7 ⚠️

- [ ] T133 [P] [US7] Unit-test the `newsletterInput` schema in src/server/services/newsletter.test.ts: trim and lowercase, invalid emails, honeypot, oversized input
- [ ] T134 [P] [US7] Integration-test the newsletter in tests/integration/newsletter.test.ts: the case-insensitive upsert creates one row, reactivation works, `consent_at`/`source` update, and the 5-per-hour limit holds
- [ ] T135 [P] [US7] Write the E2E test tests/e2e/newsletter.spec.ts covering spec US7 scenarios 1–5, including a no-JS submission

### Implementation for User Story 7

- [ ] T136 [US7] Create src/server/db/schema/newsletter.ts with the `newsletter_subscribers` table, `subscriber_status` enum and unique `lower(email)` index, and generate a migration. Field citations: data-model.md `newsletter_subscribers.id`, `newsletter_subscribers.email`, `newsletter_subscribers.status`, `newsletter_subscribers.consent_at`, `newsletter_subscribers.source`, `newsletter_subscribers.created_at`, `newsletter_subscribers.updated_at`
- [ ] T137 [US7] Create src/server/queries/newsletter.ts (`upsertSubscriber`, `setSubscriberStatus`, `listSubscribers`) and src/server/services/newsletter.ts (`subscribe()` per contracts/server-actions.md `subscribeNewsletterAction`, giving the same result in every case)
- [ ] T138 [US7] Create src/server/actions/newsletter-actions.ts with `subscribeNewsletterAction`, using the `newsletterInput` schema (data-model.md § Validation schemas) and the `newsletter` rate limit
- [ ] T139 [P] [US7] Create src/components/engagement/NewsletterForm.tsx (`<form action>` with `useActionState`; honeypot `company`; hidden `source` path; announced errors; fires `newsletter_subscribe` without the email) and mount it in the homepage newsletter block (src/app/page.tsx) and the category sidebar (src/app/category/[slug]/page.tsx). Add an RTL test: idle, pending, success and field-error states.
- [ ] T140 [P] [US7] Create scripts/newsletter-export.ts and scripts/newsletter-unsubscribe.ts per contracts/operator-cli.md § Maintenance

**Checkpoint**: All 9 user stories are functional.

---

## Phase 12: Polish & Cross-Cutting Concerns

- [ ] T141 [P] Create scripts/counts-reconcile.ts and scripts/prune.ts per contracts/operator-cli.md § Maintenance (reconcile recomputes data-model.md `posts.like_count`, `posts.view_count` and `posts.comment_count`; prune deletes expired `rate_limits` rows and `post_view_events` older than 90 days), with an integration test in tests/integration/maintenance.test.ts
- [ ] T142 [P] Create lighthouserc.json (mobile; `/`, a seeded category page and a seeded article; Perf ≥ 0.9, A11y/BP/SEO ≥ 0.95) and scripts/ci/check-bundle-size.mjs (first-load JS ≤ 150 KB gzipped per route from the build output, constitution §10.3)
- [ ] T143 [P] Create .github/workflows/deploy.yml per constitution §14.5: push to `main` builds the image tagged with the SHA and deploys staging (migrate using `MIGRATION_DATABASE_URL` from the environment's secrets, deploy, health gate, rollback on failure); a `v*` tag promotes the same image to production behind the `production` environment's approval
- [ ] T144 Document production database backups in docs/operations.md: managed daily backups with at least 7 days' retention, plus a restore runbook. Perform and record a restore drill into a scratch database before the first `v1.0.0` tag (constitution §11.7).
- [ ] T145 Run Lighthouse CI against a production build and confirm cached-page TTFB ≤ 200 ms with the per-request CSP nonce (research.md R-02 follow-up). Record the results in specs/001-news-publishing-site/research.md.
- [ ] T146 [P] Run a reduced-motion and focus-visible pass over all components (constitution §5.6), and verify the 44×44 touch targets and 320px no-scroll across pages, in src/styles/globals.css and the affected components
- [ ] T147 [P] Rewrite README.md: the 3-command setup, environment table, test commands and operator scripts link (constitution §13.2)
- [ ] T148 Propose a PATCH amendment to .specify/memory/constitution.md §4.3 documenting the `editorial` cacheLife exception (plan.md Complexity Tracking) via `/speckit-constitution`
- [ ] T149 Run every scenario in specs/001-news-publishing-site/quickstart.md, including the manual Rich Results Test on staging (SC-006) and the Cloudinary outage check (SC-013), and record the outcomes

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup. It **blocks all user stories**.
- **User stories (Phases 3–11)**: each depends on Foundational only, except as noted below.
- **Polish (Phase 12)**: depends on the stories you intend to ship.

### User story dependencies

| Story | Depends on | Notes |
|-------|-----------|-------|
| US1 Read (P1) | Foundational | MVP core |
| US2 Browse (P1) | Foundational; uses `PostCard` from US1 | Build US1's PostCard first, or in the same sprint |
| US3 Search (P2) | Foundational; uses `PostCard` (US1) | Tag pills from US1 link here; they 404 gracefully until it exists |
| US4 SEO (P2) | US1, US2 | Adds metadata and structured data to their pages |
| US8 Consent (P2) | Foundational | `ReadDepthTracker` and `SearchTracker` mount on US1 and US3 pages |
| US9 Editorial (P2) | Foundational | Independent of reader UI. Its E2E test asserts on US1, US2 and US3 pages. |
| US5 Like/Share/Views (P3) | US1 (article page); trending reads US2's `post_view_events` | `track()` from US8 if present; otherwise the calls are no-ops |
| US6 Comments (P3) | US1 | Moderation script follows the US9 script conventions |
| US7 Newsletter (P3) | US2 (homepage and sidebar slots) | |

### Within each story

1. Tests are written first and must fail.
2. Then schema and migration, then queries, then services, then actions or route handlers, then components, then page wiring.
3. Each migration is generated after its schema task. Migrations are never hand-edited after merge.

## Parallel Examples

**Phase 2** (after T014 env.ts): site.ts, logger.ts, result/errors, slug/reading-time/dates, ops schema, icons, UI primitives, layout components, cloudinary, SEO helpers and CI grep scripts are all [P].

**US1**:

```text
Tests together:  markdown.test.ts · jsonld.test.ts · tests/integration/posts.test.ts · tests/e2e/article.spec.ts
Then together:   queries/taxonomy.ts + redirects.ts · lib/seo/jsonld.ts · components/article/*
```

**US5**:

```text
Tests together:  likes.test.ts · views.test.ts · LikeButton.test.tsx · engagement.spec.ts
Then together:   queries/likes.ts + views.ts → LikeButton.tsx · ViewBeacon.tsx · ShareBar.tsx
```

**Across stories** (after Foundational, with several developers): US1, US8 and US9 have no shared files and can proceed in parallel. US3 and US2 can start once PostCard lands.

## Implementation Strategy

### MVP first (P1)

1. Phase 1 Setup, then Phase 2 Foundational.
2. Phase 3 (US1), then Phase 4 (US2). **Stop and validate** with quickstart US1 and US2. This is a readable, browsable site built from seed data.

### Incremental delivery

1. **P2 launch-readiness**: US3 Search, then US4 SEO, then US8 Consent, then US9 Editorial. After US8 and US9 the site can be launched publicly with real content.
2. **P3 engagement**: US5, then US6, then US7. Each is independently shippable.
3. **Polish**: maintenance scripts, the deploy pipeline, performance confirmation and the full quickstart run.

### Notes

- Keep PRs under 400 changed lines (constitution §14.3). Roughly one PR per story sub-group (tests plus queries/services, then UI wiring).
- Every `"use client"` file starts with a one-line comment justifying its interactivity (constitution Principle I).
- Every PR includes the constitution compliance checklist and 375px and 1280px screenshots for UI changes.

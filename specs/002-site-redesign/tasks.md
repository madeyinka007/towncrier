---
description: "Task list for feature 002: Site Redesign to the New Towncrier Blog Design"
---

# Tasks: Site Redesign to the New Towncrier Blog Design

**Input**: Design documents from `specs/002-site-redesign/`

**Prerequisites**: plan.md, spec.md, research.md (R-19 … R-35), data-model.md, contracts/ (routes, server-actions, http-api, operator-cli), quickstart.md. Constitution v2.0.1.

**Tests**: Included. Constitution §12.4 and Principle IX require tests for every acceptance scenario, and plan.md / research R-34 define the unit, integration and E2E coverage. Unit tests sit next to the code (`*.test.ts`). Integration tests go in `tests/integration/`, E2E tests in `tests/e2e/`.

**Organization**: Tasks are grouped by user story. Two releases ship on one branch (research R-19):

- **Release A**: Phases 1–9, covering US7, US1, US2, US3, US4, US5 and US6.
- **Release B**: Phase 10 (US8), behind `FEATURE_READER_ACCOUNTS`.

US7 (header and footer) comes before US1. It is P1 like US1 and frames every other page.

US8 is P2 but comes after US6 (P3) on purpose. It is the flag-gated Release B, and it needs the topic and author pages for Follow.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: The user story the task belongs to (US1–US8)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Config, env and dependency groundwork used by both releases.

- [X] T001 Add the `arctic@^3.7` dependency (research R-20; the only new runtime dependency) to package.json and package-lock.json with `npm install arctic@^3.7`, and record its justification in the PR description (Principle X)
- [X] T002 [P] Create src/config/features.ts. It exports `readerAccountsEnabled()`, which reads `FEATURE_READER_ACCOUNTS` once from server env (default `false`, research R-19), and is the only place the flag is read
- [X] T003 [P] Extend the server env schema in src/config/env.ts with the contracts/http-api.md variables:
  - `FEATURE_READER_ACCOUNTS`, `AUTH_SECRET` (≥ 32 bytes, required when the flag is on), `EMAIL_TRANSPORT`, `POSTMARK_SERVER_TOKEN`, `EMAIL_FROM`, `GOOGLE_*`, `APPLE_*` and `TIP_RETENTION_DAYS` (default 365, validated as an integer from 1 to 365 because constitution §8.9 allows only a shorter period)
  - refuse `EMAIL_TRANSPORT=outbox|log` when `SITE_ENV=production`
  - add unit cases to src/config/env.test.ts
- [X] T004 [P] Add the `tip`, `sign_in_ip`, `sign_in_email`, `account_write` and `load_more` limits (data-model.md "Rate-limit actions") to src/config/rate-limits.ts
- [X] T005 [P] Add `termsDraft: true` and `termsPath: "/terms"` to `SITE` in src/config/site.ts (research R-33)
- [X] T006 [P] Document every new variable, with safe local defaults (`FEATURE_READER_ACCOUNTS=false`, `EMAIL_TRANSPORT=outbox`), in .env.example, and add `.data/` to .gitignore and .dockerignore

---

## Phase 2: Foundational (Blocking Prerequisites, Release A)

**Purpose**: Schema, shared services, the route gate and SEO helpers that every page story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Schema and data

- [X] T007 Add the new content columns to src/server/db/schema/content.ts:
  - `posts.standfirst` and `posts.lead_caption`, including the `lead_caption` CHECK (data-model.md)
  - `authors.role` and `authors.joined_year`, including the CHECK (data-model.md)
  - `topics.key_post_id` with FK `ON DELETE SET NULL` (data-model.md)
  - the new and extended indexes from data-model.md "New indexes for the new pages", replacing `posts_author_idx` with `(author_id, status, published_at DESC)`
- [X] T008 [P] Create src/server/db/schema/settings.ts with the `site_settings` table:
  - single-row `site_settings.id` with CHECK `id = true` (data-model.md)
  - `site_settings.community_category_id` with FK `ON DELETE SET NULL` (data-model.md)
  - `site_settings.updated_at` (data-model.md)
- [X] T009 [P] Create src/server/db/schema/tips.ts with the `tip_status` enum and the `tips` table:
  - `tips.message` (with its length CHECK), `tips.name`, `tips.contact_email`, `tips.author_id`, `tips.source`, `tips.ip_hash`, `tips.message_hash`, `tips.status` and `tips.created_at`, all per data-model.md
  - the three tip indexes
- [X] T010 Export the new tables from src/server/db/schema/index.ts. Generate drizzle/0006_redesign.sql with `npm run db:generate`, rename it to `0006_redesign`, and append `INSERT INTO site_settings (id) VALUES (true) ON CONFLICT DO NOTHING` plus `GRANT SELECT, INSERT, UPDATE, DELETE` on `site_settings` and `tips` to `towncrier_app`, following the grant pattern in drizzle/0004_comments.sql. Verify with `npm run db:check`
- [X] T011 Extend the seed in src/server/db/seed.ts so every Release A page has content:
  - `posts.standfirst` and `posts.lead_caption` values on several posts
  - `authors.role` and `authors.joined_year` values
  - one `topics.key_post_id`
  - a `site_settings.community_category_id`
  - enough posts per tag, topic and author for page 2
- [X] T012 [P] Mirror the seed changes in tests/e2e/seed-data.ts and tests/e2e/db.ts so E2E tests can rely on a topic, tag and author with at least 2 pages, a key story and a Community category

### Shared services

- [X] T013 Extract the honeypot, signed-timestamp, link-count and message-hash checks from src/server/services/comments.ts into src/server/services/spam.ts (§15 constraint 3, research R-28). Make comments.ts call it with unchanged behaviour, and move the related unit tests into src/server/services/spam.test.ts
- [X] T014 [P] Create src/server/services/listing.ts with the research R-29 rules:
  - `parseSort` (`newest` default, `most-read`, `oldest`; unknown → newest), `parsePage` and `parseCategoryFilter`
  - `listingCanonical(path, {sort, page, filter})` and `listingRobots(...)`: non-default sort or filter → `noindex, follow`, canonical to the newest or unfiltered URL; page 1 has no `?page`
  - unit tests in src/server/services/listing.test.ts
- [X] T015 [P] Create src/server/queries/settings.ts with `findSiteSettings()` and the cached `getSiteSettings()` (`"use cache"`, `cacheTag("settings")`, `cacheLife("days")`), plus `setCommunityCategory(categoryId | null)`
- [X] T016 Add the `topic`, `tag`, `author`, `authors` and `settings` tag forms to `CACHE_TAG_PATTERN` in src/server/services/revalidation.ts. Make the publishing service in src/server/services/publishing.ts also revalidate `topic:<id>`, `tag:<id>` and `author:<id>` for a post on import, publish, unpublish, archive, restore and feature (contracts/operator-cli.md "Changed")
- [X] T017 [P] Extend src/server/queries/posts.ts:
  - add `standfirst`, `leadCaption`, `authorSlug`, `authorRole` and `commentCount` to `PostSummary` and `PostDetail` where the new layouts need them
  - add a generic `findPublicPostsPage({ where, sort, page, pageSize })` that supports `newest` / `most-read` (all-time `view_count`, the sort option) / `oldest`, plus a matching count helper
  - cover it in tests/integration/listings.test.ts

### Route gate, proxy and SEO helpers

- [X] T018 Extend src/server/queries/route-gate.ts with `listTopicPublicCounts()`, `listTagPublicCounts()` and `listAuthorPublicCounts()` (slug → published post count). Extend src/server/services/route-gate.ts with `gateTopic`, `gateTag` and `gateAuthor`, which return 404 for an unknown or empty term or an out-of-range page and 308 for `?page=1`, using page size 12 (topic, author) and 9 (tag) per research R-29. Also add `gateHome(rawPage)` for `/?page=N` (6 per page, excluding the top grid)
- [X] T019 Route `/topic/[slug]`, `/tag/[slug]`, `/author/[slug]` and `/` (with `?page`) through the new gates in src/proxy.ts, using the same rewrite and redirect handling as articles and categories
- [X] T020 [P] Add integration cases for every new gate decision (known, unknown, empty, out-of-range, `?page=1`) to tests/integration/route-gate.test.ts
- [X] T021 [P] Add `collectionPageJsonLd(...)` and `profilePageJsonLd(...)` to src/lib/seo/jsonld.ts (contracts/routes.md "JSON-LD"). Point `newsArticleJsonLd` `author.url` to `/author/[slug]`, and update its unit tests in src/lib/seo/jsonld.test.ts
- [X] T022 [P] Give `buildPageMetadata` in src/lib/seo/metadata.ts optional `robots` and `canonical` overrides for the listing rules from T014. Add unit cases

### Shared components

- [X] T023 [P] Add the design's card variants (`list`, `tile`, `grid`, `compact`; with comment count, author initials and dates) as typed `variant` props to src/components/article/PostCard.tsx, src/components/article/HeroTile.tsx and src/components/article/PostMeta.tsx, built only from the Locapitol tokens in src/styles/tokens.css (Principle IV). Keep the existing variants working
- [X] T024 [P] Create src/components/archive/SortControl.tsx: Newest / Most read / Oldest as `Chip` links (src/components/ui/Chip.tsx, the design's "chip") that keep the other query params and reset to page 1. Plain links work without JavaScript, so no auto-submit island is needed (research R-30; the design itself uses chips for sort and the author category filter)
- [X] T025 [P] Create src/components/archive/ArchiveHeader.tsx for the topic, tag and author header variants in the design (eyebrow, title, meta row, description, actions slot)

**Checkpoint**: The schema is migrated, the new routes return correct status codes, and the shared listing, SEO and card building blocks exist.

---

## Phase 3: User Story 7: Site-Wide Header, Menu and Footer (Priority: P1) 🎯 MVP

**Goal**: Every page has the new header (social icons, centred logo, Login slot, Subscribe), the menu bar with the current section and search, and the new three-column footer with Privacy, Terms and Cookies.

**Independent Test**: Visit every page type at 375px and 1280px. Check that the header, menu, mobile drawer and footer match the design, work by keyboard, and pass axe.

### Tests for User Story 7

- [X] T026 [P] [US7] Extend tests/e2e/layout.spec.ts:
  - Subscribe reaches the newsletter signup (US7 scenario 1)
  - the current menu item is shown on home and category pages (scenario 2)
  - only configured social profiles render (scenario 3)
  - footer links go to `/privacy-policy`, `/terms` and `/privacy-policy#cookies`, and the Cookie settings control still works
  - the drawer works at 375px; axe passes at 375px and 1280px

### Implementation for User Story 7

- [X] T027 [P] [US7] Rebuild src/components/layout/Header.tsx to the design: social icons from `SITE.social`, centred `Logo`, a Subscribe button linking to the newsletter signup, and an empty account slot that renders nothing while `readerAccountsEnabled()` is false (filled in T097)
- [X] T028 [P] [US7] Rebuild the menu bar in src/components/layout/Header.tsx, src/components/layout/MobileNav.tsx and src/components/layout/MobileNavDrawer.tsx: Home plus the navigation categories from `listNavCategories()` with `aria-current`, the search form, and the existing accessible drawer on phones (FR-002)
- [X] T029 [P] [US7] Rebuild src/components/layout/Footer.tsx (FR-003):
  - about text with social icons
  - the three most recent stories, via `listLatestPosts(3)`
  - the `NewsletterForm` with source `footer`
  - a bottom band with the copyright and the Privacy, Terms (`SITE.termsPath`) and Cookies (`/privacy-policy#cookies`) links, keeping `CookieSettingsButton`
- [X] T030 [P] [US7] Create the Terms of Use page:
  - src/app/terms/page.tsx and src/app/terms/content.mdx, with metadata via `buildPageMetadata`
  - a visible "Draft — placeholder terms" notice driven by `SITE.termsDraft`
  - placeholder sections for accounts, tips, acceptable use, and changes and contact (research R-33)
- [X] T031 [US7] Add an `id="cookies"` anchor to the cookie section in src/app/privacy-policy/content.mdx, and add `/terms` to the static entries in src/lib/seo/sitemap.ts (`staticAndCategoryEntries`) with a unit test update in src/lib/seo/sitemap.test.ts. Also add `Disallow: /sign-in`, `/account` and `/auth/` to src/app/robots.ts now (constitution §9.4 v2.0.1), so Release A already complies

**Checkpoint**: Every existing page wears the new frame; feature 001 E2E suites still pass (SC-002).

---

## Phase 4: User Story 1: The Redesigned Homepage (Priority: P1) 🎯 MVP

**Goal**: The homepage shows its blocks in the design's order, filled from real data: ticker, top grid, Trending, What's new with Community and newsletter, Highlights, paginated Latest news with Most read and Tags, then Hot topics.

**Independent Test**: Open `/` at 1280px and 375px and compare it with the Home screen. Check that every link resolves, empty blocks hide, `/?page=2` works, and Highlights works without JS (quickstart A1–A4, A11).

### Tests for User Story 1

- [X] T032 [P] [US1] Unit-test the research R-31 block assembly and de-duplication rules in src/server/services/homepage.test.ts: no story appears twice, the Most read offset is 5–9 with a fallback to 1–5, and blocks without content are empty
- [X] T033 [P] [US1] Rewrite tests/e2e/home.spec.ts for US1 scenarios 1–6:
  - block order
  - ticker links, and reduced motion (static list)
  - Highlights prev/next with mouse, keyboard and no-JS anchors
  - `/?page=2` is `noindex, follow`; `/?page=1` → 308; out of range → 404
  - empty-block hiding, using a seed variant with no views
  - stacked layout at 375px with no horizontal scroll; axe

### Implementation for User Story 1

- [X] T034 [P] [US1] Add the homepage queries to src/server/queries/posts.ts and src/server/queries/taxonomy.ts as cached wrappers (`"use cache"`, `editorial` profile, tags `posts`, `topics`, `tags`):
  - newest headlines (8)
  - featured posts (up to 9)
  - newest-by-category for Community
  - top tags by published post count (20)
  - featured topics with post counts
- [X] T035 [US1] Create src/server/services/homepage.ts. Its `getHomepage(page)` assembles the blocks per research R-31 (lead, list, side cards, Trending, What's new, Community via `getSiteSettings()`, Highlights, Latest news page, Most read, Tags cloud, Hot topics) and de-duplicates them in order
- [X] T036 [P] [US1] Create src/components/home/Ticker.tsx (research R-30): a CSS-only marquee with a duplicated `aria-hidden` and `inert` copy, paused on `:hover` and `:focus-within`, static and scrollable under `prefers-reduced-motion`, with every headline a link (FR-006). Add the keyframes to src/styles/globals.css
- [X] T037 [P] [US1] Create src/components/home/TopGrid.tsx with the left story list, the centre lead (`HeroTile`, the only `priority` image on the page) and the two right cards
- [X] T038 [P] [US1] Create src/components/home/HighlightSlider.tsx (the §5.5 `HighlightSlider`): a dark section with a CSS scroll-snap track, `id="highlight-n"` slides and anchor Previous/Next links (no-JS, FR-008). Create src/components/home/HighlightSliderControls.tsx: a lazy `"use client"` island that upgrades the links to buttons with `aria-live` announcements and keyboard and swipe support
- [X] T039 [P] [US1] Create src/components/home/CommunityList.tsx, src/components/home/TagCloud.tsx (each tag links to `/tag/[slug]`) and src/components/home/HotTopics.tsx (description and post count, linking to `/topic/[slug]`) per FR-007 and FR-010
- [X] T040 [US1] Rewrite src/app/page.tsx:
  - render the blocks from `getHomepage(page)` in the FR-005 order, hiding empty blocks
  - Latest news with `Pagination` (`/?page=N`) and the Most read and Tags sidebar
  - What's new with the Community and `NewsletterForm` (source `home`) sidebar
  - metadata from T022: page ≥ 2 is `noindex, follow`, self-canonical, title suffix "— Page N"
  - keep `WebSite` and `Organization` JSON-LD
- [X] T041 [US1] Add `/` to the bundle-size check in scripts/ci/check-bundle-size.mjs if it isn't already measured, and confirm the HighlightSliderControls island keeps `/` within 25 KB app JS (SC-004)

**Checkpoint**: The homepage matches the Home screen and is independently shippable with US7.

---

## Phase 5: User Story 2: The Redesigned Article Page (Priority: P1)

**Goal**: The article page matches the Article screen, and all feature 001 behaviour still works.

**Independent Test**: Open a published article at 1280px and 375px and compare it with the design. Likes, shares, views and comments still pass their existing E2E tests (SC-002).

### Tests for User Story 2

- [X] T042 [P] [US2] Extend tests/e2e/article.spec.ts:
  - all Article-screen elements are present (scenario 1)
  - the standfirst shows, or the excerpt when there is none (scenario 2)
  - "More from {Author}" leads to `/author/[slug]` (scenario 3)
  - tags lead to `/tag/[slug]` and topics to `/topic/[slug]` (FR-017)
  - the caption renders inside `<figcaption>`
  - the existing tests in tests/e2e/engagement.spec.ts and tests/e2e/comments.spec.ts pass unchanged (scenario 4)

### Implementation for User Story 2

- [X] T043 [P] [US2] Support the new front-matter keys in the post importer (src/server/services/publishing-schemas.ts and scripts/post-import.ts): `standfirst` (`posts.standfirst`, data-model.md) and `lead_caption` (`posts.lead_caption`, data-model.md), matching the existing snake_case keys. The importer rejects `lead_caption` without `featured_image:`. Add integration cases to tests/integration/publishing.test.ts
- [X] T044 [P] [US2] Create src/components/article/AuthorBox.tsx (initials or avatar, name, role, bio, "More from {Author}" → `/author/[slug]`) and src/components/article/ArticleSidebar.tsx (`NewsletterForm` with source `article`, recent news, categories list)
- [X] T045 [US2] Point the tag pills in src/components/article/TagList.tsx and the topic pills to `/tag/[slug]` and `/topic/[slug]` (FR-017). Update src/server/services/search.ts so `/search?tag=` and `/search?topic=` still work
- [X] T046 [US2] Rebuild src/app/article/[slug]/page.tsx to FR-011:
  - breadcrumb; headline and standfirst (fallback excerpt)
  - byline row with linked author, date, categories, reading time and comment count
  - lead image with `<figcaption>` from `leadCaption`
  - `ShareBar`, `ArticleBody`, tags, `AuthorBox`, `PrevNextPost`, three `RelatedPosts`, `CommentList` and `CommentForm`
  - `ArticleSidebar`
  - keep `LikeControl` in its `Suspense`, the lazy trackers, the `?comment` notices and the JSON-LD unchanged (FR-013)
  - leave a Save slot that renders nothing while the flag is off (filled in T098)
- [X] T047 [US2] Limit related stories to 3 in the article layout (src/server/services/related.ts caller or the `RelatedPosts` prop), keeping the ranking rules from constitution §8.7

**Checkpoint**: Article pages match the design; SC-002 regressions pass.

---

## Phase 6: User Story 3: The Redesigned Category Page (Priority: P2)

**Goal**: The category page shows top tiles, a sortable "Latest in {Category}" list with comment counts, a category-limited search, Most read in the category, and a working "Got a tip?" form. Tips are built here and reused by US4 and US6.

**Independent Test**: Open a category with 2+ pages, change the sort, search inside the category and submit a tip, with and without JS (quickstart A6, A10).

### Tests for User Story 3

- [X] T048 [P] [US3] Add integration tests for the tips service in tests/integration/tips.test.ts:
  - a valid tip is stored with `tips.source`, `tips.ip_hash` and `tips.message_hash` set (data-model.md)
  - a filled honeypot or more than 2 links is stored with `tips.status = spam`
  - a 24 h duplicate is not stored
  - the 4th tip in an hour gets `RATE_LIMITED`
  - retention pruning deletes tips older than `TIP_RETENTION_DAYS`
- [X] T049 [P] [US3] Add tests/e2e/tips.spec.ts: the category "Got a tip?" form submits with JS (confirmation) and without JS (`?tip=sent#tip`); a too-fast submit shows the validation message; axe on the panel
- [X] T050 [P] [US3] Extend tests/e2e/category.spec.ts:
  - sort by Most read is kept in the address and in the pagination links, with a canonical to newest (scenario 1)
  - the sidebar search returns results from that category only (scenario 2)
  - top tiles and comment counts render

### Implementation for User Story 3

- [X] T051 [P] [US3] Create src/server/queries/tips.ts: `insertTip`, `findRecentDuplicateTip(ipHash, messageHash, since)`, `listTips(filters)`, `setTipStatus(ids, status)`, `deleteTips(ids)` and `deleteTipsBefore(date)` for `tips.*` (data-model.md)
- [X] T052 [US3] Create src/server/services/tips.ts with `submitTip(input, ipHash)`:
  - validate with Zod: `tips.message`, `tips.name`, `tips.contact_email` and `tips.author_id` per data-model.md; `tips.source` narrowed to a same-origin path
  - run the `spam.ts` checks and the `tip` rate limit
  - apply spam outcomes per contracts/server-actions.md
- [X] T053 [US3] Create src/server/actions/tip-actions.ts with `submitTip(formData)`, following the feature 001 action pipeline, including the no-JS redirect to `<source>?tip=sent|error#tip` (contracts/server-actions.md)
- [X] T054 [P] [US3] Create src/components/engagement/TipPanel.tsx: a Server Component form with the "Got a tip?", "Share your story" and "Send a tip" variants (the author variant carries a hidden `authorId`), honeypot, signed timestamp, message, optional name and contact email, a notice from `?tip=`, and `id="tip"`
- [X] T055 [US3] Add `searchPosts` `category` filtering to src/server/queries/search.ts and src/app/search/page.tsx (`/search?q=…&category=slug`, still `noindex`). Add an integration case to tests/integration/search.test.ts
- [X] T056 [US3] Rebuild src/app/category/[slug]/page.tsx to FR-014 and FR-015:
  - name and description; top stories as image tiles
  - "Latest in {Category}" via `findPublicPostsPage` with `SortControl`, comment counts and `Pagination` that keeps `sort`
  - sidebar with the category-limited search form, Most read in the category (the 7-day ranking via a category filter on `findTrendingPosts`), and `TipPanel`
  - canonical and robots from `listingCanonical` and `listingRobots`
- [X] T057 [US3] Add the tip section (fields stored, 12-month retention, how to request deletion; `id="tips"`) to src/app/privacy-policy/content.mdx (constitution §7.5, FR-022)
- [X] T058 [P] [US3] Create the operator scripts scripts/tips-list.ts, scripts/tips-mark.ts and scripts/tips-delete.ts, with `tips:list`, `tips:mark` and `tips:delete` entries in package.json (contracts/operator-cli.md)
- [X] T059 [US3] Extend scripts/prune.ts and src/server/queries/maintenance.ts to delete tips older than `TIP_RETENTION_DAYS`. Add a case to tests/integration/maintenance.test.ts

**Checkpoint**: Category pages match the design; tips work end to end (store, list, prune).

---

## Phase 7: User Story 4: Topic Pages (Priority: P2)

**Goal**: An indexable `/topic/[slug]` with count, last updated, key story, sortable paginated stories, other hot topics, tags in the topic and "Share your story".

**Independent Test**: Open a topic from Hot topics. Check that the count matches the topic's published stories, sort and paging work, and empty or unknown topics return 404 (quickstart A7).

### Tests for User Story 4

- [X] T060 [P] [US4] Add integration tests for the topic queries to tests/integration/listings.test.ts:
  - accurate published count and last-updated date
  - key story fallback when `topics.key_post_id` (data-model.md) points to an unpublished post or one outside the topic
  - tags used in the topic
  - sort orders
- [X] T061 [P] [US4] Add tests/e2e/topic.spec.ts:
  - scenario 1 (description, count, update date, stories)
  - scenario 3 (unknown or empty → 404)
  - sort, paging and canonical
  - `CollectionPage` and `BreadcrumbList` JSON-LD
  - the "Share your story" tip submits
  - no Follow button while the flag is off
  - axe at 375px and 1280px

### Implementation for User Story 4

- [X] T062 [P] [US4] Create the topic queries in src/server/queries/taxonomy.ts, each with a cached wrapper tagged `topic:<id>` and `posts`:
  - `findTopicBySlug` (with derived count and last-updated)
  - `findTopicKeyStory(topicId)`, honouring `topics.key_post_id` (data-model.md) with fallback to the newest
  - `findTopicPosts(topicId, sort, page)`
  - `findTagsInTopic(topicId)`
  - `findOtherHotTopics(excludeId)`
- [X] T063 [US4] Create src/app/topic/[slug]/page.tsx (FR-016):
  - `ArchiveHeader` (name, description, post count, last updated)
  - the key story
  - the story list with `SortControl` and `Pagination`
  - sidebar: other hot topics, tags in the topic, `TipPanel` ("Share your story")
  - an empty Follow slot while the flag is off (filled in T098)
  - breadcrumb Home → Topics → {Topic}, `collectionPageJsonLd`, metadata via `listingCanonical` and `listingRobots`
- [X] T064 [P] [US4] Add `--key-story <post-slug|none>` for `topics.key_post_id` (data-model.md) to scripts/topic-upsert.ts and `upsertTopic` in src/server/queries/editorial.ts. The post must be published and in the topic. Revalidate `topic:<id>` and `topics`
- [X] T065 [US4] Add topic entries (non-empty topics and their paginated pages, `lastModified` = newest post `updated_at`) to src/lib/seo/sitemap.ts, src/app/sitemap.xml/route.ts and src/app/sitemaps/[id]/route.ts, with unit cases in src/lib/seo/sitemap.test.ts

**Checkpoint**: Topic pages are live, indexable and in the sitemap.

---

## Phase 8: User Story 5: Tag Pages (Priority: P2)

**Goal**: An indexable `/tag/[slug]` with count, latest date, sort, related tags, a three-column grid with Load more, and the hot topics the tag appears in.

**Independent Test**: Open a tag from an article. Check that Load more appends cards with JS and is a next-page link without JS, related tags are correct, and empty or unknown tags return 404 (quickstart A8).

### Tests for User Story 5

- [X] T066 [P] [US5] Add integration tests to tests/integration/listings.test.ts: related tags (co-occurrence ranking, top 8, excluding self, ties by name), the tag count and latest date, and the hot topics containing the tag
- [X] T067 [P] [US5] Add tests/e2e/tag.spec.ts:
  - scenario 1, Load more with JS (cards appended, focus moved) and without JS (link to `?page=2`)
  - scenario 2, related tags
  - scenario 3, 404s
  - `CollectionPage` JSON-LD and canonical with `sort`
  - axe

### Implementation for User Story 5

- [X] T068 [P] [US5] Create the tag queries in src/server/queries/taxonomy.ts, each with a cached wrapper tagged `tag:<id>` and `posts`: `findTagBySlug` (with count and latest date), `findTagPosts(tagId, sort, page)` (9 per page), `findRelatedTags(tagId)` and `findTopicsForTag(tagId)`
- [X] T069 [US5] Create src/server/actions/listing-actions.ts with `loadMoreTagPosts(slug, sort, page)`, which returns rendered `PostCard` grid elements and `nextPage`. It validates input, applies the `load_more` rate limit and returns `NOT_FOUND` for unknown or empty tags (contracts/server-actions.md)
- [X] T070 [P] [US5] Create src/components/archive/LoadMoreTagPosts.tsx: a lazy `"use client"` island that renders a real `<a href="?page=N+1">`. With JS, it calls `loadMoreTagPosts`, appends the cards, moves focus to the first new card and hides itself when `nextPage` is null (research R-30)
- [X] T071 [P] [US5] Create src/components/archive/RelatedTags.tsx (pills linking to `/tag/[slug]`)
- [X] T072 [US5] Create src/app/tag/[slug]/page.tsx (FR-018):
  - `ArchiveHeader` (name, count, latest date)
  - `SidebarLayout` (constitution §5.4): main column with `SortControl`, the three-column `PostCard` grid and `LoadMoreTagPosts`; sidebar with `RelatedTags` and the hot topics containing the tag
  - breadcrumb Home → Tags → {Tag}, `collectionPageJsonLd`, listing metadata
- [X] T073 [US5] Add tag entries to the sitemap builders in src/lib/seo/sitemap.ts and the sitemap routes, with unit cases

**Checkpoint**: Tag pages are live; SC-006 holds for Load more.

---

## Phase 9: User Story 6: Author Pages (Priority: P3)

**Goal**: An indexable `/author/[slug]` with profile, derived article count and covered categories, featured latest story, a category filter with pagination, most read, other reporters, a "Send a tip" form and the newsletter signup.

**Independent Test**: Open an author page from an article's author box. Check that the count and the category filter match the author's published stories and the tip is stored with the author (quickstart A9).

### Tests for User Story 6

- [X] T074 [P] [US6] Add integration tests to tests/integration/listings.test.ts: the author published count and covered categories (ordered by post count), the category filter, most read by author, and other reporters (authors with published posts, excluding self)
- [X] T075 [P] [US6] Add tests/e2e/author.spec.ts:
  - scenario 1, the category filter is kept in the address, and the canonical is unfiltered
  - scenario 2, the "Send a tip" form stores `tips.author_id` (data-model.md)
  - scenario 3, 404s
  - `ProfilePage` JSON-LD
  - the newsletter signup with source `author:<slug>`
  - axe

### Implementation for User Story 6

- [X] T076 [P] [US6] Create src/server/queries/authors.ts, each with a cached wrapper tagged `author:<id>`, `authors` and `posts`:
  - `findAuthorBySlug`, returning `authors.role` and `authors.joined_year` (data-model.md) with the derived count and categories
  - `findAuthorPosts(authorId, categoryId | null, page)`
  - `findAuthorMostRead(authorId)`
  - `findOtherReporters(excludeId)`
- [X] T077 [P] [US6] Add `--role` for `authors.role` (data-model.md) and `--joined` for `authors.joined_year` (data-model.md) to scripts/author-upsert.ts and `upsertAuthor` in src/server/queries/editorial.ts. Revalidate `author:<id>`, `authors` and `posts`
- [X] T078 [US6] Create src/app/author/[slug]/page.tsx (FR-019):
  - `ArchiveHeader` (initials or avatar, role, bio, article count, year joined, categories covered)
  - `TipPanel` ("Send a tip" with `authorId`)
  - the latest story featured
  - the article list with a category filter (`Chip` links, like the design) and `Pagination`
  - most read, other reporters, `NewsletterForm` (source `author:<slug>`, "Get {Author}'s reporting in your inbox", FR-021)
  - an empty Follow slot while the flag is off (filled in T098)
  - breadcrumb, `profilePageJsonLd`, listing metadata for the filter
- [X] T079 [US6] Add author entries to the sitemap builders in src/lib/seo/sitemap.ts and the sitemap routes, with unit cases

**Checkpoint**: Release A is feature-complete. Run the Release A gate (Phase 11, T112–T117) and merge with `FEATURE_READER_ACCOUNTS=false`.

---

## Phase 10: User Story 8: Reader Accounts, Saved Articles and Following (Priority: P2, Release B)

**Goal**: Optional passwordless accounts (emailed link, Google, Apple), Save and Follow tied to the account with signed-out intent replay, saved and following pages, self-service deletion, and no personal state in shared caches.

**Independent Test**: With the flag on and `EMAIL_TRANSPORT=outbox`, run quickstart B1–B11. Create an account, save an article, follow a topic and an author, sign in from another browser and see the same lists, then delete the account.

### Schema for User Story 8

- [X] T080 [US8] Create src/server/db/schema/readers.ts with the `reader_provider` enum and these tables, all fields per data-model.md:
  - `reader_accounts`: `reader_accounts.email` (unique on lower), `reader_accounts.display_name` (with CHECK), `reader_accounts.created_at` and `reader_accounts.updated_at` (data-model.md)
  - `reader_identities`: `reader_identities.provider`, `reader_identities.subject`, `reader_identities.account_id` (FK) and `reader_identities.created_at` (data-model.md), PK `(provider, subject)`
  - `reader_sessions`: `reader_sessions.token_hash`, `reader_sessions.expires_at`, `reader_sessions.created_at` and `reader_sessions.account_id` (FK) (data-model.md)
  - `sign_in_tokens`: `sign_in_tokens.token_hash`, `sign_in_tokens.email`, `sign_in_tokens.intent`, `sign_in_tokens.next_path`, `sign_in_tokens.expires_at`, `sign_in_tokens.used_at` and `sign_in_tokens.created_at` (data-model.md)
  - `saved_articles`: `saved_articles.account_id`, `saved_articles.post_id` and `saved_articles.created_at` (data-model.md), PK and index
  - `follows`: `follows.id`, `follows.account_id` (FK), `follows.topic_id`, `follows.author_id` and `follows.created_at` (data-model.md), the `num_nonnulls` CHECK and both partial unique indexes

  Every account FK is `ON DELETE CASCADE`.

- [X] T081 [US8] Export the reader tables from src/server/db/schema/index.ts. Generate drizzle/0007_reader_accounts.sql, add the `towncrier_app` DML grants, and verify with `npm run db:check`
- [X] T082 [P] [US8] Create scripts/ci/check-schema-principle-vi.sh to enforce the Principle VI "Verify" rule. It fails CI if any migration or schema file adds a `password*` column, a role or permission table, or a column that pairs `visitor_id` with `account_id`. Add it to the `lint` job in .github/workflows/ci.yml

### Tests for User Story 8

- [X] T083 [P] [US8] Unit-test the token and session helpers in src/server/services/auth/tokens.test.ts and src/server/services/auth/sessions.test.ts:
  - 32-byte tokens, SHA-256 hex hashing
  - sliding 30-day renewal when under 15 days remain
  - the 180-day absolute cap from `reader_sessions.created_at` (data-model.md)
- [X] T084 [P] [US8] Unit-test `safeNextPath` in src/lib/safe-redirect.test.ts (rejects `//`, `/\`, schemes and encoded variants) and the signed intents in src/lib/signed-intent.test.ts (tampering, expiry after 1 h, the three intent kinds)
- [X] T085 [P] [US8] Unit-test the account-linking decision table from research R-23 in src/server/services/auth/oauth-accounts.test.ts: existing identity, verified-email link, unverified email → new account, Apple private relay → new account
- [X] T086 [P] [US8] Add integration tests in tests/integration/reader-auth.test.ts:
  - `sign_in_tokens.used_at` (data-model.md) is set atomically, so two concurrent confirms yield exactly one session
  - expired and used tokens are rejected
  - the same response is given for known and unknown emails
  - `sign_in_email` and `sign_in_ip` limits apply
  - account deletion cascades to identities, sessions, saved articles and follows
  - Google and Apple callbacks against a local fake token endpoint: state, nonce, `aud`/`iss` and `email_verified` failures each redirect to `/sign-in?error=provider`
  - a POST to `confirmSignIn`, `toggleSave` and `deleteAccount` with a foreign `Origin` is rejected and changes nothing (Next.js Server Action Origin/Host check, constitution §11.3)
- [X] T087 [P] [US8] Add integration tests in tests/integration/reader-lists.test.ts: the saved list hides unpublished or archived posts and shows them again on restore (US8 scenario 4); the Following feed merges followed topics and authors, newest first, with no duplicates and 12 per page (FR-028); idempotent save and follow
- [X] T088 [P] [US8] Add tests/e2e/accounts.spec.ts covering quickstart B1–B11:
  - scenario 1: signed-out Save → `/sign-in` → outbox link → confirm → back on the article showing "Saved"
  - B3: reloading `/sign-in?token=…` doesn't consume the token
  - B5: a reused link shows the expired message
  - scenarios 2–3: follow a topic and an author, then check `/account/following`
  - a second browser context sees the same lists (SC-008)
  - scenario 5: delete the account
  - with the flag off, `/sign-in` and `/account` return 404
  - Save and Follow work with JS disabled
- [X] T089 [P] [US8] Add tests/e2e/leakage.spec.ts (SC-009, research R-26). Fetch an article and a topic page as reader A, reader B and anonymous. Assert that the markup outside the account slots is identical, that A's email and display name never appear in B's or the anonymous HTML, and that `/account` responses carry `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`

### Implementation for User Story 8

- [X] T090 [P] [US8] Create src/lib/safe-redirect.ts (`safeNextPath`) and src/lib/signed-intent.ts (`signIntent` and `verifyIntent`: HMAC-SHA256 with `AUTH_SECRET`, timestamped, 1 h validity) per research R-25
- [X] T091 [P] [US8] Create src/server/integrations/email.ts with `sendSignInEmail(to, url)` and the `postmark` (fetch with a 10 s timeout, transactional stream, tracking off), `outbox` (`.data/outbox/*.json`) and `log` (no token) transports. Make it the only module that sends email (research R-27, §4.6, contracts/http-api.md "Email sent"), with unit tests in src/server/integrations/email.test.ts using a mocked `fetch`
- [X] T092 [P] [US8] Create src/server/integrations/oauth.ts, the only module that imports `arctic` (§4.6). It builds Google (PKCE, scopes `openid email profile`, our `nonce`) and Apple (`response_mode=form_post`, scopes `name email`, our `nonce`) clients from env, decodes and validates ID-token claims, and reports which providers are configured (research R-23). Every provider call (token exchange) MUST abort after 10 s (constitution §4.6), by passing an `AbortSignal.timeout(10_000)` fetch or racing the Arctic call against a 10 s timer; a timeout redirects to `/sign-in?error=provider`. Add a unit case for the timeout
- [X] T093 [US8] Create the auth services in src/server/services/auth/:
  - tokens.ts
  - sessions.ts: create, validate and renew, delete, cookie `__Host-tc_session` or `tc_session` on HTTP localhost (research R-21)
  - sign-in-links.ts: request in `after()`, confirm with an atomic update (research R-22)
  - oauth-accounts.ts: link or create by (provider, subject) or verified email
  - intents.ts: apply a save or follow intent idempotently
  - current-reader.ts: `getCurrentReader()`, which reads the cookie and is never called inside `"use cache"` (research R-26)
- [X] T094 [P] [US8] Create src/server/queries/readers.ts (accounts, identities, sessions, sign-in tokens), src/server/queries/saved.ts (`toggleSaved`, `isSaved`, `listSaved(accountId, page)` joined with `publishedPostsWhere()`) and src/server/queries/follows.ts (`toggleFollow`, `isFollowing`, `listFollows`, `listFollowingFeed(accountId, page)` per the data-model.md "Following feed" rule). None of them use `"use cache"`
- [X] T095 [US8] Create src/server/actions/auth-actions.ts (`requestSignInLink`, `confirmSignIn`, `signOut`) and src/server/actions/reader-actions.ts (`toggleSave`, `toggleFollow`, `updateDisplayName`, `deleteAccount`) per contracts/server-actions.md. Include the flag check (`NOT_FOUND` when off), rate limits (keys combine the action, `ip_hash` and, for `account_write`, the account id; constitution §11.4), no-JS redirects, the signed-out redirect with a signed intent, and the security log events without personal data (FR-030)
- [X] T096 [US8] Create the auth Route Handlers per contracts/http-api.md:
  - src/app/auth/[provider]/route.ts: POST start, Origin check, sealed `tc_oauth_<provider>` cookie, `SameSite=None` only for Apple, `Path=/auth`, 10 min
  - src/app/auth/[provider]/callback/route.ts: GET (Google) and POST form (Apple, no Origin check, `state` + `nonce`/`aud`/`iss`). One dynamic callback route, because a static `/auth/google/` folder would shadow the `POST /auth/[provider]` start route; the URLs are the ones in contracts/http-api.md
- [X] T097 [P] [US8] Create src/components/layout/AccountMenu.tsx: a native `<details>` menu with Saved, Following, Account and a Sign out form, read via `getCurrentReader()`. Render it inside a `<Suspense>` boundary in the Header account slot from T027, with the Login link as the fallback and the signed-out state (FR-001)
- [X] T098 [P] [US8] Create src/components/engagement/SaveButton.tsx and src/components/engagement/FollowButton.tsx: Server Component forms bound to `toggleSave` and `toggleFollow` with hidden `next`, `mode` and target fields. Each reads its state from the session inside `<Suspense>`, with the signed-out form as the fallback. Place them in the slots left in src/app/article/[slug]/page.tsx (T046), src/app/topic/[slug]/page.tsx (T063) and src/app/author/[slug]/page.tsx (T078)
- [X] T099 [US8] Create the single sign-in page src/app/sign-in/page.tsx (contracts/routes.md; constitution §1.2 lists only `/sign-in`) with three states:
  - default: email form, provider buttons for configured providers as POST forms, `error` messages, redirect when already signed in
  - `?sent=1`: "Check your inbox", identical for known and unknown emails
  - `?token=…`: masked email and the confirm button only, never consuming the token on GET; invalid token → expired message
  - src/components/auth/SignInForm.tsx and src/components/auth/ProviderButtons.tsx (inline SVG Google and Apple glyphs, design-system Button)
- [X] T100 [US8] Create the account pages (contracts/routes.md):
  - src/app/account/page.tsx: display name form, email, linked providers, Sign out, and Delete account with a confirm field
  - src/app/account/saved/page.tsx: paginated, with Unsave
  - src/app/account/following/page.tsx: followed topics and authors with Unfollow, then the paginated Following feed

  Signed out → redirect to `/sign-in?next=…`.

- [X] T101 [US8] Update src/proxy.ts:
  - while the flag is off, `/sign-in`, `/auth/**` and `/account/**` return 404
  - otherwise they get `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer`
  - `form-action` adds `https://accounts.google.com https://appleid.apple.com` only while the flag is on (research R-24, constitution §11.2)
  - unit cases go in src/proxy.test.ts
- [X] T102 [US8] Extend tests/e2e/sitemap-robots.spec.ts to assert the `/sign-in`, `/account` and `/auth/` disallow rules (added in T031) and that none of those URLs appear in the sitemap with the flag on
- [X] T103 [US8] Extend src/app/privacy-policy/content.mdx with an `id="accounts"` section: account fields, Google and Apple sign-in data, saved articles and follows, deletion (self-service, or on request via `readers:delete`). Add the `tc_session` and `tc_oauth_*` cookies (strictly necessary) to the cookie table (constitution §7.5)
- [X] T104 [P] [US8] Extend scripts/prune.ts and src/server/queries/maintenance.ts to delete expired or used `sign_in_tokens` and expired `reader_sessions` (data-model.md), with cases in tests/integration/maintenance.test.ts
- [X] T105 [P] [US8] Create scripts/readers-delete.ts and scripts/readers-stats.ts, with `readers:delete` and `readers:stats` entries in package.json. They print no personal data (contracts/operator-cli.md)
- [X] T106 [US8] Add the new tables to the restore drill notes and document provider setup in docs/operations.md: the Postmark server and sending domain (SPF, DKIM, Return-Path), the Google OAuth client and redirect URI, the Apple Services ID, key and domain verification, the new secrets per environment, and turning on `FEATURE_READER_ACCOUNTS`

**Checkpoint**: Release B is complete. Turn the flag on in staging, verify Google and Apple (quickstart B12), then production.

---

## Phase 11: Polish and Cross-Cutting Concerns

**Purpose**: Release gates, budgets, launch safety and documentation.

- [X] T107 [P] Add `/topic/<seed-slug>`, `/tag/<seed-slug>`, `/author/<seed-slug>` and `/terms` to the URL list in lighthouserc.json (SC-003)
- [X] T108 [P] Add the new routes (`/topic/[slug]`, `/tag/[slug]`, `/author/[slug]`, `/terms`, and while the flag is on `/sign-in` and `/account`) to scripts/ci/check-bundle-size.mjs, keeping the 25 KB app-JS gate (SC-004)
- [X] T109 [P] Create scripts/ci/check-launch.sh. It fails while `SITE.termsDraft` is true or `SITE.privacyContactEmail` ends in `.example`. Run it only in the production job of .github/workflows/deploy.yml (research R-33)
- [X] T110 [P] Add a no-JS project, or no-JS specs, in tests/e2e/ covering Highlights, sort, the author filter, Load more and every new form (SC-006)
- [X] T111 [P] Update README.md (new pages, operator scripts, the flag) and docs/operations.md (handling tips: `tips:list`, `tips:mark`, `tips:delete`; `settings:set`; topic key stories; author role and joined year)
- [X] T112 Release A gate: run `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run test:e2e`, `npm run build`, `node scripts/ci/check-bundle-size.mjs` and `npm run lhci` with the flag off, and fix any failure
- [X] T113 Release A gate: run quickstart.md section 1 (A1–A13) manually at 375px and 1280px and record the results in the PR
- [ ] T114 Release A gate: do the SC-001 side-by-side review of the Home, Article, Category, Topic, Tag and Author screens against the design canvas. List any differences in the PR for the design owner's sign-off
- [X] T115 Release B gate: with `FEATURE_READER_ACCOUNTS=true` and `EMAIL_TRANSPORT=outbox`, run the full CI suite plus quickstart.md section 2 (B1–B11), and confirm tests/e2e/leakage.spec.ts passes (SC-009)
- [X] T116 Release B gate: run `/security-review` on the Release B diff (auth services, route handlers, proxy changes) and resolve the findings before turning the flag on in staging
- [X] T117 Mark spec checklist items and the plan's Release A and B status in specs/002-site-redesign/plan.md "Delivery Order" when each release merges

---

## Dependencies and Execution Order

### Phase dependencies

- **Setup (Phase 1)** comes first. T001 blocks T092 only.
- **Foundational (Phase 2)** depends on Setup and blocks every story. Within it:
  - T007–T009 come before T010, and T010 before T011 and T012.
  - T013 comes before any tips work (T052).
  - T018 comes before T019, and T019 before T020.
- **US7 (Phase 3)** depends on Phase 2. It should land first because every other page renders inside it, though US1–US6 can technically start in parallel.
- **US1 (Phase 4)**, **US2 (Phase 5)** and **US3 (Phase 6)** each depend only on Phase 2 (and US7 for the frame).
- **US4 (Phase 7)** and **US6 (Phase 9)** reuse `TipPanel`, so they depend on US3's T051–T054. US5 doesn't.
- **US5 (Phase 8)** depends only on Phase 2.
- **US8 (Phase 10)** depends on Phase 2 and on the slots left by T027, T046, T063 and T078. It should start only after the Release A gate (T112–T114).
- **Polish (Phase 11)**: T107–T111 can run alongside the stories they cover. T112–T114 gate Release A, and T115–T116 gate Release B.

### User story dependencies (summary)

```text
Setup → Foundational ─┬─ US7 ─┐
                      ├─ US1 ─┤
                      ├─ US2 ─┤
                      ├─ US3 ─┼─ US4 (TipPanel)
                      │       └─ US6 (TipPanel)
                      ├─ US5
                      └──────────── Release A gate (T112–T114) ── US8 ── Release B gate (T115–T116)
```

### Within each story

Tests are written first and should fail, then queries, then services, then actions and handlers, then components, then pages, then the sitemap and docs.

---

## Parallel Examples

**Phase 2**:

```text
T008 settings.ts | T009 tips.ts            (after T007 starts, separate files)
T014 listing.ts | T015 settings queries | T017 posts queries | T021 jsonld | T022 metadata
T023 card variants | T024 SortControl | T025 ArchiveHeader
```

**US1**:

```text
T032 homepage.test.ts | T033 home.spec.ts
T036 Ticker | T037 TopGrid | T038 Highlights | T039 Community/TagCloud/HotTopics   (then T040 page)
```

**US3**:

```text
T048 tips.test.ts | T049 tips.spec.ts | T050 category.spec.ts
T051 tips queries | T054 TipPanel | T058 tips scripts
```

**US4 / US5 / US6** can proceed in parallel once US3's TipPanel (T054) exists:

```text
US4: T062 → T063 | US5: T068 → T069/T070/T071 → T072 | US6: T076/T077 → T078
```

**US8**:

```text
T083 | T084 | T085 | T086 | T087 | T088 | T089        (tests)
T090 | T091 | T092 | T094                            (libs, integrations, queries)
T097 | T098                                          (after T093/T095)
```

---

## Implementation Strategy

### MVP first (US7 + US1)

1. Phase 1 Setup, then Phase 2 Foundational.
2. US7 (new frame and Terms), then US1 (homepage).
3. **Stop and validate**: quickstart A1–A4, A12, the existing E2E suites. This is the smallest shippable slice: the new design's front door.

### Incremental delivery (Release A)

3. US2 article → US3 category and tips → US4 topic → US5 tag → US6 author. Each is independently testable and demoable.
4. Release A gate (T112–T114). Merge to `main` with `FEATURE_READER_ACCOUNTS=false`.

### Release B

5. US8 (Phase 10) on the same branch, or a follow-up branch from `main`.
6. Release B gate (T115–T116). Set up Postmark, Google and Apple (docs/operations.md). Flag on in staging, then production. Before production launch, the reviewed Terms text replaces the placeholder (T109 enforces this).

---

## Notes

- [P] tasks touch different files and don't depend on incomplete tasks.
- Every constrained field cites `data-model.md` and its `table.column`. Constraints are restated only where a task narrows them (for example `tips.source` to a same-origin path in T052).
- Commit after each task or logical group. Keep each release's CI green.

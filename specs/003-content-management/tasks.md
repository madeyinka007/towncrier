---

description: "Task list for feature 003: content management route, new categories and homepage sections"
---

# Tasks: Content Management Route, New Categories and Homepage Sections

**Input**: Design documents from `/specs/003-content-management/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Tests**: Included. Constitution Principle IX (Verified Before Merged) and spec SC-002 require automated tests. Within each story, write tests first and confirm they fail before implementing.

**Organization**: Tasks are grouped by user story so each story can be implemented, tested and delivered on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: The user story the task belongs to (US1–US7 in spec.md)
- Paths are from the repository root (single Next.js project, plan.md § Project Structure)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Configuration and CI wiring every story relies on.

- [X] T001 Add `FEATURE_MANAGE_ROUTE` (boolean, default false) to `serverEnvSchema`, with a refinement that rejects it when `SITE_ENV=production` (message: "must be false in production") in src/config/env.ts; document it in .env.example (contracts/config.md, research R-02)
- [X] T002 [P] Add `manageRouteEnabled()` to src/config/features.ts, the only reader of `FEATURE_MANAGE_ROUTE` (research R-01)
- [X] T003 [P] Add rate-limit actions `manage_write` (60/60 s) and `manage_upload` (20/1 h) to src/config/rate-limits.ts (contracts/config.md)
- [X] T004 [P] Unit tests for the T001 refinement (production + flag rejected; staging + flag accepted; default false) in src/config/env.test.ts
- [X] T005 Add the CI step "Manage route E2E (feature 003, flag on, fake uploads)" to .github/workflows/ci.yml. It builds with `FEATURE_MANAGE_ROUTE=true IMAGE_UPLOAD_TRANSPORT=fake` and runs `tests/e2e/manage.spec.ts` (chromium), modelled on the feature 002 reader-accounts step

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Schema, change log, route guard and the shared form shell. No user story can start until this phase is done.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Schema and migration

- [X] T006 Add table `content_changes` to src/server/db/schema/ops.ts with columns, CHECK lists and indexes exactly as in data-model.md `content_changes.id`, `content_changes.source`, `content_changes.entity`, `content_changes.entity_id`, `content_changes.action`, `content_changes.summary`, `content_changes.ip_hash`, `content_changes.created_at`
- [X] T007 [P] Add table `term_redirects` to src/server/db/schema/content.ts per data-model.md `term_redirects.kind`, `term_redirects.from_slug`, `term_redirects.to_slug`, `term_redirects.created_at` (PK, `(kind, to_slug)` index, slug-format checks, `from_slug <> to_slug`)
- [X] T008 [P] Add `updatedAt()` columns per data-model.md `tags.updated_at` and `topics.updated_at` in src/server/db/schema/content.ts, and `pictureNewsCategoryId` per data-model.md `site_settings.picture_news_category_id` (FK `ON DELETE SET NULL`) in src/server/db/schema/settings.ts
- [X] T009 Generate migration drizzle/0008_content_management.sql (`npx drizzle-kit generate --name content_management`), check it is forward-only with defaults for the new NOT NULL columns, and update drizzle/meta (depends on T006–T008)

### Change log and change context

- [X] T010 Create src/server/queries/changes.ts with `insertChange(row, executor)` and `listChanges({ entity?, entityId?, limit })`. `insertChange` validates data-model.md `content_changes.summary` (≤ 500 chars, truncated with "…") and requires `content_changes.ip_hash` to be null when `content_changes.source = 'script'`
- [X] T011 Add the `ChangeContext { source: "manage" | "script"; ipHash: string | null; expectedUpdatedAt?: Date }` type and `recordChange(ctx, entity, entityId, action, summary, executor)` helper in src/server/services/changes.ts, used by every service write in the same transaction (research R-05, R-06)
- [X] T012 [P] Add deletion of data-model.md `content_changes.created_at` older than 180 days to src/server/queries/maintenance.ts and the `prune` summary in scripts/prune.ts

### Route guard

- [X] T013 Create src/server/actions/manage/guard.ts with `assertManageEnabled()` (not found when off), `assertSameOrigin(headers)` (rejects a missing or mismatched `Origin` versus `NEXT_PUBLIC_SITE_URL`; logs `manage.origin_rejected`), `manageIpHash()` (uses `ipHashFrom` with `TRUSTED_PROXY_HOPS`), `checkManageLimit(kind)`, and the `ActionState` type from contracts/server-actions.md (research R-01, R-04)
- [X] T014 [P] Unit tests for `assertSameOrigin` (same origin passes; missing, different host, scheme or port fail) in src/lib/same-origin.test.ts
- [X] T015 In src/proxy.ts, rewrite `/manage` and `/manage/**` to the not-found page when `manageRouteEnabled()` is false. When true, add `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow` to the response (contracts/routes.md). Extend src/proxy.test.ts
- [X] T016 Create src/app/manage/layout.tsx: `await connection()` **then** check `manageRouteEnabled()` → `notFound()`; `robots: { index: false, follow: false }` metadata; a plain token-styled shell with links to Posts, Categories, Tags, Topics, Authors, Comments, Images and Changes. Create src/app/manage/page.tsx with counts of drafts, scheduled posts and pending comments from new `countManageOverview()` in src/server/queries/manage.ts
- [X] T017 [P] Add `Disallow: /manage` to the production rules in src/app/robots.ts and extend src/app/robots.test.ts (research R-13)
- [X] T018 [P] Create src/components/manage/ActionForm.tsx (Client Component): wraps `useActionState`, re-fills fields from `state.values`, shows field errors next to inputs and `_form` errors at the top, and shows a conflict banner ("This item changed since you opened it. Reload to see the latest version.") when `state.conflict`; plus `SavedNotice` for `?saved=1` (research R-03)
- [X] T019 Flag-off sweep test tests/e2e/manage-off.spec.ts. Every path in contracts/routes.md `/manage` table (with a random UUID for `[id]`) answers 404, and a POST carrying a manage Server Action ID answers 404 with no new `content_changes` row (SC-002, quickstart Q-02)
- [X] T020 [P] Add a production check to the `production` job in .github/workflows/deploy.yml before migrating: `aws amplify get-branch --branch-name production`. It fails with the contracts/config.md message when `FEATURE_MANAGE_ROUTE` is `true`. Add `amplify:GetBranch` to the IAM policy in docs/operations.md (research R-02)

**Checkpoint**: The migration applies, `/manage` returns 404 with the flag off and shows the shell with it on, and the change log can be written. User stories can start.

---

## Phase 3: User Story 1 - New section structure (Priority: P1) 🎯 MVP

**Goal**: Eight sections, with Politics, Leadership, Policies, Opinion and Editorial in the navigation. Branding is hidden, not deleted.

**Independent Test**: quickstart Q-01. Navigation order on `/`; all eight `/category/*` pages answer 200; re-seeding an older database hides Branding without deleting it.

### Tests for User Story 1

- [X] T021 [P] [US1] Integration test in tests/integration/seed-sections.test.ts: after `seed`, categories match data-model.md § Seed (names, slugs, `in_nav`, `nav_order`). Running it twice is idempotent. A pre-existing `branding` row ends with `in_nav = false` and its posts intact
- [X] T022 [P] [US1] Update tests/e2e/layout.spec.ts: the main navigation lists exactly Politics, Leadership, Policies, Opinion, Editorial in order. Update tests/e2e/seed-data.ts constants for the new sections

### Implementation for User Story 1

- [X] T023 [US1] Update src/server/db/seed.ts per data-model.md § Seed:
  - upsert the eight categories with `in_nav`/`nav_order`;
  - set `in_nav = false` on an existing `branding` row and never delete it;
  - set `community_category_id` to Community;
  - move the Branding sample posts to Opinion and Editorial;
  - add sample posts for Opinion, Editorial and Business.

  Production seeding stays limited to categories and settings (§6.6)
- [X] T024 [P] [US1] Extend the pattern in scripts/ci/check-category-literals.sh with `opinion|community|editorial|gallery`, then fix any matches in src/app, src/components and src/server/services (Principle III)
- [X] T025 [US1] Run the seed against a database seeded with the feature 002 data. Confirm Q-01 and that the Community block still renders. Update tests/e2e/home.spec.ts expectations that named Branding

**Checkpoint**: US1 is shippable alone. Readers see the new navigation and section pages.

---

## Phase 4: User Story 2 - Manage posts from a web route (Priority: P1)

**Goal**: Create, edit, publish, schedule, unpublish, archive, restore and feature posts from `/manage/posts`, with conflict detection and a change log.

**Independent Test**: quickstart Q-04, using an existing image `public_id` for the featured image (uploads arrive in US4).

### Tests for User Story 2

- [X] T026 [P] [US2] Integration tests in tests/integration/manage-posts.test.ts:
  - `savePostContent` creates a draft and updates by id;
  - a stale data-model.md `Any edit.version` raises `ConflictError`;
  - each transition writes exactly one `content_changes` row;
  - a forced rollback leaves no row;
  - `publishPost` with missing fields returns the names from `missingForPublish`;
  - a future `publishAt` stays non-public until due
- [X] T027 [P] [US2] E2E tests in tests/e2e/manage.spec.ts (posts section):
  - create a draft;
  - publish and see it on `/` and its section page;
  - publish refused when the excerpt is empty;
  - the two-tab conflict keeps typed values;
  - schedule;
  - archive → 410;
  - `/manage/changes` lists the steps;
  - axe has no serious violations

### Implementation for User Story 2

- [X] T028 [US2] Refactor src/server/services/publishing.ts:
  - extract `savePostContent(input, ctx: ChangeContext)` from `importPost`, applying the data-model.md `Post` field rules via the existing `postFrontMatter`/`publishablePostSchema`;
  - support update by `id` with `WHERE updated_at = ctx.expectedUpdatedAt`, where zero rows raises `ConflictError` (data-model.md `Any edit.version`);
  - set `updated_at = now()` on every write;
  - call `recordChange` in the transaction.

  `importPost` becomes a thin wrapper with `source: "script"`
- [X] T029 [US2] Add an optional `ctx: ChangeContext` to `publishPost`, `unpublishPost`, `archivePost`, `restorePost` and `setFeatured` in src/server/services/publishing.ts. Apply the `expectedUpdatedAt` check when given, and write the `publish`/`schedule`/`unpublish`/`archive`/`restore`/`feature`/`unfeature` rows (data-model.md `content_changes.action`)
- [X] T030 [P] [US2] Update scripts/post-import.ts, post-publish.ts, post-unpublish.ts, post-archive.ts, post-restore.ts and post-feature.ts to pass `{ source: "script", ipHash: null }`. Flags and output are unchanged (contracts/config.md)
- [X] T031 [P] [US2] Add post queries to src/server/queries/manage.ts:
  - `listManagePosts({ status, q, page })`, 25 per page, with a derived status where "Scheduled" means published with a future `published_at`;
  - `getManagePost(id)`, with tags, topics and `updated_at`;
  - `listCategoryOptions()` and `listAuthorOptions()` for selects
- [X] T032 [US2] Create src/server/actions/manage/posts.ts with `savePost`, `publishPost`, `unpublishPost`, `archivePost` (requires `confirm=archive`), `restorePost`, `setPostFeatured` and `changePostSlug`. Each follows the common steps in contracts/server-actions.md (guard → origin → `manage_write` limit → Zod → service → `updateTag` per outcome tag → redirect `?saved=1`). For now `savePost` accepts an existing image `public_id` text field plus `imageAlt` (data-model.md `Upload.alt`)
- [X] T033 [US2] Create the pages src/app/manage/posts/page.tsx (list with status filter, title search, pagination), src/app/manage/posts/new/page.tsx and src/app/manage/posts/[id]/page.tsx:
  - an `ActionForm` post form with every field in contracts/server-actions.md `savePost`;
  - a status panel with Publish/Schedule (datetime), Unpublish, Archive and Restore;
  - a Featured toggle;
  - a slug panel;
  - a link to the public article when public;
  - 404 for an unknown or malformed id
- [X] T034 [P] [US2] Create src/app/manage/changes/page.tsx: the 100 most recent `content_changes` rows, plus `?entity=&id=` for one item's history, via `listChanges`
- [X] T035 [US2] Make sure every save calls `updateTag` for `posts`, `trending`, `post:{id}`, `category:{id}`, `author:{id}`, `tag:{id}` and `topic:{id}` as returned by `tagsFor`. Confirm in the E2E test (T027) that the public page shows the change within 1 minute (FR-015, SC-003)

**Checkpoint**: US1 + US2 make a usable newsroom tool on staging. Images are referenced by existing ID until US4.

---

## Phase 5: User Story 3 - Manage sections, tags, topics and authors (Priority: P2)

**Goal**: Section, tag, topic and author management with navigation ordering, tag merge, redirects for old slugs, and comment moderation. The operator scripts share the same services.

**Independent Test**: quickstart Q-05.

### Tests for User Story 3

- [X] T036 [P] [US3] Integration tests in tests/integration/taxonomy.test.ts:
  - category create/rename/reorder;
  - delete refused with the post count;
  - duplicate names refused case-insensitively;
  - tag merge moves `post_tags`, deletes the source and writes redirects;
  - a stale `version` raises `ConflictError` for categories, tags, topics and authors;
  - every write records a `content_changes` row
- [X] T037 [P] [US3] Integration tests in tests/integration/term-redirects.test.ts:
  - rename X→Y then Y→Z leaves one hop (X→Z);
  - a live slug is never redirected;
  - deleting a term deletes the redirects that point at it;
  - the route gate answers 308 with `?page` and `?sort` kept
- [X] T038 [P] [US3] E2E tests in tests/e2e/manage.spec.ts (taxonomy section):
  - reorder the navigation and see it on `/`;
  - delete a category with posts → refused;
  - merge tag A into B → `/tag/a` answers 308 to `/tag/b`;
  - approve a pending comment → it shows on the article

### Implementation for User Story 3

- [X] T039 [P] [US3] Create src/server/services/taxonomy-schemas.ts with the shared Zod schemas, citing data-model.md:
  - `Category.name`, `Category.slug`, `Category.description`, `Category.navOrder`, `Category.inNav`, `Category.seoTitle`, `Category.seoDescription`;
  - `Tag.name`;
  - `Topic.name`, `Topic.description`, `Topic.isFeatured`, `Topic.keyPostSlug`;
  - `Author.name`, `Author.slug`, `Author.role`, `Author.bio`, `Author.joinedYear`.

  Move these out of the four upsert scripts (research R-06)
- [X] T040 [P] [US3] Create src/server/queries/term-redirects.ts with `writeRename(kind, from, to, executor)` (insert, re-point and clear-live per data-model.md `term_redirects.from_slug` / `term_redirects.to_slug` rules), `deleteRedirectsTo(kind, slug, executor)` and `findTermRedirect(kind, slug)`
- [X] T041 [US3] Create src/server/services/taxonomy.ts with:
  - `saveCategory`, `reorderNavigation` (all or nothing), `deleteCategory` (refused with the count when it has posts);
  - `saveTag`, `mergeTags`, `deleteTag`;
  - `saveTopic`, `deleteTopic`;
  - `saveAuthor`.

  Each validates with T039, checks `expectedUpdatedAt` (data-model.md `Any edit.version`), sets `updated_at`, writes redirects on slug changes (T040), records the change (T011) and returns `Outcome.tags` (depends on T039, T040)
- [X] T042 [US3] Rewrite scripts/category-upsert.ts, tag-upsert.ts, topic-upsert.ts and author-upsert.ts to call src/server/services/taxonomy.ts with `{ source: "script" }` and an optional `--version`. Usage and output are unchanged; run each with `--help` and a sample upsert
- [X] T043 [US3] Extend src/server/services/route-gate.ts and src/proxy.ts. When a category, tag, topic or author slug is unknown, look up `findTermRedirect` and answer 308 to the current slug, keeping `?page` and `?sort` (research R-10, contracts/routes.md)
- [X] T044 [P] [US3] Add queries to src/server/queries/manage.ts for categories with post counts, tags with counts (`?q=`, 50 per page), topics and authors (list and detail, including `updated_at`)
- [X] T045 [US3] Create src/server/actions/manage/taxonomy.ts with `saveCategory`, `reorderNavigation`, `deleteCategory`, `saveTag`, `mergeTags`, `deleteTag`, `saveTopic`, `deleteTopic` and `saveAuthor` per contracts/server-actions.md. Destructive actions require their `confirm` field
- [X] T046 [US3] Create the pages src/app/manage/categories/{page,new/page,[id]/page}.tsx (the list has an order form), src/app/manage/tags/{page,new/page,[id]/page}.tsx (the detail page has a merge form), src/app/manage/topics/{page,new/page,[id]/page}.tsx (featured flag, key-story slug) and src/app/manage/authors/{page,new/page,[id]/page}.tsx, all using `ActionForm`
- [X] T047 [P] [US3] Comment moderation:
  - add `moderateComment` to src/server/actions/manage/comments.ts, calling the existing `moderate()` in src/server/services/comments.ts with a `ChangeContext` (it writes the `moderate` row);
  - create src/app/manage/comments/page.tsx: pending first, oldest first, `?status=` filter, Approve/Reject/Spam buttons (FR-014)

**Checkpoint**: Editors manage the whole site structure without scripts. Old addresses redirect.

---

## Phase 6: User Story 4 - Upload images to the image library (Priority: P2)

**Goal**: Image uploads from the post, category and author forms and from `/manage/images`, sent to Cloudinary with a signed request through the app's own server. Files over 4 MB are shrunk in the browser first.

**Independent Test**: quickstart Q-06 (and Q-07 on staging).

### Tests for User Story 4

- [X] T048 [P] [US4] Unit tests in src/lib/image-format.test.ts: JPEG, PNG, WebP and AVIF signatures are detected. Text, HTML, GIF, SVG, PDF, a renamed `.jpg` text file, and empty or truncated input are rejected
- [X] T049 [P] [US4] Unit tests in src/config/env.test.ts: `IMAGE_UPLOAD_TRANSPORT=fake` is rejected when `SITE_ENV=production`; the default is `cloudinary`
- [X] T050 [P] [US4] E2E tests in tests/e2e/manage.spec.ts (uploads, fake transport):
  - a post featured image upload, publish, and the article shows the image;
  - a renamed `.txt` is refused;
  - a 12 MB PNG is refused for size;
  - an upload error keeps the other typed fields;
  - a `/manage/images` body image snippet renders as a figure;
  - an orphan is listed, then deleted

### Implementation for User Story 4

- [X] T051 [P] [US4] Create src/lib/image-format.ts `detectImageFormat(bytes: Uint8Array)` → `"jpg" | "png" | "webp" | "avif" | null` from the first bytes (research R-08). It enforces data-model.md `Upload.file` (format part)
- [X] T052 [P] [US4] Add `IMAGE_UPLOAD_TRANSPORT` (`cloudinary` | `fake`, default `cloudinary`, refinement rejecting `fake` in production) to src/config/env.ts and .env.example (contracts/config.md)
- [X] T053 [US4] Extend src/server/integrations/cloudinary.ts:
  - `uploadImageBuffer(bytes, { hint? })`: a signed `upload_stream` into `towncrier/{SITE_ENV}/` with `allowed_formats`, `overwrite: false` and a 10 s timeout. It checks data-model.md `Upload.file` (≤ 10 MB and `detectImageFormat`) before any network call;
  - `destroyImage(publicId)`;
  - the `fake` transport: no network call, returns `towncrier/{env}/fake-<sha256 prefix>`.

  The SDK is still imported only here (§4.6)
- [X] T054 [US4] Add the flag-dependent body limits to next.config.ts: `experimental.serverActions.bodySizeLimit` and `experimental.proxyClientMaxBodySize` are `"11mb"` only when `process.env.FEATURE_MANAGE_ROUTE === "true"` at build time; otherwise the defaults (research R-09)
- [X] T055 [P] [US4] Create src/components/manage/ImageField.tsx (Client Component):
  - a file input with an accept list for JPG, PNG, WebP and AVIF;
  - a preview;
  - an alt-text input enforcing data-model.md `Upload.alt`;
  - for a file over 4 MB, resize in the browser (`createImageBitmap` and canvas, long edge ≤ 3200 px, JPEG quality 0.9, or WebP for PNG with transparency) and replace the input's file via `DataTransfer` before submit;
  - a visible note that files over 4 MB need JavaScript (research R-09)
- [X] T056 [US4] Create src/server/services/images.ts with:
  - `uploadForBody(bytes, alt, ctx)`, which records an `upload` change with `entity_id` = `public_id` (data-model.md `content_changes.entity_id`) and returns the `![alt](cloudinary:public_id)` snippet;
  - `listOrphanImages()`: uploads not referenced by any post featured or OG image, category OG image, author avatar or post body;
  - `deleteOrphan(publicId, ctx)`, refused if the image is now referenced
- [X] T057 [US4] Wire file fields into src/server/actions/manage/posts.ts (`savePost` `image`), src/server/actions/manage/taxonomy.ts (`saveCategory` `ogImage`, `saveAuthor` `photo`) and new src/server/actions/manage/images.ts (`uploadBodyImage`, `deleteOrphanImage`):
  - use the `manage_upload` limit;
  - upload before the save transaction;
  - on upload failure return the contracts/server-actions.md error with `values` kept;
  - require alt text where the image is shown to readers;
  - record the `upload` change
- [X] T058 [US4] Replace the `public_id` text inputs with `ImageField` in the post, category and author forms (T033, T046). Create src/app/manage/images/page.tsx with the body-image upload form (showing the snippet to copy) and the orphan list with Delete

**Checkpoint**: The complete editor workflow runs without a terminal (SC-001).

---

## Phase 7: User Story 5 - Homepage first layer shows the latest featured post (Priority: P2)

**Goal**: The lead is the newest featured post (fallback: newest post). The side cards and short list are the newest stories, excluding the lead (clarification Q2).

**Independent Test**: Mark an older post as featured; it becomes the lead, and the side cards are the newest stories.

### Tests for User Story 5

- [X] T059 [P] [US5] Unit tests in src/server/services/homepage.test.ts:
  - the lead is the newest featured post;
  - with no featured posts, the lead is the newest post;
  - side cards are the newest posts excluding the lead, even when other featured posts exist;
  - no post repeats within the first layer

### Implementation for User Story 5

- [X] T060 [US5] In src/server/services/homepage.ts `assembleHomepage`, take `sideCards` from `newest` only, excluding the lead (research R-12). Keep `findFeaturedPosts` only for the lead, and lower its fetch limit to 1 once Picture News (US7) no longer uses featured posts
- [X] T061 [P] [US5] Update tests/e2e/home.spec.ts first-layer expectations: the lead matches the newest seeded featured post, and the side cards match the newest stories

**Checkpoint**: The top of the homepage follows the Featured flag editors set in US2.

---

## Phase 8: User Story 6 - Trending this week shows the most viewed posts (Priority: P3)

**Goal**: Ranked by views in the last 7 days, ties broken by newest, hidden when empty.

**Independent Test**: quickstart Q-08 step 2.

### Tests for User Story 6

- [X] T062 [P] [US6] Integration tests in tests/integration/homepage-sections.test.ts (trending part):
  - order by 7-day views;
  - equal counts are ordered by newest `published_at`;
  - views older than 7 days are ignored;
  - no recent views returns an empty list

### Implementation for User Story 6

- [X] T063 [US6] Add `desc(posts.publishedAt)` as the second sort key after the view count in `findTrendingPosts` in src/server/queries/posts.ts
- [X] T064 [US6] In src/app/page.tsx, don't render the "Trending this week" section (heading and tiles) when `trending` is empty. Add an E2E check in tests/e2e/home.spec.ts against a database with no view events

**Checkpoint**: Trending behaves predictably in empty and tie cases.

---

## Phase 9: User Story 7 - Picture News (Priority: P3)

**Goal**: "Highlights" becomes "Picture News", showing up to 10 newest posts from the settings-chosen category (Gallery by seed), hidden when empty.

**Independent Test**: quickstart Q-08 step 3.

### Tests for User Story 7

- [X] T065 [P] [US7] Integration tests in tests/integration/homepage-sections.test.ts (Picture News part):
  - 12 Gallery posts give 10, newest first;
  - 3 give 3;
  - none, or an unset data-model.md `site_settings.picture_news_category_id`, hides it;
  - posts that are featured or trending still appear (no de-duplication)
- [X] T066 [P] [US7] Update tests/e2e/home.spec.ts and tests/e2e/no-js.spec.ts:
  - the "Picture News" heading and the controls' accessible name;
  - 10 items;
  - "Highlights" appears nowhere on the page;
  - the no-JS anchor links still work

### Implementation for User Story 7

- [X] T067 [US7] Read data-model.md `site_settings.picture_news_category_id` in `findSiteSettings()` in src/server/queries/settings.ts. Add `--picture-news-category <slug|none>` to scripts/settings-set.ts (contracts/config.md), and set it to Gallery in src/server/db/seed.ts with 12 sample Gallery posts (research R-11)
- [X] T068 [US7] In src/server/services/homepage.ts, replace `highlights` with `pictureNews: { name, slug, posts } | null`, fetched with `findLatestPosts(10)` filtered to the setting's category, and cache-tagged `settings`, `posts` and `category:{id}`. Remove the featured-post highlights logic and `HIGHLIGHTS_MAX`
- [X] T069 [US7] Rename src/components/home/HighlightSlider.tsx, HighlightSliderControls.tsx and LazyHighlightSliderControls.tsx to PictureNews*.tsx. The heading becomes "Picture News" and the controls' `aria-label` becomes "Picture News. Use the arrow keys to move between stories." Update src/app/page.tsx to render it only when `pictureNews` is non-null (FR-025, FR-026)

**Checkpoint**: All seven stories are done.

---

## Phase 10: Polish & Cross-Cutting Concerns

- [X] T070 [P] In scripts/ci/check-bundle-size.mjs, fail if any public route's first-load chunks include a module from src/app/manage or src/components/manage (SC-007, research R-14)
- [X] T071 [P] Add to docs/operations.md a new "Management route (feature 003)" section covering:
  - enabling it on Amplify `main` (`FEATURE_MANAGE_ROUTE=true`, then **Run job**);
  - the recommended Amplify branch password;
  - the open-access risk;
  - why production refuses it;
  - the IAM `amplify:GetBranch` permission;
  - the 4 MB note for uploads without JavaScript;
  - `settings:set --picture-news-category`.

  Also update README.md: content management, and the sections list
- [X] T072 [P] Make sure every `/manage` Server Action logs one `manage.<action>` line (entity, id, outcome, `ip_hash`) and never field values or Cloudinary responses, via src/lib/logger.ts (contracts/server-actions.md § Logging)
- [X] T073 Run the full gate locally: `npm run lint`, `format:check`, the CI guard scripts, `typecheck`, `test` with coverage, `test:integration`, a flag-off full E2E (including manage-off), a flag-on `manage.spec.ts` with `IMAGE_UPLOAD_TRANSPORT=fake`, the bundle check and Lighthouse. Fix anything that fails
- [ ] T074 Run quickstart.md Q-01 to Q-09 locally. On staging (route enabled on the Amplify `main` branch), run Q-04, Q-06 step 3 and Q-07 with a real 9 MB photo and real Cloudinary keys. Record the results in specs/003-content-management/quickstart.md

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: none.
- **Foundational (Phase 2)**: after Setup. Blocks every user story.
- **US1 (Phase 3)**: after Foundational. Its data is needed by US7's seed (Gallery).
- **US2 (Phase 4)**: after Foundational. Independent of US1 at the code level; its E2E test uses the US1 sections.
- **US3 (Phase 5)**: after Foundational. Its forms reuse `ActionForm` (T018).
- **US4 (Phase 6)**: after US2 (T032, T033) and US3 (T045, T046), because it adds file fields to their forms. T051–T056 can start right after Foundational.
- **US5 (Phase 7)**: after Foundational only.
- **US6 (Phase 8)**: after Foundational only.
- **US7 (Phase 9)**: after US1 (Gallery is seeded); T060's featured-limit change depends on T068.
- **Polish (Phase 10)**: after the stories you're shipping.

### Story completion order (graph)

```text
Setup → Foundational ─┬─ US1 ──────────────┬─ US7
                      ├─ US2 ─┐            │
                      ├─ US3 ─┴─ US4       │
                      ├─ US5               │
                      └─ US6               │
                                Polish ◀───┘ (after all chosen stories)
```

### Within each story

Tests first (and failing) → schema or queries → services → actions → pages → wiring and E2E.

---

## Parallel Execution Examples

**Phase 2:**

```text
T007 term_redirects schema  |  T008 updated_at + picture_news columns  |  T012 prune  |  T014 guard tests  |  T017 robots  |  T018 ActionForm  |  T020 deploy check
```

**US2** (after T028–T029):

```text
T030 scripts pass ChangeContext  |  T031 manage post queries  |  T034 changes page
```

**US3:**

```text
T036 taxonomy tests  |  T037 redirect tests  |  T038 E2E  |  T039 schemas  |  T040 term-redirect queries  |  T044 manage queries  |  T047 comments
```

**US4:**

```text
T048 image-format tests  |  T049 env tests  |  T051 detectImageFormat  |  T052 env var  |  T055 ImageField
```

**Across stories (separate files):** US5 (homepage.ts side cards), US6 (posts.ts trending) and US3 can proceed together after Phase 2. US5 and US7 both edit homepage.ts, so do them in sequence.

---

## Implementation Strategy

### MVP first (US1 + US2)

1. Phases 1–2 (Setup, Foundational).
2. US1: the new sections and navigation are visible to readers. **Stop and validate Q-01.**
3. US2: the post management route (images referenced by ID). **Stop and validate Q-02 and Q-04.**
4. Enable on staging (`FEATURE_MANAGE_ROUTE=true` on Amplify `main`) and demo.

### Incremental delivery

5. US3: the site structure without scripts (Q-05).
6. US4: uploads (Q-06, then Q-07 on staging).
7. US5, US6 and US7: homepage layers (Q-08). These are small and independent, and can ship in one PR.
8. Polish: the bundle guard, docs and the full gate (Q-09). Production releases never enable the route.

### Notes

- Each story is a separate PR against `main` with green CI (§14.4).
- The flag stays off by default. Merging a story never exposes `/manage` until an operator enables it per environment.
- Commit after each task or logical group. Stop at any checkpoint to validate the story independently.

## Follow-up (owner request, 2026-12-09)

- [X] T075 [US2] Markdown editor for the post body in src/components/manage/MarkdownEditor.tsx: formatting toolbar (bold, italic, H2, H3, link, lists, quote, code) with Ctrl/⌘ B, I, K shortcuts; inline image upload to the image library (reuses `uploadBodyImageAction` and the >4 MB shrink); Preview rendered by the server with the article pipeline (src/server/actions/manage/preview.tsx). Bodies stay Markdown (constitution §7.3); no new dependencies (Principle X). E2E in tests/e2e/manage.spec.ts "post body editor"

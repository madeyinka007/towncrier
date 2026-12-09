# Research: Content Management Route, New Categories and Homepage Sections

**Feature**: 003-content-management | **Date**: 2026-12-09 | **Constitution**: v4.0.0

Each decision records what was chosen, why, and what else was considered. IDs are referenced from
[plan.md](./plan.md), [data-model.md](./data-model.md) and the contracts.

---

## R-01 Turning the route on and off

**Decision**: A server flag `FEATURE_MANAGE_ROUTE` (boolean, default `false`) in `src/config/env.ts`,
read only through `manageRouteEnabled()` in `src/config/features.ts`. It is checked in three places:

1. `src/proxy.ts` rewrites every `/manage` path to the 404 page while the flag is off (as it does
   for `/account` while reader accounts are off).
2. `src/app/manage/layout.tsx` calls `notFound()` when off. Every page reads the flag **after**
   `await connection()`, so a build-time prerender cannot bake in either state (the lesson from
   the feature 002 sign-in fix).
3. Every `/manage` Server Action starts with `assertManageEnabled()`, which throws a not-found
   error before reading input.

**Rationale**: §7.1 requires 404 and no change while off. Server Action IDs exist in every build,
so the proxy and layout alone are not enough. An action can be called by ID without visiting
the page, so each action must check the flag itself.

**Alternatives**: A build-time flag that leaves the route out of the build (Next has no supported
way to exclude an `app/` segment per environment). Checking only in the proxy (actions could
still be invoked by ID).

## R-02 Never in production

**Decision**: Two independent guards.

- **Runtime:** the `serverEnvSchema` refinement fails when `SITE_ENV=production` and
  `FEATURE_MANAGE_ROUTE=true`. The app then refuses to start, `/api/health` never reports the new
  version, and `amplify-release.sh` rolls back. This works for Docker too.
- **Deploy:** the production job in `deploy.yml` reads the Amplify `production` branch's
  variables (`aws amplify get-branch`) and fails before migrating if `FEATURE_MANAGE_ROUTE` is
  `true`. This adds `amplify:GetBranch` to the deploy role's policy (docs/operations.md).

**Rationale**: §7.1 and §14.5 say the production deploy MUST refuse it. The deploy check fails
fast, before any migration. The runtime check still holds if someone changes the Amplify variable
by hand after a deploy.

**Alternatives**: Only `check-launch.sh`, which can't see Amplify variables. Only the runtime
check, which catches the problem only after a build and a failed health gate.

## R-03 Forms and Server Actions

**Decision**: Each `/manage` form is a small Client Component that uses `useActionState` and
posts to a Server Action in `src/server/actions/manage/*.ts`. Actions return
`{ ok, errors, values, conflict }`. Field values are sent back, so nothing typed is lost on a
validation or upload error (spec US4 scenario 4). Lists and detail pages are Server Components.
Successful saves redirect (Post/Redirect/Get) with a `?saved=1` notice.

**Rationale**: `useActionState` works before hydration (the form posts normally) and keeps entered
values with JavaScript. Principle I allows Client Components where there is interactivity. These
components live only under `src/components/manage/` and are imported only by `/manage` pages, so
public bundles don't change (§10.3).

**Alternatives**: Pure Server Component forms with redirect-only feedback, which lose typed values
on errors. A client-side data layer (SWR or React Query), rejected under Principle X.

## R-04 CSRF and origin

**Decision**: Rely on Next's Server Action Origin/Host check (§11.3), **plus**
`assertSameOrigin(headers)` in every manage action. It rejects a request whose `Origin` header is
missing or whose origin differs from `NEXT_PUBLIC_SITE_URL`.

**Rationale**: The Next docs for this version say that "a request that carries no `Origin` header
at all is allowed through with a warning rather than rejected". With no sign-in on the route, a
missing `Origin` must not be accepted for writes. Browsers send `Origin` on every POST, so
editors are unaffected.

**Alternatives**: CSRF tokens in forms. These are redundant with the Origin check and add state
with no session to bind them to.

## R-05 Rate limits and the change log

**Decision**:

- Two new rate-limit actions in `RATE_LIMITS`, keyed by `ip_hash`:
  - `manage_write`: 60 per minute;
  - `manage_upload`: 20 per hour.
- Every manage change writes one `content_changes` row **in the same transaction** as the change,
  with `source = 'manage'`.
- Operator scripts that go through the shared services write rows too, with `source = 'script'`
  and a null `ip_hash`.
- `prune` deletes rows older than 180 days.

**Rationale**: FR-007c, FR-017 and §7.1. Writing the row in the same transaction means a change
can't exist without its record. 180 days is more than the required 90 and leaves room for an
incident review.

**Alternatives**: Application logs only, which aren't queryable per item and are lost on log
rotation.

## R-06 One set of services for scripts and the route

**Decision**: Move each script's Zod schema and write logic into services, which both the scripts
and the manage actions call:

- `src/server/services/taxonomy.ts` covers categories, tags (including merge), topics and authors.
  The schemas go in `taxonomy-schemas.ts`.
- `publishing.ts` gains `savePostContent(input, ctx)`. The importer and the manage post form
  both build a `PostFrontMatter` and call it.
- The existing slug-based `publishPost`, `unpublishPost`, `archivePost`, `restorePost` and
  `setFeatured` are reused unchanged, except that they accept the change context.
- Comment moderation uses the existing `moderate()`.

Every service takes a `ChangeContext { source, ipHash, expectedUpdatedAt? }` and returns the
`Outcome { summary, tags }` shape it already uses.

**Rationale**: §7.1 v4 says both paths "MUST share the same service functions and Zod schemas".
Principle II also forbids duplicated rules.

**Alternatives**: Calling the scripts' query functions from actions (would duplicate validation).

## R-07 No silent overwrites

**Decision**: Optimistic concurrency based on `updated_at`.

- Each edit form carries the record's `updated_at` as a hidden `version` field.
- Services update with `WHERE id = $1 AND updated_at = $2`. Zero affected rows raise
  `ConflictError`, and the form shows "This item changed since you opened it. Reload to see the
  latest version" with the editor's values kept.
- `tags` and `topics` have no `updated_at` today, so migration 0008 adds it.

**Rationale**: FR-016, and §7.1 v4 ("refuse to overwrite a record changed since it was loaded").
`updated_at` already exists on posts, categories and authors.

**Alternatives**: A version integer column (a new column on five tables for the same effect).
Row locks across requests (impossible over HTTP).

## R-08 Uploading images

**Decision**:

- **Where the file goes:** the image field is part of the item's form (multipart). The action
  validates the file and uploads it with a new
  `uploadImageBuffer(bytes, { folder, hint })` in `src/server/integrations/cloudinary.ts`. It
  uses a signed `upload_stream` into `towncrier/{SITE_ENV}/` and keeps `allowed_formats` and
  `overwrite: false`. The item is saved only after the upload succeeds.
- **Validation:** the server checks the size (≤ 10 MB) and the **file's first bytes** (JPEG
  `FF D8 FF`; PNG signature; `RIFF….WEBP`; ISO-BMFF `ftypavif`/`ftypavis`). The file name and the
  browser-supplied type are not trusted. A small `detectImageFormat()` in `src/lib/` does this,
  so no new dependency is needed (Principle X).
- **Body images:** `/manage/images` has an upload form that returns the Markdown snippet to paste
  into a post body. It also lists uploads not used by any item (orphans, see the spec's edge
  cases), with a Delete action that calls a signed `destroy`.
- **Transport:** a new `IMAGE_UPLOAD_TRANSPORT = cloudinary | fake` (default `cloudinary`). The
  fake transport stores nothing and returns `towncrier/{env}/fake-<sha256 prefix>`. It is used
  only in CI and E2E, and the env refinement forbids `fake` when `SITE_ENV=production`. This is
  the same pattern as `EMAIL_TRANSPORT=outbox`.

**Rationale**: §11.6 v4 requires signed, server-side uploads; the browser never contacts
Cloudinary. Checking the first bytes stops a renamed executable or an HTML file from being
accepted as an image.

**Alternatives**: Signed direct-from-browser uploads to Cloudinary (forbidden by §11.6 v4). Adding
the `file-type` package (not justified for four formats).

## R-09 Request size limits (10 MB images)

**Decision**:

- **Next.js limits:** in `next.config.ts`, raise `experimental.serverActions.bodySizeLimit` and
  `experimental.proxyClientMaxBodySize` to `11mb` **only when `FEATURE_MANAGE_ROUTE=true` at
  build time**. Otherwise keep the defaults (1 MB and 10 MB). Production never has the flag, so
  its public actions keep the 1 MB limit.
- **Shrinking large files:** the image field's client component resizes a file **over 4 MB** in
  the browser before submitting. It uses `createImageBitmap` and a canvas, limits the long edge to
  3200 px, and saves JPEG at quality 0.9, or WebP for PNG files with transparency. Files of 4 MB or
  less are sent unchanged.
- **Without JavaScript:** a file over the host's request limit fails with the host's error.
  `/manage` says on the upload field that files over 4 MB need JavaScript.

**Rationale**:

- The server-action limit applies app-wide, so it is raised only where the route exists.
- AWS Amplify Hosting runs SSR on AWS Lambda. Its documentation lists a 5.72 MB **response**
  limit, and Lambda's synchronous payload limit (6 MB) is expected to cap **requests** too, so a
  10 MB upload is unlikely to reach the app on staging.
- Public images are delivered at most 1600 px wide (`deviceSizes`), so 3200 px loses nothing
  readers see.
- quickstart.md Q-07 checks a 9 MB photo on staging.

**Alternatives**:

- Chunked uploads through the server: Cloudinary's minimum chunk size is 5 MB, so a chunk plus
  its overhead exceeds the cap.
- Lowering the limit to 4 MB: rejects normal phone photos.
- Direct browser upload: forbidden by §11.6.

## R-10 Redirects for renamed and merged terms

**Decision**:

- **New table:** `term_redirects (kind, from_slug, to_slug)`, where `kind` is one of `category`,
  `tag`, `topic` or `author`.
- **When rows are written:** a rename or a tag merge writes a row for the old slug, and updates
  existing rows that pointed at the old slug so redirects never chain. Deleting a term deletes the
  redirects that point at it.
- **How they are served:** the route gate (`src/server/services/route-gate.ts`, used by the proxy)
  checks `term_redirects` when an archive slug is unknown and answers 308 to the new slug, keeping
  `?page`.

**Rationale**: Spec US3 scenario 3 and the edge cases say an old address redirects to the new
one. §9.5 requires stable URLs. Post slugs already have `slug_redirects`, which is unchanged.

**Alternatives**: Four nullable foreign-key columns (a check constraint and joins for no benefit).
Storing a target ID per kind (no single foreign key is possible).

## R-11 Sections: seed, navigation and Branding

**Decision**:

- **Seed:** `seed.ts` upserts the eight categories by slug. The navigation five (Politics,
  Leadership, Policies, Opinion, Editorial) get `nav_order` 1–5 and `in_nav = true`. Business,
  Community and Gallery get `in_nav = false` and `nav_order` 10, 11 and 12. If a `branding` row
  exists, the seed sets `in_nav = false` on it and never deletes it (FR-005).
- **Seeded settings:** `community_category_id` becomes Community and the new
  `picture_news_category_id` becomes Gallery.
- **Sample posts:** the Branding sample posts move to Opinion and Editorial. New sample posts are
  added for Gallery (12, to exercise the limit of 10), Opinion and Editorial.
- **Literal check:** `check-category-literals.sh` adds `opinion|community|editorial|gallery` to
  its pattern.

**Rationale**: Principle III (seed is the only place for literals) and §6.6 v4. Not deleting
Branding keeps existing posts reachable.

**Alternatives**: A data migration that renames Branding (puts literals in migrations, and an
operator may already have edited it).

## R-12 Homepage changes

**Decision**:

- **First layer:** `assembleHomepage` keeps the lead as the newest featured post (already the
  case). The side cards change from "featured, then newest" to **newest only**, excluding the
  lead (clarification Q2). The short list is unchanged.
- **Picture News:** the block takes the category from `site_settings.picture_news_category_id`,
  read data-driven like Community, never a literal. `findLatestPosts(10)` is filtered to that
  category, and the block is hidden when there are none.
  - `HighlightSlider` is renamed `PictureNews`, along with its heading, `aria-label` and the
    controls' accessible name.
  - The block is not de-duplicated against other layers.
  - `settings:set --picture-news-category <slug|none>` is added.
- **Trending:** `findTrendingPosts` orders by 7-day views descending, then `published_at`
  descending (the second key is new), and the heading and tiles are not rendered when the list is
  empty. The window and caching are unchanged (hourly `trending` profile).

**Rationale**: FR-023 to FR-026 and Principle III.

**Alternatives**: Picture News keyed by a category slug in config (violates Principle III).

## R-13 Search engines and caching

**Decision**:

- **Robots:** `robots.ts` adds `Disallow: /manage`, and the sitemap ignores it (it has no
  sitemap entries).
- **Page metadata:** `/manage/layout.tsx` sets `robots: { index: false, follow: false }`.
- **Headers:** the proxy adds `Cache-Control: private, no-store` and `X-Robots-Tag: noindex,
  nofollow` on `/manage` responses.
- **No caching:** manage pages call `connection()` and use no `"use cache"`.
- **No public links:** no public component links to `/manage`.

**Rationale**: FR-018 and §7.1 v4.

## R-14 Tests

**Decision**:

- **Unit:**
  - `detectImageFormat`;
  - the env refinements (production and manage, production and fake transport);
  - the taxonomy schemas;
  - `assembleHomepage` side cards and Picture News;
  - `assertSameOrigin`.
- **Integration (real Postgres):**
  - every taxonomy service, including a refused delete, tag merge with redirects and conflicts;
  - `savePostContent` conflict;
  - `content_changes` written in the same transaction (a rollback leaves no row);
  - trending ties and the empty case;
  - Picture News limit 10;
  - the term redirect route gate.
- **E2E, flag off (default CI run):** a sweep over every `/manage` path and every manage action ID
  returns 404 and changes nothing.
- **E2E, flag on (new CI step):** with `FEATURE_MANAGE_ROUTE=true` and
  `IMAGE_UPLOAD_TRANSPORT=fake`, cover:
  - create, upload and publish a post;
  - schedule;
  - archive;
  - concurrent-edit conflict;
  - reorder navigation;
  - merge tags and follow the redirect;
  - moderate a comment;
  - Picture News and navigation on the homepage.
- **Existing checks:** the Lighthouse and bundle checks keep their public route lists. A check
  confirms no `/manage` chunk is in any public route's first load.

**Rationale**: SC-002 needs a flag-off check of every management address. The flag-on suite runs
as its own CI step, like the reader-accounts step in feature 002.

## R-15 Route gate freshness (found during implementation)

**Decision**: The proxy's route-gate snapshot (article states, archive counts and redirects)
refreshes every **60 s**, down from 5 minutes, and at most every **10 s** when a URL is unknown,
down from 30 s.

**Rationale**: The gate decides 404, 410 and 308 before rendering (feature 001 R-17) and runs
in the proxy, outside the cache tags that `updateTag` expires. With a 5-minute snapshot, a post
archived or unpublished on `/manage` kept its old status for up to 5 minutes, which breaks FR-015
(public within 1 minute). The snapshot query is one indexed scan of slugs and states; at 10k
posts, refreshing every minute per instance is negligible.

**Alternatives**:
- Invalidating the proxy's snapshot from the action: the proxy may run in a separate module
  instance, so there is no reliable channel.
- Dropping the snapshot: adds one query per page view.

## R-16 Production use (constitution v5.0.0)

**Decision**: The owner chose to run `/manage` in production before editor sign-in exists
(2026-12-09). The R-02 guards are removed: the env refinement and the deploy-workflow check.
`IMAGE_UPLOAD_TRANSPORT=fake` is still refused in production.

**Accepted risk**: while the flag is on in production, anyone who reaches `/manage` can change
live content. The remaining safeguards are off by default, same-origin writes, rate limits,
stale-write refusal and the change log. Editor sign-in (a §15.1 amendment) is the deferred fix.

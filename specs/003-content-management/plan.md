# Implementation Plan: Content Management Route, New Categories and Homepage Sections

**Branch**: `003-content-management` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-content-management/spec.md`

## Summary

Editors get a `/manage` route for posts, sections, tags, topics, authors, comment moderation and
image uploads, so publishing no longer needs a terminal. Per constitution v4.0.0 §7.1:

- **No sign-in** (owner decision).
- **Off by default.** It is turned on per environment with `FEATURE_MANAGE_ROUTE`.
- **Refused in production** at runtime and at deploy.
- **Guarded:** rate-limited, same-origin only and recorded in a new `content_changes` table.
- **Shared code:** pages call Server Actions, which call the **same services and Zod schemas as
  the operator scripts**. Those are moved out of the scripts (research R-06).
- **Uploads:** images go to the app's server, are checked by their first bytes, and are uploaded
  to Cloudinary with a signed request. Files over 4 MB are shrunk in the browser first, to fit
  Amplify's request limit (R-08, R-09).

The site moves to eight sections, with Politics, Leadership, Policies, Opinion and Editorial in the
navigation (seed; Branding hidden, not deleted). The homepage:

- leads with the newest featured post, with the newest stories beside it;
- hides "Trending this week" when empty and breaks ties by newest;
- renames Highlights to **Picture News**, showing the 10 newest posts from a settings-chosen
  category (Gallery by seed).

## Technical Context

**Language/Version**: TypeScript 5 (`strict`) on Node.js 24 LTS. Unchanged.

**Primary Dependencies**: unchanged. These are Next.js 16.4.6 (`cacheComponents`, Server Actions,
`updateTag`), React 19.3 (`useActionState`), Tailwind CSS v4, Drizzle ORM 0.45 with `pg`, Zod 4 and
`cloudinary` 2.11. **No new dependencies**: image format detection and in-browser resizing are
hand-written (research R-08, R-09).

**Storage**: Neon PostgreSQL 18. Migration `0008_content_management` adds:

- `content_changes` and `term_redirects`;
- `updated_at` on `tags` and `topics`;
- `site_settings.picture_news_category_id`.

See [data-model.md](./data-model.md).

**Testing**:

- **Vitest:** unit tests, plus integration tests against the `towncrier_test` Postgres.
- **Playwright with axe:** a new flag-off sweep (`manage-off.spec.ts`) and a flag-on suite
  (`manage.spec.ts`) in its own CI step with fake uploads.
- **Lighthouse CI and the bundle check:** unchanged public route lists, plus a check that no
  `/manage` chunk reaches a public page (research R-14).

**Target Platform**: AWS Amplify Hosting (SSR) with Neon on staging (route on); production (route
never on); local Docker Compose. Evergreen desktop browsers for `/manage`.

**Project Type**: A single full-stack Next.js web application.

**Performance Goals**:

- **Public pages:** unchanged. LCP ≤ 2.5 s; Lighthouse ≥ 90 performance and ≥ 95 for the others;
  app JS ≤ 25 KB gzip per route; listing queries ≤ 50 ms p95 at 10k posts. The Picture News query
  uses the existing `posts_category_status_published_idx` index.
- **`/manage`:** exempt from the budgets (§10.3 v4). The target is pages in under 1 s on staging,
  and saves visible to readers within 1 minute (`updateTag`, SC-003).

**Constraints**:

- **Route control:** 404 when off, for pages *and* actions. Never on in production. Same-origin
  writes only. Rate limits of 60 changes per minute and 20 uploads per hour per `ip_hash`.
- **Data rules:**
  - no raw IPs stored;
  - no silent overwrites (`updated_at` check);
  - every change is logged in the same transaction;
  - no category literals outside the seed (the literal check is extended to the new slugs);
  - the browser never contacts Cloudinary;
  - 10 MB server limit, raised only in builds where the flag is on.

**Scale/Scope**:

- **Users and content:** fewer than 10 editors; up to 10k posts.
- **Spec:** 7 user stories, 29 functional requirements (FR-001–026 plus FR-007a–c), 7 success
  criteria.
- **Surface:** about 14 `/manage` pages and 19 Server Actions.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Rule | Status | How this plan complies |
|---|---|---|
| §1.2 / §1.3 scope | ✅ | `/manage/**` is listed in §1.2 v4. No sign-in, roles or reader uploads are added |
| I Server-first | ✅ | Lists and details are Server Components. Client Components only for `useActionState` forms and the image resizer, under `src/components/manage/` (R-03) |
| II Layers | ✅ | `app/manage` → `server/actions/manage` → `server/services` → `server/queries`. Pages never import the DB |
| III Data-driven | ✅ | The navigation comes from `categories`; Picture News and Community come from `site_settings`; literals only in the seed; CI check extended (R-11, R-12) |
| IV Design system | ✅ | `/manage` uses tokens and plain forms (allowed by IV v4). No public page reuses its patterns |
| V SEO | ✅ | Public SEO unchanged; `/manage` is noindex, robots-disallowed and absent from the sitemap; term redirects are 308 (R-10, R-13) |
| VI Anonymous by default | ✅ | No accounts. `ip_hash` only, never raw IPs. The change log holds no reader personal data |
| VII Untrusted input | ✅ | Zod on every field. Image format from the first bytes, not names. Markdown still sanitised at render |
| VIII Budgets | ✅ | Public budgets unchanged and checked; the larger body limit applies only to builds with the flag on (R-09) |
| IX Verified | ✅ | Unit, integration, both E2E suites and all §14.4 jobs (R-14) |
| X Simplicity | ✅ | No new dependencies, no admin framework, no client data layer |
| §6.1 Migrations | ✅ | One forward migration, generated by Drizzle and checked by `migration-check` |
| §7.1 v4 | ✅ | Flag, production refusal, Server Actions only, rate limits, `content_changes`, `updated_at` check, revalidation, `no-store` and noindex. Shared services and schemas (R-01–R-07) |
| §7.2 Publication | ✅ | Existing `publishPost` and `publishedPostsWhere()` are reused; scheduling unchanged |
| §11.3 CSRF | ✅ | Server Action Origin check, plus rejecting a missing `Origin` (R-04) |
| §11.4 Rate limiting | ✅ | Two new actions in `RATE_LIMITS` |
| §11.5 Secrets | ✅ | No new secrets; Cloudinary keys stay server-only |
| §11.6 v4 Cloudinary | ✅ | Signed server-side uploads, format and size limits, `towncrier/{env}/` folder, `public_id` only (R-08) |
| §14.5 CD v4 | ✅ | The production job checks the Amplify branch variable; the env refinement blocks startup (R-02) |
| §15 Constraints 1–10 | ✅ | No authentication added (1); no new infrastructure (2); one service per rule (3); no literals (4); no DB in presentation (5); no secrets client-side (6); Client Components justified (7); SEO server-rendered (8); `next/image` + Cloudinary (9); tokens only (10) |

**Result: PASS.** Nothing needs entering in Complexity Tracking.

**Post-design re-check (after Phase 1)**: PASS.

- The data model adds two tables and three columns, with no `password*`, role or reader-link
  columns (the Principle VI verify step).
- The contracts keep every write behind the common steps.
- One addition from design: `assertSameOrigin` rejects a missing `Origin` header, which is
  stricter than Next's default (R-04).

## Project Structure

### Documentation (this feature)

```text
specs/003-content-management/
├── spec.md
├── plan.md              # This file
├── research.md          # R-01 … R-14
├── data-model.md        # content_changes, term_redirects, column changes, seed
├── quickstart.md        # Q-01 … Q-09
├── contracts/
│   ├── routes.md        # /manage pages, public route changes
│   ├── server-actions.md
│   └── config.md        # env vars, rate limits, scripts, deploy
├── checklists/requirements.md
└── tasks.md             # /speckit-tasks (not created here)
```

### Source Code (repository root)

```text
src/
├── app/
│   ├── manage/                          # NEW: every page reads the flag after connection()
│   │   ├── layout.tsx                   # notFound() when off; noindex metadata; plain shell + nav
│   │   ├── page.tsx
│   │   ├── posts/{page,new/page,[id]/page}.tsx
│   │   ├── categories/{page,new/page,[id]/page}.tsx
│   │   ├── tags/{page,new/page,[id]/page}.tsx
│   │   ├── topics/{page,new/page,[id]/page}.tsx
│   │   ├── authors/{page,new/page,[id]/page}.tsx
│   │   ├── comments/page.tsx
│   │   ├── images/page.tsx
│   │   └── changes/page.tsx
│   ├── page.tsx                          # homepage: Picture News, Trending hidden when empty
│   └── robots.ts                         # Disallow /manage
├── components/
│   ├── home/PictureNews*.tsx             # renamed from HighlightSlider*
│   └── manage/                           # NEW: Client Components, imported only by app/manage
│       ├── ActionForm.tsx                # useActionState wrapper, errors, conflict banner
│       └── ImageField.tsx                # first-bytes hint, >4 MB in-browser resize
├── config/
│   ├── env.ts                            # FEATURE_MANAGE_ROUTE, IMAGE_UPLOAD_TRANSPORT + refinements
│   ├── features.ts                       # manageRouteEnabled()
│   └── rate-limits.ts                    # manage_write, manage_upload
├── lib/
│   └── image-format.ts                   # detectImageFormat(bytes)
├── proxy.ts                              # /manage → 404 when off; no-store + noindex headers
└── server/
    ├── actions/manage/                   # NEW: posts.ts, taxonomy.ts, comments.ts, images.ts, guard.ts
    ├── db/
    │   ├── schema/{content,settings,ops}.ts   # new tables and columns
    │   └── seed.ts                       # eight sections, settings, sample Gallery/Opinion/Editorial posts
    ├── integrations/cloudinary.ts        # uploadImageBuffer, destroyImage, fake transport
    ├── queries/
    │   ├── manage.ts                     # NEW: list/detail queries for /manage
    │   ├── changes.ts                    # NEW: content_changes insert/list/prune
    │   ├── term-redirects.ts             # NEW
    │   └── posts.ts                      # trending tie-break
    └── services/
        ├── taxonomy.ts, taxonomy-schemas.ts   # NEW: shared by scripts and /manage
        ├── images.ts                     # NEW: upload-for-body, orphan list and delete
        ├── publishing.ts                 # savePostContent + ChangeContext; existing transitions
        ├── homepage.ts                   # side cards newest; pictureNews
        └── route-gate.ts                 # term_redirects → 308

drizzle/0008_content_management.sql       # generated
scripts/
├── {category,tag,topic,author}-upsert.ts # call taxonomy services
├── settings-set.ts                       # --picture-news-category
├── prune.ts                              # content_changes > 180 days
└── ci/{check-category-literals,check-bundle-size}.*   # new slugs; no /manage chunks in public routes
.github/workflows/{ci,deploy}.yml         # flag-on E2E step; production branch-variable check
docs/operations.md                        # turning the route on for staging, IAM GetBranch, risks

tests/
├── unit:        co-located *.test.ts (image-format, env, schemas, homepage, guard)
├── integration/ taxonomy.test.ts, manage-posts.test.ts, changes.test.ts, term-redirects.test.ts, homepage-sections.test.ts
└── e2e/         manage-off.spec.ts, manage.spec.ts; home.spec.ts and layout.spec.ts updated
```

**Structure Decision**: The existing single Next.js project and its layers (constitution §4.1). New
code sits under the established folders: `src/app/manage`, `src/components/manage`,
`src/server/actions/manage`, and new service and query modules. No new top-level directories.

## Complexity Tracking

No constitution violations. Nothing to justify.

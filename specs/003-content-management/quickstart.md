# Quickstart: Validating Feature 003

**Feature**: 003-content-management

Runnable checks that prove the feature works end to end. Contracts:
[routes](./contracts/routes.md), [server actions](./contracts/server-actions.md),
[config](./contracts/config.md). Data rules: [data-model.md](./data-model.md).

## Prerequisites

- **Local stack:** Docker running (`docker compose up -d db`).
- **`.env`:** copied from `.env.example`, plus:
  ```sh
  FEATURE_MANAGE_ROUTE=true
  IMAGE_UPLOAD_TRANSPORT=fake   # use cloudinary with real keys for Q-06/Q-07
  ```
- **Database:** `npm run db:migrate && npm run db:seed`.
- **App:** `npm run build && npm start` (production build; the flag is read at build for upload
  limits).

## Q-01 Sections and navigation (US1, FR-001–005)

1. Open `/`. The navigation reads **Politics, Leadership, Policies, Opinion, Editorial**, in that
   order, and nothing else.
2. Each of `/category/{politics,business,policies,leadership,opinion,community,editorial,gallery}`
   answers 200 with its name in the heading.
3. On a database seeded before this feature, run `npm run db:seed` again. Branding is out of the
   navigation, and `/category/branding` still answers 200 while it has posts.

## Q-02 Route off means 404 (FR-007a, SC-002)

1. Set `FEATURE_MANAGE_ROUTE=false`, then rebuild and restart.
2. Run `npx playwright test tests/e2e/manage-off.spec.ts`. Every `/manage` path and every manage
   action answers 404, and no `content_changes` row is written.

## Q-03 Production refuses the route (FR-007b)

1. `SITE_ENV=production FEATURE_MANAGE_ROUTE=true npm start` exits with
   `Invalid environment configuration: FEATURE_MANAGE_ROUTE: must be false in production`.
2. `npm run test -- src/config/env.test.ts` covers the same rule and `IMAGE_UPLOAD_TRANSPORT=fake`.

## Q-04 Write a post without a terminal (US2, SC-001)

With the route on:

1. Open `/manage/posts/new`. Fill in a title, excerpt and body; choose a section and an author; add
   two tags; attach a JPEG with alt text. Save. The page shows "Saved…" and the status is Draft.
2. Choose **Publish**. The post appears on `/` and its section page within 1 minute.
3. Clear the excerpt and publish another draft. Publishing is refused, naming **Excerpt**.
4. Open the same post in two tabs, save in tab A, then save in tab B. Tab B shows the conflict
   message, and its typed values are still in the form.
5. Set a publish time 5 minutes ahead. The status shows Scheduled; the post is public within 15
   minutes of that time and not before.
6. **Archive** it. Its address answers 410 and it leaves `/sitemap.xml`.
7. `/manage/changes` lists each step with `source = manage`.

## Q-05 Sections, tags and authors (US3)

1. In `/manage/categories`, move Opinion above Policies and save. The public navigation shows the
   new order within 1 minute.
2. Delete a category that has posts. This is refused with "Move its N posts first".
3. Merge tag A into tag B. Posts with A now show B, and `/tag/a` answers 308 to `/tag/b`.
4. Save a tag with an existing name in different case. This is refused with the duplicate message.

## Q-06 Uploads (US4, FR-020–022)

1. Upload a `.txt` file renamed to `.jpg`. It is refused ("not a JPG, PNG, WebP or AVIF image")
   before anything is stored.
2. Upload a 12 MB PNG. It is refused for size.
3. With `IMAGE_UPLOAD_TRANSPORT=cloudinary` and real keys, upload a JPEG. The asset appears in
   Cloudinary under `towncrier/local/`, and the database stores only its `public_id`.
4. In `/manage/images`, upload a body image. Paste the returned `![alt](cloudinary:…)` into a post
   body. The article shows it as a figure.

## Q-07 Staging upload size (research R-09)

On staging with the route on and Cloudinary configured, upload a 9 MB phone photo with JavaScript
on. It is shrunk in the browser and stored. With JavaScript off, the upload field's note about
4 MB is shown, and a 9 MB file fails with the host's error rather than a partial save.

## Q-08 Homepage (US5–US7, FR-023–026)

1. Mark an older post as Featured. It becomes the lead of the first layer, and the side cards are
   the newest stories.
2. **Trending this week:** `npm run test:integration -- trending` covers order, ties and the 7-day
   window. On a database with no views, the section is absent from `/`.
3. **Picture News:** the seed has 12 Gallery posts. "Picture News" shows 10, newest first, and the
   word "Highlights" appears nowhere on the page. Set
   `npm run settings:set -- --picture-news-category none`; the section disappears.

## Q-09 Public budgets unchanged (SC-007)

```sh
npm run build && node scripts/ci/check-bundle-size.mjs && npx lhci autorun
```

All public routes stay within budget, and no `/manage` chunk appears in a public route's first
load.

## CI

- **Default run:** the flag is off, so it includes Q-02.
- **New step "Manage route E2E (feature 003, flag on, fake uploads)":** runs
  `tests/e2e/manage.spec.ts` against a build with `FEATURE_MANAGE_ROUTE=true
  IMAGE_UPLOAD_TRANSPORT=fake`.

## Results (2026-12-09, local, production builds)

| Check | Result |
|---|---|
| Q-01 Sections and navigation | ✅ Seed gives eight sections, nav Politics · Leadership · Policies · Opinion · Editorial; Branding hidden with posts intact (`seed-sections.test.ts`, `layout.spec.ts`) |
| Q-02 Route off → 404 | ✅ Every `/manage` page and a Server Action POST answer 404, no change-log rows (`manage-off.spec.ts`). Found and fixed: a rewritten POST reached action dispatch and answered 409; the proxy now answers POSTs with a bare 404 |
| Q-03 Production refuses the route | ✅ `env.test.ts` (flag and fake transport); deploy workflow checks the Amplify branch and app variables |
| Q-04 Posts without a terminal | ✅ Create, publish, refused publish, two-tab conflict, schedule, unpublish, archive → 410, history (`manage.spec.ts`) |
| Q-05 Sections, tags, authors | ✅ Navigation reorder, delete refused, new section, merge → 308, duplicate refused, comment approval (`manage.spec.ts`, `taxonomy.test.ts`, `term-redirects.test.ts`) |
| Q-06 Uploads | ✅ with the fake transport: featured image, renamed text refused (values kept), 10.4 MB refused, body-image figure, orphan delete. Real Cloudinary: **pending on staging** |
| Q-07 Staging upload size | ⏳ **Pending**: needs the route enabled on the Amplify `main` branch and a real 9 MB photo |
| Q-08 Homepage | ✅ Lead/side cards, Trending order/ties/window/empty, Picture News 10/3/hidden, no "Highlights" (`homepage.test.ts`, `homepage-sections.test.ts`, `home.spec.ts`) |
| Q-09 Public budgets | ✅ Every public route ≤ 23.0 KB app JS; no `/manage` code in any public route (`check-bundle-size.mjs`) |

Full gate: Lighthouse CI (7 URLs × 3 runs) all assertions pass (LCP warnings only); lint, format, guards, typecheck, unit 392 (coverage 90.9% lines), integration 136, E2E with the route off 119 passed / 30 skipped (flag-on suites), manage E2E with the route on 15 passed.

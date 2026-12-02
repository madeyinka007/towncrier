# Quickstart & Validation Guide: Towncrier

This guide shows how to run the site locally and prove each user story works. Behavior is defined in the [contracts](./contracts/) and the [data model](./data-model.md); this guide only references them.

## Prerequisites

- Node.js 26 LTS (`.nvmrc`), npm, Docker with Compose v2.
- A Cloudinary account (a free tier is fine) for image upload scripts. Reading seeded content works without it, because seed posts use placeholder public_ids.
- A git repository connected to GitHub, for the CI/CD scenarios. *The project is not a git repo yet; run `git init` and add a GitHub remote before the CI tasks.*

## Setup (≤ 3 commands, per constitution §13.2)

```bash
cp .env.example .env          # fill in the secrets; dummy values work locally
docker compose up -d          # db (127.0.0.1:5432) + app (http://localhost:3000)
npm run db:setup              # migrate + seed (5 categories, authors, sample posts, comments)
```

Outside Docker, `npm run dev` runs the app against the Compose database.

**Required environment variables** (`.env.example` documents all of them):

| Variable | Notes |
|----------|-------|
| `DATABASE_URL` | |
| `NEXT_PUBLIC_SITE_URL` | |
| `SITE_ENV=local` | |
| `IP_HASH_SECRET` | |
| `FORM_SIGNING_SECRET` | |
| `REVALIDATE_SECRET` | |
| `TRUSTED_PROXY_HEADER` | |
| `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | optional |
| `DB_POOL_MAX` | optional, default 10 |

## Automated checks (mirror of CI, constitution §14.4)

```bash
npm run lint && npm run format:check && npm run typecheck
npm run test               # unit + component, with coverage thresholds
npm run test:integration   # needs the towncrier_test DB (compose profile "test")
npm run build && npm run test:e2e   # Playwright + axe against the production build
npm run lhci               # Lighthouse budgets on /, a category page and an article page
```

**Expected**: every command exits 0. Coverage on `src/server/services` and `src/lib` is at least 80%.

## Validation scenarios by user story

Each scenario maps to an automated test. Its location is shown in brackets.

### US1: Read an article (P1)

1. Open `/article/<seeded-slug>` at 375px and at 1280px. **Expected**: everything listed in [routes.md § article](./contracts/routes.md#articleslug) appears, with no horizontal scroll. [e2e `article.spec.ts`]
2. `npx tsx scripts/post-list.ts --status draft`, then open a draft's URL. **Expected**: 404. [e2e journey 8]
3. `post:archive <slug>`, then `curl -I`. **Expected**: `410`. Then `post:restore <slug>`.
4. `post:import` with `--rename-slug` on a published post, then open the old URL. **Expected**: 308 to the new slug.

### US2: Homepage and categories (P1)

1. Open `/`. **Expected**: blocks appear in the order given in [routes.md § homepage](./contracts/routes.md#-homepage), and navigation shows the 5 seeded categories. [e2e journey 1]
2. Open a category with more than 12 posts, go to page 2, then request `?page=1` and `?page=999`. **Expected**: page 2 has a unique title; `?page=1` gives 308; `?page=999` gives 404. [e2e journey 2]
3. `category:upsert --name Business --order 9`. **Expected**: the navigation order changes within seconds, with no redeploy.
4. At 375px, open the menu, press Esc. **Expected**: the drawer closes and focus returns to the menu button.

### US3: Search, tags and topics (P2)

1. `/search?q=<word from one title>`. **Expected**: that post ranks first.
2. Click a tag pill on an article. **Expected**: `/search?tag=…` lists only posts with that tag. [e2e journey 7]
3. Search for a draft's unique title word. **Expected**: no results.
4. `curl /search?q=x | grep noindex`. **Expected**: a match.

### US4: SEO and sharing (P2)

1. `curl -s /article/<slug>` with JavaScript off. **Expected**: the HTML contains `<title>`, the canonical link, `og:*` tags, `twitter:card`, and `NewsArticle` plus `BreadcrumbList` JSON-LD. [e2e journey 9]
2. `curl /sitemap.xml`. **Expected**: matches the [http-api.md sitemap rules](./contracts/http-api.md#get-sitemapxml); no draft or archived URLs.
3. `curl /robots.txt` with `SITE_ENV=local`. **Expected**: `Disallow: /`, and the response headers include `X-Robots-Tag: noindex`.
4. Paste an article URL into Google's Rich Results Test, using a staging URL. **Expected**: valid NewsArticle (SC-006, a manual check).

### US5: Like, share and views (P3)

1. Like an article, reload, then like again with `liked=true` (replay). **Expected**: the count rose by exactly 1 and the liked state persists. [e2e journey 4, integration `likes.test.ts`]
2. Fire 2 concurrent like actions from 2 tabs. **Expected**: `post_likes` has 1 row for the visitor. [integration]
3. Keep an article open for 6 s, reload, and wait another 6 s. **Expected**: `view_count` increases by exactly 1. [integration `views.test.ts`]
4. `curl -X POST /api/views -A Googlebot …`. **Expected**: 204, and the count is unchanged.
5. Each share link opens the correct intent URL containing the canonical URL and `utm_medium=social`.

### US6: Comments (P3)

1. Submit a valid comment. **Expected**: "Your comment is awaiting moderation." It is not visible yet. [e2e journey 5]
2. `comments:list --status pending`, then `comments:moderate <id> --approve`. **Expected**: the comment appears on reload, and `comment_count` increases by 1.
3. Submit `<script>alert(1)</script>` as the body. **Expected**: after approval, it renders as literal text.
4. Disable JavaScript and submit the form. **Expected**: the same moderation notice.
5. Submit 4 comments in 10 minutes from one IP. **Expected**: the 4th gets "Please try again shortly." [integration `rate-limit.test.ts`]
6. Submit within 3 s of page load, with a filled honeypot, or with 3 links. **Expected**: never stored as `pending`. [unit `comments.test.ts`]

### US7: Newsletter (P3)

1. Subscribe `A@Example.com`, then `a@example.com`. **Expected**: the same success message both times, and one row with `a@example.com`. [e2e journey 6]
2. `newsletter:unsubscribe a@example.com`, then subscribe again. **Expected**: status `active`.
3. Repeat the form 6 times in an hour. **Expected**: the 6th attempt is rate-limited.

### US8: Privacy and consent (P2)

1. Use a fresh profile in a production build with a GA ID set. **Expected**: the banner is shown, and DevTools shows no `_ga` cookies and no requests to `google-analytics.com/g/collect`.
2. Click Accept. **Expected**: `_ga` is set, and a like sends `article_like`. Click Decline in a new profile. **Expected**: nothing is sent, but likes still work.
3. `/privacy-policy`. **Expected**: lists `tc_vid`, `tc_consent` and the GA cookies with their lifetimes, plus retention and deletion contact details.

### US9: Editorial publishing (P2)

1. `post:import sample.md` without alt text. **Expected**: a non-zero exit, an error naming `featured_image_alt`, and nothing written.
2. `post:import sample.md --publish`. **Expected**: the post appears on `/`, its category, search and the sitemap within seconds (revalidate) and at most 15 minutes.
3. `post:import sample2.md --at <now + 5 min>`. **Expected**: 404 before the time; public within 15 minutes after it.
4. Search the codebase for any non-script code path that writes to `posts`. **Expected**: none (constitution §7.1).

## Non-functional checks

| Check | How | Expected |
|-------|-----|----------|
| Performance and accessibility budgets | `npm run lhci` | Perf ≥ 90; A11y, Best Practices, SEO ≥ 95 |
| JS budget | build output check | ≤ 150 KB gzipped first-load per route |
| Accessibility | axe in E2E | 0 serious or critical issues |
| Health | `curl /api/health` | `200 {"status":"ok","version":…}`; with the DB stopped, `503` |
| Cloudinary outage (SC-013) | block `res.cloudinary.com` in DevTools | article text renders and image slots keep their size |
| Docker | `docker build .` | image ≤ 250 MB, non-root, healthcheck passes |

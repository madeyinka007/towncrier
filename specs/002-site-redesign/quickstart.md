# Quickstart: Validate the Site Redesign (feature 002)

Run these scenarios to prove the feature works end to end. Setup is the same as feature 001 (`specs/001-news-publishing-site/quickstart.md`): Node 26, Docker, `.env` from `.env.example`. Locally, `DB_PORT=5434` if 5432 is taken.

## 0. Setup

```bash
docker compose up -d db db-test
npm ci
npm run db:setup          # applies 0000–0007 and seeds sample content (topics with key stories, authors with role/joined, a Community category)
npm run dev               # http://localhost:3000
```

For Release B locally, add to `.env`:

```bash
FEATURE_READER_ACCOUNTS=true
AUTH_SECRET=<openssl rand -base64 32>
EMAIL_TRANSPORT=outbox    # sign-in emails land in .data/outbox/*.json
EMAIL_FROM="Towncrier <signin@localhost>"
# GOOGLE_* / APPLE_* optional; without them only the emailed link is offered
```

## 1. Release A: redesigned and new pages

| #   | Scenario                                                                                              | Expected                                                                                                                                                                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | Open `/` at 1280px and 375px                                                                          | Blocks in the order Just in → top grid → Trending this week → What's new + Community/newsletter → Highlights → Latest news + Most read/Tags → Hot topics (FR-005). Side columns stack on mobile with no horizontal scroll.                                                                  |
| A2  | Turn on reduced motion (DevTools → Rendering)                                                         | The ticker is static and scrollable; Highlights doesn't animate.                                                                                                                                                                                                                            |
| A3  | Disable JavaScript; use Highlights Next, tag "Load more", a category sort, the author category filter | All work as links or GET forms (SC-006).                                                                                                                                                                                                                                                    |
| A4  | `/?page=2`, `/?page=1`, `/?page=999`                                                                  | Page 2 renders with `noindex, follow`; page 1 → 308 to `/`; 999 → 404.                                                                                                                                                                                                                      |
| A5  | Open an article                                                                                       | Breadcrumb, standfirst (or excerpt), byline with linked author, caption, tags → `/tag/…`, author box → `/author/…`, three related stories, sidebar. Likes, shares, views and comments behave exactly as before (SC-002).                                                                    |
| A6  | `/category/<slug>?sort=most-read&page=2`                                                              | Ordered by views; the sort is kept in pagination links; canonical points to the newest order.                                                                                                                                                                                               |
| A7  | `/topic/<slug>`                                                                                       | Count, last updated, key story (or newest), sorted list, other hot topics, tags in topic, "Share your story". An empty or unknown topic → 404.                                                                                                                                              |
| A8  | `/tag/<slug>`                                                                                         | Count, latest date, related tags, three-column grid, Load more appends cards with JS.                                                                                                                                                                                                       |
| A9  | `/author/<slug>?category=<slug>`                                                                      | Only that author's stories in that category; canonical is unfiltered; "Send a tip" form present.                                                                                                                                                                                            |
| A10 | Submit a tip on each panel (with and without JS)                                                      | Confirmation; `npm run tips:list` shows it with the right `source` and author. Submitting within 3 s is rejected; a filled honeypot or 3+ links is stored with status `spam` (`tips:list --status spam`) behind the normal confirmation. A 4th tip in an hour → "Please try again shortly." |
| A11 | `npm run settings:set -- --community-category <slug>` then reload `/`                                 | The Community block lists that category's newest stories; `--community-category none` hides it.                                                                                                                                                                                             |
| A12 | Footer                                                                                                | Privacy → `/privacy-policy`; Terms → `/terms` (shows the "Draft" notice); Cookies → `/privacy-policy#cookies`; Cookie settings button still opens the consent controls.                                                                                                                     |
| A13 | `/sitemap.xml`, `/robots.txt`                                                                         | Sitemap lists `/terms` and non-empty topic, tag and author pages; robots disallows `/sign-in`, `/account` and `/auth/`.                                                                                                                                                                     |

## 2. Release B: reader accounts (`FEATURE_READER_ACCOUNTS=true`)

| #   | Scenario                                                   | Expected                                                                                                                      |
| --- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| B1  | Signed out, select Save on an article                      | Redirect to `/sign-in?next=/article/…&intent=…`.                                                                              |
| B2  | Enter an email                                             | `/sign-in?sent=1` "Check your inbox" state, identical for known and unknown emails. A JSON file appears in `.data/outbox/`.   |
| B3  | Open the link from the outbox file (`/sign-in?token=…`)    | Confirm state; nothing is used up until "Sign in" is pressed (reloading the GET is safe).                                     |
| B4  | Press Sign in                                              | Returned to the article, already showing "Saved". The header shows the account menu.                                          |
| B5  | Re-open the same link                                      | "This sign-in link has expired or has already been used."                                                                     |
| B6  | Follow a topic and an author; open `/account/following`    | Both are listed; the feed shows their published stories, newest first, with no duplicates.                                    |
| B7  | Sign in with the same email in another browser             | Same saved list and follows (SC-008).                                                                                         |
| B8  | Archive a saved post with `npm run post:archive -- <slug>` | It disappears from `/account/saved`; restoring brings it back.                                                                |
| B9  | `curl -sI http://localhost:3000/account`                   | `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`.                                                     |
| B10 | Delete the account from `/account`                         | Signed out; signing in again creates a fresh empty account; the old comments are unchanged.                                   |
| B11 | Turn the flag off                                          | Login, Save and Follow disappear; `/sign-in` and `/account` → 404; Release A pages are unchanged.                             |
| B12 | Google and Apple sign-in (staging only, real HTTPS domain) | The round trip lands back on `next`. Signing in with a provider whose email matches an existing account reaches that account. |

## 3. Automated checks

```bash
npm run lint && npm run typecheck
npm test                      # unit
npm run test:integration      # PostgreSQL: listings, counts, route gate, tips, tokens, feed, cascade
npm run test:e2e              # Playwright: pages at 375/1280 with axe, no-JS, tips, email sign-in via outbox, SC-009 leakage
npm run build && node scripts/ci/check-bundle-size.mjs   # app JS ≤ 25 KB per route, including /topic, /tag, /author, /terms
npm run lhci                  # ≥ 90 performance, ≥ 95 accessibility, best practices and SEO (SC-003)
```

**SC-001** (design fidelity) is a manual side-by-side review of the six design screens at 1280px and 375px, signed off by the design owner.

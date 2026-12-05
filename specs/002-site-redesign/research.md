# Research: Site Redesign (feature 002)

Decisions made while planning feature 002. Numbering continues from feature 001 (R-01 to R-18 live in `specs/001-news-publishing-site/research.md`) so that `research.md R-xx` comments in code stay unique across features.

---

## R-19 — Delivery in two releases behind a flag

- **Decision**: Build in two releases on the same feature branch. **Release A**: the redesign (US1–US3, US7), topic, tag and author pages (US4–US6), tips, the Community block and the Terms of Use page. **Release B**: reader accounts, Save and Follow (US8). Account UI and routes sit behind a server env flag, `FEATURE_READER_ACCOUNTS` (default `false`). When it is off, the Login link, Save and Follow buttons are not rendered, and `/sign-in`, `/auth/**` and `/account/**` return 404.
- **Rationale**: Release A has no new personal-data surface apart from tips, and it can ship and be measured on its own. Accounts carry the security risk and need provider setup (Google, Apple, email), so they shouldn't hold up the redesign. One flag, read in one place (`src/config/features.ts`), keeps the switch simple.
- **Alternatives considered**: two separate features (002 and 003), rejected because the spec is one design and the owner asked for one plan. Shipping everything at once, rejected because it couples the visual launch to Apple/Google app review and email-domain setup.

## R-20 — Reader authentication: Arctic for OAuth, own session layer

- **Decision**: Use **Arctic 3** (`arctic`) only for the Google and Apple OAuth/OIDC flows: authorization URL, PKCE (Google), code exchange, Apple client-secret JWT. Sessions, emailed links and account linking are implemented in `src/server/services/auth/` (about 300 lines). This follows the well-known Lucia-style pattern: a random 32-byte token in the cookie, and only its SHA-256 hash in `reader_sessions`.
- **Rationale**: Constitution Principle VI requires hashed session tokens, hashed single-use links, a confirm step before an emailed link is used, no passwords, and table names from §6.2. Auth.js (`next-auth` v5 / `@auth/core`) stores session tokens in plain text and uses an emailed link on GET, so link scanners can use it up. It also expects its own `users`/`accounts`/`sessions` schema. Better Auth brings a plugin framework, its own schema and much more surface than three sign-in methods need. Arctic is small, has no dependencies and covers exactly the part that is easy to get wrong (provider endpoints and Apple's JWT client secret). This is the only new runtime dependency (Principle X).
- **Alternatives considered**: Auth.js v5, rejected for the token storage and GET-consume issues above. Better Auth, rejected as too large and opinionated for the need. Hand-writing OAuth, rejected because provider quirks such as Apple's client secret JWT are a security risk to reimplement.
- **Facts verified**: `arctic@3.7.0` was current on 2026-12-05. Its Google client supports PKCE. Its Apple client builds the ES256 client secret from team ID, key ID and a PKCS#8 key. ID tokens returned directly from the provider's token endpoint over TLS may be decoded without signature verification (OIDC Core §3.1.3.7), which is Arctic's documented approach.

## R-21 — Sessions

- **Decision**: Cookie `__Host-tc_session` (`tc_session` on plain-HTTP localhost) holds 32 random bytes, base64url. `reader_sessions.token_hash` = SHA-256 of the token. A session expires 30 days after last renewal and is renewed when fewer than 15 days remain, with an absolute cap of 180 days from `created_at` (the "fixed maximum lifetime" in Principle VI). Validation is one indexed lookup per request that needs it. Sign-out and account deletion delete the row. Expired rows are pruned by `scripts/prune.ts`.
- **Rationale**: Hashing means a leaked database can't be replayed as live sessions. The `__Host-` prefix pins the cookie to the exact host over HTTPS. Sliding renewal with an absolute cap balances convenience and exposure.
- **Alternatives considered**: signed stateless JWT sessions, rejected because they can't be revoked on sign-out or deletion without a deny-list. Storing raw tokens, rejected by Principle VI.

## R-22 — Emailed sign-in links

- **Decision**:
  - `requestSignInLink(email, intent)` always returns the same message and sends the email inside `after()`, so response time doesn't reveal whether an account exists.
  - The token is 32 random bytes. Only its SHA-256 hash is stored in `sign_in_tokens`, together with the normalized email, a 15-minute `expires_at`, and the signed intent and `next` path (R-25).
  - `GET /sign-in?token=…` renders the page's confirm state (`noindex`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store`) with a single "Sign in" POST button. The POST consumes the token atomically: `UPDATE … SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING …`.
  - On success: find or create the account by `lower(email)`, create a session, apply the intent, then redirect to `next`.
  - Rate limits: `sign_in_ip` 5/hour per `ip_hash`, and `sign_in_email` 3/hour per `HMAC(email)`. Over the limit, the reader still sees the same generic message, so the limit doesn't reveal anything either.
- **Rationale**: The confirm step defeats mail-scanner prefetching, which would otherwise use up the single-use link (constitution §11.3). The atomic update makes double-submits and races safe. Storing the intent in the token row means opening the link on another device still completes the Save or Follow.
- **Alternatives considered**: one-time codes typed by the reader, rejected as more friction with no security gain at this scale. Consuming the token on GET, rejected per §11.3.

## R-23 — Google and Apple sign-in

- **Decision**:
  - Start: a POST to `/auth/[provider]` (Route Handler, Origin-checked). It creates `state`, a `nonce` and, for Google, a PKCE `code_verifier`. These are stored with the signed intent in a short-lived (10 min) `HttpOnly`, `Secure` cookie `tc_oauth_<provider>`, then the handler responds 303 to the provider.
  - Google uses `SameSite=Lax`, scopes `openid email profile`, and requires `email_verified = true`.
  - Apple requires `response_mode=form_post` when asking for `name email`, so its callback is a cross-site POST. Its state cookie must be `SameSite=None; Secure`, and its callback is the one Origin-check exception allowed by §11.3 (Origin is `https://appleid.apple.com`). It is validated by `state` and by the ID token's `nonce`, `aud` and `iss` claims instead.
  - Apple sends the reader's name only on first authorization. It is read from the `user` form field then and used as the display name.
  - The `nonce` is added to the authorization URL by us (Arctic doesn't add it) and checked against the ID token claim for both providers.
- **Account linking**:
  - If `(provider, subject)` is found in `reader_identities`, that account signs in.
  - Otherwise, if the provider's email is verified and an account with that `lower(email)` exists, the identity is linked to it.
  - Otherwise, a new account is created.
  - Apple private-relay addresses are treated as distinct emails.
- **PKCE and Apple**: Apple's documentation does not describe PKCE support, and Arctic's Apple client takes no code verifier. Apple flows are protected by `state` plus `nonce`. Constitution §11.3 says "OAuth flows MUST use `state` and PKCE", so the PATCH amendment (R-35) clarifies it to "PKCE where the provider supports it; otherwise `state` and `nonce`".
- **Provider availability**: Each provider button renders only when its env vars are set. Any provider error redirects to `/sign-in?error=provider` with a plain message, and the emailed-link form stays available (spec edge case "Provider unavailable").
- **Rationale**: This follows each provider's documented flow and keeps every check in one service.
- **Alternatives considered**: a GET link to start OAuth (no form-action issue, see R-24), rejected because §11.3 requires sign-in to be a POST.

## R-24 — Content Security Policy changes

- **Decision**: Add `https://accounts.google.com https://appleid.apple.com` to `form-action`, only when `FEATURE_READER_ACCOUNTS` is on. No script, frame or connect changes: provider pages are full-page redirects, not pop-ups or embedded buttons, and the Google and Apple buttons are our own design-system Buttons with inline SVG glyphs.
- **Rationale**: Chromium applies `form-action` to the redirect chain after a form submission, so a POST to `/auth/google` that 303-redirects to Google would be blocked by `form-action 'self'`.
- **Alternatives considered**: Google Identity Services or the Sign in with Apple JS SDKs, rejected because they add third-party scripts, frames and JS weight, against Principle I and the 25 KB budget.

## R-25 — Save and Follow, signed-out intent replay, `next` paths

- **Decision**:
  - Save and Follow are plain `<form action={serverAction}>` elements rendered by Server Components. They work without JavaScript and need no client component.
  - When signed out, the action redirects (303) to `/sign-in?next=<path>&intent=<signed>`. The intent is `save:<postId>`, `follow:topic:<id>` or `follow:author:<id>`, HMAC-signed with `AUTH_SECRET` and timestamped. It is valid for 1 hour and checked on use, so a crafted link can't make a reader follow something they didn't choose.
  - After any successful sign-in the intent is applied (idempotent insert), then the reader is redirected to `next`.
  - `next` must be a same-origin relative path: it starts with `/`, doesn't start with `//` or `/\`, and has no scheme. Anything else falls back to `/`.
- **Rationale**: This meets FR-029 and the redirect rule in constitution §11.3 using the same Post/Redirect/Get pattern as comments.
- **Alternatives considered**: storing the intent in a cookie, rejected because it is lost when the reader opens the emailed link on another device.

## R-26 — Signed-in state on cached pages

- **Decision**:
  - Public pages keep caching their data with `"use cache"`. Everything that depends on the session (header account slot, Save and Follow state) lives in small Server Components that read the session cookie inside a `<Suspense>` boundary, never inside a `"use cache"` scope.
  - The fallback for each boundary is the signed-out rendering, so the page shape is identical and there is no layout shift.
  - `/account/**`, `/sign-in/**` and `/auth/**` responses get `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow` from the proxy.
  - An automated test (SC-009) fetches the same article and topic page as reader A, reader B and anonymous. It asserts that the cached HTML around the boundaries is identical and that no email or display name from A appears in B's or the anonymous response.
- **Rationale**: Constitution §4.3 and FR-026. Pages already render per request (feature 001, R-02), so no rendering mode changes.
- **Alternatives considered**: client-side fetch of account state, rejected because it adds JS, shifts layout and breaks the no-JS forms.

## R-27 — Transactional email: Postmark over HTTPS, no SDK

- **Decision**:
  - `src/server/integrations/email.ts` is the single email module (constitution §4.6). It has one function, `sendSignInEmail(to, url)`, and three transports chosen by `EMAIL_TRANSPORT`:
    - `postmark`: the Postmark `POST /email` API called with `fetch`, a 10 s `AbortSignal.timeout`, and the transactional message stream.
    - `outbox`: writes JSON files to `.data/outbox/`, for local development and E2E. Refused when `SITE_ENV=production`.
    - `log`: logs that a link was sent, without the token.
  - Messages are plain text with a minimal HTML alternative. Sender: `EMAIL_FROM`.
- **Rationale**: Postmark is built for transactional mail (separate streams, strong inbox placement) and has a simple JSON API, so there is no SDK dependency (Principle X). The outbox transport lets Playwright complete a real email sign-in.
- **Alternatives considered**: Resend (also fine, the same `fetch` approach would work), AWS SES (needs AWS signing and IAM setup on a host that isn't on AWS), nodemailer + SMTP (a dependency plus SMTP credentials management). **Owner check**: the provider is a business choice (account, cost, sending domain). Postmark is the recommendation; swapping to Resend only changes the one integration module before the PATCH amendment is made.

## R-28 — Tips

- **Decision**:
  - One Server Action, `submitTip`, is used by the "Got a tip?" (category), "Share your story" (topic) and "Send a tip" (author, with `author_id`) panels.
  - It validates with Zod and reuses the comment spam defences from `services/comments.ts` (honeypot, signed ≥ 3 s form timestamp, more than 2 links, 24 h duplicate by `ip_hash` + message hash). As with comments, honeypot and link hits are stored as `spam` behind a normal success response, so bots get no signal.
  - Rate limit: `tip` 3/hour per `ip_hash`. The no-JS Post/Redirect/Get fallback returns `?tip=sent|error`.
  - Tips are never shown publicly. Operator scripts `tips:list`, `tips:mark` and `tips:delete` handle them, and `prune.ts` deletes tips older than `TIP_RETENTION_DAYS` (default 365).
- **Rationale**: FR-022 and constitution §8.9. Moving the shared spam checks into `services/spam.ts` keeps each rule in one place (§15 constraint 3).
- **Alternatives considered**: emailing tips to the newsroom, rejected by the owner (clarification Q2) and needing an email provider in Release A.

## R-29 — New URLs, sorting, filtering and pagination

- **Decision**:

| Page     | URL                | Query params                                             | Canonical / robots                                                                                                                              |
| -------- | ------------------ | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Topic    | `/topic/[slug]`    | `sort` (`newest` default, `most-read`, `oldest`), `page` | Newest page N canonical to itself (page 1 without `?page`); any other `sort` → `noindex, follow`, canonical to the newest URL for the same page |
| Tag      | `/tag/[slug]`      | `sort`, `page`                                           | same as topic                                                                                                                                   |
| Author   | `/author/[slug]`   | `category` (slug), `page`                                | Unfiltered page N canonical to itself; filtered → `noindex, follow`, canonical to unfiltered                                                    |
| Category | `/category/[slug]` | adds `sort`                                              | same sort rule as topic                                                                                                                         |
| Homepage | `/`                | `page` for Latest news                                   | page ≥ 2 → `noindex, follow`, self-canonical, title suffix "— Page N"                                                                           |
| Terms    | `/terms`           | —                                                        | indexable                                                                                                                                       |

- The route gate (feature 001, R-17) gains topic, tag and author snapshots: public post counts per slug. A request returns 404 for an unknown or empty term or an out-of-range page, and 308 for `?page=1`.
- Unknown `sort` and `category` values are ignored (newest and unfiltered), and the canonical tag handles SEO.
- Page size stays 12 (topic, category, author) and 9 for the tag grid (three columns).
- **"Most read" means two things, kept distinct**: "Most read" _lists_ (homepage, category sidebar, author page) rank by views over the last 7 days (FR-010, FR-014). The `most-read` _sort option_ orders a full listing by all-time `view_count`.
- **Rationale**: FR-009, FR-015 and FR-023 with constitution §9.2. Non-default orders and filters are duplicates of the same content, so search engines see only the newest and unfiltered set.
- **Alternatives considered**: a separate `/latest` archive page for homepage pagination, rejected because it is a page outside §1.2. Making sorted views indexable, rejected as duplicate content.

## R-30 — Interactive pieces and the 25 KB budget

- **Decision**:
  - **"Just in" ticker**: pure CSS. A marquee animation runs on a duplicated list whose copy is `aria-hidden` and `inert`. It pauses on `:hover` and `:focus-within`. Under `prefers-reduced-motion: reduce` it becomes a static horizontally scrollable list. No JS.
  - **Highlights**: a CSS scroll-snap track. Previous and Next are anchor links to `#highlight-n`, which work without JS. A small client island (about 1.5 KB) upgrades them to buttons with `aria-live` announcements and keyboard and swipe support.
  - **Tag "Load more"**: without JS it is a link to `?page=N+1`. With JS, a client island calls a Server Action, `loadMoreTagPosts(slug, sort, page)`, that returns rendered `PostCard` elements, appends them and moves focus to the first new card. No card markup is duplicated on the client.
  - **Sort and filter controls**: a `<form method="get">` with a `<select>` and a submit button. A tiny island auto-submits on change when JS is on.
  - **Account menu**: native `<details>`/`<summary>` disclosure, no JS.
- **Rationale**: Principle I (server-first) and the 25 KB per-route app JS budget (§10.3). Each island is lazy where possible, like feature 001's islands.
- **Alternatives considered**: a carousel library (adds 10–30 KB) and client-side list rendering (duplicates `PostCard`), both rejected.

## R-31 — Homepage data sources

- **Decision**:

| Block              | Source                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Just in            | 8 newest published headlines                                                                                                                      |
| Top grid           | lead = newest `is_featured` post (fallback newest); left list = next 5 newest; right cards = next 2 featured (fallback newest), all de-duplicated |
| Trending this week | the existing trending query (most views in 7 days), 4 tiles                                                                                       |
| What's new         | 4 newest posts not shown above                                                                                                                    |
| Community          | 4 newest in `site_settings.community_category_id`, hidden when unset                                                                              |
| Highlights         | up to 6 `is_featured` posts not used in the top grid                                                                                              |
| Latest news        | paginated newest, 6 per page, excluding the top grid on page 1                                                                                    |
| Most read          | the same 7-day ranking, positions 5–9 (so it doesn't repeat Trending's tiles), falling back to positions 1–5 when fewer posts exist               |
| Tags cloud         | the 20 tags with the most published posts                                                                                                         |
| Hot topics         | `is_featured` topics with post counts                                                                                                             |

- **Rationale**: Only existing editorial signals (`is_featured`, views, recency) are used, so editors don't get new curation work. De-duplication avoids the same story appearing several times.
- **Alternatives considered**: a new "highlight" flag on posts, rejected as more operator work without a stated need.

## R-32 — Data model additions (summary)

- **Decision**: Migration `0006_redesign` adds:
  - posts `standfirst`, `lead_caption`;
  - authors `role`, `joined_year`;
  - topics `key_post_id`;
  - `site_settings`, a single row (the spec called site settings "existing", but no settings table exists today, so it is created here);
  - `tips`.

  Migration `0007_reader_accounts` adds `reader_accounts`, `reader_identities`, `reader_sessions`, `sign_in_tokens`, `saved_articles` and `follows`. Full definitions are in `data-model.md`.

- **Rationale**: Two migrations match the two releases (R-19). Release A can deploy without account tables.

## R-33 — Terms of Use and privacy policy

- **Decision**:
  - `/terms` is an MDX page like `/privacy-policy`. It opens with a visible "Draft — placeholder terms" notice and has placeholder sections for accounts, tips, acceptable use, and changes and contact. `SITE.termsDraft = true` drives the notice.
  - A release check (`scripts/ci/check-launch.sh`, run only in the production deploy job) fails while `termsDraft` is true or `privacyContactEmail` still uses `.example`.
  - The privacy policy gains sections for tips (fields, 12-month retention), reader accounts (fields, Google and Apple sign-in data, deletion), and the new cookies: `tc_session` and the `tc_oauth_*` cookies, all strictly necessary.
  - The footer's Cookies link goes to `/privacy-policy#cookies`.
- **Rationale**: FR-003 and spec assumption "Terms text", plus constitution §7.5. Production can't launch with placeholder terms by accident, while staging and development are unaffected.

## R-34 — Testing strategy additions

- **Decision**:
  - **Unit**: token and session helpers, intent signing and `next` validation, account-linking decisions, sort and canonical helpers, homepage de-duplication, tip validation.
  - **Integration** (real PostgreSQL): new queries (topic, tag and author listings and counts, related tags, Following feed with no duplicates, saved list filtering out unpublished posts); atomic token consumption under concurrency; cascade on account deletion; tips spam and rate limits; route gate decisions for the new paths.
  - **E2E** (Playwright): every new and redesigned page at 375px and 1280px with axe; no-JS runs for sort, Load more, Highlights and the tip form; email sign-in through the outbox transport; Save and Follow intent replay; account deletion; the SC-009 leakage check.
  - Google and Apple callbacks are covered by integration tests against a local fake token endpoint, because E2E can't reach the real providers.
  - The Lighthouse CI URL list and `check-bundle-size.mjs` route list add `/topic/[slug]`, `/tag/[slug]`, `/author/[slug]` and `/terms`.
- **Rationale**: Constitution §12.4 and the SC-002 to SC-009 checks.

## R-35 — Constitution PATCH amendment before implementation

- **Decision**: Open a constitution-only PR, v2.0.0 → v2.0.1, that:
  1. Records the §3.1 products: Reader authentication = Arctic 3 + the in-repo session layer; Transactional email = Postmark HTTP API (no SDK).
  2. Clarifies §11.3: "PKCE where the provider supports it; otherwise `state` and `nonce`" (Apple, R-23).
  3. Lists the `form-action` hosts allowed for sign-in redirects (R-24).
- **Rationale**: §3.1 v2.0.0 defers these choices to this plan "recorded here by PATCH". Neither changes intent.

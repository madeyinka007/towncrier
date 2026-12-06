# Implementation Plan: Site Redesign to the New Towncrier Blog Design

**Branch**: `002-site-redesign` | **Date**: 2026-12-05 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-site-redesign/spec.md`

## Summary

Rebuild every public page to match the six-screen "Towncrier Blog" design:

- new header and footer;
- a homepage with ticker, top grid, Highlights and Community;
- redesigned article and category pages;
- three new indexable page types (topic, tag, author);
- on-site tip forms;
- a placeholder Terms of Use page;
- optional passwordless reader accounts with Save and Follow.

The work ships in two releases on one branch (research R-19). **Release A** covers every page and tips. **Release B** adds reader accounts behind the `FEATURE_READER_ACCOUNTS` flag.

The approach keeps feature 001's architecture unchanged: Server Components, cached queries, the proxy route gate, Server Actions with no-JS fallbacks, and the Locapitol tokens. It adds:

- one runtime dependency, `arctic`, for Google and Apple OAuth;
- an in-repo session layer with hashed tokens;
- Postmark (via `fetch`) for sign-in emails only;
- two migrations;
- the new routes, components, queries, services and operator scripts listed below.

## Technical Context

**Language/Version**: TypeScript 5 (`strict`, unchanged settings) on Node.js 24 LTS (constitution v3.0.0; was 26).

**Primary Dependencies**:

- Unchanged: Next.js 16.4.6 (`cacheComponents`), React 19.3, Tailwind CSS v4, Drizzle ORM 0.45 + `pg`, Zod 4, the unified/remark/rehype pipeline, `@next/third-parties`, `cloudinary`.
- To add: `arctic@^3.7` (Google and Apple OAuth, research R-20).
- Not added: an auth framework, an email SDK, a carousel library (research R-20, R-27, R-30).

**Storage**: PostgreSQL 18. Migrations `0006_redesign` (Release A) and `0007_reader_accounts` (Release B); see [data-model.md](./data-model.md).

**Testing**: Vitest (unit, integration against `towncrier_test`), Playwright + axe (E2E, including no-JS and the outbox email sign-in), Lighthouse CI, and the bundle-size check. The route lists are extended (research R-34).

**Target Platform**: AWS Amplify Hosting (Next.js SSR) with Neon PostgreSQL 18 (constitution v3.0.0, PR #19; previously a Docker image on an SSH host). The `node:24-alpine` standalone image is kept for local use and portability. Evergreen browsers from 320px.

**Project Type**: Web application, a single full-stack Next.js project.

**Performance Goals**:

- Unchanged targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1 at p75 mobile; Lighthouse ≥ 90 performance and ≥ 95 accessibility, best practices and SEO for every page type (SC-003).
- App JS ≤ 25 KB gzip per route (SC-004, constitution §10.3).
- Cached page response ≤ 200 ms p95.
- New listing queries (topic, tag, author, Following feed) ≤ 50 ms p95 at 10k posts.
- The session lookup adds one indexed query (≤ 5 ms) only on requests carrying a session cookie.

**Constraints**:

- Personalised state is never inside `"use cache"` (constitution §4.3, research R-26).
- No passwords; tokens are stored hashed; emailed links use a confirm step (Principle VI, §11.3).
- No third-party scripts for sign-in (research R-24).
- No raw IPs stored.
- Every new form and paging control works without JavaScript.
- WCAG 2.2 AA.
- Tips are kept ≤ 12 months.
- Production deploy is blocked while the Terms page is still the placeholder (research R-33).

**Scale/Scope**:

- 8 user stories, 30 FRs, 9 SCs.
- About 6 redesigned or new public page types, 5 account pages, 3 auth route handlers.
- 8 new tables or table changes, 9 new operator scripts or script changes.
- Expected scale: up to ~10k posts, a few thousand tags, low thousands of reader accounts.

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._ Evaluated against constitution **v2.0.0**.

### Principles (§2)

| #    | Principle                                      | How this plan complies                                                                                                                                                                                                                                                                                                                                                                                                                | Status |
| ---- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| I    | Server-First Rendering                         | All pages are Server Components. New client islands, each lazy where possible: `HighlightSliderControls` and `LoadMoreTagPosts`. The ticker and account menu are CSS and native `<details>`; Save, Follow, tips and sign-in are plain Server Action forms (research R-30).                                                                                                                                           | ✅     |
| II   | Strict Layered Architecture                    | New code follows §4.1: `app/` → `server/actions` → `server/services` → `server/queries`. Auth lives in `server/services/auth/*`; providers and email live in `server/integrations/{oauth,email}.ts`. The ESLint boundary rule is unchanged.                                                                                                                                                                                           | ✅     |
| III  | Data-Driven Content                            | The Community category, key stories, author roles and the Terms draft flag are data or config, never hardcoded in components. Topic, tag and author pages come from the DB.                                                                                                                                                                                                                                                           | ✅     |
| IV   | Design System Fidelity                         | Locapitol tokens only. New components are built from existing tokens and are listed in §5.5 v2.0.0 (HighlightSlider, Ticker, TopGrid, ArchiveHeader, TipPanel, SaveButton, FollowButton). Section components such as CommunityList, TagCloud, HotTopics, AuthorBox, ArticleSidebar, RelatedTags, SortControl and AccountMenu are compositions of §5.5 components, like feature 001's TrendingList and RelatedPosts, not new patterns. | ✅     |
| V    | SEO Is a Build Requirement                     | Server-rendered metadata, canonicals and JSON-LD (`CollectionPage`, `ProfilePage`, `BreadcrumbList`) on every new page. Sitemap and robots updated. Status codes are decided in the proxy (contracts/routes.md).                                                                                                                                                                                                                      | ✅     |
| VI   | Anonymous by Default, Optional Reader Accounts | Every public page works anonymously. Accounts use only an emailed link, Google or Apple. Session and link tokens are stored as SHA-256 hashes. Links need a confirm POST. Account data is minimal, with self-service hard delete. `tc_vid` is never linked to an account.                                                                                                                                                             | ✅     |
| VII  | Untrusted Input, Trusted Output                | Zod on every action and handler. Tips reuse the comment spam service. `next` paths are validated, intents HMAC-signed, OAuth `state`/`nonce`/PKCE checked. Tips are never rendered publicly.                                                                                                                                                                                                                                          | ✅     |
| VIII | Performance Budgets                            | The bundle check and Lighthouse CI cover the new routes. The ticker and Highlights use no library. Images use `next/image` with the Cloudinary loader; only the top-grid lead image is `priority`.                                                                                                                                                                                                                                    | ✅     |
| IX   | Verified Before Merged                         | All 11 CI jobs stay required. Every acceptance scenario maps to a test ([quickstart.md](./quickstart.md)). The SC-009 leakage test is an E2E gate.                                                                                                                                                                                                                                                                                    | ✅     |
| X    | Simplicity Over Abstraction                    | One new dependency (`arctic`, justified in R-20). Email is a `fetch` call. No Redis, queues or auth framework. One feature flag.                                                                                                                                                                                                                                                                                                      | ✅     |

### Architectural Constraints (§15)

| #   | Constraint                                            | Status                                                                                                                              |
| --- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 1   | No auth beyond optional, passwordless reader accounts | ✅ Emailed link, Google, Apple only. No passwords, roles, or editor/admin login.                                                    |
| 2   | No enterprise complexity                              | ✅ Same single app and PostgreSQL rate limits. Email is sent in `after()`, no queue.                                                |
| 3   | No duplicated business logic                          | ✅ Spam checks move to `services/spam.ts` (shared by comments and tips). Session, intent and linking logic each live in one module. |
| 4   | No hardcoded categories                               | ✅ The Community category is a setting. The CI grep still applies.                                                                  |
| 5   | No DB queries in presentation                         | ✅ Enforced by ESLint.                                                                                                              |
| 6   | No credentials client-side                            | ✅ All new secrets are server-only (`AUTH_SECRET`, OAuth secrets, `POSTMARK_SERVER_TOKEN`). No new `NEXT_PUBLIC_*`.                 |
| 7   | No unnecessary Client Components                      | ✅ The three islands above, each justified by interactivity.                                                                        |
| 8   | No client-only SEO                                    | ✅ E2E runs with JS disabled on the new pages.                                                                                      |
| 9   | No unoptimized images or unjustified dependencies     | ✅ `arctic` is justified in R-20.                                                                                                   |
| 10  | No design-system deviation                            | ✅ §5.5 v2.0.0 component set.                                                                                                       |

### Other standards touched

- **§3.1**: v2.0.0 leaves the "Reader authentication" and "Transactional email" products to this plan, to be "recorded here by PATCH". ⚠ **Before implementation**, open the PATCH amendment v2.0.1 in research R-35. It records Arctic + the in-repo sessions and Postmark, clarifies §11.3 "PKCE where supported" for Apple, names the Apple state cookie as the one `SameSite=None` exception, and lists the `form-action` hosts. Opened as PR #17.
- **§6.2**: Table names match. Additions beyond the minimum columns: `follows.id`, `tips.message_hash`, `site_settings`, `sign_in_tokens.intent` and `next_path`. These are additive, as §6.2 lists minimum columns.
- **§7.5**: The privacy policy update ships with Release A (tips) and Release B (accounts and cookies).

**Gate result (pre-research)**: PASS, on one condition: the §3.1 PATCH amendment (R-35) must be merged before implementation starts. It records choices the constitution explicitly delegates to this plan, so it is not a violation.

**Gate result (post-design re-check)**: PASS. The data model, contracts and caching design keep every personalised read outside the shared cache. They also add no endpoint that edits content, and every new public mutation is rate-limited and validated. Nothing needs a §16.4 waiver.

## Project Structure

### Documentation (this feature)

```text
specs/002-site-redesign/
├── spec.md
├── plan.md              # this file
├── research.md          # R-19 … R-35
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── routes.md
│   ├── server-actions.md
│   ├── http-api.md      # auth route handlers, env vars, sign-in email
│   └── operator-cli.md
├── checklists/requirements.md
└── tasks.md             # next: /speckit-tasks
```

### Source Code (repository root)

New (**+**) and changed (**~**) paths only. Everything else is as in feature 001.

```text
src/
├── proxy.ts                          ~ gate /topic, /tag, /author; no-store + noindex for /account, /sign-in, /auth; flag-gated form-action hosts
├── config/
│   ├── features.ts                   + FEATURE_READER_ACCOUNTS (read once)
│   ├── env.ts                        ~ new server env (contracts/http-api.md)
│   ├── rate-limits.ts                ~ tip, sign_in_ip, sign_in_email, account_write, load_more
│   └── site.ts                       ~ termsDraft, social profiles used by header
├── app/
│   ├── page.tsx                      ~ new homepage blocks and ?page
│   ├── article/[slug]/page.tsx       ~ new layout, Save button slot
│   ├── category/[slug]/page.tsx      ~ sort, top tiles, sidebar search, tip panel
│   ├── topic/[slug]/page.tsx         +
│   ├── tag/[slug]/page.tsx           +
│   ├── author/[slug]/page.tsx        +
│   ├── terms/{page.tsx,content.mdx}  +
│   ├── privacy-policy/content.mdx    ~ tips, accounts, cookies anchors
│   ├── sign-in/page.tsx                  + (Release B) form, ?sent=1 and ?token= states
│   ├── account/{page,saved/page,following/page}.tsx      + (Release B)
│   ├── auth/[provider]/route.ts      + (Release B) start
│   ├── auth/google/callback/route.ts + (Release B)
│   ├── auth/apple/callback/route.ts  + (Release B)
│   ├── sitemap.xml/route.ts, sitemaps/[id]/route.ts, robots.ts   ~
├── components/
│   ├── layout/{Header,Footer,MobileNav*,AccountMenu}.tsx   ~ / + AccountMenu
│   ├── home/{Ticker,TopGrid,HighlightSlider,HighlightSliderControls,CommunityList,TagCloud,HotTopics}.tsx  +
│   ├── archive/{ArchiveHeader,SortControl,LoadMoreTagPosts,RelatedTags}.tsx      +
│   ├── article/{AuthorBox,ArticleSidebar}.tsx               + ; PostMeta, PostCard, HeroTile ~ variants
│   ├── engagement/{TipPanel,SaveButton,FollowButton}.tsx    +
│   └── auth/{SignInForm,ProviderButtons}.tsx                + (Release B)
├── lib/
│   ├── safe-redirect.ts              + next-path validation
│   ├── signed-intent.ts              + HMAC intents
│   └── seo/{jsonld,sitemap,metadata}.ts   ~ CollectionPage, ProfilePage, new entries, sort/filter canonicals
└── server/
    ├── db/schema/{content.ts~, settings.ts+, tips.ts+, readers.ts+}
    ├── queries/{posts~, taxonomy~, authors+, settings+, tips+, readers+, saved+, follows+, route-gate~}
    ├── services/
    │   ├── spam.ts                   + (extracted from comments.ts)
    │   ├── tips.ts                   +
    │   ├── homepage.ts               + block assembly and de-duplication (R-31)
    │   ├── listing.ts                + sort/filter/canonical rules (R-29)
    │   ├── route-gate.ts             ~ topic/tag/author snapshots
    │   └── auth/{tokens,sessions,sign-in-links,oauth-accounts,intents,current-reader}.ts  + (Release B)
    ├── actions/{tip-actions+, listing-actions+, auth-actions+, reader-actions+}
    └── integrations/{oauth.ts+ (arctic), email.ts+ (Postmark/outbox/log)}

drizzle/0006_redesign.sql, drizzle/0007_reader_accounts.sql          +
scripts/{settings-set, tips-list, tips-mark, tips-delete, readers-delete, readers-stats}.ts  + ; post-import, author-upsert, topic-upsert, prune, post-* ~
scripts/ci/check-launch.sh            + production-only: Terms not draft, no .example contacts
tests/e2e/{home,article,category,topic,tag,author,tips,no-js,accounts,leakage}.spec.ts   + / ~
lighthouserc.json, scripts/ci/check-bundle-size.mjs   ~ new routes
.env.example, docs/operations.md, README.md           ~ new env, provider setup, tips handling
```

**Structure Decision**: Keep the single Next.js project and the §4.1 layout from feature 001. Group the new UI by page area (`components/home`, `components/archive`, `components/auth`). Group the auth logic in `server/services/auth/`, so the whole Release B surface can be reviewed, and flag-disabled, as one unit.

## Delivery Order

1. **Pre-work**: the PATCH amendment v2.0.1 (R-35), as a constitution-only PR.
2. **Release A, foundations**: migration 0006, `site_settings`, the extracted spam service, route-gate snapshots, listing rules, the new header and footer (US7).
3. **Release A, pages**: homepage (US1) → article (US2) → category (US3) → topic (US4) → tag (US5) → author (US6), plus tips, Terms, privacy policy, sitemap and robots.
4. **Release A gate**: all CI jobs pass, SC-001 design review, SC-002 regression, Lighthouse and bundle for the new routes. Can merge to `main` with the flag off.
5. **Release B**: migration 0007, the auth services and integrations, sign-in pages and handlers, Save and Follow, account pages, privacy policy (accounts and cookies), the SC-009 leakage test. Turn the flag on in staging, set up the Google and Apple apps and the Postmark domain, then production.

**Status (2026-12-05):** Release A and Release B are implemented on `002-site-redesign` (tasks T001–T117 except T114). Local gates passed: lint, typecheck, unit + integration (coverage 90.8% lines), full E2E with accounts off and the accounts/leakage suites with accounts on, the bundle budget, and Lighthouse. The security review of Release B (T116) found no high-confidence vulnerabilities. Open: T114, the design owner's SC-001 sign-off (see design-review.md), and quickstart B12 (Google and Apple on staging).

## Owner Actions Outside the Code

- Supply the reviewed Terms of Use text before the production launch (R-33's deploy check enforces it).
- Release B only:
  - create a Postmark server with the sending domain verified (SPF, DKIM, Return-Path);
  - create a Google OAuth client with the redirect URI registered;
  - create an Apple Services ID, key and domain verification;
  - set the new secrets in the staging and production environments.
- Confirm Postmark as the email provider, or name another (R-27).

## Complexity Tracking

No constitution violations, so no waivers are needed. One item is tracked:

| Item                                                             | Why Needed                                                                                                   | Simpler Alternative Rejected Because                                                                                                                                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apple callback accepts a cross-site POST without an Origin match | Apple's `form_post` response mode is required when requesting name and email                                 | A GET callback isn't offered by Apple for these scopes. The callback is protected instead by `state` in a `SameSite=None` cookie plus ID-token `nonce`/`aud`/`iss` checks, the exception that constitution §11.3 v2.0.0 already names. |
| Apple OAuth state cookie is `SameSite=None`                      | The `form_post` callback is cross-site, so a Lax cookie would not be sent and `state` could never be checked | Same reason as above. The cookie is `HttpOnly`, `Secure`, `Path=/auth` and expires in 10 minutes; it is named as the one exception in constitution §11.3 v2.0.1 (PR #17).                                                              |

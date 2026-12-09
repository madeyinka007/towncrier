<!--
SYNC IMPACT REPORT
==================
Version change: 3.0.0 → 4.0.0
Bump rationale: MAJOR. Feature 003 (specs/003-content-management) adds a web route for managing
editorial content and uploading images. §7.1 ("no public HTTP endpoint that creates, edits,
publishes or deletes editorial content") and the §1.3 exclusion of a web admin UI are redefined,
which is backward-incompatible. The owner chose no sign-in for the route for now, so §15.1 (no
editor or admin login) is unchanged; instead the route is off by default, never enabled in
production, rate-limited and logged. The section list also changes (Branding removed; Opinion,
Community, Editorial and Gallery added; five navigation sections).

Modified sections:
  - §1.2 Pages: adds the management route `/manage/**` (not indexable, never in production).
    Navigation categories: Politics, Leadership, Policies, Opinion, Editorial; other sections
    Business, Community, Gallery.
  - §1.3 Out of scope: a web admin panel or CMS UI stays out of scope except the §7.1 management
    route; the excluded "Opinions" design block does not exclude an Opinion category.
  - Principle IV: the management route may use plain layouts built from tokens.
  - §6.2 Data model: adds `content_changes` (management change log).
  - §6.6 Seed data: eight categories, five in navigation.
  - §7.1 Content management: operator scripts plus the management route and its rules.
  - §9.4 Robots: disallow `/manage`; never in the sitemap.
  - §10.3 Budgets: the management route is exempt from public-page budgets but adds nothing to
    public bundles.
  - §11.3 CSRF: management mutations are Server Actions with the Origin/Host check.
  - §11.6 Cloudinary: signed server-side uploads from the management route are allowed.
  - §14.5 CD: the production deploy refuses a release with the management route enabled.

Added sections: none. Removed sections: none.

Templates requiring updates:
  - .specify/templates/*                     ✅ no edit needed
  - src/server/db/seed.ts                    ⚠ follow-up (feature 003): eight categories
  - scripts/ci/check-category-literals.sh    ⚠ follow-up (feature 003): new seeded slugs
  - scripts/ci/check-launch.sh               ⚠ follow-up (feature 003): refuse the route in production
  - src/app/robots.ts                        ⚠ follow-up (feature 003): disallow /manage
  - specs/003-content-management/spec.md     ✅ written against this version

Deferred TODOs: editor sign-in for the management route (needs a §15.1 amendment) before it can
be used in production.
-->

# Towncrier Constitution

This constitution is the highest-authority engineering document for **Towncrier**, an editorial
news and blog publishing website. Every specification, plan, task list, pull request and AI
coding agent working in this repository MUST comply with it. Where any other document conflicts
with this constitution, this constitution wins.

**Normative language.** The keywords **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT** and
**MAY** are used as defined in RFC 2119:

- **MUST / MUST NOT** — mandatory. A violation blocks merge unless a waiver is recorded per §16.4.
- **SHOULD / SHOULD NOT** — recommended practice. Deviations are allowed but MUST be explained in
  the pull request description.
- **MAY** — optional; at the implementer's discretion.

Each principle and standard states **Why** it exists, **Rules** to follow, and, where possible,
**Verify** — how compliance is checked mechanically or in review.

## 1. Purpose and Scope

### 1.1 Purpose

Towncrier publishes editorial articles to the public with an excellent reading experience on
every device, fast content discovery, strong search-engine visibility and a polished editorial
look. The platform MUST stay lightweight, maintainable and able to scale in content and traffic
without architectural rewrites.

### 1.2 In scope

**Public pages**

| Page | Route (canonical) | Indexable |
| --- | --- | --- |
| Homepage | `/` | Yes |
| Category page | `/category/[slug]` (paginated with `?page=N`) | Yes |
| Post detail page | `/article/[slug]` | Yes |
| Topic page | `/topic/[slug]` (paginated with `?page=N`) | Yes |
| Tag page | `/tag/[slug]` (paginated with `?page=N`) | Yes |
| Author page | `/author/[slug]` (paginated with `?page=N`) | Yes |
| Privacy policy | `/privacy-policy` | Yes |
| Terms of Use | `/terms` | Yes |
| Sign-in | `/sign-in` | No (`noindex, nofollow`) |
| Reader account (saved articles, following, settings) | `/account/**` | No (`noindex, nofollow`) |
| Search results | `/search?q=…` | No (`noindex, follow`) |
| Content management (§7.1) | `/manage/**` (only where enabled; never in production) | No (`noindex, nofollow`) |
| XML sitemap | `/sitemap.xml` | n/a (machine-readable) |
| Robots file | `/robots.txt` | n/a (machine-readable) |

**Primary navigation categories** (seed data, see Principle III): Politics, Leadership, Policies,
Opinion, Editorial. **Other categories** (own pages, not in the navigation): Business, Community,
Gallery.

**Reader features:** search, social sharing, post likes, post view counts, comments, newsletter
subscription, tags and topics, optional reader accounts (Principle VI) with saved articles and
following of topics and authors, and tip submissions (§8.9).

**Non-functional:** Google Analytics 4, dynamic SEO metadata, crawlability, Docker-based
local development, AWS Amplify Hosting with Neon PostgreSQL for staging and production,
Git-based CI/CD.

### 1.3 Out of scope (MUST NOT be built without a constitutional amendment)

- Any account or sign-in other than the optional reader accounts of Principle VI: passwords,
  roles or permissions, editor or admin login, and identity providers other than an emailed
  sign-in link, Google and Apple.
- A web-based admin panel or CMS UI, other than the management route of §7.1. (Editorial content
  is managed per §7.1.)
- Multi-tenancy, multiple sites or multiple languages.
- Reader-uploaded media of any kind.
- Advertising, paywalls, subscriptions with payment, or public reader profiles.
- Any page not listed in §1.2.
- Design-system blocks that serve features outside §1.2 (e.g. the reference design's ad banner,
  Opinions and lock icon). Components are adopted only for in-scope pages. The Opinions *block*
  is excluded; an Opinion *category* is in scope like any other category. The Community block
  (newest stories from an editor-chosen category) and the Login link are in scope.
- Sending newsletter or marketing emails. The platform collects subscriptions; delivery is a
  separate concern. The only email the platform sends is the transactional sign-in link (§8.8).

## 2. Core Principles

### I. Server-First Rendering

**Why:** Readers on mobile and slow networks need fast first paint, and search engines need
complete HTML. Every kilobyte of client JavaScript costs both.

**Rules**

- Every route MUST render its primary content (headline, body, lists, metadata) on the server as
  HTML, via React Server Components with static generation or cached server rendering.
- Components MUST be Server Components by default. A file MAY add `"use client"` only when it
  needs browser-only APIs, event handlers, or client state (e.g. the like button, share
  buttons, comment form, mobile nav drawer, consent banner).
- Client Components MUST be leaves: they receive serializable props from a Server Component and
  MUST NOT fetch page content themselves.
- `"use client"` MUST NOT be placed on layouts, pages, or any component whose only purpose is
  markup or styling.

**Verify:** Each `"use client"` file starts with a one-line comment stating the interactivity it
needs. Reviewers reject any without one. The production build output is checked against §10.3
JavaScript budgets.

### II. Strict Layered Architecture

**Why:** Clear boundaries keep business rules in one place, make code testable without a
browser, and prevent secrets from leaking into client bundles.

**Rules**

- Code is organized into four layers. Dependencies MUST only point downward:

  | Layer | Location | May import |
  | --- | --- | --- |
  | Presentation | `src/app/**`, `src/components/**` | services, queries, `src/lib` |
  | Application | `src/server/services/**`, `src/server/actions/**` | queries, integrations, `src/lib` |
  | Data access | `src/server/queries/**`, `src/server/db/**` | `src/server/db`, `src/lib` |
  | Integrations | `src/server/integrations/**` (Cloudinary, etc.) | `src/lib`, env config |

- Only `src/server/db/**` and `src/server/queries/**` MAY import the Drizzle client or schema
  for querying. Presentation code MUST NOT import `drizzle-orm`, the database client or the
  schema module.
- Every module under `src/server/**` MUST begin with `import "server-only";`.
- Business rules (e.g. "a like is counted once per visitor", "a view is counted once per
  visitor per 24 h", "a comment needs moderation") MUST live in exactly one service function.

**Verify:** An ESLint `no-restricted-imports` rule (or equivalent boundary rule) enforces the
table above and fails CI on violation.

### III. Data-Driven Content, Never Hardcoded

**Why:** Editors must be able to add, rename or reorder categories, tags and topics without code
changes, and duplicated literals drift out of sync.

**Rules**

- Categories, tags, topics, authors and articles MUST be read from the database.
- The primary navigation MUST be rendered from the `categories` table, ordered by a
  `nav_order` column, filtered by an `in_nav` flag.
- Category names or slugs (e.g. `"politics"`) MUST NOT appear as string literals in
  `src/app/**`, `src/components/**` or `src/server/services/**`. The seed script is the only
  permitted place.
- Site-wide constants (site name, base URL, social handles, default OG image) MUST be defined
  once in `src/config/site.ts`.

**Verify:** CI greps presentation and service code for the seeded category slugs and fails on a
match.

### IV. Design System Fidelity

**Why:** A single visual language makes the site look professional and keeps UI work fast. The
supplied design system is the visual source of truth.

**Rules**

- The design system at `https://claude.ai/artifact/Y634tbYPWCLRkMc3yngwH2` (published as
  "Locapitol") is authoritative for typography, color, spacing, radius, motion, iconography and
  component styling. See §5 for its concrete values.
- The **brand identity** is Towncrier's. Logos and favicon MUST come from `assets/TOWNCRIER — *`
  files. The reference design's logo and name MUST NOT appear in the product.
- New visual patterns not present in the design system MUST be composed from its tokens and
  MUST be approved in the PR that introduces them.
- Dark mode MUST NOT be introduced. The design system defines a single light theme.
- The management route (§7.1) is a working tool, not a reader page: it MUST use the design
  tokens, MAY use plain form and table layouts without per-PR design approval, and its patterns
  MUST NOT be reused on public pages.

**Verify:** Token-usage rules in §5.2 are lint-enforced; visual PRs include before/after
screenshots at mobile and desktop widths.

### V. SEO Is a Build Requirement

**Why:** Organic search is the main way readers find editorial content. SEO done late is SEO
done badly.

**Rules**

- Every indexable route MUST export `generateMetadata` (or static `metadata`) that produces a
  unique title, description, canonical URL, Open Graph and Twitter/X card tags, entirely on the
  server.
- Article pages MUST emit `NewsArticle` and `BreadcrumbList` JSON-LD in server-rendered HTML.
- No SEO-relevant content (titles, meta tags, structured data, internal links, article body) may
  depend on client-side JavaScript to appear.
- Unpublished content MUST be unreachable: it returns 404, it is absent from the sitemap, and it
  is never linked.

**Verify:** E2E tests fetch raw HTML with JavaScript disabled and assert title, canonical, OG
tags and JSON-LD (§12.4). Lighthouse SEO score ≥ 95 in CI (§10.3).

### VI. Anonymous by Default, Optional Reader Accounts

**Why:** Readers must get the whole public site without identifying themselves. Accounts exist
only so a reader can keep saved articles and follows across devices, and they must stay small,
passwordless and separate from anything editorial.

**Rules**

- Every public page and every engagement feature except Save and Follow MUST work fully for an
  anonymous reader. Signing in MUST NOT change what a public page shows other than the reader's
  own account state (signed-in header, saved and following state).
- Reader accounts are optional and grant no editorial or operator rights. There are no roles.
- Sign-in uses only an emailed single-use link (expires ≤ 15 minutes, stored only as a hash) or
  Google or Apple sign-in. Passwords MUST NOT be stored or accepted. An account is keyed by its
  verified, normalized email; a Google or Apple sign-in with the same verified email links to it.
- A signed-in session is a random opaque token in a first-party, `HttpOnly`, `Secure`,
  `SameSite=Lax` cookie, stored server-side only as a hash, with a fixed maximum lifetime and
  revocation on sign-out and account deletion.
- Account data is limited to: email, display name, linked providers, saved articles, follows
  and timestamps. A reader MUST be able to delete the account; deletion removes this data within
  30 days. Comments already posted remain content attributes, not account links.
- Anonymous engagement (likes, view de-duplication) MUST use a random, opaque visitor ID stored
  in a first-party, `HttpOnly`, `Secure`, `SameSite=Lax` cookie (`tc_vid`, UUIDv4, 1-year
  expiry). The visitor ID MUST NOT be linked to any personal data or to a reader account.
- Raw IP addresses MUST NOT be persisted. Where an IP is needed for rate limiting or spam
  detection, store only `HMAC-SHA256(ip, IP_HASH_SECRET)`.
- Comment author name, tip contact details and newsletter email are content attributes, not
  identities, and MUST NOT be used to authorize anything.

**Verify:** Schema review rejects any `password*` column, any role or permission table, and any
column linking `tc_vid` to a reader account. Tests confirm that public pages render identically
(apart from account state) for signed-in and anonymous readers.

### VII. Untrusted Input, Trusted Output

**Why:** Without accounts, every write endpoint is publicly reachable. Input must be treated as
hostile and output as potentially dangerous.

**Rules**

- Every Server Action and Route Handler that accepts input MUST validate it with a Zod schema
  before any other logic runs. Invalid input returns a typed error. It never throws to the
  client.
- Reader-submitted text (comments, names, search queries) MUST be stored and rendered as plain
  text. It MUST NOT be rendered as HTML.
- Article Markdown MUST be rendered server-side through an allowlist sanitizer before output.
  `dangerouslySetInnerHTML` is permitted only for (a) sanitized article HTML and (b) JSON-LD
  serialized with `<` escaped.
- All public write endpoints MUST be rate-limited (§11.4).

**Verify:** Unit tests for every Zod schema cover a valid case, a boundary case and a malicious
payload (script tag, oversized input). CI greps for `dangerouslySetInnerHTML` outside the two
approved components.

### VIII. Performance Budgets Are Enforced

**Why:** "Fast" means nothing unless it is measured. Budgets turn performance into a merge gate.

**Rules**

- Core Web Vitals targets (p75, mobile): LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
- Lighthouse (mobile, CI) on `/`, a category page and an article page: Performance ≥ 90,
  Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
- Application JavaScript per route ≤ 25 KB gzipped on first load: everything the route loads
  except the framework runtime. Next.js components the site opts into (for example `next/image`,
  `next/script`) count as application code. Legacy `nomodule` polyfills are excluded.
- The framework runtime (React and the Next.js router: the build manifest's `rootMainFiles`) is
  measured and reported on every PR but not gated; regressions in it are reviewed on upgrade.
- All images MUST be rendered through `next/image` with explicit dimensions or `fill` plus a
  sized container.

**Verify:** Lighthouse CI and the bundle-size check run on every PR (§14.4). A regression past a
budget fails the job.

### IX. Verified Before Merged

**Why:** Specs and plans are only valuable if implementation provably matches them.

**Rules**

- No code reaches `main` without passing lint, type check, unit tests, integration tests,
  E2E tests for critical journeys, migration check and production build (§14.4).
- Each feature spec's acceptance scenarios MUST map to at least one automated test.
- Bug fixes MUST include a regression test that fails before the fix.

**Verify:** Branch protection requires all CI jobs green and at least one approving review.

### X. Simplicity Over Abstraction

**Why:** This is a focused publishing site. Speculative abstraction slows every future change.

**Rules**

- An abstraction (generic repository, factory, plugin system, DI container, event bus) MUST NOT
  be introduced until at least two concrete call sites need it. The PR MUST name them.
- New runtime dependencies MUST be justified in the PR: what it does, why the platform or an
  existing dependency cannot, and its gzipped client cost if it ships to the browser.
- Prefer platform features (Next.js, React, PostgreSQL, Web APIs) over libraries.
- No new infrastructure services (Redis, queues, search engines, separate API servers) without a
  constitutional amendment.

**Verify:** Reviewers check `package.json` diffs against the justification. The Plan's
"Complexity Tracking" table records any exception.

## 3. Technology Standards

### 3.1 Mandated stack

| Concern | Standard | Notes |
| --- | --- | --- |
| Framework | Next.js 16 (App Router) | `cacheComponents` enabled; Pages Router MUST NOT be used |
| Language | TypeScript 5, `strict: true` | see §12.1 |
| Runtime | Node.js 24 LTS | pinned in `.nvmrc`, `engines`, `amplify.yml`, CI and the Dockerfile; the newest version AWS Amplify Hosting runs |
| UI | React 19 | |
| Styling | Tailwind CSS v4 + design tokens | see §5.2 |
| Database | PostgreSQL 18 (Neon in staging and production) | see §11.7, §13.4 |
| ORM / migrations | Drizzle ORM + drizzle-kit | see §6 |
| Validation | Zod | shared by Server Actions, Route Handlers and env parsing |
| Media | Cloudinary | see §11.6 |
| Reader authentication | Arctic 3 (Google and Apple OAuth/OpenID Connect only) + the in-repo session and emailed-link layer in `src/server/services/auth/` | no auth framework; Principle VI |
| Transactional email | Postmark HTTP API, called with `fetch` (no SDK) | sign-in links only; one integration module (§4.6) |
| Fonts | `next/font/google` (Cardo, Public Sans) | self-hosted at build; no runtime Google Fonts requests |
| Unit / integration tests | Vitest + React Testing Library | |
| E2E tests | Playwright | |
| Lint / format | ESLint (flat config, `eslint-config-next`) + Prettier | |
| Package manager | npm, with committed `package-lock.json` | other lockfiles MUST NOT exist |
| Hosting | AWS Amplify Hosting (Next.js SSR) | staging and production; see §13.4 |
| Containers | Docker + Docker Compose | local development, CI and portability; see §13 |
| CI/CD | GitHub Actions | see §14 |

### 3.2 Changing the stack

Replacing any item in §3.1 requires a constitutional amendment (§16.2) that states the
compelling technical reason, the migration cost and the rollback plan. Minor and patch upgrades
of existing dependencies do not need an amendment.

## 4. Architecture Standards

### 4.1 Directory layout

```text
src/
  app/                    # Routes only: page.tsx, layout.tsx, loading/error/not-found,
                          # route.ts, sitemap.ts, robots.ts, opengraph-image.tsx
  components/
    ui/                   # Design-system primitives (Button, CategoryTag, TextField, …)
    layout/               # Header, Footer, Navigation, Breadcrumbs
    article/              # PostCard, HeroTile, PostMeta, ArticleBody, ShareBar, …
    engagement/           # LikeButton, CommentForm, CommentList, NewsletterForm
  server/
    db/                   # client.ts, schema/*.ts, seed.ts
    queries/              # Read/write functions; the only DB-aware layer above db/
    services/             # Business rules (likes, views, comments, newsletter, search)
    actions/              # Server Actions: validate → call service → return result
    integrations/         # Cloudinary, analytics server helpers
  lib/                    # Pure, framework-agnostic utilities (slugify, dates, seo helpers)
  config/                 # env.ts (validated env), site.ts (site constants)
  styles/                 # globals.css, tokens.css
drizzle/                  # Generated SQL migrations (committed)
scripts/                  # Operator CLI: content import, moderation, cache revalidation
tests/
  integration/            # Against a real PostgreSQL
  e2e/                    # Playwright
```

New top-level folders under `src/` require a plan-level justification.

### 4.2 Server Components, Client Components, Server Actions, Route Handlers

- **Reads** happen in Server Components that call query or service functions directly. Internal
  API routes MUST NOT be created only so that pages can fetch their own data.
- **Mutations triggered from the UI** (like, comment, newsletter) MUST be Server Actions in
  `src/server/actions/`. Each action follows: parse input with Zod, rate-limit, call one
  service function, then return `{ ok: true, data } | { ok: false, error }`.
- **Route Handlers** (`route.ts`) are used only for machine endpoints: `/api/health`, the view
  beacon (`POST /api/views`, so it can be sent via `navigator.sendBeacon`), and revalidation
  webhooks if added. Every handler that mutates state MUST verify the `Origin` header matches
  the site origin.
- Forms MUST work as progressive enhancement where feasible: comment and newsletter forms submit
  via `<form action={serverAction}>` and degrade to a full page submit without JavaScript.

### 4.3 Caching and revalidation

- Public read queries MUST be cached with Next.js Cache Components (`"use cache"`) and tagged
  with `cacheTag`: `posts`, `post:<id>`, `category:<id>`, `topic:<id>`, `tag:<id>`, `author:<id>`,
  `nav`, `tags`, `topics`, `authors`, `settings`, `trending`.
- Default `cacheLife`: article and category pages `hours`; homepage `minutes`; navigation and
  categories `days`.
- Exception to the defaults: queries that decide whether a post is visible (post by slug,
  listings, related, previous/next, sitemap) MUST use the `editorial` profile (stale 5 min,
  revalidate 10 min, expire 1 day) so §7.2's 15-minute rule holds without a scheduler. A lookup
  that finds nothing MUST use `seconds`, so a miss is never pinned.
- Content changes made via operator scripts or the management route (§7.1) MUST invalidate affected tags through the
  authenticated revalidation endpoint or script. Caches are invalidated by tag, never by
  redeploy.
- Per-visitor and per-reader data (has this visitor liked this post; is the reader signed in;
  has the reader saved this article or followed this topic) MUST NOT be part of the cached page.
  It is streamed in a `<Suspense>` boundary or resolved in the client island. Account pages are
  never cached in a shared cache and are sent with `Cache-Control: private, no-store`.
- Like, view and comment counts MAY be stale by up to 5 minutes on cached pages.

### 4.4 Error handling

- Every route segment that fetches data MUST have an `error.tsx` boundary rendering a
  design-system-styled message with a retry action. `src/app/global-error.tsx` MUST exist.
- Missing or unpublished resources MUST call `notFound()`, which returns HTTP 404 and renders
  `not-found.tsx`. They MUST NOT render an empty page with status 200.
- Services throw typed domain errors (`NotFoundError`, `ValidationError`, `RateLimitedError`,
  `ConflictError`). Actions map them to user-safe messages. Stack traces, SQL and internal
  identifiers MUST NOT reach the client.
- Unexpected errors are logged server-side with structured context (§10.4).

### 4.5 Environment configuration

- All environment variables MUST be parsed once, at startup, by a Zod schema in
  `src/config/env.ts`. The app MUST fail fast on missing or invalid values.
- Only variables prefixed `NEXT_PUBLIC_` reach the browser. The permitted public set is:
  `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`.
  Adding to this list requires a PR justification.
- `.env.example` MUST list every variable with a description and a safe dummy value. Real `.env*`
  files MUST be git-ignored.

### 4.6 External integrations

- Each external service MUST be wrapped by exactly one module in `src/server/integrations/`.
  No other code imports the vendor SDK.
- Integration calls MUST have timeouts (≤ 10 s) and MUST NOT block page rendering. A Cloudinary
  or analytics outage MUST NOT take down article pages.

## 5. Design and UX Standards

### 5.1 Source of truth

The Locapitol design system (Principle IV) defines the look: a white, square-cornered
magazine page, serif headlines (Cardo) over a quiet sans interface (Public Sans), and a single
saturated blue `accent` (`#2845d6`) for everything clickable or categorized. Photography
supplies the color; the chrome stays black, grey and blue.

When this section and the design system disagree on a value, the design system wins and this
section MUST be amended.

### 5.2 Design tokens

- All design tokens (color, type scale, spacing, radius, shadow, sizes, durations, easing) MUST
  be declared once in `src/styles/tokens.css` as CSS custom properties, mirroring the design
  system's `tokens.json` names exactly (e.g. `--color-accent`, `--space-30`, `--radius-pill`).
- Tokens MUST be exposed to Tailwind through `@theme`. Tailwind's default color palette MUST be
  reset (`--color-*: initial`) so only brand colors exist.
- Components MUST use tokens. Raw hex colors, raw `px` spacing and Tailwind arbitrary values
  (`p-[13px]`, `text-[#333]`) MUST NOT appear in components. Exceptions (e.g. a one-off image
  aspect ratio) require an inline comment.
- Key values (abbreviated; `tokens.json` is complete):
  - **Text colors:** `heading` #000, `body` #555, `meta` #757575 (the lightest grey allowed for
    readable text). `muted`, `faint` and `disabled` are decorative only.
  - **Surfaces:** `surface` #fff, `surface-soft` #fafafa, `surface-hover` #f5f5f5,
    `ink-dark` #111.
  - **Accent:** `accent` #2845d6 for pills, author names, meta icons, the section-heading bar,
    buttons, pager hover and title link hover. Never for large backgrounds or body text.
  - **Spacing scale:** 2, 6, 8, 12, 14, 16, 20, 22, 24, 30, 40 px. Grid gutters are `space-30`;
    homepage sections sit `space-40` apart.
  - **Radius:** `radius-none` for everything structural; `radius-pill` only for category pills,
    tags and pagers; `radius-circle` only for avatars and round social icons.
  - **Elevation:** no drop shadows. Separate with hairlines (`hairline`, `border-light`,
    `border-nav`). `shadow-press` is the only shadow and is used only for filled-button hover.

### 5.3 Typography

- **Cardo** (serif) is used for article and post titles and the comment-form heading.
  **Public Sans** is used for everything else. Both are loaded with `next/font/google` and
  `display: "swap"`, with weights limited to those used (Cardo 400/700; Public Sans
  300/400/500/600/700).
- Use the named type styles (`article-title` 38px, `hero-title` 28px, `post-title-lg` 20px,
  `post-title-md` 18px, `post-title-sm` 16px, `body` 14/21, `body-lg` 16/24, `section-title`
  14/600, `menu` 14/500, `meta` 10px, `category` 10px with 1px tracking, `button` 13/700 with
  1px tracking). New sizes MUST NOT be invented.
- Headlines use Title Case in content. Interface labels (section titles, menu, categories, meta,
  buttons) are uppercased by CSS (`text-transform: uppercase`). Source text MUST stay normal
  case for accessibility and SEO.
- In-article subheads (`h2`/`h3`) use the sans `content-heading` style, never serif.
- On viewports < 768 px, `article-title` MAY scale down to a minimum of 28px, using a single
  `clamp()` defined as a token.

### 5.4 Layout, grid and breakpoints

- Breakpoints (mobile-first, defined once as tokens): `sm` < 768px (mobile), `md` 768–1023px
  (tablet), `lg` 1024–1279px (laptop), `xl` ≥ 1280px (desktop).
- Content container: max width 1170px, centered, 15px side padding below `lg`.
- Category and article pages use a main column plus right sidebar at about 2:1 from `lg` up.
  The sidebar stacks below the main column on smaller screens.
- Homepage is a stack of blocks in this order: "Just in" headline ticker; top grid (story list,
  lead story, two supporting cards); Trending this week; What's new with a sidebar of the
  Community block and newsletter signup; Highlights slider; Latest news (paginated) with a
  sidebar of Most read and a tag cloud; Hot topics. Titled blocks open with a `SectionHeading`.
  Blocks with no content MUST NOT render.
- Topic, tag and author pages use the same main column plus right sidebar as category pages.
- Body text MUST be ≥ 14px. Interactive targets MUST be ≥ 44×44 px on touch viewports (padding
  may extend the hit area beyond the visual size).
- No horizontal scrolling at any width from 320px up.

### 5.5 Components

- UI MUST be built from the design system's component set, implemented as typed React
  components: Header, Footer, SectionHeading, PostCard, HeroTile, PostMeta, CategoryTag,
  ArticleBody, ShareBar, PrevNextPost, Pagination, Newsletter, TextField, Button,
  HighlightSlider, Ticker, TopGrid, ArchiveHeader (topic, tag and author headers), TipPanel,
  SaveButton and FollowButton. OpinionCard MAY be used only if a spec calls for it. New
  components are built from the existing tokens (§5.2).
- One component per concept. Variants are expressed with a typed `variant` prop, not copied
  components. A second near-duplicate component MUST be refactored into variants.
- Primitives in `components/ui/` MUST NOT contain data fetching or business logic.
- Icons are the design system's Font Awesome 4 glyph set rendered as inline SVG React components
  in `currentColor`. Icon fonts MUST NOT be loaded. Icons without visible text MUST have
  `aria-label` or an adjacent visually hidden label.

### 5.6 Interaction and motion

- Hover and focus states follow the design system: color transitions `duration-base` (0.2s),
  overlays `duration-slow` (0.3s), hero tiles `duration-hero` (0.35s), filled buttons darken
  with `shadow-press`, and the read-more rule grows 40 → 60px.
- Every interactive element MUST have a visible `:focus-visible` style with ≥ 3:1 contrast. Focus
  outlines MUST NOT be removed without replacement.
- All non-essential motion MUST be disabled under `prefers-reduced-motion: reduce`.
- The mobile navigation drawer MUST trap focus while open, close on `Escape`, and restore focus
  to its trigger.

### 5.7 Accessibility

- Target: **WCAG 2.2 AA**. Text contrast ≥ 4.5:1 (≥ 3:1 at 24px+ or bold 18.66px+), including
  text over photos (which MUST sit on the design system's hero gradient).
- One `<h1>` per page; heading levels MUST NOT skip.
- Landmarks: `<header>`, `<nav aria-label="Primary">`, `<main id="main">`, `<footer>`, with a
  "Skip to content" link as the first focusable element.
- Form fields MUST have programmatic labels. Errors MUST be announced (`aria-live="polite"`) and
  associated via `aria-describedby`.
- The UI MUST be fully keyboard-operable.

**Verify:** `@axe-core/playwright` runs on every E2E-visited page with zero serious or critical
violations; Lighthouse Accessibility ≥ 95.

## 6. Data and Database Standards

### 6.1 Schema management

- The Drizzle schema in `src/server/db/schema/` (one file per aggregate) is the single source of
  truth for the database structure.
- Migrations MUST be generated with `drizzle-kit generate`, reviewed, and committed under
  `drizzle/`. `drizzle-kit push` MUST NOT be used against any shared or production database.
- Migrations MUST be forward-only and backward-compatible with the currently deployed app
  version (expand → migrate → contract). Destructive changes (drop or rename column/table)
  require two releases: stop using it first, then drop.
- Generated migration SQL MUST NOT be edited after it has been merged to `main`.
- Migrations run as a separate step before the new app version receives traffic (§13.4), never
  lazily at request time.

### 6.2 Data model

Required tables (names are normative; columns listed are the minimum):

| Table | Purpose | Key columns and constraints |
| --- | --- | --- |
| `authors` | Article bylines (content records, not accounts) | `id`, `name`, `slug` UNIQUE, `bio`, `avatar_public_id` |
| `categories` | Navigation sections | `id`, `name` UNIQUE, `slug` UNIQUE, `description`, `nav_order` INT, `in_nav` BOOL, SEO fields |
| `posts` | Articles | `id`, `slug` UNIQUE, `title`, `excerpt`, `body_markdown`, `featured_image_public_id`, `featured_image_alt` NOT NULL when image set, `category_id` FK NOT NULL, `author_id` FK NOT NULL, `status` (`draft`, `scheduled`, `published`, `archived`), `published_at`, `updated_at`, `is_featured`, `like_count`, `view_count`, `comment_count`, SEO fields, `search_vector` |
| `tags` | Free-form labels | `id`, `name` UNIQUE, `slug` UNIQUE |
| `topics` | Curated editorial themes (featured on the homepage) | `id`, `name` UNIQUE, `slug` UNIQUE, `description`, `is_featured` |
| `post_tags` | Post↔tag | PK (`post_id`, `tag_id`), both FK `ON DELETE CASCADE` |
| `post_topics` | Post↔topic | PK (`post_id`, `topic_id`), both FK `ON DELETE CASCADE` |
| `post_likes` | One like per visitor per post | `post_id` FK, `visitor_id` UUID, `created_at`; UNIQUE (`post_id`, `visitor_id`) |
| `post_view_events` | View de-duplication | `post_id` FK, `visitor_id` UUID, `view_date` DATE; UNIQUE (`post_id`, `visitor_id`, `view_date`) |
| `comments` | Reader comments | `id`, `post_id` FK, `author_name` (1–80), `author_email` NULL (never displayed), `body` (2–2000), `status` (`pending`, `approved`, `rejected`, `spam`), `ip_hash`, `created_at` |
| `newsletter_subscribers` | Email list | `id`, `email` (normalized), UNIQUE on `lower(email)`, `status` (`active`, `unsubscribed`), `consent_at`, `source` |
| `rate_limits` | Fixed-window counters | `key`, `window_start`, `count`; PK (`key`, `window_start`) |
| `reader_accounts` | Optional reader accounts (Principle VI) | `id`, `email` (normalized) UNIQUE on `lower(email)`, `display_name`, `created_at`, `deleted_at` NULL |
| `reader_identities` | Linked sign-in providers | `account_id` FK `ON DELETE CASCADE`, `provider` (`google`, `apple`), `subject`; UNIQUE (`provider`, `subject`) |
| `reader_sessions` | Signed-in sessions | `token_hash` PK, `account_id` FK `ON DELETE CASCADE`, `created_at`, `expires_at` |
| `sign_in_tokens` | Emailed sign-in links | `token_hash` PK, `email`, `expires_at`, `used_at` NULL |
| `saved_articles` | Reader's saved list | PK (`account_id`, `post_id`), both FK `ON DELETE CASCADE`, `created_at` |
| `follows` | Followed topics and authors | `account_id` FK `ON DELETE CASCADE`, `topic_id` NULL, `author_id` NULL, exactly one set; UNIQUE per account and target, `created_at` |
| `tips` | Reader tips for the newsroom | `id`, `message` (10–5000), `name` NULL, `contact_email` NULL, `author_id` NULL FK, `source`, `ip_hash`, `status` (`new`, `read`, `spam`), `created_at` |

Feature 003 adds `content_changes` (`id`, `entity`, `entity_id`, `action`, `summary`,
`ip_hash`, `created_at`): one row per change made on the management route, kept at least 90
days.

Feature 002 also adds: `posts.standfirst` NULL and `posts.lead_caption` NULL; `authors.role` NULL
and `authors.joined_year` NULL; `topics.key_post_id` NULL FK; and a single-row editor setting for
the Community category.

**SEO fields** (on `posts` and `categories`): `seo_title` (≤ 60 chars) NULL, `seo_description`
(≤ 160 chars) NULL, `og_image_public_id` NULL, `canonical_url` NULL. When NULL, values are derived
(§9.1).

### 6.3 Integrity rules

- Every foreign key MUST be declared with an explicit `ON DELETE` behavior: `CASCADE` for join
  and engagement tables, `RESTRICT` for `posts.category_id` and `posts.author_id`.
- Enumerations (`status` columns) MUST be PostgreSQL enums or `CHECK` constraints, not free text.
- Length limits enforced in Zod MUST also be enforced in the database (`varchar(n)` or `CHECK`).
- `published_at` MUST be NOT NULL when `status` is `published` or `scheduled` (`CHECK`).
- Slugs MUST match `^[a-z0-9]+(?:-[a-z0-9]+)*$` (`CHECK`) and are immutable once published.
  Changing a published slug requires a redirect entry (§9.5).
- Timestamps are `timestamptz`, stored in UTC; formatting to the reader's display happens at
  render.
- Denormalized counters (`like_count`, `view_count`, `comment_count`) MUST be updated in the same
  transaction as the event row that changes them. A reconciliation script in `scripts/` MUST be
  able to recompute them from source tables.

### 6.4 Indexes

At minimum:

- `posts (status, published_at DESC)` for latest lists.
- `posts (category_id, status, published_at DESC)` for category pages.
- `posts (is_featured, published_at DESC) WHERE status = 'published'`.
- GIN index on `posts.search_vector`.
- `comments (post_id, status, created_at)`.
- `post_view_events (post_id, view_date)` for trending.
- Reverse join indexes: `post_tags (tag_id)`, `post_topics (topic_id)`.

Every new query that filters or sorts on an unindexed column in a table expected to exceed 10,000
rows MUST justify the missing index in its PR.

### 6.5 Query standards

- All queries MUST use Drizzle's query builder or the `sql` tagged template with bound
  parameters. String concatenation or `sql.raw()` with any external input MUST NOT be used.
- List queries MUST select only the columns the view needs (no `body_markdown` in card lists)
  and MUST be paginated or limited (default page size 12, hard max 50).
- N+1 queries are prohibited. Related data (category, author, tags) is loaded with joins or a
  single batched query.
- Multi-statement writes MUST run in a transaction.
- The connection pool is created once per process (`src/server/db/client.ts`), with
  `max` set via env (default 10).

### 6.6 Seed data

`src/server/db/seed.ts` MUST be idempotent (upsert by slug) and seed: the eight categories, with
the five navigation categories (Politics, Leadership, Policies, Opinion, Editorial) at `nav_order`
1–5 and `in_nav` true, and Business, Community and Gallery with `in_nav` false; at least one
author, and sample posts for local development only. Production seeding MUST be limited to
categories.

## 7. Content Publishing Standards

### 7.1 Content management

Editorial content (posts, authors, categories, tags, topics, comment moderation) is managed in
two ways, which MUST share the same service functions and Zod schemas:

**Operator scripts** in `scripts/`, run by people who hold database credentials. Typical flows:
import a Markdown file with YAML front-matter as a post, publish or unpublish, upload a featured
image to Cloudinary, moderate comments.

**The management route** `/manage/**` (feature 003):

- It is off unless the server flag `FEATURE_MANAGE_ROUTE` is true for that environment. While
  off, every `/manage` page and action MUST answer 404 and change nothing.
- It MUST NOT be enabled in production. The production deploy MUST refuse a release whose
  production configuration enables it. It has no sign-in (owner decision, 2026-12-09); adding
  one requires amending §15.1 first.
- Changes are made only through Server Actions under `/manage`; no other HTTP endpoint may
  create, edit, publish or delete editorial content.
- Every change MUST be rate-limited (§11.4), validated, run in a transaction, recorded in
  `content_changes`, refuse to overwrite a record changed since it was loaded, and trigger
  cache revalidation for affected tags.
- `/manage` responses are dynamic, `Cache-Control: private, no-store`, `noindex, nofollow`, and
  never linked from public pages.

Both ways: every change MUST validate input with the same Zod schemas the app uses, run in a
transaction, report what changed, and trigger cache revalidation for affected tags.

- Drizzle Studio MAY be used locally for inspection. It MUST NOT be exposed on any network.

### 7.2 Publication rules

- Only posts with `status = 'published'` and `published_at <= now()` are public. A single query
  helper (`publishedPostsWhere()`) MUST be used by every public query; ad-hoc status filters are
  prohibited.
- `scheduled` posts become public automatically when `published_at` passes. Cache lifetimes MUST
  allow this within 15 minutes.
- `archived` posts return HTTP 410 and are removed from the sitemap.

### 7.3 Article content

- Bodies are Markdown (CommonMark + GFM tables) rendered on the server to HTML, then sanitized
  with an allowlist (headings h2–h4, paragraphs, lists, links, emphasis, blockquote, code,
  tables, images, figure/figcaption). Raw HTML in Markdown MUST be stripped.
- Images in article bodies MUST be Cloudinary assets with alt text, rendered via `next/image`.
- External links in article bodies MUST carry `rel="noopener noreferrer"`. Links to the site's own
  articles MUST be relative.
- Required at publish time: title (≤ 110 chars), excerpt (≤ 200 chars), category, author,
  featured image with alt text, ≥ 1 tag. The import script MUST reject posts missing these.
- Reading time is derived from word count (200 wpm, rounded up). It is not stored manually.

### 7.4 Editorial voice in UI copy

Follow the design system's content fundamentals: headlines in Title Case; dates spelled out
("July 2, 2026"); bylines "By {Author}"; calls to action address the reader as "you"; no emoji.

### 7.5 Privacy policy page

The privacy policy is static, version-controlled content (MDX or TSX) at `/privacy-policy`. It
MUST describe every cookie set (`tc_vid`, consent cookie, GA4 cookies), what is stored for
comments, newsletter subscribers, reader accounts (including Google and Apple sign-in) and tips,
retention periods, and how to delete an account or request deletion. Any PR that
adds a cookie, a tracker or a new stored personal field MUST update this page in the same PR.

## 8. Reader Engagement Standards

### 8.1 Search

- Implemented with PostgreSQL full-text search: `posts.search_vector` is a generated `tsvector`
  column weighting title (A), excerpt and tag names (B), and body (C), with a GIN index.
  Category and tag filters are applied as SQL `WHERE` clauses.
- Queries are parsed with `websearch_to_tsquery('english', …)`. Input is trimmed, limited to 100
  characters, and rate-limited.
- Results return only published posts, ranked by `ts_rank` then recency, paginated (12 per page).
- The search page renders on the server from the `q` query parameter so results have shareable
  URLs, and it is `noindex, follow`.
- An external search service MUST NOT be introduced without amendment (Principle X).

### 8.2 Social sharing

- Share buttons are plain links to platform share-intent URLs (Facebook, X, LinkedIn, WhatsApp,
  email) plus "copy link". On supporting devices, `navigator.share` MAY be offered.
- Third-party share SDKs or widgets MUST NOT be loaded.
- Shared URLs are the article's canonical URL with `utm_source`/`utm_medium=social` added.

### 8.3 Likes

- A like is identified by (`post_id`, `visitor_id`) and enforced by the unique constraint.
  Liking twice is idempotent. Unliking deletes the row. Counter updates are transactional.
- The like button is a Client Component with optimistic UI that reconciles with the server
  result.
- Rate limit: 30 like/unlike actions per visitor per minute.

### 8.4 Views

- A view is recorded by `POST /api/views` sent via `navigator.sendBeacon` after the article has
  been visible for ≥ 5 seconds. Server-side rendering MUST NOT count views.
- De-duplication: at most one counted view per (`post_id`, `visitor_id`, UTC day), enforced by the
  unique constraint with `ON CONFLICT DO NOTHING`. `view_count` increments only when a row is
  inserted.
- Requests with a known bot user-agent, or without the visitor cookie, are ignored.
- `post_view_events` older than 90 days MAY be pruned after "trending" calculations no longer
  need them. `view_count` is retained.
- **Trending** is the published posts with the most counted views in the last 7 days, computed by
  a cached query (`cacheLife` ≤ 1 hour).

### 8.5 Comments

- Comment fields: name (required, 1–80), email (optional, never displayed, used only for
  moderation contact), body (required, 2–2000 chars). Plain text only; line breaks preserved;
  URLs shown as text, not links.
- **Moderation default:** new comments are `pending` and not displayed until approved via an
  operator script. The reader sees "Your comment is awaiting moderation."
- **Spam prevention (all MUST):** a hidden honeypot field; a minimum 3-second form-fill time
  checked server-side using a signed timestamp; rate limit of 3 comments per `ip_hash` per 10
  minutes and 20 per day; rejection of bodies containing more than 2 URLs; and a duplicate-body
  check per post within 24 hours. Rejected spam MAY be stored with status `spam` for review.
- A CAPTCHA (e.g. Cloudflare Turnstile) MAY be added later by amendment if these measures prove
  insufficient.
- Approved comments render in chronological order on the server, paginated after 50.

### 8.6 Newsletter subscription

- Email is validated by Zod, trimmed and lowercased before storage. Duplicates are prevented by
  the unique index on `lower(email)`.
- Re-subscribing an existing address MUST return the same success message as a new subscription,
  so the form does not reveal whether an address is on the list. A previously `unsubscribed`
  address is reactivated.
- Rate limit: 5 attempts per `ip_hash` per hour. Honeypot field required.
- The form records `consent_at` and the page `source` it was submitted from.
- Sending email and double opt-in are out of scope (§1.3). When an email provider is adopted, the
  newsletter service MUST be extended with double opt-in.

### 8.7 Tags and topics

- **Tags** are many granular labels per post (e.g. "Inflation"). **Topics** are a small curated set
  of editorial themes (e.g. "Elections 2027") that can be featured on the homepage.
- Tags render as `CategoryTag` pills linking to `/tag/<slug>`; topics link to `/topic/<slug>`.
  Search result pages, including `/search?tag=` and `/search?topic=`, remain `noindex`.
- Topic, tag and author pages follow the category page rules: 404 for unknown or empty pages,
  pagination and canonicals per §9.2, and the route gate's status codes.
- **Related articles** (post page): up to 4 published posts, ranked by number of shared tags and
  topics, then same category, then recency, excluding the current post.

### 8.8 Reader accounts

- Sign-in, Save and Follow are Server Actions with the same no-JavaScript Post/Redirect/Get
  fallback as comments. A signed-out reader who uses Save or Follow is sent to `/sign-in` and
  returned to the same page (same-origin paths only) with the action completed.
- Requesting a sign-in link MUST return the same message whether or not the email has an
  account, so the form does not reveal who is registered.
- The saved list and Following feed show only published posts, newest first, paginated.
- Account deletion is self-service from `/account`.

### 8.9 Tips

- Tip forms (author, category and topic pages) are open to anonymous readers. They use the
  comment spam defences (honeypot, signed timestamp, link limit, duplicate check) and a rate
  limit of 3 per `ip_hash` per hour.
- Tips are stored in `tips`, read and deleted through operator scripts (§7.1), never displayed
  publicly, and pruned after 12 months unless a shorter period is configured.

## 9. SEO and Discoverability Standards

### 9.1 Metadata

- Title format: `{Page Title} | Towncrier`. The homepage uses `Towncrier — {tagline}`. Titles are
  ≤ 60 characters where possible, using `seo_title` when set and otherwise `title`.
- Description: `seo_description`, else `excerpt`, else category `description`. Truncate to ≤ 160
  characters at a word boundary.
- `metadataBase` is set from `NEXT_PUBLIC_SITE_URL` in the root layout. All canonical and OG URLs
  are absolute.
- Open Graph: `og:type` (`article` for posts, `website` otherwise), `og:title`, `og:description`,
  `og:url`, `og:image` (1200×630 via Cloudinary transformation), `og:site_name`, and on articles
  `article:published_time`, `article:modified_time`, `article:section`, `article:tag`.
- Twitter/X: `summary_large_image` card with title, description and image.

### 9.2 Canonical URLs and pagination

- Every indexable page declares a self-referencing canonical URL with no tracking parameters.
- Paginated category pages: page 1's canonical is `/category/[slug]` (no `?page=1`). Page N ≥ 2
  is canonical to itself, has a unique title suffix ("— Page N"), and is indexable. Pagination
  links are real `<a href>` elements. Out-of-range pages return 404.
- `?page=1` MUST permanently redirect (308) to the parameterless URL.

### 9.3 Structured data (JSON-LD)

- **Article pages:** `NewsArticle` with `headline`, `description`, `image` (≥ 1200 px wide),
  `datePublished`, `dateModified`, `author` (`Person` with `name` and `url`), `publisher`
  (`Organization` with name and logo), `mainEntityOfPage`, `articleSection` and `keywords`.
- **Article, category, topic, tag and author pages:** `BreadcrumbList` that matches the visible
  breadcrumb (e.g. Home → Category → Article).
- **Author pages:** `ProfilePage` with a `Person` main entity. **Topic and tag pages:**
  `CollectionPage`.
- **Homepage:** `WebSite` with a `SearchAction` pointing to `/search?q={search_term_string}`, plus
  `Organization`.
- JSON-LD is generated by typed helpers in `src/lib/seo/` and MUST pass Google's Rich Results
  Test (verified manually before first release and after changes to the helpers).

### 9.4 Sitemap and robots

- `src/app/sitemap.ts` generates `/sitemap.xml` from the database: homepage, privacy policy,
  Terms of Use, every category, topic, tag and author with at least one published post (and
  their paginated pages), and every published article with `lastModified` = `updated_at`.
  Drafts, scheduled, archived, empty archives, search, sign-in, account and `/manage` URLs MUST
  be excluded.
- If published posts exceed 45,000, the sitemap MUST be split with `generateSitemaps`.
- The sitemap is cached and revalidated with the `posts` tag.
- `src/app/robots.ts` allows all user agents, disallows `/api/`, `/search`, `/sign-in`,
  `/account`, `/auth/` and `/manage`, and references the
  sitemap URL. Non-production environments MUST return `Disallow: /` and send
  `X-Robots-Tag: noindex` on every response.

### 9.5 URLs, links and semantics

- Slugs are lowercase ASCII, hyphen-separated, ≤ 80 characters, generated from the title at
  import time and immutable once published. Changed slugs are served with a 308 redirect from a
  `slug_redirects` table.
- Internal navigation MUST use `next/link` rendering real `<a href>`. Navigation driven only by
  `onClick` is prohibited.
- Use semantic HTML: `<article>` for posts, `<time dateTime>` for dates, `<nav>` for menus and
  breadcrumbs, `<figure>`/`<figcaption>` for captioned images.
- Every content image MUST have meaningful alt text. Decorative images use `alt=""`. Featured
  image alt text is required data (§6.2).

## 10. Analytics, Performance and Observability Standards

### 10.1 Google Analytics 4

- GA4 is loaded with `@next/third-parties/google` (`GoogleAnalytics`) only when
  `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set and only in production.
- **Consent first:** Google Consent Mode v2 defaults to `denied` for `analytics_storage`,
  `ad_storage`, `ad_user_data` and `ad_personalization`. A minimal design-system-styled consent
  banner sets `analytics_storage` to `granted` only on explicit acceptance. The choice is stored
  in a first-party cookie for 6 months. Ad signals stay denied permanently.
- Page views: GA4 enhanced-measurement page views, including App Router client navigations.
- Engagement events (exact names, snake_case): `article_like`, `article_share` (param `method`),
  `comment_submit`, `newsletter_subscribe`, `search` (param `search_term`), `article_read_75`
  (75% scroll depth). Event names live in one typed module. No ad-hoc `gtag` calls.
- No personal data (emails, names, comment text) may be sent to GA4.

### 10.2 Images and media

- All images go through `next/image` with a Cloudinary loader (`f_auto,q_auto`, width-based
  transformations), explicit `sizes`, and lazy loading by default.
- Exactly one image per page, the LCP image (lead story or article featured image), uses
  `priority` (`preload`). No other image may.
- Card images use a 3:2 aspect ratio; reserved space prevents layout shift. Placeholders use the
  `surface-placeholder` token.

### 10.3 Performance budgets

| Metric | Budget | Enforcement |
| --- | --- | --- |
| LCP (p75 mobile) | ≤ 2.5 s | Lighthouse CI lab proxy, field data via GA4 Web Vitals |
| INP (p75) | ≤ 200 ms | field data |
| CLS (p75) | ≤ 0.1 | Lighthouse CI |
| Lighthouse Performance (mobile) | ≥ 90 | CI, fails PR |
| Application JS per route, first load (gzip) | ≤ 25 KB | CI bundle check, fails PR |
| Framework runtime, first load (gzip) | measured (129 KB at v1.1.0) | CI bundle check, reported only |
| Server response for cached page | ≤ 200 ms p95 | production monitoring |
| Any single DB query in a request | ≤ 50 ms p95 at 10k posts | integration test with seeded data |

- Third-party scripts other than GA4 MUST NOT be loaded. GA4 loads with `afterInteractive` or a
  later strategy.
- The budgets apply to public pages. `/manage/**` is exempt from the Lighthouse and per-route
  bundle budgets, but MUST NOT add JavaScript or CSS to any public page's first load.
- Web Vitals are reported to GA4 via `useReportWebVitals`.

### 10.4 Logging and monitoring

- Server logs are structured JSON lines on stdout (`level`, `msg`, `route`, `requestId`,
  `durationMs`, `error`), produced by a single logger module.
- Logs MUST NOT contain secrets, full emails, raw IPs, or comment bodies.
- `/api/health` returns `200 {"status":"ok"}` when the app can run `SELECT 1` within 2 s,
  otherwise `503`. It is uncached and excluded from analytics.
- Error tracking (e.g. Sentry) MAY be added by amendment. Until then, error logs are the source
  of truth.

## 11. Security Standards

### 11.1 Input validation and output encoding

- See Principle VII. Every external input (form data, query params, route params, headers used
  in logic, beacon bodies, operator script input) passes a Zod schema with explicit length
  limits.
- Route params (`slug`, `page`) are validated. Invalid values call `notFound()` before any
  query runs.
- React's default escaping is relied on for all reader-generated text.

### 11.2 Injection prevention

- SQL: parameterized queries only (§6.5). Full-text queries use `websearch_to_tsquery` with a
  bound parameter.
- XSS: no unsanitized HTML (Principle VII). A strict Content Security Policy is set via headers:
  `default-src 'self'`; scripts limited to `'self'`, a per-request nonce, and Google Tag Manager
  and Analytics hosts; images from `'self'`, `res.cloudinary.com` and `data:`;
  `form-action 'self'`, plus `https://accounts.google.com` and `https://appleid.apple.com` only
  while reader accounts are enabled (sign-in redirects after a form POST);
  `frame-ancestors 'none'`.
- Additional headers on every response: `Strict-Transport-Security` (production),
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` disabling unused features.

### 11.3 CSRF

- Reader sessions (Principle VI) are the only authenticated sessions. Server Actions rely on
  Next.js's built-in Origin/Host check; this includes every `/manage` action (§7.1). Mutating POST Route Handlers MUST reject requests
  whose `Origin` does not match `NEXT_PUBLIC_SITE_URL`, with one named exception: Apple's OAuth
  `form_post` callback. OAuth provider callbacks reached by a GET redirect (Google) carry no
  `Origin` header; they are validated by `state`, PKCE and `nonce` instead. OAuth flows MUST
  use `state`, PKCE where the provider supports it, and `nonce` for OpenID Connect. Where a provider does not support PKCE (Apple), `state` and `nonce` are both required.
- Sign-in, sign-out, account deletion and every account mutation MUST be POST requests, except
  the OAuth provider callback that completes a sign-in the reader started with a POST. A GET on
  an emailed sign-in link MUST only show a confirm button, so link scanners cannot use it up.
- Post-sign-in redirects accept only same-origin relative paths.
- All cookies set by the app are `SameSite=Lax` or stricter, with one exception: the Apple OAuth
  state cookie is `SameSite=None; Secure; HttpOnly`, scoped to `/auth`, and expires within 10
  minutes, because Apple's `form_post` callback is a cross-site POST.
- Endpoints that operators use to trigger revalidation MUST require a bearer secret
  (`REVALIDATE_SECRET`), compared in constant time.

### 11.4 Rate limiting

- Implemented once, in `src/server/services/rate-limit.ts`, using the `rate_limits` table
  (fixed window, atomic `INSERT … ON CONFLICT … DO UPDATE`). Expired windows are pruned daily.
- Keys combine the action and the `ip_hash` (and `visitor_id` where relevant). Limits are
  defined per action in one config object (see §8). Sign-in link requests are limited to 5 per
  `ip_hash` and 3 per email per hour. Exceeding a limit returns a friendly
  "Please try again shortly" error and HTTP 429 from Route Handlers.
- The client IP is read only from the trusted proxy header configured by `TRUSTED_PROXY_HEADER`.
  It is never trusted from arbitrary `X-Forwarded-For` values.

### 11.5 Secrets and configuration

- Secrets (`DATABASE_URL`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_API_KEY`, `IP_HASH_SECRET`,
  `REVALIDATE_SECRET`, `FORM_SIGNING_SECRET`, `AUTH_SECRET`, the Google and Apple client
  secrets and keys, and the email provider key) live only in environment variables or the host's
  secret store. They MUST NOT be committed, logged, baked into Docker images, or prefixed
  `NEXT_PUBLIC_`.
- Exception for AWS Amplify Hosting, which does not pass environment variables to the SSR
  runtime: the `amplify.yml` build MAY write the server variables to `.env.production` inside
  the build, and nowhere else. The build MUST NOT print them, and the file MUST NOT reach
  `public/`, `.next/static` or any client bundle. Values are set in the Amplify console per
  branch (or AWS Secrets Manager), never in the repository.
- Modules that read secrets import `server-only`. A client bundle containing a secret name is a
  release blocker.
- CI uses GitHub Actions encrypted secrets. Secret scanning (gitleaks or GitHub secret scanning)
  runs on every PR.

### 11.6 Cloudinary

- Uploads happen only server-side, from operator scripts or from `/manage` Server Actions (§7.1),
  using signed uploads with the API secret. The management page sends the file to the app's own
  server, never directly to Cloudinary. Unsigned upload presets MUST NOT exist on the Cloudinary
  account. The browser never uploads to Cloudinary.
- Every upload path restricts formats (jpg, png, webp, avif), enforce a maximum size of 10 MB, and
  place assets in a `towncrier/{env}/` folder.
- The database stores only Cloudinary `public_id`s, never full signed URLs. Delivery URLs are
  built by the integration module.

### 11.7 Database security

- Production connections MUST use TLS (`sslmode=require` or stricter).
- The application database role has DML rights only (SELECT/INSERT/UPDATE/DELETE). DDL runs only
  in the migration step with a separate migration role.
- The database port MUST NOT be exposed publicly. In Compose it is reachable only on the internal
  network (and on localhost for development). Exception: when the application host has no fixed
  egress IP addresses (AWS Amplify), a managed provider's public endpoint (Neon) is acceptable,
  provided it enforces TLS, every role has a generated password of ≥ 32 characters, and IP
  allow-listing is enabled for any access path that does have fixed addresses.
- Automated daily backups with ≥ 7 days retention are required in production. Neon's
  point-in-time restore satisfies this when the plan's history retention is ≥ 7 days. A restore
  MUST be tested before first launch.

### 11.8 Dependencies

- `npm audit --audit-level=high` runs in CI. High or critical vulnerabilities in production
  dependencies block merge unless a waiver records why it is not exploitable.
- Dependabot (or Renovate) is enabled for npm, Docker and GitHub Actions.

## 12. Testing and Quality Standards

### 12.1 TypeScript

- `strict: true`, plus `noUncheckedIndexedAccess`, `noImplicitOverride` and
  `noFallthroughCasesInSwitch` MUST be enabled.
- `any` MUST NOT be used. Where it is truly unavoidable (e.g. an untyped third-party boundary),
  use `unknown` and narrow it. If `any` remains, add
  `// eslint-disable-next-line @typescript-eslint/no-explicit-any -- <reason>`.
- `@ts-ignore` is prohibited. `@ts-expect-error` requires a reason comment.
- Non-null assertions (`!`) MUST NOT be used on data from the database or the network.
- Database row types are inferred from the Drizzle schema (`$inferSelect`/`$inferInsert`). Types
  derived from Zod use `z.infer`. Hand-written duplicates of these types are prohibited.

### 12.2 Naming and organization

| Item | Convention | Example |
| --- | --- | --- |
| React component file and export | PascalCase, one component per file | `PostCard.tsx` |
| Other TS modules | kebab-case | `rate-limit.ts` |
| Functions and variables | camelCase, verb-first for functions | `getPublishedPostBySlug` |
| Constants | SCREAMING_SNAKE_CASE for true constants | `MAX_COMMENT_LENGTH` |
| Types and interfaces | PascalCase, no `I` prefix | `PostSummary` |
| DB tables and columns | snake_case, plural tables | `post_likes.visitor_id` |
| Server Actions | `<verb><Noun>Action` | `submitCommentAction` |
| Query functions | `get…`, `list…`, `count…`, `insert…`, `update…`, `delete…` | `listPostsByCategory` |
| Test files | `*.test.ts(x)` beside the source; integration and E2E in `tests/` | |

- Files ≤ 300 lines and functions ≤ 50 lines are the norm. Exceeding either SHOULD be justified
  in review.
- Utilities go in `src/lib/` only when used by ≥ 2 modules. Otherwise they stay local.
- Named exports only, except where Next.js requires default exports (pages, layouts, special
  files).

### 12.3 Lint and format

- ESLint (flat config) extends `next/core-web-vitals` and `next/typescript`, with
  `@typescript-eslint/no-explicit-any: error`, `jsx-a11y` recommended rules, the import
  boundaries from Principle II, and `no-console` (except in the logger and `scripts/`).
- Prettier formats all files. CI runs `prettier --check`. Formatting is never debated in review.
- Lint warnings are treated as errors in CI (`--max-warnings 0`).

### 12.4 Test requirements

| Level | Tool | Scope (MUST cover) | Gate |
| --- | --- | --- | --- |
| Unit | Vitest | every service function; every Zod schema; `src/lib` utilities (slug, reading time, SEO helpers, JSON-LD builders, Markdown sanitizer) | ≥ 80% line coverage on `src/server/services` and `src/lib` |
| Component | Vitest + RTL | every Client Component's states (idle, pending, success, error) | runs in CI |
| Integration | Vitest + real PostgreSQL (Docker service) | every query module; like/view idempotency; comment moderation filtering; newsletter duplicate handling; rate limiting; migrations apply cleanly from empty | runs in CI |
| E2E | Playwright (Chromium; WebKit mobile viewport for smoke) | the critical journeys below | runs in CI on production build |

**Critical E2E journeys:**

1. Homepage renders featured, latest, trending and category sections. Primary nav lists the
   five categories from the DB.
2. Navigate homepage → category page → paginate → article.
3. The article page shows title, author, date, featured image, tags, share links, like and
   view counts, and related articles.
4. Like an article; the count increments once; reloading keeps the liked state; a second like
   does not double-count.
5. Submit a comment; see the moderation notice; it appears after approval through the script.
6. Newsletter subscribe; a duplicate subscribe shows the same message and creates no duplicate
   row.
7. Search by keyword and by tag returns only published posts.
8. A draft post's URL returns 404 and is absent from `/sitemap.xml`.
9. With JavaScript disabled: article HTML contains title, canonical, OG tags and JSON-LD.
10. `robots.txt` and `sitemap.xml` are valid. Axe reports no serious or critical violations on
    every visited page.

- Tests MUST NOT depend on execution order or on production data. Each integration and E2E run
  starts from migrated, seeded fixtures.
- Flaky tests are fixed or quarantined within 2 working days, with a linked issue.

## 13. Docker, Hosting and Deployment Standards

### 13.1 Dockerfile

The Dockerfile serves local development, CI and portability to any container host; staging and
production run on AWS Amplify (§13.4) and do not use the image.

- A multi-stage `Dockerfile` with stages `deps` (`npm ci`), `builder` (`next build` with
  `output: "standalone"`) and `runner`.
- Base image `node:26-alpine` (or the current LTS), pinned by version tag. Production images
  SHOULD also pin by digest.
- The runner runs as a non-root user, contains only the standalone output, `public/`,
  `.next/static` and migration assets, sets `NODE_ENV=production`, and exposes port 3000.
- A `.dockerignore` excludes `node_modules`, `.next`, `.git`, `.env*`, tests and local assets
  not needed at runtime.
- Target runner image size: ≤ 250 MB.
- `HEALTHCHECK` calls `/api/health`.
- No secrets in build args or layers. Only `NEXT_PUBLIC_*` values MAY be passed at build time.

### 13.2 Docker Compose (local development)

- `compose.yaml` defines `db` (`postgres:18-alpine`, named volume `pgdata` for persistence,
  `pg_isready` health check, port bound to `127.0.0.1:5432` only) and `app` (depends on `db`
  being healthy).
- A one-off `migrate` service (or `npm run db:migrate`) applies migrations, and `npm run db:seed`
  seeds data.
- A new developer MUST get a running site with seeded content using only the documented commands
  from `README.md`, in ≤ 3 commands after cloning (e.g. `cp .env.example .env`,
  `docker compose up -d`, `npm run db:setup`).
- Tests use a separate database (`towncrier_test`), never the development database.

### 13.3 Environments

| Environment | Branch / trigger | Indexing | Data |
| --- | --- | --- | --- |
| Local | developer machine | blocked | seed data |
| Preview / staging | PR or `main` (Amplify branch `main`) | blocked (`noindex` + `Disallow: /`) | seed or anonymized copy (Neon branch `staging`) |
| Production | version tag `v*` (Amplify branch `production`) | allowed | live (Neon branch `production`) |

Environment differences are expressed only through environment variables, never code branches
on environment names (except the indexing guard and analytics enablement).

### 13.4 Deployment

- Staging and production run on AWS Amplify Hosting (Next.js SSR) with Neon PostgreSQL.
- The same Git SHA is promoted from staging to production: production builds exactly the commit
  that passed on staging, from the committed `package-lock.json`. Amplify automatic builds are
  off; only the Deploy workflow starts builds.
- Release order: (1) run migrations with the migration role against Neon's direct (unpooled)
  endpoint; (2) start the Amplify build for the SHA, which Amplify switches to atomically only if
  the build succeeds; (3) wait for `/api/health` to pass and report that SHA as `version`; (4) if
  it fails, redeploy the previous SHA. Migrations are backward compatible (§6.1), so the previous
  version keeps working.
- The application connects through Neon's pooled endpoint with a small pool per instance
  (`DB_POOL_MAX`).
- The application is stateless. Host-specific configuration lives only in `amplify.yml` and the
  deploy workflow; no Amplify or AWS APIs may be used in application code, so the Docker image
  can run on any OCI-compatible host if hosting changes.

## 14. Git and CI/CD Standards

### 14.1 Branching

- `main` is always deployable and protected: no direct pushes, linear history, required status
  checks, ≥ 1 approving review.
- Work happens on short-lived branches (≤ 5 working days) from `main`:
  - Spec Kit features: `NNN-short-name` (e.g. `003-post-likes`), as created by `/speckit-specify`.
  - Other work: `feat/…`, `fix/…`, `chore/…`, `docs/…`, `refactor/…`, `test/…`, `ci/…`.
- Merge by squash. The squash title follows the commit convention.

### 14.2 Commits

- Conventional Commits: `<type>(<optional scope>): <imperative summary>`, ≤ 72 characters. Types:
  `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
  Breaking changes use `!` and a `BREAKING CHANGE:` footer.
- Enforced by commitlint in CI on the PR title.

### 14.3 Pull requests

Every PR MUST:

- Link its spec or issue and state which acceptance scenarios it satisfies.
- Be focused. A PR SHOULD stay under 400 changed lines, excluding generated migrations, lockfiles
  and fixtures.
- Include screenshots (mobile 375px and desktop 1280px) for UI changes.
- Include a "Constitution compliance" checklist confirming Principles I–X and §15, with any
  deviation linked to a recorded waiver.
- Include new or changed migrations and explain their backward compatibility.
- Update `.env.example`, `README.md` and the privacy policy when relevant.

### 14.4 CI pipeline (GitHub Actions, on every PR and push to `main`)

Jobs (all required for merge):

1. **install**: `npm ci` with cache.
2. **lint**: `eslint --max-warnings 0`, `prettier --check`, category-literal grep (Principle III),
   `dangerouslySetInnerHTML` grep (Principle VII).
3. **typecheck**: `tsc --noEmit`.
4. **unit**: Vitest with coverage thresholds.
5. **integration**: PostgreSQL 18 service container; `drizzle-kit migrate` from empty; Vitest
   integration suite.
6. **migration-check**: `drizzle-kit generate` produces no diff (schema and migrations in sync);
   `drizzle-kit check` passes.
7. **build**: `next build` succeeds; first-load JS budget check.
8. **e2e**: Playwright against the production build and a seeded database, with axe checks.
9. **lighthouse**: Lighthouse CI on `/`, a category page and an article page against the budgets
   in §10.3.
10. **security**: `npm audit --audit-level=high`, secret scan.
11. **docker**: build the production image as a portability check (not pushed; §13.1).

### 14.5 CD

- Merge to `main` → deploy to staging (Amplify branch `main`) automatically.
- Production deploy is triggered by pushing a SemVer tag `vX.Y.Z` on a commit already verified
  on staging, and requires manual approval through a GitHub Environment. The workflow then moves
  the Amplify `production` branch to that commit and runs the release order in §13.4.
- Every deploy records the Git SHA in `/api/health` output (`"version"`).
- The production deploy MUST fail while the production configuration enables the management
  route (§7.1).

## 15. Architectural Constraints

These constraints are absolute. Violating any of them blocks merge. Waivers are not available
for constraints 1, 6 and 8; they require a constitutional amendment.

1. **No authentication beyond optional, passwordless reader accounts** (§1.3, Principle VI):
   no passwords, roles, editor or admin login, or other identity providers.
2. **No unnecessary enterprise-level complexity:** no microservices, message queues, Redis,
   GraphQL layer, DI containers or generic repository frameworks (Principle X).
3. **No duplicated business logic:** each rule lives in one service function (Principle II).
4. **No hardcoded content categories** in presentation or service code (Principle III).
5. **No direct database queries inside presentation components:** `src/app/**` and
   `src/components/**` never import the DB client, schema or `drizzle-orm` (Principle II).
6. **No private credentials in client-side code:** only the allowlisted `NEXT_PUBLIC_*` variables
   reach the browser (§4.5, §11.5).
7. **No unnecessary Client Components:** every `"use client"` file must be justified by
   interactivity (Principle I).
8. **No SEO that depends only on client-side rendering:** metadata, structured data, links and
   article content are server-rendered (Principle V).
9. **No unoptimized images or unnecessary external dependencies:** `next/image` + Cloudinary
   only; new dependencies require justification (§10.2, Principle X).
10. **No arbitrary deviation from the design system:** tokens and components only; new patterns
    need explicit approval (Principle IV).

## 16. Governance

### 16.1 Authority

This constitution supersedes all other project practices, conventions and documents.
Spec Kit artifacts (`spec.md`, `plan.md`, `tasks.md`) MUST be consistent with it. The plan
template's **Constitution Check** gate MUST evaluate every plan against §2 (Principles I–X) and
§15 (Constraints) before research begins, and again after design.

### 16.2 Amendment procedure

1. Open a PR that edits only `.specify/memory/constitution.md` (via `/speckit-constitution`),
   with a Sync Impact Report at the top of the file.
2. The PR description states the problem, the proposed change, the alternatives considered, and
   the impact on existing specs, plans and code.
3. Approval: at least one maintainer review. For changes to §1.3 (scope), §3.1 (stack) or §15
   (constraints), the project owner's explicit approval is required.
4. On merge, bump the version (§16.3), set **Last Amended** to the merge date, remove the Sync
   Impact Report comment, and open follow-up issues for any code or spec that no longer
   complies.

### 16.3 Versioning policy

Semantic versioning `MAJOR.MINOR.PATCH`:

- **MAJOR:** removing or redefining a principle or constraint in a backward-incompatible way
  (e.g. allowing authentication, changing the database).
- **MINOR:** adding a principle or section, or materially expanding guidance.
- **PATCH:** clarifications, wording, typo fixes, or value corrections that do not change intent.

### 16.4 Compliance and waivers

- Every PR review MUST confirm the constitution compliance checklist (§14.3).
- A temporary deviation from a MUST (other than §15 items 1, 6 and 8) requires a written waiver in
  the PR: the rule, the reason, the risk, and an expiry or a linked follow-up issue. It must be
  recorded in the plan's "Complexity Tracking" table when it arises during planning.
- Recurring waivers for the same rule are a signal to amend the constitution rather than keep
  waiving it.
- A compliance review of the codebase against this document SHOULD be performed at each MINOR or
  MAJOR constitution version change and before each production release tagged `vX.0.0`.

### 16.5 AI coding agents

AI agents working in this repository are bound by this constitution exactly as human contributors
are. In particular, they MUST NOT: add dependencies without the justification in Principle X;
create features outside §1.2; weaken lint, type or test configuration to make checks pass; or mark
work complete while any §14.4 job fails.

**Version**: 4.0.0 | **Ratified**: 2026-12-01 | **Last Amended**: 2026-12-09

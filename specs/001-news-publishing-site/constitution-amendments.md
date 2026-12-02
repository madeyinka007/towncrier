# Proposed Constitution Amendments (from feature 001)

These came up during planning and implementation. Under constitution §16.2 they need the owner's approval and should be applied through `/speckit-constitution`. Nothing here changes the constitution until then.

## A1 — §4.3 cache lifetimes (PATCH, clarification)

**Problem.** §4.3 sets `hours` as the default `cacheLife` for article and category pages. §7.2 requires a post to become public within 15 minutes of its `published_at`. A post-visibility query cached for an hour can't meet that.

**Proposed text** (add to §4.3 after the defaults):

> Queries that decide whether a post is visible (post by slug, listings, related, prev/next, sitemap) use the `editorial` profile (stale 5 min, revalidate 10 min, expire 1 day) so §7.2's 15-minute rule holds without a scheduler. Lookups that find nothing use `seconds`, so a miss is never pinned.

**Impact.** None on code: this documents what the implementation already does (plan.md Complexity Tracking, research.md R-03).

## A2 — §10.3 first-load JS budget (MINOR) — ✅ APPROVED December 2, 2026, applied as constitution v1.1.0

**Problem.** Measured December 2, 2026 (research.md R-02 results): Next.js 16 plus React 19 framework code alone is about 145 KB gzipped, leaving about 5 KB for all client islands. After lazy-loading every non-essential island and splitting icon glyphs per component:

| Route | First-load JS (gzip) |
|---|---|
| `/` | 148.9 KB |
| `/search` | 148.1 KB |
| `/privacy-policy` | 147.9 KB |
| `/category/[slug]` | **150.3 KB** |
| `/article/[slug]` | **151.6 KB** |

The CI bundle check (`scripts/ci/check-bundle-size.mjs`) is strict, so it fails on those two routes until this is decided.

**Options.**

1. **Raise the route budget to 160 KB** (simplest; keeps a ceiling about 8 KB above today).
2. **Budget app code separately**: framework chunks are tracked but not gated, and our own client code per route must be ≤ 15 KB gzip. This tracks what the team controls.
3. **Keep 150 KB** and remove or defer a reader feature on article and category pages (for example, load the share and like islands only on interaction). This trades features or interactivity for about 2 KB.

**Recommendation.** Option 2, because it keeps the budget meaningful as the framework changes. Until it is decided, a §16.4 waiver is needed for the two routes.

**Decision.** The owner chose option 2. Measured by the build manifest's `rootMainFiles`, the framework runtime is 129 KB (not ~145 KB as first estimated). Application JS, which counts Next.js components the site opts into, measures 18.8–22.5 KB per route, so the owner set the gated application budget at **25 KB** rather than the 15 KB first proposed. The framework runtime is reported on every PR but not gated.

# Design Review: Release A (SC-001, tasks T113–T114)

Side-by-side comparison of the six "Towncrier Blog" design screens with the built pages, at 1280px and 375px, on the seeded sample content. Everything in the design is present, with the differences below. **Sign-off by the design owner is still needed** (SC-001).

## Verified (quickstart section 1)

| # | Scenario | How it was checked | Result |
|---|---|---|---|
| A1 | Homepage block order, stacking at 375px | `home.spec.ts`; screenshots at 1280 and 375 | ✅ |
| A2 | Reduced motion stops the ticker | `home.spec.ts` (ticker animation is `none`) | ✅ |
| A3 | Highlights, Load more, sort and the author filter without JS | `no-js.spec.ts`, `tag.spec.ts`, `home.spec.ts` | ✅ |
| A4 | `/?page=2` noindex, `?page=1` → 308, out of range → 404 | `home.spec.ts` | ✅ |
| A5 | Article layout; likes, shares, views and comments unchanged | `article.spec.ts`, `engagement.spec.ts`, `comments.spec.ts` | ✅ |
| A6 | Category sort is kept in pagination, with a canonical to newest | `category.spec.ts`, `no-js.spec.ts` | ✅ |
| A7 | Topic page, key story, 404s | `topic.spec.ts`, integration `archive-listings.test.ts` | ✅ |
| A8 | Tag page, related tags, Load more | `tag.spec.ts`, `archive-listings.test.ts` | ✅ |
| A9 | Author page, category filter, author-named tip | `author.spec.ts` | ✅ |
| A10 | Tips with and without JS, spam and rate limits | `tips.spec.ts`, `tips.test.ts` | ✅ |
| A11 | `settings:set` shows and hides the Community block | run by hand against the local database | ✅ |
| A12 | Footer links, Terms draft notice, Cookie settings | `layout.spec.ts` | ✅ |
| A13 | Sitemap and robots | `sitemap.test.ts`; `/sitemap.xml` checked by hand | ✅ |

## Differences from the design

| Screen | Design | Built | Why |
|---|---|---|---|
| All | Exact pixel sizes, e.g. a 96px masthead, 34–64px headings, 15px and 22px titles | The nearest Locapitol type and size tokens (masthead 70px, `type-article-title` up to 38px, `post-title-sm`/`-lg`) | Constitution §5.2/§5.3: tokens only, no new sizes |
| All | Photo placeholders with labels | Real Cloudinary images; the neutral placeholder colour when a story has no image | Spec assumption "Images" |
| Header | Social icons always shown | Shown only for profiles configured in `SITE.social` (none yet) | US7 scenario 3 |
| Header | Login link | Hidden until Release B (`FEATURE_READER_ACCOUNTS`) | research R-19 |
| Home | Lead story rotates as a small carousel ("1 / 3") | One lead story; rotation is in the Highlights slider | Keeps a single LCP image and no extra JS; FR-005 names one lead story |
| Home | The trending grid has 4 tiles in 2 rows | 4 tiles when there are 4 trending stories; fewer hide cleanly | Edge case "Thin content" |
| Article | Two inline photos in the body, a drop cap | The body renders what the Markdown contains; no drop cap | The body is editorial content, not a layout element |
| Article | Save article button | Hidden until Release B | research R-19 |
| Article | Byline lists two categories ("City, Transport") | One category: posts have exactly one | Data model (constitution §6.2) |
| Category | Sort shown as text ("Sort: Newest") | Newest / Most read / Oldest chips | FR-015 requires a working sort; chips work without JS (R-30) |
| Category | No newsletter in the sidebar | Matches the design; the footer signup is on every page | — |
| Topic, Tag, Author | Breadcrumb middle crumbs "Topics", "Tags", "Our reporters" | Home → {name} | There are no index pages for these (§1.2); the visible breadcrumb must match its JSON-LD (§9.3) |
| Topic | "Follow topic" button and text | Hidden until Release B | research R-19 |
| Tag | Full-width three-column grid; hot topics below | Main column (two-column grid) plus a sidebar with the hot topics | **Constitution §5.4 v2.0.x requires the main column plus sidebar on tag pages; FR-018 and the design say three columns. Needs an owner decision (see below).** |
| Author | Social links for the reporter, Follow button | No per-author social links (no data for them); Follow hidden until Release B | No such author fields in the data model |
| Author | "Our reporters" breadcrumb, "All" link on More reporters | Not shown | No reporters index page (§1.2) |

## Open decision for the owner

**Tag page layout.** The design and FR-018 show a full-width three-column grid. Constitution §5.4 (v2.0.x) requires topic, tag and author pages to use the main column plus right sidebar, so the built page follows the constitution. To match the design instead, a one-line PATCH to §5.4 ("…except the tag page, whose story grid spans the full width") would allow it, and the page change is small.

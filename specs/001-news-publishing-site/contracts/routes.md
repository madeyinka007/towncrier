# Contract: Public Page Routes

Every page is server-rendered HTML. "Cache" names the `cacheLife` profile used by the page's data functions (research R-02, R-03). Titles follow the format `{Page Title} | Towncrier` unless noted.

## Summary

| Route | Status codes | Indexable | Data cache |
|-------|--------------|-----------|------------|
| `/` | 200 | yes | `minutes` (homepage), `trending`, `days` (nav) |
| `/category/[slug]` | 200; 308 (`?page=1`); 404 | yes | `editorial` |
| `/article/[slug]` | 200; 308 (old slug); 404; 410 | yes | `editorial` + per-visitor like state uncached |
| `/search` | 200 | no (`noindex, follow`) | uncached result query (rate-limited) |
| `/privacy-policy` | 200 | yes | static |
| `/sitemap.xml`, `/robots.txt` | 200 | n/a | see [http-api.md](./http-api.md) |
| any other path | 404 | no | — |

All responses carry the security headers from constitution §11.2. Non-production environments add `X-Robots-Tag: noindex` to every response.

## `/` Homepage

**Blocks**, in order. Any block with no data is omitted entirely, heading included:

1. **Featured**: lead `HeroTile` (the newest `is_featured` post; the only `priority` image on the page) plus up to 4 supporting `PostCard`s.
2. **Trending**: top 5 posts by views in the last 7 days.
3. **Latest**: 6 newest posts, excluding those already shown in Featured.
4. **Per navigation category**, in `nav_order`: a `SectionHeading` linking to the category, plus its 4 newest posts.
5. **Featured topics**: topics where `is_featured`, each linking to `/search?topic=<slug>`.
6. **Newsletter**: `NewsletterForm` with `source="/"`.

**Metadata**

- Title: `Towncrier — {tagline}` (tagline from `site.ts`).
- Description: the site description.
- Canonical: `/`.
- `og:type`: `website`.

**JSON-LD**: `WebSite` with `SearchAction` (`/search?q={search_term_string}`), plus `Organization` (name, logo, `sameAs` social links).

## `/category/[slug]?page=N`

**Params**

- `slug` must match the slug pattern, otherwise 404.
- `page` must be an integer from 1 to 10,000, otherwise 404.
- `page=1` returns a 308 redirect to `/category/[slug]`.
- `page` beyond the last page returns 404.
- An unknown category returns 404.

**Content**

- Breadcrumb: Home → Category.
- `<h1>`: the category name, plus its description.
- 12 `PostCard`s, newest first.
- `Pagination` built from real `<a href>` links.
- Sidebar (≥ `lg`): trending and newsletter.
- A category with no posts shows the message "No articles in {Category} yet." and returns 200.

**Metadata**

- Title: `seo_title ?? name`, with the suffix ` — Page N` when N ≥ 2.
- Description: `seo_description ?? description`.
- Canonical: self, without the `page` parameter on page 1.

**JSON-LD**: `BreadcrumbList`.

## `/article/[slug]`

**Resolution order**

1. The proxy finds the slug in the archived set and returns 410.
2. A public post with this slug renders with 200.
3. The slug is in `slug_redirects` and its target is public: 308 redirect to `/article/{current slug}`.
4. Otherwise, 404. Drafts and posts whose `published_at` is still in the future are indistinguishable from unknown slugs.

**Content**, top to bottom:

- Breadcrumb: Home → Category → Title.
- `CategoryTag`.
- `<h1>` title in Cardo.
- `PostMeta`: "By {Author}", `<time>` with spelled-out date, "{n} min read", view count, comment count.
- Featured image (`priority`) with `<figcaption>` when present.
- `ArticleBody` (sanitized; research R-05).
- Tag pills linking to `/search?tag=<slug>`; topic pills linking to `/search?topic=<slug>`.
- `ShareBar`.
- `LikeButton`.
- `PrevNextPost`: by `published_at` within the same category.
- `RelatedPosts`: up to 4 (constitution §8.7 ranking).
- `CommentList`: approved comments only, oldest first, 50 per page using `?comments=N`.
- `CommentForm`.
- Client islands mounted on the page: `ViewBeacon` and `ReadDepthTracker`.

**Per-visitor state**: Whether this visitor has liked the post is resolved inside a `<Suspense>` boundary, from the cookie plus an uncached query. It is never part of the cached HTML.

**Metadata**

- Title: `seo_title ?? title`.
- Description: `seo_description ?? excerpt`, at most 160 characters, cut at a word boundary.
- Canonical: `canonical_url ?? /article/{slug}`.
- `og:type`: `article`.
- `og:image`: 1200×630 Cloudinary crop.
- Also: `article:published_time`, `article:modified_time`, `article:section`, and one `article:tag` per tag.
- Twitter card: `summary_large_image`.

**JSON-LD**

- `NewsArticle`: headline, description, image, datePublished, dateModified, author (`Person` with url `/` because there are no author pages), publisher, mainEntityOfPage, articleSection, keywords.
- `BreadcrumbList`.

## `/search?q=&tag=&topic=&page=`

**Input**: Validated by the `searchParams` schema ([data-model.md](../data-model.md)). Invalid `tag`, `topic` or `page` values are ignored rather than returning 404; the page shows the unfiltered state.

**Behavior**

- Rate limit exceeded: 200 with the message "Please try again shortly", and no results.
- No input at all: the search box plus a "Browse categories" list.
- 12 results per page.
- Results heading text depends on the filter:
  - "Results for "{q}""
  - "Articles tagged {Tag}"
  - "Articles in topic {Topic}"
- No results: "No articles matched "{q}". Try different or fewer words."

**Metadata**: robots `noindex, follow`. Title: `Search | Towncrier`.

## `/privacy-policy`

MDX content. It must list each cookie the site sets:

| Cookie | Purpose | Lifetime |
|--------|---------|----------|
| `tc_vid` | anonymous like and view de-duplication | 1 year |
| `tc_consent` | remembers the analytics choice | 6 months |
| `_ga`, `_ga_*` | GA4, set only after consent | up to 2 years |

It must also cover the data stored for comments and newsletter subscribers, retention periods, and how to request deletion (contact address from `site.ts`).

## Error pages

- **`not-found.tsx`**: branded 404 with a search box and links to the categories.
- **`error.tsx`**: branded "Something went wrong" message with a "Try again" button calling `reset()`. It never shows the error message or stack.
- **`global-error.tsx`**: minimal standalone HTML version of the error page.

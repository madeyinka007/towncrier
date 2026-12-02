# Data Model: Towncrier News Publishing Site

**Phase**: 1 | **Date**: 2026-12-01 | **Source**: spec Key Entities and constitution §6

All tables live in PostgreSQL 18 and are defined in `src/server/db/schema/`, one file per aggregate. The table and column names below are normative (constitution §6.2).

**Conventions**

- `id` is `uuid` with default `gen_random_uuid()`.
- Timestamps are `timestamptz` in UTC.
- Enums are PostgreSQL enums.
- Every length limit is enforced both in Zod and in the database.

**Schema files**

| File | Tables |
|------|--------|
| `content.ts` | `authors`, `categories`, `posts`, `tags`, `topics`, `post_tags`, `post_topics`, `slug_redirects` |
| `engagement.ts` | `post_likes`, `post_view_events`, `comments` |
| `newsletter.ts` | `newsletter_subscribers` |
| `ops.ts` | `rate_limits` |

## Entity relationship overview

```text
authors 1──* posts *──1 categories
             │
             ├──* post_tags   *──1 tags
             ├──* post_topics *──1 topics
             ├──* post_likes        (visitor_id)
             ├──* post_view_events  (visitor_id, view_date)
             ├──* comments
             └──* slug_redirects (to_post_id)

newsletter_subscribers   rate_limits   (standalone)
```

---

## Content

### `authors`

Byline records. These are not accounts.

| Column | Type | Rules |
|--------|------|-------|
| id | uuid PK | |
| name | varchar(80) NOT NULL | 1–80 characters |
| slug | varchar(80) NOT NULL UNIQUE | slug pattern* |
| bio | varchar(500) NULL | |
| avatar_public_id | varchar(255) NULL | Cloudinary public_id |
| created_at, updated_at | timestamptz NOT NULL | |

### `categories`

Navigation sections.

| Column | Type | Rules |
|--------|------|-------|
| id | uuid PK | |
| name | varchar(60) NOT NULL UNIQUE | |
| slug | varchar(80) NOT NULL UNIQUE | slug pattern* |
| description | varchar(300) NULL | used as the fallback meta description |
| nav_order | integer NOT NULL DEFAULT 0 | navigation sort order |
| in_nav | boolean NOT NULL DEFAULT true | shown in primary navigation |
| seo_title | varchar(60) NULL | SEO fields (see below) |
| seo_description | varchar(160) NULL | |
| og_image_public_id | varchar(255) NULL | |
| canonical_url | varchar(500) NULL | |
| created_at, updated_at | timestamptz | |

Seed data: Politics, Business, Policies, Leadership and Branding, with `nav_order` 1–5 and `in_nav = true`. This is the only place category literals may appear.

### `posts`

| Column | Type | Rules |
|--------|------|-------|
| id | uuid PK | |
| slug | varchar(80) NOT NULL UNIQUE | slug pattern*. Immutable once first published (enforced in the publishing service, with a redirect when changed). |
| title | varchar(110) NOT NULL | |
| excerpt | varchar(200) NOT NULL | |
| body_markdown | text NOT NULL | CommonMark + GFM |
| featured_image_public_id | varchar(255) NULL | required at publish |
| featured_image_alt | varchar(250) NULL | `CHECK (featured_image_public_id IS NULL OR featured_image_alt IS NOT NULL)` |
| category_id | uuid NOT NULL | FK → categories `ON DELETE RESTRICT` |
| author_id | uuid NOT NULL | FK → authors `ON DELETE RESTRICT` |
| status | `post_status` NOT NULL DEFAULT 'draft' | `draft`, `scheduled`, `published`, `archived`. `scheduled` is never written (see visibility rule). |
| published_at | timestamptz NULL | `CHECK (status NOT IN ('published','scheduled') OR published_at IS NOT NULL)` |
| updated_at | timestamptz NOT NULL | drives `dateModified` and sitemap `lastModified` |
| created_at | timestamptz NOT NULL | |
| is_featured | boolean NOT NULL DEFAULT false | homepage lead and supporting stories |
| like_count, view_count, comment_count | integer NOT NULL DEFAULT 0 | `CHECK (>= 0)`. Updated in the same transaction as the event row. |
| word_count | integer NOT NULL DEFAULT 0 | computed by the import script. Reading time = `ceil(word_count / 200)`. |
| tag_text | text NOT NULL DEFAULT '' | space-joined tag names, maintained by the publishing service (research R-04) |
| search_vector | tsvector GENERATED ALWAYS AS (`setweight(to_tsvector('english', title),'A') \|\| setweight(to_tsvector('english', excerpt \|\| ' ' \|\| tag_text),'B') \|\| setweight(to_tsvector('english', body_markdown),'C')`) STORED | GIN index |
| seo_title, seo_description, og_image_public_id, canonical_url | as categories | |

**Visibility rule** (constitution §7.2): a post is public only when `status = 'published' AND published_at <= now()`. Scheduling stores `status = 'published'` with a future `published_at`, so the post becomes public automatically when that time passes. The `scheduled` enum value exists because constitution §6.2 requires it, but the app never writes it and the publish service rejects it. Every public query uses `publishedPostsWhere()` in `src/server/queries/published.ts`.

**Publish-time requirements** (Zod schema `publishablePostSchema`, enforced by `scripts/post-import.ts` and `scripts/post-publish.ts`):

- title, excerpt, category, author
- featured image with alt text
- at least 1 tag

### `tags` and `topics`

| Column | Type | Rules |
|--------|------|-------|
| id | uuid PK | |
| name | varchar(60) NOT NULL UNIQUE | |
| slug | varchar(80) NOT NULL UNIQUE | slug pattern* |
| description | varchar(300) NULL | *topics only* |
| is_featured | boolean NOT NULL DEFAULT false | *topics only*; shown in the homepage "Featured topics" block |

### `post_tags` and `post_topics`

- Primary key: (`post_id`, `tag_id` / `topic_id`).
- Both foreign keys use `ON DELETE CASCADE`.
- Reverse index on `tag_id` / `topic_id`.

### `slug_redirects`

Constitution §9.5.

| Column | Type | Rules |
|--------|------|-------|
| from_slug | varchar(80) PK | slug pattern*. Must not equal any current `posts.slug` (checked in the service). |
| to_post_id | uuid NOT NULL | FK → posts `ON DELETE CASCADE` |
| created_at | timestamptz | |

A redirect resolves to the target post's *current* slug, so chains collapse automatically.

\* **Slug pattern**: `CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')`, at most 80 characters.

---

## Engagement

### `post_likes`

| Column | Type | Rules |
|--------|------|-------|
| post_id | uuid NOT NULL | FK → posts `ON DELETE CASCADE` |
| visitor_id | uuid NOT NULL | the `tc_vid` cookie value |
| created_at | timestamptz NOT NULL | |
| | | UNIQUE (`post_id`, `visitor_id`) |

- **Like**: `INSERT … ON CONFLICT DO NOTHING`. If a row was inserted, `like_count + 1` runs in the same transaction.
- **Unlike**: `DELETE`. If a row was deleted, `like_count - 1` runs in the same transaction.
- Both operations are idempotent.

### `post_view_events`

| Column | Type | Rules |
|--------|------|-------|
| post_id | uuid NOT NULL | FK → posts `ON DELETE CASCADE` |
| visitor_id | uuid NOT NULL | |
| view_date | date NOT NULL | UTC day |
| created_at | timestamptz NOT NULL | |
| | | UNIQUE (`post_id`, `visitor_id`, `view_date`); index (`post_id`, `view_date`) |

- **Trending**: the published posts with the most rows where `view_date >= current_date - 7`.
- **Pruning**: rows older than 90 days are removed by the prune script.

### `comments`

| Column | Type | Rules |
|--------|------|-------|
| id | uuid PK | |
| post_id | uuid NOT NULL | FK → posts `ON DELETE CASCADE` |
| author_name | varchar(80) NOT NULL | 1–80 characters, trimmed |
| author_email | varchar(254) NULL | never selected by public queries |
| body | varchar(2000) NOT NULL | 2–2000 characters, plain text |
| body_hash | char(64) NOT NULL | SHA-256 of the normalized body, used for the 24 h duplicate check |
| status | `comment_status` NOT NULL DEFAULT 'pending' | `pending`, `approved`, `rejected`, `spam` |
| ip_hash | char(64) NOT NULL | HMAC-SHA256 |
| created_at | timestamptz NOT NULL | |
| moderated_at | timestamptz NULL | |

- Indexes: (`post_id`, `status`, `created_at`) and (`post_id`, `body_hash`, `created_at`).
- `posts.comment_count` counts **approved** comments only. It changes in the same transaction as the moderation status change.

---

## Newsletter

### `newsletter_subscribers`

| Column | Type | Rules |
|--------|------|-------|
| id | uuid PK | |
| email | varchar(254) NOT NULL | trimmed and lowercased before insert. Unique index on `lower(email)`. |
| status | `subscriber_status` NOT NULL DEFAULT 'active' | `active`, `unsubscribed` |
| consent_at | timestamptz NOT NULL | updated on re-subscribe |
| source | varchar(200) NOT NULL | path of the page the form was submitted from |
| created_at, updated_at | timestamptz | |

Subscribing runs `INSERT … ON CONFLICT (lower(email)) DO UPDATE SET status='active', consent_at=now(), source=EXCLUDED.source`. The response is the same in every case.

---

## Operations

### `rate_limits`

| Column | Type | Rules |
|--------|------|-------|
| key | varchar(200) NOT NULL | `{action}:{ipHash or visitorId}` |
| window_start | timestamptz NOT NULL | the start of the window, aligned to the window size |
| count | integer NOT NULL | |
| | | PK (`key`, `window_start`) |

---

## Required indexes

These come from constitution §6.4.

| Index | Purpose |
|-------|---------|
| `posts (status, published_at DESC)` | latest lists |
| `posts (category_id, status, published_at DESC)` | category pages |
| `posts (is_featured, published_at DESC) WHERE status = 'published'` | featured stories |
| `GIN posts (search_vector)` | search |
| `comments (post_id, status, created_at)` | comment lists |
| `post_view_events (post_id, view_date)` | trending |
| `post_tags (tag_id)`, `post_topics (topic_id)` | tag and topic filters, related posts |

## State transitions

### Post

```text
          import         publish (now or --at future)
 (none) ────────► draft ─────────────────────────────► published ──── archive ───► archived
                    ▲                                   │  (public once            │
                    └──────────── unpublish ────────────┘   published_at passes)   │
                    ▲                                                              │
                    └─────────────────────────── restore ──────────────────────────┘
```

| From | To | Trigger | Guard |
|------|----|---------|-------|
| draft | published (now) | `post-publish` | `publishablePostSchema` passes; `published_at = now()` |
| draft | published (future) | `post-publish --at <ISO>` | schema passes and the time is in the future; `published_at = <ISO>`; hidden until that time |
| published | draft | `post-unpublish` | slug kept; the page now returns 404 |
| published | archived | `post-archive` | page returns 410; removed from the sitemap |
| archived | draft | `post-restore` | — |

Every transition revalidates the `posts`, `post:<id>`, `category:<id>` and `trending` cache tags.

### Comment

```text
 submit ──► pending ──approve──► approved
   │          ├──reject───► rejected
   │          └──spam─────► spam
   └─(honeypot, >2 links)──► spam
```

- `approved` and `rejected` can be switched either way by the moderate script.
- `comment_count` is adjusted only on transitions into or out of `approved`.

### Newsletter subscriber

```text
 subscribe ──► active ──(operator unsubscribe)──► unsubscribed ──subscribe──► active
```

## Validation schemas (Zod, in `src/server/` and `src/config/`)

| Schema | Fields and limits |
|--------|-------------------|
| `slugParam` | string matching the slug pattern, ≤ 80 characters |
| `pageParam` | coerced integer from 1 to 10,000, default 1 |
| `searchParams` | `q` trimmed string ≤ 100 characters (truncated, not rejected); `tag` and `topic` optional `slugParam`; `page` uses `pageParam` |
| `likeInput` | `postId` uuid; `liked` boolean (the desired state) |
| `commentInput` | `postId` uuid; `authorName` 1–80; `authorEmail` optional email ≤ 254; `body` 2–2000; `website` honeypot (must be empty); `ts` signed timestamp |
| `newsletterInput` | `email` valid email ≤ 254, transformed with trim and lowercase; `source` path ≤ 200; `company` honeypot (must be empty) |
| `viewBeacon` | `postId` uuid |
| `revalidateInput` | `tags` array (1 to 50 items), each matching `^(posts\|nav\|tags\|topics\|trending\|post:[0-9a-f-]{36}\|category:[0-9a-f-]{36})$` |
| `postFrontMatter` | the import script schema; see [contracts/operator-cli.md](./contracts/operator-cli.md) |

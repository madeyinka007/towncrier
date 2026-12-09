# Data Model: Content Management Route, New Categories and Homepage Sections

**Feature**: 003-content-management | **Migration**: `0008_content_management` | **Constitution**: v4.0.0 §6.2

Only the changes are listed. Tables not mentioned are unchanged. Column types follow the existing
schema conventions in `src/server/db/schema/` (UUID `id`, `timestamptz`, `snake_case`).

## New tables

### `content_changes`

One row per change made through the shared editorial services (research R-05).

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | uuid | PK, default `gen_random_uuid()` | |
| `source` | text | NOT NULL, CHECK in (`manage`, `script`) | Which path made the change |
| `entity` | text | NOT NULL, CHECK in (`post`, `category`, `tag`, `topic`, `author`, `comment`, `image`, `settings`) | |
| `entity_id` | text | NOT NULL | UUID of the item, or the Cloudinary `public_id` for `image` |
| `action` | text | NOT NULL, CHECK in (`create`, `update`, `publish`, `schedule`, `unpublish`, `archive`, `restore`, `feature`, `unfeature`, `rename_slug`, `merge`, `delete`, `moderate`, `upload`, `reorder`) | |
| `summary` | text | NOT NULL, ≤ 500 chars | Human-readable, e.g. "title changed; 2 tags added". Never contains secrets or reader personal data |
| `ip_hash` | text | NULL | `HMAC-SHA256(ip, IP_HASH_SECRET)` for `manage`; NULL for `script` (Principle VI) |
| `created_at` | timestamptz | NOT NULL, default `now()` | |

**Indexes**:
- `(entity, entity_id, created_at DESC)` for an item's history;
- `(created_at)` for pruning;
- `(entity, action) WHERE entity = 'image' AND action = 'upload'` for the orphan list.

**Retention**: `prune` deletes rows with `created_at < now() - interval '180 days'` (the spec
requires at least 90 days).

**Write rule**: inserted inside the same transaction as the change it describes.

### `term_redirects`

Old archive slugs that redirect to the current one (research R-10).

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `kind` | text | NOT NULL, CHECK in (`category`, `tag`, `topic`, `author`) | |
| `from_slug` | text | NOT NULL, slug format check | |
| `to_slug` | text | NOT NULL, slug format check | |
| `created_at` | timestamptz | NOT NULL, default `now()` | |

**Keys**: PK (`kind`, `from_slug`). Index (`kind`, `to_slug`) for re-pointing and deletion.

**Rules**:
- **Rename X→Y:** insert (`kind`, X, Y); update rows with `to_slug = X` to `to_slug = Y`; delete
  any row with `from_slug = Y`, because a live slug must not redirect.
- **Merge A into B (tags):** the same as a rename A→B, then delete A.
- **Delete a term:** delete rows with `to_slug` equal to its slug.
- **No loops:** `from_slug <> to_slug` (CHECK).

## Changed tables

| Table | Change | Why |
|---|---|---|
| `tags` | add `updated_at timestamptz NOT NULL DEFAULT now()` | Optimistic concurrency (R-07) |
| `topics` | add `updated_at timestamptz NOT NULL DEFAULT now()` | Optimistic concurrency (R-07) |
| `site_settings` | add `picture_news_category_id uuid NULL REFERENCES categories(id) ON DELETE SET NULL` | Picture News source, data-driven (R-12) |

`posts`, `categories` and `authors` already have `updated_at`, maintained by the existing
`updatedAt()` column helper. Every service write sets `updated_at = now()` explicitly so the
concurrency check works for every path.

## Validation rules (shared Zod schemas, `src/server/services/*-schemas.ts`)

These are the existing limits, now shared by scripts and `/manage` (R-06).

| Entity | Field | Rule |
|---|---|---|
| Category | `name` | 1–60 chars, unique (case-insensitive) |
| Category | `slug` | slug format, unique; default slugify(name) on create |
| Category | `description` | ≤ 300 chars |
| Category | `navOrder` | integer 0–1000 |
| Category | `inNav` | boolean |
| Category | `seoTitle` / `seoDescription` | ≤ 60 / ≤ 160 chars |
| Tag | `name` | 1–60 chars (the `tags.name` column), unique (case-insensitive) |
| Topic | `name` | 1–60 chars, unique; `description` ≤ 300; `isFeatured`; `keyPostSlug` must be a public post in the topic |
| Author | `name` | 1–80 chars; `slug` unique; `role` ≤ 60; `bio` ≤ 500 (the `authors.bio` column); `joinedYear` 1900–2100 (as `author:upsert`) |
| Post | as `postFrontMatter` / `publishablePostSchema` | title ≤ 110, excerpt ≤ 200, standfirst ≤ 300, lead caption ≤ 200; to publish: category, author, featured image + alt, ≥ 1 tag |
| Any edit | `version` | ISO timestamp equal to the row's `updated_at`, else `ConflictError` |
| Upload | file | ≤ 10 MB; first bytes are JPEG, PNG, WebP or AVIF |
| Upload | `alt` | 1–200 chars, required wherever the image is shown to readers |

## State transitions

### Post (unchanged lifecycle, now reachable from `/manage`)

```text
draft ──publish(now)──▶ published (published_at ≤ now)
draft ──publish(future)▶ published (published_at > now, shown as "Scheduled")
published ──unpublish──▶ draft
published ──archive────▶ archived (410, removed from sitemap)
archived ──restore─────▶ draft
any ──feature/unfeature (flag only)
```

Each transition writes one `content_changes` row.

### Category deletion

- **Has posts (any status):** refused, with the number of posts to move first.
- **Has no posts:** delete it, delete its `term_redirects` targets, clear `site_settings` references
  (`ON DELETE SET NULL`).

### Tag merge (A into B)

In one transaction:

1. Insert `post_tags (post, B)` for every post with A, ignoring conflicts.
2. Delete A; `post_tags` rows cascade.
3. Write the redirect as a rename A→B.
4. Write a `content_changes` row with action `merge`.

Revalidate `tag:A`, `tag:B`, every affected `post:*`, `posts` and `tags`.

## Seed (`src/server/db/seed.ts`, research R-11)

| Name | Slug | `in_nav` | `nav_order` |
|---|---|---|---|
| Politics | politics | true | 1 |
| Leadership | leadership | true | 2 |
| Policies | policies | true | 3 |
| Opinion | opinion | true | 4 |
| Editorial | editorial | true | 5 |
| Business | business | false | 10 |
| Community | community | false | 11 |
| Gallery | gallery | false | 12 |
| Branding (only if the row already exists) | branding | **false** | unchanged |

Settings: `community_category_id` is Community and `picture_news_category_id` is Gallery.
Production seeding remains limited to categories and these two settings (§6.6).

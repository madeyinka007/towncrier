# Data Model: Site Redesign (feature 002)

Changes on top of the feature 001 model (`specs/001-news-publishing-site/data-model.md`) and constitution v2.0.0 §6.2. All tables are owned by `towncrier_migrator`. `towncrier_app` gets DML only, as in feature 001. Column names are snake_case in SQL and camelCase in Drizzle.

There are two migrations, one per release (research.md R-19, R-32):

- `0006_redesign`: Release A
- `0007_reader_accounts`: Release B

---

## Migration 0006_redesign

### posts (existing): new columns

| Column         | Type                | Rules                                                                                                                         |
| -------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `standfirst`   | `varchar(300)` NULL | Trimmed; empty string stored as NULL. Shown under the headline; falls back to `excerpt` (FR-012).                             |
| `lead_caption` | `varchar(250)` NULL | Only meaningful when `featured_image_public_id` is set; CHECK `lead_caption IS NULL OR featured_image_public_id IS NOT NULL`. |

Set through `post:import` front matter (`standfirst:`, `leadCaption:`), see contracts/operator-cli.md.

### authors (existing): new columns

| Column        | Type               | Rules                                      |
| ------------- | ------------------ | ------------------------------------------ |
| `role`        | `varchar(60)` NULL | e.g. "City reporter".                      |
| `joined_year` | `smallint` NULL    | CHECK `joined_year BETWEEN 1900 AND 2100`. |

Derived, never stored (FR-020): published article count, covered categories (distinct categories of the author's published posts, ordered by post count).

### topics (existing): new column

| Column        | Type                                              | Rules                                                                                                                                                                              |
| ------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key_post_id` | `uuid` NULL, FK → `posts.id` `ON DELETE SET NULL` | The topic's featured "Key stories" item. Used only while that post is published **and** tagged with the topic; otherwise the page falls back to the topic's newest published post. |

Derived: published post count and last-updated date (`max(posts.updated_at)` over the topic's published posts).

### tags (existing)

No new columns. **Related tags** are derived: the tags that appear most often on the same published posts, top 8, excluding the tag itself, with ties broken by name.

### site_settings (new)

A single editor-controlled row. The spec calls it "existing", but no settings table exists before this feature.

| Column                  | Type                                                   | Rules                                             |
| ----------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| `id`                    | `boolean` PK DEFAULT `true`                            | CHECK `id = true`, so there is only ever one row. |
| `community_category_id` | `uuid` NULL, FK → `categories.id` `ON DELETE SET NULL` | The Community block is hidden when NULL (FR-007). |
| `updated_at`            | `timestamptz` NOT NULL DEFAULT `now()`                 |                                                   |

Seeded with one row (`community_category_id` NULL). Cached with tag `settings`. Changed only by `settings:set`, which revalidates the `settings` tag.

### tips (new)

| Column          | Type                                                             | Rules                                                            |
| --------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------- |
| `id`            | `uuid` PK DEFAULT `gen_random_uuid()`                            |                                                                  |
| `message`       | `text` NOT NULL                                                  | CHECK `char_length(message) BETWEEN 10 AND 5000`.                |
| `name`          | `varchar(80)` NULL                                               |                                                                  |
| `contact_email` | `varchar(254)` NULL                                              | Zod email, trimmed and lowercased. Never displayed publicly.     |
| `author_id`     | `uuid` NULL, FK → `authors.id` `ON DELETE SET NULL`              | Intended recipient (author page).                                |
| `source`        | `varchar(200)` NOT NULL                                          | Path of the page the tip was sent from (same-origin path only).  |
| `ip_hash`       | `char(64)` NOT NULL                                              | `HMAC-SHA256(ip, IP_HASH_SECRET)` (Principle VI).                |
| `message_hash`  | `char(64)` NOT NULL                                              | SHA-256 of the normalized message, for the 24 h duplicate check. |
| `status`        | `tip_status` enum (`new`, `read`, `spam`) NOT NULL DEFAULT `new` |                                                                  |
| `created_at`    | `timestamptz` NOT NULL DEFAULT `now()`                           |                                                                  |

Indexes: `(status, created_at DESC)` for the operator listing; `(ip_hash, message_hash, created_at)` for the duplicate check; `(created_at)` for pruning.

Lifecycle: `new` → `read` or `spam`, set by an operator. A row is deleted by `tips:delete` or automatically once it is older than `TIP_RETENTION_DAYS` (default 365).

### New indexes for the new pages

| Index                                                                                                 | Serves                        |
| ----------------------------------------------------------------------------------------------------- | ----------------------------- |
| `posts (author_id, status, published_at DESC)` replaces `posts_author_idx`                            | Author page listing and count |
| `post_tags (tag_id, post_id)` exists as `post_tags_tag_idx (tag_id)`; extended to `(tag_id, post_id)` | Tag listing, related tags     |
| `post_topics (topic_id, post_id)` extended likewise                                                   | Topic listing                 |
| `posts (view_count DESC)` WHERE `status = 'published'`                                                | "Most read" sorts             |

---

## Migration 0007_reader_accounts

### reader_accounts (new)

| Column         | Type                                   | Rules                                                                                                                                               |
| -------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | `uuid` PK DEFAULT `gen_random_uuid()`  |                                                                                                                                                     |
| `email`        | `varchar(254)` NOT NULL                | Normalized (trimmed, lowercased); UNIQUE index on `lower(email)`. Always verified, either by an emailed link or by the provider's `email_verified`. |
| `display_name` | `varchar(80)` NOT NULL                 | From the provider name, or from the email's local part; editable in `/account`. CHECK length ≥ 1.                                                   |
| `created_at`   | `timestamptz` NOT NULL DEFAULT `now()` |                                                                                                                                                     |
| `updated_at`   | `timestamptz` NOT NULL DEFAULT `now()` |                                                                                                                                                     |

No password, role or visitor-id column (Principle VI, verified by the schema check in research R-34). Deletion is an immediate hard delete that cascades to every table below, which satisfies the "within 30 days" rule in FR-030. Backups age out under the operations backup retention.

### reader_identities (new)

| Column       | Type                                                           | Rules                                                                             |
| ------------ | -------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `account_id` | `uuid` NOT NULL, FK → `reader_accounts.id` `ON DELETE CASCADE` |                                                                                   |
| `provider`   | `reader_provider` enum (`google`, `apple`) NOT NULL            | The emailed link isn't stored as an identity; the account email is that identity. |
| `subject`    | `varchar(255)` NOT NULL                                        | Provider `sub`.                                                                   |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()`                         |                                                                                   |

PK `(provider, subject)`; index `(account_id)`.

### reader_sessions (new)

| Column       | Type                                                           | Rules                                            |
| ------------ | -------------------------------------------------------------- | ------------------------------------------------ |
| `token_hash` | `char(64)` PK                                                  | SHA-256 hex of the cookie token (research R-21). |
| `account_id` | `uuid` NOT NULL, FK → `reader_accounts.id` `ON DELETE CASCADE` |                                                  |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()`                         | Absolute cap: 180 days.                          |
| `expires_at` | `timestamptz` NOT NULL                                         | Sliding 30 days.                                 |

Index `(account_id)`, `(expires_at)` for pruning.

### sign_in_tokens (new)

| Column       | Type                                   | Rules                                         |
| ------------ | -------------------------------------- | --------------------------------------------- |
| `token_hash` | `char(64)` PK                          | SHA-256 hex of the emailed token.             |
| `email`      | `varchar(254)` NOT NULL                | Normalized.                                   |
| `intent`     | `varchar(200)` NULL                    | Signed Save or Follow intent (research R-25). |
| `next_path`  | `varchar(500)` NOT NULL DEFAULT `'/'`  | Validated same-origin path.                   |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()` |                                               |
| `expires_at` | `timestamptz` NOT NULL                 | `created_at + 15 min`.                        |
| `used_at`    | `timestamptz` NULL                     | Set atomically on consumption.                |

Index `(expires_at)` for pruning. Consumed rows and expired rows are pruned daily.

### saved_articles (new)

| Column       | Type                                                 | Rules |
| ------------ | ---------------------------------------------------- | ----- |
| `account_id` | `uuid` NOT NULL, FK `ON DELETE CASCADE`              |       |
| `post_id`    | `uuid` NOT NULL, FK → `posts.id` `ON DELETE CASCADE` |       |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()`               |       |

PK `(account_id, post_id)`; index `(account_id, created_at DESC)`. The saved list joins `publishedPostsWhere()`, so archived and unpublished posts disappear from it without deleting the row (US8 scenario 4). If a post is restored, it reappears.

### follows (new)

| Column       | Type                                               | Rules |
| ------------ | -------------------------------------------------- | ----- |
| `id`         | `uuid` PK DEFAULT `gen_random_uuid()`              |       |
| `account_id` | `uuid` NOT NULL, FK `ON DELETE CASCADE`            |       |
| `topic_id`   | `uuid` NULL, FK → `topics.id` `ON DELETE CASCADE`  |       |
| `author_id`  | `uuid` NULL, FK → `authors.id` `ON DELETE CASCADE` |       |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()`             |       |

CHECK `num_nonnulls(topic_id, author_id) = 1`. Partial UNIQUE indexes on `(account_id, topic_id) WHERE topic_id IS NOT NULL` and `(account_id, author_id) WHERE author_id IS NOT NULL`.

**Following feed**: published posts where `author_id` is in the followed authors **or** `id` is in `post_topics` for the followed topics. Each post is listed once, ordered by `published_at DESC, id`, 12 per page.

---

## Cache tags

| Tag                      | Invalidated by                                                         |
| ------------------------ | ---------------------------------------------------------------------- |
| `topic:<id>`, `topics`   | `topic:upsert`, post import, publish or archive of a post in the topic |
| `tag:<id>`, `tags`       | `tag:upsert`, post import                                              |
| `author:<id>`, `authors` | `author:upsert`, post import, publish or archive by the author         |
| `settings`               | `settings:set`                                                         |

Reader data (sessions, saved, follows, accounts) is **never** cached (constitution §4.3).

## Rate-limit actions (added to `src/config/rate-limits.ts`)

| Action                                                    | Limit                                  |
| --------------------------------------------------------- | -------------------------------------- |
| `tip`                                                     | 3 per `ip_hash` per hour               |
| `sign_in_ip`                                              | 5 per `ip_hash` per hour               |
| `sign_in_email`                                           | 3 per `HMAC(email)` per hour           |
| `account_write` (save, follow, unsave, unfollow, profile) | 60 per (`ip_hash`, account) per minute |
| `load_more`                                               | 60 per `ip_hash` per minute            |

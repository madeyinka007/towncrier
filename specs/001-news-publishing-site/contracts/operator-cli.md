# Contract: Operator CLI (`scripts/`)

Editorial content is managed only through these scripts (constitution §7.1). They are run with `npx tsx scripts/<name>.ts …` or the npm aliases listed in `package.json`. Operators need `DATABASE_URL` (the app role), the Cloudinary credentials, `REVALIDATE_SECRET` and `NEXT_PUBLIC_SITE_URL`.

**Every script**:

- validates its input with the app's Zod schemas
- runs its writes in one transaction
- prints a human-readable summary of changes
- exits non-zero on any validation or database error, with nothing committed
- calls `/api/revalidate` for the affected tags after commit (a warning, not a failure, if the site is unreachable)

## Content

### `post:import <file.md> [--publish | --at <ISO datetime>] [--rename-slug <old-slug>]`

Imports a Markdown file with YAML front-matter. If a post with the same slug exists and has never been published, it is updated (an upsert by slug).

The front-matter is validated by the `postFrontMatter` schema:

```yaml
title: "Central Bank Holds Rates Steady"   # required, ≤ 110
slug: central-bank-holds-rates-steady      # optional; derived from title if absent
excerpt: "…"                               # required, ≤ 200
category: business                         # required; must exist
author: jane-doe                           # required; must exist
featured_image: ./images/bank.jpg          # required for publish; local path (uploaded) or existing public_id
featured_image_alt: "…"                    # required when an image is set
tags: [Inflation, Interest Rates]          # ≥ 1 for publish; created if missing
topics: [Economy 2027]                     # optional; must exist
featured: false                            # optional
seo_title: "…"                             # optional, ≤ 60
seo_description: "…"                       # optional, ≤ 160
```

**Behavior**

- Local images are uploaded through the Cloudinary integration: jpg, png, webp or avif; at most 10 MB; folder `towncrier/{env}/`.
- Body images (`![alt](./x.jpg)`) are uploaded the same way and rewritten to `cloudinary:<public_id>`. An image with empty alt text is rejected.
- The script computes `word_count` and `tag_text`.
- Without `--publish` or `--at`, the post is saved as a draft.
- A slug only changes through `--rename-slug <old-slug>`. The post found at the old slug is renamed to the front-matter slug; if it was ever published, the old slug is added to `slug_redirects` (308). Renaming onto a slug that is already used is refused. Without the flag, a different slug creates a separate post.
- Optional front-matter `og_image` (public_id) and `canonical_url` (http/https) set the SEO overrides.

### Post lifecycle

| Command | Effect |
|---------|--------|
| `post:publish <slug> [--at <ISO>]` | Publish now, or schedule. Runs the publish-time validation. |
| `post:unpublish <slug>` | Return the post to draft. Its page then returns 404. |
| `post:archive <slug>` | Archive the post. Its page then returns 410. |
| `post:restore <slug>` | Move an archived post back to draft. |
| `post:feature <slug> [--off]` | Turn the `is_featured` flag on or off. |
| `post:list [--status <s>] [--category <slug>]` | Show a table of posts. |

### Taxonomy and authors

| Command | Effect |
|---------|--------|
| `category:upsert --name <n> [--slug <s>] [--description <d>] [--order <n>] [--nav/--no-nav] [--seo-title <t>] [--seo-description <d>] [--og-image <public_id>]` | Create or update a category. Revalidates `nav`. |
| `tag:upsert --name <n>` | Create or update a tag. |
| `topic:upsert --name <n> [--featured]` | Create or update a topic. |
| `author:upsert --name <n> [--bio <b>] [--avatar <file>]` | Create or update an author. |

## Moderation

| Command | Effect |
|---------|--------|
| `comments:list [--status pending] [--post <slug>]` | Lists id, post, name, created_at and the first 80 characters of the body. The email is shown only with `--show-email`. |
| `comments:moderate <id…> --approve \| --reject \| --spam` | Changes status and adjusts `comment_count` in the same transaction. |

## Maintenance

| Command | Effect |
|---------|--------|
| `counts:reconcile [--dry-run]` | Recomputes `like_count`, `view_count`¹ and `comment_count` from the source tables and reports any drift. |
| `prune` | Deletes expired `rate_limits` windows and `post_view_events` older than 90 days. Schedule it daily. |
| `cache:revalidate <tag…>` | Calls `/api/revalidate` manually. |
| `newsletter:export [--status active]` | Writes subscriber emails as CSV to stdout, for handover to an email provider. |
| `newsletter:unsubscribe <email>` | Sets the subscriber's status to `unsubscribed` (for deletion requests). |
| `db:migrate` / `db:seed` / `db:setup` | Run migrations, run the idempotent seed, or both. |

¹ `view_count` can only be checked for drift within the retained 90-day window, because older view events are pruned. Outside that window the stored value is kept.

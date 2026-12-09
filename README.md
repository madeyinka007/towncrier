# Towncrier

An editorial news site: politics, business, policies, leadership and branding. Readers need no account (optional reader accounts are planned behind `FEATURE_READER_ACCOUNTS`); editors publish through command-line scripts. Built with Next.js 16 (App Router, Cache Components), PostgreSQL 18 and Drizzle, styled with the Locapitol design system, and hosted on AWS Amplify with Neon PostgreSQL (a Docker image is kept for local use and portability).

The rules this codebase follows are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md). The feature specs, plans and contracts are in [`specs/001-news-publishing-site/`](specs/001-news-publishing-site/) and [`specs/002-site-redesign/`](specs/002-site-redesign/) (the redesign: new homepage, topic, tag and author pages, tips, Terms of Use).

## Quick start

You need Node.js 24 (`.nvmrc`), npm and Docker.

```bash
cp .env.example .env          # dummy values work locally; set DB_PORT if 5432 is taken
docker compose up -d db       # PostgreSQL 18 with the migrator and app roles
npm install && npm run db:setup   # migrate + seed sample content
npm run dev                   # http://localhost:3000
```

`docker compose up -d` also builds and runs the production app container on port 3000.

## Environment

Every variable is documented in [`.env.example`](.env.example) and validated at startup by `src/config/env.ts`. The app refuses to start if a value is missing or invalid.

| Variable | Purpose |
|---|---|
| `SITE_ENV` | `local`, `preview` or `production`. Anything but production blocks indexing. |
| `NEXT_PUBLIC_SITE_URL` | Public base URL, used for canonical URLs, the sitemap and operator revalidation. |
| `DATABASE_URL` | DML-only app role. Used by the app and operator scripts. |
| `MIGRATION_DATABASE_URL` | DDL role. Used only by `npm run db:migrate`. |
| `IP_HASH_SECRET`, `FORM_SIGNING_SECRET`, `REVALIDATE_SECRET` | Secrets, 32+ characters each (`openssl rand -hex 32`). |
| `TRUSTED_PROXY_HEADER` | The header your reverse proxy sets with the client IP, e.g. `x-real-ip`. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image hosting and uploads. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Optional. GA4 loads only in production, and only after the visitor consents. |

## Tests

```bash
docker compose --profile test up -d db-test   # throwaway PostgreSQL on 5433
npm run lint && npm run typecheck && npm run format:check
npm test                    # unit + component, with coverage thresholds
npm run test:integration    # against the real test database
npm run build && npm run test:e2e    # Playwright + axe against the production build
```

E2E runs `db:setup` against the database in `.env` before starting. Set `E2E_SKIP_DB_SETUP=1` if you prepare the database yourself.

## Editorial operations

**Feature 003:** where `FEATURE_MANAGE_ROUTE=true` (local and staging, never production), editors can do most of this in the browser at `/manage`. It has no sign-in, so read [Management route](docs/operations.md#management-route-feature-003-constitution-v4-71) before turning it on. The scripts below keep working and share its rules.

Editors with database credentials run these scripts (contracts: [`operator-cli.md`](specs/001-news-publishing-site/contracts/operator-cli.md)). Every script validates its input and writes in a single transaction, so a failure writes nothing and exits non-zero. It prints a summary and then asks the running site (`NEXT_PUBLIC_SITE_URL`) to refresh its caches. If the site can't be reached, changes still appear within 15 minutes.

### Writing and publishing

Write a Markdown file with YAML front-matter:

```markdown
---
title: "Central Bank Holds Rates Steady"
excerpt: "Rates are unchanged for a third month."
category: business          # an existing category slug
author: daniel-reyes        # an existing author slug
featured_image: ./bank.jpg  # local file (uploaded) or an existing Cloudinary public_id
featured_image_alt: "The central bank building"
standfirst: "Shown under the headline; ≤ 300"   # optional; the excerpt is used otherwise
lead_caption: "Photo: Towncrier"               # optional caption for the featured image, ≤ 250
tags: [Inflation, Interest Rates]   # created if missing; at least one to publish
topics: [Cost of Living]            # must already exist
featured: false
seo_title: "Rates Held Steady"      # optional, ≤ 60
seo_description: "…"                # optional, ≤ 160
---
Article body in Markdown. Body images need alt text: ![A harbour at dawn](./harbour.jpg "Photo caption")
```

```bash
npm run post:import -- story.md                  # save as a draft
npm run post:import -- story.md --publish        # publish now
npm run post:import -- story.md --at 2027-01-15T09:00:00Z   # schedule
npm run post:import -- story.md --rename-slug old-slug       # change a slug; adds a 308 redirect if it was published

npm run post:publish   -- <slug> [--at <ISO>]    # publish or schedule a draft
npm run post:unpublish -- <slug>                 # back to draft; the page returns 404
npm run post:archive   -- <slug>                 # page returns 410; removed from the sitemap
npm run post:restore   -- <slug>                 # archived → draft
npm run post:feature   -- <slug> [--off]         # homepage lead/featured stories
npm run post:list      -- [--status draft|published|archived] [--category <slug>]
```

### Sections, tags, topics and authors

```bash
npm run category:upsert -- --name "Politics" --order 1 --nav --description "…" [--seo-title …] [--seo-description …] [--og-image <public_id>]
npm run tag:upsert      -- --name "Inflation"
npm run topic:upsert    -- --name "Elections 2027" --featured --description "…" [--key-story <post-slug|none>]
npm run author:upsert   -- --name "Amara Okafor" --bio "…" [--avatar ./face.jpg] [--role "City reporter"] [--joined 2019]
npm run settings:set    -- --community-category <slug|none>   # homepage Community block
npm run settings:set    -- --picture-news-category <slug|none> # homepage Picture News block
```

### Comments, newsletter and maintenance

```bash
npm run comments:list       -- [--status pending] [--post <slug>] [--show-email]
npm run comments:moderate   -- <id…> --approve | --reject | --spam
npm run newsletter:export   -- [--status active] > subscribers.csv
npm run newsletter:unsubscribe -- <email>
npm run counts:reconcile    -- [--dry-run]     # recompute like/view/comment counters
npm run tips:list          -- [--status new|read|spam] [--author <slug>] [--full <id>]
npm run tips:mark          -- <id…> --status read|spam
npm run tips:delete        -- <id…>
npm run prune                                  # daily: old rate-limit windows, view events and tips past TIP_RETENTION_DAYS
npm run cache:revalidate    -- posts nav       # manual cache refresh
```

## Deployment

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit, integration, migration-drift, build with a bundle budget, E2E with axe, Lighthouse, a security audit and a Docker build check on every pull request. Staging and production run on **AWS Amplify Hosting** with **Neon** PostgreSQL: merges to `main` deploy to staging, and a `vX.Y.Z` tag promotes the same commit to production after manual approval. Migrations always run first, with the migration role. Setup and release steps: [docs/operations.md](docs/operations.md#hosting-aws-amplify--neon-constitution-v3-134).

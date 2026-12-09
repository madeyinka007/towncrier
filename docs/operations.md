# Operations

## Hosting: AWS Amplify + Neon (constitution v3 §13.4)

Staging and production run on **AWS Amplify Hosting** (Next.js SSR) with **Neon** PostgreSQL 18. Nothing in the application code is specific to either; the host-specific parts are `amplify.yml`, `.github/workflows/deploy.yml`, `.github/workflows/scheduled.yml` and `scripts/deploy/`.

### One-time setup

**1. Neon**

1. Create a project on **Postgres 18**, in the AWS region you'll use for Amplify. Rename the default branch to `production`.
2. In the SQL editor on `production`, create the application role. It gets data rights only (§11.7); the project owner role (`neondb_owner`) runs migrations. Use a generated password of at least 32 characters (`openssl rand -hex 24`):

   ```sql
   CREATE ROLE towncrier_app LOGIN PASSWORD '<generated>';
   GRANT CONNECT ON DATABASE neondb TO towncrier_app;
   GRANT USAGE ON SCHEMA public TO towncrier_app;
   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO towncrier_app;
   ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public
     GRANT USAGE, SELECT ON SEQUENCES TO towncrier_app;
   ```

   Create it with SQL, not in the Neon console: console-created roles get `neon_superuser`.
3. Create a `staging` branch from `production`. Branches copy roles **and their passwords**, so on `staging` reset `neondb_owner` in the console and run `ALTER ROLE towncrier_app PASSWORD '<another generated>';`.
4. Note four connection strings, all with `sslmode=require`:

   | Use | Role | Endpoint |
   |---|---|---|
   | `DATABASE_URL` (app, scheduled jobs) | `towncrier_app` | **pooled** (`-pooler` in the host) |
   | `MIGRATION_DATABASE_URL` (deploy workflow) | `neondb_owner` | **direct** (no `-pooler`) |

   One of each for `production` and for `staging`.
5. Backups: set the project's history retention to **at least 7 days** (point-in-time restore, §11.7), and do the restore drill below before `v1.0.0`.
6. Seed staging once: `MIGRATION_DATABASE_URL=<staging direct> npm run db:migrate`, then `DATABASE_URL=<staging pooled> npm run db:seed`.

**2. Amplify**

1. Create an app from the GitHub repository. Amplify detects Next.js SSR and uses `amplify.yml`.
2. Add two branches: `main` (staging) and `production` (create the Git branch first: `git push origin main:production`). Turn **off automatic builds** on both, and turn off PR previews: only the Deploy workflow starts builds, after migrations.
3. Build settings → Build image → set **Node.js 24** under live package updates if the build log shows another version.
4. Environment variables, per branch. All server variables from `.env.example` except `MIGRATION_DATABASE_URL`, plus:

   | Variable | `main` (staging) | `production` |
   |---|---|---|
   | `SITE_ENV` | `preview` | `production` |
   | `NEXT_PUBLIC_SITE_URL` | `https://staging.<domain>` | `https://<domain>` |
   | `DATABASE_URL` | staging **pooled** | production **pooled** |
   | `DB_POOL_MAX` | `3` | `5` |
   | `TRUSTED_PROXY_HEADER` / `TRUSTED_PROXY_HOPS` | `x-forwarded-for` / `1` | same |

   Generate every secret separately per branch (`openssl rand -hex 32`). The build writes these to `.env.production` inside the build only (`scripts/deploy/write-amplify-env.mjs`, §11.5); values must not contain `'`, `$` or line breaks.
5. Domain management: add the production domain on `production` and the staging subdomain on `main`.

**3. AWS access for GitHub Actions (OIDC, no stored keys)**

1. IAM → Identity providers → add `token.actions.githubusercontent.com` (audience `sts.amazonaws.com`).
2. Create a role trusted by that provider, limited to this repository (`repo:<owner>/towncrier:environment:staging` and `…:environment:production`), with only `amplify:StartJob`, `amplify:GetJob`, `amplify:GetBranch` and `amplify:GetApp` on the app's ARN (feature 003: the production deploy reads the branch and app variables to refuse an enabled management route).

**4. GitHub environments** (`staging` and `production`; add yourself as a required reviewer on `production`)

| Kind | Name | Value |
|---|---|---|
| Secret | `MIGRATION_DATABASE_URL` | that environment's direct owner URL |
| Secret | `DATABASE_URL` | that environment's pooled app URL (scheduled jobs) |
| Secret | `AWS_DEPLOY_ROLE_ARN` | the role from step 3 |
| Variable | `AMPLIFY_APP_ID` | the Amplify app ID |
| Variable | `AWS_REGION` | e.g. `eu-west-1` |
| Variable | `SITE_URL` | the environment's public URL |

### Check on staging before the first production release

- **Client IP.** With `TRUSTED_PROXY_HOPS=1`, send four tips in a row with a different forged `X-Forwarded-For` each time (`curl -H 'X-Forwarded-For: 1.2.3.<n>'`). The fourth must be rate-limited. If not, the hop count is wrong; adjust it and repeat.
- **Cache refresh.** Edit a published post, run `npm run cache:revalidate` for it, and reload the article several times from different networks. Every load must show the change within a minute. Amplify may run several server instances; if some keep the old version until the cache expires, record it here.
- **Rollback.** Note the version in `/api/health`, then confirm the Deploy log shows the health gate checking that version.

## Releases

1. Merge to `main`. When CI passes, the Deploy workflow runs migrations on the staging database, starts the Amplify build of that commit on the `main` branch, waits for `/api/health` to report the commit, and redeploys the previous commit if it does not. A healthy deploy is recorded on the commit as `deploy/staging`.
2. Verify on staging, including the [Rich Results Test](https://search.google.com/test/rich-results) for an article.
3. Tag the same commit: `git tag v1.2.3 && git push origin v1.2.3`. The production job refuses a commit without a healthy `deploy/staging`, runs the launch checks, and waits for approval. It then migrates the production database, moves the `production` branch to the tag, builds, runs the health gate and rolls back on failure.

A failed Amplify build never takes traffic: the previous version keeps serving. `/api/health` reports the running commit as `version`.

## Scheduled jobs

| Job | Schedule | Command |
|---|---|---|
| Prune rate limits, old view events, expired tips, used sign-in links and expired sessions | daily | `npm run prune` |
| Counter drift check | weekly | `npm run counts:reconcile -- --dry-run` |

Both run from `.github/workflows/scheduled.yml` against staging and production, with each environment's `DATABASE_URL` secret. Run one by hand from the Actions tab (**Run workflow**).

## Tips (feature 002, constitution §8.9)

Reader tips from the category, topic and author pages are stored, never published. Check them daily:

```bash
npm run tips:list                       # newest first; --status new|read|spam, --author <slug>
npm run tips:list -- --full <id>        # one tip in full, with any contact details
npm run tips:mark -- <id…> --status read
npm run tips:delete -- <id…>            # e.g. on a deletion request
```

Tips caught by the spam checks are stored with status `spam`. `npm run prune` deletes tips older than `TIP_RETENTION_DAYS` (at most 365).

## Editor settings and curation (feature 002)

- **Community block** on the homepage: `npm run settings:set -- --community-category <slug>` (or `none` to hide it).
- **Picture News block** on the homepage (feature 003): `npm run settings:set -- --picture-news-category <slug>` (or `none` to hide it). It shows the 10 newest posts of that section; the seed sets Gallery.
- **Topic key story**: `npm run topic:upsert -- --name "<Topic>" --key-story <post-slug>`; the newest story is used when it is unset, unpublished or no longer in the topic.
- **Author role and joined year**: `npm run author:upsert -- --name "<Name>" --role "City reporter" --joined 2019`.
- **Standfirst and photo caption**: `standfirst:` and `lead_caption:` front matter in `post:import`.

## Management route (feature 003, constitution v4 §7.1)

`/manage` lets editors create, edit, publish, schedule, archive and feature posts; manage sections, the navigation order, tags (including merges), topics and authors; moderate comments; and upload images to Cloudinary, all without a terminal. The operator scripts keep working and use the same services, so both appear in **Manage → Changes**.

**There is no sign-in.** Anyone who can reach `/manage` can change or delete content and upload images to the Cloudinary account. Safeguards:

- Off unless `FEATURE_MANAGE_ROUTE=true`; while off, every `/manage` page and action answers 404.
- **Never in production.** The app refuses to start with it on when `SITE_ENV=production`, and the production deploy fails if the Amplify `production` branch or app has it set (the deploy role needs `amplify:GetBranch` and `amplify:GetApp`).
- Writes must come from the site itself (a missing or foreign `Origin` is refused), are rate-limited per network address (60 changes a minute, 20 uploads an hour), never overwrite a newer version, and are logged with a scrambled requester id. Pages are `no-store` and never indexed.

**Turn it on for staging:**

1. Amplify → `main` branch → Environment variables: `FEATURE_MANAGE_ROUTE=true` (and real `CLOUDINARY_*` values; `IMAGE_UPLOAD_TRANSPORT` stays unset, meaning `cloudinary`).
2. **Run job** on `main` (not Redeploy). The flag is read at build time too: it raises the upload size limit for that build only.
3. Recommended: Amplify → Hosting → Access control → password-protect the `main` branch. This needs no code and keeps strangers out of `/manage` on staging.

To turn it off, remove the variable and run a new job.

**Uploads:** JPG, PNG, WebP or AVIF, up to 10 MB; the server checks the file's contents, not its name. The host limits a request to about 6 MB, so the page shrinks larger photos in the browser first (long edge ≤ 3200 px). Without JavaScript, files over 4 MB may be refused. Images for post bodies are uploaded on **Manage → Images**, which gives the Markdown snippet to paste; uploads nothing uses are listed there and can be deleted.

**Changes reach readers** within a minute: pages are refreshed on save, and the proxy's route gate (404/410/308) refreshes every 60 seconds.

## Reader accounts (feature 002 Release B)

Reader accounts stay off until `FEATURE_READER_ACCOUNTS=true`. While off, `/sign-in`, `/account` and `/auth/*` return 404 and no Login, Save or Follow controls render.

**Before turning them on in an environment:**

1. **Email (Postmark).** Create a Postmark server, verify the sending domain (SPF, DKIM, Return-Path) and turn tracking off on the transactional stream. Set `EMAIL_TRANSPORT=postmark`, `POSTMARK_SERVER_TOKEN` and `EMAIL_FROM` (an address on the verified domain).
2. **Secrets.** Set `AUTH_SECRET` (`openssl rand -hex 32`). It signs Save/Follow intents and the OAuth state cookie; rotating it signs everyone out of an in-progress Google/Apple sign-in, but not out of existing sessions.
3. **Google (optional).** In Google Cloud, create an OAuth client (Web application) with the redirect URI `{SITE_URL}/auth/google/callback`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
4. **Apple (optional).** In Apple Developer, create a Services ID with Sign in with Apple, register and verify the site's domain, add the return URL `{SITE_URL}/auth/apple/callback`, and create a key. Set `APPLE_CLIENT_ID` (the Services ID), `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY` (the `.p8` contents; newlines may be written as `\n`). Apple only works on a real HTTPS domain, so test it on staging.
5. Set `FEATURE_READER_ACCOUNTS=true`, deploy to staging, run quickstart section 2 (B1–B12), then production.

Each provider button appears only when its variables are set; the emailed link always works.

**Requests and support.** Deletion requests: `npm run readers:delete -- --email <address>` (prints only `deleted` or `not found`). Counts only: `npm run readers:stats`. Reader accounts are never listed or exported in bulk. Backups containing deleted accounts age out within 30 days (see the backup schedule below); keep backup retention at 30 days or less.

**Security events** are logged without personal data: `reader.sign_in_requested`, `reader.signed_in`, `reader.sign_in_failed` (with a reason), `reader.signed_out`, `reader.account_created`, `reader.identity_linked` and `reader.account_deleted`.

## Launch checks (feature 002, research R-33)

The production deploy runs `scripts/ci/check-launch.sh` first and stops while the Terms of Use are still the placeholder (`SITE.termsDraft`) or a contact address in `src/config/site.ts` uses `.example`. Replace `src/app/terms/content.mdx` with the reviewed terms, set `termsDraft: false`, and set the real privacy contact before tagging a release.

## Database backups (constitution §11.7)

**Requirement:** automated daily backups kept for at least 7 days, and a tested restore before the first `v1.0.0` release.

**Setup:** Neon point-in-time restore (history retention ≥ 7 days) covers this.
- Neon is reached over its public TLS endpoint because Amplify has no fixed outbound IPs (§11.7 exception): every role has a generated password of at least 32 characters, and TLS is required.
- Record the plan and retention here once configured:
  - Provider: Neon
  - Retention: _to fill in (≥ 7 days)_
  - Point-in-time recovery: yes

**Restore runbook:**
1. In Neon, create a branch from `production` at the point in time to restore (a **scratch branch**). Never restore over production.
2. Point a local checkout at it: set `DATABASE_URL` and `MIGRATION_DATABASE_URL` to the scratch branch.
3. `npm run db:migrate`. It must report no pending migrations, or apply only newer ones cleanly.
4. Verify: `npm run post:list -- --status published` shows the expected posts; `npm run counts:reconcile -- --dry-run` reports no drift.
5. To recover production, the owner decides to either repoint the app's `DATABASE_URL` (Amplify `production` branch variables, then redeploy) to the restored branch or copy specific rows back. Record the decision.
6. Delete the scratch branch.

**Restore drill log** (required before `v1.0.0`):

| Date | Backup restored | Result | By |
|---|---|---|---|
| _not yet performed_ | | | |

## Incident checklist

- Site down: check `/api/health`. A 503 means the database is unreachable; check the Neon status page and connection limits (`DB_POOL_MAX` × Amplify instances must stay under the pooler limit). Amplify build and runtime logs are in the Amplify console.
- Content not updating: run `npm run cache:revalidate -- posts nav`; check `REVALIDATE_SECRET` and `NEXT_PUBLIC_SITE_URL` in the operator's environment.
- Spam wave: list with `npm run comments:list -- --status pending`; reject or spam in bulk with `npm run comments:moderate -- <ids…> --spam`. Rate limits live in `src/config/rate-limits.ts`.

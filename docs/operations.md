# Operations

## Releases

1. Merge to `main`. CI passes and pushes `ghcr.io/<repo>:<sha>`. The Deploy workflow builds the matching migration image, runs migrations with the DDL role, deploys to **staging**, and rolls back automatically if `/api/health` fails.
2. Verify on staging, including the [Rich Results Test](https://search.google.com/test/rich-results) for an article.
3. Tag the same commit: `git tag v1.2.3 && git push origin v1.2.3`. After a reviewer approves the `production` environment, the same image is promoted: migrate, deploy, health gate, rollback on failure.

`/api/health` reports the running commit as `version`.

## Scheduled jobs

| Job | Schedule | Command |
|---|---|---|
| Prune rate limits, old view events, expired tips, used sign-in links and expired sessions | daily | `npm run prune` |
| Counter drift check | weekly | `npm run counts:reconcile -- --dry-run` |

Run both from the migration image (`ghcr.io/<repo>:<sha>-migrate`) with `DATABASE_URL` and the other environment variables set.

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
- **Topic key story**: `npm run topic:upsert -- --name "<Topic>" --key-story <post-slug>`; the newest story is used when it is unset, unpublished or no longer in the topic.
- **Author role and joined year**: `npm run author:upsert -- --name "<Name>" --role "City reporter" --joined 2019`.
- **Standfirst and photo caption**: `standfirst:` and `lead_caption:` front matter in `post:import`.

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

**Setup:** use your managed PostgreSQL provider's automated backups.
- Enable daily snapshots with **7-day (or longer) retention** and point-in-time recovery if available.
- Keep backups in the same region, encrypted at rest. The database is never exposed publicly.
- Record the provider, retention and the console location of backups here once configured:
  - Provider: _to fill in_
  - Retention: _to fill in_
  - Point-in-time recovery: _yes/no_

**Restore runbook:**
1. Restore the latest snapshot (or a point in time) to a **new scratch instance**. Never restore over production.
2. Point a local checkout at it: set `DATABASE_URL` and `MIGRATION_DATABASE_URL` to the scratch instance.
3. `npm run db:migrate`. It must report no pending migrations, or apply only newer ones cleanly.
4. Verify: `npm run post:list -- --status published` shows the expected posts; `npm run counts:reconcile -- --dry-run` reports no drift.
5. To recover production, the owner decides to either repoint the app's `DATABASE_URL` to the restored instance or copy specific rows back. Record the decision.
6. Delete the scratch instance.

**Restore drill log** (required before `v1.0.0`):

| Date | Backup restored | Result | By |
|---|---|---|---|
| _not yet performed_ | | | |

## Incident checklist

- Site down: check `/api/health`. A 503 means the database is unreachable; check the provider status and connection limits (`DB_POOL_MAX`).
- Content not updating: run `npm run cache:revalidate -- posts nav`; check `REVALIDATE_SECRET` and `NEXT_PUBLIC_SITE_URL` in the operator's environment.
- Spam wave: list with `npm run comments:list -- --status pending`; reject or spam in bulk with `npm run comments:moderate -- <ids…> --spam`. Rate limits live in `src/config/rate-limits.ts`.

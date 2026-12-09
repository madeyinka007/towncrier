# Contract: Configuration and Operator Interface

**Feature**: 003-content-management

## Environment variables (`src/config/env.ts`, `.env.example`)

| Variable | Type | Default | Rules |
|---|---|---|---|
| `FEATURE_MANAGE_ROUTE` | boolean (`true`/`false`) | `false` | **Invalid when `SITE_ENV=production` and true**, so the app refuses to start (research R-02). Read only via `manageRouteEnabled()` |
| `IMAGE_UPLOAD_TRANSPORT` | `cloudinary` \| `fake` | `cloudinary` | **Invalid when `SITE_ENV=production` and `fake`**. `fake` stores nothing and is for CI and E2E only |

Both are server variables, so `scripts/deploy/write-amplify-env.mjs` passes them through. Its test
already requires every `serverEnvSchema` key.

**Build-time use:** `next.config.ts` reads `FEATURE_MANAGE_ROUTE` at build to raise
`serverActions.bodySizeLimit` and `proxyClientMaxBodySize` to `11mb` (research R-09). On Amplify,
the branch variable is present during the build.

## Rate limits (`src/config/rate-limits.ts`)

| Action | Limit | Window | Key |
|---|---|---|---|
| `manage_write` | 60 | 60 s | `ip_hash` |
| `manage_upload` | 20 | 1 h | `ip_hash` |

## Operator scripts (changed)

| Command | Change |
|---|---|
| `settings:set` | Adds `--picture-news-category <slug\|none>` |
| `category:upsert`, `tag:upsert`, `topic:upsert`, `author:upsert` | Behaviour unchanged. They now call the shared `taxonomy` services (R-06), so they also write `content_changes` (`source = 'script'`) and refuse stale overwrites only when `--version` is given |
| `post:import`, `post:publish`, `post:unpublish`, `post:archive`, `post:restore`, `post:feature` | Unchanged flags; they write `content_changes` (`source = 'script'`) |
| `prune` | Also deletes `content_changes` older than 180 days |

## Deploy (`.github/workflows/deploy.yml`, docs/operations.md)

- **Production check:** the production job runs `aws amplify get-branch --app-id $AMPLIFY_APP_ID
  --branch-name production` before migrating. It fails with "Management route is enabled for
  production; remove FEATURE_MANAGE_ROUTE from the Amplify production branch" when the variable is
  `true`.
- **IAM:** the deploy role's policy gains `amplify:GetBranch` on the app ARN.
- **Staging:** setting `FEATURE_MANAGE_ROUTE=true` on the Amplify `main` branch and rebuilding
  turns the route on. An Amplify branch password (Hosting → Access control) is recommended,
  optional, and needs no code.

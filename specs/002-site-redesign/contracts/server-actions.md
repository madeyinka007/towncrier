# Contract: Server Actions (feature 002)

These follow the same pipeline, `ActionResult` type and no-JavaScript Post/Redirect/Get rule as `specs/001-news-publishing-site/contracts/server-actions.md`. The steps are: Zod parse → identify (ip hash, and session where needed) → rate limit → exactly one service call → map errors to messages. Without JavaScript (no `next-action` header), every action redirects with a notice query parameter instead of returning a result.

New error codes: `AUTH_REQUIRED` (handled by redirecting, never shown) and `INVALID_LINK`.

| Code           | Message                                                                            |
| -------------- | ---------------------------------------------------------------------------------- |
| `INVALID_LINK` | "This sign-in link has expired or has already been used. Request a new one below." |
| `RATE_LIMITED` | "Please try again shortly." (unchanged)                                            |

## Release A

### `submitTip(formData)` — `src/server/actions/tip-actions.ts`

| Field          | Rule                                                    |
| -------------- | ------------------------------------------------------- |
| `message`      | 10–5000 chars after trimming                            |
| `name`         | optional, ≤ 80                                          |
| `contactEmail` | optional, valid email, ≤ 254                            |
| `authorId`     | optional uuid of an author with published posts         |
| `source`       | same-origin path, ≤ 200                                 |
| `website`      | honeypot; must be empty                                 |
| `ts`, `sig`    | signed form timestamp; must be ≥ 3 s old and ≤ 24 h old |

Spam checks (shared with comments, `services/spam.ts`): a filled honeypot or more than 2 links → stored with `status = spam` and the normal success response, exactly as comments do; a form submitted in under 3 s → `VALIDATION`; a duplicate (same `ip_hash` and message hash within 24 h) → not stored, normal success. Rate limit `tip`.

Result: `{ ok: true, data: { received: true } }`. No-JS redirect: `<source>?tip=sent#tip` or `?tip=error#tip`. The panel says "Thanks — your tip has reached the newsroom." (wording follows constitution §7.4).

### `loadMoreTagPosts(slug, sort, page)` — `src/server/actions/listing-actions.ts`

Read-only. Validates `slug` (slug format), `sort` (enum) and `page` (1–1000). Rate limit `load_more`. Returns `{ items: ReactNode /* rendered PostCards */, nextPage: number | null }`. Returns `NOT_FOUND` for an unknown or empty tag. This is used only by the Load more island; without JS, Load more is a plain link.

## Release B (each returns `NOT_FOUND` while `FEATURE_READER_ACCOUNTS` is off)

### `requestSignInLink(formData)` — `src/server/actions/auth-actions.ts`

Fields: `email` (Zod email, normalized), `next` (validated path), `intent` (optional signed intent), and the honeypot. Rate limits: `sign_in_ip`, then `sign_in_email`. It always redirects to `/sign-in?sent=1` (or returns ok), whether the email is known, unknown or rate-limited by email; the IP limit shows `RATE_LIMITED`. The token is created and the email sent inside `after()` (research R-22).

### `confirmSignIn(formData)`

Field: `token` (43-char base64url). Consumes the token atomically. On success it finds or creates the account, creates a session cookie, applies the stored intent, then redirects (303) to `next_path`. Failure → `/sign-in?error=expired`.

### `signOut()`

Deletes the session row and clears the cookie, then redirects to `/`.

### `toggleSave(formData)` / `toggleFollow(formData)`

| Field                             | Rule                                                       |
| --------------------------------- | ---------------------------------------------------------- |
| `postId` (save)                   | uuid of a published post                                   |
| `targetType`, `targetId` (follow) | `topic` or `author`; the target must have published posts  |
| `mode`                            | `on` or `off` (explicit, so a double submit is idempotent) |
| `next`                            | validated path of the current page                         |

When signed out: redirect (303) to `/sign-in?next=<next>&intent=<signed intent for mode=on>`. When signed in: rate limit `account_write`, then an idempotent insert or delete. No-JS: redirect to `<next>?saved=1|0` or `?follow=1|0`. Result: `{ saved: boolean }` or `{ following: boolean }`.

### `updateDisplayName(formData)`

`displayName`: 1–80 chars after trimming. Rate limit `account_write`.

### `deleteAccount(formData)`

Field: `confirm` must equal the literal `"delete"`. This hard-deletes the account (cascading to identities, sessions, saved articles and follows), clears the cookie, logs `reader.account_deleted` with no personal data (only a random event id), and redirects to `/?account=deleted`.

## Logging (FR-030)

Security events are logged with no email, name, token or IP. The only fields are the event name, provider and outcome: `reader.sign_in_requested`, `reader.signed_in` (`method`), `reader.sign_in_failed` (`reason`), `reader.signed_out`, `reader.account_created` (`method`), `reader.identity_linked` (`provider`) and `reader.account_deleted`.

# Contract: Auth Route Handlers (feature 002, Release B)

OAuth needs real HTTP endpoints (redirects to and callbacks from the providers), so these are Route Handlers under `src/app/auth/`. All of them return 404 while `FEATURE_READER_ACCOUNTS` is off or the provider's env vars are missing. Responses carry `Cache-Control: no-store`.

## `POST /auth/[provider]` — start

- `provider` ∈ `google`, `apple`.
- Origin check: `Origin` must equal `NEXT_PUBLIC_SITE_URL`, otherwise 403 (constitution §11.3).
- Form fields: `next` (validated path) and `intent` (optional, signed).
- The handler:
  1. Creates `state` (32 random bytes), a `nonce`, and for Google a PKCE `codeVerifier`.
  2. Sets the cookie `tc_oauth_<provider>`, a value sealed with `AUTH_SECRET` (HMAC-signed JSON `{state, nonce, codeVerifier?, next, intent?}`). Attributes: `HttpOnly; Secure; Path=/auth; Max-Age=600`, with `SameSite=Lax` for Google and `SameSite=None` for Apple.
- Response: **303** to the provider's authorization URL.
  - Google: scopes `openid email profile`, plus `nonce` and PKCE.
  - Apple: scopes `name email`, `response_mode=form_post`, plus `nonce`.

## `GET /auth/google/callback`

- Query: `code`, `state`, or `error`.
- The handler:
  1. Checks that `state` matches the cookie.
  2. Exchanges the code with the `codeVerifier`.
  3. Decodes the ID token and checks `iss`, `aud`, `exp`, `nonce`, and `email_verified === true`.
  4. Links or creates the account (research R-23).
  5. Creates a session, applies the intent, and clears the cookie.
- Success → **303** to `next`. Any failure → **303** `/sign-in?error=provider` and a `reader.sign_in_failed` log entry.

## `POST /auth/apple/callback`

- Apple's `form_post` sends a cross-site POST. This is the documented exception to the Origin check: it is validated by `state` (from the `SameSite=None` cookie) and by the ID token's `nonce`, `iss` = `https://appleid.apple.com` and `aud` = `APPLE_CLIENT_ID`.
- Form: `code`, `state`, `user` (JSON with the name, first authorization only), or `error`.
- Otherwise the same as the Google callback. Success → **303** to `next`.

## Environment variables (added to `src/config/env.ts`, server-only)

| Variable                                                                | Required when            | Notes                                                                       |
| ----------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------- |
| `FEATURE_READER_ACCOUNTS`                                               | always (default `false`) | `true` enables Release B                                                    |
| `AUTH_SECRET`                                                           | accounts on              | ≥ 32 bytes; signs intents and OAuth cookies                                 |
| `EMAIL_TRANSPORT`                                                       | accounts on              | `postmark`, `outbox` or `log`; `outbox` and `log` are refused in production |
| `POSTMARK_SERVER_TOKEN`                                                 | transport = postmark     |                                                                             |
| `EMAIL_FROM`                                                            | accounts on              | e.g. `Towncrier <signin@…>`                                                 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                              | optional                 | Google button hidden when unset                                             |
| `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | optional                 | Apple button hidden when unset; the key is PKCS#8 PEM                       |
| `TIP_RETENTION_DAYS`                                                    | optional                 | default 365; integer 1–365 (constitution §8.9)                              |

Redirect URIs to register with the providers: `{SITE_URL}/auth/google/callback` and `{SITE_URL}/auth/apple/callback`. Apple also needs the site's domain verified for the Services ID, so Apple sign-in can only be tested on staging and production (HTTPS, real domain).

## Email sent

Only one email, the sign-in link:

- Subject: "Your Towncrier sign-in link".
- Plain text and minimal HTML body: the link `{SITE_URL}/sign-in?token=…`, the 15-minute expiry, and "If you didn't ask for this, you can ignore this email."
- No tracking pixels or click tracking (the Postmark stream has tracking off).

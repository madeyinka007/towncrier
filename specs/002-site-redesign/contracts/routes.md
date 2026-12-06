# Contract: Routes (feature 002)

Additions and changes to `specs/001-news-publishing-site/contracts/routes.md`. Every page renders the new header and footer (FR-001 to FR-003). Status codes for gated routes are decided in `src/proxy.ts` before streaming (feature 001 R-17, research R-29).

## Public pages (Release A)

| Route              | Query                                                                                                                    | Status rules                                                                                        | Robots / canonical                                                                               | Cache                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `/`                | `page` (Latest news)                                                                                                     | 404 when `page` is out of range; 308 `?page=1` → `/`                                                | page 1 indexable; page ≥ 2 `noindex, follow`, self-canonical                                     | data `"use cache"` (`posts`, `topics`, `tags`, `settings`) |
| `/article/[slug]`  | `comments`, `comment`, `tip` (unchanged notices)                                                                         | unchanged (404, 410, 308)                                                                           | unchanged                                                                                        | unchanged                                                  |
| `/category/[slug]` | `page`, `sort` (`newest`, `most-read`, `oldest`), `q` (sidebar search → redirects to `/search?q=…&category=slug`), `tip` | unchanged                                                                                           | newest: as before; other sorts: `noindex, follow`, canonical to the newest URL for the same page | `category:<id>`, `posts`                                   |
| `/topic/[slug]`    | `page`, `sort`, `tip`, `follow`                                                                                          | 404 for an unknown topic, a topic with 0 published posts, or an out-of-range page; 308 `?page=1`    | per research R-29                                                                                | `topic:<id>`, `posts`                                      |
| `/tag/[slug]`      | `page`, `sort`                                                                                                           | as topic                                                                                            | per research R-29                                                                                | `tag:<id>`, `posts`                                        |
| `/author/[slug]`   | `page`, `category`, `tip`, `follow`                                                                                      | 404 for an unknown author, an author with 0 published posts, or an out-of-range page; 308 `?page=1` | filtered → `noindex, follow`, canonical to unfiltered                                            | `author:<id>`, `posts`                                     |
| `/terms`           | —                                                                                                                        | 200                                                                                                 | indexable; `/terms` in sitemap                                                                   | static                                                     |
| `/privacy-policy`  | —                                                                                                                        | unchanged; gains `#cookies`, `#tips` and `#accounts` anchors                                        | unchanged                                                                                        | static                                                     |
| `/search`          | adds `category` (slug) to limit results                                                                                  | unchanged                                                                                           | `noindex, follow`                                                                                | unchanged                                                  |

**Breadcrumbs (visible and JSON-LD)**:

- Topic: Home → Topics → {Topic}. "Topics" has no page and renders as plain text.
- Tag: Home → Tags → {Tag}
- Author: Home → Authors → {Author}

**JSON-LD**:

- Topic and tag pages: `CollectionPage`.
- Author pages: `ProfilePage` with `mainEntity: Person` (`name`, `jobTitle` = role, `description` = bio, `image`, `url`).
- `NewsArticle.author.url` now points to `/author/[slug]`.

**Link changes (FR-017)**: tag pills → `/tag/[slug]`; topic pills and Hot topics cards → `/topic/[slug]`; author names → `/author/[slug]`. Old `/search?tag=` and `/search?topic=` URLs keep working (`noindex`).

## Sitemap and robots (constitution §9.4)

- `/sitemap.xml` adds `/terms` and every topic, tag and author with at least one published post, with their paginated pages (newest order only, page ≥ 2 included). `lastModified` = newest `updated_at` among the term's published posts. Homepage page ≥ 2 is excluded (it is `noindex`).
- `robots.txt` adds `Disallow: /sign-in`, `Disallow: /account` and `Disallow: /auth/`.

## Reader account pages (Release B; 404 while `FEATURE_READER_ACCOUNTS` is off)

All of these are sent with `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer`, set by the proxy.

| Route                | Method | Behaviour                                                                                                                                                                                                                                                                                                                                                           |
| -------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/sign-in`           | GET    | One page with three states (constitution §1.2 lists only `/sign-in`). Default state: email form (Server Action `requestSignInLink`), plus Google and Apple buttons (POST forms to `/auth/[provider]`) for each configured provider. Reads `next`, `intent` and `error` (`expired`, `provider`, `rate`) from the query. A signed-in visitor is redirected to `next`. |
| `/sign-in?sent=1`    | GET    | Same page, "Check your inbox" state. Its wording is the same whether or not the email has an account.                                                                                                                                                                                                                                                               |
| `/sign-in?token=…`   | GET    | Same page, confirm state. Shows "Sign in to Towncrier as {masked email}" with one POST button (Server Action `confirmSignIn`). Never consumes the token on GET (constitution §11.3). Shows the "expired or already used" message with a request-again link when the token is invalid.                                                                               |
| `/account`           | GET    | Redirects to `/sign-in?next=/account` when signed out. Shows display name (editable), email, linked providers, Sign out, and Delete account (with a confirm step).                                                                                                                                                                                                  |
| `/account/saved`     | GET    | Saved articles, newest save first, 12 per page, `?page`. Each has an Unsave form.                                                                                                                                                                                                                                                                                   |
| `/account/following` | GET    | Followed topics and authors (with Unfollow), then the Following feed, 12 per page, `?page`.                                                                                                                                                                                                                                                                         |

Auth Route Handlers are listed in `http-api.md`.

# Contract: Server Actions (reader mutations)

All actions live in `src/server/actions/`. Each one runs these steps in order:

1. Parse the `FormData` or arguments with Zod.
2. Read `tc_vid` and `ipHash`.
3. Apply the rate limit.
4. Call exactly one service function.
5. Map domain errors to user-safe messages.

Next.js's built-in Origin/Host check protects every action against cross-site requests.

**Common result type** (`src/lib/result.ts`):

```ts
type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; fieldErrors?: Record<string, string> } };

type ErrorCode = "VALIDATION" | "RATE_LIMITED" | "NOT_FOUND" | "NO_VISITOR" | "UNEXPECTED";
```

**User-facing messages for each error code**:

| Code | Message |
|------|---------|
| `RATE_LIMITED` | "Please try again shortly." |
| `NO_VISITOR` | "Please enable cookies to like articles." |
| `UNEXPECTED` | "Something went wrong. Please try again." |

Messages never include internals.

---

## `toggleLikeAction(input)`

- **Called from**: the `LikeButton` client island, with optimistic UI.
- **Input**: `{ postId: uuid, liked: boolean }`. `liked` is the desired end state, which makes double taps idempotent.
- **Preconditions**: `tc_vid` is present (otherwise `NO_VISITOR`). The post is public (otherwise `NOT_FOUND`).
- **Rate limit**: `like`, 30 per minute per visitor.
- **Effect**: `likes.setLike(postId, visitorId, liked)`. Inserts or deletes the `post_likes` row and adjusts `like_count` in one transaction.
- **Success**: `{ ok: true, data: { liked: boolean, likeCount: number } }`.
- **Client**: reconciles to the server values. On error, reverts and shows the message in an `aria-live` region. On success, fires the `article_like` event (only after consent).

## `submitCommentAction(prevState, formData)`

- **Called from**: `<form action>` in `CommentForm`, used with `useActionState`. It works without JavaScript: the page re-renders with the returned state.
- **Fields**: `postId`, `authorName`, `authorEmail?`, `body`, `website` (honeypot), `ts` (signed timestamp).
- **Validation failure**: `VALIDATION` with per-field `fieldErrors`. The submitted values are echoed back so the form keeps the reader's text.
- **Rate limits**: `comment` (3 per 10 minutes) and `comment_daily` (20 per day), keyed by ip_hash.
- **Service**: `comments.submit()`. The service rules are (research R-07):

  | Condition | Stored status | Response to reader |
  |-----------|---------------|--------------------|
  | Honeypot filled, or more than 2 URLs | `spam` | normal success |
  | Bad, too-fast (< 3 s) or expired signature | not stored | `VALIDATION`: "Please wait a moment and try again." |
  | Duplicate body on the same post within 24 h | not stored | normal success |
  | Otherwise | `pending` | normal success |

  "Normal success" means the reader cannot tell whether the comment was stored or discarded.

- **Success**: `{ ok: true, data: { status: "pending" } }`. The UI shows "Your comment is awaiting moderation." and clears the body. The client fires the `comment_submit` event.

## `subscribeNewsletterAction(prevState, formData)`

- **Called from**: `<form action>` in `NewsletterForm`. It works without JavaScript.
- **Fields**: `email`, `source` (hidden; current path), `company` (honeypot).
- **Rate limit**: `newsletter`, 5 per hour per ip_hash.
- **Service**: `newsletter.subscribe()`. Upserts by `lower(email)`: a new address is inserted, an existing one is reactivated. A filled honeypot is silently ignored.
- **Success**: always `{ ok: true, data: { message: "Thanks — you're subscribed." } }`, whether the address was new, existing or a honeypot hit.
- **Invalid email**: `VALIDATION` with `fieldErrors.email = "Enter a valid email address."`
- **Client**: fires the `newsletter_subscribe` event. The email is never sent to analytics.

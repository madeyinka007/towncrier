# Contract: Analytics (GA4) Events and Consent

All event names live in `src/config/analytics-events.ts`. Events are sent only through `track(event, params)`, which does nothing unless all three hold:

- GA is enabled (production, with a measurement ID set)
- `tc_consent=granted`
- `window.gtag` exists

## Consent

| State | `analytics_storage` | ad signals | GA cookies | Events |
|-------|--------------------|------------|-----------|--------|
| No choice yet (banner shown) | denied | denied | none | not sent |
| Declined | denied | denied | none | not sent |
| Accepted | granted | denied (always) | set | sent |

- **Banner**: "We use analytics cookies to understand what you read. [Accept] [Decline] · Privacy policy". It is a non-modal bottom bar, keyboard-reachable, and does not trap focus.
- The choice is stored in `tc_consent` for 180 days. Reopening the choice: the footer's "Cookie settings" link clears `tc_consent`, which shows the banner again.

## Events

| Event | When | Params | Never include |
|-------|------|--------|---------------|
| `page_view` | GA4 enhanced measurement, including client-side navigations | automatic | — |
| `article_like` | a like succeeds (not on unlike) | `post_slug` | — |
| `article_share` | a share link or copy button is used | `method`: `facebook`, `x`, `linkedin`, `whatsapp`, `email`, `copy_link` or `native`; `post_slug` | — |
| `comment_submit` | the comment action returns ok | `post_slug` | name, email, body |
| `newsletter_subscribe` | the newsletter action returns ok | `source` (path) | email |
| `search` | the search page renders with a non-empty `q` | `search_term` (≤ 100 characters) | — |
| `article_read_75` | the reader scrolls past 75% of the article body, once per page view | `post_slug` | — |
| Web Vitals (`LCP`, `INP`, `CLS`, …) | `useReportWebVitals` | `value`, `metric_id` | — |

The `search` event is fired by a small client island on the search page because the query runs on the server. It sends the trimmed term that the server used.

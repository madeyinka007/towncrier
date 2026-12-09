# Contract: Routes

**Feature**: 003-content-management

## Management route `/manage/**` (constitution v4.0.0 §7.1)

**Rules for every path below:**

- **While `FEATURE_MANAGE_ROUTE` is false:** HTTP 404 with the site's not-found page, for GET and
  for any Server Action POST. No data is read or written.
- **While it is true:**
  - **Headers:** `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`,
    `<meta name="robots" content="noindex, nofollow">`.
  - **Rendering:** always rendered on request; never cached.
  - **Access:** no sign-in (owner decision, 2026-12-09).
  - **Links:** no public page links to any of these paths.
- Items are addressed by UUID `[id]`, so URLs survive slug changes. An unknown or malformed `[id]`
  returns 404.

| Path | Shows | Forms / actions (see [server-actions.md](./server-actions.md)) |
|---|---|---|
| `/manage` | Links to each area; counts of drafts, scheduled posts and pending comments | — |
| `/manage/posts` | Post list: title, status (Draft, Scheduled, Published, Archived), category, author, updated; filters `?status=`, `?q=` (title search), `?page=` (25 per page) | — |
| `/manage/posts/new` | Empty post form | `savePost` |
| `/manage/posts/[id]` | Post form with current values; status panel; slug panel; link to the public article when public | `savePost`, `publishPost`, `unpublishPost`, `archivePost`, `restorePost`, `setPostFeatured`, `changePostSlug` |
| `/manage/categories` | All categories with navigation order, `in_nav` and post counts | `reorderNavigation` |
| `/manage/categories/new`, `/manage/categories/[id]` | Category form | `saveCategory`, `deleteCategory` |
| `/manage/tags` | Tags with post counts; `?q=`, `?page=` (50 per page) | `mergeTags` |
| `/manage/tags/new`, `/manage/tags/[id]` | Tag form | `saveTag`, `deleteTag` |
| `/manage/topics`, `/manage/topics/new`, `/manage/topics/[id]` | Topic list and form (featured flag, key story) | `saveTopic`, `deleteTopic` |
| `/manage/authors`, `/manage/authors/new`, `/manage/authors/[id]` | Author list and form (photo upload) | `saveAuthor` |
| `/manage/comments` | Pending comments, oldest first; `?status=` to view others | `moderateComment` |
| `/manage/images` | Upload form that returns a Markdown snippet; list of uploads not used by any item | `uploadBodyImage`, `deleteOrphanImage` |
| `/manage/changes` | The 100 most recent `content_changes` rows; `?entity=&id=` for one item's history | — |

**Notices**: after a successful save the action redirects to the item with `?saved=<token>` (unique per save, so the page always re-renders with the new version), and the
page shows "Saved. Readers will see the change within a minute."

## Public routes that change

| Route | Change |
|---|---|
| `/` | The first layer leads with the newest featured post; the side cards are now the newest stories. "Trending this week" is hidden when empty, and ties go to the newest post. "Highlights" becomes "Picture News", showing the 10 newest posts from the Picture News category (research R-12) |
| Every page | The main navigation is rendered from data: Politics, Leadership, Policies, Opinion, Editorial (seed) |
| `/category/[slug]`, `/tag/[slug]`, `/topic/[slug]`, `/author/[slug]` | An unknown slug that has a `term_redirects` row answers **308** to the current slug, keeping `?page` and `?sort`. Otherwise the existing 404 behaviour is unchanged |
| `/robots.txt` | Production adds `Disallow: /manage`. Non-production still answers `Disallow: /` |
| `/sitemap.xml` | Unchanged; `/manage` is never listed |

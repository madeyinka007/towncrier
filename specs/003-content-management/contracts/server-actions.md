# Contract: Management Server Actions

**Feature**: 003-content-management | **Files**: `src/server/actions/manage/*.ts`

## Common behaviour (every action below)

Each action runs these steps in order and stops at the first failure.

1. **The route is on:** `assertManageEnabled()`. If off, the action throws a not-found error;
   nothing is read or written (research R-01).
2. **Same origin:** `assertSameOrigin(headers)`. A missing `Origin` header, or one whose origin
   differs from `NEXT_PUBLIC_SITE_URL`, is rejected (the action throws before reading input, so
   nothing is written) and logged as `manage.origin_rejected` (research R-04).
3. **Rate limit:** `isWithinLimit("manage_write", ipHash)`, or `manage_upload` for any request
   carrying a file. Over the limit, the action returns `{ ok: false, errors: { _form: "Too many
   changes. Please wait a minute and try again." } }` and logs `manage.rate_limited`.
4. **Validation:** with the shared Zod schema (data-model.md). The action returns
   `{ ok: false, errors, values }`; `errors` is keyed by field name, and `_form` holds whole-form
   errors.
5. **Upload, if a file was sent:** check the format from its first bytes and the size, then call
   `uploadImageBuffer`. A failure returns `{ ok: false, errors: { image: "Upload failed: … Your
   other changes are kept; try again." }, values }`.
6. **Service call:** with `ChangeContext { source: "manage", ipHash, expectedUpdatedAt }`. The
   service writes the change and its `content_changes` row in one transaction.
   - `ConflictError` from a stale `version` returns `{ ok: false, conflict: true, values }`.
   - `ConflictError` from a duplicate returns `{ ok: false, errors: { name: "A tag named … already
     exists." } }`.
   - `ValidationError` returns the field errors.
7. **On success:** call `updateTag(tag)` for each tag in `Outcome.tags`, then `redirect()` to the
   item with `?saved=<token>` (unique per save, so the page always re-renders with the new version).

**Return type**:

```ts
type ActionState =
  | { ok: true }
  | {
      ok: false;
      errors?: Record<string, string>;
      values?: Record<string, string>;
      conflict?: true;
    };
```

**Form fields** are strings from `FormData`. Every edit form includes `version` (the ISO
`updated_at` it was loaded with). Create forms omit it.

## Actions

| Action | Input fields | Service | Writes `content_changes.action` | Notes |
|---|---|---|---|---|
| `savePost` | `id?`, `version?`, `title`, `slug?` (new posts only), `excerpt`, `standfirst?`, `body`, `category`, `author`, `tags` (comma-separated), `topics?`, `image?` (file), `imageAlt?`, `leadCaption?`, `seoTitle?`, `seoDescription?` | `savePostContent` | `create` / `update` | Never changes status. A new post is a draft |
| `publishPost` | `id`, `version`, `publishAt?` (local datetime; empty means now) | `publishPost` | `publish` / `schedule` | Refused with named missing fields per `missingForPublish` (FR-010) |
| `unpublishPost` | `id`, `version` | `unpublishPost` | `unpublish` | |
| `archivePost` | `id`, `version`, `confirm=archive` | `archivePost` | `archive` | Requires the confirm field |
| `restorePost` | `id`, `version` | `restorePost` | `restore` | |
| `setPostFeatured` | `id`, `version`, `featured` (`true`/`false`) | `setFeatured` | `feature` / `unfeature` | |
| `changePostSlug` | `id`, `version`, `slug` | `savePostContent` with `renameFrom` | `rename_slug` | Writes `slug_redirects` if the post was ever public |
| `saveCategory` | `id?`, `version?`, `name`, `slug?`, `description?`, `navOrder?`, `inNav?`, `seoTitle?`, `seoDescription?`, `ogImage?` (file), `ogImageAlt?` | `taxonomy.saveCategory` | `create` / `update` / `rename_slug` | A slug change writes `term_redirects` |
| `reorderNavigation` | One row per navigation section: `sectionId`, `sectionVersion`, `position` (1–100; lower first). Works without JavaScript | `taxonomy.reorderNavigation` | `reorder` | All or nothing; a stale version fails the whole reorder |
| `deleteCategory` | `id`, `version`, `confirm=delete` | `taxonomy.deleteCategory` | `delete` | Refused with "Move its N posts first" when it has posts |
| `saveTag` | `id?`, `version?`, `name`, `slug?` | `taxonomy.saveTag` | `create` / `update` / `rename_slug` | |
| `mergeTags` | `sourceId`, `sourceVersion`, `targetId`, `confirm=merge` | `taxonomy.mergeTags` | `merge` | Source ≠ target |
| `deleteTag` | `id`, `version`, `confirm=delete` | `taxonomy.deleteTag` | `delete` | Posts keep their status (spec edge case) |
| `saveTopic` | `id?`, `version?`, `name`, `slug?`, `description?`, `isFeatured?`, `keyPost?` (slug or empty) | `taxonomy.saveTopic` | `create` / `update` / `rename_slug` | |
| `deleteTopic` | `id`, `version`, `confirm=delete` | `taxonomy.deleteTopic` | `delete` | |
| `saveAuthor` | `id?`, `version?`, `name`, `slug?`, `role?`, `bio?`, `joinedYear?`, `photo?` (file), `photoAlt?` | `taxonomy.saveAuthor` | `create` / `update` / `rename_slug` | |
| `moderateComment` | `id`, `status` (`approved` / `rejected` / `spam`), `from` (the list to return to; known statuses only) | `comments.moderate` | `moderate` | Comments have no `updated_at`; moderation is idempotent |
| `uploadBodyImage` | `image` (file), `alt` | `images.uploadForBody` | `upload` | Returns `{ ok: true, markdown: "![alt](cloudinary:public_id)" }` in the format the Markdown renderer accepts |
| `deleteOrphanImage` | `publicId`, `confirm=delete` | `images.deleteOrphan` | `delete` | Refused if the image is now referenced anywhere |

## Logging

Each action logs one structured line (`manage.<action>`) with the entity, id, outcome and
`ip_hash`. It never logs field values, file contents or Cloudinary responses.

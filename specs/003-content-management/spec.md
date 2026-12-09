# Feature Specification: Content Management Route, New Categories and Homepage Sections

**Feature Branch**: `003-content-management`

**Created**: 2026-12-09

**Status**: Draft

**Input**: User description: "create the following categories: politics, business, policies, leadership, opinion, community, editorial, gallery
navigation: politics, leadership, policies, opinion, editorial
create a page for managing posts, categories, tags and other neccesities. the page does not have to be an admin dashboard but a route for now. all file uploads should send to a cloudinary account.
The first layeron the landing page  should display latest post marked as featured. why the second layer (Trending this week) should render the most viewed posts in the last 7 days. change the Highlights title to picture news and it should render latest 10 posts from gallery category."

## Constitution Dependency *(read first)*

This feature could not be built under constitution v3.0.0. **Resolved:** constitution v4.0.0
(PR #26, approved by the owner and merged 2026-12-09) amends the rules below. Kept for reference:

| Requirement here | Conflicting rule |
|---|---|
| A web route for managing content, open without sign-in (US2–US4) | §1.3 out of scope: "A web-based admin panel or CMS UI"; §7.1 "There MUST NOT be any public HTTP endpoint that creates, edits, publishes or deletes editorial content" |
| Images uploaded from the management route (US4) | §11.6 "Uploads happen only from operator scripts… The browser never uploads" |
| Eight categories, five in navigation, no Branding (US1) | §1.2 and §6.6 name the five navigation categories as Politics, Business, Policies, Leadership, Branding |
| An "Opinion" navigation section | §1.3 lists the reference design's "Opinions" block as out of scope (the block, not a category; the amendment should state that an Opinion category is in scope) |

The operator scripts (§7.1) remain available alongside the new route.

## Clarifications

### Session 2026-12-09

- Q: How should editors sign in to the management route? → A: No sign-in and no protected route
  for now; the management pages are open to anyone who can reach them. Safeguards that add no
  login: the route is off unless enabled per environment, production deploys refuse it enabled,
  and changes and uploads are rate-limited and logged (FR-007, FR-007a–c).
- Q: Should the rest of the first layer also show only featured posts? → A: No. Only the lead
  story comes from featured posts; side stories and the short list show the newest stories (US5).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New section structure (Priority: P1)

A reader opens the site and sees the newsroom's real sections. The main navigation shows
Politics, Leadership, Policies, Opinion and Editorial, in that order. Business, Community and
Gallery exist as sections with their own pages but are not in the main navigation.

**Why this priority**: Every other part of the feature (filing posts, Picture News) depends on
these sections existing, and it changes what every reader sees first.

**Independent Test**: Load any page and check the navigation; open each of the eight section
pages.

**Acceptance Scenarios**:

1. **Given** a fresh site, **When** a reader loads the homepage, **Then** the main navigation
   lists exactly Politics, Leadership, Policies, Opinion, Editorial, in that order.
2. **Given** a fresh site, **When** a reader visits the page of each of the eight sections
   (Politics, Business, Policies, Leadership, Opinion, Community, Editorial, Gallery), **Then**
   each page exists and shows its name.
3. **Given** the Community section exists, **When** the homepage loads, **Then** the existing
   Community block shows the newest Community stories.
4. **Given** an existing site that still has a Branding section, **When** the new section
   structure is applied, **Then** Branding no longer appears in the navigation and its stories
   stay reachable until an editor moves or removes them.

---

### User Story 2 - Manage posts from a web route (Priority: P1)

An editor opens the management route and creates, edits, publishes, unpublishes,
schedules and archives posts without running scripts or touching the database.

**Why this priority**: Today every post needs a terminal and database credentials. This is the
main reason for the feature.

**Independent Test**: Create a draft post on the management route, publish it, and see it on
the public site; unpublish it and see it disappear.

**Acceptance Scenarios**:

1. **Given** an editor on the management route, **When** they fill in title, excerpt, body, section, author,
   tags and featured image with alt text and choose Publish, **Then** the post appears on the
   public site within 1 minute.
2. **Given** an editor on the management route, **When** they try to publish a post missing any field the
   publishing rules require (title ≤ 110 characters, excerpt ≤ 200, section, author, featured
   image with alt text, at least one tag), **Then** publishing is refused and each missing or
   invalid field is named.
3. **Given** a published post, **When** the editor edits it and saves, **Then** readers see the
   change within 1 minute and the post keeps its address.
4. **Given** a post, **When** the editor sets a future publish time, **Then** it becomes public
   automatically at that time (within 15 minutes) and not before.
5. **Given** a published post, **When** the editor archives it, **Then** its address tells
   readers it is gone and it leaves listings and the sitemap.
6. **Given** a post, **When** the editor ticks "Featured", **Then** it becomes eligible for the
   homepage's first layer (US5).
7. **Given** an environment where the management route is not enabled, **When** anyone opens
   any management address or sends any management request, **Then** they get "not found" and no
   change is made.
8. **Given** an environment where the management route is enabled, **When** anyone opens it,
   **Then** they can use it without signing in (owner decision, 2026-12-09).

---

### User Story 3 - Manage sections, tags, topics and authors (Priority: P2)

An editor creates, renames, reorders and removes sections; chooses which sections are in the
main navigation; and manages tags, topics and author profiles from the same route.

**Why this priority**: Needed to keep the site's structure tidy without a developer, but posts
(US2) can be filed against the seeded sections first.

**Independent Test**: Rename a section and change navigation order on the management route, then
reload the public site.

**Acceptance Scenarios**:

1. **Given** an editor on the management route, **When** they rename a section or change navigation order or
   membership, **Then** the public navigation reflects it within 1 minute.
2. **Given** a section that still has posts, **When** the editor tries to delete it, **Then**
   deletion is refused and the number of posts to move first is shown.
3. **Given** a tag, **When** the editor merges it into another tag, **Then** every post with the
   old tag carries the new one and the old tag's page redirects to the new one.
4. **Given** a name that already exists (section, tag, topic or author), **When** the editor
   saves a duplicate, **Then** it is refused with a clear message.
5. **Given** an author profile, **When** the editor updates name, role, bio or photo, **Then** the
   author page and bylines show the change within 1 minute.

---

### User Story 4 - Upload images to the image library (Priority: P2)

While editing a post, section or author, an editor uploads an image from their computer. The
image goes to the newsroom's Cloudinary account and is attached to the item.

**Why this priority**: Posts cannot be published without a featured image, so uploads are needed
for US2 to stand on its own; it is P2 only because an existing image can be reused meanwhile.

**Independent Test**: Upload a JPEG as a post's featured image, publish, and see it on the
article page served from the image library.

**Acceptance Scenarios**:

1. **Given** an editor on the management route, **When** they upload a JPG, PNG, WebP or AVIF file up to 10 MB,
   **Then** it is stored in the newsroom's Cloudinary account in this environment's folder and
   attached to the item.
2. **Given** a file of another type or over 10 MB, **When** the editor uploads it, **Then** it is
   refused before anything is stored, with the reason.
3. **Given** an uploaded image, **When** the editor saves without alt text where the image is
   shown to readers, **Then** saving is refused.
4. **Given** the image service is unavailable, **When** the editor uploads, **Then** they see that
   the upload failed, the rest of their edit is kept, and they can retry.

---

### User Story 5 - Homepage first layer shows the latest featured post (Priority: P2)

A reader opening the homepage sees, in the first layer, the most recently published post that an
editor marked as featured.

**Why this priority**: Gives editors direct control over the top of the homepage, which the
Featured flag in US2 enables.

**Independent Test**: Mark a newer post as featured and reload the homepage; it becomes the lead.

**Acceptance Scenarios**:

1. **Given** several featured posts, **When** the homepage loads, **Then** the first layer's lead
   story is the featured post with the latest publish time.
2. **Given** no featured posts, **When** the homepage loads, **Then** the lead story is the newest
   published post.
3. **Given** the first layer's other slots (side stories and the short list), **When** the
   homepage loads, **Then** they show the newest published stories, not repeating the lead.

---

### User Story 6 - Trending this week shows the most viewed posts (Priority: P3)

The second layer, "Trending this week", shows the posts with the most views in the last 7 days,
most viewed first.

**Why this priority**: The section exists and already ranks by recent views; this story fixes the
rule and its empty and tie cases so editors know what to expect.

**Independent Test**: With known view counts over the past 7 days, load the homepage and compare
the order.

**Acceptance Scenarios**:

1. **Given** posts with views in the last 7 days, **When** the homepage loads, **Then** Trending
   this week shows them by 7-day view count, highest first, ties broken by newest publish time.
2. **Given** views older than 7 days, **When** the homepage loads, **Then** they do not count.
3. **Given** no post has views in the last 7 days, **When** the homepage loads, **Then** the
   section is hidden rather than shown empty.

---

### User Story 7 - Picture News (Priority: P3)

The dark slider currently titled "Highlights" is renamed "Picture News" and shows the 10 newest
posts in the Gallery section.

**Why this priority**: Visible but self-contained; depends only on the Gallery section (US1).

**Independent Test**: Publish 12 Gallery posts and load the homepage.

**Acceptance Scenarios**:

1. **Given** 12 published Gallery posts, **When** the homepage loads, **Then** "Picture News"
   shows the 10 newest, newest first.
2. **Given** 3 published Gallery posts, **When** the homepage loads, **Then** it shows those 3.
3. **Given** no published Gallery posts, **When** the homepage loads, **Then** the section is
   hidden.
4. **Given** a Gallery post that is also featured or trending, **When** the homepage loads,
   **Then** it may appear in Picture News as well; Picture News is not de-duplicated against
   other layers.

---

### Edge Cases

- Two editors edit the same post at once: the second save is refused with a message that the post
  changed since they opened it, so no edit is silently lost.
- An editor changes a published post's title: its address does not change automatically; changing
  the address is a separate, explicit action, and the old address redirects to the new one.
- An editor removes a section from the navigation: its page and posts stay public.
- An editor deletes a tag: posts lose the tag but stay public; a published post left with no tags
  keeps its status (the one-tag rule is checked when publishing, not afterwards).
- An upload succeeds but saving the item fails: the uploaded image is not attached; orphaned
  images are listed so they can be cleaned up.
- Someone floods the management route with changes or uploads: requests over the limit are
  refused and logged; nothing already saved is affected.
- The management route is enabled in an environment that later becomes production: the
  production release is refused until it is turned off.
- Management pages are never indexed by search engines and never cached for other visitors.

## Requirements *(mandatory)*

### Functional Requirements

**Sections (categories)**

- **FR-001**: The site MUST have eight sections: Politics, Business, Policies, Leadership,
  Opinion, Community, Editorial, Gallery.
- **FR-002**: The main navigation MUST show Politics, Leadership, Policies, Opinion, Editorial,
  in that order, and no other sections.
- **FR-003**: Business, Community and Gallery MUST have public section pages but MUST NOT appear in
  the main navigation.
- **FR-004**: The Community section MUST be the source of the homepage's existing Community block.
- **FR-005**: Applying the new section structure to an existing site MUST NOT delete any post; the
  Branding section is removed from the navigation and from seeding, and its posts stay public
  until moved.

**Management route**

- **FR-006**: There MUST be a management route, separate from the public pages, from which
  editors manage posts, sections, tags, topics and authors.
- **FR-007**: The management route MUST NOT require sign-in (owner decision, 2026-12-09). Anyone
  who can reach it in an environment where it is enabled can use it.
- **FR-007a**: The management route MUST be off unless the operator enables it for that
  environment; while off, every management address and request MUST answer "not found" and
  change nothing.
- **FR-007b**: ~~A production release MUST be refused while the management route is enabled for
  production.~~ Superseded by constitution v5.0.0 (owner decision, 2026-12-09): the route may be
  enabled in production as an accepted, temporary risk until editor sign-in exists.
- **FR-007c**: Management changes and uploads MUST be rate-limited per visitor; requests over the
  limit MUST be refused and logged.
- **FR-008**: Every management request that changes data MUST carry protection against
  cross-site request forgery, so another website cannot make a visitor's browser change
  content.
- **FR-009**: Editors MUST be able to create, edit, publish, unpublish, schedule, archive and mark
  posts as featured.
- **FR-010**: Publishing MUST enforce the existing publication rules: title ≤ 110 characters,
  excerpt ≤ 200, section, author, featured image with alt text, at least one tag.
- **FR-011**: Editors MUST be able to create, rename, re-describe, reorder, add to or remove from
  navigation, and delete sections; deleting a section that has posts MUST be refused.
- **FR-012**: Editors MUST be able to create, rename, merge and delete tags, and create, edit and
  delete topics (including the featured flag and key story).
- **FR-013**: Editors MUST be able to create and edit author profiles (name, role, bio, joined
  year, photo).
- **FR-014**: Editors MUST be able to moderate reader comments (approve, reject, mark as spam) from
  the management route.
- **FR-015**: Changes MUST appear on the public site within 1 minute of saving (scheduled posts:
  within 15 minutes of their publish time).
- **FR-016**: Saving an item that changed since the editor opened it MUST be refused with a message
  (no silent overwrite).
- **FR-017**: Every management change MUST be recorded with what changed, when, and a hashed
  identifier of the requester (never a raw IP address), and kept for at least 90 days.
- **FR-018**: Management pages MUST NOT be indexable, MUST NOT be listed in the sitemap and MUST NOT
  be served from a shared cache.
- **FR-019**: The management route MUST be usable on a desktop browser; it need not match the public
  site's design system.

**Uploads**

- **FR-020**: Every image uploaded from the management route MUST be stored in the newsroom's
  Cloudinary account, in this environment's folder, and the site MUST keep only the image's
  identifier.
- **FR-021**: Uploads MUST accept only JPG, PNG, WebP and AVIF files up to 10 MB and MUST be
  authorised by the server for each file; no upload path may exist outside the management route,
  and none may exist while the route is off.
- **FR-022**: Readers MUST still have no way to upload files.

**Homepage**

- **FR-023**: The homepage's first layer MUST lead with the featured post that has the latest
  publish time, falling back to the newest published post when none is featured. The side
  stories and short list MUST show the newest published stories, excluding the lead.
- **FR-024**: "Trending this week" MUST show posts ranked by views in the last 7 days (highest
  first, ties by newest), counting only views inside the window, and MUST be hidden when no post
  has views in the window.
- **FR-025**: The section titled "Highlights" MUST be renamed "Picture News" everywhere it is shown
  or announced to assistive technology.
- **FR-026**: Picture News MUST show up to the 10 newest published Gallery posts, newest first, and
  MUST be hidden when there are none.

### Key Entities

- **Section (category)**: A named area of the site with an address, description, navigation flag
  and navigation position. Eight exist after this feature.
- **Post**: An article with title, excerpt, body, section, author, tags, topics, featured image and
  alt text, status (draft, scheduled, published, archived), publish time and a Featured flag.
- **Editor**: Anyone using the management route while it is enabled. Has no account.
- **Change record**: What changed on the management route, when, and a hashed requester
  identifier.
- **Uploaded image**: An image stored in the newsroom's Cloudinary account, referenced by its
  identifier and accompanied by alt text where shown.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An editor can create and publish a complete post, including uploading its featured
  image, in under 5 minutes without using a terminal.
- **SC-002**: With the route off, 100% of management addresses and change requests answer "not
  found" and change nothing (checked by an automated test of every management address); a
  production release with the route on is refused 100% of the time.
- **SC-003**: Published changes are visible to readers within 1 minute in 95% of saves.
- **SC-004**: The main navigation shows exactly the five chosen sections, in order, on every public
  page.
- **SC-005**: Picture News shows exactly min(10, number of published Gallery posts) items, newest
  first.
- **SC-006**: Trending this week's order matches 7-day view counts in 100% of test cases, including
  ties and the empty case.
- **SC-007**: Public pages keep their current performance and search-visibility scores; the
  management route adds nothing to the public pages' download size.

## Assumptions

- "Other necessities" means authors, topics, comment moderation and image uploads. Tips, newsletter
  subscribers, reader accounts and site settings stay with the operator scripts for now.
- "Not an admin dashboard but a route" means plain, functional pages under one address prefix
  (e.g. `/manage`), without charts or summary widgets.
- Gallery posts are ordinary posts filed in the Gallery section and follow the same publishing
  rules; Picture News uses their featured image.
- "First layer" is the top grid below the "Just in" ticker; "second layer" is "Trending this week".
- The section addresses are the lower-case names (e.g. `/category/opinion`).
- The newsroom already has a Cloudinary account; the site's existing Cloudinary settings are reused.
- The number of editors is small (under 10).
- Open access is a temporary decision. The intended use is local and staging; staging can be
  shielded without app changes by the hosting provider's branch password. A later feature is
  expected to add editor sign-in before the route is used in production.
- Existing operator scripts keep working and remain the fallback.
- Branding posts on staging are demo content; production has not launched, so no live content is
  affected by removing Branding.

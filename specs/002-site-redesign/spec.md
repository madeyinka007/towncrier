# Feature Specification: Site Redesign to the New Towncrier Blog Design

**Feature Branch**: `002-site-redesign`

**Created**: 2026-12-05

**Status**: Draft

**Input**: User description: "Redesign the webpages to match the new design here: https://claude.ai/artifact/En72qu4VYBaZnrqExAqaqJ#play-15dd8cd198dd"

**Design source**: the "Towncrier Blog" design canvas, with six screens at 1280px: **Home**, **Article**, **Category · City**, **Topic · Cost of Living**, **Tag · Housing** and **Author · Amara Okafor**. It uses the same Locapitol design system as the live site. Every screen links to the others, so the canvas plays as a click-through prototype.

## Context

The live site (feature 001) already has a homepage, category pages, article pages, search and a privacy policy. This redesign changes their look and layout and adds new sections. Three of the six screens (Topic, Tag and Author) are new indexable page types. The design's Login, Save article and Follow controls are built on new, optional reader accounts, and the footer gains a Terms of Use page. Constitution v2.0.0 was amended to allow all of these (see Clarifications and Assumptions).

## Clarifications

### Session 2026-12-05

- Q: Should the design's Topic, Tag and Author screens become real, search-indexable pages on the site? → A: Yes, build all three as indexable pages (topic, tag, author) and amend constitution §1.2/§1.3 first.
- Q: How should the design elements with no backing feature (Login, Save article, Follow, tip forms, Community block) work? → A: Implement all of them. Login becomes real reader accounts; Save article and Follow are tied to the reader's account; tip forms and the Community block are built too.
- Q: How should readers sign in to their account? → A: An emailed sign-in link (no passwords) plus Google and Apple sign-in.
- Q: What should the footer's Terms and Cookies links point to? → A: Add a Terms of Use page (covering accounts and tips; placeholder text for now, replaced by the site owner before production launch); Cookies links to the privacy policy's cookie section.

## User Scenarios & Testing _(mandatory)_

### User Story 1 - The Redesigned Homepage (Priority: P1)

A reader opening Towncrier sees the new homepage: a "Just in" headline ticker under the menu; a top grid with a list of stories on the left, the lead story in the centre and two supporting cards on the right; "Trending this week"; "What's new" with a Community sidebar and a newsletter signup; a dark "Highlights" feature with previous and next controls; a paginated "Latest news" list beside "Most read" and a tag cloud; "Hot topics"; and the new three-column footer.

**Why this priority**: The homepage is the front door and the design's centrepiece. Every reader who arrives without a direct link sees it first.

**Independent Test**: Open the homepage at 1280px and 375px with sample content and compare it section by section with the Home screen. Check that every link leads to the right story, category, tag or topic, and that sections with no content are hidden.

**Acceptance Scenarios**:

1. **Given** published content, **When** a reader opens the homepage, **Then** sections appear in the design's order: Just in, top grid, Trending this week, What's new with the Community and newsletter sidebar, Highlights, Latest news with the Most read and Tags sidebar, Hot topics.
2. **Given** the "Just in" ticker, **When** it scrolls, **Then** it shows the newest headlines as links, and it stops moving for readers who prefer reduced motion or who hover over or focus it.
3. **Given** the Highlights feature, **When** a reader uses Previous or Next with a mouse, a keyboard or touch, **Then** the featured story changes, and every story is still reachable without JavaScript.
4. **Given** more than one page of latest stories, **When** a reader moves to page 2 of "Latest news", **Then** they see the next set of stories at a shareable address, and an out-of-range page returns "not found".
5. **Given** a section with nothing to show (for example no trending stories yet), **When** the homepage loads, **Then** that section and its heading are not shown.
6. **Given** a phone-sized screen, **When** the homepage loads, **Then** the side columns stack below the main content in a readable order with no horizontal scrolling.

---

### User Story 2 - The Redesigned Article Page (Priority: P1)

A reader opens an article and sees the new layout: a breadcrumb; a serif headline with a standfirst; a byline row with the author's initials, date, categories, reading time and comment count; the lead photo with its caption; share buttons; the formatted body; tags; an author box linking to the author's page; previous and next posts; three related stories; and the "Leave a Reply" form. Beside the article, a sidebar holds the newsletter signup, recent news and the list of categories.

**Why this priority**: Most readers arrive on an article from search or social media, so its layout shapes most visits.

**Independent Test**: Open a published article at 1280px and 375px and compare it with the Article screen. Check that likes, shares, view counting and comments still work exactly as before.

**Acceptance Scenarios**:

1. **Given** a published article, **When** a reader opens it, **Then** every element of the Article screen is present and filled from the article's real data.
2. **Given** an article with a standfirst, **When** it renders, **Then** the standfirst appears under the headline. Articles without one show the excerpt instead.
3. **Given** the author box, **When** a reader selects "More from {Author}", **Then** they land on that author's page.
4. **Given** existing behaviour (likes, shares, view counts, moderated comments, the no-JavaScript fallbacks), **When** the redesign ships, **Then** all of it works unchanged.

---

### User Story 3 - The Redesigned Category Page (Priority: P2)

A reader opens a category and sees: the category name and description; a row of the category's top stories as image tiles; "Latest in {Category}" with a sort control (Newest, Most read, Oldest), each story showing its comment count; and a sidebar with a search box limited to that category, "Most read in {Category}" and a "Got a tip?" panel.

**Why this priority**: Category pages are the main way readers browse beyond the homepage.

**Independent Test**: Open a category with more than one page of stories, change the sort order, search within the category, and compare the result with the Category screen.

**Acceptance Scenarios**:

1. **Given** a category, **When** a reader changes the sort to Most read, **Then** the list is ordered by views, the choice is kept in the page address, and pagination keeps the chosen sort.
2. **Given** the sidebar search, **When** a reader searches, **Then** results come only from that category.
3. **Given** the "Got a tip?" panel, **When** a reader submits a tip, **Then** it is stored for the editors and the reader sees a confirmation.

---

### User Story 4 - Topic Pages (Priority: P2)

A reader taps a topic, such as "Cost of Living", and sees a topic page: the topic name and description, the number of posts, when it was last updated, a "Follow topic" signup, a featured "Key stories" item, every story in the topic with a sort control, other hot topics, the tags used in this topic, and a "Share your story" panel.

**Why this priority**: Topics are the editors' curated themes. A page per topic gives readers a home for the story they're following.

**Independent Test**: Open a topic from a homepage "Hot topics" card and compare it with the Topic screen. Check that its story count matches the published stories in the topic.

**Acceptance Scenarios**:

1. **Given** a topic with published stories, **When** a reader opens it, **Then** they see its description, an accurate post count, the most recent update date and its stories.
2. **Given** "Follow topic", **When** a signed-in reader selects it, **Then** the topic is added to their account's followed list and the button shows "Following". A signed-out reader is asked to sign in first and returns to the topic page with the follow completed.
3. **Given** a topic with no published stories, or an unknown topic, **When** someone opens it, **Then** they get "not found".

---

### User Story 5 - Tag Pages (Priority: P2)

A reader taps a tag, such as "Housing", and sees a tag page: the tag name, the number of posts and the latest date, a sort control, related tags, a three-column grid of stories with "Load more", and the hot topics this tag is part of.

**Why this priority**: Tags are on every article, so tag pages are the most common way readers explore related coverage.

**Independent Test**: Open a tag from an article and compare it with the Tag screen. Check that "Load more" works with and without JavaScript.

**Acceptance Scenarios**:

1. **Given** a tag with more stories than fit on one screen, **When** a reader selects "Load more", **Then** more stories appear. Without JavaScript, the button is a link to the next page.
2. **Given** related tags, **When** they are shown, **Then** they are the tags that most often appear on the same stories.
3. **Given** a tag with no published stories, or an unknown tag, **When** someone opens it, **Then** they get "not found".

---

### User Story 6 - Author Pages (Priority: P3)

A reader selects an author's name and sees a profile: initials or photo, role, bio, article count, the year they joined, the categories they cover, a "Follow" button, a "Send a tip" form, their latest story featured, all their articles with a category filter and pagination, their most read stories, other reporters, and a signup to get their reporting by email.

**Why this priority**: It builds trust in the newsroom's people. It's lower priority because fewer readers reach it.

**Independent Test**: Open an author page from an article's author box and compare it with the Author screen. Check that the article count and category filter match the author's published stories.

**Acceptance Scenarios**:

1. **Given** an author with published stories, **When** a reader filters by a category, **Then** only that author's stories in that category are listed, and the filter is kept in the page address.
2. **Given** "Send a tip", **When** a reader submits a tip, **Then** it is stored for the editors with this author named as the intended recipient, and the reader sees a confirmation.
3. **Given** an unknown author, or one with no published stories, **When** someone opens their page, **Then** they get "not found".

---

### User Story 7 - Site-Wide Header, Menu and Footer (Priority: P1)

On every page the reader sees the new header: social icons, the centred logo, a Login link (or the reader's account menu once signed in) and a Subscribe button. Below it is the menu bar with Home and the categories, a menu button for phones, search, and the "Just in" ticker on the homepage. At the bottom is the new three-column footer: about text with social icons, recent news, a newsletter signup, and a bottom band with the copyright and the Privacy, Terms and Cookies links.

**Why this priority**: The header and footer appear on every page and frame the whole redesign. They ship together with the homepage.

**Independent Test**: Visit every page type at 375px and 1280px and check that the header, menu, mobile drawer and footer match the design and work by keyboard.

**Acceptance Scenarios**:

1. **Given** any page, **When** a reader selects Subscribe in the header, **Then** they reach a newsletter signup.
2. **Given** the menu, **When** the page is the homepage or one of the categories, **Then** that menu item is shown as current.
3. **Given** social profiles configured by the editors, **When** the header and footer render, **Then** only the configured profiles appear.

---

### User Story 8 - Reader Accounts, Saved Articles and Following (Priority: P2)

A reader selects Login, creates an account or signs in, and can then save articles and follow topics and authors. Their account area lists saved articles and a "Following" feed of new stories from the topics and authors they follow. They can sign out, and delete their account and its data.

**Why this priority**: Saving and following give readers a reason to come back, but every page still works for signed-out readers, so this ships after the redesigned pages.

**Independent Test**: Create an account, save an article, follow a topic and an author, sign out and back in on another browser, and check that the saved list and Following feed are the same. Delete the account and check that it can no longer sign in and its saved and followed lists are gone.

**Acceptance Scenarios**:

1. **Given** a signed-out reader, **When** they select Save article or Follow, **Then** they are asked to sign in and, after signing in, return to the same page with the action completed.
2. **Given** a signed-in reader, **When** they save an article, **Then** it appears at the top of their saved list on any device they sign in from, and selecting "Saved" again removes it.
3. **Given** a reader following topics and authors, **When** they open their Following feed, **Then** they see published stories from those topics and authors, newest first, with paging.
4. **Given** a saved article that is later archived or unpublished, **When** the reader opens their saved list, **Then** it is no longer listed.
5. **Given** a signed-in reader, **When** they delete their account, **Then** the account, saved list and follows are removed, and their past comments stay as they were under the display name they gave when posting.

---

### Edge Cases

- **Thin content**: With few stories, a block that needs several items (the top grid, trending tiles, hot topics) shows what it has or hides. It never shows empty frames or placeholders.
- **Missing images**: Stories without a featured image keep the design's 3:2 image area filled with the neutral placeholder colour.
- **Long text**: Long headlines, names and tag lists wrap at 320px without overflowing.
- **No JavaScript**: Slider, sort, filter and "Load more" controls all fall back to plain links that work.
- **Reduced motion**: The ticker and slider don't animate for readers who ask for reduced motion.
- **Signed-out readers**: Every page looks the same and works fully for signed-out readers except the account-only actions, which ask them to sign in. Pages stay cacheable for signed-out readers.
- **Sign-in link misuse**: An expired or already-used sign-in link shows a plain message with a way to request a new one. Requesting a link for an unknown email gives the same response as for a known one, so the form does not reveal who has an account.
- **Provider unavailable**: If Google or Apple sign-in fails or is unavailable, the reader sees a plain message and can still use the emailed link.
- **Tip abuse**: Tip forms use the same spam defences and rate limits as comments; tips that fail them are rejected with a plain message.
- **Renamed or archived content**: The status rules from feature 001 (404 for non-public, 410 for archived, 308 for renamed) still apply on every page, including the new ones.

## Requirements _(mandatory)_

### Functional Requirements

**Shared header, menu and footer**

- **FR-001**: Every page MUST use the new header: configured social profile icons, the centred Towncrier logo linking home, a Login link (an account menu with Saved, Following and Sign out when signed in), and a Subscribe button that leads to a newsletter signup.
- **FR-002**: The menu bar MUST list Home followed by the navigation categories (still editor-controlled), show the current section, and offer search. On phones it MUST collapse into the existing accessible drawer.
- **FR-003**: Every page MUST use the new footer: about text with social icons, the three most recent stories, a newsletter signup, and a bottom band with the copyright and Privacy, Terms and Cookies links. Terms links to a new indexable Terms of Use page covering reader accounts and tips; it starts with placeholder text that the site owner replaces before production launch. Cookies links to the cookie section of the privacy policy. The footer MUST keep the Cookie settings control.
- **FR-004**: Every element in the design MUST be implemented: Login (reader accounts, FR-025 to FR-030), Save article and Follow (tied to the reader's account), tip forms (FR-022) and the Community block (FR-007).

**Homepage**

- **FR-005**: The homepage MUST show, in this order: the "Just in" ticker of the newest headlines; the top grid (story list, lead story, two supporting cards); Trending this week; What's new with a sidebar holding the Community list and the newsletter signup; Highlights; Latest news with a sidebar holding Most read and a Tags cloud; Hot topics. Any block without content MUST be hidden.
- **FR-006**: The ticker MUST pause on hover and keyboard focus, MUST NOT animate when the reader prefers reduced motion, and every headline in it MUST be a link.
- **FR-007**: The Community block MUST list the newest stories from one category chosen by the editors. If no category is chosen, the block is hidden.
- **FR-008**: Highlights MUST step through the featured stories with Previous and Next controls that work by mouse, keyboard and touch. Without JavaScript, the first highlight MUST show and its story MUST stay reachable by a link.
- **FR-009**: Latest news MUST be paginated with page links at shareable addresses. An out-of-range page MUST return "not found", and page 1 MUST have a single canonical address.
- **FR-010**: Most read MUST rank stories by views over the last 7 days. The Tags cloud MUST link each tag to its tag page. Hot topics cards MUST show each topic's description and post count and link to its topic page.

**Article page**

- **FR-011**: The article page MUST match the Article screen: breadcrumb; headline and standfirst; byline row with author initials or avatar, linked author name, date, categories, reading time and comment count; lead photo with caption; share buttons; body; tags linking to tag pages; author box linking to the author page; previous and next posts; three related stories; the "Leave a Reply" comment form; and a sidebar with newsletter signup, recent news and categories.
- **FR-012**: Editors MUST be able to give an article an optional standfirst and a lead-photo caption. When there is no standfirst, the excerpt is shown.
- **FR-013**: All article behaviour from feature 001 (likes, shares, view counting, moderated comments, no-JavaScript fallbacks, structured data) MUST keep working unchanged.

**Category page**

- **FR-014**: The category page MUST show the category name and description; a row of the category's top stories as image tiles; "Latest in {Category}" with a sort control (Newest, Most read, Oldest) and a comment count on each story; and a sidebar with a category-limited search, "Most read in {Category}" (ranked by views over the last 7 days, as in FR-010) and a "Got a tip?" panel. The "Most read" sort option orders the full list by all-time views.
- **FR-015**: The chosen sort order MUST be kept in the page address and preserved across pagination. Newest MUST remain the default and the canonical order for search engines.

**Topic pages**

- **FR-016**: Each topic MUST have its own indexable page at a stable address showing: name, description, post count, last-updated date, a "Follow topic" button (account-based, FR-028), a featured key story chosen by the editors (falling back to the newest story), all of the topic's published stories with a sort control and pagination, other hot topics, the tags used in this topic, and a "Share your story" panel.
- **FR-017**: Topic and tag pills throughout the site MUST link to the topic and tag pages instead of search results.

**Tag pages**

- **FR-018**: Each tag MUST have its own indexable page at a stable address showing: name, post count, latest date, a sort control, related tags (the tags most often used on the same stories), a three-column story grid with "Load more" (a next-page link without JavaScript), and the hot topics the tag appears in.

**Author pages**

- **FR-019**: Each author MUST have their own indexable page at a stable address showing: initials or avatar, role, bio, published article count, year joined, the categories they cover (derived from their stories), a "Follow" button (account-based, FR-028), a "Send a tip" form, their latest story featured, all their articles with a category filter and pagination, their most read stories, other reporters, and a newsletter signup.
- **FR-020**: Editors MUST be able to set an author's role and the year they joined. Article counts and covered categories are calculated, never entered by hand.

**Calls to action**

- **FR-021**: The author page's "Get {Author}'s reporting in your inbox" and every Subscribe button MUST use the existing newsletter signup (same privacy, rate-limit and spam rules), recording where the signup came from. Following (FR-028) is separate from the newsletter and sends no email.
- **FR-022**: "Send a tip", "Got a tip?" and "Share your story" MUST be on-site forms (message, optional name and contact email, and, on author pages, the author it is meant for). Tips MUST be stored for the editors, protected by the same spam defences and rate limits as comments, readable and deletable through the operator tools, and removed after a set retention period. The privacy policy MUST describe tip data. Signing in MUST NOT be required to send a tip.

**Discoverability and quality**

- **FR-023**: The new topic, tag and author pages MUST meet the same SEO rules as other indexable pages: unique titles, descriptions, canonical addresses, social previews, breadcrumb structured data, inclusion in the sitemap, and the status rules for unknown or empty pages.
- **FR-024**: Every redesigned and new page MUST meet the feature 001 quality bars: WCAG 2.2 AA, no horizontal scrolling from 320px, the design system's tokens only, performance budgets, and working without JavaScript where the page has forms or paging.

**Reader accounts**

- **FR-025**: Readers MUST be able to create an account, sign in and sign out from the Login link, using either an emailed one-time sign-in link (single use, expires after 15 minutes) or Google or Apple sign-in. The site MUST NOT store passwords. A reader who signs in with Google or Apple using the same verified email as an existing account signs in to that account rather than creating a second one. Reader accounts are separate from the editors' operator access and grant no editorial rights.
- **FR-026**: Account pages, sign-in and account actions MUST NOT be indexed, and personalised content MUST never be stored in or served from the shared page cache.
- **FR-027**: A signed-in reader MUST be able to save and unsave any published article. The saved list shows only articles that are still published, newest save first, with paging.
- **FR-028**: A signed-in reader MUST be able to follow and unfollow topics and authors. Their Following feed lists published stories from followed topics and authors, newest first, with paging and no duplicates.
- **FR-029**: When a signed-out reader uses Save or Follow, they MUST be taken to sign in and then returned to the same page with the action completed. Save and Follow MUST work without JavaScript.
- **FR-030**: A reader MUST be able to delete their account from the account area. Deletion removes the account, saved list and follows within 30 days and is described in the privacy policy. Sign-in attempts MUST be rate-limited and account security events logged without personal data.

### Key Entities

- **Article (existing)**: gains an optional **standfirst** (shown under the headline) and an optional **lead-photo caption**.
- **Author (existing)**: gains a **role** (for example "City reporter") and a **joined year**. Article count and covered categories are derived.
- **Topic (existing)**: gains an optional **key story** chosen by the editors. Post count and last-updated date are derived.
- **Tag (existing)**: related tags are derived from tags that appear together on stories.
- **Site settings (new)**: gains the **Community category**, set by the editors.
- **Reader account (new)**: a reader's verified email (unique), display name, linked sign-in providers (email link, Google, Apple) and creation date. Separate from editors' operator access.
- **Saved article (new)**: a reader account and a published article, with the date saved. Unique per account and article.
- **Follow (new)**: a reader account and either a topic or an author, with the date followed. Unique per account and target.
- **Tip (new)**: message, optional name and contact email, optional intended author, the page it was sent from, and the date received. Kept for a set retention period.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A side-by-side review at 1280px and 375px finds every section of all six design screens present on the live pages, in the design's order and look, with no unexplained differences (sign-off by the design owner).
- **SC-002**: All feature 001 reader journeys (reading, browsing, search, likes, shares, views, comments, newsletter, consent) still pass their automated checks after the redesign.
- **SC-003**: Every page type scores at least 90 for performance and 95 for accessibility, best practices and SEO in automated mobile audits, with zero serious or critical accessibility issues.
- **SC-004**: Each page type keeps its own interactive code within the site's per-page budget (25 KB compressed).
- **SC-005**: 100% of public topic, tag and author pages appear in the sitemap, and 0 empty or unknown ones are reachable or listed.
- **SC-006**: With JavaScript turned off, readers can still reach every story linked from the slider, sorted lists and "Load more", and can submit every form.
- **SC-007**: Readers can reach any topic, tag or author page from an article in one tap.
- **SC-008**: A new reader can create an account and save their first article in under 2 minutes, and saved and followed items are the same on every device they sign in from.
- **SC-009**: 0 pages served to signed-out readers contain another reader's personal data or account state (verified by automated checks).

## Assumptions

- **Same design system**: The design uses Locapitol, the system the site already uses, and it follows the existing type, colour and spacing rules. New patterns (ticker, top grid, topic and author headers) are built from existing tokens.
- **Sample content is illustrative**: Category names, story titles, counts ("Page 1 of 24", "38 posts") and people in the design are placeholders. Real pages show real data, and navigation categories stay editor-controlled.
- **Constitution**: Constitution v2.0.0 (PR #16, merged 2026-12-05) allows the topic, tag, author and Terms of Use pages, reader accounts, tips, the Community block, the Highlights slider and the new homepage block order. The sign-in library and email provider are chosen in the plan and recorded by a PATCH amendment.
- **Tip retention**: Tips are kept for 12 months and then deleted, unless the editors set a shorter period. The privacy policy states the period.
- **Terms text**: The Terms of Use page ships with clearly marked placeholder text (a visible notice that the terms are a draft, with sections for accounts, tips, acceptable use and contact). The site owner replaces it with reviewed terms before production launch; this does not block development, staging or the accounts work.
- **Images**: The design's photo placeholders become the stories' real featured images from the existing image service.
- **Newsletter remains collection-only**: Per-author signups add the reader to the single newsletter list with the page they came from. Topic- or author-specific emails are out of scope; following is shown on the site only.
- **Search page**: The search page isn't in the design. It adopts the new header and footer and keeps its current layout.

# Feature Specification: Towncrier News Publishing Site

**Feature Branch**: `001-news-publishing-site`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "Defines product requirements, user stories, and acceptance criteria." Scope taken from the product brief in `note.md`: a modern, responsive editorial blog with no reader accounts, offering a homepage, category pages, post detail pages, a privacy policy and a sitemap, plus search, social sharing, likes, view counts, comments, newsletter subscription, tags and topics, analytics, crawlability and dynamic SEO.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Read an Article (Priority: P1)

A reader arrives at an article, usually from search, social media or a shared link, and reads it comfortably on any device. The page shows the headline, category, author byline, publish date, estimated reading time, featured image and the full formatted body. Below the article the reader sees its tags, links to the previous and next articles, and up to four related articles.

**Why this priority**: Reading articles is the reason the site exists. Every other feature depends on articles being viewable.

**Independent Test**: Load a published article directly by its address on a phone and on a desktop browser, and confirm all article content and metadata appear correctly with no other feature in place.

**Acceptance Scenarios**:

1. **Given** a published article, **When** a reader opens its address, **Then** they see the headline, category label, "By {Author}" byline, spelled-out publish date (e.g. "July 2, 2026"), reading time, featured image with alt text, and the full body with headings, lists, quotes, tables and inline images.
2. **Given** a published article, **When** the reader reaches the end, **Then** they see its tags, previous/next article links, and up to 4 related articles ranked by shared tags and topics, then same category, then recency, never including the current article.
3. **Given** an article that is a draft, scheduled for the future, or does not exist, **When** anyone requests its address, **Then** a "not found" page is returned and the article is not revealed.
4. **Given** an article that has been archived, **When** anyone requests its address, **Then** the site responds that the content is permanently gone.
5. **Given** an article whose address was changed after publication, **When** a reader opens the old address, **Then** they are permanently redirected to the new one.
6. **Given** a reader on a 320px-wide screen, **When** they read any article, **Then** nothing scrolls horizontally and all text is at least 14px.

---

### User Story 2 - Discover Content via the Homepage and Categories (Priority: P1)

A reader lands on the homepage and scans the day's stories: a featured lead story with supporting stories, trending stories, the latest stories, one block per navigation category, featured topics and a newsletter signup. From the main navigation (Politics, Business, Policies, Leadership, Branding) they open a category page listing that category's articles newest first, with pages of 12.

**Why this priority**: Without browsing, readers who arrive at the homepage cannot find articles. Together with Story 1, this is the minimum viable publication.

**Independent Test**: With sample content loaded, open the homepage, use the navigation to reach each category, and page through a category with more than 12 articles.

**Acceptance Scenarios**:

1. **Given** published content exists, **When** a reader opens the homepage, **Then** blocks appear in this order: featured stories, trending, latest, one block per navigation category, featured topics, newsletter. Any block with no content is not shown.
2. **Given** the site's categories, **When** any page loads, **Then** the main navigation lists the categories that editors marked for navigation, in the editors' chosen order.
3. **Given** a category with 30 published articles, **When** a reader opens the category page, **Then** they see the 12 newest and working links to pages 2 and 3. Page 3 shows the remaining 6.
4. **Given** a category with 2 pages of articles, **When** a reader requests page 5, **Then** a "not found" page is returned.
5. **Given** a phone-sized screen, **When** the reader opens the navigation menu, **Then** it opens as a drawer that can be closed with the Escape key and returns focus to the menu button.
6. **Given** an editor renames or reorders a category, **When** the change is applied, **Then** the navigation reflects it without a code change or redeploy.

---

### User Story 3 - Search and Explore by Tag or Topic (Priority: P2)

A reader looking for something specific types a phrase into search and gets matching published articles ranked by relevance and then recency. From an article, they tap a tag or topic pill to see other articles with the same tag or topic.

**Why this priority**: Search and tags help readers go deeper and stay longer, but readers can still find content through browsing without them.

**Independent Test**: Search for a word that appears in only one article's title, then click a tag on an article and confirm the listing shows only articles carrying that tag.

**Acceptance Scenarios**:

1. **Given** published articles, **When** a reader searches for a term, **Then** matching published articles are listed with matches in the title ranked above matches only in the body. Results come 12 per page.
2. **Given** a search results page, **When** the reader copies its address and opens it elsewhere, **Then** the same results are shown.
3. **Given** a search that matches nothing, **When** the results load, **Then** the reader sees a friendly "no results" message with a suggestion to try other words.
4. **Given** an article tagged "Inflation", **When** the reader taps that tag, **Then** they see the published articles tagged "Inflation".
5. **Given** a search phrase longer than 100 characters, **When** it is submitted, **Then** only the first 100 characters are used.
6. **Given** draft or scheduled articles that match a search, **When** results load, **Then** those articles are not included.

---

### User Story 4 - Be Found by Search Engines and Look Good When Shared (Priority: P2)

Search engines can crawl every public page and fully understand it without running scripts. When a link to any page is shared on social media, the preview shows the correct title, description and image.

**Why this priority**: Organic search and social referrals are the main ways readers reach an editorial site, so this directly drives audience growth.

**Independent Test**: Fetch an article, a category page and the homepage with scripts disabled, then check the page title, description, canonical address, social preview tags and structured article data. Separately, fetch the sitemap and confirm it lists exactly the public pages.

**Acceptance Scenarios**:

1. **Given** any indexable page, **When** it is fetched without running scripts, **Then** the HTML contains a unique title in the form "{Page Title} | Towncrier", a description of at most 160 characters, a canonical address, and social preview tags with a large image.
2. **Given** an article page, **When** it is fetched, **Then** it includes structured data describing it as a news article (headline, image, dates, author, publisher, section, keywords) and a breadcrumb trail (Home → Category → Article) that matches the visible breadcrumb.
3. **Given** the site's content, **When** the sitemap is requested, **Then** it lists the homepage, the privacy policy, every category page and its paginated pages, and every published article with its last-modified date. Drafts, scheduled articles, archived articles and search pages are excluded.
4. **Given** a search results page, **When** a crawler reads it, **Then** it is marked not to be indexed but its links may be followed.
5. **Given** a non-production environment, **When** a crawler visits, **Then** it is told not to index anything.
6. **Given** a category page requested as "page 1" explicitly, **When** it loads, **Then** the reader is permanently redirected to the category's plain address.

---

### User Story 5 - Like and Share an Article (Priority: P3)

A reader who enjoys an article taps "like" and immediately sees the count go up. Tapping again removes the like. They share the article to Facebook, X, LinkedIn, WhatsApp or email, or copy its link. Each article also shows how many times it has been viewed.

**Why this priority**: Likes, shares and view counts drive engagement and reach, but reading works without them.

**Independent Test**: Like an article, reload the page, and confirm the like persists and the count rose by exactly one. Then use each share option and confirm it opens the right destination with the article's address.

**Acceptance Scenarios**:

1. **Given** a reader who has not liked an article, **When** they tap like, **Then** the count increases by one immediately and stays increased after reload.
2. **Given** a reader who has liked an article, **When** they tap like again, **Then** the like is removed and the count decreases by one.
3. **Given** a reader taps like repeatedly in quick succession, **When** the actions settle, **Then** the article holds at most one like from that reader.
4. **Given** a reader taps a share option, **When** it opens, **Then** it carries the article's canonical address marked as a social referral, and no third-party sharing widgets are loaded.
5. **Given** a reader keeps an article open for at least 5 seconds, **When** they do, **Then** one view is counted. Repeated visits by the same browser on the same day do not add views, and known bots are never counted.
6. **Given** an action fails (for example the connection drops), **When** the reader taps like, **Then** the count returns to its true value and a brief message explains the problem.

---

### User Story 6 - Comment on an Article (Priority: P3)

A reader wants to respond to an article. They enter their name, an optional email that is never shown publicly, and a comment, then submit it. They are told it is awaiting moderation. Once an editor approves it, it appears under the article for everyone.

**Why this priority**: Comments build community but need moderation and spam protection, and the site is valuable without them.

**Independent Test**: Submit a comment, confirm the awaiting-moderation message and that it is not yet visible, approve it as an editor, then confirm it appears under the article.

**Acceptance Scenarios**:

1. **Given** an article, **When** a reader submits a valid name (1–80 characters) and comment (2–2,000 characters), **Then** they see "Your comment is awaiting moderation." and the comment is not publicly visible.
2. **Given** a pending comment, **When** an editor approves it, **Then** it appears under the article in date order with the author's name and date, and never their email.
3. **Given** a comment containing HTML or script code, **When** it is displayed, **Then** it is shown as plain text and nothing in it runs or renders as formatting. Links appear as text and are not clickable.
4. **Given** a missing name or too-short comment, **When** the reader submits, **Then** each problem is shown next to its field and announced to screen readers, and the reader's text is kept.
5. **Given** a submission that looks automated (hidden trap field filled, sent within 3 seconds of loading, more than 2 links, or a duplicate of a comment on the same article within 24 hours), **When** it is received, **Then** it is not published.
6. **Given** a visitor has posted 3 comments in the last 10 minutes, or 20 today, **When** they submit another, **Then** they are asked to try again shortly.
7. **Given** a browser with scripts turned off, **When** a reader submits a comment, **Then** the submission still works.
8. **Given** an article with more than 50 approved comments, **When** a reader views comments, **Then** they are paginated.

---

### User Story 7 - Subscribe to the Newsletter (Priority: P3)

A reader enters their email in the newsletter form on the homepage, or wherever it appears, and is told they are subscribed. The site only collects addresses. Sending newsletters is handled separately.

**Why this priority**: The newsletter builds a direct audience for future growth, but collecting addresses has no immediate effect on the reading experience.

**Independent Test**: Subscribe with a new address and see the success message. Subscribe again with the same address in different capitalization and see the identical message, with only one record stored.

**Acceptance Scenarios**:

1. **Given** a valid email, **When** the reader subscribes, **Then** they see a success message and the address is stored once, in lowercase, with the time of consent and the page they subscribed from.
2. **Given** an email already on the list, **When** someone subscribes with it, **Then** they see exactly the same success message, so the form never reveals whether an address is already subscribed.
3. **Given** an address that previously unsubscribed, **When** it subscribes again, **Then** it becomes active again.
4. **Given** an invalid email, **When** the reader submits, **Then** a clear error is shown next to the field.
5. **Given** 5 subscription attempts from the same visitor in the past hour, **When** a 6th is made, **Then** they are asked to try again shortly.

---

### User Story 8 - Privacy Policy and Analytics Consent (Priority: P2)

A first-time visitor sees a small consent banner and can accept or decline analytics. Analytics cookies are set only after they accept. Any visitor can read a privacy policy that explains every cookie, what is stored for comments and newsletter signups, how long it is kept, and how to request deletion.

**Why this priority**: Legal compliance and reader trust are prerequisites for public launch and for collecting any analytics.

**Independent Test**: Visit in a fresh browser, decline analytics, and confirm no analytics cookies are set and no analytics data is sent. Repeat and accept, and confirm analytics starts. Open the privacy policy and check it lists every cookie the site sets.

**Acceptance Scenarios**:

1. **Given** a first-time visitor, **When** any page loads, **Then** a consent banner offers Accept and Decline, and no analytics cookies are set before a choice is made.
2. **Given** a visitor accepts, **When** they browse, **Then** page views and engagement events (like, share, comment submitted, newsletter signup, search, 75% of an article read) are recorded without any names, emails or comment text.
3. **Given** a visitor has made a choice, **When** they return within 6 months, **Then** the banner is not shown again.
4. **Given** any visitor, **When** they open the privacy policy page, **Then** it lists every cookie the site sets with its purpose and lifetime, the data stored for comments and newsletter subscribers, retention periods, and how to request deletion.
5. **Given** a visitor declines, **When** they use likes and view counting, **Then** those features still work, because they use an anonymous random identifier that is not linked to any personal data.

---

### User Story 9 - Editors Publish and Manage Content Without a Web Admin (Priority: P2)

An editor with operator access prepares an article (title, excerpt, category, author, featured image with alt text, at least one tag, body) and publishes it now or schedules it for later. They also moderate comments and manage categories, tags, topics and authors. Changes appear on the live site within minutes and no redeploy is needed.

**Why this priority**: The site needs a way to get content in. Sample content is enough for early development, but this story is required before launch.

**Independent Test**: As an operator, import an article with all required fields and publish it, then confirm it appears on the homepage, its category page, search results and the sitemap within 15 minutes. Then try importing an article without alt text and confirm it is rejected.

**Acceptance Scenarios**:

1. **Given** a complete article, **When** the editor publishes it, **Then** it appears on the homepage, its category page, search and the sitemap within 15 minutes.
2. **Given** an article missing a title, excerpt, category, author, featured image, image alt text or tag, **When** the editor tries to publish it, **Then** it is rejected with a message naming each missing field.
3. **Given** an article scheduled for a future time, **When** that time passes, **Then** it becomes public automatically within 15 minutes.
4. **Given** pending comments, **When** the editor approves, rejects or marks them as spam, **Then** only approved comments become visible.
5. **Given** the public website, **When** anyone attempts to create, edit, publish or delete editorial content through it, **Then** no such capability exists.

---

### Edge Cases

- **Empty site**: With no published articles, the homepage shows only the blocks that have content (for example the newsletter) and no broken or empty sections. Category pages show a friendly "no articles yet" message.
- **Missing images**: If the image service is unavailable, article pages still load with their text, and image areas keep their space so the layout does not jump.
- **Long content**: Very long headlines, author names and unbroken words wrap without overflowing at 320px width.
- **Malicious input**: Script tags, extremely long strings or malformed values in search, comments, the newsletter form or the address bar are rejected or shown harmlessly as text. They never cause an error page that exposes internals.
- **Invalid addresses**: Malformed article slugs or page numbers (e.g. `?page=abc`, `?page=-1`) return "not found".
- **Duplicate likes and views**: Two tabs liking simultaneously still produce one like. Counts may lag by up to 5 minutes on cached pages but never double-count.
- **Visitor without cookies**: If the anonymous identifier cookie is blocked, views are not counted and liking shows a helpful message rather than failing silently.
- **Errors**: Unexpected failures show a branded error message with a "try again" action and never show technical details.

## Requirements *(mandatory)*

### Functional Requirements

**Pages and navigation**

- **FR-001**: The site MUST provide these public pages: Homepage, Category page, Article (post detail) page, Privacy Policy, Search results, plus a machine-readable sitemap and crawler instructions file. No other pages (e.g. tag, topic or author archive pages) are in scope.
- **FR-002**: The main navigation MUST be built from the categories editors mark for navigation, in their chosen order. Initial categories are Politics, Business, Policies, Leadership and Branding.
- **FR-003**: The homepage MUST show, in order: featured stories (lead plus supporting), trending (most viewed published articles in the last 7 days), latest, one block per navigation category, featured topics, and newsletter signup. Blocks without content MUST be hidden.
- **FR-004**: Category pages MUST list the category's published articles newest first, 12 per page, with numbered pagination using real links. Out-of-range pages MUST return "not found".
- **FR-005**: Article pages MUST show headline, category, author byline, spelled-out publish date, reading time (word count ÷ 200, rounded up), featured image, formatted body, tags, share options, like control, view count, previous/next article links, related articles (up to 4) and comments.
- **FR-006**: Article and category pages MUST show a breadcrumb (Home → Category → Article).

**Publication**

- **FR-007**: Only articles that are published with a publish time in the past MUST be visible anywhere on the site. Drafts and not-yet-due scheduled articles MUST return "not found". Archived articles MUST respond as permanently gone.
- **FR-008**: Editors MUST be able to create, publish, schedule, unpublish and archive articles and manage authors, categories, tags and topics without any public web interface. Changes MUST appear publicly within 15 minutes without a redeploy.
- **FR-009**: Publishing MUST be refused unless the article has a title (≤ 110 characters), excerpt (≤ 200 characters), category, author, featured image with alt text, and at least one tag.
- **FR-010**: Article bodies MUST support headings, paragraphs, lists, links, emphasis, quotes, code, tables, and captioned images with alt text. Any embedded raw HTML MUST be removed. Links to other sites MUST open safely without passing referrer data to them.
- **FR-011**: Once an article's address is published it MUST NOT silently break. If it changes, the old address MUST permanently redirect to the new one.

**Search, tags and topics**

- **FR-012**: Readers MUST be able to search published articles by keyword. Results MUST be ranked by relevance (title over summary and tags, over body) then recency, 12 per page, with a shareable address.
- **FR-013**: Search input MUST be limited to 100 characters and rate-limited.
- **FR-014**: Tags and topics on articles MUST link to a listing of published articles with that tag or topic, shown on the search results page.

**Engagement**

- **FR-015**: Readers MUST be able to like and unlike an article without an account. Each browser counts at most once per article. The count MUST update immediately and stay correct after reload. Limit: 30 like actions per visitor per minute.
- **FR-016**: The site MUST count at most one view per article per browser per day, only after the article has been visible for at least 5 seconds, and MUST ignore known bots.
- **FR-017**: Readers MUST be able to share any article to Facebook, X, LinkedIn, WhatsApp and email, and copy its link. Shared links MUST be the article's canonical address tagged as social traffic. No third-party sharing scripts may be loaded.
- **FR-018**: Readers MUST be able to submit comments with a name (1–80 characters), an optional email (never displayed) and a body (2–2,000 characters). New comments MUST be held for moderation and shown only after editor approval, oldest first, paginated after 50.
- **FR-019**: Comment submissions MUST be protected against spam by: a hidden trap field, a minimum 3-second fill time, a limit of 3 per visitor per 10 minutes and 20 per day, rejecting bodies with more than 2 links, and rejecting duplicate bodies on the same article within 24 hours.
- **FR-020**: Readers MUST be able to subscribe to the newsletter with an email address. The site MUST store each address once (case-insensitive) with time of consent and source page, MUST give an identical success message for new and existing addresses, MUST reactivate unsubscribed addresses, and MUST limit attempts to 5 per visitor per hour. Sending newsletters is out of scope.
- **FR-021**: Comment and newsletter forms MUST work even when the browser's scripts are disabled.
- **FR-022**: All reader-submitted text MUST be displayed as plain text only.

**Identity and privacy**

- **FR-023**: The site MUST NOT offer or create user accounts, logins, passwords or profiles.
- **FR-024**: Anonymous features (likes, view de-duplication) MUST rely on a random identifier stored in the reader's browser that is never linked to personal data. Visitor IP addresses MUST NOT be stored in readable form.
- **FR-025**: Analytics MUST load only in production, only after explicit visitor consent, and MUST NOT receive names, emails or comment text. The consent choice MUST be remembered for 6 months. Advertising signals MUST stay off permanently.
- **FR-026**: The site MUST record these analytics events when consent is given: page views, article like, article share (with platform), comment submitted, newsletter signup, search (with term), and 75% of an article read.
- **FR-027**: The Privacy Policy page MUST describe every cookie, the data stored for comments and newsletter subscribers, retention periods, and how to request deletion. It MUST be updated whenever a cookie, tracker or stored personal field is added.

**Discoverability (SEO)**

- **FR-028**: Every indexable page MUST deliver its complete content, unique title ("{Page Title} | Towncrier"), description (≤ 160 characters), canonical address and social preview data without requiring scripts to run.
- **FR-029**: Editors MAY set a custom search title and description per article and category. Otherwise these MUST be derived from the title and excerpt (or category description).
- **FR-030**: Article pages MUST include structured news-article and breadcrumb data. The homepage MUST include structured site data with a search action and organization details.
- **FR-031**: The sitemap MUST list the homepage, privacy policy, all category pages including paginated pages, and all published articles with last-modified dates, and MUST exclude all non-public content and search pages. It MUST update within 15 minutes of publishing changes.
- **FR-032**: Search results pages MUST be marked not-indexable. Non-production environments MUST block all indexing.
- **FR-033**: An explicit "page 1" category address MUST permanently redirect to the plain category address. Pages 2 and above MUST be indexable with unique titles.

**Experience, accessibility and design**

- **FR-034**: Every page MUST be fully usable from 320px wide upward without horizontal scrolling, with layouts for mobile (< 768px), tablet, laptop and desktop (≥ 1280px).
- **FR-035**: The site MUST meet WCAG 2.2 AA: keyboard operable, visible focus, a "Skip to content" link, labelled form fields with announced errors, one main heading per page, and sufficient contrast (including text over photos).
- **FR-036**: The site MUST follow the Towncrier design system (Locapitol reference) for typography, color, spacing and components, use only Towncrier logos and favicon, and offer a single light theme.
- **FR-037**: Non-essential motion MUST be disabled for visitors who request reduced motion.
- **FR-038**: Missing or non-public content MUST return a branded "not found" page. Unexpected errors MUST show a branded message with a retry option and no technical details.

**Operations**

- **FR-039**: The site MUST offer a health check that reports whether it can reach its data store within 2 seconds.
- **FR-040**: An outage of the image service or analytics MUST NOT prevent articles from loading.
- **FR-041**: Every change to the site MUST pass automated quality checks (code quality, functional, end-to-end, accessibility, performance and discoverability checks) before release. Every acceptance scenario in this spec MUST map to at least one automated test.

### Key Entities

- **Article (Post)**: A published piece of writing. It has title, address (slug), excerpt, body, featured image and alt text, category (exactly one), author (exactly one), tags, topics, status (draft, scheduled, published, archived), publish and update times, featured flag, optional SEO overrides, and like, view and comment counts.
- **Category**: A navigation section such as Politics. It has name, address, description, navigation order, a shown-in-navigation flag and optional SEO overrides. One category has many articles.
- **Author**: A byline record (not a login) with name, address, short bio and avatar.
- **Tag**: A granular label (e.g. "Inflation"). Many per article.
- **Topic**: A curated editorial theme (e.g. "Elections 2027") that can be featured on the homepage. Many per article.
- **Like**: One anonymous visitor's like of one article. At most one per visitor per article.
- **View Event**: A record that one anonymous visitor viewed one article on a given day. Used for de-duplication and trending.
- **Comment**: Reader feedback on an article with display name, optional private email, body, moderation status (pending, approved, rejected, spam) and submission time.
- **Newsletter Subscriber**: An email address with status (active or unsubscribed), consent time and source page.
- **Slug Redirect**: A mapping from a retired article address to its current address.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a typical mobile connection, the main content of the homepage, category pages and article pages appears within 2.5 seconds for at least 75% of visits, and the layout does not visibly jump while loading.
- **SC-002**: Readers' taps and clicks (like, menu, share, form submit) respond visibly within 200 ms for at least 75% of interactions.
- **SC-003**: Automated audits score at least 90 for performance and at least 95 for accessibility, best practices and SEO on the homepage, a category page and an article page, on mobile.
- **SC-004**: Zero serious or critical accessibility violations on every public page in automated checks, and every page is fully navigable by keyboard alone.
- **SC-005**: 100% of published articles appear in the sitemap and 0 non-public articles are reachable or listed anywhere.
- **SC-006**: 100% of article pages pass a rich-results structured-data validator without errors.
- **SC-007**: A newly published or scheduled article is publicly visible on all listing pages, search and the sitemap within 15 minutes.
- **SC-008**: A reader can find a known article by searching a word from its title and see it in the first 3 results at least 95% of the time.
- **SC-009**: Like and view counts never exceed one like per visitor per article, or one view per visitor per article per day, under concurrent use.
- **SC-010**: At least 95% of automated or scripted spam comment submissions in testing are blocked before reaching moderation, and no unmoderated comment is ever shown publicly.
- **SC-011**: No analytics cookies or analytics data are sent before a visitor consents, verified across 100% of tested pages.
- **SC-012**: A reader can subscribe to the newsletter in under 30 seconds and leave a comment in under 2 minutes.
- **SC-013**: The site stays readable (article text loads) during a simulated outage of the image service or analytics.

## Assumptions

- **Single site, single language (English)**: There is no multi-site, multi-language or multi-tenant support.
- **Editors are technical operators**: Content is managed by trusted staff who hold direct operator access and use command-line tooling. A web admin panel is out of scope.
- **Comments are pre-moderated by default**: Nothing a reader writes appears publicly until an editor approves it.
- **Newsletter is collection only**: Sending emails and confirm-by-email (double opt-in) are out of scope. Double opt-in becomes required once an email provider is adopted.
- **Search is limited to Towncrier's own articles**: No external search service is used.
- **Counts may be slightly delayed**: Like, view and comment counts on public pages may lag up to 5 minutes. The reader's own like reflects instantly.
- **Trending window**: "Trending" means the most-viewed published articles over the last 7 days.
- **Visual design**: The supplied Locapitol design system is the visual reference. Towncrier brand assets in `assets/` replace its logo and name. Reference-design blocks for out-of-scope features (ads, opinions, community, login) are not built.
- **Analytics provider**: Google Analytics 4 with consent mode, as named in the brief.
- **Hosting and delivery**: The site runs in containers and is released through an automated pipeline from a Git repository, as named in the brief. Media is hosted on the image service named in the brief.
- **Governance**: Where this spec is silent, the project constitution (`.specify/memory/constitution.md`) governs.

/** Slugs created by src/server/db/seed.ts (deterministic: slugify(title)). */
export const SEED = {
  published: "coalition-talks-resume-as-deadline-for-new-cabinet-nears",
  businessLead: "central-bank-holds-rates-steady-as-inflation-cools",
  draft: "draft-analysis-of-budget-forecasts",
  future: "scheduled-preview-of-the-election-debate",
  archived: "archived-report-on-last-years-transport-strike",
  bigCategory: "politics",
  // Feature 002 -------------------------------------------------------------------------------
  /** Topic with 2+ pages (15 published posts at 12 per page) and an editor-chosen key story. */
  bigTopic: "cost-of-living",
  keyStory: "opposition-unveils-housing-pledge-ahead-of-party-conference",
  smallTopic: "future-of-work",
  /** Tag with 2+ pages (16 published posts at 9 per page). */
  bigTag: "parliament",
  /** Authors with 2+ pages each (12 per page); every sample author has a role and joined year. */
  author: "amara-okafor",
  otherAuthor: "daniel-reyes",
  /** Category chosen for the homepage Community block (site_settings). */
  communityCategory: "community",
  // Feature 003 -------------------------------------------------------------------------------
  /** The main navigation, in order (data-model.md § Seed). */
  navSections: [
    { name: "Politics", slug: "politics" },
    { name: "Leadership", slug: "leadership" },
    { name: "Policies", slug: "policies" },
    { name: "Opinion", slug: "opinion" },
    { name: "Editorial", slug: "editorial" },
  ],
  /** Sections with their own pages, not in the navigation. */
  otherSections: ["business", "community", "gallery"],
  /** Category shown in the homepage Picture News block; 12 published sample posts. */
  pictureNewsCategory: "gallery",
} as const;

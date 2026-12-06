import "server-only";
/**
 * Idempotent seed (constitution §6.6): upserts by slug, safe to run repeatedly.
 * Production: the five navigation categories ONLY. Elsewhere: authors, tags, topics and ~40
 * fictional sample posts for local development and tests.
 *
 * This is the only file allowed to contain category literals (constitution Principle III).
 */
import { eq, sql } from "drizzle-orm";
import { env } from "@/config/env";
import { buildTagText, countWords } from "@/lib/reading-time";
import { slugify } from "@/lib/slug";
import { db, pool } from "./client";
import {
  authors,
  categories,
  posts,
  postTags,
  postTopics,
  siteSettings,
  tags,
  topics,
} from "./schema";

const CATEGORIES = [
  { name: "Politics", description: "Elections, parliaments and the people who run them." },
  { name: "Business", description: "Markets, companies and the economy, explained." },
  { name: "Policies", description: "What new rules and reforms mean for you." },
  { name: "Leadership", description: "How leaders decide, manage and communicate." },
  {
    name: "Branding",
    description: "Reputation, marketing and how organisations tell their story.",
  },
] as const;

const AUTHORS = [
  {
    name: "Amara Okafor",
    bio: "Political correspondent covering parliament and elections.",
    role: "Political correspondent",
    joinedYear: 2019,
  },
  {
    name: "Daniel Reyes",
    bio: "Business editor writing about markets and the economy.",
    role: "Business editor",
    joinedYear: 2021,
  },
  {
    name: "Lena Brooks",
    bio: "Policy reporter following public services and the people who use them.",
    role: "Policy reporter",
    joinedYear: 2023,
  },
];

/** Tags whose stories also join the "Cost of Living" topic, so a topic spans several pages. */
const COST_OF_LIVING_TAGS = new Set([
  "Inflation",
  "Interest Rates",
  "Budget",
  "Housing",
  "Taxes",
  "Energy",
  "Healthcare",
  "Trade",
]);
/** Every Politics sample story is also tagged Parliament, so one tag page spans 2+ pages. */
const CATEGORY_TAG: Partial<Record<string, string>> = { Politics: "Parliament" };
/** Editor settings for sample data (feature 002): Community block category and a key story. */
const COMMUNITY_CATEGORY: CategoryName = "Leadership";
const KEY_STORY = {
  topic: "Cost of Living",
  title: "Opposition Unveils Housing Pledge Ahead of Party Conference",
};

const TAGS = [
  "Inflation",
  "Interest Rates",
  "Elections",
  "Parliament",
  "Budget",
  "Healthcare",
  "Education",
  "Housing",
  "Startups",
  "Trade",
  "Energy",
  "Climate",
  "Management",
  "Hiring",
  "Marketing",
  "Social Media",
  "Regulation",
  "Taxes",
  "Transport",
  "Technology",
];

const TOPICS = [
  {
    name: "Elections 2027",
    description: "Coverage of the 2027 general election.",
    isFeatured: true,
  },
  { name: "Cost of Living", description: "Prices, wages and household budgets.", isFeatured: true },
  {
    name: "Future of Work",
    description: "How jobs and workplaces are changing.",
    isFeatured: false,
  },
];

/** Cloudinary demo-cloud sample images (seed only; real posts upload their own). */
const IMAGES = [
  "samples/landscapes/architecture-signs",
  "samples/landscapes/nature-mountains",
  "samples/landscapes/beach-boat",
  "samples/landscapes/girl-urban-view",
  "samples/people/bicycle",
  "samples/people/smiling-man",
  "samples/food/spices",
  "samples/ecommerce/analog-classic",
  "sample",
];

type CategoryName = (typeof CATEGORIES)[number]["name"];

interface SamplePost {
  title: string;
  category: CategoryName;
  tags: string[];
  topics?: string[];
  featured?: boolean;
  status?: "draft" | "published" | "archived";
  /** Days before now; negative = in the future (scheduled). */
  daysAgo: number;
}

const SAMPLE_POSTS: SamplePost[] = [
  {
    title: "Coalition Talks Resume as Deadline for New Cabinet Nears",
    category: "Politics",
    tags: ["Parliament", "Elections"],
    topics: ["Elections 2027"],
    featured: true,
    daysAgo: 0.2,
  },
  {
    title: "Turnout Projections Shift After Record Early Voter Registrations",
    category: "Politics",
    tags: ["Elections"],
    topics: ["Elections 2027"],
    daysAgo: 1,
  },
  {
    title: "Upper House Votes to Delay Electoral Boundary Review",
    category: "Politics",
    tags: ["Parliament", "Elections"],
    topics: ["Elections 2027"],
    daysAgo: 2,
  },
  {
    title: "Regional Mayors Demand a Bigger Share of Transport Funding",
    category: "Politics",
    tags: ["Transport", "Budget"],
    daysAgo: 3,
  },
  {
    title: "Opposition Unveils Housing Pledge Ahead of Party Conference",
    category: "Politics",
    tags: ["Housing", "Elections"],
    topics: ["Elections 2027", "Cost of Living"],
    featured: true,
    daysAgo: 4,
  },
  {
    title: "Committee Hearing Puts Spotlight on Lobbying Disclosure Rules",
    category: "Politics",
    tags: ["Regulation", "Parliament"],
    daysAgo: 5,
  },
  {
    title: "Youth Wing Pushes for Lower Voting Age in Local Elections",
    category: "Politics",
    tags: ["Elections", "Education"],
    topics: ["Elections 2027"],
    daysAgo: 6,
  },
  {
    title: "Independent Candidates Gain Ground in Suburban Seats",
    category: "Politics",
    tags: ["Elections"],
    topics: ["Elections 2027"],
    daysAgo: 7,
  },
  {
    title: "Ministers Clash Over Timeline for Clean Energy Targets",
    category: "Politics",
    tags: ["Energy", "Climate"],
    daysAgo: 8,
  },
  {
    title: "Speaker Announces Review of Parliamentary Sitting Hours",
    category: "Politics",
    tags: ["Parliament"],
    daysAgo: 9,
  },
  {
    title: "Debate Over Rural Healthcare Funding Splits Governing Party",
    category: "Politics",
    tags: ["Healthcare", "Budget"],
    daysAgo: 10,
  },
  {
    title: "Polling Station Accessibility Upgrades Rolled Out Nationwide",
    category: "Politics",
    tags: ["Elections"],
    topics: ["Elections 2027"],
    // Older featured stories keep Highlights filled below the homepage top grid.
    featured: true,
    daysAgo: 11,
  },
  {
    title: "Senate Inquiry Calls for Stronger Whistleblower Protections",
    category: "Politics",
    tags: ["Regulation"],
    daysAgo: 12,
  },
  {
    title: "Campaign Finance Caps Take Effect for the First Time",
    category: "Politics",
    tags: ["Elections", "Regulation"],
    topics: ["Elections 2027"],
    daysAgo: 13,
  },
  {
    title: "Cross-Party Group Proposes Overhaul of Question Time",
    category: "Politics",
    tags: ["Parliament"],
    daysAgo: 14,
  },
  {
    title: "Local Councils Test Online Voting for Community Budgets",
    category: "Politics",
    tags: ["Technology", "Budget"],
    daysAgo: 15,
  },
  {
    title: "Central Bank Holds Rates Steady as Inflation Cools",
    category: "Business",
    tags: ["Inflation", "Interest Rates"],
    topics: ["Cost of Living"],
    featured: true,
    daysAgo: 0.5,
  },
  {
    title: "Small Exporters Brace for New Shipping Surcharges",
    category: "Business",
    tags: ["Trade"],
    daysAgo: 2.5,
  },
  {
    title: "Startup Funding Rebounds in Climate Technology",
    category: "Business",
    tags: ["Startups", "Climate", "Technology"],
    daysAgo: 4.5,
  },
  {
    title: "Retail Sales Edge Higher Despite Tighter Household Budgets",
    category: "Business",
    tags: ["Inflation"],
    topics: ["Cost of Living"],
    daysAgo: 6.5,
  },
  {
    title: "Energy Firms Report Record Investment in Grid Storage",
    category: "Business",
    tags: ["Energy"],
    featured: true,
    daysAgo: 8.5,
  },
  {
    title: "Mortgage Approvals Fall for a Third Straight Month",
    category: "Business",
    tags: ["Housing", "Interest Rates"],
    topics: ["Cost of Living"],
    daysAgo: 10.5,
  },
  {
    title: "Tax Office Simplifies Filing for Sole Traders",
    category: "Policies",
    tags: ["Taxes", "Regulation"],
    featured: true,
    daysAgo: 1.5,
  },
  {
    title: "New Rental Standards Require Energy Efficiency Upgrades",
    category: "Policies",
    tags: ["Housing", "Energy", "Regulation"],
    topics: ["Cost of Living"],
    daysAgo: 3.5,
  },
  {
    title: "School Meal Programme Expands to Secondary Students",
    category: "Policies",
    tags: ["Education", "Budget"],
    daysAgo: 5.5,
  },
  {
    title: "Public Transport Fare Cap Extended Through Next Year",
    category: "Policies",
    tags: ["Transport"],
    topics: ["Cost of Living"],
    daysAgo: 7.5,
  },
  {
    title: "Hospital Waiting List Targets Rewritten Under New Plan",
    category: "Policies",
    tags: ["Healthcare"],
    featured: true,
    daysAgo: 9.5,
  },
  {
    title: "Digital Identity Scheme Opens for Public Consultation",
    category: "Policies",
    tags: ["Technology", "Regulation"],
    daysAgo: 11.5,
  },
  {
    title: "What Calm Leaders Do Differently in a Crisis",
    category: "Leadership",
    tags: ["Management"],
    featured: true,
    daysAgo: 1.2,
  },
  {
    title: "Four-Day Week Trials Show Mixed Results for Managers",
    category: "Leadership",
    tags: ["Management", "Hiring"],
    topics: ["Future of Work"],
    daysAgo: 3.2,
  },
  {
    title: "Why First-Time Managers Struggle With Delegation",
    category: "Leadership",
    tags: ["Management"],
    topics: ["Future of Work"],
    daysAgo: 5.2,
  },
  {
    title: "Boards Turn to Skills Audits as Governance Rules Tighten",
    category: "Leadership",
    tags: ["Regulation", "Management"],
    featured: true,
    daysAgo: 7.2,
  },
  {
    title: "Hiring for Potential Over Experience Gains Ground",
    category: "Leadership",
    tags: ["Hiring"],
    topics: ["Future of Work"],
    daysAgo: 9.2,
  },
  {
    title: "How Local Brands Win Trust Without Big Budgets",
    category: "Branding",
    tags: ["Marketing"],
    featured: true,
    daysAgo: 2.2,
  },
  {
    title: "Rebrands That Worked and the Ones That Backfired",
    category: "Branding",
    tags: ["Marketing", "Social Media"],
    daysAgo: 4.2,
  },
  {
    title: "Purpose-Led Marketing Faces a Credibility Test",
    category: "Branding",
    tags: ["Marketing"],
    daysAgo: 6.2,
  },
  {
    title: "Short Video Reshapes How Small Firms Reach Customers",
    category: "Branding",
    tags: ["Social Media", "Startups"],
    daysAgo: 8.2,
  },
  {
    title: "Councils Adopt Plain Language Rules for Public Notices",
    category: "Branding",
    tags: ["Regulation"],
    daysAgo: 10.2,
  },
  // Non-public fixtures for local checks of 404/410 behaviour.
  {
    title: "Draft Analysis of Budget Forecasts",
    category: "Business",
    tags: ["Budget"],
    status: "draft",
    daysAgo: 0,
  },
  {
    title: "Scheduled Preview of the Election Debate",
    category: "Politics",
    tags: ["Elections"],
    topics: ["Elections 2027"],
    daysAgo: -3,
  },
  {
    title: "Archived Report on Last Year's Transport Strike",
    category: "Policies",
    tags: ["Transport"],
    status: "archived",
    daysAgo: 40,
  },
];

function sampleBody(post: SamplePost, image: string): string {
  const tagList = post.tags.join(", ").toLowerCase();
  return `${post.title} is the subject of growing attention, and the details matter for readers following ${tagList}. This sample article exists so the site can be developed and tested with realistic content.

## What Happened

Officials and analysts spent the week weighing the options. Supporters argue the change is overdue, while critics warn that the costs have not been fully explained to the public.

- The proposal was first discussed earlier this year.
- Several groups have asked for more time to respond.
- A final decision is expected within the next few weeks.

![${post.category} illustration for ${post.title}](cloudinary:${image} "Photo: sample image")

## Why It Matters

> "People want to understand how this affects them, not just the headline numbers," said one researcher who studies the issue.

The table below summarises the main positions.

| Group | Position |
| --- | --- |
| Supporters | Act now |
| Critics | Delay and review |

### What Comes Next

Read the [background briefing](/search?q=${encodeURIComponent(post.tags[0] ?? post.category)}) for earlier coverage, or see the [official consultation page](https://example.org/consultation) for documents. Towncrier will keep following the story.

\`\`\`
Sample data: 2026 figures, provisional
\`\`\``;
}

async function upsertCategories() {
  const rows = CATEGORIES.map((c, i) => ({
    name: c.name,
    slug: slugify(c.name),
    description: c.description,
    navOrder: i + 1,
    inNav: true,
  }));
  return db
    .insert(categories)
    .values(rows)
    .onConflictDoUpdate({
      target: categories.slug,
      set: { name: sql`excluded.name`, description: sql`excluded.description` },
    })
    .returning({ id: categories.id, name: categories.name });
}

async function seedSampleContent(categoryIds: Map<string, string>) {
  const authorRows = await db
    .insert(authors)
    .values(AUTHORS.map((a) => ({ ...a, slug: slugify(a.name) })))
    .onConflictDoUpdate({
      target: authors.slug,
      set: {
        bio: sql`excluded.bio`,
        role: sql`excluded.role`,
        joinedYear: sql`excluded.joined_year`,
      },
    })
    .returning({ id: authors.id });

  const tagRows = await db
    .insert(tags)
    .values(TAGS.map((name) => ({ name, slug: slugify(name) })))
    .onConflictDoUpdate({ target: tags.slug, set: { name: sql`excluded.name` } })
    .returning({ id: tags.id, name: tags.name });
  const tagIds = new Map(tagRows.map((t) => [t.name, t.id]));

  const topicRows = await db
    .insert(topics)
    .values(TOPICS.map((t) => ({ ...t, slug: slugify(t.name) })))
    .onConflictDoUpdate({
      target: topics.slug,
      set: { description: sql`excluded.description`, isFeatured: sql`excluded.is_featured` },
    })
    .returning({ id: topics.id, name: topics.name });
  const topicIds = new Map(topicRows.map((t) => [t.name, t.id]));

  const now = Date.now();
  let count = 0;
  for (const [index, sample] of SAMPLE_POSTS.entries()) {
    const image = IMAGES[index % IMAGES.length] as string;
    const body = sampleBody(sample, IMAGES[(index + 3) % IMAGES.length] as string);
    const status = sample.status ?? "published";
    const publishedAt = status === "draft" ? null : new Date(now - sample.daysAgo * 86_400_000);
    const slug = slugify(sample.title);
    const values = {
      title: sample.title,
      excerpt:
        `${sample.title}: what you need to know, who is affected and what happens next.`.slice(
          0,
          200,
        ),
      bodyMarkdown: body,
      featuredImagePublicId: image,
      featuredImageAlt: `${sample.category} story image: ${sample.title}`.slice(0, 250),
      standfirst:
        index % 3 === 2
          ? null
          : `The ${sample.category.toLowerCase()} story at a glance: the decision, who it affects and what to watch for next.`,
      leadCaption:
        index % 2 === 0 ? `Sample photograph for “${sample.title}”. Photo: Cloudinary demo` : null,
      categoryId: categoryIds.get(sample.category) as string,
      authorId: (authorRows[index % authorRows.length] as { id: string }).id,
      status,
      publishedAt,
      isFeatured: sample.featured ?? false,
      wordCount: countWords(body),
      tagText: buildTagText(sample.tags),
    };
    await db.transaction(async (tx) => {
      const [post] = await tx
        .insert(posts)
        .values({ slug, ...values })
        .onConflictDoUpdate({ target: posts.slug, set: values })
        .returning({ id: posts.id });
      const postId = (post as { id: string }).id;
      await tx.delete(postTags).where(eq(postTags.postId, postId));
      await tx.delete(postTopics).where(eq(postTopics.postId, postId));
      const tagNames = new Set(sample.tags);
      const categoryTag = CATEGORY_TAG[sample.category];
      if (categoryTag) tagNames.add(categoryTag);
      const pt = [...tagNames].map((t) => tagIds.get(t)).filter((id): id is string => Boolean(id));
      if (pt.length) await tx.insert(postTags).values(pt.map((tagId) => ({ postId, tagId })));
      const topicNames = new Set(sample.topics ?? []);
      if (sample.tags.some((t) => COST_OF_LIVING_TAGS.has(t))) topicNames.add("Cost of Living");
      const pp = [...topicNames]
        .map((t) => topicIds.get(t))
        .filter((id): id is string => Boolean(id));
      if (pp.length) await tx.insert(postTopics).values(pp.map((topicId) => ({ postId, topicId })));
    });
    count += 1;
  }

  const keyTopicId = topicIds.get(KEY_STORY.topic);
  const [keyPost] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.slug, slugify(KEY_STORY.title)));
  if (keyTopicId && keyPost) {
    await db.update(topics).set({ keyPostId: keyPost.id }).where(eq(topics.id, keyTopicId));
  }
  await db
    .insert(siteSettings)
    .values({ id: true, communityCategoryId: categoryIds.get(COMMUNITY_CATEGORY) ?? null })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: { communityCategoryId: categoryIds.get(COMMUNITY_CATEGORY) ?? null },
    });

  return {
    authors: authorRows.length,
    tags: tagRows.length,
    topics: topicRows.length,
    posts: count,
  };
}

export async function seed(): Promise<void> {
  const categoryRows = await upsertCategories();
  console.log(`Categories upserted: ${categoryRows.length}`);
  if (env.SITE_ENV === "production") {
    console.log("SITE_ENV=production: seeding categories only (constitution §6.6).");
    return;
  }
  const ids = new Map(categoryRows.map((c) => [c.name, c.id]));
  const summary = await seedSampleContent(ids);
  console.log(
    `Sample content upserted: ${summary.authors} authors, ${summary.tags} tags, ` +
      `${summary.topics} topics, ${summary.posts} posts.`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seed()
    .then(() => pool.end())
    .catch(async (error: unknown) => {
      console.error("Seed failed:", error instanceof Error ? error.message : error);
      await pool.end();
      process.exit(1);
    });
}

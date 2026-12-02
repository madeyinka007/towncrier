import { Pool } from "pg";
import { db } from "@/server/db/client";
import {
  authors,
  categories,
  posts,
  postTags,
  postTopics,
  tags,
  topics,
  type NewPost,
} from "@/server/db/schema";
import { buildTagText } from "@/lib/reading-time";

const migratorPool = new Pool({ connectionString: process.env.MIGRATION_DATABASE_URL, max: 1 });

/** Empties every table between tests. TRUNCATE needs the owner role, not the DML-only app role. */
export async function resetDb(): Promise<void> {
  const { rows } = await migratorPool.query<{ tablename: string }>(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
  );
  if (rows.length === 0) return;
  const list = rows.map((r) => `public."${r.tablename}"`).join(", ");
  await migratorPool.query(`TRUNCATE ${list} RESTART IDENTITY CASCADE`);
}

export async function closeTestPools(): Promise<void> {
  await migratorPool.end();
}

const DAY = 24 * 60 * 60 * 1000;
export const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
export const daysFromNow = (n: number) => new Date(Date.now() + n * DAY);

let counter = 0;
const unique = (prefix: string) => `${prefix}-${++counter}`;

export async function createCategory(overrides: Partial<typeof categories.$inferInsert> = {}) {
  const name = overrides.name ?? unique("Category");
  const [row] = await db
    .insert(categories)
    .values({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), ...overrides })
    .returning();
  return row!;
}

export async function createAuthor(overrides: Partial<typeof authors.$inferInsert> = {}) {
  const name = overrides.name ?? unique("Author");
  const [row] = await db
    .insert(authors)
    .values({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), ...overrides })
    .returning();
  return row!;
}

export async function createTag(name = unique("Tag")) {
  const [row] = await db
    .insert(tags)
    .values({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-") })
    .returning();
  return row!;
}

export async function createTopic(name = unique("Topic"), isFeatured = false) {
  const [row] = await db
    .insert(topics)
    .values({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), isFeatured })
    .returning();
  return row!;
}

interface PostFixture extends Partial<NewPost> {
  categoryId: string;
  authorId: string;
  tagIds?: string[];
  tagNames?: string[];
  topicIds?: string[];
}

/** Inserts a post; defaults to published one day ago. */
export async function createPost(fixture: PostFixture) {
  const { tagIds = [], tagNames = [], topicIds = [], ...values } = fixture;
  const title = values.title ?? unique("Post Title");
  const [row] = await db
    .insert(posts)
    .values({
      slug: title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      title,
      excerpt: `Excerpt for ${title}`,
      bodyMarkdown: `Body text for ${title}.`,
      featuredImagePublicId: "towncrier/test/sample",
      featuredImageAlt: "Sample image",
      status: "published",
      publishedAt: daysAgo(1),
      wordCount: 5,
      tagText: buildTagText(tagNames),
      ...values,
    })
    .returning();
  const post = row!;
  if (tagIds.length) {
    await db.insert(postTags).values(tagIds.map((tagId) => ({ postId: post.id, tagId })));
  }
  if (topicIds.length) {
    await db.insert(postTopics).values(topicIds.map((topicId) => ({ postId: post.id, topicId })));
  }
  return post;
}

/** A small, varied world: 2 categories, published/draft/future/archived posts. */
export async function seedFixtures() {
  const politics = await createCategory({ name: "Politics", slug: "politics", navOrder: 1 });
  const business = await createCategory({ name: "Business", slug: "business", navOrder: 2 });
  const hidden = await createCategory({
    name: "Hidden",
    slug: "hidden",
    inNav: false,
    navOrder: 3,
  });
  const author = await createAuthor({ name: "Jane Doe", slug: "jane-doe" });
  const inflation = await createTag("Inflation");
  const rates = await createTag("Interest Rates");
  const elections = await createTopic("Elections 2027", true);

  const published = await createPost({
    title: "Central Bank Holds Rates Steady",
    categoryId: business.id,
    authorId: author.id,
    tagIds: [inflation.id, rates.id],
    tagNames: [inflation.name, rates.name],
    publishedAt: daysAgo(2),
  });
  const draft = await createPost({
    title: "Draft Budget Leak",
    categoryId: business.id,
    authorId: author.id,
    status: "draft",
    publishedAt: null,
  });
  const future = await createPost({
    title: "Future Scheduled Story",
    categoryId: politics.id,
    authorId: author.id,
    publishedAt: daysFromNow(1),
  });
  const archived = await createPost({
    title: "Archived Old Story",
    categoryId: politics.id,
    authorId: author.id,
    status: "archived",
    publishedAt: daysAgo(30),
  });
  return {
    politics,
    business,
    hidden,
    author,
    inflation,
    rates,
    elections,
    published,
    draft,
    future,
    archived,
  };
}

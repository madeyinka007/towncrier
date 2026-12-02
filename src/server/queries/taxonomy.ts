import "server-only";
import { asc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import { postTags, postTopics, tags, topics } from "@/server/db/schema";

export interface TaxonomyTerm {
  id: string;
  name: string;
  slug: string;
}

export async function findTagsForPost(postId: string): Promise<TaxonomyTerm[]> {
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug })
    .from(postTags)
    .innerJoin(tags, eq(tags.id, postTags.tagId))
    .where(eq(postTags.postId, postId))
    .orderBy(asc(tags.name));
}

export async function findTopicsForPost(postId: string): Promise<TaxonomyTerm[]> {
  return db
    .select({ id: topics.id, name: topics.name, slug: topics.slug })
    .from(postTopics)
    .innerJoin(topics, eq(topics.id, postTopics.topicId))
    .where(eq(postTopics.postId, postId))
    .orderBy(asc(topics.name));
}

export async function listTagsForPost(postId: string): Promise<TaxonomyTerm[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("tags", `post:${postId}`);
  return findTagsForPost(postId);
}

export async function listTopicsForPost(postId: string): Promise<TaxonomyTerm[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("topics", `post:${postId}`);
  return findTopicsForPost(postId);
}

export interface FeaturedTopic extends TaxonomyTerm {
  description: string | null;
}

export async function findFeaturedTopics(): Promise<FeaturedTopic[]> {
  return db
    .select({
      id: topics.id,
      name: topics.name,
      slug: topics.slug,
      description: topics.description,
    })
    .from(topics)
    .where(eq(topics.isFeatured, true))
    .orderBy(asc(topics.name));
}

export async function listFeaturedTopics(): Promise<FeaturedTopic[]> {
  "use cache";
  cacheLife("days");
  cacheTag("topics");
  return findFeaturedTopics();
}

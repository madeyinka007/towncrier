import Link from "next/link";
import type { TopicView } from "@/server/queries/taxonomy";
import { cn } from "@/lib/cn";

/** Hot topic cards (FR-010): name, post count and description, linking to the topic page. */
export function HotTopics({
  topics,
  layout = "grid",
}: {
  topics: TopicView[];
  layout?: "grid" | "stack";
}) {
  if (topics.length === 0) return null;
  return (
    <ul
      className={cn(
        "m-0 grid list-none gap-20 p-0",
        layout === "grid" ? "md:grid-cols-2 lg:grid-cols-3" : "gap-12",
      )}
    >
      {topics.map((topic) => (
        <li key={topic.id}>
          <Link
            href={`/topic/${topic.slug}`}
            className="group flex h-full flex-col gap-8 border border-border-nav bg-surface-soft px-20 py-20"
          >
            <span className="flex items-center justify-between gap-12">
              <span className="type-reply-title text-heading group-hover:text-accent">
                {topic.name}
              </span>
              <span className="type-category flex-none rounded-pill border border-border bg-surface px-8 py-2 text-accent">
                {topic.publicCount} {topic.publicCount === 1 ? "post" : "posts"}
              </span>
            </span>
            {topic.description ? (
              <span className="type-body text-body">{topic.description}</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

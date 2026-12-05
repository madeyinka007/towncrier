import Link from "next/link";
import type { NavCategory } from "@/server/queries/categories";
import type { PostSummary } from "@/server/queries/posts";
import { NewsletterForm } from "@/components/engagement/NewsletterForm";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { subscribeNewsletterAction } from "@/server/actions/newsletter-actions";
import { PostCard } from "./PostCard";

/** Article sidebar (FR-011): newsletter signup, recent news and the list of categories. */
export function ArticleSidebar({
  source,
  recent,
  categories,
}: {
  source: string;
  recent: PostSummary[];
  categories: NavCategory[];
}) {
  return (
    <>
      <div className="border border-hairline border-t-accent bg-surface-soft px-24 py-30">
        <NewsletterForm
          source={source}
          action={subscribeNewsletterAction}
          layout="stack"
          instance="article"
          heading="The Morning Bell"
          description="One short email every weekday morning with the stories that matter."
        />
      </div>
      {recent.length ? (
        <section aria-labelledby="recent-heading">
          <SectionHeading id="recent-heading">Recent news</SectionHeading>
          <div className="flex flex-col gap-16">
            {recent.map((post) => (
              <PostCard key={post.id} post={post} variant="list" />
            ))}
          </div>
        </section>
      ) : null}
      {categories.length ? (
        <section aria-labelledby="categories-heading">
          <SectionHeading id="categories-heading">Categories</SectionHeading>
          <ul className="m-0 list-none p-0">
            {categories.map((category) => (
              <li key={category.id} className="border-b border-border-light last:border-b-0">
                <Link
                  href={`/category/${category.slug}`}
                  className="type-label flex min-h-touch items-center text-heading hover:text-accent"
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

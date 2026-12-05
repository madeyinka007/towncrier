import type { Metadata } from "next";
import Link from "next/link";
import { PostCard } from "@/components/article/PostCard";
import { Pagination } from "@/components/ui/Pagination";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { firstParam, pageParam } from "@/lib/params";
import { toggleFollowAction } from "@/server/actions/reader-actions";
import { listFollowingFeed, listFollows } from "@/server/queries/follows";
import { requireReader } from "../require-reader";

export const metadata: Metadata = { title: "Following" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const PAGE_SIZE = 12;

function Unfollow({ type, id, name }: { type: "topic" | "author"; id: string; name: string }) {
  return (
    <form action={toggleFollowAction} className="inline">
      <input type="hidden" name="targetType" value={type} />
      <input type="hidden" name="targetId" value={id} />
      <input type="hidden" name="mode" value="off" />
      <input type="hidden" name="next" value="/account/following" />
      <button
        type="submit"
        className="type-small cursor-pointer border-0 bg-transparent p-0 text-accent underline"
      >
        Unfollow {name}
      </button>
    </form>
  );
}

/** Followed topics and authors, then the Following feed (FR-028). */
export default async function FollowingPage({ searchParams }: Props) {
  const reader = await requireReader("/account/following");
  const page = pageParam.catch(1).parse(firstParam((await searchParams).page));
  const [followed, feed] = await Promise.all([
    listFollows(reader.id),
    listFollowingFeed(reader.id, page, PAGE_SIZE),
  ]);
  const href = (p: number) => (p === 1 ? "/account/following" : `/account/following?page=${p}`);
  const nothing = followed.topics.length === 0 && followed.authors.length === 0;
  return (
    <div className="flex flex-col gap-30">
      <h1 className="type-article-title m-0 text-heading">Following</h1>
      {nothing ? (
        <p className="type-body-lg m-0 text-body">
          You aren&apos;t following anything yet. Use “Follow” on a topic or reporter page.
        </p>
      ) : (
        <section aria-labelledby="followed-heading">
          <SectionHeading id="followed-heading">Topics and reporters</SectionHeading>
          <ul className="m-0 flex list-none flex-col gap-8 p-0">
            {followed.topics.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-12">
                <Link
                  href={`/topic/${t.slug}`}
                  className="type-post-title-sm text-heading hover:text-accent"
                >
                  {t.name}
                </Link>
                <Unfollow type="topic" id={t.id} name={t.name} />
              </li>
            ))}
            {followed.authors.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-12">
                <Link
                  href={`/author/${a.slug}`}
                  className="type-post-title-sm text-heading hover:text-accent"
                >
                  {a.name}
                </Link>
                <Unfollow type="author" id={a.id} name={a.name} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {feed.items.length ? (
        <section aria-labelledby="feed-heading">
          <SectionHeading id="feed-heading">Your feed</SectionHeading>
          <div className="flex flex-col gap-30">
            {feed.items.map((post) => (
              <PostCard key={post.id} post={post} variant="row" headingLevel="h3" />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(feed.total / PAGE_SIZE))}
            hrefFor={href}
            label="Feed pages"
          />
        </section>
      ) : null}
    </div>
  );
}

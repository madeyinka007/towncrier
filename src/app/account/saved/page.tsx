import type { Metadata } from "next";
import { PostCard } from "@/components/article/PostCard";
import { Pagination } from "@/components/ui/Pagination";
import { firstParam, pageParam } from "@/lib/params";
import { toggleSaveAction } from "@/server/actions/reader-actions";
import { listSaved } from "@/server/queries/saved";
import { requireReader } from "../require-reader";

export const metadata: Metadata = { title: "Saved articles" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const PAGE_SIZE = 12;

/** Saved articles (FR-027): newest save first; unpublished posts are hidden. */
export default async function SavedPage({ searchParams }: Props) {
  const reader = await requireReader("/account/saved");
  const page = pageParam.catch(1).parse(firstParam((await searchParams).page));
  const { items, total } = await listSaved(reader.id, page, PAGE_SIZE);
  const href = (p: number) => (p === 1 ? "/account/saved" : `/account/saved?page=${p}`);
  return (
    <section aria-labelledby="saved-heading" className="flex flex-col gap-30">
      <h1 id="saved-heading" className="type-article-title m-0 text-heading">
        Saved articles
      </h1>
      {items.length === 0 ? (
        <p className="type-body-lg m-0 text-body">
          Nothing saved yet. Use “Save article” on any story.
        </p>
      ) : (
        items.map((post) => (
          <div key={post.id} className="flex flex-col gap-8">
            <PostCard post={post} variant="row" headingLevel="h2" />
            <form action={toggleSaveAction}>
              <input type="hidden" name="postId" value={post.id} />
              <input type="hidden" name="mode" value="off" />
              <input type="hidden" name="next" value={href(page)} />
              <button
                type="submit"
                className="type-small cursor-pointer border-0 bg-transparent p-0 text-accent underline"
              >
                Remove “{post.title}” from saved
              </button>
            </form>
          </div>
        ))
      )}
      <Pagination
        page={page}
        totalPages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        hrefFor={href}
        label="Saved pages"
      />
    </section>
  );
}

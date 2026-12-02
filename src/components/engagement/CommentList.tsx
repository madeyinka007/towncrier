import Link from "next/link";
import { formatLongDate, toIsoString } from "@/lib/dates";
import type { PublicComment } from "@/server/queries/comments";

interface CommentListProps {
  comments: PublicComment[];
  total: number;
  page: number;
  pageSize: number;
  basePath: string;
}

/**
 * Approved comments, oldest first (constitution §8.5). Rendered as plain text: React escapes
 * everything, line breaks are preserved with CSS, and URLs are never linked.
 */
export function CommentList({ comments, total, page, pageSize, basePath }: CommentListProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-16">
      <h2 id="comments-heading" className="type-section-title m-0 text-heading">
        {total === 0
          ? "Comments"
          : `${total.toLocaleString("en-US")} ${total === 1 ? "Comment" : "Comments"}`}
      </h2>
      {comments.length === 0 ? (
        <p className="type-body m-0 text-body">No comments yet.</p>
      ) : (
        <ol className="m-0 flex list-none flex-col p-0">
          {comments.map((c) => (
            <li key={c.id} className="border-b border-border-light py-16">
              <p className="type-meta m-0 mb-6 text-meta">
                <span className="type-meta-author text-heading">{c.authorName}</span>{" "}
                <time dateTime={toIsoString(c.createdAt)}>{formatLongDate(c.createdAt)}</time>
              </p>
              <p className="type-body m-0 whitespace-pre-line break-words text-body">{c.body}</p>
            </li>
          ))}
        </ol>
      )}
      {totalPages > 1 ? (
        <nav aria-label="Comment pages" className="flex items-center gap-16 type-small">
          {page > 1 ? (
            <Link
              href={
                page === 2
                  ? `${basePath}#comments-heading`
                  : `${basePath}?comments=${page - 1}#comments-heading`
              }
              className="inline-flex min-h-touch items-center text-accent underline"
            >
              Earlier comments
            </Link>
          ) : null}
          <span className="text-meta">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={`${basePath}?comments=${page + 1}#comments-heading`}
              className="inline-flex min-h-touch items-center text-accent underline"
            >
              Later comments
            </Link>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}

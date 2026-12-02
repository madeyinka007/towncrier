import { Icon } from "@/components/ui/icons/Icon";
import { formatLongDate, toIsoString } from "@/lib/dates";
import { readingMinutes } from "@/lib/reading-time";
import { cn } from "@/lib/cn";

interface PostMetaProps {
  authorName?: string;
  publishedAt: Date | string | null;
  wordCount?: number;
  viewCount?: number;
  commentCount?: number;
  /** Adds id="byline" so the NewsArticle author URL resolves (article page only). */
  bylineAnchor?: boolean;
  tone?: "default" | "on-dark";
  className?: string;
}

/** Byline row (Locapitol PostMeta): "By {Author}", clock + date, reading time and counts. */
export function PostMeta({
  authorName,
  publishedAt,
  wordCount,
  viewCount,
  commentCount,
  bylineAnchor = false,
  tone = "default",
  className,
}: PostMetaProps) {
  const iconClass = tone === "on-dark" ? "text-on-dark" : "text-accent";
  return (
    <div
      className={cn(
        "type-meta flex flex-wrap items-center gap-x-8 gap-y-2",
        tone === "on-dark" ? "text-on-dark" : "text-meta",
        className,
      )}
    >
      {authorName ? (
        <span id={bylineAnchor ? "byline" : undefined}>
          By{" "}
          <span
            className={cn("type-meta-author", tone === "on-dark" ? "text-on-dark" : "text-accent")}
          >
            {authorName}
          </span>
        </span>
      ) : null}
      {publishedAt ? (
        <span className="inline-flex items-center gap-2">
          <Icon name="clock-o" className={iconClass} />
          <time dateTime={toIsoString(publishedAt)}>{formatLongDate(publishedAt)}</time>
        </span>
      ) : null}
      {wordCount !== undefined ? <span>{readingMinutes(wordCount)} min read</span> : null}
      {viewCount !== undefined ? (
        <span className="inline-flex items-center gap-2">
          <Icon name="eye" className={iconClass} />
          {viewCount.toLocaleString("en-US")} {viewCount === 1 ? "view" : "views"}
        </span>
      ) : null}
      {commentCount !== undefined ? (
        <span className="inline-flex items-center gap-2">
          <Icon name="comment-o" className={iconClass} />
          {commentCount.toLocaleString("en-US")} {commentCount === 1 ? "comment" : "comments"}
        </span>
      ) : null}
    </div>
  );
}

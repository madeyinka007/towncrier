"use client"; // Needs click handling and optimistic state for the like toggle (§8.3).

import { useOptimistic, useState, useTransition } from "react";
import { SvgGlyph } from "@/components/ui/icons/SvgGlyph";
import { heart, heartO } from "@/components/ui/icons/glyphs";
import { track } from "@/lib/analytics";
import type { ActionResult } from "@/lib/result";
import { cn } from "@/lib/cn";

type LikeState = { liked: boolean; count: number };
type LikeAction = (input: {
  postId: string;
  liked: boolean;
}) => Promise<ActionResult<{ liked: boolean; likeCount: number }>>;

interface LikeButtonProps {
  postId: string;
  slug: string;
  initialLiked: boolean;
  initialCount: number;
  action: LikeAction;
}

/**
 * Optimistic like toggle that reconciles with the server result and reverts on error, with the
 * reason announced politely (contracts/server-actions.md). 44×44 touch target.
 */
export function LikeButton({ postId, slug, initialLiked, initialCount, action }: LikeButtonProps) {
  const [state, setState] = useState<LikeState>({ liked: initialLiked, count: initialCount });
  const [optimistic, setOptimistic] = useOptimistic(state);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !optimistic.liked;
    setMessage("");
    startTransition(async () => {
      setOptimistic({ liked: next, count: Math.max(0, optimistic.count + (next ? 1 : -1)) });
      const result = await action({ postId, liked: next });
      if (result.ok) {
        setState({ liked: result.data.liked, count: result.data.likeCount });
        if (result.data.liked) track("article_like", { post_slug: slug });
      } else {
        setMessage(result.error.message);
      }
    });
  };

  return (
    <div className="flex items-center gap-12">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={optimistic.liked}
        aria-busy={pending || undefined}
        className={cn(
          "type-button inline-flex min-h-touch min-w-touch cursor-pointer items-center justify-center gap-8 border px-16 transition-colors duration-base",
          optimistic.liked
            ? "border-accent bg-accent text-on-accent hover:shadow-press"
            : "border-border bg-surface text-heading hover:border-accent hover:text-accent",
        )}
      >
        <SvgGlyph glyph={optimistic.liked ? heart : heartO} />
        {/* Accessible name = visible text + unit, e.g. "Like 4 likes" (WCAG 2.5.3 label in name). */}
        <span>{optimistic.liked ? "Liked" : "Like"}</span>{" "}
        <span>{optimistic.count.toLocaleString("en-US")}</span>{" "}
        <span className="sr-only">{optimistic.count === 1 ? "like" : "likes"}</span>
      </button>
      <p aria-live="polite" role="status" className="type-small m-0 text-heading">
        {message}
      </p>
    </div>
  );
}

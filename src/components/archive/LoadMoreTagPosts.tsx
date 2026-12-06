"use client"; // Appends the next page in place and moves focus to it; the link works without JS.

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { LoadMoreResult } from "@/server/actions/listing-actions";

type Action = (slug: string, sort: string, page: number) => Promise<LoadMoreResult>;

/**
 * Tag page "Load more" (FR-018, research.md R-30). Renders a real link to the next page; with
 * JavaScript it fetches server-rendered cards through `action`, appends them and focuses the
 * first new batch so keyboard and screen-reader users continue from there.
 */
export function LoadMoreTagPosts({
  slug,
  sort,
  nextPage,
  nextHref,
  shown,
  total,
  pageSize,
  action,
}: {
  slug: string;
  sort: string;
  nextPage: number | null;
  nextHref: string | null;
  shown: number;
  total: number;
  pageSize: number;
  action: Action;
}) {
  const [batches, setBatches] = useState<ReactNode[]>([]);
  const [next, setNext] = useState(nextPage);
  const [href, setHref] = useState(nextHref);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const lastBatch = useRef<HTMLDivElement>(null);

  // Focus the newest batch once React has rendered it.
  useEffect(() => {
    if (batches.length > 0) lastBatch.current?.focus();
  }, [batches.length]);

  const load = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (next === null) return;
    event.preventDefault();
    startTransition(async () => {
      const result = await action(slug, sort, next);
      if (!result.ok) {
        setMessage(
          result.code === "RATE_LIMITED" ? "Please try again shortly." : "No more stories.",
        );
        return;
      }
      setBatches((b) => [...b, result.items]);
      setNext(result.nextPage);
      setHref(
        result.nextPage ? (href?.replace(/page=\d+/, `page=${result.nextPage}`) ?? null) : null,
      );
      setMessage("More stories loaded.");
    });
  };

  return (
    <>
      {batches.map((items, index) => (
        <div
          key={index}
          ref={index === batches.length - 1 ? lastBatch : undefined}
          tabIndex={-1}
          aria-label={`More stories, batch ${index + 1}`}
          role="group"
          className="mt-40 grid gap-x-30 gap-y-40 outline-none md:grid-cols-2 lg:grid-cols-3"
        >
          {items}
        </div>
      ))}
      <p className="type-small mt-30 mb-0 text-center text-body">
        Showing {Math.min(total, shown + batches.length * pageSize)} of {total} posts
      </p>
      <p role="status" className="sr-only">
        {message}
      </p>
      {href && next !== null ? (
        <div className="mt-40 flex justify-center border-t border-border-light pt-30">
          <a
            href={href}
            onClick={load}
            aria-disabled={pending || undefined}
            className="type-button inline-flex h-button items-center border border-heading bg-surface px-30 text-heading transition-colors duration-base hover:bg-heading hover:text-on-dark"
          >
            {pending ? "Loading…" : "Load more"}
          </a>
        </div>
      ) : null}
    </>
  );
}

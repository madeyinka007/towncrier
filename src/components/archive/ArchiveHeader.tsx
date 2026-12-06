import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { cn } from "@/lib/cn";

/**
 * Header for topic, tag and author pages (feature 002 design; constitution §5.5 ArchiveHeader):
 * breadcrumb, eyebrow, title, description, a meta row and optional action and aside columns.
 * `soft` is the tag page's pale band.
 */
export function ArchiveHeader({
  crumbs,
  eyebrow,
  title,
  description,
  meta,
  actions,
  aside,
  lead,
  tone = "plain",
  children,
}: {
  crumbs: Crumb[];
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: string | null;
  meta?: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
  /** Shown before the text column (the author's avatar). */
  lead?: ReactNode;
  tone?: "plain" | "soft";
  /** Extra full-width row under the header (related tags). */
  children?: ReactNode;
}) {
  return (
    <header
      className={cn(
        "border-b",
        // On the soft band the meta grey falls below 4.5:1, so every meta-grey child uses body text.
        tone === "soft"
          ? "border-border-nav bg-surface-soft [&_.text-meta]:text-body"
          : "border-border-light",
      )}
    >
      <Container className="py-30 lg:py-40">
        {/* The meta grey is below 4.5:1 on the soft band, so it switches to body text there. */}
        <Breadcrumbs items={crumbs} colour={tone === "soft" ? "text-body" : undefined} />
        <div
          className={cn(
            "grid items-end gap-30",
            lead && aside
              ? "lg:grid-cols-[var(--size-avatar-lg)_minmax(0,1fr)_minmax(0,300px)] lg:items-center"
              : aside
                ? "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
                : null,
          )}
        >
          {lead}
          <div className="flex flex-col gap-14">
            {eyebrow ? <span className="type-caption text-accent">{eyebrow}</span> : null}
            <h1 className="type-article-title m-0 text-heading">{title}</h1>
            {description ? (
              <p className="type-body-lg m-0 max-w-[600px] text-body">{description}</p>
            ) : null}
            {meta ? (
              <div className="type-meta flex flex-wrap items-center gap-8 text-meta">{meta}</div>
            ) : null}
            {actions ? <div className="flex flex-wrap items-center gap-12">{actions}</div> : null}
          </div>
          {aside}
        </div>
        {children}
      </Container>
    </header>
  );
}

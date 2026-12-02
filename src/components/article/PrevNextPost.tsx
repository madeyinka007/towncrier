import Link from "next/link";

interface Neighbor {
  slug: string;
  title: string;
}

/** Previous / next article links at the foot of a post (Locapitol PrevNextPost). */
export function PrevNextPost({
  previous,
  next,
}: {
  previous: Neighbor | null;
  next: Neighbor | null;
}) {
  if (!previous && !next) return null;
  const item = (label: string, post: Neighbor, align: "left" | "right") => (
    <Link
      href={`/article/${post.slug}`}
      className="group block"
      rel={label === "Previous" ? "prev" : "next"}
    >
      <span className={`type-caption block text-meta ${align === "right" ? "md:text-right" : ""}`}>
        {label} article
      </span>
      <span className="type-post-title-sm mt-6 block border-l-6 border-border-light pl-16 text-heading transition-colors duration-slow group-hover:border-accent">
        {post.title}
      </span>
    </Link>
  );
  return (
    <nav
      aria-label="More articles"
      className="grid gap-20 border-y border-border-light py-16 md:grid-cols-2 md:gap-30"
    >
      <div>{previous ? item("Previous", previous, "left") : null}</div>
      <div>{next ? item("Next", next, "right") : null}</div>
    </nav>
  );
}

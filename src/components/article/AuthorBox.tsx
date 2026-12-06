import Link from "next/link";
import { AuthorAvatar } from "./AuthorAvatar";

/** "Written by" box under an article, linking to the author page (FR-011, US2 scenario 3). */
export function AuthorBox({
  name,
  slug,
  bio,
  avatarPublicId,
}: {
  name: string;
  slug: string;
  bio: string | null;
  avatarPublicId: string | null;
}) {
  const first = name.split(/\s+/)[0] ?? name;
  return (
    <section
      aria-label="About the author"
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-20 border border-hairline bg-surface-soft p-24"
    >
      <AuthorAvatar name={name} publicId={avatarPublicId} size="md" />
      <div className="flex flex-col gap-8">
        <span className="type-caption text-body">Written by</span>
        <span className="type-reply-title text-heading">{name}</span>
        {bio ? <p className="type-body m-0 text-body">{bio}</p> : null}
        <Link
          href={`/author/${slug}`}
          className="type-label font-semibold text-accent hover:underline"
        >
          More from {first} →
        </Link>
      </div>
    </section>
  );
}

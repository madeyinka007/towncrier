import { CategoryTag } from "@/components/ui/CategoryTag";

interface Term {
  id: string;
  name: string;
  slug: string;
}

/** Tag and topic pills under an article, linking to their pages (constitution §8.7 v2, FR-017). */
export function TagList({ tags, topics }: { tags: Term[]; topics: Term[] }) {
  if (tags.length === 0 && topics.length === 0) return null;
  return (
    <div className="flex flex-col gap-12">
      {topics.length ? (
        <div className="flex flex-wrap items-center gap-8">
          <span className="type-caption text-meta">Topics</span>
          <ul className="m-0 flex list-none flex-wrap gap-8 p-0">
            {topics.map((t) => (
              <li key={t.id}>
                <CategoryTag href={`/topic/${t.slug}`}>{t.name}</CategoryTag>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {tags.length ? (
        <div className="flex flex-wrap items-center gap-8">
          <span className="type-caption text-meta">Tags</span>
          <ul className="m-0 flex list-none flex-wrap gap-8 p-0">
            {tags.map((t) => (
              <li key={t.id}>
                <CategoryTag href={`/tag/${t.slug}`}>{t.name}</CategoryTag>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

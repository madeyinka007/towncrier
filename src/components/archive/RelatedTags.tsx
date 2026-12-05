import { Chip } from "@/components/ui/Chip";
import type { TaxonomyTerm } from "@/server/queries/taxonomy";

/** Related tags row on tag pages (FR-018): tags most often used on the same stories. */
export function RelatedTags({ tags }: { tags: TaxonomyTerm[] }) {
  if (tags.length === 0) return null;
  return (
    <div className="mt-24 flex flex-wrap items-center gap-8 border-t border-border-nav pt-20">
      <span id="related-tags-label" className="type-caption mr-6 text-heading">
        Related tags
      </span>
      <ul aria-labelledby="related-tags-label" className="m-0 flex list-none flex-wrap gap-8 p-0">
        {tags.map((tag) => (
          <li key={tag.id}>
            <Chip href={`/tag/${tag.slug}`}>{tag.name}</Chip>
          </li>
        ))}
      </ul>
    </div>
  );
}

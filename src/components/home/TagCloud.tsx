import { Chip } from "@/components/ui/Chip";
import type { TaxonomyTerm } from "@/server/queries/taxonomy";

/** Tag pills linking to tag pages (FR-010, FR-017). */
export function TagCloud({ tags, label = "Tags" }: { tags: TaxonomyTerm[]; label?: string }) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-wrap gap-8 p-0">
      {tags.map((tag) => (
        <li key={tag.id}>
          <Chip href={`/tag/${tag.slug}`}>{tag.name}</Chip>
        </li>
      ))}
    </ul>
  );
}

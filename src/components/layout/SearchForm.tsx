import { Button } from "@/components/ui/Button";

/**
 * Plain GET search form — works without JavaScript and yields shareable URLs (§8.1). With a
 * `category` it searches only that category (category page sidebar, feature 002 FR-014).
 */
export function SearchForm({
  defaultValue = "",
  category,
  id = "site-search",
}: {
  defaultValue?: string;
  category?: { slug: string; name: string };
  id?: string;
}) {
  const label = category ? `Search ${category.name}` : "Search articles";
  return (
    <form action="/search" method="get" role="search" className="flex w-full items-end gap-8">
      {category ? <input type="hidden" name="category" value={category.slug} /> : null}
      <div className="flex-1">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <input
          id={id}
          name="q"
          type="search"
          defaultValue={defaultValue}
          maxLength={100}
          placeholder={label}
          className="type-input h-button w-full rounded-none border border-border bg-surface px-14 text-body outline-none transition-colors duration-base placeholder:text-meta focus:border-accent"
        />
      </div>
      <Button type="submit">Search</Button>
    </form>
  );
}

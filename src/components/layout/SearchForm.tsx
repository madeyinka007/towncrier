import { Button } from "@/components/ui/Button";

/** Plain GET search form — works without JavaScript and yields shareable URLs (§8.1). */
export function SearchForm({ defaultValue = "" }: { defaultValue?: string }) {
  return (
    <form action="/search" method="get" role="search" className="flex w-full items-end gap-8">
      <div className="flex-1">
        <label htmlFor="site-search" className="sr-only">
          Search articles
        </label>
        <input
          id="site-search"
          name="q"
          type="search"
          defaultValue={defaultValue}
          maxLength={100}
          placeholder="Search articles"
          className="type-input h-button w-full rounded-none border border-border bg-surface px-14 text-body outline-none transition-colors duration-base placeholder:text-meta focus:border-accent"
        />
      </div>
      <Button type="submit">Search</Button>
    </form>
  );
}

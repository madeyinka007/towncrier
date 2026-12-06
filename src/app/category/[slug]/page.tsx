import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { HeroTile } from "@/components/article/HeroTile";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { SortControl } from "@/components/archive/SortControl";
import { TipPanel } from "@/components/engagement/TipPanel";
import { MostReadList } from "@/components/home/MostReadList";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { SearchForm } from "@/components/layout/SearchForm";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { Pagination } from "@/components/ui/Pagination";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { firstParam, pageParam, slugParam } from "@/lib/params";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata, firstNonEmpty } from "@/lib/seo/metadata";
import type { TipNotice } from "@/server/actions/tip-actions";
import { getCategoryBySlug } from "@/server/queries/categories";
import {
  getCategoryPostCount,
  listCategoryPage,
  listNewestInCategory,
  listTrendingWithin,
} from "@/server/queries/posts";
import {
  listingCanonical,
  listingHref,
  listingNoindex,
  parseSort,
  totalPages,
} from "@/server/services/listing";
import { PAGE_SIZES } from "@/server/services/page-sizes";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TIP_NOTICES: TipNotice[] = ["sent", "invalid", "rate-limited", "error"];

/** Validates params, applies §9.2 (page 1 → 308, out of range → 404). The proxy gate does the same first. */
async function resolve(props: Props) {
  const [{ slug }, search] = await Promise.all([props.params, props.searchParams]);
  const parsedSlug = slugParam.safeParse(slug);
  const rawPage = firstParam(search.page);
  const parsedPage = pageParam.safeParse(rawPage);
  if (!parsedSlug.success || !parsedPage.success) notFound();
  const sort = parseSort(search.sort);
  const path = `/category/${parsedSlug.data}`;
  if (rawPage === "1") permanentRedirect(listingHref(path, { sort }));
  const category = await getCategoryBySlug(parsedSlug.data);
  if (!category) notFound();
  const total = await getCategoryPostCount(category.id);
  const pages = totalPages(total, PAGE_SIZES.category);
  if (parsedPage.data > pages) notFound();
  return { category, page: parsedPage.data, pages, sort, path, search };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { category, page, sort, path } = await resolve(props);
  const base = firstNonEmpty(category.seoTitle, category.name);
  const state = { sort, page };
  return buildPageMetadata({
    title: page > 1 ? `${base} — Page ${page}` : base,
    description: firstNonEmpty(
      category.seoDescription,
      category.description,
      `${category.name} news and analysis.`,
    ),
    path: listingCanonical(path, state),
    canonical: page === 1 && !listingNoindex(state) ? category.canonicalUrl : null,
    imagePublicId: category.ogImagePublicId,
    noindex: listingNoindex(state),
  });
}

/** Category page (FR-014, FR-015): top tiles, sortable "Latest in", search, Most read, tip panel. */
export default async function CategoryPage(props: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const { category, page, pages, sort, path, search } = await resolve(props);
  const [posts, tiles, mostRead, nonce] = await Promise.all([
    listCategoryPage(category.id, sort, page, PAGE_SIZES.category),
    listNewestInCategory(category.id, 3),
    listTrendingWithin({ categoryId: category.id }, 5),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const [bigTile, ...smallTiles] = page === 1 && sort === "newest" ? tiles : [];
  const tipNotice = TIP_NOTICES.find((n) => n === firstParam(search.tip));

  return (
    <>
      <Container className="py-30">
        <JsonLd
          nonce={nonce}
          data={breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: category.name, path },
          ])}
        />
        <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: category.name }]} />
        <header className="flex flex-col gap-8 pb-30">
          <h1 className="type-article-title m-0 text-heading">
            {category.name}
            {page > 1 ? <span className="sr-only">{`, page ${page}`}</span> : null}
          </h1>
          {category.description ? (
            <p className="type-body-lg m-0 max-w-[600px] text-body">{category.description}</p>
          ) : null}
        </header>
        {bigTile ? (
          <section aria-label={`Top ${category.name} stories`} className="mb-40">
            <ul className="m-0 grid list-none gap-8 p-0 md:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <li className="md:col-span-2 lg:col-span-1">
                <HeroTile post={bigTile} priority headingLevel="h2" />
              </li>
              {smallTiles.map((post) => (
                // Phones show only the lead tile, so the page's one preloaded image is its LCP.
                <li key={post.id} className="hidden md:block">
                  <HeroTile post={post} size="small" headingLevel="h2" className="h-full" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <SidebarLayout
          sidebar={
            <>
              <SearchForm
                id="category-search"
                category={{ slug: category.slug, name: category.name }}
              />
              {mostRead.length ? (
                <section aria-labelledby="category-most-read">
                  <SectionHeading id="category-most-read">
                    Most read in {category.name}
                  </SectionHeading>
                  <MostReadList posts={mostRead} />
                </section>
              ) : null}
              <TipPanel variant="category" name={category.name} source={path} notice={tipNotice} />
            </>
          }
        >
          <section aria-labelledby="category-latest">
            <SectionHeading
              id="category-latest"
              action={<SortControl path={path} current={sort} label="Sort" />}
            >
              Latest in {category.name}
            </SectionHeading>
            {posts.length ? (
              <div className="flex flex-col gap-30">
                {posts.map((post, index) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    variant="row"
                    headingLevel="h3"
                    showComments
                    priority={!bigTile && index === 0}
                  />
                ))}
              </div>
            ) : (
              <p className="type-body-lg m-0 text-body">No articles in {category.name} yet.</p>
            )}
            <Pagination
              page={page}
              totalPages={pages}
              hrefFor={(p) => listingHref(path, { sort, page: p })}
              label={`${category.name} pages`}
            />
          </section>
        </SidebarLayout>
      </Container>
    </>
  );
}

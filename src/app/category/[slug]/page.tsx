import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { TrendingList } from "@/components/article/TrendingList";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { Pagination } from "@/components/ui/Pagination";
import { NewsletterForm } from "@/components/engagement/NewsletterForm";
import {
  subscribeNewsletterAction,
  type NewsletterNotice,
} from "@/server/actions/newsletter-actions";
import { firstParam, pageParam, slugParam } from "@/lib/params";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata, firstNonEmpty } from "@/lib/seo/metadata";
import { getCategoryBySlug } from "@/server/queries/categories";
import {
  getCategoryPostCount,
  listPostsByCategory,
  listTrendingPosts,
  PAGE_SIZE,
} from "@/server/queries/posts";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const hrefFor = (slug: string) => (page: number) =>
  page === 1 ? `/category/${slug}` : `/category/${slug}?page=${page}`;

/** Validates params, applies §9.2 (page 1 → 308, out of range → 404). The proxy gate does the same first. */
async function resolve(props: Props) {
  const [{ slug }, search] = await Promise.all([props.params, props.searchParams]);
  const parsedSlug = slugParam.safeParse(slug);
  const rawPage = firstParam(search.page);
  const parsedPage = pageParam.safeParse(rawPage);
  if (!parsedSlug.success || !parsedPage.success) notFound();
  if (rawPage === "1") permanentRedirect(`/category/${parsedSlug.data}`);
  const category = await getCategoryBySlug(parsedSlug.data);
  if (!category) notFound();
  const total = await getCategoryPostCount(category.id);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (parsedPage.data > totalPages) notFound();
  return { category, page: parsedPage.data, totalPages };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { category, page } = await resolve(props);
  const base = firstNonEmpty(category.seoTitle, category.name);
  const path = hrefFor(category.slug)(page);
  return buildPageMetadata({
    title: page > 1 ? `${base} — Page ${page}` : base,
    description: firstNonEmpty(
      category.seoDescription,
      category.description,
      `${category.name} news and analysis.`,
    ),
    path,
    canonical: page === 1 ? category.canonicalUrl : null,
    imagePublicId: category.ogImagePublicId,
  });
}

export default async function CategoryPage(props: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const [{ category, page, totalPages }, search] = await Promise.all([
    resolve(props),
    props.searchParams,
  ]);
  const [posts, trending, nonce] = await Promise.all([
    listPostsByCategory(category.id, page),
    listTrendingPosts(5),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const path = `/category/${category.slug}`;

  return (
    <Container className="py-30">
      <JsonLd
        nonce={nonce}
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: category.name, path },
        ])}
      />
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: category.name }]} />
      <header className="mb-30 flex flex-col gap-8 border-b-2 border-hairline pb-20">
        <h1 className="type-article-title m-0 text-heading">
          {category.name}
          {page > 1 ? <span className="sr-only">{`, page ${page}`}</span> : null}
        </h1>
        {category.description ? (
          <p className="type-body-lg m-0 text-body">{category.description}</p>
        ) : null}
      </header>
      <SidebarLayout
        sidebar={
          <>
            <TrendingList posts={trending} />
            <div id="newsletter">
              <NewsletterForm
                source={path}
                action={subscribeNewsletterAction}
                layout="stack"
                notice={(
                  ["subscribed", "invalid", "rate-limited", "error"] as NewsletterNotice[]
                ).find((n) => n === firstParam(search.newsletter))}
              />
            </div>
          </>
        }
      >
        {posts.length ? (
          <div className="grid gap-30 md:grid-cols-2">
            {posts.map((post, index) => (
              <PostCard
                key={post.id}
                post={post}
                headingLevel="h2"
                priority={page === 1 && index === 0}
              />
            ))}
          </div>
        ) : (
          <p className="type-body-lg m-0 text-body">No articles in {category.name} yet.</p>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefFor={hrefFor(category.slug)}
          label={`${category.name} pages`}
        />
      </SidebarLayout>
    </Container>
  );
}

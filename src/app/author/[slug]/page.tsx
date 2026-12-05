import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArchiveHeader } from "@/components/archive/ArchiveHeader";
import { AuthorAvatar } from "@/components/article/AuthorAvatar";
import { JsonLd } from "@/components/article/JsonLd";
import { PostCard } from "@/components/article/PostCard";
import { FollowButton } from "@/components/engagement/FollowButton";
import { NewsletterForm } from "@/components/engagement/NewsletterForm";
import { TipPanel } from "@/components/engagement/TipPanel";
import { MostReadList } from "@/components/home/MostReadList";
import { Container } from "@/components/layout/Container";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { CategoryTag } from "@/components/ui/CategoryTag";
import { Chip } from "@/components/ui/Chip";
import { Pagination } from "@/components/ui/Pagination";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { avatarUrl } from "@/lib/cloudinary-loader";
import { firstParam, pageParam, slugParam } from "@/lib/params";
import { breadcrumbJsonLd, profilePageJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata, firstNonEmpty } from "@/lib/seo/metadata";
import type { TipNotice } from "@/server/actions/tip-actions";
import { subscribeNewsletterAction } from "@/server/actions/newsletter-actions";
import {
  getAuthorBySlug,
  listAuthorCategories,
  listOtherReporters,
} from "@/server/queries/authors";
import { listAuthorPage, listTrendingWithin } from "@/server/queries/posts";
import {
  listingCanonical,
  listingHref,
  listingNoindex,
  parseFilterSlug,
  totalPages,
} from "@/server/services/listing";
import { PAGE_SIZES } from "@/server/services/page-sizes";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TIP_NOTICES: TipNotice[] = ["sent", "invalid", "rate-limited", "error"];
const firstName = (name: string) => name.split(/\s+/)[0] ?? name;

/** Unknown authors or authors with no public posts are 404 (research R-29); the proxy decides first. */
async function resolve(props: Props) {
  const [{ slug }, search] = await Promise.all([props.params, props.searchParams]);
  const parsedSlug = slugParam.safeParse(slug);
  const rawPage = firstParam(search.page);
  const parsedPage = pageParam.safeParse(rawPage);
  if (!parsedSlug.success || !parsedPage.success) notFound();
  const path = `/author/${parsedSlug.data}`;
  const author = await getAuthorBySlug(parsedSlug.data);
  if (!author) notFound();
  const covered = await listAuthorCategories(author.id);
  // Unknown category filters are ignored; the canonical tag points at the unfiltered page.
  const filterSlug = parseFilterSlug(search.category);
  const filterCategory = covered.find((c) => c.slug === filterSlug) ?? null;
  const filter = { category: filterCategory?.slug ?? null };
  if (rawPage === "1") permanentRedirect(listingHref(path, { filter }));
  const total = filterCategory ? filterCategory.publicCount : author.publicCount;
  const pages = totalPages(total, PAGE_SIZES.author);
  if (parsedPage.data > pages) notFound();
  return { author, covered, filterCategory, filter, page: parsedPage.data, pages, path, search };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { author, page, filter, path } = await resolve(props);
  const state = { page, filter };
  return buildPageMetadata({
    title: page > 1 ? `${author.name} — Page ${page}` : author.name,
    description: firstNonEmpty(
      author.bio,
      `Stories by ${author.name}, ${author.role ?? "Towncrier"}.`,
    ),
    path: listingCanonical(path, state),
    imagePublicId: author.avatarPublicId,
    noindex: listingNoindex(state),
  });
}

/** Author page (FR-019): profile, latest story, filterable articles, most read, reporters, tips. */
export default async function AuthorPage(props: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const { author, covered, filterCategory, filter, page, pages, path, search } =
    await resolve(props);
  const [{ items: posts }, mostRead, reporters, nonce] = await Promise.all([
    listAuthorPage(author.id, filterCategory?.id ?? null, page, PAGE_SIZES.author),
    listTrendingWithin({ authorId: author.id }, 4),
    listOtherReporters(author.id),
    headers().then((h) => h.get("x-nonce") ?? undefined),
  ]);
  const first = firstName(author.name);
  const showLatest = page === 1 && !filterCategory;
  const [latest, ...rest] = showLatest ? posts : [];
  const listed = showLatest ? rest : posts;
  const tipNotice = TIP_NOTICES.find((n) => n === firstParam(search.tip));

  return (
    <>
      <JsonLd
        nonce={nonce}
        data={[
          profilePageJsonLd({
            name: author.name,
            path,
            role: author.role,
            bio: author.bio,
            imageUrl: author.avatarPublicId ? avatarUrl(author.avatarPublicId) : null,
          }),
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: author.name, path },
          ]),
        ]}
      />
      <ArchiveHeader
        crumbs={[{ name: "Home", href: "/" }, { name: author.name }]}
        lead={<AuthorAvatar name={author.name} publicId={author.avatarPublicId} size="lg" />}
        eyebrow={author.role}
        title={
          <>
            {author.name}
            {page > 1 ? <span className="sr-only">{`, page ${page}`}</span> : null}
          </>
        }
        description={author.bio}
        actions={
          <>
            <FollowButton target={{ type: "author", id: author.id }} label="Follow" next={path} />
            <a
              href="#tip"
              className="type-button inline-flex h-button items-center border border-border bg-surface px-20 text-heading hover:border-accent hover:text-accent"
            >
              Send a tip
            </a>
          </>
        }
        aside={
          <dl className="m-0 grid grid-cols-2 border border-border-nav bg-surface-soft">
            <div className="border-r border-b border-border-nav p-20">
              <dt className="type-meta text-body">Articles</dt>
              <dd className="type-views-count m-0 mt-6 text-heading">{author.publicCount}</dd>
            </div>
            <div className="border-b border-border-nav p-20">
              <dt className="type-meta text-body">Joined</dt>
              <dd className="type-views-count m-0 mt-6 text-heading">{author.joinedYear ?? "—"}</dd>
            </div>
            <div className="col-span-2 p-20">
              <dt className="type-meta text-body">Covers</dt>
              <dd className="m-0 mt-8 flex flex-wrap gap-6">
                {covered.map((c) => (
                  <CategoryTag key={c.id} href={`/category/${c.slug}`}>
                    {c.name}
                  </CategoryTag>
                ))}
              </dd>
            </div>
          </dl>
        }
      />
      <Container className="py-30">
        <SidebarLayout
          sidebar={
            <>
              {mostRead.length ? (
                <section aria-labelledby="author-most-read">
                  <SectionHeading id="author-most-read">Most read by {first}</SectionHeading>
                  <MostReadList posts={mostRead} />
                </section>
              ) : null}
              {reporters.length ? (
                <section aria-labelledby="more-reporters">
                  <SectionHeading id="more-reporters">More reporters</SectionHeading>
                  <ul className="m-0 list-none p-0">
                    {reporters.map((r) => (
                      <li key={r.id} className="border-b border-border-light last:border-b-0">
                        <Link
                          href={`/author/${r.slug}`}
                          className="group grid grid-cols-[auto_minmax(0,1fr)] items-center gap-14 py-14"
                        >
                          <AuthorAvatar name={r.name} publicId={r.avatarPublicId} size="md" />
                          <span className="flex flex-col gap-2">
                            <span className="type-post-title-sm text-heading group-hover:text-accent">
                              {r.name}
                            </span>
                            <span className="type-meta text-meta">
                              {[r.role, `${r.publicCount} articles`].filter(Boolean).join(" · ")}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              <TipPanel
                variant="author"
                name={first}
                source={path}
                authorId={author.id}
                notice={tipNotice}
              />
              <div className="border border-hairline bg-surface-soft px-24 py-30">
                <NewsletterForm
                  source={path}
                  action={subscribeNewsletterAction}
                  layout="stack"
                  instance="author"
                  heading={`Get ${first}'s reporting in your inbox`}
                  description="The Morning Bell brings our reporters' latest stories every weekday."
                />
              </div>
            </>
          }
        >
          {latest ? (
            <section
              aria-labelledby="author-latest"
              className="mb-40 border-b border-border-light pb-30"
            >
              <h2 id="author-latest" className="type-caption m-0 mb-14 text-heading">
                Latest from {first}
              </h2>
              <PostCard post={latest} variant="lg" priority headingLevel="h3" showAuthor={false} />
            </section>
          ) : null}
          <section aria-labelledby="author-articles">
            <SectionHeading
              id="author-articles"
              action={
                covered.length > 1 ? (
                  <nav aria-label="Filter by category" className="flex flex-wrap gap-6">
                    <Chip href={path} current={!filterCategory} rel="nofollow">
                      All
                    </Chip>
                    {covered.map((c) => (
                      <Chip
                        key={c.id}
                        href={listingHref(path, { filter: { category: c.slug } })}
                        current={filterCategory?.id === c.id}
                        rel="nofollow"
                      >
                        {c.name}
                      </Chip>
                    ))}
                  </nav>
                ) : null
              }
            >
              All articles by {first}
            </SectionHeading>
            <div className="flex flex-col gap-30">
              {listed.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  variant="row"
                  headingLevel="h3"
                  showAuthor={false}
                />
              ))}
            </div>
            <div className="mt-30 flex flex-wrap items-center justify-between gap-12">
              <span className="type-small text-body">
                Page {page} of {pages}
              </span>
              <Pagination
                page={page}
                totalPages={pages}
                hrefFor={(p) => listingHref(path, { filter, page: p })}
                label={`${author.name} article pages`}
                className="mt-0"
              />
            </div>
          </section>
        </SidebarLayout>
      </Container>
    </>
  );
}

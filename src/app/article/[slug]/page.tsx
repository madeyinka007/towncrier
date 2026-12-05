import type { Metadata } from "next";
import { connection } from "next/server";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { ArticleBody } from "@/components/article/ArticleBody";
import { JsonLd } from "@/components/article/JsonLd";
import { PostImage } from "@/components/article/PostImage";
import { PrevNextPost } from "@/components/article/PrevNextPost";
import { ShareBar } from "@/components/article/ShareBar";
import { LazyReadDepthTracker, LazyViewBeacon } from "@/components/article/LazyArticleTrackers";
import { LikeButton } from "@/components/engagement/LikeButton";
import { LikeControl } from "@/components/engagement/LikeControl";
import { CommentForm } from "@/components/engagement/CommentForm";
import { SaveButton } from "@/components/engagement/SaveButton";
import { CommentList } from "@/components/engagement/CommentList";
import { submitCommentAction } from "@/server/actions/comment-actions";
import { COMMENTS_PAGE_SIZE, getApprovedComments } from "@/server/queries/comments";
import { env } from "@/config/env";
import { signTimestamp } from "@/lib/form-signature";
import { toggleLikeAction } from "@/server/actions/like-actions";
import { RelatedPosts } from "@/components/article/RelatedPosts";
import { TagList } from "@/components/article/TagList";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { Container } from "@/components/layout/Container";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { ArticleSidebar } from "@/components/article/ArticleSidebar";
import { AuthorAvatar } from "@/components/article/AuthorAvatar";
import { AuthorBox } from "@/components/article/AuthorBox";
import { CategoryTag } from "@/components/ui/CategoryTag";
import { Icon } from "@/components/ui/icons/Icon";
import Link from "next/link";
import { formatLongDate } from "@/lib/dates";
import { readingMinutes } from "@/lib/reading-time";
import { listNavCategories } from "@/server/queries/categories";
import { ogImageUrl } from "@/lib/cloudinary-loader";
import { toIsoString } from "@/lib/dates";
import { firstParam, pageParam, slugParam } from "@/lib/params";
import { breadcrumbJsonLd, newsArticleJsonLd } from "@/lib/seo/jsonld";
import { absoluteUrl, buildPageMetadata, firstNonEmpty } from "@/lib/seo/metadata";
import { Suspense } from "react";
import { getArticleBodyTree } from "@/server/services/article-body";
import { getRelatedPosts } from "@/server/services/related";
import {
  getPostNeighbors,
  getPublicPostBySlug,
  listLatestPosts,
  type PostDetail,
} from "@/server/queries/posts";
import { getRedirectTarget } from "@/server/queries/redirects";
import { listTagsForPost, listTopicsForPost } from "@/server/queries/taxonomy";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const NOTICES = ["pending", "invalid", "rate-limited", "error"] as const;
function commentNotice(value: string | undefined) {
  return NOTICES.find((n) => n === value);
}

/**
 * Resolution order (contracts/routes.md § article): archived → 410 (proxy); public → 200;
 * retired slug with a public target → 308; otherwise 404 (drafts look like unknown slugs).
 */
async function resolvePost(rawSlug: string): Promise<PostDetail> {
  const parsed = slugParam.safeParse(rawSlug);
  if (!parsed.success) notFound();
  const post = await getPublicPostBySlug(parsed.data);
  if (post) return post;
  const target = await getRedirectTarget(parsed.data);
  if (target) permanentRedirect(`/article/${target}`);
  notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const parsed = slugParam.safeParse(slug);
  if (!parsed.success) return {};
  const post = await getPublicPostBySlug(parsed.data);
  if (!post) return {};
  const tags = await listTagsForPost(post.id);
  return buildPageMetadata({
    title: firstNonEmpty(post.seoTitle, post.title),
    description: firstNonEmpty(post.seoDescription, post.excerpt),
    path: `/article/${post.slug}`,
    canonical: post.canonicalUrl,
    imagePublicId: post.ogImagePublicId ?? post.featuredImagePublicId,
    imageAlt: post.featuredImageAlt ?? undefined,
    type: "article",
    article: {
      publishedTime: toIsoString(post.publishedAt ?? post.updatedAt),
      modifiedTime: toIsoString(post.updatedAt),
      section: post.categoryName,
      tags: tags.map((t) => t.name),
      authors: [post.authorName],
    },
  });
}

export default async function ArticlePage({ params, searchParams }: Props) {
  // Always request-time: per-request nonce and visitor state, never a background prerender (R-02).
  await connection();
  const [{ slug }, search] = await Promise.all([params, searchParams]);
  const post = await resolvePost(slug);
  // Invalid ?comments= values fall back to page 1 (comment pages are not separate documents).
  const commentPage = pageParam.catch(1).parse(firstParam(search.comments));
  const [tree, tags, topics, neighbors, related, recent, categories, nonce, approved] =
    await Promise.all([
      getArticleBodyTree(post.id, post.bodyMarkdown),
      listTagsForPost(post.id),
      listTopicsForPost(post.id),
      getPostNeighbors({ id: post.id, categoryId: post.categoryId, publishedAt: post.publishedAt }),
      getRelatedPosts({ id: post.id, categoryId: post.categoryId }),
      listLatestPosts(5),
      listNavCategories(),
      headers().then((h) => h.get("x-nonce") ?? undefined),
      getApprovedComments(post.id, commentPage),
    ]);
  const path = `/article/${post.slug}`;
  const crumbs = [
    { name: "Home", path: "/" },
    { name: post.categoryName, path: `/category/${post.categorySlug}` },
    { name: post.title, path },
  ];

  return (
    <Container className="py-30">
      <JsonLd
        nonce={nonce}
        data={[
          newsArticleJsonLd({
            title: post.title,
            description: firstNonEmpty(post.seoDescription, post.excerpt),
            path,
            imageUrl: post.featuredImagePublicId ? ogImageUrl(post.featuredImagePublicId) : null,
            publishedAt: toIsoString(post.publishedAt ?? post.updatedAt),
            updatedAt: toIsoString(post.updatedAt),
            authorName: post.authorName,
            authorPath: `/author/${post.authorSlug}`,
            section: post.categoryName,
            keywords: tags.map((t) => t.name),
          }),
          breadcrumbJsonLd(crumbs),
        ]}
      />
      <SidebarLayout
        sidebar={
          <ArticleSidebar
            source={path}
            recent={recent.filter((p) => p.id !== post.id).slice(0, 4)}
            categories={categories}
          />
        }
      >
        <article className="flex min-w-0 flex-col gap-20">
          <header className="flex flex-col items-start gap-14">
            <Breadcrumbs
              items={[
                { name: "Home", href: "/" },
                { name: post.categoryName, href: `/category/${post.categorySlug}` },
                { name: post.title },
              ]}
            />
            <CategoryTag href={`/category/${post.categorySlug}`}>{post.categoryName}</CategoryTag>
            <h1 className="type-article-title m-0 text-heading">{post.title}</h1>
            <p className="type-body-lg m-0 text-body">{post.standfirst ?? post.excerpt}</p>
          </header>
          <div
            id="byline"
            className="flex flex-wrap items-center justify-between gap-12 border-y border-border-light py-14"
          >
            <div className="flex items-center gap-12">
              <AuthorAvatar name={post.authorName} publicId={post.authorAvatarPublicId} />
              <div className="type-meta flex flex-col gap-2 text-meta">
                <span>
                  By{" "}
                  <Link
                    href={`/author/${post.authorSlug}`}
                    className="type-meta-author text-accent hover:underline"
                  >
                    {post.authorName}
                  </Link>
                  {post.publishedAt ? (
                    <>
                      {" — "}
                      <time dateTime={toIsoString(post.publishedAt)}>
                        {formatLongDate(post.publishedAt)}
                      </time>
                    </>
                  ) : null}{" "}
                  in{" "}
                  <Link
                    href={`/category/${post.categorySlug}`}
                    className="type-meta-author text-heading hover:text-accent"
                  >
                    {post.categoryName}
                  </Link>
                </span>
                <span>Reading time: {readingMinutes(post.wordCount)} min read</span>
              </div>
            </div>
            <div className="flex items-center gap-16">
              <a
                href="#comments"
                className="type-small inline-flex min-h-touch items-center gap-6 text-heading hover:text-accent"
              >
                <Icon name="comment-o" className="text-accent" />
                {post.commentCount.toLocaleString("en-US")}
                <span className="sr-only">{post.commentCount === 1 ? "comment" : "comments"}</span>
              </a>
              <SaveButton postId={post.id} next={path} />
            </div>
          </div>
          {post.featuredImagePublicId ? (
            <figure className="m-0">
              <PostImage
                publicId={post.featuredImagePublicId}
                alt={post.featuredImageAlt ?? ""}
                priority
                sizes="(min-width: 1024px) 770px, 100vw"
              />
              {post.leadCaption ? (
                <figcaption className="type-small pt-8 text-meta">{post.leadCaption}</figcaption>
              ) : null}
            </figure>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-12">
            <ShareBar
              canonical={absoluteUrl(post.canonicalUrl ?? path)}
              title={post.title}
              slug={post.slug}
            />
            <Suspense
              fallback={
                <LikeButton
                  postId={post.id}
                  slug={post.slug}
                  initialLiked={false}
                  initialCount={post.likeCount}
                  action={toggleLikeAction}
                />
              }
            >
              <LikeControl postId={post.id} slug={post.slug} likeCount={post.likeCount} />
            </Suspense>
          </div>
          <div id="article-body">
            <ArticleBody tree={tree} />
          </div>
          <LazyReadDepthTracker slug={post.slug} targetId="article-body" />
          <LazyViewBeacon postId={post.id} targetId="article-body" />
          <TagList tags={tags} topics={topics} />
          <AuthorBox
            name={post.authorName}
            slug={post.authorSlug}
            bio={post.authorBio}
            avatarPublicId={post.authorAvatarPublicId}
          />
          <PrevNextPost previous={neighbors.previous} next={neighbors.next} />
          <RelatedPosts posts={related} />
          <div id="comments" className="flex scroll-mt-30 flex-col gap-20">
            <CommentList
              comments={approved.items}
              total={approved.total}
              page={commentPage}
              pageSize={COMMENTS_PAGE_SIZE}
              basePath={path}
            />
            <CommentForm
              postId={post.id}
              slug={post.slug}
              signedTimestamp={signTimestamp(env.FORM_SIGNING_SECRET)}
              action={submitCommentAction}
              notice={commentNotice(firstParam(search.comment))}
            />
          </div>
        </article>
      </SidebarLayout>
    </Container>
  );
}

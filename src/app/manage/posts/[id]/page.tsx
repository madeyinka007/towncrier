import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostForm, PostStatusForms } from "@/components/manage/PostForms";
import { SavedNotice } from "@/components/manage/Saved";
import { firstParam } from "@/lib/params";
import {
  archivePostAction,
  changePostSlugAction,
  publishPostAction,
  restorePostAction,
  savePost,
  setPostFeaturedAction,
  unpublishPostAction,
} from "@/server/actions/manage/posts";
import {
  getManagePost,
  listAuthorOptions,
  listCategoryOptions,
  listTopicNames,
} from "@/server/queries/manage";
import { uploadBodyImageAction } from "@/server/actions/manage/images";
import { previewBodyAction } from "@/server/actions/manage/preview";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "Edit post" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const STATUS_LABEL = {
  draft: "Draft",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
} as const;

export default async function EditPostPage({ params, searchParams }: Props) {
  await requireManage();
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const [post, categories, authors, topicOptions] = await Promise.all([
    getManagePost(id),
    listCategoryOptions(),
    listAuthorOptions(),
    listTopicNames(),
  ]);
  if (!post) notFound();
  const version = post.updatedAt.toISOString();
  return (
    <div className="grid gap-40 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-24">
        <SavedNotice show={Boolean(firstParam(search.saved))} />
        <h1 className="type-article-title m-0 text-heading">{post.title}</h1>
        <p className="type-label m-0 text-meta">
          {STATUS_LABEL[post.display]}
          {post.publishedAt
            ? ` · ${post.display === "scheduled" ? "goes live" : "published"} ${post.publishedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`
            : ""}
          {post.display === "published" ? (
            <>
              {" · "}
              <Link href={`/article/${post.slug}`} className="text-accent underline">
                View article
              </Link>
            </>
          ) : null}
          {" · "}
          <Link
            href={`/manage/changes?entity=post&id=${post.id}`}
            className="text-accent underline"
          >
            History
          </Link>
        </p>
        <PostForm
          previewBody={previewBodyAction}
          uploadImage={uploadBodyImageAction}
          action={savePost}
          categories={categories}
          topicOptions={topicOptions}
          authors={authors}
          post={{
            id: post.id,
            version,
            title: post.title,
            excerpt: post.excerpt,
            body: post.bodyMarkdown,
            category: post.categorySlug,
            author: post.authorSlug,
            tags: post.tagNames.join(", "),
            topics: post.topicNames.join(", "),
            image: post.featuredImagePublicId,
            imageAlt: post.featuredImageAlt,
            leadCaption: post.leadCaption,
            seoTitle: post.seoTitle,
            seoDescription: post.seoDescription,
          }}
        />
      </div>
      <aside aria-label="Status" className="flex flex-col gap-24">
        <PostStatusForms
          id={post.id}
          version={version}
          status={post.display}
          featured={post.isFeatured}
          slug={post.slug}
          actions={{
            publish: publishPostAction,
            unpublish: unpublishPostAction,
            archive: archivePostAction,
            restore: restorePostAction,
            feature: setPostFeaturedAction,
            rename: changePostSlugAction,
          }}
        />
      </aside>
    </div>
  );
}

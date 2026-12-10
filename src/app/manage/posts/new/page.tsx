import type { Metadata } from "next";
import { PostForm } from "@/components/manage/PostForms";
import { savePost } from "@/server/actions/manage/posts";
import { listAuthorOptions, listCategoryOptions, listTopicNames } from "@/server/queries/manage";
import { uploadBodyImageAction } from "@/server/actions/manage/images";
import { previewBodyAction } from "@/server/actions/manage/preview";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "New post" };

export default async function NewPostPage() {
  await requireManage();
  const [categories, authors, topicOptions] = await Promise.all([
    listCategoryOptions(),
    listAuthorOptions(),
    listTopicNames(),
  ]);
  return (
    <div className="flex max-w-[760px] flex-col gap-24">
      <h1 className="type-article-title m-0 text-heading">New post</h1>
      <p className="type-body m-0 text-body">
        New posts are drafts. Publish from the post page once it has an image, alt text and a tag.
      </p>
      <PostForm
        action={savePost}
        previewBody={previewBodyAction}
        uploadImage={uploadBodyImageAction}
        post={{}}
        categories={categories}
        topicOptions={topicOptions}
        authors={authors}
      />
    </div>
  );
}

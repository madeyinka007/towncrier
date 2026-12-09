import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SavedNotice } from "@/components/manage/Saved";
import { ConfirmForm, MergeTagForm, TagForm } from "@/components/manage/TaxonomyForms";
import { firstParam } from "@/lib/params";
import { deleteTagAction, mergeTagsAction, saveTagAction } from "@/server/actions/manage/taxonomy";
import { getManageTag, listTagOptions } from "@/server/queries/manage";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "Edit tag" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditTagPage({ params, searchParams }: Props) {
  await requireManage();
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const [tag, options] = await Promise.all([getManageTag(id), listTagOptions(id)]);
  if (!tag) notFound();
  const version = tag.updatedAt.toISOString();
  return (
    <div className="flex max-w-[760px] flex-col gap-30">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <h1 className="type-article-title m-0 text-heading">{tag.name}</h1>
      <TagForm
        action={saveTagAction}
        tag={{ id: tag.id, version, name: tag.name, slug: tag.slug }}
      />
      <MergeTagForm action={mergeTagsAction} id={tag.id} version={version} options={options} />
      <ConfirmForm
        action={deleteTagAction}
        label="Delete tag"
        id={tag.id}
        version={version}
        word="delete"
        button="Delete tag"
        explanation="Posts lose this tag but stay published."
      />
    </div>
  );
}

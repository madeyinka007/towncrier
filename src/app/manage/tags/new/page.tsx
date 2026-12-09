import type { Metadata } from "next";
import { TagForm } from "@/components/manage/TaxonomyForms";
import { saveTagAction } from "@/server/actions/manage/taxonomy";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "New tag" };

export default async function NewTagPage() {
  await requireManage();
  return (
    <div className="flex max-w-[760px] flex-col gap-24">
      <h1 className="type-article-title m-0 text-heading">New tag</h1>
      <TagForm action={saveTagAction} tag={{}} />
    </div>
  );
}

import type { Metadata } from "next";
import { AuthorForm } from "@/components/manage/TaxonomyForms";
import { saveAuthorAction } from "@/server/actions/manage/taxonomy";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "New author" };

export default async function NewAuthorPage() {
  await requireManage();
  return (
    <div className="flex max-w-[760px] flex-col gap-24">
      <h1 className="type-article-title m-0 text-heading">New author</h1>
      <AuthorForm action={saveAuthorAction} author={{}} />
    </div>
  );
}

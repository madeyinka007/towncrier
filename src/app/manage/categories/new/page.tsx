import type { Metadata } from "next";
import { CategoryForm } from "@/components/manage/TaxonomyForms";
import { saveCategoryAction } from "@/server/actions/manage/taxonomy";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "New section" };

export default async function NewCategoryPage() {
  await requireManage();
  return (
    <div className="flex max-w-[760px] flex-col gap-24">
      <h1 className="type-article-title m-0 text-heading">New section</h1>
      <CategoryForm action={saveCategoryAction} category={{ inNav: false, navOrder: 20 }} />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SavedNotice } from "@/components/manage/Saved";
import { CategoryForm, ConfirmForm } from "@/components/manage/TaxonomyForms";
import { firstParam } from "@/lib/params";
import { deleteCategoryAction, saveCategoryAction } from "@/server/actions/manage/taxonomy";
import { getManageCategory } from "@/server/queries/manage";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "Edit section" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditCategoryPage({ params, searchParams }: Props) {
  await requireManage();
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const category = await getManageCategory(id);
  if (!category) notFound();
  const version = category.updatedAt.toISOString();
  return (
    <div className="flex max-w-[760px] flex-col gap-30">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <h1 className="type-article-title m-0 text-heading">{category.name}</h1>
      <CategoryForm
        action={saveCategoryAction}
        category={{ ...category, version, navOrder: category.navOrder }}
      />
      <ConfirmForm
        action={deleteCategoryAction}
        label="Delete section"
        id={category.id}
        version={version}
        word="delete"
        button="Delete section"
        explanation="Only an empty section can be deleted. Move its posts to another section first."
      />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SavedNotice } from "@/components/manage/Saved";
import { AuthorForm } from "@/components/manage/TaxonomyForms";
import { firstParam } from "@/lib/params";
import { saveAuthorAction } from "@/server/actions/manage/taxonomy";
import { getManageAuthor } from "@/server/queries/manage";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "Edit author" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditAuthorPage({ params, searchParams }: Props) {
  await requireManage();
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const author = await getManageAuthor(id);
  if (!author) notFound();
  return (
    <div className="flex max-w-[760px] flex-col gap-30">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <h1 className="type-article-title m-0 text-heading">{author.name}</h1>
      <AuthorForm
        action={saveAuthorAction}
        author={{ ...author, version: author.updatedAt.toISOString() }}
      />
    </div>
  );
}

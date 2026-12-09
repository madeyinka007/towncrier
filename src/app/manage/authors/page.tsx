import type { Metadata } from "next";
import { ListTable, PageHeader } from "@/components/manage/ListTable";
import { SavedNotice } from "@/components/manage/Saved";
import { firstParam } from "@/lib/params";
import { listManageAuthors } from "@/server/queries/manage";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Authors" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AuthorsPage({ searchParams }: Props) {
  await requireManage();
  const [rows, search] = await Promise.all([listManageAuthors(), searchParams]);
  return (
    <div className="flex flex-col gap-24">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <PageHeader title="Authors" newHref="/manage/authors/new" newLabel="New author" />
      <ListTable
        columns={["Author", "Role", "Address", "Posts"]}
        empty="No authors yet."
        rows={rows.map((a) => ({
          key: a.id,
          href: `/manage/authors/${a.id}`,
          cells: [a.name, a.role ?? "", `/author/${a.slug}`, a.posts],
        }))}
      />
    </div>
  );
}

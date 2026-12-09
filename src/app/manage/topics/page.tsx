import type { Metadata } from "next";
import { ListTable, PageHeader } from "@/components/manage/ListTable";
import { SavedNotice } from "@/components/manage/Saved";
import { firstParam } from "@/lib/params";
import { listManageTopics } from "@/server/queries/manage";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Topics" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function TopicsPage({ searchParams }: Props) {
  await requireManage();
  const [rows, search] = await Promise.all([listManageTopics(), searchParams]);
  return (
    <div className="flex flex-col gap-24">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <PageHeader title="Topics" newHref="/manage/topics/new" newLabel="New topic" />
      <ListTable
        columns={["Topic", "Address", "Featured", "Posts"]}
        empty="No topics yet."
        rows={rows.map((t) => ({
          key: t.id,
          href: `/manage/topics/${t.id}`,
          cells: [t.name, `/topic/${t.slug}`, t.isFeatured ? "Yes" : "No", t.posts],
        }))}
      />
    </div>
  );
}

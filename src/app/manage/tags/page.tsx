import type { Metadata } from "next";
import Link from "next/link";
import { ListTable, PageHeader } from "@/components/manage/ListTable";
import { SavedNotice } from "@/components/manage/Saved";
import { firstParam } from "@/lib/params";
import { listManageTags } from "@/server/queries/manage";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Tags" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function TagsPage({ searchParams }: Props) {
  await requireManage();
  const search = await searchParams;
  const q = firstParam(search.q)?.slice(0, 60) ?? "";
  const page = Math.max(1, Number(firstParam(search.page)) || 1);
  const result = await listManageTags({ q, page });
  const href = (n: number) =>
    `/manage/tags?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`;
  return (
    <div className="flex flex-col gap-24">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <PageHeader title="Tags" newHref="/manage/tags/new" newLabel="New tag" />
      <form method="get" aria-label="Find tags" className="flex items-end gap-12">
        <div className="flex flex-col gap-6">
          <label htmlFor="tag-q" className="type-label text-heading">
            Name contains
          </label>
          <input
            id="tag-q"
            name="q"
            defaultValue={q}
            maxLength={60}
            className="type-input h-input border border-border bg-surface px-14 text-body"
          />
        </div>
        <button
          type="submit"
          className="type-button h-input border border-border px-20 text-heading"
        >
          Find
        </button>
      </form>
      <ListTable
        columns={["Tag", "Address", "Posts"]}
        empty="No tags found."
        rows={result.rows.map((t) => ({
          key: t.id,
          href: `/manage/tags/${t.id}`,
          cells: [t.name, `/tag/${t.slug}`, t.posts],
        }))}
      />
      {result.pages > 1 ? (
        <nav aria-label="Pages" className="flex gap-12">
          {result.page > 1 ? (
            <Link href={href(result.page - 1)} className="type-menu text-accent underline">
              Previous
            </Link>
          ) : null}
          <span className="type-label text-meta">
            Page {result.page} of {result.pages}
          </span>
          {result.page < result.pages ? (
            <Link href={href(result.page + 1)} className="type-menu text-accent underline">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

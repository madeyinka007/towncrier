import type { Metadata } from "next";
import Link from "next/link";
import { firstParam } from "@/lib/params";
import { listManagePosts, MANAGE_STATUSES, type ManageStatus } from "@/server/queries/manage";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Posts" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const LABEL: Record<ManageStatus, string> = {
  draft: "Draft",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

export default async function ManagePostsPage({ searchParams }: Props) {
  await requireManage();
  const search = await searchParams;
  const status = MANAGE_STATUSES.find((s) => s === firstParam(search.status));
  const q = firstParam(search.q)?.slice(0, 100) ?? "";
  const page = Math.max(1, Number(firstParam(search.page)) || 1);
  const result = await listManagePosts({ status, q, page });
  const pageHref = (n: number) => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    if (n > 1) params.set("page", String(n));
    const query = params.toString();
    return `/manage/posts${query ? `?${query}` : ""}`;
  };
  return (
    <div className="flex flex-col gap-24">
      <div className="flex flex-wrap items-center justify-between gap-12">
        <h1 className="type-article-title m-0 text-heading">Posts</h1>
        <Link href="/manage/posts/new" className="type-menu text-accent hover:underline">
          New post
        </Link>
      </div>
      <form method="get" className="flex flex-wrap items-end gap-12" aria-label="Filter posts">
        <div className="flex flex-col gap-6">
          <label htmlFor="filter-status" className="type-label text-heading">
            Status
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={status ?? ""}
            className="type-input h-input border border-border bg-surface px-14 text-body"
          >
            <option value="">All</option>
            {MANAGE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-6">
          <label htmlFor="filter-q" className="type-label text-heading">
            Title contains
          </label>
          <input
            id="filter-q"
            name="q"
            defaultValue={q}
            maxLength={100}
            className="type-input h-input border border-border bg-surface px-14 text-body"
          />
        </div>
        <button
          type="submit"
          className="type-button h-input border border-border px-20 text-heading"
        >
          Filter
        </button>
      </form>
      <p className="type-label m-0 text-meta">
        {result.total} post{result.total === 1 ? "" : "s"}
      </p>
      <table className="type-body w-full border-collapse text-left text-body">
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className="py-8 pr-12">
              Title
            </th>
            <th scope="col" className="py-8 pr-12">
              Status
            </th>
            <th scope="col" className="py-8 pr-12">
              Section
            </th>
            <th scope="col" className="py-8 pr-12">
              Author
            </th>
            <th scope="col" className="py-8">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {result.rows.map((p) => (
            <tr key={p.id} className="border-b border-border-light">
              <td className="py-8 pr-12">
                <Link href={`/manage/posts/${p.id}`} className="text-heading hover:text-accent">
                  {p.title}
                </Link>
                {p.isFeatured ? <span className="type-label text-meta"> · Featured</span> : null}
              </td>
              <td className="py-8 pr-12">{LABEL[p.display]}</td>
              <td className="py-8 pr-12">{p.category}</td>
              <td className="py-8 pr-12">{p.author}</td>
              <td className="py-8">
                <time dateTime={p.updatedAt.toISOString()}>
                  {p.updatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC
                </time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {result.pages > 1 ? (
        <nav aria-label="Pages" className="flex gap-12">
          {result.page > 1 ? (
            <Link href={pageHref(result.page - 1)} className="type-menu text-accent">
              Previous
            </Link>
          ) : null}
          <span className="type-label text-meta">
            Page {result.page} of {result.pages}
          </span>
          {result.page < result.pages ? (
            <Link href={pageHref(result.page + 1)} className="type-menu text-accent">
              Next
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}

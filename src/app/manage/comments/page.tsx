import type { Metadata } from "next";
import Link from "next/link";
import { SavedNotice } from "@/components/manage/Saved";
import { ModerateForm } from "@/components/manage/TaxonomyForms";
import { firstParam } from "@/lib/params";
import { moderateCommentAction } from "@/server/actions/manage/comments";
import { COMMENT_STATUSES, listManageComments } from "@/server/queries/manage";
import { requireManage } from "../require-manage";

export const metadata: Metadata = { title: "Comments" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const LABEL = {
  pending: "Awaiting moderation",
  approved: "Approved",
  rejected: "Rejected",
  spam: "Spam",
};

/** Comment moderation (feature 003 FR-014): pending first, oldest first. */
export default async function CommentsPage({ searchParams }: Props) {
  await requireManage();
  const search = await searchParams;
  const status = COMMENT_STATUSES.find((s) => s === firstParam(search.status)) ?? "pending";
  const rows = await listManageComments(status);
  return (
    <div className="flex flex-col gap-24">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <h1 className="type-article-title m-0 text-heading">Comments</h1>
      <nav aria-label="Comment status" className="flex flex-wrap gap-16">
        {COMMENT_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/manage/comments?status=${s}`}
            aria-current={s === status ? "page" : undefined}
            className="type-menu text-meta underline aria-[current=page]:text-heading"
          >
            {LABEL[s]}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className="type-body m-0 text-meta">Nothing here.</p> : null}
      <ul className="m-0 flex list-none flex-col gap-20 p-0">
        {rows.map((c) => (
          <li key={c.id} className="flex flex-col gap-8 border-b border-border-light pb-16">
            <p className="type-label m-0 text-meta">
              {c.authorName} on{" "}
              <Link href={`/article/${c.postSlug}`} className="text-heading underline">
                {c.postTitle}
              </Link>{" "}
              · {c.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC
            </p>
            <p className="type-body m-0 whitespace-pre-line text-body">{c.body}</p>
            <ModerateForm
              action={moderateCommentAction}
              id={c.id}
              from={status}
              status={c.status}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

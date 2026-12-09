import type { Metadata } from "next";
import Link from "next/link";
import { countManageOverview } from "@/server/queries/manage";
import { requireManage } from "./require-manage";

export const metadata: Metadata = { title: "Overview" };

export default async function ManageOverviewPage() {
  await requireManage();
  const counts = await countManageOverview();
  const items = [
    ["/manage/posts?status=draft", "Drafts", counts.drafts],
    ["/manage/posts?status=scheduled", "Scheduled posts", counts.scheduled],
    ["/manage/comments", "Comments awaiting moderation", counts.pendingComments],
  ] as const;
  return (
    <div className="flex flex-col gap-30">
      <h1 className="type-article-title m-0 text-heading">Manage content</h1>
      <ul className="m-0 flex list-none flex-col gap-12 p-0">
        {items.map(([href, label, n]) => (
          <li key={href} className="type-body text-body">
            <Link href={href} className="text-heading underline hover:text-accent">
              {label}
            </Link>
            : {n}
          </li>
        ))}
      </ul>
      <p className="m-0">
        <Link href="/manage/posts/new" className="type-menu text-accent hover:underline">
          Write a new post
        </Link>
      </p>
    </div>
  );
}

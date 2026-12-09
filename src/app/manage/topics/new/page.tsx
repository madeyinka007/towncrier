import type { Metadata } from "next";
import { TopicForm } from "@/components/manage/TaxonomyForms";
import { saveTopicAction } from "@/server/actions/manage/taxonomy";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "New topic" };

export default async function NewTopicPage() {
  await requireManage();
  return (
    <div className="flex max-w-[760px] flex-col gap-24">
      <h1 className="type-article-title m-0 text-heading">New topic</h1>
      <TopicForm action={saveTopicAction} topic={{}} />
    </div>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SavedNotice } from "@/components/manage/Saved";
import { ConfirmForm, TopicForm } from "@/components/manage/TaxonomyForms";
import { firstParam } from "@/lib/params";
import { deleteTopicAction, saveTopicAction } from "@/server/actions/manage/taxonomy";
import { getManageTopic } from "@/server/queries/manage";
import { requireManage } from "../../require-manage";

export const metadata: Metadata = { title: "Edit topic" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function EditTopicPage({ params, searchParams }: Props) {
  await requireManage();
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const topic = await getManageTopic(id);
  if (!topic) notFound();
  const version = topic.updatedAt.toISOString();
  return (
    <div className="flex max-w-[760px] flex-col gap-30">
      <SavedNotice show={Boolean(firstParam(search.saved))} />
      <h1 className="type-article-title m-0 text-heading">{topic.name}</h1>
      <TopicForm action={saveTopicAction} topic={{ ...topic, version }} />
      <ConfirmForm
        action={deleteTopicAction}
        label="Delete topic"
        id={topic.id}
        version={version}
        word="delete"
        button="Delete topic"
        explanation="Posts leave the topic but stay published. The topic page stops existing."
      />
    </div>
  );
}

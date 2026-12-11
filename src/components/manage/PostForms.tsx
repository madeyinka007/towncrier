"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Field, ManageForm, Select, SubmitButton, type ManageActionState } from "./ActionForm";
import { ImageField } from "./ImageField";
import { useManageFormState } from "./ActionForm";
import { MarkdownEditor } from "./MarkdownEditor";

type Action = (state: ManageActionState, form: FormData) => Promise<ManageActionState>;
type Option = { value: string; label: string };

export interface PostFormValues {
  id?: string;
  version?: string;
  title?: string;
  excerpt?: string;
  body?: string;
  category?: string;
  author?: string;
  tags?: string;
  topics?: string;
  image?: string | null;
  imageAlt?: string | null;
  leadCaption?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

/** The post content form (feature 003 contracts/server-actions.md `savePost`). */
export function PostForm({
  action,
  post,
  categories,
  authors,
  topicOptions,
  previewBody,
  uploadImage,
}: {
  action: Action;
  /** Server-rendered body preview (src/server/actions/manage/preview.tsx). */
  previewBody: Parameters<typeof MarkdownEditor>[0]["preview"];
  /** Body-image upload (src/server/actions/manage/images.ts). */
  uploadImage: Action;
  post: PostFormValues;
  categories: Option[];
  authors: Option[];
  /** Existing topic names; topics are created under Manage → Topics. */
  topicOptions: string[];
}) {
  const isNew = !post.id;
  return (
    <ManageForm action={action} label="Post details">
      {post.id ? <input type="hidden" name="id" value={post.id} /> : null}
      {post.version ? <input type="hidden" name="version" value={post.version} /> : null}
      <Field name="title" label="Title" initial={post.title} required maxLength={110} />
      {isNew ? (
        <Field
          name="slug"
          label="Address (slug)"
          hint="Optional. Lower-case words and hyphens; made from the title when empty. Change it later from the post page."
          maxLength={80}
        />
      ) : null}
      <Field
        name="excerpt"
        label="Excerpt"
        initial={post.excerpt}
        hint="Optional. Left empty, the opening of the body is used."
        maxLength={200}
        multiline
        rows={2}
      />
      <MarkdownEditor
        name="body"
        label="Body (Markdown)"
        initial={post.body}
        required
        hint="Formatting is Markdown; Preview shows it as readers will see it."
        preview={previewBody}
        upload={uploadImage}
      />
      <Select
        name="category"
        label="Section"
        initial={post.category}
        options={categories}
        required
        emptyLabel="Choose a section"
      />
      <Select
        name="author"
        label="Author"
        initial={post.author}
        options={authors}
        required
        emptyLabel="Choose an author"
      />
      <Field
        name="tags"
        label="Tags"
        initial={post.tags}
        hint="Comma-separated. New tags are created. At least one is needed to publish."
      />
      <TopicChecklist options={topicOptions} initial={post.topics} />
      <ImageField
        name="image"
        label="Featured image"
        current={post.image}
        altName="imageAlt"
        altInitial={post.imageAlt}
        altHint="Optional; the post title is used when empty. Better: describe what the picture shows."
        recommendedWidth={1200}
      />
      <Field name="leadCaption" label="Image caption" initial={post.leadCaption} maxLength={250} />
      <Field
        name="seoTitle"
        label="Search title"
        initial={post.seoTitle}
        maxLength={60}
        hint="Optional; defaults to the title."
      />
      <Field
        name="seoDescription"
        label="Search description"
        initial={post.seoDescription}
        maxLength={160}
        hint="Optional; defaults to the excerpt."
      />
      <SubmitButton>{isNew ? "Create draft" : "Save changes"}</SubmitButton>
    </ManageForm>
  );
}

/**
 * Topics as tick-boxes of the topics that exist (a typed name that doesn't exist would refuse the
 * save). Submits one `topics` value per ticked box; keeps the ticks after a refused save.
 */
function TopicChecklist({ options, initial }: { options: string[]; initial?: string }) {
  const { state } = useManageFormState();
  const submitted = state && !state.ok ? state.values?.topics : undefined;
  const error = state && !state.ok ? state.errors?.topics : undefined;
  const ticked = new Set(
    (submitted !== undefined ? submitted.split("\n") : (initial ?? "").split(", "))
      .map((t) => t.trim())
      .filter(Boolean),
  );
  return (
    <fieldset id="field-topics" className="m-0 flex flex-col gap-8 border-0 p-0">
      <legend className="type-label mb-6 text-heading">Topics</legend>
      {options.length ? (
        <div className="flex flex-wrap gap-x-20 gap-y-8">
          {options.map((name) => (
            <label
              key={`${name}:${ticked.has(name)}`}
              className="type-body flex items-center gap-8 text-body"
            >
              <input
                type="checkbox"
                name="topics"
                value={name}
                defaultChecked={ticked.has(name)}
                className="size-16 accent-accent"
              />
              {name}
            </label>
          ))}
        </div>
      ) : (
        <p className="type-label m-0 text-meta">
          No topics yet.{" "}
          <Link href="/manage/topics/new" className="text-accent underline">
            Create a topic
          </Link>{" "}
          to group stories; it&apos;s optional.
        </p>
      )}
      {error ? (
        <p role="alert" className="type-label m-0 text-accent">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Sends the browser's UTC offset so a local publish time means what the editor typed. */
function TimezoneOffset() {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.value = String(new Date().getTimezoneOffset());
  }, []);
  return <input ref={ref} type="hidden" name="tzOffset" defaultValue="0" />;
}

export function PostStatusForms({
  id,
  version,
  status,
  featured,
  slug,
  actions,
}: {
  id: string;
  version: string;
  status: "draft" | "scheduled" | "published" | "archived";
  featured: boolean;
  slug: string;
  actions: {
    publish: Action;
    unpublish: Action;
    archive: Action;
    restore: Action;
    feature: Action;
    rename: Action;
  };
}) {
  const hidden = (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
    </>
  );
  return (
    <div className="flex flex-col gap-24">
      {status === "draft" ? (
        <ManageForm action={actions.publish} label="Publish">
          {hidden}
          <TimezoneOffset />
          <Field
            name="publishAt"
            label="Publish time"
            type="datetime-local"
            hint="Leave empty to publish now. A future time schedules the post (shown within 15 minutes of that time)."
          />
          <SubmitButton>Publish</SubmitButton>
        </ManageForm>
      ) : null}
      {status === "published" || status === "scheduled" ? (
        <>
          <ManageForm action={actions.unpublish} label="Unpublish">
            {hidden}
            <SubmitButton variant="secondary">Unpublish (back to draft)</SubmitButton>
          </ManageForm>
          <ManageForm action={actions.archive} label="Archive">
            {hidden}
            <Field
              name="confirm"
              label='Type "archive" to archive'
              hint="Archived articles tell readers they are gone and leave listings and the sitemap."
            />
            <SubmitButton variant="secondary">Archive</SubmitButton>
          </ManageForm>
        </>
      ) : null}
      {status === "archived" ? (
        <ManageForm action={actions.restore} label="Restore">
          {hidden}
          <SubmitButton variant="secondary">Restore as draft</SubmitButton>
        </ManageForm>
      ) : null}
      <ManageForm action={actions.feature} label="Featured">
        {hidden}
        <input type="hidden" name="featured" value={featured ? "false" : "true"} />
        <p className="type-body m-0 text-body">
          {featured ? "Featured: eligible to lead the homepage." : "Not featured."}
        </p>
        <SubmitButton variant="secondary">
          {featured ? "Remove from featured" : "Mark as featured"}
        </SubmitButton>
      </ManageForm>
      <ManageForm action={actions.rename} label="Address">
        {hidden}
        <Field
          name="slug"
          label="Address (slug)"
          initial={slug}
          required
          maxLength={80}
          hint="Changing it after publication redirects the old address to the new one."
        />
        <SubmitButton variant="secondary">Change address</SubmitButton>
      </ManageForm>
    </div>
  );
}

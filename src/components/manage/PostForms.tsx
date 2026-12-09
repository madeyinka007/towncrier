"use client";

import { useEffect, useRef } from "react";
import { Field, ManageForm, Select, SubmitButton, type ManageActionState } from "./ActionForm";

type Action = (state: ManageActionState, form: FormData) => Promise<ManageActionState>;
type Option = { value: string; label: string };

export interface PostFormValues {
  id?: string;
  version?: string;
  title?: string;
  excerpt?: string;
  standfirst?: string | null;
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
  imageField,
}: {
  action: Action;
  post: PostFormValues;
  categories: Option[];
  authors: Option[];
  /** US4 replaces the public_id input with an upload field. */
  imageField?: React.ReactNode;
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
        required
        maxLength={200}
        multiline
        rows={2}
      />
      <Field
        name="standfirst"
        label="Standfirst"
        initial={post.standfirst}
        maxLength={300}
        multiline
        rows={2}
      />
      <Field
        name="body"
        label="Body (Markdown)"
        initial={post.body}
        required
        multiline
        rows={18}
        hint="Images: upload on the Images page and paste the snippet it gives you."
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
      <Field
        name="topics"
        label="Topics"
        initial={post.topics}
        hint="Comma-separated names of existing topics."
      />
      {imageField ?? (
        <>
          <Field
            name="image"
            label="Featured image (Cloudinary public ID)"
            initial={post.image}
            maxLength={255}
          />
          <Field name="imageAlt" label="Image alt text" initial={post.imageAlt} maxLength={200} />
        </>
      )}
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

"use client";

import {
  Checkbox,
  Field,
  ManageForm,
  Select,
  SubmitButton,
  type ManageActionState,
} from "./ActionForm";
import { ImageField } from "./ImageField";

type Action = (state: ManageActionState, form: FormData) => Promise<ManageActionState>;
type Option = { value: string; label: string };

function Hidden({ id, version }: { id?: string; version?: string }) {
  return (
    <>
      {id ? <input type="hidden" name="id" value={id} /> : null}
      {version ? <input type="hidden" name="version" value={version} /> : null}
    </>
  );
}

export function CategoryForm({
  action,
  category,
}: {
  action: Action;
  category: {
    id?: string;
    version?: string;
    name?: string;
    slug?: string;
    description?: string | null;
    navOrder?: number;
    inNav?: boolean;
    seoTitle?: string | null;
    seoDescription?: string | null;
    ogImagePublicId?: string | null;
  };
}) {
  return (
    <ManageForm action={action} label="Section details">
      <Hidden id={category.id} version={category.version} />
      <Field name="name" label="Name" initial={category.name} required maxLength={60} />
      <Field
        name="slug"
        label="Address (slug)"
        initial={category.slug}
        maxLength={80}
        hint="Made from the name when empty. Changing it redirects the old address."
      />
      <Field
        name="description"
        label="Description"
        initial={category.description}
        maxLength={300}
        multiline
        rows={3}
      />
      <Checkbox name="inNav" label="Show in the main navigation" initial={category.inNav} />
      <Field
        name="navOrder"
        label="Navigation position"
        type="number"
        initial={category.navOrder !== undefined ? String(category.navOrder) : undefined}
      />
      <Field name="seoTitle" label="Search title" initial={category.seoTitle} maxLength={60} />
      <Field
        name="seoDescription"
        label="Search description"
        initial={category.seoDescription}
        maxLength={160}
      />
      <ImageField
        name="ogImage"
        label="Share image (social previews)"
        current={category.ogImagePublicId}
        recommendedWidth={1200}
      />
      <SubmitButton>{category.id ? "Save changes" : "Create section"}</SubmitButton>
    </ManageForm>
  );
}

export function NavigationOrderForm({
  action,
  sections,
}: {
  action: Action;
  sections: Array<{ id: string; name: string; version: string; navOrder: number }>;
}) {
  return (
    <ManageForm action={action} label="Navigation order">
      <p className="type-body m-0 text-body">Lower numbers come first.</p>
      <ul className="m-0 flex list-none flex-col gap-8 p-0">
        {sections.map((s) => (
          <li key={s.id} className="flex items-center gap-12">
            <input type="hidden" name="sectionId" value={s.id} />
            <input type="hidden" name="sectionVersion" value={s.version} />
            <label htmlFor={`position-${s.id}`} className="type-label w-[160px] text-heading">
              {s.name}
            </label>
            <input
              id={`position-${s.id}`}
              name="position"
              type="number"
              min={1}
              max={100}
              defaultValue={s.navOrder}
              className="type-input h-input w-[96px] border border-border bg-surface px-14 text-body"
            />
          </li>
        ))}
      </ul>
      <SubmitButton>Save order</SubmitButton>
    </ManageForm>
  );
}

/** A destructive action that needs the editor to type a word (archive, delete, merge). */
export function ConfirmForm({
  action,
  label,
  id,
  version,
  word,
  explanation,
  button,
  children,
}: {
  action: Action;
  label: string;
  id: string;
  version?: string;
  word: string;
  explanation: string;
  button: string;
  children?: React.ReactNode;
}) {
  return (
    <ManageForm action={action} label={label}>
      <Hidden id={id} version={version} />
      <p className="type-body m-0 text-body">{explanation}</p>
      {children}
      <Field name="confirm" label={`Type "${word}" to confirm`} />
      <SubmitButton variant="secondary">{button}</SubmitButton>
    </ManageForm>
  );
}

export function TagForm({
  action,
  tag,
}: {
  action: Action;
  tag: { id?: string; version?: string; name?: string; slug?: string };
}) {
  return (
    <ManageForm action={action} label="Tag details">
      <Hidden id={tag.id} version={tag.version} />
      <Field name="name" label="Name" initial={tag.name} required maxLength={60} />
      <Field
        name="slug"
        label="Address (slug)"
        initial={tag.slug}
        maxLength={80}
        hint="Made from the name when empty. Changing it redirects the old address."
      />
      <SubmitButton>{tag.id ? "Save changes" : "Create tag"}</SubmitButton>
    </ManageForm>
  );
}

export function MergeTagForm({
  action,
  id,
  version,
  options,
}: {
  action: Action;
  id: string;
  version: string;
  options: Option[];
}) {
  return (
    <ConfirmForm
      action={action}
      label="Merge tag"
      id={id}
      version={version}
      word="merge"
      button="Merge"
      explanation="Every post with this tag gets the chosen tag instead. This tag is deleted and its page redirects to the other one."
    >
      <Select
        name="targetId"
        label="Merge into"
        options={options}
        required
        emptyLabel="Choose a tag"
      />
    </ConfirmForm>
  );
}

export function TopicForm({
  action,
  topic,
}: {
  action: Action;
  topic: {
    id?: string;
    version?: string;
    name?: string;
    slug?: string;
    description?: string | null;
    isFeatured?: boolean;
    keyPostSlug?: string | null;
  };
}) {
  return (
    <ManageForm action={action} label="Topic details">
      <Hidden id={topic.id} version={topic.version} />
      <Field name="name" label="Name" initial={topic.name} required maxLength={60} />
      <Field
        name="slug"
        label="Address (slug)"
        initial={topic.slug}
        maxLength={80}
        hint="Made from the name when empty."
      />
      <Field
        name="description"
        label="Description"
        initial={topic.description}
        maxLength={300}
        multiline
        rows={3}
      />
      <Checkbox
        name="isFeatured"
        label="Featured on the homepage (Hot topics)"
        initial={topic.isFeatured}
      />
      {topic.id ? (
        <Field
          name="keyPost"
          label="Key story (article address)"
          initial={topic.keyPostSlug}
          maxLength={80}
          hint="A published article in this topic. Empty shows the newest story."
        />
      ) : null}
      <SubmitButton>{topic.id ? "Save changes" : "Create topic"}</SubmitButton>
    </ManageForm>
  );
}

export function AuthorForm({
  action,
  author,
}: {
  action: Action;
  author: {
    id?: string;
    version?: string;
    name?: string;
    slug?: string;
    role?: string | null;
    bio?: string | null;
    joinedYear?: number | null;
    avatarPublicId?: string | null;
  };
}) {
  return (
    <ManageForm action={action} label="Author details">
      <Hidden id={author.id} version={author.version} />
      <Field name="name" label="Name" initial={author.name} required maxLength={80} />
      <Field
        name="slug"
        label="Address (slug)"
        initial={author.slug}
        maxLength={80}
        hint="Made from the name when empty."
      />
      <Field name="role" label="Role" initial={author.role} maxLength={60} />
      <Field name="bio" label="Bio" initial={author.bio} maxLength={500} multiline rows={4} />
      <Field
        name="joinedYear"
        label="Joined (year)"
        type="number"
        initial={author.joinedYear ? String(author.joinedYear) : undefined}
      />
      <ImageField
        name="photo"
        label="Photo"
        current={author.avatarPublicId}
        recommendedWidth={400}
      />
      <SubmitButton>{author.id ? "Save changes" : "Create author"}</SubmitButton>
    </ManageForm>
  );
}

export function ModerateForm({
  action,
  id,
  from,
  status,
}: {
  action: Action;
  id: string;
  from: string;
  status: string;
}) {
  const buttons = [
    ["approved", "Approve"],
    ["rejected", "Reject"],
    ["spam", "Spam"],
  ].filter(([value]) => value !== status);
  return (
    <ManageForm action={action} label="Moderate comment" className="flex-row flex-wrap gap-8">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="from" value={from} />
      {buttons.map(([value, label]) => (
        <SubmitButton
          key={value}
          name="status"
          value={value}
          variant={value === "approved" ? "primary" : "secondary"}
        >
          {label}
        </SubmitButton>
      ))}
    </ManageForm>
  );
}

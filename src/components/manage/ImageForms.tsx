"use client";

import { Field, ManageForm, SubmitButton, type ManageActionState } from "./ActionForm";
import { ImageField } from "./ImageField";

type Action = (state: ManageActionState, form: FormData) => Promise<ManageActionState>;

/** Upload an image for a post body; the result is a Markdown snippet to paste (feature 003 US4). */
export function BodyImageForm({ action }: { action: Action }) {
  return (
    <ManageForm action={action} label="Upload a body image">
      <ImageField name="image" label="Image" altName="alt" altLabel="Alt text" altRequired />
      <SubmitButton>Upload</SubmitButton>
    </ManageForm>
  );
}

export function DeleteImageForm({ action, publicId }: { action: Action; publicId: string }) {
  return (
    <ManageForm action={action} label={`Delete ${publicId}`} className="gap-8">
      <input type="hidden" name="publicId" value={publicId} />
      <Field name="confirm" label='Type "delete" to delete it from the image library' />
      <SubmitButton variant="secondary">Delete image</SubmitButton>
    </ManageForm>
  );
}

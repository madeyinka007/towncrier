"use client";

import { useEffect, useRef, useState } from "react";
import { Field, useManageFormState } from "./ActionForm";

/**
 * Image upload field for /manage forms (feature 003 research.md R-08, R-09). The file goes to the
 * app's own server with the form; the server checks its real format and size and uploads it to
 * Cloudinary. A file over 4 MB is shrunk here first (long edge ≤ 3200 px) because the host caps
 * request size; public pages never show images wider than 1600 px.
 */
export const SHRINK_OVER_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 3200;
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif";

export async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  // PNGs may be transparent: WebP keeps transparency, JPEG does not.
  const type = file.type === "image/png" ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, type === "image/webp" ? ".webp" : ".jpg");
  return new File([blob], name, { type });
}

export function ImageField({
  name,
  label,
  current,
  altName,
  altLabel = "Image alt text",
  altInitial,
  altRequired,
}: {
  /** Form field for the file; `${name}Current` carries the existing public_id. */
  name: string;
  label: string;
  current?: string | null;
  /** Alt-text field, where readers see the image (data-model.md Upload.alt). */
  altName?: string;
  altLabel?: string;
  altInitial?: string | null;
  altRequired?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const { state } = useManageFormState();
  const error = state && !state.ok ? state.errors?.[name] : undefined;
  const id = `field-${name}`;

  useEffect(() => () => (preview ? URL.revokeObjectURL(preview) : undefined), [preview]);

  async function onChange() {
    const file = input.current?.files?.[0];
    setNote(null);
    setPreview(null);
    if (!file) return;
    let chosen = file;
    if (file.size > SHRINK_OVER_BYTES) {
      setNote("Shrinking the image for upload…");
      try {
        chosen = await shrink(file);
        const transfer = new DataTransfer();
        transfer.items.add(chosen);
        if (input.current) input.current.files = transfer.files;
        setNote(
          `Shrunk from ${(file.size / 1048576).toFixed(1)} MB to ${(chosen.size / 1048576).toFixed(1)} MB.`,
        );
      } catch {
        setNote("This image could not be shrunk in the browser; files over 4 MB may be refused.");
      }
    }
    setPreview(URL.createObjectURL(chosen));
  }

  return (
    <fieldset className="m-0 flex flex-col gap-12 border border-border p-16">
      <legend className="type-label px-6 text-heading">{label}</legend>
      {current ? (
        <p className="type-label m-0 text-meta">
          Current image: <code>{current}</code>. Choose a file to replace it.
        </p>
      ) : null}
      <input type="hidden" name={`${name}Current`} value={current ?? ""} />
      <div className="flex flex-col gap-6">
        <label htmlFor={id} className="type-label text-heading">
          Image file
        </label>
        <input
          ref={input}
          id={id}
          name={name}
          type="file"
          accept={ACCEPT}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
          className="type-input text-body"
        />
        <p id={`${id}-hint`} className="type-label m-0 text-meta">
          JPG, PNG, WebP or AVIF, up to 10 MB. Larger photos are shrunk before upload; without
          JavaScript, files over 4 MB may be refused.
        </p>
        {error ? (
          <p id={`${id}-error`} role="alert" className="type-label m-0 text-accent">
            {error}
          </p>
        ) : null}
        {note ? (
          <p role="status" className="type-label m-0 text-meta">
            {note}
          </p>
        ) : null}
      </div>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview, never public
        <img
          src={preview}
          alt=""
          className="max-h-[200px] w-auto self-start border border-border"
        />
      ) : null}
      {altName ? (
        <Field
          name={altName}
          label={altLabel}
          initial={altInitial}
          maxLength={200}
          required={altRequired}
        />
      ) : null}
    </fieldset>
  );
}

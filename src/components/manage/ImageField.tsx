"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import { cloudinaryUrl } from "@/lib/cloudinary-loader";
import { cn } from "@/lib/cn";
import { Field, useManageFormState } from "./ActionForm";

/**
 * Image upload field for /manage forms (feature 003 research.md R-08, R-09).
 *
 * Shows the current picture (not its id), takes a file by drag-and-drop or the file chooser,
 * checks type and size the moment a file is chosen, shows its name, size and dimensions, and
 * offers Replace / Remove / Undo. The file still goes to the app's own server with the form; the
 * server checks its real format and uploads it to Cloudinary. A file over 4 MB is shrunk here
 * first (long edge ≤ 3200 px) because the host caps request size.
 *
 * Without JavaScript it is a plain file input that submits the same way.
 */
export const SHRINK_OVER_BYTES = 4 * 1024 * 1024;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 3200;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const ACCEPT = TYPES.join(",");
const EXTENSIONS = /\.(jpe?g|png|webp|avif)$/i;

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

const mb = (bytes: number) =>
  bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const noSubscribe = () => () => {};
/** False on the server and during hydration, true once the enhanced field can run. */
const useEnhanced = () =>
  useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );

interface Chosen {
  url: string;
  name: string;
  size: number;
  shrunkFrom?: number;
  width?: number;
  height?: number;
}

export function ImageField({
  name,
  label,
  current,
  altName,
  altLabel = "Image alt text",
  altInitial,
  altRequired,
  altHint,
  recommendedWidth,
}: {
  /** Form field for the file; `${name}Current` carries the existing public_id ("" = removed). */
  name: string;
  label: string;
  current?: string | null;
  /** Alt-text field, where readers see the image (data-model.md Upload.alt). */
  altName?: string;
  altLabel?: string;
  altInitial?: string | null;
  altRequired?: boolean;
  /** Replaces the default alt-text hint. */
  altHint?: string;
  /** Warn when a new picture is narrower than this (it may look soft when shown large). */
  recommendedWidth?: number;
}) {
  const enhanced = useEnhanced();
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const { state } = useManageFormState();
  const serverError = state && !state.ok ? state.errors?.[name] : undefined;
  const error = problem ?? serverError;
  const id = `field-${name}`;
  const hasCurrent = Boolean(current) && !removed;

  useEffect(() => () => (chosen ? URL.revokeObjectURL(chosen.url) : undefined), [chosen]);

  function clearInput() {
    if (input.current) input.current.value = "";
  }

  async function take(file: File | undefined) {
    setProblem(null);
    setChosen(null);
    if (!file) return;
    if (!TYPES.includes(file.type) && !EXTENSIONS.test(file.name)) {
      clearInput();
      setProblem(`"${file.name}" isn't a JPG, PNG, WebP or AVIF image.`);
      return;
    }
    let ready = file;
    if (file.size > SHRINK_OVER_BYTES) {
      setBusy(true);
      try {
        ready = await shrink(file);
      } catch {
        // Not decodable here; the server makes the final call on format and size.
      }
      setBusy(false);
    }
    if (ready.size > MAX_BYTES) {
      clearInput();
      setProblem(`"${file.name}" is ${mb(file.size)}; images can be up to 10 MB.`);
      return;
    }
    if (ready !== file && input.current) {
      const transfer = new DataTransfer();
      transfer.items.add(ready);
      input.current.files = transfer.files;
    }
    const url = URL.createObjectURL(ready);
    const next: Chosen = {
      url,
      name: file.name,
      size: ready.size,
      shrunkFrom: ready !== file ? file.size : undefined,
    };
    setChosen(next);
    const probe = new Image();
    probe.onload = () =>
      setChosen((c) =>
        c?.url === url ? { ...c, width: probe.naturalWidth, height: probe.naturalHeight } : c,
      );
    probe.src = url;
  }

  function onDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (!file || !input.current) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.current.files = transfer.files;
    void take(file);
  }

  function discardChosen() {
    clearInput();
    setChosen(null);
    setProblem(null);
  }

  const small =
    chosen?.width && recommendedWidth && chosen.width < recommendedWidth
      ? `This picture is ${chosen.width} px wide; at least ${recommendedWidth} px looks sharpest here.`
      : null;
  const button =
    "type-label h-[32px] border border-border bg-surface px-12 text-heading hover:border-heading";
  const describedBy = [`${id}-hint`, error ? `${id}-error` : null].filter(Boolean).join(" ");

  // The file input itself: visible as-is without JavaScript, visually hidden (still focusable,
  // still the thing that submits) once the enhanced field takes over. It must stay mounted in one
  // place: re-mounting it would drop the file the editor chose.
  const fileInput = (
    <input
      ref={input}
      id={id}
      name={name}
      type="file"
      accept={ACCEPT}
      onChange={(e) => void take(e.target.files?.[0])}
      aria-label={`Image file for ${label}`}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      className={enhanced ? "peer sr-only" : "type-input text-body"}
    />
  );

  return (
    <fieldset className="m-0 flex flex-col gap-12 border border-border p-16">
      <legend className="type-label px-6 text-heading">{label}</legend>
      <input type="hidden" name={`${name}Current`} value={removed ? "" : (current ?? "")} />

      {!enhanced ? (
        <label htmlFor={id} className="type-label text-heading">
          Image file
        </label>
      ) : null}
      {!enhanced && current ? (
        <p className="type-label m-0 text-meta">
          A picture is already set. Choose a file only to replace it.
        </p>
      ) : null}
      {/* One input, always mounted here: moving it would drop the chosen file. */}
      {fileInput}
      {enhanced ? (
        <div className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
          {chosen || hasCurrent ? (
            <div className="flex flex-wrap items-start gap-16">
              {/* eslint-disable-next-line @next/next/no-img-element -- editor preview, never public */}
              <img
                src={chosen ? chosen.url : cloudinaryUrl(current!, "f_auto,q_auto,w_480,c_limit")}
                alt=""
                className="max-h-[180px] w-auto max-w-[280px] border border-border bg-surface-placeholder object-contain"
              />
              <div className="flex min-w-[200px] flex-1 flex-col gap-8">
                {chosen ? (
                  <>
                    <p className="type-body m-0 break-all text-heading">{chosen.name}</p>
                    <p className="type-label m-0 text-meta">
                      {chosen.width ? `${chosen.width} × ${chosen.height} px · ` : ""}
                      {mb(chosen.size)}
                      {chosen.shrunkFrom
                        ? ` (shrunk from ${mb(chosen.shrunkFrom)} for upload)`
                        : ""}
                    </p>
                    <p className="type-label m-0 text-meta">Uploads when you save.</p>
                  </>
                ) : (
                  <p className="type-body m-0 text-heading">Current picture</p>
                )}
                {small ? (
                  <p role="status" className="type-label m-0 text-accent">
                    {small}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-8">
                  <label
                    htmlFor={id}
                    className={cn(button, "inline-flex cursor-pointer items-center")}
                  >
                    {chosen ? "Choose another" : "Replace"}
                  </label>
                  {chosen ? (
                    <button type="button" className={button} onClick={discardChosen}>
                      {current && !removed ? "Keep current picture" : "Remove"}
                    </button>
                  ) : (
                    <button type="button" className={button} onClick={() => setRemoved(true)}>
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <label
              htmlFor={id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-6 border-2 border-dashed px-20 py-30 text-center transition-colors duration-base ",
                dragging ? "border-accent bg-surface-hover" : "border-border bg-surface-soft",
              )}
            >
              <span className="type-body text-heading">
                {busy ? "Preparing the picture…" : "Drag a picture here, or click to choose one"}
              </span>
              <span className="type-label text-body">
                Image file · JPG, PNG, WebP or AVIF, up to 10 MB
              </span>
              {removed && current ? (
                <button
                  type="button"
                  className={cn(button, "mt-6")}
                  onClick={(e) => {
                    e.preventDefault();
                    setRemoved(false);
                  }}
                >
                  Undo remove
                </button>
              ) : null}
            </label>
          )}
        </div>
      ) : null}

      <p id={`${id}-hint`} className="type-label m-0 text-meta">
        {enhanced
          ? "Large photos are shrunk before upload, so phone pictures are fine."
          : "JPG, PNG, WebP or AVIF, up to 10 MB. Without JavaScript, files over 4 MB may be refused."}
        {removed && current ? " The current picture will be removed when you save." : ""}
      </p>
      {error ? (
        <p id={`${id}-error`} role="alert" className="type-label m-0 text-accent">
          {error}
        </p>
      ) : null}

      {altName ? (
        <Field
          name={altName}
          label={altLabel}
          initial={altInitial}
          maxLength={200}
          required={altRequired}
          hint={
            altHint ??
            "Describe what the picture shows for readers who can't see it, e.g. “Councillors voting in the chamber”."
          }
        />
      ) : null}
    </fieldset>
  );
}

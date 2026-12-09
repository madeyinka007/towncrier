"use client";

import { useRef, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useManageFormState, type ManageActionState } from "./ActionForm";
import { SHRINK_OVER_BYTES, shrink } from "./ImageField";

/**
 * Markdown editor for the post body (feature 003). Bodies stay Markdown (constitution §7.3); this
 * adds a formatting toolbar with keyboard shortcuts, inline image upload to the image library and a
 * preview rendered by the server with the article page's own pipeline. Without JavaScript it is a
 * plain textarea that submits the same way.
 */
type PreviewResult =
  { ok: true; node: ReactNode; imagesWithoutAlt: number } | { ok: false; message: string };

type UploadAction = (state: ManageActionState, form: FormData) => Promise<ManageActionState>;

interface Props {
  name: string;
  label: string;
  initial?: string;
  hint?: string;
  required?: boolean;
  preview: (markdown: string) => Promise<PreviewResult>;
  upload: UploadAction;
}

type ToolAction =
  "bold" | "italic" | "h2" | "h3" | "link" | "bullets" | "numbers" | "quote" | "code";

const TOOLS: Array<{ label: string; text: string; keys?: string; action: ToolAction }> = [
  { label: "Bold", text: "B", keys: "B", action: "bold" },
  { label: "Italic", text: "I", keys: "I", action: "italic" },
  { label: "Heading", text: "H2", action: "h2" },
  { label: "Subheading", text: "H3", action: "h3" },
  { label: "Link", text: "Link", keys: "K", action: "link" },
  { label: "Bulleted list", text: "• List", action: "bullets" },
  { label: "Numbered list", text: "1. List", action: "numbers" },
  { label: "Quote", text: "Quote", action: "quote" },
  { label: "Code", text: "Code", action: "code" },
];

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform);
const noSubscribe = () => () => {};
/** Platform for shortcut labels: the server renders "Ctrl+", the browser corrects it after hydration. */
const useIsMac = () => useSyncExternalStore(noSubscribe, isMac, () => false);

export function MarkdownEditor({ name, label, initial, hint, required, preview, upload }: Props) {
  const { state } = useManageFormState();
  const submitted = state && !state.ok ? state.values?.[name] : undefined;
  const error = state && !state.ok ? state.errors?.[name] : undefined;
  const value = submitted ?? initial ?? "";
  const area = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [rendered, setRendered] = useState<PreviewResult | null>(null);
  const [previewing, startPreview] = useTransition();
  const [imageOpen, setImageOpen] = useState(false);
  const id = `field-${name}`;
  const mac = useIsMac();

  /** Replaces the selection, keeps the textarea's undo history and fires `input`. */
  function replace(start: number, end: number, text: string, select?: [number, number]) {
    const el = area.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
    // execCommand keeps native undo; setRangeText is the fallback where it is unavailable.
    if (!document.execCommand?.("insertText", false, text)) {
      el.setRangeText(text, start, end, "end");
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (select) el.setSelectionRange(start + select[0], start + select[1]);
  }

  function wrap(before: string, after: string, placeholder: string) {
    const el = area.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = el.value.slice(s, e) || placeholder;
    replace(s, e, `${before}${selected}${after}`, [before.length, before.length + selected.length]);
  }

  /** Adds a prefix to every selected line (headings, lists, quotes). */
  function prefixLines(prefix: (index: number) => string) {
    const el = area.current;
    if (!el) return;
    const start = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const nl = el.value.indexOf("\n", el.selectionEnd);
    const end = nl === -1 ? el.value.length : nl;
    const lines = el.value.slice(start, end).split("\n");
    const text = lines
      .map((line, i) => `${prefix(i)}${line.replace(/^(#{1,6} |> |- |\d+\. )/, "")}`)
      .join("\n");
    replace(start, end, text, [0, text.length]);
  }

  function link() {
    const el = area.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const selected = el.value.slice(s, e) || "link text";
    const text = `[${selected}](https://)`;
    // Select the address so the editor can paste over it.
    replace(s, e, text, [selected.length + 3, text.length - 1]);
  }

  function insertBlock(markdown: string) {
    const el = area.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e } = el;
    const before = el.value.slice(0, s);
    const lead =
      before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    replace(s, e, `${lead}${markdown}\n\n`);
  }

  function apply(action: ToolAction) {
    switch (action) {
      case "bold":
        return wrap("**", "**", "bold text");
      case "italic":
        return wrap("_", "_", "italic text");
      case "h2":
        return prefixLines(() => "## ");
      case "h3":
        return prefixLines(() => "### ");
      case "link":
        return link();
      case "bullets":
        return prefixLines(() => "- ");
      case "numbers":
        return prefixLines((i) => `${i + 1}. `);
      case "quote":
        return prefixLines(() => "> ");
      case "code":
        return wrap("`", "`", "code");
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(mac ? event.metaKey : event.ctrlKey) || event.altKey || event.shiftKey) return;
    const tool = TOOLS.find((t) => t.keys?.toLowerCase() === event.key.toLowerCase());
    if (!tool) return;
    event.preventDefault();
    apply(tool.action);
  }

  function showPreview() {
    setMode("preview");
    const markdown = area.current?.value ?? "";
    startPreview(async () => {
      try {
        setRendered(await preview(markdown));
      } catch {
        setRendered({ ok: false, message: "The preview could not be loaded. Try again." });
      }
    });
  }

  const mod = mac ? "⌘" : "Ctrl+";
  const tab = (active: boolean) =>
    cn(
      "type-menu border-b-2 px-12 py-6",
      active ? "border-accent text-heading" : "border-transparent text-body hover:text-heading",
    );

  return (
    <div className="flex flex-col gap-6">
      <label htmlFor={id} className="type-label text-heading">
        {label}
        {required ? (
          <span className="text-accent" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      <div className="flex flex-wrap items-center justify-between gap-8 border border-b-0 border-border bg-surface-soft px-8 py-6">
        <div
          role="toolbar"
          aria-label="Formatting"
          aria-controls={id}
          className="flex flex-wrap gap-6"
        >
          {TOOLS.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => apply(t.action)}
              disabled={mode === "preview"}
              aria-label={t.label}
              aria-keyshortcuts={t.keys ? `${mac ? "Meta" : "Control"}+${t.keys}` : undefined}
              title={t.keys ? `${t.label} (${mod}${t.keys})` : t.label}
              className={cn(
                "type-label h-[32px] min-w-[32px] border border-border bg-surface px-8 text-heading hover:border-heading disabled:opacity-50",
                t.text === "B" && "font-bold",
                t.text === "I" && "italic",
              )}
            >
              {t.text}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setImageOpen((open) => !open)}
            disabled={mode === "preview"}
            aria-expanded={imageOpen}
            aria-controls={`${id}-image`}
            className="type-label h-[32px] border border-border bg-surface px-8 text-heading hover:border-heading disabled:opacity-50"
          >
            Image
          </button>
        </div>
        <div className="flex">
          <button
            type="button"
            className={tab(mode === "write")}
            aria-pressed={mode === "write"}
            onClick={() => setMode("write")}
          >
            Write
          </button>
          <button
            type="button"
            className={tab(mode === "preview")}
            aria-pressed={mode === "preview"}
            onClick={showPreview}
          >
            Preview
          </button>
        </div>
      </div>
      {imageOpen && mode === "write" ? (
        <ImagePanel
          id={`${id}-image`}
          upload={upload}
          onInserted={(markdown) => {
            insertBlock(markdown);
            setImageOpen(false);
          }}
        />
      ) : null}
      <textarea
        key={`${name}:${value}`}
        ref={area}
        id={id}
        name={name}
        defaultValue={value}
        required={required}
        rows={20}
        onKeyDown={onKeyDown}
        hidden={mode === "preview"}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") ||
          undefined
        }
        className={cn(
          "type-input w-full rounded-none border bg-surface px-14 py-12 font-mono text-body outline-none focus:border-accent",
          error ? "border-accent" : "border-border",
        )}
      />
      {mode === "preview" ? (
        <div
          aria-live="polite"
          aria-busy={previewing}
          className="min-h-[320px] border border-border bg-surface px-22 py-20"
        >
          {previewing ? (
            <p className="type-body m-0 text-meta">Rendering preview…</p>
          ) : rendered?.ok ? (
            <>
              {rendered.imagesWithoutAlt ? (
                <p role="alert" className="type-label m-0 mb-12 text-accent">
                  {rendered.imagesWithoutAlt} image
                  {rendered.imagesWithoutAlt === 1 ? " has" : "s have"} no alt text; publishing will
                  refuse them.
                </p>
              ) : null}
              {rendered.node}
            </>
          ) : (
            <p className="type-body m-0 text-meta">{rendered?.message ?? ""}</p>
          )}
        </div>
      ) : null}
      {hint ? (
        <p id={`${id}-hint`} className="type-label m-0 text-meta">
          {hint} Shortcuts: {mod}B bold, {mod}I italic, {mod}K link.
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="type-label m-0 text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Uploads one image to the image library and inserts its Markdown at the cursor. Its inputs have
 * no `name`, so they are never submitted with the post form itself.
 */
function ImagePanel({
  id,
  upload,
  onInserted,
}: {
  id: string;
  upload: UploadAction;
  onInserted: (markdown: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [alt, setAlt] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, startUpload] = useTransition();

  function send() {
    const chosen = file.current?.files?.[0];
    if (!chosen) return setMessage("Choose an image file.");
    if (!alt.trim()) return setMessage("Describe the image for readers who can't see it.");
    setMessage(null);
    startUpload(async () => {
      try {
        const body = chosen.size > SHRINK_OVER_BYTES ? await shrink(chosen) : chosen;
        const form = new FormData();
        form.set("image", body);
        form.set("alt", alt.trim());
        const result = await upload(null, form);
        if (result?.ok && result.markdown) onInserted(result.markdown);
        else if (result && !result.ok) {
          setMessage(Object.values(result.errors ?? {})[0] ?? "Upload failed. Try again.");
        }
      } catch {
        setMessage("Upload failed. Try again.");
      }
    });
  }

  return (
    <div
      id={id}
      role="group"
      aria-label="Insert an image"
      className="flex flex-wrap items-end gap-12 border border-b-0 border-border bg-surface px-12 py-12"
    >
      <div className="flex flex-col gap-6">
        <label htmlFor={`${id}-file`} className="type-label text-heading">
          Image file
        </label>
        <input
          ref={file}
          id={`${id}-file`}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          className="type-input text-body"
        />
      </div>
      <div className="flex min-w-[240px] flex-1 flex-col gap-6">
        <label htmlFor={`${id}-alt`} className="type-label text-heading">
          Alt text
        </label>
        <input
          id={`${id}-alt`}
          value={alt}
          maxLength={200}
          onChange={(e) => setAlt(e.target.value)}
          className="type-input h-input border border-border bg-surface px-14 text-body"
        />
      </div>
      <button
        type="button"
        onClick={send}
        disabled={busy}
        className="type-button h-input bg-accent px-20 text-on-accent disabled:opacity-60"
      >
        {busy ? "Uploading…" : "Upload and insert"}
      </button>
      {message ? (
        <p role="alert" className="type-label m-0 w-full text-accent">
          {message}
        </p>
      ) : null}
    </div>
  );
}

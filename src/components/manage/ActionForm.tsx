"use client";

import { createContext, useActionState, useContext, type ReactNode } from "react";
import { TextField } from "@/components/ui/TextField";
import { cn } from "@/lib/cn";

/**
 * Form shell for the /manage route (feature 003 research.md R-03). Wraps `useActionState` so a
 * failed save keeps what the editor typed (fields re-fill from `state.values`), shows field errors
 * next to their inputs, whole-form errors at the top, and a conflict banner when the item changed
 * since it was loaded. Imported only by /manage pages: never part of a public bundle (§10.3 v4).
 */
export type ManageActionState =
  | { ok: true; markdown?: string }
  | {
      ok: false;
      errors?: Record<string, string>;
      values?: Record<string, string>;
      conflict?: true;
    }
  | null;

type Action = (state: ManageActionState, form: FormData) => Promise<ManageActionState>;

const FormState = createContext<{ state: ManageActionState; pending: boolean }>({
  state: null,
  pending: false,
});

export function useManageFormState() {
  return useContext(FormState);
}

export function ManageForm({
  action,
  children,
  className,
  label,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  /** Accessible name for the form (e.g. "Post details"). */
  label: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formError = state && !state.ok ? state.errors?._form : undefined;
  return (
    <FormState.Provider value={{ state, pending }}>
      <form
        action={formAction}
        aria-label={label}
        aria-busy={pending || undefined}
        className={cn("flex flex-col gap-16", className)}
      >
        {state && !state.ok && state.conflict ? (
          <p role="alert" className="type-body m-0 border border-accent p-12 text-heading">
            This item changed since you opened it. Reload to see the latest version. Your changes
            are still in the form below.
          </p>
        ) : null}
        {formError ? (
          <p role="alert" className="type-body m-0 border border-accent p-12 text-heading">
            {formError}
          </p>
        ) : null}
        {state && state.ok && state.markdown ? (
          <div role="status" className="flex flex-col gap-6">
            <label htmlFor="markdown-snippet" className="type-label text-heading">
              Uploaded. Paste this into a post body:
            </label>
            <input
              id="markdown-snippet"
              readOnly
              value={state.markdown}
              className="type-input h-input w-full border border-border bg-surface px-14 text-body"
            />
          </div>
        ) : null}
        {children}
      </form>
    </FormState.Provider>
  );
}

/** Current value of a field: what the editor last submitted, else the saved value. */
function useFieldValue(name: string, initial: string | undefined) {
  const { state } = useManageFormState();
  const submitted = state && !state.ok ? state.values?.[name] : undefined;
  const error = state && !state.ok ? state.errors?.[name] : undefined;
  const value = submitted ?? initial ?? "";
  // Remount when the value changes so the uncontrolled input shows it after a failed save.
  return { value, error, key: `${name}:${value}` };
}

export function Field({
  name,
  label,
  initial,
  multiline,
  rows,
  type = "text",
  required,
  maxLength,
  hint,
}: {
  name: string;
  label: string;
  initial?: string | null;
  multiline?: boolean;
  rows?: number;
  type?: string;
  required?: boolean;
  maxLength?: number;
  hint?: string;
}) {
  const { value, error, key } = useFieldValue(name, initial ?? undefined);
  const id = `field-${name}`;
  return multiline ? (
    <TextField
      key={key}
      id={id}
      name={name}
      label={label}
      multiline
      rows={rows ?? 6}
      defaultValue={value}
      required={required}
      maxLength={maxLength}
      hint={hint}
      error={error}
      className="h-auto py-12"
    />
  ) : (
    <TextField
      key={key}
      id={id}
      name={name}
      label={label}
      type={type}
      defaultValue={value}
      required={required}
      maxLength={maxLength}
      hint={hint}
      error={error}
    />
  );
}

export function Select({
  name,
  label,
  initial,
  options,
  required,
  emptyLabel,
}: {
  name: string;
  label: string;
  initial?: string | null;
  options: { value: string; label: string }[];
  required?: boolean;
  /** Adds a first, empty option with this label. */
  emptyLabel?: string;
}) {
  const { value, error, key } = useFieldValue(name, initial ?? undefined);
  const id = `field-${name}`;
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
      <select
        key={key}
        id={id}
        name={name}
        defaultValue={value}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(
          "type-input h-input w-full rounded-none border bg-surface px-14 text-body",
          error ? "border-accent" : "border-border",
        )}
      >
        {emptyLabel !== undefined ? <option value="">{emptyLabel}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`${id}-error`} className="type-label m-0 text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({
  name,
  label,
  initial,
}: {
  name: string;
  label: string;
  initial?: boolean;
}) {
  const { state } = useManageFormState();
  const submitted = state && !state.ok ? state.values?.[name] : undefined;
  const checked = submitted !== undefined ? submitted === "true" : Boolean(initial);
  const id = `field-${name}`;
  return (
    <div className="flex items-center gap-12">
      {/* The hidden "false" comes first; a checked box sends "true" after it (last value wins). */}
      <input type="hidden" name={name} value="false" />
      <input
        key={`${name}:${checked}`}
        id={id}
        type="checkbox"
        name={name}
        value="true"
        defaultChecked={checked}
        className="size-16 accent-accent"
      />
      <label htmlFor={id} className="type-label text-heading">
        {label}
      </label>
    </div>
  );
}

export function SubmitButton({
  children,
  name,
  value,
  variant = "primary",
}: {
  children: ReactNode;
  name?: string;
  value?: string;
  variant?: "primary" | "secondary";
}) {
  const { pending } = useManageFormState();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={cn(
        "type-button h-button self-start px-22 transition-colors duration-base disabled:opacity-60",
        variant === "primary"
          ? "bg-accent text-on-accent hover:shadow-press"
          : "border border-border bg-surface text-heading hover:border-heading",
      )}
    >
      {pending ? "Working…" : children}
    </button>
  );
}

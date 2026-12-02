import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface BaseProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Visually hide the label (it stays available to assistive tech). */
  hideLabel?: boolean;
  variant?: "default" | "form";
}

type InputProps = BaseProps & { multiline?: false } & Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "id"
  >;
type AreaProps = BaseProps & { multiline: true } & Omit<
    TextareaHTMLAttributes<HTMLTextAreaElement>,
    "id"
  >;

/**
 * Square text input or textarea with a programmatic label and announced error
 * (Locapitol TextField; constitution §5.7).
 */
export function TextField(props: InputProps | AreaProps) {
  const { id, label, error, hint, required, hideLabel, variant = "default", className } = props;
  const describedBy =
    [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") ||
    undefined;
  const fieldClass = cn(
    "type-input w-full rounded-none border bg-surface px-14 text-body outline-none transition-colors duration-base placeholder:text-meta focus:border-accent",
    variant === "form" ? "h-button border-hairline" : "h-input border-border",
    error && "border-accent",
    className,
  );
  const shared = {
    id,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };

  return (
    <div className="flex flex-col gap-6">
      <label htmlFor={id} className={cn("type-label text-heading", hideLabel && "sr-only")}>
        {label}
        {required ? (
          <span className="text-accent" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {props.multiline ? (
        <textarea
          {...stripBase(props)}
          {...shared}
          className={cn(fieldClass, "h-textarea resize-y py-8")}
        />
      ) : (
        <input {...stripBase(props)} {...shared} className={fieldClass} />
      )}
      {hint ? (
        <p id={`${id}-hint`} className="type-small m-0 text-meta">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="type-small m-0 text-heading" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function stripBase<T extends BaseProps & { multiline?: boolean; className?: string }>(props: T) {
  const { id, label, error, hint, hideLabel, variant, multiline, className, required, ...rest } =
    props;
  return rest;
}

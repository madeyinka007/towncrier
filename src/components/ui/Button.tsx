import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "form";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  block?: boolean;
  children: ReactNode;
}

const VARIANT: Record<ButtonVariant, string> = {
  primary: "type-button",
  form: "type-button-form",
};

/**
 * The site's only button style (Locapitol Button): square, solid accent, uppercase. Hover darkens
 * with `shadow-press`; there is no secondary button — use a text link for lesser actions.
 */
export function Button({
  variant = "primary",
  block = false,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-button cursor-pointer items-center justify-center rounded-none border-0 bg-accent px-20 text-on-accent transition-shadow duration-base hover:shadow-press disabled:cursor-not-allowed disabled:opacity-60",
        VARIANT[variant],
        block && "w-full",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

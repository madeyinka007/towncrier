import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Centred 1170px content column with 15px side padding below lg (constitution §5.4). */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("mx-auto w-full max-w-content px-container lg:px-0", className)}>
      {children}
    </div>
  );
}

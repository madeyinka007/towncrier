import Image from "next/image";
import Link from "next/link";
import { SITE } from "@/config/site";
import { cn } from "@/lib/cn";

/** Towncrier wordmark from the brand assets (constitution Principle IV). */
export function Logo({
  size = "header",
  className,
}: {
  size?: "header" | "footer";
  className?: string;
}) {
  return (
    <Link
      href="/"
      className={cn("touch-target relative inline-flex", className)}
      aria-label={`${SITE.name} home`}
    >
      <Image
        src={SITE.logo.onLight}
        alt=""
        width={SITE.logo.width}
        height={SITE.logo.height}
        unoptimized
        className={cn("w-auto", size === "header" ? "h-logo" : "h-logo-footer")}
      />
    </Link>
  );
}

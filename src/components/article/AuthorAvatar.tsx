import Image from "next/image";
import { initials } from "@/lib/initials";
import { cn } from "@/lib/cn";

const SIZE = {
  sm: { box: "size-button type-caption", px: 40 },
  md: { box: "size-avatar-sm type-label font-semibold", px: 48 },
  lg: { box: "size-avatar-lg type-article-title", px: 160 },
} as const;

/**
 * Round author avatar: the photo when one is set, otherwise initials on the placeholder colour
 * (feature 002 design). Decorative next to the visible name, so `alt=""`.
 */
export function AuthorAvatar({
  name,
  publicId,
  size = "sm",
}: {
  name: string;
  publicId: string | null;
  size?: keyof typeof SIZE;
}) {
  const { box, px } = SIZE[size];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex flex-none items-center justify-center overflow-hidden rounded-circle bg-surface-hover text-heading",
        box,
      )}
    >
      {publicId ? (
        <Image src={publicId} alt="" width={px} height={px} className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

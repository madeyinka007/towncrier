import Image from "next/image";
import { cn } from "@/lib/cn";

interface PostImageProps {
  publicId: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}

/**
 * 3:2 thumbnail from Cloudinary (constitution §10.2): reserved space, placeholder colour, lazy
 * by default. Exactly one image per page — the LCP image — may set `priority`.
 */
export function PostImage({ publicId, alt, sizes, priority = false, className }: PostImageProps) {
  return (
    <div className={cn("relative aspect-card overflow-hidden bg-surface-placeholder", className)}>
      {publicId ? (
        <Image
          src={publicId}
          alt={alt}
          fill
          sizes={sizes}
          preload={priority}
          fetchPriority={priority ? "high" : undefined}
          loading={priority ? "eager" : undefined}
          className="object-cover"
        />
      ) : null}
    </div>
  );
}

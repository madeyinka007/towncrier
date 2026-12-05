/**
 * next/image loader for Cloudinary (research.md R-11, constitution §10.2). Uses only the public
 * cloud name; `src` is a Cloudinary public_id. Absolute or root-relative URLs pass through so
 * local assets (logos) still work.
 */
interface LoaderArgs {
  src: string;
  width: number;
  quality?: number;
}

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "demo";

export function cloudinaryUrl(publicId: string, transformations: string): string {
  const id = publicId.replace(/^cloudinary:/, "").replace(/^\/+/, "");
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/${transformations}/${id}`;
}

export default function cloudinaryLoader({ src, width, quality }: LoaderArgs): string {
  if (src.startsWith("/") || /^https?:\/\//.test(src)) {
    return src.startsWith("/") ? `${src}${src.includes("?") ? "&" : "?"}w=${width}` : src;
  }
  return cloudinaryUrl(src, `f_auto,q_${quality ?? "auto"},w_${width},c_limit`);
}

/** 1200×630 social image crop (constitution §9.1). */
export function ogImageUrl(publicId: string): string {
  return cloudinaryUrl(publicId, "f_jpg,q_auto,c_fill,g_auto,w_1200,h_630");
}

/** Square author photo for ProfilePage structured data (feature 002). */
export function avatarUrl(publicId: string): string {
  return cloudinaryUrl(publicId, "f_jpg,q_auto,c_fill,g_face,w_400,h_400");
}

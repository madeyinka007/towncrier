/**
 * Image format from the file's first bytes (feature 003 research.md R-08, data-model.md
 * Upload.file). Neither the file name nor the browser-supplied type is trusted: a renamed text,
 * HTML or SVG file is not an image here. Only the four formats constitution §11.6 allows.
 */
export type ImageFormat = "jpg" | "png" | "webp" | "avif";

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

export function detectImageFormat(bytes: Uint8Array): ImageFormat | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => bytes[i] === b)) return "png";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  // ISO-BMFF: [size][ftyp][major brand][minor version][compatible brands…]
  if (ascii(bytes, 4, 4) === "ftyp") {
    const size = ((bytes[0]! << 24) | (bytes[1]! << 16) | (bytes[2]! << 8) | bytes[3]!) >>> 0;
    const end = Math.min(size, bytes.length, 64);
    const brands = [ascii(bytes, 8, 4)];
    for (let i = 16; i + 4 <= end; i += 4) brands.push(ascii(bytes, i, 4));
    if (brands.some((b) => b === "avif" || b === "avis")) return "avif";
  }
  return null;
}

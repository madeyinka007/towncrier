import { describe, expect, it, vi } from "vitest";

vi.mock("cloudinary", () => ({ v2: { config: () => {}, uploader: {} } }));

const { assertUploadableBytes, ImageRejectedError, MAX_IMAGE_BYTES } = await import("./cloudinary");

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

describe("assertUploadableBytes (server-side upload checks, feature 003 R-08)", () => {
  it("accepts a real image within the limit", () => {
    expect(() => assertUploadableBytes(new Uint8Array(PNG))).not.toThrow();
  });

  it("refuses files over 10 MB, whatever the browser did", () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(PNG.subarray(0, 8));
    expect(() => assertUploadableBytes(big)).toThrow(ImageRejectedError);
    expect(() => assertUploadableBytes(big)).toThrow(/limit is 10 MB/);
  });

  it("refuses empty files and non-images", () => {
    expect(() => assertUploadableBytes(new Uint8Array())).toThrow(/empty/);
    expect(() => assertUploadableBytes(new TextEncoder().encode("not an image at all"))).toThrow(
      /not a JPG, PNG, WebP or AVIF/,
    );
  });
});

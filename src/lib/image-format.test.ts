import { describe, expect, it } from "vitest";
import { detectImageFormat } from "./image-format";

const bytes = (...parts: Array<number[] | string>) =>
  new Uint8Array(
    parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );
const pad = (n: number) => new Array(n).fill(0);

describe("detectImageFormat (feature 003 research.md R-08)", () => {
  it("recognises the four allowed formats by their first bytes", () => {
    expect(detectImageFormat(bytes([0xff, 0xd8, 0xff, 0xe0], pad(12)))).toBe("jpg");
    expect(detectImageFormat(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], pad(8)))).toBe(
      "png",
    );
    expect(detectImageFormat(bytes("RIFF", [0x10, 0, 0, 0], "WEBPVP8 "))).toBe("webp");
    expect(
      detectImageFormat(bytes([0, 0, 0, 0x1c], "ftypavif", [0, 0, 0, 0], "avifmif1miaf")),
    ).toBe("avif");
    // Major brand mif1 with avif listed as compatible.
    expect(detectImageFormat(bytes([0, 0, 0, 0x18], "ftypmif1", [0, 0, 0, 0], "miafavif"))).toBe(
      "avif",
    );
  });

  it("rejects everything else, whatever the file is called", () => {
    expect(detectImageFormat(bytes("Hello, this is a text file renamed to .jpg"))).toBeNull();
    expect(detectImageFormat(bytes("<!doctype html><html><body>"))).toBeNull();
    expect(detectImageFormat(bytes('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull();
    expect(detectImageFormat(bytes("GIF89a", pad(10)))).toBeNull();
    expect(detectImageFormat(bytes("%PDF-1.7", pad(10)))).toBeNull();
    expect(
      detectImageFormat(bytes([0, 0, 0, 0x18], "ftypheic", [0, 0, 0, 0], "mif1heic")),
    ).toBeNull();
    expect(detectImageFormat(bytes("RIFF", [0, 0, 0, 0], "WAVEfmt "))).toBeNull();
  });

  it("rejects empty and truncated input", () => {
    expect(detectImageFormat(new Uint8Array())).toBeNull();
    expect(detectImageFormat(bytes([0xff, 0xd8, 0xff]))).toBeNull();
  });
});

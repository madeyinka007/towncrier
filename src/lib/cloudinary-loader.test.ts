import { describe, expect, it } from "vitest";
import cloudinaryLoader, { cloudinaryUrl, ogImageUrl } from "./cloudinary-loader";

describe("cloudinary loader", () => {
  it("builds width-based auto-format URLs for public ids", () => {
    expect(cloudinaryLoader({ src: "towncrier/local/bank", width: 640 })).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_640,c_limit/towncrier/local/bank",
    );
  });

  it("strips the cloudinary: marker used in article bodies", () => {
    expect(cloudinaryUrl("cloudinary:a/b", "w_10")).toBe(
      "https://res.cloudinary.com/demo/image/upload/w_10/a/b",
    );
  });

  it("passes local files through with a width hint", () => {
    expect(cloudinaryLoader({ src: "/brand/logo.png", width: 320 })).toBe("/brand/logo.png?w=320");
  });

  it("builds the 1200x630 OG crop", () => {
    expect(ogImageUrl("x")).toContain("w_1200,h_630");
  });
});

import { describe, expect, it } from "vitest";
import { bodyHash, commentInput, countLinks } from "./comments";

const ok = {
  postId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b",
  authorName: "Ada",
  body: "Great piece.",
};

describe("commentInput (data-model.md § Validation schemas)", () => {
  it("accepts a valid comment, trims, normalises newlines and drops an empty email", () => {
    expect(
      commentInput.parse({
        ...ok,
        authorName: "  Ada  ",
        body: "Line one\r\nLine two ",
        authorEmail: "",
      }),
    ).toMatchObject({
      authorName: "Ada",
      body: "Line one\nLine two",
      authorEmail: undefined,
      website: "",
    });
  });

  it("enforces the boundaries: name 1–80, body 2–2000, valid email", () => {
    expect(commentInput.safeParse({ ...ok, authorName: "" }).success).toBe(false);
    expect(commentInput.safeParse({ ...ok, authorName: "x".repeat(80) }).success).toBe(true);
    expect(commentInput.safeParse({ ...ok, authorName: "x".repeat(81) }).success).toBe(false);
    expect(commentInput.safeParse({ ...ok, body: "x" }).success).toBe(false);
    expect(commentInput.safeParse({ ...ok, body: "xy" }).success).toBe(true);
    expect(commentInput.safeParse({ ...ok, body: "x".repeat(2001) }).success).toBe(false);
    expect(commentInput.safeParse({ ...ok, authorEmail: "not-an-email" }).success).toBe(false);
  });

  it("keeps a <script> payload as inert text (rendered as plain text later)", () => {
    const body = "<script>alert(1)</script>";
    expect(commentInput.parse({ ...ok, body }).body).toBe(body);
  });

  it("rejects malformed post ids", () => {
    expect(commentInput.safeParse({ ...ok, postId: "1; DROP TABLE comments" }).success).toBe(false);
  });
});

describe("spam signals", () => {
  it("counts links", () => {
    expect(countLinks("see https://a.test and www.b.test and http://c.test")).toBe(3);
    expect(countLinks("no links here")).toBe(0);
  });

  it("hashes bodies case- and whitespace-insensitively", () => {
    expect(bodyHash("Great   piece")).toBe(bodyHash("great piece "));
    expect(bodyHash("Great piece")).not.toBe(bodyHash("Great pieces"));
  });
});

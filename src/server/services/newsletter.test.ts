import { describe, expect, it } from "vitest";
import { newsletterInput } from "./newsletter";

describe("newsletterInput (data-model.md § Validation schemas)", () => {
  it("trims and lowercases the email", () => {
    expect(newsletterInput.parse({ email: "  Ada@Example.ORG ", source: "/" }).email).toBe(
      "ada@example.org",
    );
  });

  it.each(["", "not-an-email", "a@", "@b.c", "a b@c.d", `${"x".repeat(250)}@example.org`])(
    "rejects %j",
    (email) => {
      expect(newsletterInput.safeParse({ email, source: "/" }).success).toBe(false);
    },
  );

  it("keeps a valid same-site source path and replaces anything else with /", () => {
    expect(newsletterInput.parse({ email: "a@b.co", source: "/category/business" }).source).toBe(
      "/category/business",
    );
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "javascript:alert(1)",
      "x".repeat(300),
    ]) {
      expect(newsletterInput.parse({ email: "a@b.co", source: bad }).source).toBe("/");
    }
  });

  it("carries the honeypot value", () => {
    expect(
      newsletterInput.parse({ email: "a@b.co", source: "/", company: "ACME bot" }).company,
    ).toBe("ACME bot");
    expect(newsletterInput.parse({ email: "a@b.co", source: "/" }).company).toBe("");
  });
});

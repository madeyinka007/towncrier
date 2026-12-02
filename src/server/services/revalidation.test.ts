import { describe, expect, it } from "vitest";
import { isAuthorizedBearer, revalidateInput } from "./revalidation";

describe("revalidateInput", () => {
  it("accepts known tags", () => {
    expect(
      revalidateInput.safeParse({
        tags: ["posts", "nav", "post:3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b"],
      }).success,
    ).toBe(true);
  });

  it.each([
    { tags: [] },
    { tags: ["everything"] },
    { tags: ["posts; DROP TABLE posts"] },
    { tags: Array.from({ length: 51 }, () => "posts") },
    { nope: true },
  ])("rejects %j", (input) => {
    expect(revalidateInput.safeParse(input).success).toBe(false);
  });
});

describe("isAuthorizedBearer", () => {
  const secret = "s".repeat(40);
  it("accepts only the exact bearer secret", () => {
    expect(isAuthorizedBearer(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedBearer(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isAuthorizedBearer(secret, secret)).toBe(false);
    expect(isAuthorizedBearer(null, secret)).toBe(false);
  });
});

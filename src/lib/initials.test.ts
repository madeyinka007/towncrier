import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first and last name initials", () => {
    expect(initials("Amara Okafor")).toBe("AO");
    expect(initials("  ada  ")).toBe("A");
    expect(initials("Mary Ann de Souza")).toBe("MS");
    expect(initials("")).toBe("");
  });
});

import { describe, expect, it } from "vitest";
import { signTimestamp, verifyTimestamp } from "./form-signature";

const SECRET = "s".repeat(40);
const t0 = new Date("2026-12-02T10:00:00Z");
const after = (ms: number) => new Date(t0.getTime() + ms);

describe("form signature (research.md R-07)", () => {
  const token = signTimestamp(SECRET, t0);

  it("accepts a submission between 3 seconds and 24 hours", () => {
    expect(verifyTimestamp(token, SECRET, { now: after(3_000) })).toBe("ok");
    expect(verifyTimestamp(token, SECRET, { now: after(86_400_000) })).toBe("ok");
  });

  it("rejects too-fast and expired submissions", () => {
    expect(verifyTimestamp(token, SECRET, { now: after(2_999) })).toBe("too-fast");
    expect(verifyTimestamp(token, SECRET, { now: after(86_400_001) })).toBe("expired");
  });

  it("rejects tampered, foreign and malformed tokens", () => {
    const [issued, mac] = token.split(".");
    const earlier = `${Number(issued) - 60_000}.${mac}`;
    expect(verifyTimestamp(earlier, SECRET, { now: after(10_000) })).toBe("invalid");
    expect(verifyTimestamp(token, "x".repeat(40), { now: after(10_000) })).toBe("invalid");
    for (const bad of [undefined, null, "", "123.abc", "<script>", `${issued}.${mac}x`]) {
      expect(verifyTimestamp(bad, SECRET, { now: after(10_000) })).toBe("invalid");
    }
  });
});

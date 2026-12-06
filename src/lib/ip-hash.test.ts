import { describe, expect, it } from "vitest";
import { clientIpFrom, hashIp, ipHashFrom } from "./ip-hash";

describe("ip hashing", () => {
  it("reads only the trusted header and takes the left-most address", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.7, 10.0.0.1", "x-forwarded-for": "6.6.6.6" });
    expect(clientIpFrom(h, "x-real-ip")).toBe("203.0.113.7");
    expect(clientIpFrom(new Headers({ "x-forwarded-for": "6.6.6.6" }), "x-real-ip")).toBeNull();
  });

  it("counts from the right of an appended chain so a forged left side is ignored", () => {
    const h = new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1" });
    expect(clientIpFrom(h, "x-forwarded-for", 1)).toBe("10.0.0.1");
    expect(clientIpFrom(h, "x-forwarded-for", 2)).toBe("203.0.113.7");
    expect(clientIpFrom(h, "x-forwarded-for", 4)).toBeNull();
    expect(ipHashFrom(h, "x-forwarded-for", "s", 2)).toBe(hashIp("203.0.113.7", "s"));
  });

  it("produces a stable keyed hash that never contains the IP", () => {
    const a = hashIp("203.0.113.7", "secret-a");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain("203");
    expect(hashIp("203.0.113.7", "secret-a")).toBe(a);
    expect(hashIp("203.0.113.7", "secret-b")).not.toBe(a);
  });

  it("hashes a placeholder when the header is missing", () => {
    expect(ipHashFrom(new Headers(), "x-real-ip", "s")).toBe(hashIp("unknown", "s"));
  });
});

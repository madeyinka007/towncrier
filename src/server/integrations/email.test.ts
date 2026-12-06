import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

async function load(transport: string) {
  vi.resetModules();
  vi.doMock("@/config/env", () => ({
    env: {
      EMAIL_TRANSPORT: transport,
      EMAIL_FROM: "Towncrier <signin@example.org>",
      POSTMARK_SERVER_TOKEN: "token-123",
    },
  }));
  return import("./email");
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.doUnmock("@/config/env");
});

describe("email integration (research.md R-27)", () => {
  it("builds a plain-text and HTML sign-in email with the link and expiry", async () => {
    const { buildSignInEmail } = await load("log");
    const mail = buildSignInEmail("a@example.org", "http://localhost:3000/sign-in?token=abc");
    expect(mail.subject).toBe("Your Towncrier sign-in link");
    expect(mail.text).toContain("http://localhost:3000/sign-in?token=abc");
    expect(mail.text).toContain("15 minutes");
    expect(mail.html).toContain('href="http://localhost:3000/sign-in?token=abc"');
  });

  it("posts to Postmark with a timeout, no tracking and the server token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { sendSignInEmail } = await load("postmark");
    await sendSignInEmail("a@example.org", "https://x.test/sign-in?token=t");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.postmarkapp.com/email");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers["x-postmark-server-token"]).toBe("token-123");
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ To: "a@example.org", TrackOpens: false, TrackLinks: "None" });
  });

  it("throws when Postmark rejects the message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 422 })));
    const { sendSignInEmail } = await load("postmark");
    await expect(sendSignInEmail("a@example.org", "https://x.test")).rejects.toThrow("422");
  });
});

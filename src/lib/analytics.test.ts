import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  consentDefaultsScript,
  hasAnalyticsConsent,
  readConsent,
  setConsent,
  track,
} from "./analytics";

// Minimal browser globals for a node test environment.
let cookie = "";
const g = globalThis as unknown as { window?: unknown; document?: unknown; location?: unknown };

beforeEach(() => {
  cookie = "";
  g.document = {
    get cookie() {
      return cookie;
    },
    set cookie(v: string) {
      const [pair] = v.split(";");
      const [name, value] = (pair ?? "").split("=");
      const rest = cookie.split("; ").filter((c) => c && !c.startsWith(`${name}=`));
      if (!/Max-Age=0/.test(v)) rest.push(`${name}=${value}`);
      cookie = rest.join("; ");
    },
  };
  g.location = { protocol: "https:" };
  g.window = { gtag: vi.fn() };
});

afterEach(() => {
  delete g.window;
  delete g.document;
  delete g.location;
});

const gtagMock = () => (g.window as { gtag: ReturnType<typeof vi.fn> }).gtag;

describe("track()", () => {
  it("is a no-op without consent", () => {
    track("search", { search_term: "rates" });
    expect(gtagMock()).not.toHaveBeenCalled();
  });

  it("is a no-op without gtag even with consent", () => {
    cookie = "tc_consent=granted";
    (g.window as { gtag?: unknown }).gtag = undefined;
    expect(() => track("search", { search_term: "rates" })).not.toThrow();
  });

  it("sends the event once the visitor has consented", () => {
    setConsent("granted");
    expect(hasAnalyticsConsent()).toBe(true);
    track("article_share", { method: "x", post_slug: "a" });
    expect(gtagMock()).toHaveBeenCalledWith("event", "article_share", {
      method: "x",
      post_slug: "a",
    });
  });

  it("only accepts known event names and params at type level", () => {
    // @ts-expect-error unknown event names are rejected by the type system
    track("made_up_event", {});
    // @ts-expect-error params must match the event
    track("search", { email: "x@example.com" });
    expect(true).toBe(true);
  });
});

describe("consent", () => {
  it("setConsent updates Consent Mode and keeps ad signals denied", () => {
    setConsent("granted");
    expect(gtagMock()).toHaveBeenCalledWith("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
    expect(readConsent()).toBe("granted");
    setConsent("denied");
    expect(readConsent()).toBe("denied");
  });

  it("readConsent parses only exact values", () => {
    expect(readConsent("a=1; tc_consent=granted")).toBe("granted");
    expect(readConsent("tc_consent=grantedX")).toBeNull();
    expect(readConsent("")).toBeNull();
  });

  it("the head script defaults every signal to denied unless already granted", () => {
    const js = consentDefaultsScript();
    expect(js).toContain("'consent','default'");
    expect(js).toContain("ad_storage:'denied'");
    expect(js).toContain("analytics_storage:g");
  });
});

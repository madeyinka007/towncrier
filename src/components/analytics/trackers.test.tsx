import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReadDepthTracker } from "../article/ReadDepthTracker";
import { SearchTracker } from "./SearchTracker";
import { WebVitals } from "./WebVitals";

const gtag = vi.fn();
let observerCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;

vi.mock("next/web-vitals", () => ({
  useReportWebVitals: (cb: (m: { name: string; value: number; id: string }) => void) => {
    cb({ name: "LCP", value: 1234.4, id: "v1" });
  },
}));

beforeEach(() => {
  gtag.mockReset();
  (window as unknown as { gtag: unknown }).gtag = gtag;
  document.cookie = "tc_consent=granted; Path=/";
  observerCallback = null;
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
      observerCallback = cb;
    }
    observe() {}
    disconnect() {}
  };
});

describe("WebVitals", () => {
  it("reports each metric through track", () => {
    render(<WebVitals />);
    expect(gtag).toHaveBeenCalledWith("event", "web_vitals", {
      metric_name: "LCP",
      value: 1234,
      metric_id: "v1",
    });
  });
});

describe("ReadDepthTracker", () => {
  it("fires article_read_75 once at 75%, never twice", () => {
    render(
      <div id="body">
        <ReadDepthTracker slug="story" targetId="body" />
      </div>,
    );
    observerCallback?.([{ isIntersecting: false }]);
    expect(gtag).not.toHaveBeenCalled();
    observerCallback?.([{ isIntersecting: true }]);
    observerCallback?.([{ isIntersecting: true }]);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "article_read_75", { post_slug: "story" });
  });
});

describe("SearchTracker", () => {
  it("fires once with the term", () => {
    const { rerender } = render(<SearchTracker term="rates" />);
    rerender(<SearchTracker term="rates" />);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(gtag).toHaveBeenCalledWith("event", "search", { search_term: "rates" });
  });

  it("is silent when the term is empty", () => {
    render(<SearchTracker term={undefined} />);
    expect(gtag).not.toHaveBeenCalled();
  });

  it("sends nothing without consent", () => {
    document.cookie = "tc_consent=denied; Path=/";
    render(<SearchTracker term="rates" />);
    expect(gtag).not.toHaveBeenCalled();
  });
});

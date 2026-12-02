import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ViewBeacon } from "./ViewBeacon";

let observerCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;
const sendBeacon = vi.fn(() => true);

beforeEach(() => {
  vi.useFakeTimers();
  sendBeacon.mockClear();
  Object.defineProperty(navigator, "sendBeacon", { value: sendBeacon, configurable: true });
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) {
      observerCallback = cb;
    }
    observe() {}
    disconnect() {}
  };
});
afterEach(() => vi.useRealTimers());

const mount = () =>
  render(
    <div id="body">
      <ViewBeacon postId="3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b" targetId="body" />
    </div>,
  );

describe("ViewBeacon", () => {
  it("sends nothing before 5 seconds of visibility, then exactly one beacon", () => {
    mount();
    act(() => observerCallback?.([{ isIntersecting: true }]));
    act(() => vi.advanceTimersByTime(4_900));
    expect(sendBeacon).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    expect(sendBeacon).toHaveBeenCalledWith(
      "/api/views",
      JSON.stringify({ postId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b" }),
    );
    act(() => vi.advanceTimersByTime(60_000));
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });

  it("does not count time while the article is out of view", () => {
    mount();
    act(() => observerCallback?.([{ isIntersecting: true }]));
    act(() => vi.advanceTimersByTime(3_000));
    act(() => observerCallback?.([{ isIntersecting: false }]));
    act(() => vi.advanceTimersByTime(30_000));
    expect(sendBeacon).not.toHaveBeenCalled();
    act(() => observerCallback?.([{ isIntersecting: true }]));
    act(() => vi.advanceTimersByTime(2_100));
    expect(sendBeacon).toHaveBeenCalledTimes(1);
  });
});

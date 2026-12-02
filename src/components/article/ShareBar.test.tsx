import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShareBar, shareTargets } from "./ShareBar";

const canonical = "https://towncrier.example/article/story";

afterEach(() => {
  Reflect.deleteProperty(navigator, "share");
});

describe("share intent URLs", () => {
  it("carry the canonical URL tagged as social traffic", () => {
    const targets = Object.fromEntries(
      shareTargets(canonical, "Big Story").map((t) => [t.method, t.href]),
    );
    expect(decodeURIComponent(targets.facebook ?? "")).toContain(
      `${canonical}?utm_source=facebook&utm_medium=social`,
    );
    expect(decodeURIComponent(targets.x ?? "")).toContain("utm_source=x&utm_medium=social");
    expect(targets.linkedin).toMatch(
      /^https:\/\/www\.linkedin\.com\/sharing\/share-offsite\/\?url=/,
    );
    expect(targets.whatsapp).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(targets.email).toMatch(/^mailto:\?subject=Big%20Story&body=/);
  });
});

describe("ShareBar", () => {
  it("renders labelled links that open safely in a new tab", () => {
    render(<ShareBar canonical={canonical} title="Big Story" slug="story" />);
    const fb = screen.getByRole("link", { name: "Share on Facebook" });
    expect(fb).toHaveAttribute("target", "_blank");
    expect(fb).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("copy link: success and error states", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValueOnce(undefined);
    render(<ShareBar canonical={canonical} title="Big Story" slug="story" />);
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(`${canonical}?utm_source=copy_link&utm_medium=social`);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Link copied."));
    writeText.mockRejectedValueOnce(new Error("denied"));
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/Couldn't copy/));
  });

  it("offers native share only when navigator.share exists", async () => {
    const { unmount } = render(<ShareBar canonical={canonical} title="Big Story" slug="story" />);
    expect(screen.queryByRole("button", { name: "More sharing options" })).not.toBeInTheDocument();
    unmount();
    Object.defineProperty(navigator, "share", { value: vi.fn(async () => {}), configurable: true });
    render(<ShareBar canonical={canonical} title="Big Story" slug="story" />);
    expect(await screen.findByRole("button", { name: "More sharing options" })).toBeInTheDocument();
  });
});

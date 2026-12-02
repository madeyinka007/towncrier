import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LikeButton } from "./LikeButton";

const props = {
  postId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b",
  slug: "story",
  initialLiked: false,
  initialCount: 4,
};

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("LikeButton", () => {
  it("idle: shows the count and is not pressed", () => {
    render(<LikeButton {...props} action={vi.fn()} />);
    const button = screen.getByRole("button", { name: /^Like 4 likes$/ });
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("optimistic: updates immediately while pending, then reconciles to the server values", async () => {
    const d = deferred<{ ok: true; data: { liked: boolean; likeCount: number } }>();
    const action = vi.fn(() => d.promise);
    render(<LikeButton {...props} action={action} />);
    await userEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button")).toHaveTextContent("5");
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
    d.resolve({ ok: true, data: { liked: true, likeCount: 9 } });
    await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("9"));
    expect(action).toHaveBeenCalledWith({ postId: props.postId, liked: true });
  });

  it("error: reverts and announces the reason", async () => {
    const action = vi.fn(async () => ({
      ok: false as const,
      error: { code: "RATE_LIMITED" as const, message: "Please try again shortly." },
    }));
    render(<LikeButton {...props} action={action} />);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Please try again shortly."),
    );
    expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button")).toHaveTextContent("4");
  });

  it("no visitor cookie: explains that cookies are needed", async () => {
    const action = vi.fn(async () => ({
      ok: false as const,
      error: { code: "NO_VISITOR" as const, message: "Please enable cookies to like articles." },
    }));
    render(<LikeButton {...props} action={action} />);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Please enable cookies to like articles.",
      ),
    );
  });

  it("unlikes when already liked", async () => {
    const action = vi.fn(async () => ({ ok: true as const, data: { liked: false, likeCount: 3 } }));
    render(<LikeButton {...props} initialLiked action={action} />);
    await userEvent.click(screen.getByRole("button"));
    expect(action).toHaveBeenCalledWith({ postId: props.postId, liked: false });
    await waitFor(() =>
      expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false"),
    );
  });
});

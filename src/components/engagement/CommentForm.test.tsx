import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { CommentFormState } from "@/server/actions/comment-actions";
import { AWAITING_MODERATION, CommentForm } from "./CommentForm";

const base = {
  postId: "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b",
  slug: "story",
  signedTimestamp: "1764669600000.abc",
};

describe("CommentForm", () => {
  it("renders labelled fields, the hidden signed timestamp and a honeypot out of the a11y tree", () => {
    render(<CommentForm {...base} action={vi.fn()} />);
    expect(screen.getByLabelText(/^Comment/)).toHaveAttribute("name", "body");
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute("name", "authorName");
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute("type", "email");
    expect(document.querySelector('input[name="ts"]')).toHaveValue(base.signedTimestamp);
    expect(screen.queryByRole("textbox", { name: "Website" })).not.toBeInTheDocument();
  });

  it("announces field errors and keeps the reader's text", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({
      ok: false,
      error: {
        code: "VALIDATION",
        message: "Please fix the highlighted fields.",
        fieldErrors: { authorName: "Enter your name." },
      },
      values: { authorName: "", authorEmail: "", body: "My long comment" },
    }));
    render(<CommentForm {...base} action={action} />);
    await userEvent.type(screen.getByLabelText(/^Comment/), "My long comment");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() =>
      expect(screen.getByLabelText(/^Name/)).toHaveAccessibleDescription("Enter your name."),
    );
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^Comment/)).toHaveValue("My long comment");
  });

  it("shows the moderation notice and clears the comment on success", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({
      ok: true,
      data: { status: "pending" },
      submittedAt: 1,
    }));
    render(<CommentForm {...base} action={action} />);
    await userEvent.type(screen.getByLabelText(/^Comment/), "Nice article");
    await userEvent.type(screen.getByLabelText(/^Name/), "Ada");
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(AWAITING_MODERATION));
    expect(screen.getByLabelText(/^Comment/)).toHaveValue("");
  });

  it("shows a general error such as rate limiting", async () => {
    const action = vi.fn(async (): Promise<CommentFormState> => ({
      ok: false,
      error: { code: "RATE_LIMITED", message: "Please try again shortly." },
      values: { authorName: "Ada", authorEmail: "", body: "Hello there" },
    }));
    render(<CommentForm {...base} action={action} />);
    await userEvent.click(screen.getByRole("button", { name: "Post comment" }));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Please try again shortly."),
    );
  });
});

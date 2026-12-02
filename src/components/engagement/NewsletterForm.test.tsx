import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { NewsletterState } from "@/server/actions/newsletter-actions";
import { NewsletterForm } from "./NewsletterForm";

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

describe("NewsletterForm", () => {
  it("idle: labelled email field, hidden source, honeypot outside the a11y tree", () => {
    render(<NewsletterForm source="/category/business" action={vi.fn()} />);
    expect(screen.getByRole("textbox", { name: "Email address" })).toHaveAttribute("type", "email");
    expect(document.querySelector('input[name="source"]')).toHaveValue("/category/business");
    expect(screen.queryByRole("textbox", { name: "Company" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("pending, then success: shows the message and clears the field", async () => {
    const d = deferred<NewsletterState>();
    render(<NewsletterForm source="/" action={vi.fn(() => d.promise)} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Email address" }), "ada@example.org");
    await userEvent.click(screen.getByRole("button", { name: "Subscribe" }));
    expect(await screen.findByRole("button", { name: "Subscribing…" })).toBeDisabled();
    d.resolve({ ok: true, message: "Thanks — you're subscribed.", submittedAt: 1 });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Thanks — you're subscribed."),
    );
    expect(screen.getByRole("textbox", { name: "Email address" })).toHaveValue("");
  });

  it("field error: announced and associated, input kept", async () => {
    const action = vi.fn(async (): Promise<NewsletterState> => ({
      ok: false,
      code: "VALIDATION",
      message: "Enter a valid email address.",
      fieldError: "Enter a valid email address.",
      email: "nope",
    }));
    render(<NewsletterForm source="/" action={action} />);
    await userEvent.type(screen.getByRole("textbox", { name: "Email address" }), "nope");
    await userEvent.click(screen.getByRole("button", { name: "Subscribe" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Email address" })).toHaveAccessibleDescription(
        "Enter a valid email address.",
      ),
    );
    expect(screen.getByRole("textbox", { name: "Email address" })).toHaveValue("nope");
  });

  it("renders a no-JavaScript notice from the redirect", () => {
    render(<NewsletterForm source="/" action={vi.fn()} notice="subscribed" />);
    expect(screen.getByRole("status")).toHaveTextContent("Thanks — you're subscribed.");
  });
});

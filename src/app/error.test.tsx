import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import ErrorPage from "./error";

describe("error boundary", () => {
  it("never renders error details and retries via reset", async () => {
    const reset = vi.fn();
    const error = Object.assign(new Error("SELECT * FROM secrets failed at db.ts:42"), {
      digest: "abc",
    });
    render(<ErrorPage error={error} reset={reset} />);
    expect(screen.getByRole("alert")).not.toHaveTextContent(/secrets|db\.ts|SELECT/);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
  });
});

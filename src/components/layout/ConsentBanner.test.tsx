import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConsentBanner } from "./ConsentBanner";
import { CookieSettingsButton } from "./CookieSettingsButton";

const clearCookies = () => {
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
};

beforeEach(() => {
  clearCookies();
  (window as unknown as { gtag: unknown }).gtag = vi.fn();
});

describe("ConsentBanner", () => {
  it("shows when no choice exists and is a non-modal region", () => {
    render(<ConsentBanner initialChoice={null} />);
    expect(screen.getByRole("region", { name: "Cookie consent" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy-policy",
    );
  });

  it("Accept stores granted and updates Consent Mode", async () => {
    render(<ConsentBanner initialChoice={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(document.cookie).toContain("tc_consent=granted");
    expect((window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag).toHaveBeenCalledWith(
      "consent",
      "update",
      expect.objectContaining({ analytics_storage: "granted", ad_storage: "denied" }),
    );
    expect(screen.queryByRole("region", { name: "Cookie consent" })).not.toBeInTheDocument();
  });

  it("Decline stores denied", async () => {
    render(<ConsentBanner initialChoice={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(document.cookie).toContain("tc_consent=denied");
  });

  it("stays hidden when a choice exists, and Cookie settings reopens it", async () => {
    document.cookie = "tc_consent=denied; Path=/";
    render(
      <>
        <ConsentBanner initialChoice="denied" />
        <CookieSettingsButton />
      </>,
    );
    expect(screen.queryByRole("region", { name: "Cookie consent" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cookie settings" }));
    expect(document.cookie).not.toContain("tc_consent=");
    expect(screen.getByRole("region", { name: "Cookie consent" })).toBeInTheDocument();
  });
});

describe("CookieSettingsButton", () => {
  it("clears the cookie and dispatches the reset event", async () => {
    document.cookie = "tc_consent=granted; Path=/";
    const listener = vi.fn();
    window.addEventListener("tc:consent-reset", listener);
    render(<CookieSettingsButton />);
    await act(async () => userEvent.click(screen.getByRole("button", { name: "Cookie settings" })));
    expect(document.cookie).not.toContain("tc_consent");
    expect(listener).toHaveBeenCalledOnce();
  });
});

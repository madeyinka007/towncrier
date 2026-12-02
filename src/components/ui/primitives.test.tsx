import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { CategoryTag } from "./CategoryTag";
import { Pagination, pageWindow } from "./Pagination";
import { SectionHeading } from "./SectionHeading";
import { TextField } from "./TextField";

describe("Button", () => {
  it("is a real button that defaults to type=button and fires onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Subscribe</Button>);
    const button = screen.getByRole("button", { name: "Subscribe" });
    expect(button).toHaveAttribute("type", "button");
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("does not fire when disabled", async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Send
      </Button>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("CategoryTag", () => {
  it("links to its target with the name as text", () => {
    render(<CategoryTag href="/category/business">Business</CategoryTag>);
    expect(screen.getByRole("link", { name: "Business" })).toHaveAttribute(
      "href",
      "/category/business",
    );
  });
});

describe("SectionHeading", () => {
  it("renders the requested heading level, optionally linked", () => {
    render(<SectionHeading href="/category/politics">Politics</SectionHeading>);
    const heading = screen.getByRole("heading", { level: 2, name: "Politics" });
    expect(heading.querySelector("a")).toHaveAttribute("href", "/category/politics");
  });
});

describe("TextField", () => {
  it("labels the input and wires the error for assistive tech", () => {
    render(<TextField id="email" label="Email address" error="Enter a valid email address." />);
    const input = screen.getByLabelText("Email address");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a valid email address.");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
  });

  it("renders a textarea when multiline", () => {
    render(<TextField id="body" label="Comment" multiline />);
    expect(screen.getByLabelText("Comment").tagName).toBe("TEXTAREA");
  });
});

describe("Pagination", () => {
  const hrefFor = (p: number) => (p === 1 ? "/category/x" : `/category/x?page=${p}`);

  it("renders nothing for a single page", () => {
    const { container } = render(<Pagination page={1} totalPages={1} hrefFor={hrefFor} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("uses real links, marks the current page and maps page 1 to the bare URL", () => {
    render(<Pagination page={2} totalPages={3} hrefFor={hrefFor} />);
    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Page 1" })).toHaveAttribute("href", "/category/x");
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute(
      "href",
      "/category/x?page=3",
    );
  });

  it("windows long page ranges", () => {
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
  });
});

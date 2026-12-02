import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PostSummary } from "@/server/queries/posts";
import { PostCard } from "./PostCard";
import { PostMeta } from "./PostMeta";

const post: PostSummary = {
  id: "1",
  slug: "central-bank-holds-rates",
  title: "Central Bank Holds Rates Steady",
  excerpt: "Rates are unchanged for a third month.",
  featuredImagePublicId: "towncrier/test/bank",
  featuredImageAlt: "Bank building",
  publishedAt: new Date("2026-07-02T09:00:00Z"),
  updatedAt: new Date("2026-07-02T09:00:00Z"),
  wordCount: 450,
  commentCount: 3,
  viewCount: 1200,
  likeCount: 5,
  categoryName: "Business",
  categorySlug: "business",
  authorName: "Jane Doe",
  authorSlug: "jane-doe",
};

describe("PostCard", () => {
  it("links the title to the article and shows category, excerpt and byline", () => {
    render(<PostCard post={post} />);
    expect(screen.getByRole("link", { name: post.title })).toHaveAttribute(
      "href",
      "/article/central-bank-holds-rates",
    );
    expect(screen.getByRole("link", { name: "Business" })).toHaveAttribute(
      "href",
      "/category/business",
    );
    expect(screen.getByText(post.excerpt)).toBeInTheDocument();
    expect(screen.getByText("Jane Doe")).toBeInTheDocument();
  });

  it("keeps the duplicate image link out of the tab order and the accessibility tree", () => {
    render(<PostCard post={post} />);
    // Only the title and the category pill are exposed; the image link is hidden.
    expect(
      screen
        .getAllByRole("link")
        .map((l) => l.textContent)
        .sort(),
    ).toEqual(["Business", post.title].sort());
    const imageLink = document.querySelector('a[aria-hidden="true"]');
    expect(imageLink).toHaveAttribute("tabindex", "-1");
  });

  it("renders the compact list variant without excerpt or category pill", () => {
    render(<PostCard post={post} variant="list" />);
    expect(screen.queryByText(post.excerpt)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Business" })).not.toBeInTheDocument();
  });
});

describe("PostMeta", () => {
  it("spells out the date in a machine-readable <time> and derives reading time", () => {
    render(
      <PostMeta
        authorName="Jane Doe"
        publishedAt={post.publishedAt}
        wordCount={450}
        viewCount={1200}
        commentCount={1}
      />,
    );
    const time = screen.getByText("July 2, 2026");
    expect(time.tagName).toBe("TIME");
    expect(time).toHaveAttribute("datetime", "2026-07-02T09:00:00.000Z");
    expect(screen.getByText("3 min read")).toBeInTheDocument();
    expect(screen.getByText(/1,200 views/)).toBeInTheDocument();
    expect(screen.getByText(/1 comment$/)).toBeInTheDocument();
  });

  it("marks the byline anchor when asked", () => {
    render(<PostMeta authorName="Jane Doe" publishedAt={null} bylineAnchor />);
    expect(document.getElementById("byline")).toHaveTextContent("By Jane Doe");
  });
});

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { PostSummary } from "@/server/queries/posts";
import { HeroTile } from "./HeroTile";

const post: PostSummary = {
  id: "1",
  slug: "lead-story",
  title: "Lead Story Title",
  excerpt: "x",
  featuredImagePublicId: "towncrier/test/lead",
  featuredImageAlt: "Harbour at dawn",
  publishedAt: new Date("2026-07-02T09:00:00Z"),
  updatedAt: new Date("2026-07-02T09:00:00Z"),
  wordCount: 100,
  commentCount: 0,
  viewCount: 0,
  likeCount: 0,
  categoryName: "Politics",
  categorySlug: "politics",
  authorName: "Jane Doe",
  authorSlug: "jane-doe",
};

describe("HeroTile", () => {
  it("is a single link to the article with the title as a heading", () => {
    render(<HeroTile post={post} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/article/lead-story");
    expect(screen.getByRole("heading", { level: 2, name: "Lead Story Title" })).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("uses the featured image alt text and shows category and date", () => {
    render(<HeroTile post={post} size="small" headingLevel="h3" />);
    expect(screen.getByRole("img")).toHaveAttribute("alt", "Harbour at dawn");
    expect(screen.getByText("Politics")).toBeInTheDocument();
    expect(screen.getByText("July 2, 2026")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
  });
});

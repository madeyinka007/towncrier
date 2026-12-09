import { expect, test } from "./fixtures";
import { SEED } from "./seed-data";

/**
 * SC-006 (feature 002): with JavaScript off, every story stays reachable from the slider, sorted
 * lists, filters and Load more, and every form submits. Tips, Load more and Picture News have their
 * own no-JS cases in tips.spec.ts, tag.spec.ts and home.spec.ts; this file covers the rest.
 */
test.use({ javaScriptEnabled: false });

test("category sort chips are plain links that keep the order across pages", async ({ page }) => {
  const path = `/category/${SEED.bigCategory}`;
  await page.goto(path);
  await page
    .getByRole("navigation", { name: "Sort" })
    .getByRole("link", { name: "Oldest" })
    .click();
  await expect(page).toHaveURL(new RegExp(`${path}\\?sort=oldest$`));
  await page.getByRole("link", { name: "Page 2" }).click();
  await expect(page).toHaveURL(new RegExp(`${path}\\?sort=oldest&page=2$`));
  await expect(
    page.locator('section[aria-labelledby="category-latest"] article').first(),
  ).toBeVisible();
});

test("the author category filter works as links", async ({ page }) => {
  const path = `/author/${SEED.author}`;
  await page.goto(path);
  await page
    .getByRole("navigation", { name: "Filter by category" })
    .getByRole("link", { name: "Politics" })
    .click();
  await expect(page).toHaveURL(new RegExp(`${path}\\?category=politics$`));
  await expect(
    page.locator('section[aria-labelledby="author-articles"] article').first(),
  ).toBeVisible();
});

test("Picture News Next moves to the next slide by anchor", async ({ page }) => {
  await page.goto("/");
  const next = page.locator('[data-picture-news-pager] a[data-dir="next"]');
  test.skip((await next.count()) === 0, "only one picture in this seed");
  await next.click();
  await expect(page).toHaveURL(/#picture-2$/);
});

test("the category search form submits to category-scoped results", async ({ page }) => {
  await page.goto(`/category/${SEED.bigCategory}`);
  await page.getByLabel("Search Politics").fill("election");
  await page.getByRole("button", { name: "Search" }).first().click();
  await expect(page).toHaveURL(/\/search\?category=politics&q=election$/);
});

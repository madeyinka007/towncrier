import AxeBuilder from "@axe-core/playwright";
import { test as base, expect } from "@playwright/test";

/**
 * Shared test fixture: after every test, run axe on the page the test ended on and fail on
 * serious or critical violations (constitution §5.7, §12.4 journey 10).
 */
// Salt per run so a test never inherits rate-limit counters from a previous run.
const RUN_SALT = `${Date.now()}-${Math.random()}`;

export const test = base.extend<{ axeCheck: void }>({
  // Each test gets its own client IP via the trusted proxy header, so per-IP rate limits
  // (constitution §11.4) apply per test instead of across the whole suite.
  extraHTTPHeaders: async ({ extraHTTPHeaders }, use, testInfo) => {
    let hash = 0;
    for (const ch of `${RUN_SALT}:${testInfo.testId}:${testInfo.repeatEachIndex}:${testInfo.retry}`) {
      hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    }
    const ip = `10.${(hash >>> 16) & 255}.${(hash >>> 8) & 255}.${hash & 255}`;
    await use({ ...extraHTTPHeaders, "x-real-ip": ip });
  },
  axeCheck: [
    async ({ page, javaScriptEnabled }, use) => {
      await use();
      if (!javaScriptEnabled) return; // axe needs script execution
      const url = page.url();
      if (!url.startsWith("http")) return;
      const contentType = await page.evaluate(() => document.contentType).catch(() => "text/html");
      if (contentType !== "text/html") return;
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(blocking, `axe violations on ${url}`).toEqual([]);
    },
    // Bounded so a scan on a page left mid-navigation by a failed test can't stall the suite.
    { auto: true, timeout: 20_000 },
  ],
});

export { expect };

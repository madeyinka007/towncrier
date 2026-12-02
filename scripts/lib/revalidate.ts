/** Tells the running site to drop cached data for `tags` (contracts/http-api.md). Never fails a script. */
export async function revalidateTags(tags: string[]): Promise<void> {
  const unique = [...new Set(tags)];
  if (unique.length === 0) return;
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  const secret = process.env.REVALIDATE_SECRET;
  if (!base || !secret) {
    console.warn(
      "⚠ Skipped cache revalidation: NEXT_PUBLIC_SITE_URL or REVALIDATE_SECRET not set.",
    );
    return;
  }
  try {
    const response = await fetch(`${base.replace(/\/+$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
      body: JSON.stringify({ tags: unique }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.warn(
        `⚠ Revalidation returned HTTP ${response.status}; changes will appear within 15 minutes.`,
      );
      return;
    }
    console.log(`  revalidated        ${unique.join(", ")}`);
  } catch {
    console.warn("⚠ Site unreachable for revalidation; changes will appear within 15 minutes.");
  }
}

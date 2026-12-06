import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE } from "@/config/site";

/**
 * robots.txt (constitution §9.4 v2.0.1: sign-in, account and auth routes are never crawled), contracts/http-api.md). Evaluated per request so the running
 * environment's SITE_ENV decides — the one environment-name branch §13.3 permits.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  await connection();
  if (process.env.SITE_ENV !== "production") {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/search", "/sign-in", "/account", "/auth/"],
      },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}

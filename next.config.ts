import createMDX from "@next/mdx";
import type { NextConfig } from "next";

/**
 * Feature 003 (research.md R-09): image uploads on /manage go through Server Actions, so the body
 * limits rise to 11 MB (10 MB image + form overhead) — but only in builds where the management
 * route exists. Production never has the flag, so its public actions keep the 1 MB default.
 */
const manageRoute = process.env.FEATURE_MANAGE_ROUTE === "true";

const nextConfig: NextConfig = {
  // Standalone output feeds the Docker image (§13.1). Amplify packages `.next` itself, so its
  // build sets NEXT_OUTPUT=default (amplify.yml).
  output: process.env.NEXT_OUTPUT === "default" ? undefined : "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  ...(manageRoute
    ? {
        experimental: {
          serverActions: { bodySizeLimit: "11mb" },
          proxyClientMaxBodySize: "11mb",
        },
      }
    : {}),
  pageExtensions: ["ts", "tsx", "mdx"],
  /**
   * Custom cacheLife profiles (research.md R-03, plan.md Complexity Tracking).
   * `editorial` decides whether a post is visible, so a post whose published_at passes is
   * public within 15 minutes (constitution §7.2). `trending` refreshes at most hourly (§8.4).
   */
  cacheLife: {
    editorial: { stale: 300, revalidate: 600, expire: 86_400 },
    trending: { stale: 300, revalidate: 3_600, expire: 86_400 },
  },
  images: {
    loader: "custom",
    loaderFile: "./src/lib/cloudinary-loader.ts",
    deviceSizes: [375, 640, 768, 1024, 1280, 1600],
    imageSizes: [120, 240, 360, 480],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// GFM tables in MDX (privacy policy). Turbopack takes plugins by package name.
const withMDX = createMDX({ options: { remarkPlugins: [["remark-gfm"]] } });

export default withMDX(nextConfig);

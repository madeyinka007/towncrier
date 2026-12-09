#!/usr/bin/env node
/**
 * First-load JS budget (constitution §10.3, v1.1.0):
 *   - Application JS per route ≤ 25 KB gzip — GATED. Everything a route loads except the
 *     framework runtime: our client islands plus any Next.js components we opt into (next/image,
 *     next/script…), so it counts conservatively.
 *   - Framework runtime (`rootMainFiles` in .next/build-manifest.json: React DOM, the Next.js
 *     router, the bundler loader) — MEASURED and reported, not gated. Legacy `nomodule`
 *     polyfills are excluded (modern browsers never download them).
 *
 * Feature 003 (constitution v4 §10.3): no public route may load the /manage client code. Its
 * chunks are recognised by strings only that code contains (MANAGE_MARKERS).
 *
 * Fetches each route from a running production server built from the same .next directory.
 * Usage: node scripts/ci/check-bundle-size.mjs [baseURL]   (default http://localhost:3000)
 */
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const BASE = (process.argv[2] ?? process.env.E2E_BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const APP_BUDGET = 25 * 1024;
const ROUTES = [
  "/",
  "/category/politics",
  "/article/coalition-talks-resume-as-deadline-for-new-cabinet-nears",
  "/search?q=bank",
  "/privacy-policy",
  // Feature 002
  "/topic/cost-of-living",
  "/tag/parliament",
  "/author/amara-okafor",
  "/terms",
];

const manifest = JSON.parse(readFileSync(".next/build-manifest.json", "utf8"));
const FRAMEWORK = new Set((manifest.rootMainFiles ?? []).map((f) => `/_next/${f}`));
if (FRAMEWORK.size === 0)
  throw new Error("No rootMainFiles in .next/build-manifest.json; run `next build` first.");

/** Text found only in src/components/manage (ActionForm, ImageField). */
const MANAGE_MARKERS = ["This item changed since you opened it", "Shrinking the image for upload"];

const cache = new Map();
async function load(src) {
  if (!cache.has(src)) {
    const res = await fetch(new URL(src, BASE));
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
    const body = Buffer.from(await res.arrayBuffer());
    cache.set(src, {
      size: gzipSync(body, { level: 9 }).length,
      manage: MANAGE_MARKERS.some((m) => body.includes(m)),
    });
  }
  return cache.get(src);
}
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

let failed = false;
for (const route of ROUTES) {
  const res = await fetch(`${BASE}${route}`);
  if (!res.ok) throw new Error(`${route}: HTTP ${res.status}`);
  const html = await res.text();
  const scripts = [
    ...new Set(
      [...html.matchAll(/<script([^>]*)src="(\/_next\/static\/[^"]+\.js)"([^>]*)>/g)]
        .filter((m) => !/nomodule/i.test(`${m[1]}${m[3]}`))
        .map((m) => m[2]),
    ),
  ];
  let framework = 0;
  let app = 0;
  const manageChunks = [];
  for (const s of scripts) {
    const { size, manage } = await load(s);
    if (FRAMEWORK.has(s)) framework += size;
    else app += size;
    if (manage) manageChunks.push(s);
  }
  if (manageChunks.length) {
    console.error(`✖ ${route} loads /manage client code: ${manageChunks.join(", ")}`);
    failed = true;
  }
  const ok = app <= APP_BUDGET;
  failed ||= !ok;
  console.log(
    `${ok ? "✓" : "✖"} ${route.padEnd(68)} app ${kb(app).padStart(8)} / ${kb(APP_BUDGET)}   framework ${kb(framework).padStart(8)}   total ${kb(app + framework).padStart(8)}`,
  );
}
if (failed) {
  console.error(
    `Application JS exceeds ${kb(APP_BUDGET)} gzip on at least one route (constitution §10.3).`,
  );
  process.exit(1);
}

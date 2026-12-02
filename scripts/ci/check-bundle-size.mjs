#!/usr/bin/env node
/**
 * First-load JS budget (constitution §10.3): ≤ 150 KB gzipped per route. Fetches each route from a
 * running production server, collects every /_next/static script the HTML loads, and sums gzip sizes.
 * Usage: node scripts/ci/check-bundle-size.mjs [baseURL]   (default http://localhost:3000)
 */
import { gzipSync } from "node:zlib";

const BASE = (process.argv[2] ?? process.env.E2E_BASE_URL ?? "http://localhost:3000").replace(
  /\/$/,
  "",
);
const BUDGET = 150 * 1024;
const ROUTES = [
  "/",
  "/category/politics",
  "/article/coalition-talks-resume-as-deadline-for-new-cabinet-nears",
  "/search?q=bank",
  "/privacy-policy",
];

const cache = new Map();
async function gzSize(src) {
  if (!cache.has(src)) {
    const res = await fetch(new URL(src, BASE));
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
    cache.set(src, gzipSync(Buffer.from(await res.arrayBuffer()), { level: 9 }).length);
  }
  return cache.get(src);
}

let failed = false;
for (const route of ROUTES) {
  const res = await fetch(`${BASE}${route}`);
  if (!res.ok) throw new Error(`${route}: HTTP ${res.status}`);
  const html = await res.text();
  // Legacy polyfills are served with `nomodule`; modern browsers never download them.
  const scripts = [
    ...new Set(
      [...html.matchAll(/<script([^>]*)src="(\/_next\/static\/[^"]+\.js)"([^>]*)>/g)]
        .filter((m) => !/nomodule/i.test(`${m[1]}${m[3]}`))
        .map((m) => m[2]),
    ),
  ];
  let total = 0;
  for (const s of scripts) total += await gzSize(s);
  const ok = total <= BUDGET;
  failed ||= !ok;
  console.log(
    `${ok ? "✓" : "✖"} ${route.padEnd(70)} ${(total / 1024).toFixed(1).padStart(7)} KB gzip (${scripts.length} files)`,
  );
}
if (failed) {
  console.error(
    `First-load JS exceeds ${BUDGET / 1024} KB on at least one route (constitution §10.3).`,
  );
  process.exit(1);
}

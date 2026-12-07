// Run: npx tsx src/lib/sitemap-entries.test.ts

import assert from "node:assert/strict";
import {
  renderSitemapXml,
  sitemapLastModified,
  SITEMAP_BASE,
  staticSitemapEntries,
} from "./sitemap-entries";

const staticUrls = staticSitemapEntries().map((e) => e.url);
assert.ok(staticUrls.includes(SITEMAP_BASE));
assert.ok(staticUrls.includes(`${SITEMAP_BASE}/features`));
assert.ok(staticUrls.includes(`${SITEMAP_BASE}/resources`));
assert.equal(staticUrls.length, new Set(staticUrls).size, "sitemap URLs must be unique");
assert.ok(staticUrls.every((url) => !/^\/(guides|opportunities|casting-calls)(\/|$)/.test(new URL(url).pathname)));

assert.equal(sitemapLastModified(null), undefined);
assert.equal(sitemapLastModified("not-a-date"), undefined);
assert.equal(sitemapLastModified("2026-08-30T21:23:07.392875+00:00"), "2026-08-30");
assert.equal(sitemapLastModified("2026-08-30T21:23:07Z"), "2026-08-30");

const xml = renderSitemapXml([
  ...staticSitemapEntries(),
  { url: `${SITEMAP_BASE}/features?one=1&two=2`, lastModified: new Date("2026-08-30T21:23:07.392Z") },
]);
assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
assert.match(xml, /<lastmod>2026-08-30<\/lastmod>/);
assert.match(xml, /one=1&amp;two=2/);

console.log("sitemap-entries tests passed");

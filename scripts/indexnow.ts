#!/usr/bin/env bun
// Submits only sitemap URLs that are new, changed (lastmod) or gone since the
// previous run; IndexNow treats resubmitting unchanged URLs as noise.
import { DOMParser, onErrorStopParsing } from "@xmldom/xmldom";
import { error, log } from "console";
import { existsSync, readFileSync, writeFileSync } from "fs";

const KEY = process.env.INDEXNOW_KEY;
const SITE_URL = process.env.NEXT_PUBLIC_URL;
const STATE_FILE = process.argv[2] ?? ".indexnow-state.json";
const BATCH = 10_000;

if (!KEY || !SITE_URL) {
  error("[IndexNow] INDEXNOW_KEY and NEXT_PUBLIC_URL are required");
  process.exit(1);
}

const current: Record<string, string> = Object.create(null);
const site = new URL(SITE_URL);
const parser = new DOMParser({ onError: onErrorStopParsing });
// Set iteration visits newly added children and skips duplicate or cyclic links.
const maps = new Set([new URL("/sitemap.xml", site).href]);
for (const url of maps) {
  const res = await fetch(url, { redirect: "error" });
  if (res.status !== 200) {
    error(`[IndexNow] ${url} answered ${res.status}`);
    process.exit(1);
  }
  const root = parser.parseFromString(
    await res.text(),
    "application/xml",
  ).documentElement;
  const index = root?.localName === "sitemapindex";
  if (!root || (!index && root.localName !== "urlset"))
    throw new Error(`[IndexNow] Invalid sitemap: ${url}`);

  for (const entry of Array.from(root.children)) {
    const field = (name: string) =>
      entry.getElementsByTagNameNS("*", name).item(0)?.textContent?.trim();
    const loc = field("loc");
    if (!loc || entry.localName !== (index ? "sitemap" : "url"))
      throw new Error(`[IndexNow] Invalid sitemap entry: ${url}`);
    if (index) {
      const child = new URL(loc, url);
      if (child.origin !== site.origin)
        throw new Error(`[IndexNow] Unexpected sitemap origin: ${child.origin}`);
      maps.add(child.href);
    } else {
      current[loc] = field("lastmod") ?? "";
    }
  }
}
const total = Object.keys(current).length;
// A shrunken sitemap would read as thousands of removals.
if (total < 1000) {
  error(`[IndexNow] sitemap has only ${total} URLs, refusing to diff`);
  process.exit(1);
}

const previous: Record<string, string> = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, "utf8"))
  : {};
const changed = Object.keys(current).filter((u) => previous[u] !== current[u]);
const removed = Object.keys(previous).filter((u) => !(u in current));
const urls = [...changed, ...removed];
log(
  `[IndexNow] sitemap ${total}, new or changed ${changed.length}, removed ${removed.length}`,
);

const host = site.host;
for (let i = 0; i < urls.length; i += BATCH) {
  const urlList = urls.slice(i, i + BATCH);
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host,
      key: KEY,
      keyLocation: `${SITE_URL}/${KEY}.txt`,
      urlList,
    }),
  });
  log(`[IndexNow] batch of ${urlList.length}: ${r.status}`);
  if (r.status !== 200 && r.status !== 202) {
    error(await r.text());
    process.exit(1);
  }
}

writeFileSync(STATE_FILE, JSON.stringify(current));

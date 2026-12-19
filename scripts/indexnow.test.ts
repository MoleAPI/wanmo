import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("IndexNow reads complete snapshots before posting or replacing state", () => {
  const dir = mkdtempSync(join(tmpdir(), "indexnow-"));
  const state = join(dir, "state.json");
  const run = (mode: string) =>
    Bun.spawnSync([process.execPath, "--no-env-file", "-e", `
      const site = process.env.NEXT_PUBLIC_URL;
      const index = (...names) => "<sitemapindex>" + names.map(name =>
        "<sitemap><loc>" + site + "/" + name + "</loc></sitemap>"
      ).join("") + "</sitemapindex>";
      const pages = "<urlset>" + Array.from({length: 1000}, (_, i) =>
        "<url><loc>" + site + "/" + i + "</loc></url>"
      ).join("") + "</urlset>";
      globalThis.fetch = async (url, init) => {
        if (init.method === "POST") {
          console.log("submit", JSON.stringify(JSON.parse(init.body).urlList));
          return new Response(null, { status: 202 });
        }
        switch (new URL(url).pathname) {
          case "/sitemap.xml": return new Response(process.env.MODE === "flat" ? pages : index("pages", "more"));
          case "/pages": return new Response(pages);
          case "/more": return new Response(index("blog"));
          case "/blog":
            if (process.env.MODE === "fail") return new Response(null, {status: 503});
            return new Response("<urlset><url><loc>" + site + "/post</loc><lastmod>2026-01-01</lastmod></url></urlset>");
          default: throw new Error("Unexpected request");
        }
      };
      process.argv[2] = process.env.STATE;
      await import("./indexnow.ts");
    `], {
      cwd: import.meta.dir,
      env: {
        MODE: mode,
        STATE: state,
        INDEXNOW_KEY: "fixture",
        NEXT_PUBLIC_URL: "https://example.com",
      },
    });

  try {
    expect(run("flat").exitCode).toBe(0);
    const previous = JSON.parse(readFileSync(state, "utf8"));
    previous["https://example.com/post"] = "2025-12-31";
    previous["https://example.com/removed"] = "";
    writeFileSync(state, JSON.stringify(previous));
    const indexed = run("index");
    expect(indexed.exitCode).toBe(0);
    expect(indexed.stdout.toString()).toContain(
      'submit ["https://example.com/post","https://example.com/removed"]',
    );
    const saved = readFileSync(state, "utf8");
    expect(JSON.parse(saved)["https://example.com/post"]).toBe("2026-01-01");

    const failed = run("fail");
    expect(failed.exitCode).toBe(1);
    expect(failed.stderr.toString()).toContain("503");
    expect(failed.stdout.toString()).not.toContain("submit");
    expect(readFileSync(state, "utf8")).toBe(saved);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

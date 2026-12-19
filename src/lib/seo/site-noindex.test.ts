import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALES } from "@/lib/config/constants";
import { env, isSiteNoindex } from "@/lib/config/env";
import { getPageMetadata } from "./metadata";
import { GET as robots } from "@/app/(discovery)/robots.txt/route";
import { GET as sitemap } from "@/app/(discovery)/sitemap.xml/route";
import proxy from "@/proxy";
import { NextRequest } from "next/server";

const tag = "noindex, nofollow, noarchive";

test("indexing defaults fail closed and explicit true takes precedence over false", () => {
  for (const appUrl of ["https://wanmo.ai", "https://WANMO.AI/en"])
    expect(isSiteNoindex({ appUrl })).toBe(false);
  for (const appUrl of [
    "https://example.com",
    "https://sub.example.com",
    "https://wanmo.ai.example.com",
    "invalid",
    "",
    "data:text/plain,example",
    "ftp://wanmo.ai",
  ]) {
    expect(isSiteNoindex({ appUrl })).toBe(true);
    expect(isSiteNoindex({ appUrl, noindexEnv: "false" })).toBe(false);
    expect(
      isSiteNoindex({ appUrl, noindexEnv: "false", serverNoindexEnv: "true" }),
    ).toBe(true);
  }
  expect(
    isSiteNoindex({
      appUrl: "https://wanmo.ai",
      noindexEnv: "true",
      serverNoindexEnv: "false",
    }),
  ).toBe(true);
  expect(
    isSiteNoindex({ appUrl: "https://example.com", serverNoindexEnv: "false" }),
  ).toBe(true);
});

test("metadata, verification, ads, robots and all proxy response kinds obey the shared decision", async () => {
  const saved = {
    siteNoindex: env.siteNoindex,
    siteOrigin: env.siteOrigin,
    googleSiteVerification: env.googleSiteVerification,
    adsenseAccount: env.adsenseAccount,
  };
  try {
    Object.assign(env, {
      siteOrigin: "https://wanmo.ai",
      googleSiteVerification: "synthetic-verification",
      adsenseAccount: "synthetic-account",
    });
    for (const noindex of [false, true]) {
      Reflect.set(env, "siteNoindex", noindex);
      for (const locale of LOCALES) {
        const metadata = getPageMetadata({
          locale,
          href: "/models",
          title: "Models",
          description: "Sample",
          keywords: "sample",
          robots: true,
        });
        expect(metadata.robots).toMatchObject({
          index: !noindex,
          follow: !noindex,
        });
        if (noindex) {
          expect(metadata.robots).toMatchObject({
            noarchive: true,
            googleBot: { index: false, follow: false, noimageindex: true },
          });
          expect(metadata.verification).toBeUndefined();
          expect(metadata.other).toBeUndefined();
        } else {
          expect(metadata.verification).toEqual({
            google: "synthetic-verification",
          });
          expect(metadata.other).toEqual({
            "google-adsense-account": "synthetic-account",
          });
        }
        expect(metadata.alternates?.canonical).toStartWith("/" + locale + "/");
      }
      const response = robots(new Request("https://wanmo.ai/robots.txt"));
      const body = await response.text();
      expect(body.includes("Sitemap:")).toBe(!noindex);
      if (noindex) expect(body).toBe("User-agent: *\nDisallow: /\n");
      const index = sitemap();
      expect(index.status).toBe(noindex ? 404 : 200);
      expect(index.headers.get("X-Robots-Tag")).toBe(noindex ? tag : null);
      if (noindex) expect(await index.text()).toBe("");
      for (const path of [
        "/en/models",
        "/models",
        "/en/unknown",
        "/sitemap.xml",
        "/sitemaps/static.xml",
        "/llms.txt",
        "/llms-full.txt",
        "/robots.txt",
      ]) {
        const result = proxy(
          new NextRequest("https://wanmo.ai" + path, {
            headers: { accept: "text/html" },
          }),
        );
        expect(result.headers.get("X-Robots-Tag")).toBe(noindex ? tag : null);
        if (noindex && path.startsWith("/sitemaps/")) {
          expect(result.status).toBe(404);
          expect(await result.text()).toBe("");
        } else if (
          path.startsWith("/sitemap") ||
          (!noindex && path.includes("llms")) ||
          path === "/robots.txt"
        ) {
          expect(result.headers.get("x-middleware-next")).toBe("1");
          expect(result.headers.has("x-middleware-rewrite")).toBe(false);
          expect(result.headers.has("location")).toBe(false);
        }
      }
    }
    expect(
      await robots(new Request("https://example.com/robots.txt")).text(),
    ).toBe("User-agent: *\nDisallow: /\n");
  } finally {
    Object.assign(env, saved);
  }
});

test("locale fallback and discovery responses retain noindex even on error paths", () => {
  const root = join(import.meta.dir, "../..");
  const layout = readFileSync(join(root, "app/[locale]/layout.tsx"), "utf8");
  expect(layout).toContain(
    "robots: env.siteNoindex ? metadata.robots : undefined",
  );
  for (const route of [
    "sitemap.xml",
    "sitemaps/[name]",
    "llms.txt",
    "llms-full.txt",
  ]) {
    const source = readFileSync(
      join(root, "app/(discovery)", route, "route.ts"),
      "utf8",
    );
    expect(source).toContain("...env.siteNoindexHeaders");
  }
  expect(
    readFileSync(
      join(root, "app/(discovery)/sitemaps/[name]/route.ts"),
      "utf8",
    ),
  ).toMatch(/status: 404,[\s\S]*?headers: env.siteNoindexHeaders/);
});

test("discovery handlers and proxy responses retain the header for pass-through, rewrites, redirects and failures", () => {
  const result = Bun.spawnSync(
    [
      process.execPath,
      "--no-env-file",
      "--eval",
      `
    import { mock } from "bun:test";
    import { strict as assert } from "node:assert";
    import { NextRequest, NextResponse } from "next/server";
    mock.module("@/server/models/pricing/pricing.service", () => ({getCatalog: async () => ({models: []})}));
    mock.module("@/lib/api/page-data", () => ({getTrendingModels: async () => []}));
    let kind = "pass";
    mock.module("next-intl/middleware", () => ({default: () => request => kind === "rewrite" ? NextResponse.rewrite(new URL("/en/models", request.url)) : kind === "redirect" ? NextResponse.redirect(new URL("/en/models", request.url)) : kind === "error" ? new NextResponse("Synthetic failure", {status: 500}) : NextResponse.next()}));
    const {env} = await import("./src/lib/config/env");
    const {default: proxy} = await import("./src/proxy");
    const request = new NextRequest("https://example.com/en/models");
    const tag = "noindex, nofollow, noarchive";
    for (const noindex of [false, true]) {
      Reflect.set(env, "siteNoindex", noindex);
      for (kind of ["pass", "rewrite", "redirect", "error"]) {
        const response = proxy(request);
        assert.equal(response.headers.get("X-Robots-Tag"), noindex ? tag : null);
        if (kind === "error") assert.equal(response.status, 500);
      }
      const {GET: child} = await import("./src/app/(discovery)/sitemaps/[name]/route");
      for (const name of ["static.xml", "missing.xml"]) {
        const response = await child(request, {params: Promise.resolve({name})});
        assert.equal(response.status, noindex || name === "missing.xml" ? 404 : 200);
        if (noindex) assert.equal(await response.text(), "");
        assert.equal(response.headers.get("X-Robots-Tag"), noindex ? tag : null);
      }
      for (const route of ["llms.txt", "llms-full.txt"]) {
        const {GET} = await import("./src/app/(discovery)/" + route + "/route");
        const response = await GET(request);
        assert.equal(response.headers.get("X-Robots-Tag"), noindex ? tag : null);
        if (route === "llms-full.txt") assert.equal(response.status, 503);
      }
    }
  `,
    ],
    { cwd: process.cwd(), env: process.env, timeout: 15000 },
  );
  expect(result.stderr.toString()).toBe("");
  expect(result.exitCode).toBe(0);
});

test("actual configuration imports fail closed for malformed URLs and preserve valid origins and flag precedence", () => {
  const cases = [
    { url: "invalid", expected: true },
    { url: "", expected: true },
    { url: "data:text/plain,example", expected: true },
    { url: "ftp://wanmo.ai", expected: true },
    { url: "invalid", publicFlag: "false", expected: false },
    { url: "invalid", publicFlag: "false", serverFlag: "true", expected: true },
    { url: "https://WANMO.AI:443/catalog/", expected: false },
    {
      url: "https://wanmo.ai",
      publicFlag: "true",
      serverFlag: "false",
      expected: true,
    },
    { url: "https://example.com/catalog/", expected: true },
  ];
  for (const fixture of cases) {
    const valid = fixture.url.startsWith("https://");
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        "--eval",
        `
        import { strict as assert } from "node:assert";
        import net from "node:net";
        globalThis.fetch = async () => { throw new Error("Unexpected network request"); };
        net.Socket.prototype.connect = () => { throw new Error("Unexpected network connection"); };
        const {env} = await import("./src/lib/config/env");
        const {APP_VALUES} = await import("./src/lib/config/constants");
        const {default: proxy} = await import("./src/proxy");
        const {getPageMetadata} = await import("./src/lib/seo/metadata");
        const {NextRequest} = await import("next/server");
        const expected = process.env.SYNTHETIC_EXPECTED_NOINDEX === "true";
        assert.equal(env.siteNoindex, expected);
        for (const path of ["/llms.txt", "/llms-full.txt", "/en/blog/feed.xml", "/.well-known/mcp.json", "/.well-known/agent-card.json"]) {
          const res = proxy(new NextRequest(env.siteOrigin + path));
          assert.equal(res.status, expected ? 404 : 200);
          assert.equal(await res.text(), "");
        }
        assert.equal(env.appUrl, process.env.SYNTHETIC_EXPECTED_URL);
        assert.equal(env.siteOrigin, new URL(env.appUrl).origin);
        assert.equal(APP_VALUES.appDomain, new URL(env.siteOrigin).hostname);
        const metadata = getPageMetadata({locale: "en", href: "/models", title: "Models", description: "Sample", keywords: "sample", robots: true});
        assert.equal(metadata.metadataBase.origin, env.siteOrigin);
        assert.equal(metadata.alternates.canonical, "/en/models");
        assert.equal(metadata.robots.index, !expected);
        assert.equal(metadata.robots.follow, !expected);
        const response = proxy(new NextRequest(env.siteOrigin + "/en/models"));
        assert.equal(response.headers.get("X-Robots-Tag"), expected ? "noindex, nofollow, noarchive" : null);
      `,
      ],
      {
        cwd: process.cwd(),
        timeout: 15000,
        env: {
          BUN_OPTIONS: "--no-env-file",
          NEXT_PUBLIC_URL: fixture.url,
          NEXT_PUBLIC_API_URL: "https://api.example.com",
          NEXT_PUBLIC_CARDS_URL: "https://cards.example.com",
          NEXT_PUBLIC_APP_NAME: "Wanmo",
          NEXT_PUBLIC_SUPPORT_EMAIL: "support@example.com",
          SESSION_SECRET: "synthetic-configuration-check-".repeat(3),
          ...(fixture.publicFlag
            ? { NEXT_PUBLIC_SITE_NOINDEX: fixture.publicFlag }
            : {}),
          ...(fixture.serverFlag ? { SITE_NOINDEX: fixture.serverFlag } : {}),
          SYNTHETIC_EXPECTED_NOINDEX: String(fixture.expected),
          SYNTHETIC_EXPECTED_URL: valid ? fixture.url : "https://wanmo.ai",
        },
      },
    );
    expect(result.stderr.toString()).toBe("");
    expect(result.exitCode).toBe(0);
  }
});

test("private and authenticated documents never use the public cache", () => {
  const read = (path: string, extra = {}) =>
    proxy(
      new NextRequest(env.siteOrigin + path, {
        headers: { accept: "text/html", ...extra },
      }),
    ).headers;
  for (const path of ["/en/token", "/en/billing", "/en/chat/sample", "/de/anmelden"]) {
    expect(read(path).get("cache-control")).toBe("private, no-store");
  }
  expect(
    read("/en", { authorization: "Bearer example" }).get("cache-control"),
  ).toBe("private, no-store");
  expect(read("/en/models").get("cache-control")).toContain("must-revalidate");
  expect(read("/en").get("cache-control")).toContain("public");
  expect(read("/en").get("link")).toBeNull();
});

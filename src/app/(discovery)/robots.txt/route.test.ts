import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { env } from "@/lib/config/env";
import { pathnames, privateRoutes, routing } from "@/i18n/routing";
import { getPathname } from "@/i18n/navigation";
import { getPageMetadata } from "@/lib/seo/metadata";
import { GET } from "./route";

const origin = "https://wanmo.ai";
const training = [
  "GPTBot",
  "ClaudeBot",
  "CCBot",
  "Bytespider",
  "Applebot-Extended",
  "meta-externalagent",
  "Google-Extended",
];
const search = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "DuckAssistBot",
  "Applebot",
  "ChatGPT-User",
  "Claude-User",
  "Perplexity-User",
];

test("training defaults on; all allowed agents share the private route rules", async () => {
  const saved = process.env.SEO_ALLOW_AI_TRAINING;
  const site = env.siteOrigin;
  try {
    Reflect.set(env, "siteOrigin", origin);
    for (const mode of [undefined, "true", "false"]) {
      if (mode === undefined) delete process.env.SEO_ALLOW_AI_TRAINING;
      else process.env.SEO_ALLOW_AI_TRAINING = mode;
      const body = await GET(new Request(origin)).text();
      const groups = body.split(/\n\n/).map((group) => group + "\n");
      const allowedGroups = groups.filter((group) =>
        group.includes("\nAllow: /\n"),
      );
      expect(allowedGroups).toHaveLength(1);
      for (const group of allowedGroups) {
        expect(group).toContain("Disallow: /api$\n");
        expect(group).toContain("Disallow: /api/\n");
        expect(group).toContain("Allow: /api/ops/badge/\n");
      }
      for (const bot of search)
        expect(groups[0]).toContain(`User-Agent: ${bot}\n`);
      expect(groups[0]).toContain(
        `ai-train=${mode === "false" ? "no" : "yes"}`,
      );
      for (const bot of training) {
        expect(groups[mode === "false" ? 1 : 0]).toContain(
          `User-Agent: ${bot}\n`,
        );
      }
      if (mode === "false") expect(groups[1]).toEndWith("Disallow: /\n");
      for (const locale of routing.locales) {
        for (const route of privateRoutes.static) {
          const path = decodeURI(getPathname({ locale, href: route }));
          expect(groups[0]).toContain(`Disallow: ${path}$\n`);
          expect(groups[0]).toContain(`Disallow: ${path}/\n`);
        }
        for (const route of privateRoutes.dynamicParents) {
          const config = pathnames[route];
          const localized =
            typeof config === "string" ? config : (config[locale] ?? route);
          expect(groups[0]).toContain(
            `Disallow: /${locale}${localized.split("/[")[0]}/\n`,
          );
        }
        for (const route of privateRoutes.publicChildren)
          expect(groups[0]).toContain(
            `Allow: ${decodeURI(getPathname({ locale, href: route }))}\n`,
          );
        for (const route of privateRoutes.noindex) {
          if (route !== "/create")
            expect(body).not.toContain(
              `Disallow: ${decodeURI(getPathname({ locale, href: route }))}$\n`,
            );
        }
      }
      expect(body).toContain(`Sitemap: ${origin}/sitemap.xml`);
      expect(body).not.toContain("noarchive");
    }
  } finally {
    Reflect.set(env, "siteOrigin", site);
    if (saved === undefined) delete process.env.SEO_ALLOW_AI_TRAINING;
    else process.env.SEO_ALLOW_AI_TRAINING = saved;
  }
});

test("non-production origin or host fails closed even in a production build", async () => {
  const site = env.siteOrigin;
  const mode = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    for (const configured of [origin, "https://preview.example"]) {
      Reflect.set(env, "siteOrigin", configured);
      for (const host of ["wanmo.ai", "preview.example", "wanmo.ai.example"]) {
        if (configured === origin && host === "wanmo.ai") continue;
        const response = GET(new Request(origin, { headers: { host } }));
        expect(await response.text()).toBe("User-agent: *\nDisallow: /\n");
        expect(response.headers.get("cache-control")).toBe("no-store");
      }
    }
  } finally {
    Reflect.set(env, "siteOrigin", site);
    if (mode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = mode;
  }
});

test("public metadata keeps index/follow without noarchive; private metadata stays noindex", () => {
  for (const index of [true, false]) {
    const meta = getPageMetadata({
      locale: "en",
      href: "/models",
      title: "Synthetic",
      description: "Synthetic",
      keywords: "Synthetic",
      robots: index,
    });
    expect(meta.robots).toMatchObject({ index, follow: true });
    expect(meta.robots).not.toHaveProperty("noarchive");
  }
  const chat = readFileSync(
    "src/app/[locale]/(workspace)/chat/page.tsx",
    "utf8",
  );
  expect(chat).toContain("robots: false");
});

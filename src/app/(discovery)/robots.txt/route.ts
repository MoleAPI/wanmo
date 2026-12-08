import { pathnames, privateRoutes, routing } from "@/i18n/routing";
import { env } from "@/lib/config/env";
import type { Locale } from "next-intl";

function localizedPath(
  route: keyof typeof pathnames,
  locale: Locale,
  isDynamic: boolean,
): string {
  const config: string | Record<string, string | undefined> = pathnames[route];
  const localized =
    typeof config === "string" ? config : (config[locale] ?? route);
  const bracketAt = localized.indexOf("/[");
  const parent = bracketAt === -1 ? localized : localized.slice(0, bracketAt);
  return `/${locale}${parent}${isDynamic ? "/" : ""}`;
}

function buildDisallowList(): string[] {
  // /*_rsc=: Googlebot executes Next's Link prefetches while rendering and each
  // fetch counts as a crawl. They were 72% of all crawl requests in Search
  // Console, starving HTML discovery, and the pages are server-rendered anyway.
  // /*[ and /*%5B: the client bundles carry route templates like "/blog/[slug]"
  // as strings, Googlebot crawls them, and they were 404s in Search Console.
  const disallow = new Set<string>([
    "/api$",
    "/api/",
    "/*_rsc=",
    "/*[",
    "/*%5B",
  ]);
  for (const route of privateRoutes.static) {
    for (const locale of routing.locales) {
      const path = localizedPath(route, locale, false);
      disallow.add(`${path}$`);
      disallow.add(`${path}/`);
    }
  }
  for (const route of privateRoutes.dynamicParents) {
    for (const locale of routing.locales) {
      disallow.add(localizedPath(route, locale, true));
    }
  }
  return Array.from(disallow).sort();
}

function buildAllowList(): string[] {
  // og:image and Product.image are served from the badge route under /api/.
  const allow = new Set<string>(["/api/ops/badge/"]);
  for (const route of privateRoutes.publicChildren) {
    for (const locale of routing.locales) {
      allow.add(localizedPath(route, locale, false));
    }
  }
  return Array.from(allow).sort();
}

// Specific agents share private disallows: only their most specific group applies.
// Robots and Content-Signal express preferences, not enforced access controls.
const AI_CRAWLERS = [
  "Googlebot",
  "Bingbot",
  "Applebot",
  "Claude-SearchBot",
  "Claude-User",
  "Perplexity-User",
  "DuckAssistBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
];

const TRAINING_TOKENS = [
  "GPTBot",
  "CCBot",
  "Bytespider",
  "meta-externalagent",
  "ClaudeBot",
  // Controls training and non-Search grounding, not an independent crawler.
  "Google-Extended",
  "Applebot-Extended",
];

// Rendered per request: the prerendered build of this route is missing from the
// image (MODULE_NOT_FOUND, 500), and a 5xx robots.txt makes Google stop crawling.
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if (
    env.siteNoindex ||
    host.toLowerCase().split(":")[0] !== "wanmo.ai" ||
    new URL(env.siteOrigin).hostname !== "wanmo.ai"
  ) {
    return new Response("User-agent: *\nDisallow: /\n", {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        ...env.siteNoindexHeaders,
      },
    });
  }

  const allowTraining =
    process.env.SEO_ALLOW_AI_TRAINING?.trim().toLowerCase() !== "false";
  const disallow = buildDisallowList();
  const allow = buildAllowList();
  const lines: string[] = [
    ...[...AI_CRAWLERS, ...(allowTraining ? TRAINING_TOKENS : [])].map(
      (bot) => `User-Agent: ${bot}`,
    ),
    "User-Agent: *",
    `Content-Signal: search=yes, ai-input=yes, ai-train=${allowTraining ? "yes" : "no"}`,
    "Allow: /",
    ...allow.map((path) => `Allow: ${path}`),
    ...disallow.map((path) => `Disallow: ${path}`),
    "",
    ...(!allowTraining
      ? [
          ...TRAINING_TOKENS.map((bot) => `User-Agent: ${bot}`),
          "Disallow: /",
          "",
        ]
      : []),
    `Sitemap: ${env.siteOrigin}/sitemap.xml`,
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

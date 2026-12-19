import {
  COMPARE_PAIRS,
  compareHref,
} from "@/components/pages/navbar/models/compare/compare-pairs";
import { getPathname } from "@/i18n/navigation";
import {
  BLOG_REGISTRY,
  DEFAULT_PRIORITY,
  DOCS_REGISTRY,
  SECTION_PRIORITIES,
  SITEMAP_NAMES,
  type SeoTimestampSlug,
} from "@/i18n/registry";
import {
  type Pathname,
  type StaticRoute,
  pathnames,
  privateRoutes,
  routing,
} from "@/i18n/routing";
import { ALTERNATIVE_SLUGS } from "@/lib/alternatives/types";
import { env } from "@/lib/config/env";
import { MCP_SLUGS } from "@/lib/ecosystem/mcp-registry";
import { SKILL_SLUGS } from "@/lib/ecosystem/skills-registry";
import {
  BILINGUAL_SEO_LOCALES,
  getSeoTimestamps,
  MODEL_PAGE_LOCALES,
} from "@/lib/seo/metadata";
import { hasRealVendor, modelSlug, vendorSlug } from "@/lib/utils/base";
import { resolveModelVendor } from "@/lib/api/model-vendor";
import { dayjs } from "@/lib/utils/format/date";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

type SitemapName = (typeof SITEMAP_NAMES)[number];

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

type EntryOptions = {
  priority?: number;
  changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"];
  lastModified?: Date | SeoTimestampSlug;
  locales?: readonly (typeof routing.locales)[number][];
};

const privateSet = new Set<string>([
  ...privateRoutes.static,
  ...privateRoutes.noindex,
  // Browser-local data only, so a crawler gets an empty shell; noindex in metadata.
  ...privateRoutes.publicChildren,
  ...privateRoutes.dynamicParents,
]);

// next.config.ts redirects this permanently, so it is not a canonical URL.
const REDIRECTED_ROUTES = new Set<string>(["/docs", "/image"]);
// noindex pages stay crawlable (no robots.txt block) so Google can read the noindex.
const NOINDEX_ROUTES = new Set<string>(["/impressum", "/consents"]);

const docUrlSet = new Set<string>(
  DOCS_REGISTRY.map((doc) =>
    getPathname({ locale: routing.defaultLocale, href: doc.path }),
  ),
);

function localizedEntries(href: Pathname, options: EntryOptions): string[] {
  const lastModified =
    typeof options.lastModified === "string"
      ? getSeoTimestamps(options.lastModified)?.modified
      : options.lastModified;
  const date = lastModified && dayjs(lastModified);
  const locales = options.locales ?? routing.locales;
  const url = (locale: (typeof routing.locales)[number]) =>
    escapeXml(`${env.siteOrigin}${getPathname({ locale, href })}`);
  const alternates = [
    ...locales.map((locale) => [locale, url(locale)]),
    ["x-default", url(routing.defaultLocale)],
  ]
    .map(
      ([locale, href]) =>
        `<xhtml:link rel="alternate" hreflang="${locale}" href="${href}"/>`,
    )
    .join("");

  return locales.map(
    (locale) =>
      `<url><loc>${url(locale)}</loc>` +
      (date && date.isValid()
        ? `<lastmod>${date.toISOString()}</lastmod>`
        : "") +
      (options.changeFrequency
        ? `<changefreq>${options.changeFrequency}</changefreq>`
        : "") +
      (options.priority === undefined
        ? ""
        : `<priority>${options.priority}</priority>`) +
      alternates +
      "</url>",
  );
}

// Static pages that exist as real copy in fewer locales: only those locales
// are listed and hreflang'd, matching the page's own metadata.
const STATIC_ROUTE_OPTIONS: Partial<Record<StaticRoute, EntryOptions>> = {
  "/enterprise": {
    locales: BILINGUAL_SEO_LOCALES,
    lastModified: "page/enterprise",
  },
  "/ai-image": {
    locales: BILINGUAL_SEO_LOCALES,
    lastModified: "page/ai-image",
  },
  "/ai-video": {
    locales: BILINGUAL_SEO_LOCALES,
    lastModified: "page/ai-video",
  },
  "/skills": {
    locales: BILINGUAL_SEO_LOCALES,
    lastModified: "page/skills",
  },
  "/mcp": {
    locales: BILINGUAL_SEO_LOCALES,
    lastModified: "page/mcp",
  },
  "/mcp/wanmo": {
    locales: BILINGUAL_SEO_LOCALES,
    lastModified: "page/mcp",
  },
};

function sectionOptions(route: StaticRoute): EntryOptions {
  return {
    ...(route in SECTION_PRIORITIES
      ? SECTION_PRIORITIES[route as keyof typeof SECTION_PRIORITIES]
      : DEFAULT_PRIORITY),
    ...STATIC_ROUTE_OPTIONS[route],
  };
}

// The alternative pages are one dynamic route, so they are listed here by
// slug. Same two locales and hreflang set as each page's own metadata.
function alternativeEntries() {
  return ALTERNATIVE_SLUGS.flatMap((slug) =>
    localizedEntries(
      { pathname: "/alternatives/[slug]", params: { slug } },
      {
        priority: 0.7,
        changeFrequency: "weekly",
        locales: BILINGUAL_SEO_LOCALES,
        lastModified: `page/alternatives/${slug}`,
      },
    ),
  );
}

// Skill detail pages: one dynamic route, listed by registry slug. Every
// registry entry is published, so every slug is listed. Filtered list URLs
// (/skills?q=...) are noindex and never appear here.
function skillEntries() {
  return SKILL_SLUGS.flatMap((slug) =>
    localizedEntries(
      { pathname: "/skills/[slug]", params: { slug } },
      {
        priority: 0.6,
        changeFrequency: "weekly",
        locales: BILINGUAL_SEO_LOCALES,
        lastModified: "page/skills",
      },
    ),
  );
}

// Third-party MCP detail pages: one dynamic route, listed by registry slug.
// /mcp and /mcp/wanmo are static routes and come from the pathnames walk.
// Filtered list URLs (/mcp?q=...) are noindex and never appear here.
function mcpEntries() {
  return MCP_SLUGS.flatMap((slug) =>
    localizedEntries(
      { pathname: "/mcp/[slug]", params: { slug } },
      {
        priority: 0.6,
        changeFrequency: "weekly",
        locales: BILINGUAL_SEO_LOCALES,
        lastModified: "page/mcp",
      },
    ),
  );
}

function staticEntries() {
  const staticRoutes = (
    Object.keys(pathnames) as (keyof typeof pathnames)[]
  ).filter((route): route is StaticRoute => !route.includes("["));
  return staticRoutes
    .filter(
      (route) =>
        !privateSet.has(route) &&
        !REDIRECTED_ROUTES.has(route) &&
        !NOINDEX_ROUTES.has(route) &&
        !docUrlSet.has(
          getPathname({ locale: routing.defaultLocale, href: route }),
        ),
    )
    .flatMap((route) => localizedEntries(route, sectionOptions(route)))
    .concat(alternativeEntries())
    .concat(skillEntries())
    .concat(mcpEntries());
}

async function entries(name: SitemapName) {
  if (name === "static") return staticEntries();
  if (name === "docs")
    return DOCS_REGISTRY.flatMap((doc) =>
      localizedEntries(doc.path, {
        priority: doc.priority,
        changeFrequency: doc.changeFrequency,
        lastModified: doc.slug,
      }),
    );
  if (name === "blog")
    return BLOG_REGISTRY.flatMap((post) =>
      localizedEntries(
        { pathname: "/blog/[slug]", params: { slug: post.slug } },
        {
          priority: post.priority,
          changeFrequency: post.changeFrequency,
          lastModified: `blog/${post.slug}`,
          locales: "locales" in post ? post.locales : undefined,
        },
      ),
    );

  // A failed or empty catalog should be retried, not published as deleted URLs.
  const pricing = await getCatalog(false, true);
  if (!pricing.models?.length)
    throw new Error("[sitemap] pricing returned no models");

  const models = new Map(
    pricing.models.map((model) => [model.model_name, model]),
  );
  const now = Date.now();
  if (name === "compare") {
    return COMPARE_PAIRS.filter((pair) =>
      pair.every(
        (model) => models.has(model) && models.get(model)!.release_ts <= now,
      ),
    ).flatMap(([a, b]) => {
      const lastRelease = Math.max(
        models.get(a)!.release_ts || 0,
        models.get(b)!.release_ts || 0,
      );
      return localizedEntries(compareHref([a, b]), {
        priority: 0.5,
        changeFrequency: "weekly",
        locales: MODEL_PAGE_LOCALES,
        lastModified: lastRelease > 0 ? new Date(lastRelease) : undefined,
      });
    });
  }

  const vendors = new Map<string, number>();
  const urls: string[] = [];
  for (const model of models.values()) {
    const owner = resolveModelVendor(model.vendor, model.model_name);
    if (!hasRealVendor(owner)) continue;
    const vendor = vendorSlug(owner);
    const upcoming = model.release_ts > now;
    if (!upcoming)
      vendors.set(
        vendor,
        Math.max(vendors.get(vendor) ?? 0, model.release_ts || 0),
      );
    if (upcoming !== (name === "coming-soon")) continue;
    if (
      model.model_name.endsWith(":free") &&
      models.has(model.model_name.slice(0, -5))
    )
      continue;

    urls.push(
      ...localizedEntries(
        {
          pathname: "/models/[...slug]",
          params: { slug: [vendor, modelSlug(model.model_name)] },
        },
        {
          priority: 0.6,
          changeFrequency: "weekly",
          lastModified:
            !upcoming && model.release_ts > 0
              ? new Date(model.release_ts)
              : undefined,
          locales: MODEL_PAGE_LOCALES,
        },
      ),
    );
  }

  if (name === "models") {
    for (const [vendor, lastRelease] of vendors) {
      urls.push(
        ...localizedEntries(
          { pathname: "/models/[...slug]", params: { slug: [vendor] } },
          {
            priority: 0.5,
            changeFrequency: "weekly",
            lastModified: lastRelease > 0 ? new Date(lastRelease) : undefined,
            locales: MODEL_PAGE_LOCALES,
          },
        ),
      );
    }
  }
  return urls;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
) {
  const name = (await context.params).name.replace(/\.xml$/, "");
  if (env.siteNoindex || !SITEMAP_NAMES.some((sitemap) => sitemap === name)) {
    return new Response(null, { status: 404, headers: env.siteNoindexHeaders });
  }

  const urls = await entries(name as SitemapName);
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join("\n") +
    "\n</urlset>\n";
  if (urls.length > 50_000 || Buffer.byteLength(xml) > 52_428_800) {
    throw new Error(`[sitemap] ${name} exceeds sitemap size limits`);
  }
  return new Response(xml, {
    headers: {
      ...env.siteNoindexHeaders,
      "Cache-Control": "public, max-age=300",
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}

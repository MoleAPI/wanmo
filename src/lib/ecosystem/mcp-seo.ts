import type { TranslationKey } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import {
  BILINGUAL_SEO_LOCALES,
  getPageMetadata,
  isBilingualSeoLocale,
} from "@/lib/seo/metadata";
import {
  buildBreadcrumbListSchema,
  buildCollectionPageSchema,
  buildHowToSchema,
} from "@/lib/seo/structured-data";
import type { Metadata } from "next";
import type { Locale } from "next-intl";
import type { SoftwareApplication, WithContext } from "schema-dts";
import {
  mcpSourceUrl,
  WANMO_OFFICIAL_MCP,
  type McpLocale,
  type McpServerEntry,
} from "./mcp-registry";

type MetaText = { title: string; description: string; keywords: string };

/**
 * /mcp. Real copy in English and Simplified Chinese only, like /skills. A
 * URL with a search or filter parameter (`filtered`) is `noindex, follow`
 * in every locale, and its canonical is the clean /mcp: `href` never
 * carries the query.
 */
export function mcpListMetadata(
  locale: Locale,
  text: MetaText,
  filtered: boolean,
): Metadata {
  return getPageMetadata({
    locale,
    href: "/mcp",
    ...text,
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale) && !filtered,
  });
}

/** /mcp/wanmo: self canonical, same two indexed locales. */
export function wanmoMcpMetadata(locale: Locale, text: MetaText): Metadata {
  return getPageMetadata({
    locale,
    href: "/mcp/wanmo",
    ...text,
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale),
  });
}

/** /mcp/[slug]: self canonical, same two indexed locales. */
export function mcpDetailMetadata(
  locale: Locale,
  server: McpServerEntry,
  text: Pick<MetaText, "title" | "keywords">,
): Metadata {
  return getPageMetadata({
    locale,
    href: { pathname: "/mcp/[slug]", params: { slug: server.slug } },
    title: text.title,
    description: server.summary[locale === "zh-CN" ? "zh-CN" : "en"],
    keywords: text.keywords,
    locales: BILINGUAL_SEO_LOCALES,
    robots: isBilingualSeoLocale(locale),
  });
}

/**
 * The three connect steps of /mcp/wanmo. The page renders exactly these
 * keys and the HowTo JSON-LD is built from the same ones.
 */
export const WANMO_MCP_STEPS: readonly {
  name: TranslationKey;
  text: TranslationKey;
}[] = [
  { name: "MCP.WANMO.STEP_1_NAME", text: "MCP.WANMO.STEP_1_TEXT" },
  { name: "MCP.WANMO.STEP_2_NAME", text: "MCP.WANMO.STEP_2_TEXT" },
  { name: "MCP.WANMO.STEP_3_NAME", text: "MCP.WANMO.STEP_3_TEXT" },
];

type Crumbs = {
  homePath: string;
  homeName: string;
  listPath: string;
  listName: string;
};

/**
 * CollectionPage + ItemList and BreadcrumbList for /mcp. The official
 * server is item one, the third-party servers follow in registry order.
 * No rating, review, offer, star or download count anywhere.
 */
export function buildMcpListSchemas(
  input: Crumbs & {
    locale: McpLocale;
    name: string;
    description: string;
    wanmoPath: string;
    servers: readonly McpServerEntry[];
    serverPath: (slug: string) => string;
  },
) {
  return {
    breadcrumb: buildBreadcrumbListSchema([
      { name: input.homeName, url: input.homePath },
      { name: input.listName, url: input.listPath },
    ]),
    collection: buildCollectionPageSchema({
      name: input.name,
      description: input.description,
      url: input.listPath,
      items: [
        {
          name: WANMO_OFFICIAL_MCP.name,
          url: input.wanmoPath,
          description: WANMO_OFFICIAL_MCP.summary[input.locale],
        },
        ...input.servers.map((server) => ({
          name: server.title,
          url: input.serverPath(server.slug),
          description: server.summary[input.locale],
        })),
      ],
    }),
  };
}

/**
 * SoftwareApplication, HowTo and BreadcrumbList for /mcp/wanmo. The
 * software block has no `offers`, no `aggregateRating` and no `review`:
 * the server is a preview and nothing here has a price or a rating to
 * print. That costs the rich result, which is an accepted limit.
 */
export function buildWanmoMcpSchemas(
  input: Crumbs & {
    locale: McpLocale;
    path: string;
    pageName: string;
    howToName: string;
    steps: readonly { name: string; text: string }[];
  },
) {
  const url = `${env.siteOrigin}${input.path}`;
  const software: WithContext<SoftwareApplication> = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${url}#software`,
    name: WANMO_OFFICIAL_MCP.name,
    url,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Cross-platform",
    description: WANMO_OFFICIAL_MCP.summary[input.locale],
    inLanguage: input.locale,
    releaseNotes: "Preview",
    publisher: {
      "@type": "Organization",
      name: env.appName,
      url: env.siteOrigin,
    },
  };
  return {
    breadcrumb: buildBreadcrumbListSchema([
      { name: input.homeName, url: input.homePath },
      { name: input.listName, url: input.listPath },
      { name: input.pageName, url: input.path },
    ]),
    software,
    howTo: buildHowToSchema(
      input.howToName,
      WANMO_OFFICIAL_MCP.summary[input.locale],
      input.path,
      [...input.steps],
    ),
  };
}

/**
 * SoftwareApplication and BreadcrumbList for one third-party server. The
 * author is its maintainer, never Wanmo. No offer and no rating.
 */
export function buildMcpDetailSchemas(
  input: Crumbs & {
    locale: McpLocale;
    path: string;
    server: McpServerEntry;
  },
) {
  const { server, locale } = input;
  const url = `${env.siteOrigin}${input.path}`;
  const software: WithContext<SoftwareApplication> = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": `${url}#software`,
    name: server.title,
    url,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Cross-platform",
    description: server.summary[locale],
    inLanguage: locale,
    author: {
      "@type": "Organization",
      name: server.maintainer.name,
      url: server.maintainer.url,
    },
    license: server.license.url,
    isBasedOn: mcpSourceUrl(server),
    ...(server.package && { softwareVersion: server.package.version }),
    dateModified: server.verifiedAt,
  };
  return {
    breadcrumb: buildBreadcrumbListSchema([
      { name: input.homeName, url: input.homePath },
      { name: input.listName, url: input.listPath },
      { name: server.title, url: input.path },
    ]),
    software,
  };
}

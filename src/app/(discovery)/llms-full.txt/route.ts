import { getPathname } from "@/i18n/navigation";
import { BLOG_REGISTRY, DOCS_REGISTRY } from "@/i18n/registry";
import { routing, type Pathname } from "@/i18n/routing";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { resolveSiteOriginFromHeaders } from "@/lib/config/request-origin";
import {
  protocolRuleLines,
  openCodeInstructions,
  illustratedClientInstructions,
} from "@/lib/seo/client-setup";
import { formatPublicModelPricing } from "@/lib/seo/structured-data";
import {
  mcpDiscoveryLines,
  skillsDiscoveryLines,
} from "@/lib/ecosystem/discovery";
import { studioDiscoveryLines } from "@/lib/studio/discovery";
import { modelHref } from "@/lib/utils/base";
import { getCatalog } from "@/server/models/pricing/pricing.service";
import { createTranslator } from "next-intl";
import messages from "../../../../public/i18n/en.json";

export const dynamic = "force-dynamic";

// Links follow the request's host (spec v2.5 item 4, request-origin.ts).
export async function GET(request: Request) {
  const locale = routing.defaultLocale;
  const siteOrigin = resolveSiteOriginFromHeaders(request.headers);
  const page = (href: Pathname) => siteOrigin + getPathname({ locale, href });
  const t = createTranslator({ locale, messages });
  const catalog = await getCatalog(false, true).catch(() => null);
  const models = new Map(
    catalog?.models.map((model) => [model.model_name, model]),
  );
  const lines = [
    `# ${env.appName} full discovery index`,
    "",
    `> Quick reference: ${siteOrigin}/llms.txt`,
    "",
    "## API Protocols",
    "",
    ...protocolRuleLines(env.apiUrl),
    ...illustratedClientInstructions(env.apiUrl),
    ...openCodeInstructions(env.apiUrl),
    "",
    "## Models",
    "",
    ...Array.from(models.values(), (model) => {
      const paid = model.model_name.endsWith(":free")
        ? models.get(model.model_name.slice(0, -5))
        : undefined;
      const canonical = paid ?? model;
      const url = page(modelHref(canonical.model_name, canonical.vendor));
      const availability = model.online ? "" : " (currently offline)";
      return `- [${model.model_name.replace(/[\[\]\r\n]/g, "")}](${url})${availability}: ${formatPublicModelPricing(model)}`;
    }),
    "",
    "## Image and Video Generation",
    "",
    ...studioDiscoveryLines(page),
    "",
    "## Agent Skills",
    "",
    ...skillsDiscoveryLines(page),
    "",
    "## MCP",
    "",
    ...mcpDiscoveryLines(page),
    "",
    "## Documentation",
    "",
    ...DOCS_REGISTRY.map(
      (doc) =>
        `- [${t(`${doc.i18nPrefix}.TITLE`, APP_VALUES)}](${page(doc.path)})`,
    ),
    "",
    "## Blog",
    "",
    ...BLOG_REGISTRY.map(
      (post) =>
        `- [${t(`${post.i18nKey}.TITLE`, APP_VALUES)}](${page({ pathname: "/blog/[slug]", params: { slug: post.slug } })})`,
    ),
    "",
  ];

  return new Response(lines.join("\n"), {
    status: models.size ? 200 : 503,
    headers: {
      ...env.siteNoindexHeaders,
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": models.size
        ? "public, max-age=3600, s-maxage=3600"
        : "no-store",
      ...(!models.size && { "Retry-After": "300" }),
    },
  });
}

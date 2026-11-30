import { WanmoMcpPage } from "@/components/pages/navbar/mcp/wanmo-mcp-page";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { getRequestSiteOrigin } from "@/lib/config/request-origin";
import {
  buildWanmoClientConfigs,
  buildWanmoRestFallback,
  buildWanmoStdioTemplate,
  wanmoMcpEndpoint,
  wanmoRestBase,
  wanmoServerCardUrl,
} from "@/lib/ecosystem/mcp-config";
import { WANMO_OFFICIAL_MCP } from "@/lib/ecosystem/mcp-registry";
import {
  buildWanmoMcpSchemas,
  WANMO_MCP_STEPS,
  wanmoMcpMetadata,
} from "@/lib/ecosystem/mcp-seo";
import { skillLocale } from "@/lib/ecosystem/skills-registry";
import { JsonLd } from "@/lib/seo/json-ld";
import { serverLocale } from "@/lib/utils/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return wanmoMcpMetadata(locale, {
    title: t("MCP.WANMO.META.TITLE", APP_VALUES),
    description: t("MCP.WANMO.META.DESCRIPTION", APP_VALUES),
    keywords: t("MCP.WANMO.META.KEYWORDS", APP_VALUES),
  });
}

export default async function WanmoMcpRoute(props: Props) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const language = skillLocale(locale);
  // The host the reader is on (staging.example.com vs wanmo.ai), resolved here
  // and passed down: the templates and the server card link follow it.
  // Canonical and JSON-LD stay on env.siteOrigin.
  const siteOrigin = await getRequestSiteOrigin();
  const origins = { siteOrigin, apiUrl: env.apiUrl };

  const schemas = buildWanmoMcpSchemas({
    locale: language,
    path: localeUrl(locale, "/mcp/wanmo"),
    homePath: localeUrl(locale, "/"),
    homeName: t("NAV.HOME"),
    listPath: localeUrl(locale, "/mcp"),
    listName: t("MCP.BREADCRUMB"),
    pageName: WANMO_OFFICIAL_MCP.name,
    howToName: t("MCP.WANMO.HOWTO_NAME"),
    // The same three keys the page renders in its connect section.
    steps: WANMO_MCP_STEPS.map((step) => ({
      name: t(step.name),
      text: t(step.text),
    })),
  });

  return (
    <>
      <JsonLd id="mcp-wanmo-breadcrumb" data={schemas.breadcrumb} />
      <JsonLd id="mcp-wanmo-software" data={schemas.software} />
      <JsonLd id="mcp-wanmo-howto" data={schemas.howTo} />
      <WanmoMcpPage
        locale={language}
        endpoint={wanmoMcpEndpoint(siteOrigin, env.siteOrigin)}
        serverCardUrl={wanmoServerCardUrl(siteOrigin)}
        restBase={wanmoRestBase(env.apiUrl)}
        configs={buildWanmoClientConfigs(origins, env.siteOrigin)}
        stdioTemplate={buildWanmoStdioTemplate()}
        rest={buildWanmoRestFallback(origins, language)}
      />
    </>
  );
}

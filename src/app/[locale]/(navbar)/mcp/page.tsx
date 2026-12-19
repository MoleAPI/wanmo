import { McpHome } from "@/components/pages/navbar/mcp/mcp-home";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES, SOURCE_CODE_URL } from "@/lib/config/constants";
import { hasMcpFilterParams } from "@/lib/ecosystem/mcp-filter";
import { MCP_SERVERS } from "@/lib/ecosystem/mcp-registry";
import { buildMcpListSchemas, mcpListMetadata } from "@/lib/ecosystem/mcp-seo";
import { skillLocale } from "@/lib/ecosystem/skills-registry";
import { JsonLd } from "@/lib/seo/json-ld";
import { serverLocale } from "@/lib/utils/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// The clean URL is indexed (en, zh-CN). Any ?q=, ?category=, ?transport= or
// ?level= makes this response noindex, follow, canonical to /mcp.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return mcpListMetadata(
    locale,
    {
      title: t("MCP.META.TITLE", APP_VALUES),
      description: t("MCP.META.DESCRIPTION", APP_VALUES),
      keywords: t("MCP.META.KEYWORDS", APP_VALUES),
    },
    hasMcpFilterParams(await props.searchParams),
  );
}

export default async function McpPage(props: Props) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const language = skillLocale(locale);

  // The structured data always describes the whole page the canonical
  // points at: the official server, then the full directory.
  const schemas = buildMcpListSchemas({
    locale: language,
    homePath: localeUrl(locale, "/"),
    homeName: t("NAV.HOME"),
    listPath: localeUrl(locale, "/mcp"),
    listName: t("MCP.BREADCRUMB"),
    name: t("MCP.H1"),
    description: t("MCP.META.DESCRIPTION", APP_VALUES),
    wanmoPath: localeUrl(locale, "/mcp/wanmo"),
    servers: MCP_SERVERS,
    serverPath: (slug) =>
      localeUrl(locale, { pathname: "/mcp/[slug]", params: { slug } }),
  });

  return (
    <>
      <JsonLd id="mcp-breadcrumb" data={schemas.breadcrumb} />
      <JsonLd id="mcp-collection" data={schemas.collection} />
      <McpHome locale={language} repoUrl={SOURCE_CODE_URL} />
    </>
  );
}

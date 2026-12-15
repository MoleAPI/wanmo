import { McpDetail } from "@/components/pages/navbar/mcp/mcp-detail";
import { localeUrl } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getMcpServer } from "@/lib/ecosystem/mcp-registry";
import {
  buildMcpDetailSchemas,
  mcpDetailMetadata,
} from "@/lib/ecosystem/mcp-seo";
import { skillLocale } from "@/lib/ecosystem/skills-registry";
import { JsonLd } from "@/lib/seo/json-ld";
import { notFoundMetadata } from "@/lib/seo/metadata";
import { serverLocale } from "@/lib/utils/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ locale: string; slug: string }> };

// /mcp/wanmo is a static segment next to this one and wins the match, so
// the official server never reaches this lookup. An unknown slug is a 404.
export async function generateMetadata(props: Props): Promise<Metadata> {
  const server = getMcpServer((await props.params).slug);
  if (!server) return notFoundMetadata();
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return mcpDetailMetadata(locale, server, {
    title: t("MCP.DETAIL.META.TITLE", { ...APP_VALUES, title: server.title }),
    keywords: t("MCP.DETAIL.META.KEYWORDS", { title: server.title }),
  });
}

export default async function McpServerPage(props: Props) {
  const server = getMcpServer((await props.params).slug);
  if (!server) notFound();
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  const language = skillLocale(locale);

  const schemas = buildMcpDetailSchemas({
    locale: language,
    server,
    path: localeUrl(locale, {
      pathname: "/mcp/[slug]",
      params: { slug: server.slug },
    }),
    homePath: localeUrl(locale, "/"),
    homeName: t("NAV.HOME"),
    listPath: localeUrl(locale, "/mcp"),
    listName: t("MCP.BREADCRUMB"),
  });

  return (
    <>
      <JsonLd id={`mcp-${server.slug}-breadcrumb`} data={schemas.breadcrumb} />
      <JsonLd id={`mcp-${server.slug}-software`} data={schemas.software} />
      <McpDetail server={server} locale={language} />
    </>
  );
}

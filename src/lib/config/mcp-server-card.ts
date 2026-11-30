import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { getTranslations } from "next-intl/server";
import { serverLocale } from "@/lib/utils/server";
import { APP_VALUES, type TranslationKey } from "./constants";
import { resolveSiteOriginFromHeaders } from "./request-origin";
import { WEBMCP_TOOLS } from "./webmcp-tools";

type Translator = (
  key: TranslationKey,
  values?: Record<string, string | number | Date>,
) => string;

/**
 * The WebMCP server card. `siteOrigin` is the origin the request was made
 * to (request-origin.ts), so https://staging.example.com/.well-known/mcp/... names
 * staging.example.com and production names wanmo.ai.
 *
 * This card describes the in-browser WebMCP tools and nothing else.
 * `documentation` points at /mcp/wanmo, the page of the separate remote
 * MCP server, which says there whether that server is open yet. No remote
 * endpoint is advertised here while it does not answer.
 */
export function buildMcpServerCard(t: Translator, siteOrigin: string) {
  const tools = WEBMCP_TOOLS.map((descriptor) => ({
    name: descriptor.name,
    description: t(descriptor.descriptionKey, APP_VALUES),
    inputSchema: descriptor.inputSchema,
    annotations: { readOnlyHint: descriptor.readOnly },
  }));

  return {
    version: "1.0",
    protocolVersion: "2025-06-18",
    serverInfo: {
      name: APP_VALUES.appName,
      version: "1.0.0",
      description: t("WELL_KNOWN.MCP.SERVER_DESCRIPTION", APP_VALUES),
      homepage: siteOrigin,
      documentation:
        siteOrigin +
        getPathname({ locale: routing.defaultLocale, href: "/mcp/wanmo" }),
    },
    transport: {
      type: "webmcp",
      webmcp: { homepage: siteOrigin },
    },
    capabilities: { tools: {} },
    tools,
  };
}

// Both well-known URIs are published conventions, so each path keeps
// responding; only the body is shared. The body follows the request host,
// which is also what an edge cache keys this URL by; `Vary: Host` says so
// to any cache that does not.
export async function mcpServerCardResponse(request: Request) {
  const locale = await serverLocale();
  const t = await getTranslations({ locale });
  const siteOrigin = resolveSiteOriginFromHeaders(request.headers);
  return Response.json(buildMcpServerCard(t, siteOrigin), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
      Vary: "Host",
    },
  });
}

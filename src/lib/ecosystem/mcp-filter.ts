import {
  MCP_CATEGORIES,
  MCP_INTEGRATION_LEVEL_IDS,
  MCP_TRANSPORT_IDS,
  type McpCategoryId,
  type McpIntegrationLevel,
  type McpServerEntry,
  type McpTransport,
} from "./mcp-registry";

/** Search input is cut here before it is matched (07-skill-mcp-hub-spec §2.2). */
export const MCP_QUERY_MAX = 100;

/** The four URL parameters of /mcp. One value each, no arrays. */
export const MCP_FILTER_PARAMS = [
  "q",
  "category",
  "transport",
  "level",
] as const;

export type McpFilters = {
  q?: string;
  category?: McpCategoryId;
  transport?: McpTransport;
  level?: McpIntegrationLevel;
};

/** Trimmed, lower-cased, at most `MCP_QUERY_MAX` characters. */
export function normalizeMcpQuery(q: unknown): string {
  if (typeof q !== "string") return "";
  return q.trim().slice(0, MCP_QUERY_MAX).trim().toLowerCase();
}

type RawParams = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

/**
 * Filters from a query string. A value outside its allowlist is dropped,
 * not guessed: `?level=nope` filters nothing.
 */
export function parseMcpFilters(params: RawParams): McpFilters {
  const category = single(params.category);
  const transport = single(params.transport);
  const level = single(params.level);
  const q = normalizeMcpQuery(single(params.q));
  return {
    q: q || undefined,
    category: MCP_CATEGORIES.find((entry) => entry.id === category)?.id,
    transport: MCP_TRANSPORT_IDS.find((entry) => entry === transport),
    level: MCP_INTEGRATION_LEVEL_IDS.find((entry) => entry === level),
  };
}

/**
 * True when the URL carries any search or filter parameter, valid or not.
 * Such a URL is `noindex, follow` and canonical to the clean /mcp.
 */
export function hasMcpFilterParams(params: RawParams): boolean {
  return MCP_FILTER_PARAMS.some((name) => params[name] !== undefined);
}

// Lower is better: exact name, name prefix, summary, then maintainer,
// repository and package.
function rank(server: McpServerEntry, needle: string): number | null {
  const title = server.title.toLowerCase();
  if (server.slug === needle || title === needle) return 0;
  if (server.slug.startsWith(needle) || title.startsWith(needle)) return 1;
  if (
    title.includes(needle) ||
    server.summary.en.toLowerCase().includes(needle) ||
    server.summary["zh-CN"].toLowerCase().includes(needle)
  )
    return 2;
  if (
    server.maintainer.name.toLowerCase().includes(needle) ||
    server.sourceRepo.toLowerCase().includes(needle) ||
    (server.package?.name.toLowerCase().includes(needle) ?? false)
  )
    return 3;
  return null;
}

/**
 * Category, transport and integration level intersect; the query then
 * ranks what is left. Plain string matching. Ties keep the registry order.
 */
export function filterMcpServers(
  servers: readonly McpServerEntry[],
  filters: McpFilters = {},
): McpServerEntry[] {
  const kept = servers.filter(
    (server) =>
      (!filters.category || server.category === filters.category) &&
      (!filters.transport || server.transports.includes(filters.transport)) &&
      (!filters.level || server.integrationLevel === filters.level),
  );
  const needle = normalizeMcpQuery(filters.q);
  if (!needle) return kept;
  return kept
    .map((server, index) => ({ server, index, rank: rank(server, needle) }))
    .filter(
      (
        entry,
      ): entry is { server: McpServerEntry; index: number; rank: number } =>
        entry.rank !== null,
    )
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.server);
}

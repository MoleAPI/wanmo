import { MCP_SERVERS, WANMO_OFFICIAL_MCP } from "./mcp-registry";
import { SKILLS } from "./skills-registry";

/**
 * The Skill Hub as /llms.txt and /llms-full.txt list it: the directory
 * itself, with the entry count read from the registry. No per-skill
 * popularity, and no claim that a client install was tested.
 */
export function skillsDiscoveryLines(
  page: (href: "/skills") => string,
): string[] {
  return [
    `- [Agent Skills Hub](${page("/skills")}): ${SKILLS.length} open-source Agent Skills with source repository, pinned ref, SPDX license, declared permissions and a copyable install prompt for Claude Code, Codex, Cursor, DSH and WorkBuddy.`,
  ];
}

/**
 * The MCP pages as /llms.txt and /llms-full.txt list them. The official
 * server is a preview and the line says so, with the REST API as what
 * works today. The directory count is read from the registry.
 */
export function mcpDiscoveryLines(
  page: (href: "/mcp" | "/mcp/wanmo") => string,
): string[] {
  const { tools, status } = WANMO_OFFICIAL_MCP;
  const stage = status === "live" ? "Live" : "Preview, not connectable yet";
  return [
    `- [${WANMO_OFFICIAL_MCP.name}](${page("/mcp/wanmo")}): ${stage}. ${tools.length} planned tools (${tools.map((tool) => tool.name).join(", ")}), config templates for Claude Code, Codex, Cursor, Claude, ChatGPT, DSH and WorkBuddy. Until it opens, use the OpenAI-compatible REST API on the same page.`,
    `- [MCP Server Directory](${page("/mcp")}): ${MCP_SERVERS.length} third-party open-source MCP servers with source repository, pinned version, SPDX license, declared permissions and a redacted config template. None is official to Wanmo.`,
  ];
}

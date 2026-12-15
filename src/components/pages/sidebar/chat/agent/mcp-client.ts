"use client";
import type { RemoteServer, RemoteTool } from "./extensions-store";
const sessions = new Map<string, string>();
let nextId = 0;
export async function mcpRequest(
  server: RemoteServer,
  method: string,
  params?: Record<string, unknown>,
  signal?: AbortSignal,
) {
  const notification = method === "notifications/initialized";
  const response = await fetch("/api/ai/chat/tools/mcp-proxy", {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal,
    body: JSON.stringify({
      url: server.url,
      headers: server.headers,
      sessionId: sessions.get(server.id),
      message: {
        jsonrpc: "2.0",
        ...(notification ? {} : { id: ++nextId }),
        method,
        ...(params ? { params } : {}),
      },
    }),
  });
  const session = response.headers.get("mcp-session-id");
  if (session) sessions.set(server.id, session);
  if (!response.ok) throw new Error(`MCP request failed (${response.status})`);
  if (response.status === 204) return undefined;
  const message = await response.json();
  if (message.error) throw new Error("MCP tool request failed");
  return message.result;
}
export async function syncRemoteTools(
  server: RemoteServer,
  signal?: AbortSignal,
): Promise<RemoteTool[]> {
  sessions.delete(server.id);
  await mcpRequest(
    server,
    "initialize",
    {
      protocolVersion: "2025-03-26",
      capabilities: {},
      clientInfo: { name: "Wanmo", version: "1.0" },
    },
    signal,
  );
  await mcpRequest(server, "notifications/initialized", undefined, signal);
  const tools: RemoteTool[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const result = await mcpRequest(
      server,
      "tools/list",
      cursor ? { cursor } : {},
      signal,
    );
    if (!Array.isArray(result?.tools)) throw new Error("Invalid MCP tool list");
    for (const tool of result.tools) {
      if (
        typeof tool.name !== "string" ||
        !/^[a-zA-Z0-9_-]{1,48}$/.test(tool.name) ||
        !tool.inputSchema ||
        tool.inputSchema.type !== "object"
      )
        continue;
      if (!tools.some((item) => item.name === tool.name))
        tools.push({
          name: tool.name,
          description:
            typeof tool.description === "string"
              ? tool.description.slice(0, 4000)
              : undefined,
          inputSchema: tool.inputSchema,
        });
      if (tools.length > 100) throw new Error("MCP tool list too large");
    }
    cursor =
      typeof result.nextCursor === "string" ? result.nextCursor : undefined;
    if (!cursor) return tools;
  }
  throw new Error("MCP tool list too large");
}
export async function callRemoteTool(
  server: RemoteServer,
  name: string,
  input: unknown,
  signal?: AbortSignal,
) {
  if (!sessions.has(server.id)) await syncRemoteTools(server, signal);
  return mcpRequest(server, "tools/call", { name, arguments: input }, signal);
}

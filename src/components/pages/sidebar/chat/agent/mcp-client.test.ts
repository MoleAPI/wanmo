import { expect, test } from "bun:test";
import { syncRemoteTools, callRemoteTool } from "./mcp-client";
import type { RemoteServer } from "./extensions-store";

test("remote MCP initializes, paginates tools and reuses its session for calls", async () => {
  const original = globalThis.fetch;
  type ProxyCall = {
    sessionId?: string;
    message: {
      method: string;
      id?: number;
      params: { cursor?: string; name?: string; arguments?: unknown };
    };
  };
  const calls: ProxyCall[] = [];
  const server: RemoteServer = {
    id: "client-test",
    name: "Example",
    url: "https://example.com/mcp",
    headers: { Authorization: "example-only" },
    enabled: true,
    tools: [],
  };
  globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as ProxyCall;
    calls.push(body);
    if (body.message.method === "notifications/initialized")
      return new Response(null, { status: 204 });
    const result =
      body.message.method === "tools/list"
        ? {
            tools: [
              {
                name: body.message.params.cursor ? "second" : "first",
                inputSchema: { type: "object", properties: {} },
              },
            ],
            ...(body.message.params.cursor ? {} : { nextCursor: "next" }),
          }
        : {};
    return Response.json(
      { jsonrpc: "2.0", id: body.message.id, result },
      { headers: { "mcp-session-id": "example-session" } },
    );
  }) as typeof fetch;
  try {
    expect((await syncRemoteTools(server)).map((tool) => tool.name)).toEqual([
      "first",
      "second",
    ]);
    await callRemoteTool(server, "first", { query: "example" });
    expect(calls.map((call) => call.message.method)).toEqual([
      "initialize",
      "notifications/initialized",
      "tools/list",
      "tools/list",
      "tools/call",
    ]);
    expect(calls[1].message.id).toBeUndefined();
    expect(
      calls.slice(1).every((call) => call.sessionId === "example-session"),
    ).toBe(true);
    expect(calls[4].message.params).toEqual({
      name: "first",
      arguments: { query: "example" },
    });
  } finally {
    globalThis.fetch = original;
  }
});

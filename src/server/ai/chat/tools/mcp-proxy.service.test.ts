import { describe, expect, test, spyOn } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { FetchRefusedError } from "@/lib/config/safe-fetch";
import { mcpProxy, mcpProxyBody, mcpRequestError } from "./mcp-proxy.service";

const input = {
  url: "https://example.com/mcp",
  message: { jsonrpc: "2.0" as const, id: 1, method: "tools/list" as const },
};
const answer =
  (body: string, contentType = "application/json") =>
  async () => ({
    buffer: Buffer.from(body),
    contentType,
    status: 200,
    sessionId: "session-1",
  });

describe("MCP proxy", () => {
  test("rejects private, loopback and metadata destinations through safe fetch", async () => {
    for (const host of ["127.0.0.1", "10.0.0.1", "169.254.169.254", "[::1]"]) {
      const res = await mcpProxy(1, { ...input, url: `https://${host}/mcp` });
      expect(res.status).toBe(502);
      expect(await res.text()).toContain("refused");
    }
  });
  test("rejects http and credentials in URLs before egress", async () => {
    for (const url of ["http://example.com/mcp", "https://key@example.com/mcp"])
      expect((await mcpProxy(1, { ...input, url })).status).toBe(400);
  });
  test("schema refuses non-whitelisted methods and oversized fields", () => {
    expect(
      Value.Check(mcpProxyBody, {
        ...input,
        message: { ...input.message, method: "resources/read" },
      }),
    ).toBe(false);
    expect(Value.Check(mcpProxyBody, { ...input, url: "a".repeat(2049) })).toBe(
      false,
    );
    expect(
      Value.Check(mcpProxyBody, {
        ...input,
        headers: { a: "1", b: "2", c: "3", d: "4", e: "5" },
      }),
    ).toBe(false);
  });
  test("refuses cookie, host and forwarding headers", async () => {
    for (const name of ["Cookie", "Host", "X-Forwarded-For"])
      expect(
        (await mcpProxy(1, { ...input, headers: { [name]: "secret" } })).status,
      ).toBe(400);
  });
  test("parses JSON and SSE and forwards session id", async () => {
    for (const [body, type] of [
      ['{"jsonrpc":"2.0","id":1,"result":{"tools":[]}}', "application/json"],
      [
        'event: message\r\ndata: {"jsonrpc":"2.0","id":1,"result":{"tools":[]}}\r\n\r\n',
        "text/event-stream",
      ],
    ]) {
      const res = await mcpProxy(1, input, answer(body, type));
      expect(res.headers.get("mcp-session-id")).toBe("session-1");
      expect((await res.json()).result.tools).toEqual([]);
    }
  });
  test("caps responses and never logs authentication or upstream errors", async () => {
    const log = spyOn(console, "error");
    const secret = "test-credential-value";
    let max = 0;
    const res = await mcpProxy(
      1,
      { ...input, headers: { Authorization: secret } },
      async (_url, opts) => {
        max = opts?.maxBytes ?? 0;
        throw new FetchRefusedError(secret);
      },
    );
    expect(max).toBe(1024 * 1024);
    expect(await res.text()).not.toContain(secret);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

test("MCP proxy rejects unsigned and guest callers before egress", async () => {
  expect((await mcpProxy(null, input)).status).toBe(401);
  expect((await mcpProxy(0, input)).status).toBe(401);
});

test("safe response reader rejects bodies over the proxy cap", async () => {
  const { readBodyWithLimit } = await import("@/lib/config/safe-fetch");
  await expect(
    readBodyWithLimit(
      new Response(new Uint8Array(1024 * 1024 + 1)),
      1024 * 1024,
      Date.now() + 1000,
    ),
  ).rejects.toBeInstanceOf(FetchRefusedError);
});
test("SSE reading finishes on a matching message without waiting for connection close", async () => {
  const { readBodyWithLimit } = await import("@/lib/config/safe-fetch");
  let cancelled = false;
  const response = new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(
          new TextEncoder().encode(
            'data: {"jsonrpc":"2.0","id":1,"result":{}}\n\n',
          ),
        );
      },
      cancel() {
        cancelled = true;
      },
    }),
  );
  await mcpProxy(1, input, async (_url, opts) => ({
    buffer: await readBodyWithLimit(
      response,
      opts?.maxBytes ?? 0,
      Date.now() + 1000,
      opts?.stopWhen,
    ),
    status: 200,
    contentType: "text/event-stream",
    sessionId: null,
  }));
  expect(cancelled).toBe(true);
});

test("validation errors never echo credential fields", async () => {
  const { Elysia } = await import("elysia");
  const app = new Elysia()
    .onError(({ code, request }) =>
      mcpRequestError(code, new URL(request.url).pathname),
    )
    .post("/chat/tools/mcp-proxy", () => "unreachable", { body: mcpProxyBody });
  const log = spyOn(console, "error");
  try {
    const response = await app.handle(
      new Request("http://localhost/chat/tools/mcp-proxy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...input,
          headers: { Authorization: "credential-not-for-errors" },
          message: { ...input.message, method: "resources/read" },
        }),
      }),
    );
    expect(response.status).toBe(400);
    const error = await response.text();
    expect(error).toBe('{"error":"invalid_request"}');
    expect(error).not.toContain("Authorization");
    expect(error).not.toContain("credential-not-for-errors");
    expect(log).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});

test("MCP rate limits count each signed-in user separately", async () => {
  const phase = process.env.NEXT_PHASE;
  process.env.NEXT_PHASE = "phase-production-build";
  const { rateLimit } = await import("@/server/rate-limit");
  if (phase === undefined) delete process.env.NEXT_PHASE;
  else process.env.NEXT_PHASE = phase;
  const limit = rateLimit("mcp-user-test", 1);
  const request = new Request("https://example.com");
  expect(await limit({ request, key: "user-a" })).toBeUndefined();
  expect(await limit({ request, key: "user-b" })).toBeUndefined();
  expect((await limit({ request, key: "user-a" }))?.status).toBe(429);
});

test("JSON-RPC error messages and data never reveal authentication", async () => {
  const response = await mcpProxy(
    1,
    { ...input, headers: { Authorization: "credential-not-for-errors" } },
    answer(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        error: {
          code: -32603,
          message: "Authorization: credential-not-for-errors",
          data: { Authorization: "credential-not-for-errors" },
        },
      }),
    ),
  );
  const body = await response.text();
  expect(body).not.toContain("Authorization");
  expect(body).not.toContain("credential-not-for-errors");
  expect(JSON.parse(body).error).toEqual({
    code: -32000,
    message: "upstream_rpc_error",
  });
});

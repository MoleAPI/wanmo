import { describe, expect, test, spyOn } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import { FetchRefusedError } from "@/lib/config/safe-fetch";
import { mcpProxy, mcpProxyBody } from "./mcp-proxy.service";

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
    const res = await mcpProxy(1, 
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
});

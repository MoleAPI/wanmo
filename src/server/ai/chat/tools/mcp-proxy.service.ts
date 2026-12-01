import { GUEST_USER_ID } from "@/lib/config/constants";
import { t } from "elysia";
import { safeFetchRaw, FetchRefusedError } from "@/lib/config/safe-fetch";

export const mcpProxyBody = t.Object(
  {
    url: t.String({ minLength: 1, maxLength: 2048 }),
    headers: t.Optional(
      t.Record(t.String({ maxLength: 64 }), t.String({ maxLength: 4096 }), {
        maxProperties: 4,
      }),
    ),
    sessionId: t.Optional(
      t.String({ maxLength: 256, pattern: "^[\\x21-\\x7e]+$" }),
    ),
    message: t.Object(
      {
        jsonrpc: t.Literal("2.0"),
        id: t.Optional(t.Union([t.String({ maxLength: 128 }), t.Number()])),
        method: t.Union([
          t.Literal("initialize"),
          t.Literal("notifications/initialized"),
          t.Literal("tools/list"),
          t.Literal("tools/call"),
        ]),
        params: t.Optional(t.Record(t.String(), t.Unknown())),
      },
      { additionalProperties: false },
    ),
  },
  { additionalProperties: false },
);

export function mcpRequestError(code: unknown, pathname: string) {
  if (
    pathname.endsWith("/chat/tools/mcp-proxy") &&
    (code === "VALIDATION" || code === "PARSE")
  )
    return Response.json({ error: "invalid_request" }, { status: 400 });
}

type ProxyInput = typeof mcpProxyBody.static;
const allowedHeaders = new Set(["authorization", "x-api-key"]);

function sseMessage(raw: string, id: string | number | undefined): unknown {
  for (const event of raw.replaceAll("\r\n", "\n").split("\n\n")) {
    const data = event
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (!data) continue;
    try {
      const message = JSON.parse(data);
      if (
        message?.jsonrpc === "2.0" &&
        message.id === id &&
        ("result" in message || "error" in message)
      )
        return message;
    } catch {
      /* An incomplete event may finish in the next chunk. */
    }
  }
}

export async function mcpProxy(
  userId: number | null,
  body: ProxyInput,
  fetchRemote = safeFetchRaw,
): Promise<Response> {
  // Errors deliberately contain categories only: upstream bodies and exceptions may hold credentials.
  const fail = (error: string, status: number) =>
    Response.json({ error }, { status });
  if (userId === null || userId === GUEST_USER_ID)
    return fail("unauthorized", 401);
  try {
    const url = new URL(body.url);
    if (url.protocol !== "https:" || url.username || url.password)
      return fail("address_refused", 400);
    const headers: Record<string, string> = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-03-26",
    };
    for (const [name, value] of Object.entries(body.headers ?? {})) {
      if (!allowedHeaders.has(name.toLowerCase()) || /[\r\n]/.test(value))
        return fail("header_refused", 400);
      headers[name.toLowerCase()] = value;
    }
    if (body.sessionId) headers["mcp-session-id"] = body.sessionId;
    const encoded = JSON.stringify(body.message);
    if (encoded.length > 64 * 1024) return fail("request_too_large", 413);
    const result = await fetchRemote(url.href, {
      method: "POST",
      headers,
      body: encoded,
      maxBytes: 1024 * 1024,
      stopWhen: (buffer) =>
        sseMessage(buffer.toString("utf8"), body.message.id) !== undefined,
    });
    if (result.status >= 400)
      return fail(result.status < 500 ? "upstream_4xx" : "upstream_5xx", 502);
    const responseHeaders = new Headers();
    if (result.sessionId && /^[\x21-\x7e]{1,256}$/.test(result.sessionId))
      responseHeaders.set("Mcp-Session-Id", result.sessionId);
    if (result.status === 202 || result.status === 204)
      return new Response(null, { status: 204, headers: responseHeaders });
    const raw = result.buffer.toString("utf8");
    let message: unknown;
    if (result.contentType?.startsWith("text/event-stream")) {
      message = sseMessage(raw, body.message.id);
    } else if (result.contentType?.startsWith("application/json"))
      message = JSON.parse(raw);
    if (
      !message ||
      typeof message !== "object" ||
      !("jsonrpc" in message) ||
      message.jsonrpc !== "2.0" ||
      !("id" in message) ||
      message.id !== body.message.id
    )
      return fail("invalid_response", 502);
    if ("error" in message)
      message = {
        jsonrpc: "2.0",
        id: body.message.id,
        error: { code: -32000, message: "upstream_rpc_error" },
      };
    return Response.json(message, { headers: responseHeaders });
  } catch (error) {
    return fail(
      error instanceof FetchRefusedError
        ? "address_or_size_refused"
        : error instanceof DOMException && error.name === "TimeoutError"
          ? "timeout"
          : "upstream_failed",
      502,
    );
  }
}

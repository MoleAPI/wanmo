import {
  TEXT_OUTPUT_TOKENS,
  TEXT_RATE_HEADERS,
  responseText,
} from "@/lib/studio/text-batch";
import { STUDIO_PROMPT_MAX } from "@/lib/studio/studio-params";
import {
  resolveBestKey,
  authedUpstreamHeaders,
} from "@/server/billing/token/best-key.service";
import { upstreamApiUrl } from "@/server/constants";
import { Elysia, t } from "elysia";

export const textRoute = new Elysia().post(
  "/text/draft",
  async ({ body, cookie, request }) => {
    const headers = await authedUpstreamHeaders(cookie);
    if (!headers) return new Response(null, { status: 401 });
    const key = await resolveBestKey(headers);
    if (!key) return new Response(null, { status: 403 });
    const upstream = await fetch(`${upstreamApiUrl}/v1/chat/completions`, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer sk-${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: body.model,
        messages: [
          { role: "system", content: body.instructions },
          { role: "user", content: body.input },
        ],
        max_tokens: TEXT_OUTPUT_TOKENS,
        stream: false,
      }),
      signal: request.signal,
    });
    const limits = new Headers({ "Cache-Control": "no-store" });
    for (const name of TEXT_RATE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value !== null) limits.set(name, value);
    }
    if (!upstream.ok) {
      await upstream.body?.cancel();
      return new Response(null, { status: upstream.status, headers: limits });
    }
    const text = responseText(await upstream.json());
    return text
      ? Response.json({ text }, { headers: limits })
      : new Response(null, { status: 502, headers: limits });
  },
  {
    body: t.Object(
      {
        model: t.String({ minLength: 1, maxLength: 256 }),
        input: t.String({ minLength: 1, maxLength: STUDIO_PROMPT_MAX }),
        instructions: t.String({ minLength: 1, maxLength: 1024 }),
      },
      { additionalProperties: false },
    ),
  },
);

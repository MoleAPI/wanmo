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
    if (
      body.images?.some(
        (image) =>
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(
            image,
          ) || image.slice(image.indexOf(",") + 1).length % 4 !== 0,
      )
    )
      return new Response(null, {
        status: 400,
        headers: { "Cache-Control": "no-store" },
      });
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
          {
            role: "user",
            content: body.images?.length
              ? [
                  { type: "text", text: body.input },
                  ...body.images.map((image) => ({
                    type: "image_url",
                    image_url: { url: image },
                  })),
                ]
              : body.input,
          },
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
        images: t.Optional(
          t.Array(t.String({ maxLength: 5_600_000 }), { maxItems: 3 }),
        ),
      },
      { additionalProperties: false },
    ),
  },
);

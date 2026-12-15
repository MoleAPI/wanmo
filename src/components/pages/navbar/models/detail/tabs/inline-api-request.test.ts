import { describe, expect, test } from "bun:test";
import {
  buildTestRequest,
  fetchTestImage,
  boundedValue,
  MAX_JSON_BYTES,
  MAX_MEDIA_BYTES,
  parseTestJson,
  parseTestResponse,
  safeImageUrl,
  scrub,
  testTarget,
} from "./inline-api-request";
import type { SeoModel } from "../seo/model-seo";
import { env } from "@/lib/config/env";

const key = "synthetic-secret-key";
const model = (type = "text", extra = {}): SeoModel => ({
  model_name: "synthetic",
  vendor: "synthetic",
  type,
  tags: [],
  is_free: false,
  is_fixed_price: false,
  input_price: 0,
  output_price: 0,
  fixed_price: 0,
  ...extra,
});
const variants = [
  [model(), "chat", "/v1/chat/completions"],
  [model("embedding"), "embeddings", "/v1/embeddings"],
  [model("image"), "image", "/v1/images/generations"],
  [model("video"), "video", "/v1/video/generations"],
  [
    model("audio", { model_name: "tts-synthetic" }),
    "speech",
    "/v1/audio/speech",
  ],
  [
    model("audio", { model_name: "whisper-synthetic" }),
    "transcription",
    "/v1/audio/transcriptions",
  ],
  [
    model("text", { supported_endpoint_types: ["typesafe-decisions"] }),
    "decisions",
    "/v1/decisions",
  ],
] as const;

describe("inline request and bounded responses", () => {
  for (const [m, kind, path] of variants)
    test(`${kind}: fixed endpoint, request and parser`, async () => {
      const target = testTarget(m, "curl");
      expect(target).toEqual({ kind, path });
      const file = new File(["synthetic"], "private-name.wav", {
        type: "audio/wav",
      });
      const req = buildTestRequest({
        model: m,
        tab: "curl",
        apiKey: key,
        prompt: "hello",
        file,
      });
      expect(req.url.endsWith(path)).toBe(true);
      expect(req.init.redirect).toBe("error");
      expect(req.init.credentials).toBe("omit");
      expect(req.init.referrerPolicy).toBe("no-referrer");
      expect(req.init.headers.Authorization).toBe(`Bearer ${key}`);
      expect(req.timeout).toBe(
        ["image", "video", "transcription"].includes(kind) ? 90000 : 30000,
      );
      if (kind === "transcription") {
        expect(req.init.body).toBeInstanceOf(FormData);
        const form = req.init.body as FormData;
        expect(form.get("model")).toBe(m.model_name);
        expect((form.get("file") as File).name).toBe("audio.wav");
        expect(req.init.headers["Content-Type"]).toBeUndefined();
      } else {
        const body = JSON.parse(req.init.body as string);
        expect(body.model).toBe(m.model_name);
        if (kind === "chat") expect(body.max_tokens).toBe(128);
        if (kind === "embeddings" || kind === "speech")
          expect(body.input).toBe("hello");
        if (kind === "image") expect(body.n).toBe(1);
        if (kind === "video")
          expect(body).toEqual({ model: m.model_name, prompt: "hello" });
        if (kind === "speech") expect(body.voice).toBe("alloy");
        if (kind === "decisions")
          expect(body.questions.urgent.type).toBe("boolean");
      }
      const response = await parseTestResponse(
        Response.json({
          text: key,
          error: { [key]: [key] },
          task_id: "task",
          status: "queued",
        }),
        kind,
        [key],
        new AbortController().signal,
      );
      expect(response.raw).not.toContain(key);
      expect(response.raw).toContain("[redacted]");
    });

  test("Anthropic only on supported active tab", () => {
    const m = model("text", { supported_endpoint_types: ["anthropic"] });
    const req = buildTestRequest({
      model: m,
      tab: "anthropic",
      apiKey: key,
      prompt: "hello",
    });
    expect(req.path).toBe("/v1/messages");
    expect(req.init.headers["x-api-key"]).toBe(key);
    expect(req.init.headers["anthropic-version"]).toBe("2023-06-01");
    expect(req.init.headers.Authorization).toBeUndefined();
    expect(testTarget(m, "python")?.path).toBe("/v1/chat/completions");
    expect(testTarget(model(), "anthropic")).toBeNull();
    expect(
      testTarget(
        model("image", { supported_endpoint_types: ["anthropic"] }),
        "anthropic",
      ),
    ).toBeNull();
  });

  test("chat extraction, reasoning, Anthropic and token usage", () => {
    expect(
      parseTestJson(
        {
          choices: [
            { message: { content: [{ type: "text", text: key + " hello" }] } },
          ],
          usage: { prompt_tokens: 3, completion_tokens: 4 },
        },
        "chat",
        [key],
      ),
    ).toMatchObject({
      text: "[redacted] hello",
      inputTokens: 3,
      outputTokens: 4,
    });
    expect(
      parseTestJson(
        {
          content: [{ text: "hello" }],
          usage: { input_tokens: 1, output_tokens: 2 },
        },
        "chat",
        [key],
      ),
    ).toMatchObject({ text: "hello", inputTokens: 1, outputTokens: 2 });
    expect(
      parseTestJson(
        { choices: [{ message: { reasoning_content: "reasoning" } }] },
        "chat",
        [],
      ).text,
    ).toBe("reasoning");
  });

  test("large arrays, strings, nested keys and base64 are bounded before stringify", () => {
    const result = parseTestJson(
      {
        data: [
          { embedding: Array(100000).fill(0.5), b64_json: "A".repeat(100000) },
        ],
        [key]: { nested: key },
        long: "x".repeat(100000),
      },
      "embeddings",
      [key],
    );
    expect(result).toMatchObject({ vectors: 1, dimensions: 100000 });
    expect(result.raw.length).toBeLessThan(6000);
    expect(result.raw).toContain("99994 more");
    expect(result.raw).not.toContain(key);
    let nested: unknown = key;
    for (let i = 0; i < 100; i++) nested = { child: nested };
    expect(JSON.stringify(boundedValue(nested, [key])).length).toBeLessThan(
      200,
    );
    expect(scrub(key + encodeURIComponent(key), [key])).not.toContain(key);
  });

  test("unsafe image URLs, credentials, keys and query strings are rejected", () => {
    for (const url of [
      "javascript:alert(1)",
      "data:image/svg+xml,abc",
      `${env.apiOrigin.replace("https://", "https://u:p@")}/a.png`,
      `${env.apiOrigin}/a.png?token=secret`,
      `${env.apiOrigin}/${key}.png`,
      `${env.apiOrigin}/a.svg`,
      `${env.apiOrigin}/a.html`,
      `${env.apiOrigin}/a.png#key`,
      `${env.apiOrigin}/%73ynthetic-secret-key.png`,
    ])
      expect(safeImageUrl(url, [key])).toBeUndefined();
    expect(safeImageUrl(`${env.apiOrigin}/a.png`, [key])).toBe(
      `${env.apiOrigin}/a.png`,
    );
  });

  test("only bounded raster base64 becomes a blob", () => {
    const png = btoa("\x89PNG\r\n\x1a\nsynthetic");
    expect(
      parseTestJson({ data: [{ b64_json: png }] }, "image", [key]).media?.type,
    ).toBe("image/png");
    for (const b64_json of [
      btoa(key),
      btoa("<svg>bad</svg>"),
      "A".repeat(MAX_JSON_BYTES + 1),
      btoa("\x89PNG\r\n\x1a\n" + key),
    ])
      expect(
        parseTestJson({ data: [{ b64_json }] }, "image", [key]).media,
      ).toBeUndefined();
  });

  test("audio allowlist, JSON errors, plain text scrubbing and ignored headers", async () => {
    const signal = new AbortController().signal;
    const audio = await parseTestResponse(
      new Response("synthetic-audio", {
        headers: { "content-type": "audio/mpeg", "x-echo": key },
      }),
      "speech",
      [key],
      signal,
    );
    expect(audio.media?.type).toBe("audio/mpeg");
    expect(audio.raw).not.toContain(key);
    expect(
      (
        await parseTestResponse(
          Response.json({ error: key }, { status: 401 }),
          "speech",
          [key],
          signal,
        )
      ).raw,
    ).not.toContain(key);
    expect(
      (
        await parseTestResponse(
          new Response(key, { headers: { "content-type": "audio/evil" } }),
          "speech",
          [key],
          signal,
        )
      ).media,
    ).toBeUndefined();
    expect(
      (
        await parseTestResponse(
          new Response(key, { status: 503, statusText: key }),
          "chat",
          [key],
          signal,
        )
      ).raw,
    ).toBe("[redacted]");
    await expect(
      parseTestResponse(
        new Response(key, { headers: { "content-type": "audio/mpeg" } }),
        "speech",
        [key],
        signal,
      ),
    ).rejects.toThrow("Unsafe media");
  });

  test("bounded stream is cancelled and aborted streams cannot return data", async () => {
    let cancelled = false;
    const body = new ReadableStream({
      start(c) {
        c.enqueue(new Uint8Array(MAX_JSON_BYTES + 1));
      },
      cancel() {
        cancelled = true;
      },
    });
    await expect(
      parseTestResponse(
        new Response(body),
        "chat",
        [key],
        new AbortController().signal,
      ),
    ).rejects.toThrow("Response too large");
    expect(cancelled).toBe(true);
    const controller = new AbortController();
    controller.abort();
    await expect(
      parseTestResponse(new Response("{}"), "chat", [key], controller.signal),
    ).rejects.toThrow("Aborted");
  });

  test("invalid files and empty inputs fail before fetch", () => {
    for (const file of [
      undefined,
      new File(["bad"], "bad.html", { type: "text/html" }),
      new File([], "empty.wav", { type: "audio/wav" }),
      new File(["synthetic"], "bad.wav", { type: "constructor" }),
      new File([new Uint8Array(MAX_MEDIA_BYTES + 1)], "large.wav", {
        type: "audio/wav",
      }),
    ])
      expect(() =>
        buildTestRequest({
          model: variants[5][0],
          tab: "curl",
          apiKey: key,
          prompt: "",
          file,
        }),
      ).toThrow();
    expect(() =>
      buildTestRequest({
        model: model(),
        tab: "curl",
        apiKey: "",
        prompt: "hello",
      }),
    ).toThrow();
    expect(() =>
      buildTestRequest({
        model: model(),
        tab: "curl",
        apiKey: key,
        prompt: " ",
      }),
    ).toThrow();
  });

  test("remote image previews omit credentials and redirects, validate MIME and raster bytes", async () => {
    const previous = globalThis.fetch;
    const signal = new AbortController().signal;
    const bytes = Uint8Array.from(
      atob(btoa("\x89PNG\r\n\x1a\nsynthetic")),
      (c) => c.charCodeAt(0),
    );
    let calls = 0;
    try {
      globalThis.fetch = (async (_url, init) => {
        calls++;
        expect(init?.credentials).toBe("omit");
        expect(init?.redirect).toBe("error");
        expect(init?.referrerPolicy).toBe("no-referrer");
        expect(init?.headers).toBeUndefined();
        return new Response(bytes, {
          headers: { "content-type": "image/png" },
        });
      }) as typeof fetch;
      expect(
        (await fetchTestImage(`${env.apiOrigin}/image.png`, [key], signal))
          ?.type,
      ).toBe("image/png");
      expect(
        await fetchTestImage(`${env.apiOrigin}/${key}.png`, [key], signal),
      ).toBeUndefined();
      expect(calls).toBe(1);
      for (const [body, mime] of [
        ["<svg>unsafe</svg>", "image/svg+xml"],
        ["not an image", "image/png"],
        ["\x89PNG\r\n\x1a\n" + key, "image/png"],
      ]) {
        globalThis.fetch = (async () =>
          new Response(
            Uint8Array.from(body, (c) => c.charCodeAt(0)),
            { headers: { "content-type": mime } },
          )) as typeof fetch;
        expect(
          await fetchTestImage(`${env.apiOrigin}/image.png`, [key], signal),
        ).toBeUndefined();
      }
    } finally {
      globalThis.fetch = previous;
    }
  });

  test("unknown and non-HTTPS image origins never fetch and retain only scrubbed JSON", async () => {
    const previous = globalThis.fetch;
    let calls = 0;
    const gateway = new URL(env.apiOrigin);
    const unknown = [
      "https://unknown.test/image.png",
      `https://${gateway.hostname}.unknown.test/image.png`,
      `https://subdomain.${gateway.hostname}/image.png`,
      `https://${gateway.hostname}:444/image.png`,
      `http://${gateway.host}/image.png`,
      "https://localhost/image.png",
      "https://127.0.0.1/image.png",
      "https://[::1]/image.png",
      "https://192.168.1.1/image.png",
      "https://169.254.169.254/image.png",
      "http://127.0.0.1/image.png",
      "file:///image.png",
      "data:image/png;base64,AAAA",
    ];
    try {
      globalThis.fetch = (async () => {
        calls++;
        throw new Error("Unexpected fetch");
      }) as typeof fetch;
      for (const url of unknown) {
        expect(safeImageUrl(url, [key])).toBeUndefined();
        expect(
          await fetchTestImage(url, [key], new AbortController().signal),
        ).toBeUndefined();
        const result = parseTestJson(
          { data: [{ url }], error: { [key]: key } },
          "image",
          [key],
        );
        expect(result.imageUrl).toBeUndefined();
        expect(result.raw).toContain(url);
        expect(result.raw).not.toContain(key);
      }
      expect(calls).toBe(0);
    } finally {
      globalThis.fetch = previous;
    }
  });

  test("API configuration rejects non-HTTPS before any request for every endpoint", () => {
    const original = env.apiUrl;
    try {
      for (const apiUrl of [
        "http://gateway.synthetic.test",
        "http://127.0.0.1",
        "ftp://gateway.synthetic.test",
      ]) {
        Object.assign(env, { apiUrl });
        for (const [m] of variants)
          expect(() =>
            buildTestRequest({
              model: m,
              tab: "curl",
              apiKey: key,
              prompt: "hello",
              file: new File(["synthetic"], "audio.wav", { type: "audio/wav" }),
            }),
          ).toThrow("Invalid test configuration");
        expect(() =>
          buildTestRequest({
            model: model("text", { supported_endpoint_types: ["anthropic"] }),
            tab: "anthropic",
            apiKey: key,
            prompt: "hello",
          }),
        ).toThrow("Invalid test configuration");
      }
    } finally {
      Object.assign(env, { apiUrl: original });
    }
  });
});

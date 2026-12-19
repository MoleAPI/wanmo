import { env } from "@/lib/config/env";
import {
  modelApiTarget,
  type ApiTarget,
  type SeoModel,
} from "../seo/model-seo";

export const MAX_MEDIA_BYTES = 8 * 1024 * 1024;
export const MAX_JSON_BYTES = 2 * 1024 * 1024;
const AUDIO_EXTENSIONS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/flac": "flac",
};
export const DEFAULT_PROMPTS: Record<ApiTarget["kind"], string> = {
  chat: "Say hello in one short sentence.",
  embeddings: "Hello world",
  image: "A minimalist geometric cube on a clean desk",
  video: "A minimalist geometric cube rotating slowly",
  speech: "Hello from Wanmo.",
  transcription: "",
  decisions: "Does this message need a reply today?",
};

export function testTarget(model: SeoModel, tab: string): ApiTarget | null {
  const target = modelApiTarget(model);
  if (tab !== "anthropic") return target;
  return target.kind === "chat" &&
    model.supported_endpoint_types?.includes("anthropic")
    ? { kind: "chat", path: "/v1/messages" }
    : null;
}

export function buildTestRequest(input: {
  model: SeoModel;
  tab: string;
  apiKey: string;
  prompt: string;
  file?: File;
}) {
  const target = testTarget(input.model, input.tab);
  const base = new URL(env.apiUrl);
  if (
    !target ||
    !input.apiKey ||
    base.protocol !== "https:" ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  )
    throw new Error("Invalid test configuration");
  const { kind, path } = target;
  const model = input.model.model_name;
  const prompt = input.prompt.trim().slice(0, 2000);
  const headers: Record<string, string> =
    path === "/v1/messages"
      ? { "x-api-key": input.apiKey, "anthropic-version": "2023-06-01" }
      : { Authorization: `Bearer ${input.apiKey}` };
  let body: BodyInit;
  if (kind === "transcription") {
    if (
      !input.file ||
      !Object.hasOwn(AUDIO_EXTENSIONS, input.file.type) ||
      input.file.size > MAX_MEDIA_BYTES ||
      !input.file.size
    )
      throw new Error("Invalid audio file");
    const form = new FormData();
    form.set("model", model);
    form.set(
      "file",
      new File([input.file], `audio.${AUDIO_EXTENSIONS[input.file.type]}`, {
        type: input.file.type,
      }),
    );
    body = form;
  } else {
    if (!prompt) throw new Error("Empty input");
    headers["Content-Type"] = "application/json";
    let payload: object;
    switch (kind) {
      case "chat":
        payload = {
          model,
          max_tokens: 128,
          messages: [{ role: "user", content: prompt }],
        };
        break;
      case "embeddings":
        payload = { model, input: prompt };
        break;
      case "image":
        payload = { model, prompt, n: 1 };
        break;
      case "video":
        payload = { model, prompt };
        break;
      case "speech":
        payload = { model, input: prompt, voice: "alloy" };
        break;
      case "decisions":
        payload = {
          model,
          state: { message: prompt },
          questions: {
            urgent: { type: "boolean", description: "Needs same-day reply" },
          },
        };
        break;
    }
    body = JSON.stringify(payload);
  }
  return {
    url: `${env.apiUrl}${path}`,
    path,
    timeout: ["image", "video", "transcription"].includes(kind)
      ? 90_000
      : 30_000,
    init: {
      method: "POST",
      headers,
      body,
      redirect: "error",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
    } satisfies RequestInit,
  };
}

export function scrub(text: string, secrets: readonly string[]): string {
  for (const secret of secrets) {
    if (!secret) continue;
    for (const variant of new Set([secret, encodeURIComponent(secret)]))
      text = text.split(variant).join("[redacted]");
  }
  return text;
}

// Bound traversal before stringify: arrays, strings and deeply nested responses are untrusted.
export function boundedValue(
  value: unknown,
  secrets: readonly string[],
  depth = 0,
  budget = { nodes: 600 },
): unknown {
  if (--budget.nodes < 0 || depth > 8) return "…";
  if (typeof value === "string") return scrub(value, secrets).slice(0, 4000);
  if (value === null || typeof value === "number" || typeof value === "boolean")
    return value;
  if (Array.isArray(value)) {
    const result = value
      .slice(0, 6)
      .map((v) => boundedValue(v, secrets, depth + 1, budget));
    if (value.length > 6) result.push(`… (${value.length - 6} more)`);
    return result;
  }
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .slice(0, 40)
        .map(([key, v]) => [
          scrub(key, secrets).slice(0, 100),
          /base64|b64_json/i.test(key)
            ? "[media omitted]"
            : boundedValue(v, secrets, depth + 1, budget),
        ]),
    );
  }
  return null;
}

export function safeImageUrl(
  value: unknown,
  secrets: readonly string[],
): string | undefined {
  if (
    typeof value !== "string" ||
    value.length > 2000 ||
    scrub(value, secrets) !== value
  )
    return;
  try {
    const url = new URL(value);
    // shortcut: signed/query URLs have no preview; add a trusted media proxy if these are needed.
    if (
      url.protocol !== "https:" ||
      url.origin !== env.apiOrigin ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.pathname.includes("%") ||
      /[\u0000-\u0020]/.test(value)
    )
      return;
    if (
      scrub(decodeURIComponent(url.href), secrets) !==
      decodeURIComponent(url.href)
    )
      return;
    if (!/\.(png|jpe?g|webp|gif)$/i.test(url.pathname)) return;
    return url.href;
  } catch {
    return;
  }
}

function imageBlob(
  value: unknown,
  secrets: readonly string[],
): Blob | undefined {
  if (
    typeof value !== "string" ||
    value.length > MAX_JSON_BYTES ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(value) ||
    scrub(value, secrets) !== value
  )
    return;
  try {
    const binary = atob(value);
    if (scrub(binary, secrets) !== binary) return;
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return rasterBlob(bytes, binary);
  } catch {
    return;
  }
}

function rasterBlob(
  bytes: Uint8Array<ArrayBuffer>,
  binary: string,
): Blob | undefined {
  const mime =
    bytes[0] === 0x89 && binary.slice(1, 8) === "PNG\r\n\x1a\n"
      ? "image/png"
      : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
        ? "image/jpeg"
        : binary.startsWith("GIF87a") || binary.startsWith("GIF89a")
          ? "image/gif"
          : binary.startsWith("RIFF") && binary.slice(8, 12) === "WEBP"
            ? "image/webp"
            : undefined;
  return mime ? new Blob([bytes], { type: mime }) : undefined;
}

export type ParsedTestResponse = {
  raw: string;
  text?: string;
  vectors?: number;
  dimensions?: number;
  inputTokens?: number;
  outputTokens?: number;
  imageUrl?: string;
  media?: Blob;
};

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const count = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;

export function parseTestJson(
  value: unknown,
  kind: ApiTarget["kind"],
  secrets: readonly string[],
): ParsedTestResponse {
  const clean = record(boundedValue(value, secrets));
  const original = record(value);
  const raw = JSON.stringify(clean, null, 2).slice(0, 24_000);
  const result: ParsedTestResponse = { raw };
  const contentText = (v: unknown): string =>
    typeof v === "string"
      ? v
      : Array.isArray(v)
        ? v
            .slice(0, 6)
            .map((p) => (typeof p === "string" ? p : record(p).text))
            .filter((p) => typeof p === "string")
            .join("\n")
        : "";
  if (kind === "chat") {
    const choice = record(
      Array.isArray(clean.choices) ? clean.choices[0] : null,
    );
    const msg = record(choice.message);
    result.text =
      contentText(msg.content) ||
      contentText(clean.content) ||
      contentText(msg.reasoning_content) ||
      contentText(msg.reasoning);
    const usage = record(clean.usage);
    result.inputTokens = count(usage.prompt_tokens ?? usage.input_tokens);
    result.outputTokens = count(usage.completion_tokens ?? usage.output_tokens);
  } else if (kind === "embeddings" && Array.isArray(original.data)) {
    result.vectors = original.data.length;
    const embedding = record(original.data[0]).embedding;
    result.dimensions = Array.isArray(embedding) ? embedding.length : 0;
  } else if (kind === "transcription") result.text = contentText(clean.text);
  else if (kind === "image") {
    const image = record(
      Array.isArray(original.data) ? original.data[0] : null,
    );
    result.imageUrl = safeImageUrl(image.url, secrets);
    result.media = imageBlob(image.b64_json, secrets);
  }
  result.text = result.text
    ? scrub(result.text, secrets).slice(0, 8000)
    : undefined;
  return result;
}

async function readBounded(
  response: Response,
  limit: number,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let length = 0;
  const abort = () => {
    void reader.cancel().catch(() => {});
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    while (true) {
      if (signal.aborted) throw new Error("Aborted");
      const { value, done } = await reader.read();
      if (signal.aborted) throw new Error("Aborted");
      if (done) break;
      length += value.byteLength;
      if (length > limit) throw new Error("Response too large");
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return bytes;
  } finally {
    signal.removeEventListener("abort", abort);
    void reader.cancel().catch(() => {});
  }
}

export async function fetchTestImage(
  url: string,
  secrets: readonly string[],
  signal: AbortSignal,
): Promise<Blob | undefined> {
  const source = safeImageUrl(url, secrets);
  if (!source) return;
  try {
    const response = await fetch(source, {
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      signal,
    });
    const mime = response.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();
    if (
      !response.ok ||
      !mime ||
      !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(mime)
    ) {
      await response.body?.cancel();
      return;
    }
    const bytes = await readBounded(response, MAX_MEDIA_BYTES, signal);
    const binary = new TextDecoder("latin1").decode(bytes);
    const text = new TextDecoder().decode(bytes);
    if (scrub(binary, secrets) !== binary || scrub(text, secrets) !== text)
      return;
    const blob = rasterBlob(bytes as Uint8Array<ArrayBuffer>, binary);
    return blob?.type === mime ? blob : undefined;
  } catch {
    return;
  }
}

export async function parseTestResponse(
  response: Response,
  kind: ApiTarget["kind"],
  secrets: readonly string[],
  signal: AbortSignal,
): Promise<ParsedTestResponse> {
  const mime = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const audio =
    kind === "speech" && response.ok && Object.hasOwn(AUDIO_EXTENSIONS, mime);
  const bytes = await readBounded(
    response,
    audio ? MAX_MEDIA_BYTES : MAX_JSON_BYTES,
    signal,
  );
  const text = new TextDecoder().decode(bytes);
  if (audio) {
    // Binary output can also echo credentials; never preview a matching payload.
    const binary = new TextDecoder("latin1").decode(bytes);
    if (scrub(text, secrets) !== text || scrub(binary, secrets) !== binary)
      throw new Error("Unsafe media");
    return {
      raw: `${bytes.length} bytes`,
      media: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }),
    };
  }
  try {
    const result = parseTestJson(JSON.parse(text), kind, secrets);
    if (!response.ok) {
      delete result.media;
      delete result.imageUrl;
    }
    return result;
  } catch {
    return { raw: scrub(text, secrets).slice(0, 24_000) };
  }
}

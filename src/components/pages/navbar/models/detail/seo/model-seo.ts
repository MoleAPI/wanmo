import {
  deriveCapabilityChips,
  modelContextTokens,
  positiveTokenLimit,
} from "../header/capability-helpers";
import { API_ENDPOINTS } from "@/lib/ai/endpoints";
import {
  deriveOutputModality,
  EMPTY_METADATA,
  fmtFixedPrice,
  fixedPriceUnitLabel,
  type OutputModality,
} from "@/lib/api/model-modality";
import {
  isUsageTiered,
  modelDisplayName,
  type ModelWithPublicPricing,
} from "@/lib/api/pricing";
import { APP_VALUES, type TranslationKey } from "@/lib/config/constants";
import type { IconName } from "@/lib/config/icon-map";
import { vendorSlug } from "@/lib/utils/base";
import {
  formatPrice,
  formatPriceCompact,
  formatTokenCount,
} from "@/lib/utils/format/number";
import type { ModelMetadata } from "@/openapi";

// Pure helpers behind the model page's SEO sections. Every value they print
// comes from the catalog row; when a field is missing they say so (or skip the
// line) instead of inventing it.

export type Translate = (
  key: TranslationKey,
  values?: Record<string, string | number>,
) => string;

export type ConcreteModality = Exclude<OutputModality, "all">;

/** The catalog fields the SEO helpers read. */
export type SeoModel = {
  model_name: string;
  vendor: string;
  type: string;
  description?: string;
  tags: string[];
  is_free: boolean;
  is_fixed_price: boolean;
  input_price: number;
  output_price: number;
  fixed_price: number;
  online?: boolean;
  release_ts?: number;
  supported_endpoint_types?: string[];
  metadata?: ModelMetadata;
  is_tiered?: boolean;
  public_price?: ModelWithPublicPricing["public_price"];
  public_tiers?: ModelWithPublicPricing["public_tiers"];
  grid_pricing?: unknown;
};

const FREE_SUFFIX = ":free";
const FLAT_SUFFIX = ":flat";
const LONG_CONTEXT_TOKENS = 128_000;

export const metaOf = (m: { metadata?: ModelMetadata }): ModelMetadata =>
  m.metadata ?? EMPTY_METADATA;

export function contextTokens(m: SeoModel): number | undefined {
  return modelContextTokens(metaOf(m), m.tags);
}

export function isAnthropicModel(m: Pick<SeoModel, "vendor" | "model_name">) {
  return vendorSlug(m.vendor) === "anthropic" || /^claude/i.test(m.model_name);
}

export function isDecisionsModel(
  m: Pick<SeoModel, "supported_endpoint_types">,
) {
  return (m.supported_endpoint_types ?? []).includes("typesafe-decisions");
}

/** True when the model speaks OpenAI chat; image/video/audio/embedding/decision
 *  models take their own OpenAI-style endpoint instead. */
export function speaksChat(m: SeoModel): boolean {
  return deriveOutputModality(m) === "text" && !isDecisionsModel(m);
}

// ---------------------------------------------------------------------------
// Capability chips (hero)

export type SeoCapability =
  "vision" | "streaming" | "caching" | "tools" | "openai_sdk";

export const SEO_CAPABILITY_LABEL: Record<SeoCapability, TranslationKey> = {
  vision: "MODEL_SEO.CAP_VISION",
  streaming: "MODEL_SEO.CAP_STREAMING",
  caching: "MODEL_SEO.CAP_CACHING",
  tools: "MODEL_SEO.CAP_TOOLS",
  openai_sdk: "MODEL_SEO.CAP_OPENAI_SDK",
};

/** Model capabilities are catalog evidence; SDK compatibility needs a listed endpoint. */
export function seoCapabilities(m: SeoModel): SeoCapability[] {
  const labels = new Set(
    deriveCapabilityChips(metaOf(m), m.tags, true).map((chip) => chip.labelKey),
  );
  const caps: SeoCapability[] = [];
  if (labels.has("MODELS.CAPABILITY.VISION")) caps.push("vision");
  if (labels.has("MODELS.CAPABILITY.STREAMING")) caps.push("streaming");
  if (labels.has("MODELS.CAPABILITY.CACHE")) caps.push("caching");
  if (labels.has("MODELS.CAPABILITY.TOOLS")) caps.push("tools");
  if (m.supported_endpoint_types?.includes("openai")) caps.push("openai_sdk");
  return caps;
}

// ---------------------------------------------------------------------------
// Use cases

export type UseCaseId =
  | "CODING"
  | "REASONING"
  | "SUMMARIZE"
  | "VISION"
  | "AGENT"
  | "LONG_CONTEXT"
  | "CHAT"
  | "IMAGE_PRODUCT"
  | "IMAGE_POSTER"
  | "IMAGE_CONCEPT"
  | "VIDEO_TEASER"
  | "VIDEO_SOCIAL"
  | "VIDEO_SCENE"
  | "AUDIO_NARRATION"
  | "AUDIO_VOICE_UI"
  | "AUDIO_PODCAST"
  | "AUDIO_TRANSCRIBE"
  | "AUDIO_SUBTITLES"
  | "AUDIO_MEETING"
  | "EMBED_SEARCH"
  | "EMBED_RAG"
  | "EMBED_CLUSTER"
  | "DECIDE_TRIAGE"
  | "DECIDE_MODERATE"
  | "DECIDE_SCORE";

export type UseCase = {
  id: UseCaseId;
  icon: IconName;
  titleKey: TranslationKey;
  descKey: TranslationKey;
  promptKey: TranslationKey;
};

const USE_CASE_ICON: Record<UseCaseId, IconName> = {
  CODING: "code",
  REASONING: "brain",
  SUMMARIZE: "file-text",
  VISION: "eye",
  AGENT: "wrench",
  LONG_CONTEXT: "layers",
  CHAT: "message-square",
  IMAGE_PRODUCT: "image",
  IMAGE_POSTER: "image",
  IMAGE_CONCEPT: "image",
  VIDEO_TEASER: "video",
  VIDEO_SOCIAL: "video",
  VIDEO_SCENE: "video",
  AUDIO_NARRATION: "mic",
  AUDIO_VOICE_UI: "mic",
  AUDIO_PODCAST: "music",
  AUDIO_TRANSCRIBE: "file-text",
  AUDIO_SUBTITLES: "type",
  AUDIO_MEETING: "message-square",
  EMBED_SEARCH: "search",
  EMBED_RAG: "layers",
  EMBED_CLUSTER: "layout-grid",
  DECIDE_TRIAGE: "git-branch",
  DECIDE_MODERATE: "shield-check",
  DECIDE_SCORE: "chart-bar",
};

function useCase(id: UseCaseId): UseCase {
  // Keys are listed literally so the type checker sees every one.
  const keys = USE_CASE_KEYS[id];
  return { id, icon: USE_CASE_ICON[id], ...keys };
}

const CODE_NAME_RE = /code|coder|codex|devstral|codestral/i;

function textUseCaseIds(m: SeoModel): UseCaseId[] {
  const meta = metaOf(m);
  const ctx = contextTokens(m) ?? 0;
  const ids: (UseCaseId | false)[] = [
    CODE_NAME_RE.test(m.model_name) && "CODING",
    (meta.isReasoning === true ||
      (meta.isReasoning !== false &&
        (meta.reasoningEfforts?.length ?? 0) > 0)) &&
      "REASONING",
    meta.supportsVision === true && "VISION",
    meta.supportsTools === true && "AGENT",
    ctx >= LONG_CONTEXT_TOKENS && "LONG_CONTEXT",
    "SUMMARIZE",
    "CODING",
    "CHAT",
  ];
  return [...new Set(ids.filter((id): id is UseCaseId => id !== false))];
}

/** Exactly three use cases, picked from the model's real modality and flags. */
export function modelUseCases(m: SeoModel): UseCase[] {
  const modality = deriveOutputModality(m);
  let ids: UseCaseId[];
  if (isDecisionsModel(m) || modality === "decisions")
    ids = ["DECIDE_TRIAGE", "DECIDE_MODERATE", "DECIDE_SCORE"];
  else if (modality === "image")
    ids = ["IMAGE_PRODUCT", "IMAGE_POSTER", "IMAGE_CONCEPT"];
  else if (modality === "video")
    ids = ["VIDEO_TEASER", "VIDEO_SOCIAL", "VIDEO_SCENE"];
  else if (modality === "audio")
    ids = audioSpeaks(m)
      ? ["AUDIO_NARRATION", "AUDIO_VOICE_UI", "AUDIO_PODCAST"]
      : ["AUDIO_TRANSCRIBE", "AUDIO_SUBTITLES", "AUDIO_MEETING"];
  else if (modality === "embeddings")
    ids = ["EMBED_SEARCH", "EMBED_RAG", "EMBED_CLUSTER"];
  else ids = textUseCaseIds(m);
  return ids.slice(0, 3).map(useCase);
}

/** Audio models either speak (TTS) or listen (transcription). */
function audioSpeaks(m: SeoModel): boolean {
  const out = metaOf(m).outputModalities ?? [];
  if (out.includes("audio")) return true;
  if (metaOf(m).supportsAudioOutput) return true;
  return !/whisper|transcri|asr|stt/i.test(m.model_name);
}

// ---------------------------------------------------------------------------
// Siblings

/** Same-vendor models to compare against: online, not the current model, its
 *  :free twin or a :flat billing twin. Same modality first, then same series,
 *  then newest. */
export function pickSiblingModels<T extends SeoModel>(
  current: SeoModel,
  all: readonly T[],
  limit = 6,
): T[] {
  const base = current.model_name.replace(/:free$/, "");
  const vendor = vendorSlug(current.vendor);
  const modality = deriveOutputModality(current);
  const series = metaOf(current).series;
  const seen = new Set<string>();
  const candidates = all.filter((m) => {
    const name = m.model_name;
    if (name.endsWith(FREE_SUFFIX) || name.endsWith(FLAT_SUFFIX)) return false;
    if (name === base || name === current.model_name) return false;
    if (m.online === false) return false;
    if (!vendor || vendorSlug(m.vendor) !== vendor) return false;
    if (seen.has(name)) return false;
    seen.add(name);
    return true;
  });
  const score = (m: T) =>
    (deriveOutputModality(m) === modality ? 2 : 0) +
    (series && metaOf(m).series === series ? 1 : 0);
  const released = (m: T) => metaOf(m).releaseTs || m.release_ts || 0;
  return [...candidates]
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        released(b) - released(a) ||
        a.model_name.localeCompare(b.model_name),
    )
    .slice(0, limit);
}

export type SiblingTag = "CHEAPEST" | "LARGEST_CONTEXT" | "NEWEST" | "CURRENT";

/** Positioning labels relative to the compared set (current model included),
 *  computed from price, context and release date only. */
export function siblingTags(
  model: SeoModel,
  set: readonly SeoModel[],
  currentName: string,
): SiblingTag[] {
  const tags: SiblingTag[] = [];
  if (model.model_name === currentName) tags.push("CURRENT");
  const priced = set.filter(
    (m) =>
      !m.is_free &&
      !isUsageTiered(m) &&
      !m.grid_pricing &&
      !isUsageTiered(model) &&
      !model.grid_pricing &&
      m.is_fixed_price === model.is_fixed_price &&
      (!m.is_fixed_price ||
        fixedPriceUnitLabel(m) === fixedPriceUnitLabel(model)) &&
      headlinePrice(m) > 0,
  );
  if (priced.length > 1 && headlinePrice(model) > 0) {
    const min = Math.min(...priced.map(headlinePrice));
    if (headlinePrice(model) === min) tags.push("CHEAPEST");
  }
  const ctxs = set.map((m) => contextTokens(m) ?? 0).filter((c) => c > 0);
  const ctx = contextTokens(model) ?? 0;
  if (
    ctxs.length > 1 &&
    ctx > 0 &&
    ctx === Math.max(...ctxs) &&
    ctxs.filter((value) => value === ctx).length === 1
  )
    tags.push("LARGEST_CONTEXT");
  const rel = (m: SeoModel) => metaOf(m).releaseTs || m.release_ts || 0;
  const rels = set.map(rel).filter((r) => r > 0);
  if (rels.length > 1 && rel(model) > 0 && rel(model) === Math.max(...rels))
    tags.push("NEWEST");
  return tags;
}

/** One number to rank a model by: per-call price, else input + output. */
export function headlinePrice(m: SeoModel): number {
  return m.is_fixed_price ? m.fixed_price : m.input_price + m.output_price;
}

/** "$3 / $15 /M" (input / output per 1M tokens), "$0.04/img", "$0.10/s",
 *  "$0.01/call" (never a bare fixed price), or "$0". */
export function priceSummary(m: SeoModel, tieredLabel: string): string {
  if (isUsageTiered(m)) return tieredLabel;
  if (m.is_free) return "$0";
  if (m.is_fixed_price) return fmtFixedPrice(m.fixed_price, m);
  return `${formatPriceCompact(m.input_price)} / ${formatPriceCompact(m.output_price)} /M`;
}

// ---------------------------------------------------------------------------
// FAQ (three or four items, shared by the visible list and FAQPage JSON-LD)

export type FaqItem = { q: string; a: string };

export type FaqInput = {
  model: SeoModel;
  siblings: readonly SeoModel[];
  apiUrl: string;
  locale: string;
};

function specLine(t: Translate, m: SeoModel, locale: string): string {
  const parts = [priceSummary(m, t("MODELS.PRICE.TIERED"))];
  const ctx = contextTokens(m);
  if (ctx)
    parts.push(
      `${formatTokenCount(ctx, locale)} ${t("MODEL_PAGE.CHIP_CONTEXT")}`,
    );
  return parts.join(" · ");
}

export function modelSeoFaqItems(t: Translate, input: FaqInput): FaqItem[] {
  const m = input.model;
  const meta = metaOf(m);
  const name = m.model_name;
  const displayName = modelDisplayName(m);
  const items: FaqItem[] = [];

  // 1. Which to pick: against the top sibling, or what it is good for.
  const top = input.siblings[0];
  if (top) {
    items.push({
      q: t("MODEL_SEO.FAQ_CHOOSE_Q", {
        name: displayName,
        sibling: top.model_name,
      }),
      a: t("MODEL_SEO.FAQ_CHOOSE_A", {
        ...APP_VALUES,
        name,
        sibling: top.model_name,
        nameSpec: specLine(t, m, input.locale),
        siblingSpec: specLine(t, top, input.locale),
      }),
    });
  } else {
    const uses = modelUseCases(m)
      .map((u) => t(u.titleKey))
      .join(", ");
    items.push({
      q: t("MODEL_SEO.FAQ_BEST_FOR_Q", { name: displayName }),
      a: t("MODEL_SEO.FAQ_BEST_FOR_A", { ...APP_VALUES, name, uses }),
    });
  }

  // Absent catalog fields are left out, never printed as "not listed" (P1-4):
  // a question only appears when the catalog answers it.

  // 2. Context and output limits.
  const ctx = contextTokens(m);
  const limits: string[] = [];
  if (ctx)
    limits.push(
      t("MODEL_PAGE.FAQ_CONTEXT_A", {
        name,
        context: formatTokenCount(ctx, input.locale),
      }),
    );
  if (positiveTokenLimit(meta.maxOutputTokens))
    limits.push(
      t("MODEL_PAGE.FAQ_OUTPUT_A", {
        name,
        value: formatTokenCount(meta.maxOutputTokens, input.locale),
      }),
    );
  if (limits.length > 0)
    items.push({
      q: t("MODEL_SEO.FAQ_LIMITS_Q", { name: displayName }),
      a: limits.join(" "),
    });

  // 3. Billing, plus prompt caching when listed.
  items.push({
    q: t("MODEL_SEO.FAQ_BILLING_Q", { name: displayName }),
    a: [
      billingSentence(t, m),
      meta.supportsCache ? t("MODEL_SEO.FAQ_CACHE_YES", { name }) : null,
    ]
      .filter((part) => part !== null)
      .join(" "),
  });

  // 4. Streaming and tool calling, when either is listed.
  const streamTools = [
    meta.supportsNativeStreaming
      ? t("MODEL_SEO.FAQ_STREAM_YES", { name })
      : null,
    meta.supportsTools ? t("MODEL_SEO.FAQ_TOOLS_YES", { name }) : null,
  ].filter((part) => part !== null);
  if (streamTools.length > 0)
    items.push({
      q: t("MODEL_SEO.FAQ_STREAM_TOOLS_Q", { name: displayName }),
      a: streamTools.join(" "),
    });

  const host = input.apiUrl.replace(/\/+$/, "");
  const sdkAnswer = t("MODEL_SEO.FAQ_SDK_A", {
    ...APP_VALUES,
    name,
    baseUrl: `${host}/v1`,
    host,
    anthropic: isAnthropicModel(m) ? "yes" : "no",
  });
  // Keep integration details with the capability answer when it is present.
  if (streamTools.length > 0) items[items.length - 1].a += ` ${sdkAnswer}`;
  else
    items.push({
      q: t("MODEL_SEO.FAQ_SDK_Q", { name: displayName }),
      a: sdkAnswer,
    });

  return items;
}

function billingSentence(t: Translate, m: SeoModel): string {
  if (m.is_free)
    return t("MODEL_SEO.FAQ_BILLING_FREE_A", { name: m.model_name });
  if (m.is_fixed_price)
    return t("MODEL_PAGE.FAQ_COST_FIXED_A", {
      name: m.model_name,
      price: formatPrice(m.fixed_price),
      unit: t(
        fixedPriceUnitLabel(m) === "second"
          ? "MODEL_PAGE.PER_SECOND_UNIT"
          : fixedPriceUnitLabel(m) === "image"
            ? "MODEL_PAGE.PER_IMAGE_UNIT"
            : "MODEL_PAGE.PER_REQUEST_UNIT",
      ),
    });
  if (isUsageTiered(m) || m.public_tiers)
    return t("MODEL_PAGE.FAQ_COST_TIERED_A", { name: m.model_name });
  if (m.grid_pricing)
    return t("MODEL_PAGE.FAQ_COST_GRID_A", { name: m.model_name });
  return t("MODEL_PAGE.FAQ_COST_A", {
    name: m.model_name,
    input: formatPriceCompact(m.input_price),
    output: formatPriceCompact(m.output_price),
  });
}

// ---------------------------------------------------------------------------
// How to call: endpoint, snippets, request parameters, errors

export type ApiTarget = {
  /** Path under the host, e.g. /v1/chat/completions. */
  path: string;
  kind:
    | "chat"
    | "image"
    | "video"
    | "speech"
    | "transcription"
    | "embeddings"
    | "decisions";
};

export function modelApiTarget(m: SeoModel): ApiTarget {
  if (isDecisionsModel(m)) return { path: "/v1/decisions", kind: "decisions" };
  const modality = deriveOutputModality(m);
  if (modality === "image")
    return { path: API_ENDPOINTS.imagesGenerations, kind: "image" };
  if (modality === "video")
    return { path: "/v1/video/generations", kind: "video" };
  if (modality === "audio")
    return audioSpeaks(m)
      ? { path: API_ENDPOINTS.audioSpeech, kind: "speech" }
      : { path: API_ENDPOINTS.audioTranscriptions, kind: "transcription" };
  if (modality === "embeddings")
    return { path: API_ENDPOINTS.embeddings, kind: "embeddings" };
  return { path: API_ENDPOINTS.chatCompletions, kind: "chat" };
}

export type RequestParam = {
  name: string;
  type: string;
  required: boolean;
  descKey: TranslationKey;
};

const P = (
  name: string,
  type: string,
  required: boolean,
  descKey: TranslationKey,
): RequestParam => ({ name, type, required, descKey });

/** The common request body fields for the model's endpoint. Chat adds
 *  `tools` / `response_format` only when the catalog flags them. */
export function requestParams(m: SeoModel): RequestParam[] {
  const meta = metaOf(m);
  const model = P("model", "string", true, "MODEL_SEO.PARAM_MODEL");
  switch (modelApiTarget(m).kind) {
    case "image":
      return [
        model,
        P("prompt", "string", true, "MODEL_SEO.PARAM_PROMPT_IMAGE"),
        P("n", "integer", false, "MODEL_SEO.PARAM_N"),
        P("size", "string", false, "MODEL_SEO.PARAM_SIZE"),
      ];
    case "video":
      return [
        model,
        P("prompt", "string", true, "MODEL_SEO.PARAM_PROMPT_VIDEO"),
      ];
    case "speech":
      return [
        model,
        P("input", "string", true, "MODEL_SEO.PARAM_INPUT_SPEECH"),
        P("voice", "string", false, "MODEL_SEO.PARAM_VOICE"),
        P("response_format", "string", false, "MODEL_SEO.PARAM_AUDIO_FORMAT"),
      ];
    case "transcription":
      return [
        model,
        P("file", "file", true, "MODEL_SEO.PARAM_FILE"),
        P("language", "string", false, "MODEL_SEO.PARAM_LANGUAGE"),
      ];
    case "embeddings":
      return [
        model,
        P("input", "string | string[]", true, "MODEL_SEO.PARAM_INPUT_EMBED"),
        P("encoding_format", "string", false, "MODEL_SEO.PARAM_ENCODING"),
      ];
    case "decisions":
      return [
        model,
        P("state", "object", true, "MODEL_SEO.PARAM_STATE"),
        P("questions", "object", true, "MODEL_SEO.PARAM_QUESTIONS"),
      ];
    case "chat": {
      const rows = [
        model,
        P("messages", "array", true, "MODEL_SEO.PARAM_MESSAGES"),
        P("temperature", "number", false, "MODEL_SEO.PARAM_TEMPERATURE"),
        P("max_tokens", "integer", false, "MODEL_SEO.PARAM_MAX_TOKENS"),
        P("stream", "boolean", false, "MODEL_SEO.PARAM_STREAM"),
      ];
      if (meta.supportsTools)
        rows.push(P("tools", "array", false, "MODEL_SEO.PARAM_TOOLS"));
      if (meta.supportsResponseFormat)
        rows.push(
          P(
            "response_format",
            "object",
            false,
            "MODEL_SEO.PARAM_RESPONSE_FORMAT",
          ),
        );
      return rows;
    }
  }
}

/** Status codes from the platform docs (errors & rate limits page). */
export const API_ERROR_CODES = [
  {
    code: "401",
    meaningKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_401_MEANING",
    actionKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_401_ACTION",
  },
  {
    code: "402",
    meaningKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_402_MEANING",
    actionKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_402_ACTION",
  },
  {
    code: "429",
    meaningKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_429_MEANING",
    actionKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_429_ACTION",
  },
  {
    code: "503",
    meaningKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_503_MEANING",
    actionKey: "DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.R_503_ACTION",
  },
] as const satisfies readonly {
  code: string;
  meaningKey: TranslationKey;
  actionKey: TranslationKey;
}[];

/** Response fields worth knowing for each endpoint kind. */
export function responseFields(m: SeoModel): string[] {
  switch (modelApiTarget(m).kind) {
    case "chat":
      return [
        "id",
        "model",
        "choices[].message.content",
        "choices[].finish_reason",
        "usage.prompt_tokens",
        "usage.completion_tokens",
      ];
    case "image":
      return ["created", "data[].url", "data[].b64_json"];
    case "video":
      return ["task_id", "status"];
    case "speech":
      return ["(binary audio body)"];
    case "transcription":
      return ["text"];
    case "embeddings":
      return ["data[].embedding", "data[].index", "usage.prompt_tokens"];
    case "decisions":
      return ["answers"];
  }
}

export type ApiSnippet = {
  id: "curl" | "python" | "typescript" | "anthropic";
  label: string;
  lang: string;
  code: string;
};

/** cURL / Python / TypeScript for the model's endpoint, plus the Anthropic
 *  SDK for Claude models (listed first so it is the default tab). */
export function modelApiSnippets(input: {
  model: SeoModel;
  apiUrl: string;
  placeholder: string;
}): ApiSnippet[] {
  const m = input.model;
  const host = input.apiUrl.replace(/\/+$/, "");
  const target = modelApiTarget(m);
  const key = input.placeholder;
  const name = m.model_name;
  const body = requestBody(target.kind, name);
  const json = JSON.stringify(body, null, 2);
  const url = `${host}${target.path}`;

  const curl =
    target.kind === "transcription"
      ? `curl ${url} \\
  -H "Authorization: Bearer ${key}" \\
  -F model="${name}" \\
  -F file="@audio.mp3"`
      : `curl ${url} \\
  -H "Authorization: Bearer ${key}" \\
  -H "Content-Type: application/json" \\
  -d '${json.replace(/\n/g, "\n  ")}'`;

  const snippets: ApiSnippet[] = [
    { id: "curl", label: "cURL", lang: "bash", code: curl },
    {
      id: "python",
      label: "Python (OpenAI SDK)",
      lang: "python",
      code: pythonSnippet(target.kind, host, key, name, json),
    },
    {
      id: "typescript",
      label: "TypeScript (OpenAI SDK)",
      lang: "typescript",
      code: typescriptSnippet(target.kind, host, key, name, json),
    },
  ];

  if (isAnthropicModel(m) && target.kind === "chat") {
    snippets.unshift({
      id: "anthropic",
      label: "Anthropic SDK",
      lang: "typescript",
      code: `import Anthropic from "@anthropic-ai/sdk";

// Root host, no /v1: the SDK adds it.
const client = new Anthropic({
  baseURL: "${host}",
  apiKey: "${key}",
});

const msg = await client.messages.create({
  model: "${name}",
  max_tokens: 1024,
  messages: [{ role: "user", content: "Hello!" }],
});

console.log(msg.content);`,
    });
  }
  return snippets;
}

function requestBody(kind: ApiTarget["kind"], model: string): object {
  switch (kind) {
    case "image":
      return {
        model,
        prompt: "A product photo of a ceramic mug on a desk",
        n: 1,
      };
    case "video":
      return {
        model,
        prompt: "A slow aerial shot over a misty forest at sunrise",
      };
    case "speech":
      return { model, input: "Hello!", voice: "alloy" };
    case "transcription":
      return { model };
    case "embeddings":
      return { model, input: "The quick brown fox" };
    case "decisions":
      return {
        model,
        state: { ticket: "Payment failed twice, customer asks for a refund." },
        questions: {
          refund: { type: "noul", instructions: "Should we refund?" },
        },
      };
    case "chat":
      return { model, messages: [{ role: "user", content: "Hello!" }] };
  }
}

function pythonSnippet(
  kind: ApiTarget["kind"],
  host: string,
  key: string,
  model: string,
  json: string,
): string {
  const client = `from openai import OpenAI

client = OpenAI(base_url="${host}/v1", api_key="${key}")
`;
  switch (kind) {
    case "chat":
      return `${client}
res = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello!"}],
)
print(res.choices[0].message.content)`;
    case "image":
      return `${client}
img = client.images.generate(
    model="${model}",
    prompt="A product photo of a ceramic mug on a desk",
)
print(img.data[0].url)`;
    case "speech":
      return `${client}
audio = client.audio.speech.create(
    model="${model}",
    voice="alloy",
    input="Hello!",
)
audio.write_to_file("hello.mp3")`;
    case "transcription":
      return `${client}
with open("audio.mp3", "rb") as f:
    text = client.audio.transcriptions.create(model="${model}", file=f)
print(text.text)`;
    case "embeddings":
      return `${client}
res = client.embeddings.create(model="${model}", input="The quick brown fox")
print(len(res.data[0].embedding))`;
    case "video":
    case "decisions": {
      const path = kind === "video" ? "/v1/video/generations" : "/v1/decisions";
      return `import requests

res = requests.post(
    "${host}${path}",
    headers={"Authorization": "Bearer ${key}"},
    json=${json.replace(/\bnull\b/g, "None").replace(/\n/g, "\n    ")},
)
print(res.json())`;
    }
  }
}

function typescriptSnippet(
  kind: ApiTarget["kind"],
  host: string,
  key: string,
  model: string,
  json: string,
): string {
  const client = `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${host}/v1",
  apiKey: "${key}",
});
`;
  switch (kind) {
    case "chat":
      return `${client}
const res = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello!" }],
});

console.log(res.choices[0].message.content);`;
    case "image":
      return `${client}
const img = await client.images.generate({
  model: "${model}",
  prompt: "A product photo of a ceramic mug on a desk",
});

console.log(img.data?.[0]?.url);`;
    case "speech":
      return `${client}
const audio = await client.audio.speech.create({
  model: "${model}",
  voice: "alloy",
  input: "Hello!",
});`;
    case "transcription":
      return `${client}
import fs from "node:fs";

const text = await client.audio.transcriptions.create({
  model: "${model}",
  file: fs.createReadStream("audio.mp3"),
});

console.log(text.text);`;
    case "embeddings":
      return `${client}
const res = await client.embeddings.create({
  model: "${model}",
  input: "The quick brown fox",
});

console.log(res.data[0].embedding.length);`;
    case "video":
    case "decisions": {
      const path = kind === "video" ? "/v1/video/generations" : "/v1/decisions";
      return `const res = await fetch("${host}${path}", {
  method: "POST",
  headers: {
    Authorization: "Bearer ${key}",
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${json.replace(/\n/g, "\n  ")}),
});

console.log(await res.json());`;
    }
  }
}

// Literal key table so every use-case key is type checked against en.json.
const USE_CASE_KEYS: Record<
  UseCaseId,
  {
    titleKey: TranslationKey;
    descKey: TranslationKey;
    promptKey: TranslationKey;
  }
> = {
  CODING: {
    titleKey: "MODEL_SEO.USE_CASE.CODING.TITLE",
    descKey: "MODEL_SEO.USE_CASE.CODING.DESC",
    promptKey: "MODEL_SEO.USE_CASE.CODING.PROMPT",
  },
  REASONING: {
    titleKey: "MODEL_SEO.USE_CASE.REASONING.TITLE",
    descKey: "MODEL_SEO.USE_CASE.REASONING.DESC",
    promptKey: "MODEL_SEO.USE_CASE.REASONING.PROMPT",
  },
  SUMMARIZE: {
    titleKey: "MODEL_SEO.USE_CASE.SUMMARIZE.TITLE",
    descKey: "MODEL_SEO.USE_CASE.SUMMARIZE.DESC",
    promptKey: "MODEL_SEO.USE_CASE.SUMMARIZE.PROMPT",
  },
  VISION: {
    titleKey: "MODEL_SEO.USE_CASE.VISION.TITLE",
    descKey: "MODEL_SEO.USE_CASE.VISION.DESC",
    promptKey: "MODEL_SEO.USE_CASE.VISION.PROMPT",
  },
  AGENT: {
    titleKey: "MODEL_SEO.USE_CASE.AGENT.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AGENT.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AGENT.PROMPT",
  },
  LONG_CONTEXT: {
    titleKey: "MODEL_SEO.USE_CASE.LONG_CONTEXT.TITLE",
    descKey: "MODEL_SEO.USE_CASE.LONG_CONTEXT.DESC",
    promptKey: "MODEL_SEO.USE_CASE.LONG_CONTEXT.PROMPT",
  },
  CHAT: {
    titleKey: "MODEL_SEO.USE_CASE.CHAT.TITLE",
    descKey: "MODEL_SEO.USE_CASE.CHAT.DESC",
    promptKey: "MODEL_SEO.USE_CASE.CHAT.PROMPT",
  },
  IMAGE_PRODUCT: {
    titleKey: "MODEL_SEO.USE_CASE.IMAGE_PRODUCT.TITLE",
    descKey: "MODEL_SEO.USE_CASE.IMAGE_PRODUCT.DESC",
    promptKey: "MODEL_SEO.USE_CASE.IMAGE_PRODUCT.PROMPT",
  },
  IMAGE_POSTER: {
    titleKey: "MODEL_SEO.USE_CASE.IMAGE_POSTER.TITLE",
    descKey: "MODEL_SEO.USE_CASE.IMAGE_POSTER.DESC",
    promptKey: "MODEL_SEO.USE_CASE.IMAGE_POSTER.PROMPT",
  },
  IMAGE_CONCEPT: {
    titleKey: "MODEL_SEO.USE_CASE.IMAGE_CONCEPT.TITLE",
    descKey: "MODEL_SEO.USE_CASE.IMAGE_CONCEPT.DESC",
    promptKey: "MODEL_SEO.USE_CASE.IMAGE_CONCEPT.PROMPT",
  },
  VIDEO_TEASER: {
    titleKey: "MODEL_SEO.USE_CASE.VIDEO_TEASER.TITLE",
    descKey: "MODEL_SEO.USE_CASE.VIDEO_TEASER.DESC",
    promptKey: "MODEL_SEO.USE_CASE.VIDEO_TEASER.PROMPT",
  },
  VIDEO_SOCIAL: {
    titleKey: "MODEL_SEO.USE_CASE.VIDEO_SOCIAL.TITLE",
    descKey: "MODEL_SEO.USE_CASE.VIDEO_SOCIAL.DESC",
    promptKey: "MODEL_SEO.USE_CASE.VIDEO_SOCIAL.PROMPT",
  },
  VIDEO_SCENE: {
    titleKey: "MODEL_SEO.USE_CASE.VIDEO_SCENE.TITLE",
    descKey: "MODEL_SEO.USE_CASE.VIDEO_SCENE.DESC",
    promptKey: "MODEL_SEO.USE_CASE.VIDEO_SCENE.PROMPT",
  },
  AUDIO_NARRATION: {
    titleKey: "MODEL_SEO.USE_CASE.AUDIO_NARRATION.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AUDIO_NARRATION.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AUDIO_NARRATION.PROMPT",
  },
  AUDIO_VOICE_UI: {
    titleKey: "MODEL_SEO.USE_CASE.AUDIO_VOICE_UI.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AUDIO_VOICE_UI.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AUDIO_VOICE_UI.PROMPT",
  },
  AUDIO_PODCAST: {
    titleKey: "MODEL_SEO.USE_CASE.AUDIO_PODCAST.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AUDIO_PODCAST.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AUDIO_PODCAST.PROMPT",
  },
  AUDIO_TRANSCRIBE: {
    titleKey: "MODEL_SEO.USE_CASE.AUDIO_TRANSCRIBE.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AUDIO_TRANSCRIBE.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AUDIO_TRANSCRIBE.PROMPT",
  },
  AUDIO_SUBTITLES: {
    titleKey: "MODEL_SEO.USE_CASE.AUDIO_SUBTITLES.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AUDIO_SUBTITLES.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AUDIO_SUBTITLES.PROMPT",
  },
  AUDIO_MEETING: {
    titleKey: "MODEL_SEO.USE_CASE.AUDIO_MEETING.TITLE",
    descKey: "MODEL_SEO.USE_CASE.AUDIO_MEETING.DESC",
    promptKey: "MODEL_SEO.USE_CASE.AUDIO_MEETING.PROMPT",
  },
  EMBED_SEARCH: {
    titleKey: "MODEL_SEO.USE_CASE.EMBED_SEARCH.TITLE",
    descKey: "MODEL_SEO.USE_CASE.EMBED_SEARCH.DESC",
    promptKey: "MODEL_SEO.USE_CASE.EMBED_SEARCH.PROMPT",
  },
  EMBED_RAG: {
    titleKey: "MODEL_SEO.USE_CASE.EMBED_RAG.TITLE",
    descKey: "MODEL_SEO.USE_CASE.EMBED_RAG.DESC",
    promptKey: "MODEL_SEO.USE_CASE.EMBED_RAG.PROMPT",
  },
  EMBED_CLUSTER: {
    titleKey: "MODEL_SEO.USE_CASE.EMBED_CLUSTER.TITLE",
    descKey: "MODEL_SEO.USE_CASE.EMBED_CLUSTER.DESC",
    promptKey: "MODEL_SEO.USE_CASE.EMBED_CLUSTER.PROMPT",
  },
  DECIDE_TRIAGE: {
    titleKey: "MODEL_SEO.USE_CASE.DECIDE_TRIAGE.TITLE",
    descKey: "MODEL_SEO.USE_CASE.DECIDE_TRIAGE.DESC",
    promptKey: "MODEL_SEO.USE_CASE.DECIDE_TRIAGE.PROMPT",
  },
  DECIDE_MODERATE: {
    titleKey: "MODEL_SEO.USE_CASE.DECIDE_MODERATE.TITLE",
    descKey: "MODEL_SEO.USE_CASE.DECIDE_MODERATE.DESC",
    promptKey: "MODEL_SEO.USE_CASE.DECIDE_MODERATE.PROMPT",
  },
  DECIDE_SCORE: {
    titleKey: "MODEL_SEO.USE_CASE.DECIDE_SCORE.TITLE",
    descKey: "MODEL_SEO.USE_CASE.DECIDE_SCORE.DESC",
    promptKey: "MODEL_SEO.USE_CASE.DECIDE_SCORE.PROMPT",
  },
};

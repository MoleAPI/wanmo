import { describe, expect, test } from "bun:test";
import { createTranslator } from "next-intl";
import messages from "../../../../../../../public/i18n/en.json";
import { getPublicModelPricing } from "@/lib/seo/structured-data";
import type { PricingCatalogDetail, PricingCatalogModel } from "@/openapi";
import { modelMetaText } from "../model-meta";
import { buildModelPageJsonLd } from "./model-json-ld";
import {
  modelApiSnippets,
  modelApiTarget,
  modelSeoFaqItems,
  modelUseCases,
  pickSiblingModels,
  requestParams,
  seoCapabilities,
  siblingTags,
  type SeoModel,
  type Translate,
} from "./model-seo";

const translator = createTranslator({ locale: "en", messages });
const t: Translate = (key, values) => translator(key, values);

function model(over: Partial<PricingCatalogModel> = {}): PricingCatalogModel {
  return {
    chat: true,
    fixed_price: 0,
    input_price: 3,
    is_fixed_price: false,
    is_free: false,
    model_name: "claude-sonnet-5-5",
    online: true,
    output_price: 15,
    release_ts: 0,
    supported_endpoint_types: ["openai", "anthropic"],
    tags: [],
    type: "text",
    vendor: "Anthropic",
    vendor_id: 1,
    metadata: { releaseTs: 0 },
    ...over,
  };
}

const ids = (m: SeoModel) => modelUseCases(m).map((u) => u.id);

describe("use-case generator", () => {
  test("always returns exactly three cases", () => {
    for (const m of [
      model(),
      model({ type: "image" }),
      model({ type: "video" }),
      model({ type: "audio" }),
      model({ type: "embedding" }),
    ])
      expect(modelUseCases(m)).toHaveLength(3);
  });

  test("text cases follow real flags (reasoning, vision, tools)", () => {
    expect(
      ids(
        model({
          metadata: {
            releaseTs: 0,
            isReasoning: true,
            supportsVision: true,
            supportsTools: true,
          },
        }),
      ),
    ).toEqual(["REASONING", "VISION", "AGENT"]);
    expect(ids(model({ model_name: "qwen3-coder" }))[0]).toBe("CODING");
    expect(ids(model())).toEqual(["SUMMARIZE", "CODING", "CHAT"]);
  });

  test("a large context window adds long-document analysis", () => {
    expect(
      ids(model({ metadata: { releaseTs: 0, contextWindow: 1_000_000 } })),
    ).toContain("LONG_CONTEXT");
  });

  test("media models get media cases", () => {
    expect(ids(model({ type: "image" }))[0]).toBe("IMAGE_PRODUCT");
    expect(ids(model({ type: "video" }))[0]).toBe("VIDEO_TEASER");
    expect(ids(model({ type: "audio", model_name: "tts-2" }))[0]).toBe(
      "AUDIO_NARRATION",
    );
    expect(ids(model({ type: "audio", model_name: "whisper-2" }))[0]).toBe(
      "AUDIO_TRANSCRIBE",
    );
    expect(ids(model({ type: "embedding" }))[0]).toBe("EMBED_SEARCH");
  });

  test("every use-case key resolves in en.json", () => {
    for (const m of [
      model(),
      model({ type: "image" }),
      model({ type: "audio" }),
    ])
      for (const u of modelUseCases(m)) {
        expect(t(u.titleKey)).not.toContain("MODEL_SEO");
        expect(t(u.promptKey, { name: "x" }).length).toBeGreaterThan(10);
      }
  });
});

describe("sibling selector", () => {
  const current = model({ model_name: "claude-sonnet-5-5" });
  const all = [
    current,
    model({ model_name: "claude-sonnet-5-5:free", input_price: 0 }),
    model({ model_name: "claude-opus-5.5", release_ts: 300 }),
    model({ model_name: "claude-haiku-5-5", release_ts: 200 }),
    model({ model_name: "claude-opus-5", release_ts: 100 }),
    model({ model_name: "claude-opus-5:flat" }),
    model({ model_name: "claude-old", online: false }),
    model({ model_name: "claude-image", type: "image", release_ts: 999 }),
    model({ model_name: "gpt-6", vendor: "OpenAI", vendor_id: 2 }),
  ];

  test("same vendor only, without the current model, twins or offline rows", () => {
    const names = pickSiblingModels(current, all).map((m) => m.model_name);
    expect(names).not.toContain("claude-sonnet-5-5");
    expect(names).not.toContain("claude-sonnet-5-5:free");
    expect(names).not.toContain("claude-opus-5:flat");
    expect(names).not.toContain("claude-old");
    expect(names).not.toContain("gpt-6");
  });

  test("same modality first, then newest", () => {
    expect(pickSiblingModels(current, all).map((m) => m.model_name)).toEqual([
      "claude-opus-5.5",
      "claude-haiku-5-5",
      "claude-opus-5",
      "claude-image",
    ]);
  });

  test("caps at the limit and is empty for a lone vendor", () => {
    expect(pickSiblingModels(current, all, 2)).toHaveLength(2);
    expect(
      pickSiblingModels(model({ vendor: "Solo", vendor_id: 9 }), all),
    ).toEqual([]);
  });

  test("positioning tags come from price, context and release only", () => {
    const set = [
      model({
        model_name: "a",
        input_price: 1,
        output_price: 1,
        release_ts: 1,
        metadata: { releaseTs: 0, contextWindow: 128_000 },
      }),
      model({
        model_name: "b",
        input_price: 5,
        output_price: 5,
        release_ts: 9,
        metadata: { releaseTs: 0, contextWindow: 200_000 },
      }),
    ];
    expect(siblingTags(set[0]!, set, "a")).toEqual(["CURRENT", "CHEAPEST"]);
    expect(siblingTags(set[1]!, set, "a")).toEqual([
      "LARGEST_CONTEXT",
      "NEWEST",
    ]);
  });
});

describe("FAQ (at most five items)", () => {
  const base = {
    apiUrl: "https://api.wanmo.ai",
    locale: "en",
  };

  test("exactly five questions, sibling comparison first", () => {
    const items = modelSeoFaqItems(t, {
      ...base,
      model: model({
        metadata: {
          releaseTs: 0,
          contextWindow: 200_000,
          maxOutputTokens: 64_000,
          supportsCache: true,
          supportsNativeStreaming: true,
          supportsTools: true,
        },
      }),
      siblings: [model({ model_name: "claude-opus-5.5", input_price: 15 })],
    });
    expect(items).toHaveLength(5);
    expect(items[0]!.q).toContain("claude-opus-5.5");
    expect(items[1]!.a).toContain("200K");
    expect(items[2]!.a).toContain("$3");
    expect(items[2]!.a.toLowerCase()).toContain("caching is supported");
    expect(items[3]!.a.toLowerCase()).toContain("streaming is supported");
    expect(items[4]!.a).toContain("https://api.wanmo.ai/v1");
    expect(items[4]!.a).toContain("Anthropic SDK");
  });

  test("missing fields are omitted, never printed as not listed", () => {
    const items = modelSeoFaqItems(t, {
      ...base,
      model: model({ model_name: "gpt-x", vendor: "OpenAI" }),
      siblings: [],
    });
    expect(items).toHaveLength(3);
    expect(items[0]!.q).toContain("good for");
    expect(items[1]!.a).toContain("$3");
    expect(items[2]!.a).not.toContain("Anthropic SDK");
    const all = JSON.stringify(items).toLowerCase();
    expect(all).not.toContain("not list");
    expect(all).not.toContain("does not list");
  });
});

describe("how to call", () => {
  test("endpoint follows the modality", () => {
    expect(modelApiTarget(model()).path).toBe("/v1/chat/completions");
    expect(modelApiTarget(model({ type: "image" })).path).toBe(
      "/v1/images/generations",
    );
    expect(modelApiTarget(model({ type: "embedding" })).path).toBe(
      "/v1/embeddings",
    );
    expect(
      modelApiTarget(
        model({ supported_endpoint_types: ["typesafe-decisions"] }),
      ).path,
    ).toBe("/v1/decisions");
  });

  test("chat params add tools only when the model has them", () => {
    const names = (m: SeoModel) => requestParams(m).map((p) => p.name);
    expect(names(model())).toEqual([
      "model",
      "messages",
      "temperature",
      "max_tokens",
      "stream",
    ]);
    expect(
      names(model({ metadata: { releaseTs: 0, supportsTools: true } })),
    ).toContain("tools");
    expect(names(model({ type: "image" }))).toContain("prompt");
  });

  test("Claude models lead with the Anthropic SDK on the root host", () => {
    const snippets = modelApiSnippets({
      model: model(),
      apiUrl: "https://api.wanmo.ai",
      placeholder: "YOUR_API_KEY",
    });
    expect(snippets.map((s) => s.id)).toEqual([
      "anthropic",
      "curl",
      "python",
      "typescript",
    ]);
    expect(snippets[0]!.code).toContain('baseURL: "https://api.wanmo.ai"');
    const gpt = modelApiSnippets({
      model: model({ model_name: "gpt-x", vendor: "OpenAI" }),
      apiUrl: "https://api.wanmo.ai",
      placeholder: "YOUR_API_KEY",
    });
    expect(gpt.map((s) => s.id)).toEqual(["curl", "python", "typescript"]);
  });

  test("capability chips only claim flagged features", () => {
    expect(seoCapabilities(model())).toEqual(["openai_sdk"]);
    expect(
      seoCapabilities(
        model({
          metadata: { releaseTs: 0, supportsVision: true, supportsCache: true },
        }),
      ),
    ).toEqual(["vision", "caching", "openai_sdk"]);
  });
});

test("SEO capabilities share trusted tags, false priority, direction deduplication and endpoint evidence", () => {
  expect(
    seoCapabilities(
      model({
        supported_endpoint_types: [],
        tags: ["Vision", "Tools", "Streaming"],
        metadata: { releaseTs: 0, supportsVision: false },
      }),
    ),
  ).toEqual(["streaming", "tools"]);
  expect(
    seoCapabilities(
      model({
        supported_endpoint_types: [],
        model_name: "synthetic-vision-tools",
        tags: ["unknown"],
      }),
    ),
  ).toEqual([]);
  expect(
    seoCapabilities(
      model({
        metadata: {
          releaseTs: 0,
          supportsVision: true,
          inputModalities: ["image"],
        },
      }),
    ),
  ).toEqual(["openai_sdk"]);
});

describe("TDK (model-meta)", () => {
  const detail = (over: Partial<PricingCatalogModel> = {}) =>
    ({
      ...model(over),
      enable_groups: [],
      group_ratio: {},
      is_tiered: false,
    }) as unknown as PricingCatalogDetail;

  test("paid-only model: price title, no free copy anywhere", () => {
    const m = detail({ model_name: "gpt-x", vendor: "OpenAI" });
    const meta = modelMetaText(translator, {
      model: m,
      atCapacity: false,
      models: [model({ model_name: "gpt-x", vendor: "OpenAI" })],
    });
    expect(meta.title).toStartWith("gpt-x Pricing: $3.00/M input");
    expect(meta.title.length).toBeLessThanOrEqual(70);
    for (const text of [meta.title, meta.description, meta.keywords])
      expect(text.toLowerCase()).not.toContain("free");
  });

  test("a model with a :free twin says so", () => {
    const m = detail({ model_name: "gpt-x", vendor: "OpenAI" });
    const meta = modelMetaText(translator, {
      model: m,
      atCapacity: false,
      models: [
        model({ model_name: "gpt-x" }),
        model({ model_name: "gpt-x:free", is_free: true }),
      ],
    });
    expect(meta.title.toLowerCase()).toContain("free tier");
  });

  test("per-request models quote the request price, never $0/M", () => {
    const m = detail({
      model_name: "img-x",
      type: "image",
      is_fixed_price: true,
      fixed_price: 0.04,
      input_price: 0,
    });
    const meta = modelMetaText(translator, {
      model: m,
      atCapacity: false,
      models: [],
    });
    expect(meta.title).toContain("per request");
    expect(meta.title).not.toContain("$0/M");
  });
});

describe("JSON-LD", () => {
  test("breadcrumb, software offer and FAQPage stay in sync", () => {
    const m = model();
    const faq = modelSeoFaqItems(t, {
      model: m,
      siblings: [],
      apiUrl: "https://api.wanmo.ai",
      locale: "en",
    });
    const ld = buildModelPageJsonLd({
      crumbs: {
        home: { name: "Home", url: "/en" },
        models: { name: "Models", url: "/en/models" },
        vendor: { name: "Anthropic", url: "/en/models/anthropic" },
        model: {
          name: "claude-sonnet-5-5",
          url: "/en/models/anthropic/claude-sonnet-5-5",
        },
      },
      software: {
        name: m.model_name,
        url: "/en/models/anthropic/claude-sonnet-5-5",
        image: "/badge",
        vendorName: "Anthropic",
        description: "desc",
        pricing: getPublicModelPricing(m),
        hasFreeTwin: false,
      },
      faq,
    });
    expect(ld.breadcrumb["@type"]).toBe("BreadcrumbList");
    expect(ld.breadcrumb.itemListElement).toHaveLength(4);
    expect(ld.software["@type"]).toBe("SoftwareApplication");
    const offers = JSON.stringify(ld.software.offers);
    expect(offers).toContain('"price":3');
    expect(offers).toContain('"price":15');
    expect(offers).not.toContain("Free tier");
    expect(ld.faq["@type"]).toBe("FAQPage");
    expect(ld.faq.mainEntity).toHaveLength(faq.length);
    expect(JSON.stringify(ld.faq.mainEntity)).toContain(faq[0]!.q);
  });
});

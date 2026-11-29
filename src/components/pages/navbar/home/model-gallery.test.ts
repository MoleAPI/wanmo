import { describe, expect, test } from "bun:test";
import {
  proceduralSignature,
  resolveMultimodalCover,
} from "@/lib/api/multimodal-cover";
import { resolveModelPricing } from "@/lib/api/pricing";
import {
  GALLERY_MULTIMODAL_MAX,
  selectGallery,
  verifiedSavingsPct,
  type GalleryModel,
} from "./model-gallery";

const DAY = 86_400;

const model = (over: Partial<GalleryModel>): GalleryModel => ({
  model_name: "x",
  vendor: "OpenAI",
  vendor_id: 1,
  type: "text",
  tags: [],
  release_ts: 0,
  is_free: false,
  online: true,
  input_price: 1,
  output_price: 2,
  fixed_price: 0,
  is_fixed_price: false,
  chat: true,
  supported_endpoint_types: [],
  ...over,
});

const CATALOG: GalleryModel[] = [
  // Multimodal
  model({
    model_name: "gemini-3-pro-image",
    vendor: "Google",
    release_ts: 5 * DAY,
  }),
  model({
    model_name: "gemini-2-image",
    vendor: "Google",
    release_ts: 1 * DAY,
  }),
  model({ model_name: "gpt-image-2", vendor: "OpenAI", release_ts: 4 * DAY }),
  model({
    model_name: "doubao-seedream-5-5-261028",
    vendor: "Unknown",
    release_ts: 3 * DAY,
  }),
  model({
    model_name: "veo-3.1",
    vendor: "Unknown",
    type: "video",
    is_fixed_price: true,
    fixed_price: 0.4,
    release_ts: 2 * DAY,
  }),
  model({ model_name: "gpt-audio-2", vendor: "OpenAI", release_ts: 2 * DAY }),
  model({
    model_name: "kling-v3",
    vendor: "Kling",
    type: "video",
    is_fixed_price: true,
    fixed_price: 0.3,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "free-image:free",
    vendor: "Google",
    type: "image",
    is_free: true,
    release_ts: 99 * DAY,
  }),
  // Text
  model({
    model_name: "claude-sonnet-5",
    vendor: "Anthropic",
    input_price: 3,
    output_price: 15,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "claude-haiku-5",
    vendor: "Anthropic",
    input_price: 1,
    output_price: 5,
    release_ts: 8 * DAY,
  }),
  model({
    model_name: "claude-opus-5",
    vendor: "Anthropic",
    input_price: 15,
    output_price: 75,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "gpt-6",
    vendor: "OpenAI",
    input_price: 2,
    output_price: 8,
    release_ts: 7 * DAY,
  }),
  model({
    model_name: "gpt-6-mini",
    vendor: "OpenAI",
    input_price: 0.2,
    output_price: 0.8,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "gemini-3-pro",
    vendor: "Google",
    input_price: 2,
    output_price: 12,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "gemini-3-flash",
    vendor: "Google",
    input_price: 0.3,
    output_price: 2.5,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "deepseek-v4",
    vendor: "DeepSeek",
    input_price: 0.3,
    output_price: 1.2,
    release_ts: 6 * DAY,
  }),
  model({
    model_name: "deepseek-v4:free",
    vendor: "DeepSeek",
    is_free: true,
    input_price: 0,
    output_price: 0,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "qwen-4",
    vendor: "Alibaba",
    input_price: 1,
    output_price: 3,
    release_ts: 9 * DAY,
  }),
  model({
    model_name: "unpriced-gpt",
    vendor: "OpenAI",
    input_price: 0,
    output_price: 0,
    release_ts: 99 * DAY,
  }),
];

describe("home gallery: multimodal row", () => {
  const { multimodal } = selectGallery(CATALOG);

  test("capped at four, own artwork first, one per modality then new pairs", () => {
    expect(multimodal).toHaveLength(GALLERY_MULTIMODAL_MAX);
    expect(multimodal.map((c) => c.model.model_name)).toEqual([
      // video: no video has artwork, so the newest one
      "kling-v3",
      // image: artwork first, newest, from a vendor not shown yet
      "gemini-3-pro-image",
      // audio
      "gpt-audio-2",
      // then the newest unseen vendor x modality with artwork
      "gpt-image-2",
    ]);
    expect(new Set(multimodal.map((c) => c.modality))).toEqual(
      new Set(["video", "image", "audio"]),
    );
    expect(new Set(multimodal.map((c) => c.model.vendor)).size).toBe(3);
  });

  test("no two cards ever show the same picture (spec v2.3 §6.9)", () => {
    const pictures = multimodal.map(({ model: m, modality }) => {
      const cover = resolveMultimodalCover(m.model_name, modality);
      return cover.kind === "raster"
        ? cover.webp
        : proceduralSignature(cover.art);
    });
    expect(new Set(pictures).size).toBe(pictures.length);
  });

  test("'Unknown' vendors are resolved from the id before anything renders", () => {
    const { multimodal: picked } = selectGallery(
      CATALOG.filter((m) =>
        ["doubao-seedream-5-5-261028", "veo-3.1"].includes(m.model_name),
      ),
    );
    expect(picked.map((c) => [c.model.model_name, c.model.vendor])).toEqual([
      ["veo-3.1", "Google"],
      ["doubao-seedream-5-5-261028", "ByteDance"],
    ]);
  });

  test("without artwork it falls back to unseen vendor x modality pairs", () => {
    const { multimodal: only } = selectGallery([
      model({
        model_name: "kling-v3",
        vendor: "Kling",
        type: "video",
        is_fixed_price: true,
        fixed_price: 0.3,
        release_ts: 2,
      }),
      model({
        model_name: "kling-v2",
        vendor: "Kling",
        type: "video",
        is_fixed_price: true,
        fixed_price: 0.2,
        release_ts: 1,
      }),
      model({
        model_name: "flux-2",
        vendor: "Black Forest Labs",
        type: "image",
        is_fixed_price: true,
        fixed_price: 0.05,
        release_ts: 1,
      }),
    ]);
    expect(only.map((c) => c.model.model_name)).toEqual(["kling-v3", "flux-2"]);
  });

  test("free and unpriced models never appear", () => {
    const names = selectGallery(CATALOG).multimodal.map(
      (c) => c.model.model_name,
    );
    expect(names).not.toContain("free-image:free");
  });
});

describe("home gallery: flagship text row", () => {
  const { text } = selectGallery(CATALOG);

  test("one flagship per vendor: Claude, GPT, Gemini, DeepSeek", () => {
    expect(text.map((t) => [t.model.model_name, t.tint])).toEqual([
      ["claude-opus-5", "anthropic"],
      ["gpt-6", "openai"],
      ["gemini-3-pro", "google"],
      ["deepseek-v4", "deepseek"],
    ]);
  });

  test("a light tier never beats the full model, however new", () => {
    const names = text.map((t) => t.model.model_name);
    for (const light of ["claude-haiku-5", "gpt-6-mini", "gemini-3-flash"])
      expect(names).not.toContain(light);
  });

  test("a vendor without a priced paid model is left out", () => {
    const { text: partial } = selectGallery(
      CATALOG.filter(
        (m) => !m.model_name.startsWith("deepseek-v4") || m.is_free,
      ),
    );
    expect(partial.map((t) => t.tint)).toEqual([
      "anthropic",
      "openai",
      "google",
    ]);
  });
});

describe("home gallery: determinism and empty catalog", () => {
  test("input order does not change the pick (server and client agree)", () => {
    const reversed = selectGallery([...CATALOG].reverse());
    const names = (s: ReturnType<typeof selectGallery>) => [
      ...s.multimodal.map((c) => c.model.model_name),
      ...s.text.map((c) => c.model.model_name),
    ];
    expect(names(reversed)).toEqual(names(selectGallery(CATALOG)));
  });

  test("an empty catalog selects nothing", () => {
    expect(selectGallery([])).toEqual({ multimodal: [], text: [] });
  });
});

describe("home gallery: Save X% only against provider_official", () => {
  const offer = (comparison: Record<string, unknown> | undefined) =>
    model({
      model_name: "claude-opus-5",
      vendor: "Anthropic",
      public_price: {
        tier: "default",
        ratio: 1,
        unit: "usd_per_million_tokens",
        rates: { input: 9, output: 45 },
        ...(comparison ? { comparison } : {}),
      },
    } as Partial<GalleryModel>);

  test("a verified official list price yields the rounded saving", () => {
    const price = resolveModelPricing(
      offer({
        kind: "provider_official",
        rates: { input: 15, output: 75 },
        source_url: "https://www.anthropic.com/pricing",
        source_checked_at: "2026-11-01",
      }),
    );
    expect(verifiedSavingsPct(price)).toBe(40);
  });

  test("no source, an internal baseline or no comparison yields nothing", () => {
    for (const comparison of [
      { kind: "provider_official", rates: { input: 15, output: 75 } },
      {
        kind: "wanmo_standard",
        rates: { input: 15, output: 75 },
        source_url: "https://wanmo.ai",
        source_checked_at: "2026-11-01",
      },
      undefined,
    ])
      expect(verifiedSavingsPct(resolveModelPricing(offer(comparison)))).toBe(
        null,
      );
  });

  test("a free model never shows a saving", () => {
    expect(
      verifiedSavingsPct({
        isFree: true,
        discountPct: 100,
        comparisonKind: "provider_official",
        comparisonSourceUrl: "https://example.com",
      }),
    ).toBe(null);
  });
});

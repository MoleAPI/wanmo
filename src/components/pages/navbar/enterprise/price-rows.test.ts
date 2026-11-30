import type { GalleryModel } from "@/components/pages/navbar/home/model-gallery";
import { describe, expect, test } from "bun:test";
import {
  buildEnterprisePriceRow,
  buildEnterprisePriceRows,
  ENTERPRISE_PRICE_ROW_MAX,
  selectEnterpriseModels,
} from "./price-rows";

const model = (over: Partial<GalleryModel>): GalleryModel => ({
  model_name: "x",
  vendor: "OpenAI",
  vendor_id: 1,
  type: "text",
  tags: [],
  release_ts: 1,
  is_free: false,
  online: true,
  input_price: 1,
  output_price: 2,
  fixed_price: 0,
  is_fixed_price: false,
  chat: true,
  supported_endpoint_types: ["openai"],
  ...over,
});

const offer = (
  rates: NonNullable<GalleryModel["public_price"]>["rates"],
  over: Partial<NonNullable<GalleryModel["public_price"]>> = {},
): NonNullable<GalleryModel["public_price"]> => ({
  tier: "default",
  ratio: 1,
  unit: "usd_per_million_tokens",
  rates,
  ...over,
});

describe("buildEnterprisePriceRow", () => {
  test("a token model with cache rates and a source timestamp", () => {
    const row = buildEnterprisePriceRow(
      model({
        model_name: "claude-opus-5",
        vendor: "Anthropic",
        supported_endpoint_types: ["openai", "anthropic"],
        public_price: offer(
          { input: 3, output: 15, cache_read: 0.3, cache_write: 3.75 },
          { price_updated_at: "2026-11-20T23:30:00+08:00" },
        ),
      }),
    );
    expect(row).toEqual({
      modelId: "claude-opus-5",
      modelName: "claude-opus-5",
      nativeProtocols: ["OpenAI", "Anthropic"],
      currency: "USD",
      unit: "tokens",
      input: "$3.00",
      output: "$15.00",
      cacheRead: "$0.30",
      cacheWrite: "$3.75",
      notApplicable: [],
      updatedAt: "2026-11-20",
      detailHref: {
        pathname: "/models/[...slug]",
        params: { slug: ["anthropic", "claude-opus-5"] },
      },
    });
  });

  test("the price is the public offer, not the legacy catalog columns", () => {
    const row = buildEnterprisePriceRow(
      model({
        input_price: 9,
        output_price: 99,
        public_price: offer({ input: 2, output: 8 }),
      }),
    );
    expect(row.input).toBe("$2.00");
    expect(row.output).toBe("$8.00");
  });

  test("an offer without cache rates means cache does not apply (N/A)", () => {
    const row = buildEnterprisePriceRow(
      model({ public_price: offer({ input: 2, output: 8 }) }),
    );
    expect(row.cacheRead).toBeNull();
    expect(row.cacheWrite).toBeNull();
    expect(row.notApplicable).toEqual(["cache"]);
  });

  test("one cache rate present: the other stays unknown, cache is not N/A", () => {
    const row = buildEnterprisePriceRow(
      model({ public_price: offer({ input: 2, output: 8, cache_read: 0.2 }) }),
    );
    expect(row.cacheRead).toBe("$0.20");
    expect(row.cacheWrite).toBeNull();
    expect(row.notApplicable).toEqual([]);
  });

  test("a legacy row without offers leaves cache unknown, not N/A", () => {
    const row = buildEnterprisePriceRow(
      model({ input_price: 1, output_price: 2 }),
    );
    expect(row.input).toBe("$1.00");
    expect(row.cacheRead).toBeNull();
    expect(row.notApplicable).toEqual([]);
  });

  test("a missing or zero price is null (see details), never $0", () => {
    const cases = [
      model({ input_price: 0, output_price: 0 }),
      model({ public_price: offer({ input: 0, output: 0 }) }),
      model({ public_price: offer({ cache_read: 0.1 }) }),
      model({ is_free: true, model_name: "x:free" }),
      model({
        input_price: Number.NaN,
        output_price: Number.POSITIVE_INFINITY,
      }),
    ];
    for (const item of cases) {
      const row = buildEnterprisePriceRow(item);
      expect(row.input).toBeNull();
      expect(row.output).toBeNull();
      for (const value of [
        row.input,
        row.output,
        row.cacheRead,
        row.cacheWrite,
      ])
        expect(value === null || !/^\$0(\.0+)?$/.test(value)).toBe(true);
    }
  });

  test("a missing or unparseable source timestamp is null, never today", () => {
    expect(buildEnterprisePriceRow(model({})).updatedAt).toBeNull();
    expect(
      buildEnterprisePriceRow(
        model({
          public_price: offer(
            { input: 1, output: 2 },
            { price_updated_at: "soon" },
          ),
        }),
      ).updatedAt,
    ).toBeNull();
  });

  test("an image model is priced per image, not per token", () => {
    const row = buildEnterprisePriceRow(
      model({
        model_name: "doubao-seedream-5-5",
        vendor: "ByteDance",
        type: "image",
        is_fixed_price: true,
        fixed_price: 0.03,
        supported_endpoint_types: ["image-generation"],
      }),
    );
    expect(row.unit).toBe("image");
    expect(row.output).toBe("$0.03");
    expect(row.input).toBeNull();
    expect(row.notApplicable).toEqual(["input", "cache"]);
    expect(row.nativeProtocols).toEqual([]);
  });

  test("a video model is priced per second", () => {
    const row = buildEnterprisePriceRow(
      model({
        model_name: "veo-3.1-generate-preview",
        vendor: "Google",
        type: "video",
        is_fixed_price: true,
        fixed_price: 0.4,
        public_price: offer({ fixed: 0.4 }, { unit: "usd_per_call" }),
      }),
    );
    expect(row.unit).toBe("second");
    expect(row.output).toBe("$0.40");
    expect(row.notApplicable).toEqual(["input", "cache"]);
  });

  test("a per-call text model is priced per call", () => {
    const row = buildEnterprisePriceRow(
      model({ is_fixed_price: true, fixed_price: 0.01 }),
    );
    expect(row.unit).toBe("request");
    expect(row.input).toBe("$0.01");
    expect(row.notApplicable).toEqual(["output", "cache"]);
  });

  test("a token-billed audio model names its modality in the unit", () => {
    expect(
      buildEnterprisePriceRow(model({ model_name: "gpt-audio", type: "audio" }))
        .unit,
    ).toBe("tokens_audio");
  });

  test("an unknown vendor is filled from the model id for the detail link", () => {
    expect(
      buildEnterprisePriceRow(model({ model_name: "gemini-3-pro", vendor: "" }))
        .detailHref.params.slug,
    ).toEqual(["google", "gemini-3-pro"]);
  });
});

describe("selectEnterpriseModels", () => {
  const catalog = [
    model({ model_name: "gpt-6", release_ts: 50 }),
    model({ model_name: "gpt-6-mini", release_ts: 60 }),
    model({ model_name: "gpt-5", release_ts: 40 }),
    model({
      model_name: "claude-opus-5",
      vendor: "Anthropic",
      release_ts: 50,
      supported_endpoint_types: ["openai", "anthropic"],
    }),
    model({
      model_name: "claude-sonnet-5",
      vendor: "Anthropic",
      release_ts: 45,
      supported_endpoint_types: ["anthropic"],
    }),
    model({
      model_name: "gemini-3-pro",
      vendor: "Google",
      release_ts: 50,
      supported_endpoint_types: ["openai", "gemini"],
    }),
    model({
      model_name: "gemini-3-flash",
      vendor: "Google",
      release_ts: 55,
      supported_endpoint_types: ["gemini"],
    }),
    model({ model_name: "deepseek-v4", vendor: "DeepSeek", release_ts: 99 }),
  ];

  test("two flagships per native protocol, the three protocols in turn", () => {
    expect(selectEnterpriseModels(catalog).map((m) => m.model_name)).toEqual([
      "gpt-6",
      "claude-opus-5",
      "gemini-3-pro",
      "gpt-5",
      "claude-sonnet-5",
      "gemini-3-flash",
    ]);
  });

  test("never more than six, and the order does not depend on input order", () => {
    const picked = selectEnterpriseModels(catalog);
    expect(picked).toHaveLength(ENTERPRISE_PRICE_ROW_MAX);
    expect(
      selectEnterpriseModels([...catalog].reverse()).map((m) => m.model_name),
    ).toEqual(picked.map((m) => m.model_name));
  });

  test("free, offline, unpriced, :flat and vendor-less models are left out", () => {
    const picked = selectEnterpriseModels([
      model({ model_name: "gpt-6:free", is_free: true }),
      model({ model_name: "gpt-offline", online: false }),
      model({ model_name: "gpt-unpriced", input_price: 0, output_price: 0 }),
      model({ model_name: "gpt-6:flat" }),
      model({ model_name: "mystery-1", vendor: "Unknown" }),
      model({ model_name: "gpt-6" }),
    ]);
    expect(picked.map((m) => m.model_name)).toEqual(["gpt-6"]);
  });

  test("a small catalog fills up with what it has, non-token models last", () => {
    const picked = selectEnterpriseModels([
      model({
        model_name: "kling-v3",
        vendor: "Kling",
        type: "video",
        is_fixed_price: true,
        fixed_price: 0.3,
        supported_endpoint_types: [],
      }),
      model({ model_name: "deepseek-v4", vendor: "DeepSeek" }),
      model({ model_name: "gpt-6" }),
    ]);
    expect(picked.map((m) => m.model_name)).toEqual([
      "gpt-6",
      "deepseek-v4",
      "kling-v3",
    ]);
  });
});

describe("buildEnterprisePriceRows: catalog error state", () => {
  test("no catalog, an empty one or a failed read gives no rows", () => {
    expect(buildEnterprisePriceRows(undefined)).toEqual([]);
    expect(buildEnterprisePriceRows(null)).toEqual([]);
    expect(buildEnterprisePriceRows([])).toEqual([]);
  });

  test("rows come only from the catalog passed in", () => {
    const rows = buildEnterprisePriceRows([
      model({
        model_name: "gpt-6",
        public_price: offer({ input: 2, output: 8 }),
      }),
    ]);
    expect(rows.map((row) => [row.modelId, row.input, row.output])).toEqual([
      ["gpt-6", "$2.00", "$8.00"],
    ]);
  });
});

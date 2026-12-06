import type { GalleryModel } from "@/components/pages/navbar/home/model-gallery";
import { describe, expect, test } from "bun:test";
import {
  buildEnterprisePriceRow,
  buildEnterprisePriceRows,
  ENTERPRISE_FALLBACK_ROW_MAX,
  ENTERPRISE_ROWS_PER_VENDOR,
  ENTERPRISE_VENDORS,
  enterpriseVendorOf,
  modelLine,
  pickVendorFlagships,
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
      vendor: "Anthropic",
      discountPct: null,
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

// A verified provider list price above ours.
const official = (input: number, output: number) => ({
  kind: "provider_official" as const,
  rates: { input, output },
  source_url: "https://example.com/pricing",
  source_checked_at: "2026-11-28",
});

describe("discount badge value", () => {
  test("the saving against a verified provider list price, rounded", () => {
    const row = buildEnterprisePriceRow(
      model({
        public_price: offer(
          { input: 6, output: 30 },
          { comparison: official(10, 50) },
        ),
      }),
    );
    expect(row.discountPct).toBe(40);
    expect(row.input).toBe("$6.00");
  });

  test("no comparison, an undated one or a dearer price gives no badge", () => {
    const undated = { ...official(10, 50), source_checked_at: undefined };
    for (const public_price of [
      offer({ input: 6, output: 30 }),
      offer({ input: 6, output: 30 }, { comparison: undated }),
      offer({ input: 6, output: 30 }, { comparison: official(5, 25) }),
    ])
      expect(buildEnterprisePriceRow(model({ public_price })).discountPct).toBe(
        null,
      );
    // A legacy row without offers has nothing to compare against.
    expect(buildEnterprisePriceRow(model({})).discountPct).toBe(null);
  });
});

describe("enterpriseVendorOf / modelLine", () => {
  test("the six vendors, by catalog vendor or by model id", () => {
    expect(ENTERPRISE_VENDORS.map((vendor) => vendor.key)).toEqual([
      "openai",
      "anthropic",
      "google",
      "deepseek",
      "qwen",
      "xai",
    ]);
    const cases: [string, string, string | null][] = [
      ["gpt-6", "OpenAI", "openai"],
      ["claude-opus-5", "Anthropic", "anthropic"],
      ["gemini-3-pro", "Google", "google"],
      ["deepseek-v4", "DeepSeek", "deepseek"],
      ["qwen3-max", "Alibaba", "qwen"],
      ["grok-5", "xAI", "xai"],
      ["grok-5", "Unknown", "xai"],
      ["qwen3-max", "", "qwen"],
      ["kling-v3", "Kling", null],
      ["doubao-pro", "ByteDance", null],
    ];
    for (const [model_name, vendor, expected] of cases)
      expect([
        model_name,
        vendor,
        enterpriseVendorOf(model({ model_name, vendor })),
      ]).toEqual([model_name, vendor, expected]);
  });

  test("a line is the id without version, snapshot or channel", () => {
    const line = (model_name: string) => modelLine(model({ model_name }));
    expect(line("gpt-5.5")).toBe("gpt");
    expect(line("gpt-5.4")).toBe("gpt");
    expect(line("gpt-5.5-2026-03-01")).toBe("gpt");
    expect(line("gpt-5.5-preview")).toBe("gpt");
    expect(line("gpt-5.5-mini")).toBe("gpt-mini");
    expect(line("claude-opus-5")).toBe("claude-opus");
    expect(line("claude-opus-4-5-20251101")).toBe("claude-opus");
    expect(line("claude-sonnet-5")).toBe("claude-sonnet");
    expect(line("gemini-3-pro")).toBe("gemini-pro");
    expect(line("gemini-3-flash")).toBe("gemini-flash");
    expect(line("qwen3-max")).toBe("qwen-max");
  });
});

describe("pickVendorFlagships: no pro pile-up", () => {
  const names = (models: GalleryModel[]) =>
    pickVendorFlagships(models).map((m) => m.model_name);

  test("a premium re-pack is dropped while its base model is on sale", () => {
    // Newest first, dearest first is exactly the order that used to fill
    // the table with pro variants.
    expect(
      names([
        model({ model_name: "gpt-5.5-pro", release_ts: 90, output_price: 120 }),
        model({ model_name: "gpt-5.4-pro", release_ts: 80, output_price: 110 }),
        model({ model_name: "o3-pro", release_ts: 70, output_price: 100 }),
        model({ model_name: "gpt-5.5", release_ts: 60 }),
        model({ model_name: "gpt-5.4", release_ts: 50 }),
        model({ model_name: "o3", release_ts: 40 }),
      ]),
    ).toEqual(["gpt-5.5", "o3"]);
  });

  test("a flagship that is itself named pro stays", () => {
    expect(
      names([
        model({ model_name: "gemini-3-pro", vendor: "Google", release_ts: 50 }),
        model({
          model_name: "gemini-3-flash",
          vendor: "Google",
          release_ts: 55,
        }),
        model({
          model_name: "gemini-2.5-pro",
          vendor: "Google",
          release_ts: 30,
        }),
      ]),
    ).toEqual(["gemini-3-pro", "gemini-3-flash"]);
  });

  test("an older generation or a dated snapshot never sits beside the current model", () => {
    expect(
      names([
        model({ model_name: "claude-opus-5", release_ts: 50 }),
        model({ model_name: "claude-opus-5-20261101", release_ts: 50 }),
        model({ model_name: "claude-opus-4-5", release_ts: 40 }),
        model({ model_name: "claude-sonnet-5", release_ts: 45 }),
        model({ model_name: "claude-haiku-5", release_ts: 48 }),
      ]),
    ).toEqual(["claude-opus-5", "claude-sonnet-5"]);
  });

  test("never more than two rows, at most one row whose id ends in pro", () => {
    const picked = names([
      model({ model_name: "grok-5-pro", release_ts: 9, output_price: 50 }),
      model({ model_name: "grok-5", release_ts: 8 }),
      model({ model_name: "grok-4-pro", release_ts: 7, output_price: 40 }),
      model({ model_name: "grok-4", release_ts: 6 }),
      model({ model_name: "grok-code", release_ts: 5 }),
      model({ model_name: "grok-vision", release_ts: 4 }),
    ]);
    expect(picked).toHaveLength(ENTERPRISE_ROWS_PER_VENDOR);
    expect(picked).toEqual(["grok-5", "grok-code"]);
    expect(picked.filter((name) => /pro$/.test(name))).toHaveLength(0);
  });

  test("a verified saving goes first among the current lines, never a light tier over a full model", () => {
    const saving = offer(
      { input: 1, output: 4 },
      { comparison: official(2, 8) },
    );
    expect(
      names([
        model({ model_name: "deepseek-chat", release_ts: 50 }),
        model({
          model_name: "deepseek-reasoner",
          release_ts: 40,
          public_price: saving,
        }),
        model({ model_name: "deepseek-coder", release_ts: 30 }),
      ]),
    ).toEqual(["deepseek-reasoner", "deepseek-chat"]);
    expect(
      names([
        model({ model_name: "gpt-6", release_ts: 50 }),
        model({
          model_name: "gpt-6-mini",
          release_ts: 60,
          public_price: saving,
        }),
      ]),
    ).toEqual(["gpt-6", "gpt-6-mini"]);
  });
});

describe("selectEnterpriseModels", () => {
  const catalog = [
    model({ model_name: "gpt-6", release_ts: 50 }),
    model({ model_name: "gpt-6-pro", release_ts: 55, output_price: 90 }),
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
    model({ model_name: "qwen3-max", vendor: "Alibaba", release_ts: 70 }),
    model({
      model_name: "qwen3-max-2026-09-23",
      vendor: "Alibaba",
      release_ts: 70,
    }),
    model({ model_name: "grok-5", vendor: "xAI", release_ts: 80 }),
    model({ model_name: "glm-5", vendor: "Zhipu", release_ts: 95 }),
    model({
      model_name: "veo-4",
      vendor: "Google",
      type: "video",
      is_fixed_price: true,
      fixed_price: 0.4,
      supported_endpoint_types: [],
    }),
  ];

  test("the six vendors in turn, one or two current flagships each", () => {
    expect(selectEnterpriseModels(catalog).map((m) => m.model_name)).toEqual([
      "gpt-6",
      "gpt-6-mini",
      "claude-opus-5",
      "claude-sonnet-5",
      "gemini-3-pro",
      "gemini-3-flash",
      "deepseek-v4",
      "qwen3-max",
      "grok-5",
    ]);
  });

  test("every vendor is represented and none has more than two rows", () => {
    const picked = selectEnterpriseModels(catalog);
    const perVendor = new Map<string | null, number>();
    for (const m of picked) {
      const vendor = enterpriseVendorOf(m);
      perVendor.set(vendor, (perVendor.get(vendor) ?? 0) + 1);
    }
    expect([...perVendor.keys()]).toEqual(
      ENTERPRISE_VENDORS.map((vendor) => vendor.key),
    );
    for (const count of perVendor.values())
      expect(count).toBeLessThanOrEqual(ENTERPRISE_ROWS_PER_VENDOR);
    // No two rows of one product line, and no pro re-pack.
    expect(new Set(picked.map(modelLine)).size).toBe(picked.length);
    expect(picked.map((m) => m.model_name)).not.toContain("gpt-6-pro");
  });

  test("the order does not depend on input order", () => {
    expect(
      selectEnterpriseModels([...catalog].reverse()).map((m) => m.model_name),
    ).toEqual(selectEnterpriseModels(catalog).map((m) => m.model_name));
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

  test("a catalog without the six vendors shows one flagship per vendor it has", () => {
    const picked = selectEnterpriseModels([
      model({
        model_name: "kling-v3",
        vendor: "Kling",
        type: "video",
        is_fixed_price: true,
        fixed_price: 0.3,
        supported_endpoint_types: [],
      }),
      model({ model_name: "glm-5", vendor: "Zhipu", release_ts: 9 }),
      model({ model_name: "glm-4", vendor: "Zhipu", release_ts: 5 }),
      model({ model_name: "kimi-k3", vendor: "Moonshot", release_ts: 7 }),
    ]);
    expect(picked.map((m) => m.model_name)).toEqual([
      "glm-5",
      "kimi-k3",
      "kling-v3",
    ]);
    expect(picked.length).toBeLessThanOrEqual(ENTERPRISE_FALLBACK_ROW_MAX);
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

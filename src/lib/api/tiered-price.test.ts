import { describe, expect, it } from "bun:test";
import { computeLogPricing } from "@/components/pages/sidebar/logs/common/log-helpers";
import { blendedPrice } from "@/lib/ai/chat/best-deal";
import {
  formatPublicModelPricing,
  getPublicModelPricing,
} from "@/lib/seo/structured-data";
import { estimateStudioCost } from "@/lib/studio/studio-params";
import type { PricingCatalogModel } from "@/openapi";
import { sortModels } from "./model-sort";
import {
  isUsageTiered,
  modelCost,
  normalizeModelPublicPricing,
  parsePricingData,
  resolveModelPricing,
} from "./pricing";

// input_price / output_price are the stale ratio numbers the gateway sends.
const row = (over: object = {}) =>
  ({
    model_name: "tiered",
    vendor: "OpenAI",
    vendor_id: 1,
    type: "text",
    tags: [],
    chat: true,
    online: true,
    release_ts: 0,
    is_free: false,
    is_fixed_price: false,
    fixed_price: 0,
    input_price: 0.69,
    output_price: 4.14,
    original_input_price: 1,
    supported_endpoint_types: ["openai"],
    ...over,
  }) as PricingCatalogModel;

const TIERS = [
  {
    label: "standard",
    max_len: 272000,
    time_based: false,
    standard: true,
    rates: { input: 0.2, output: 1.2, cache_read: 0.02 },
  },
  {
    label: "long_context",
    min_len: 272000,
    time_based: false,
    standard: false,
    rates: { input: 0.4, output: 1.8, cache_read: 0.04 },
  },
];
const OFFER = {
  tier: "relay",
  ratio: 0.69,
  unit: "usd_per_million_tokens",
  rates: { input: 0.138, output: 0.828 },
};

describe("tiered billing prices", () => {
  it("quotes the public price, not the ratio price, everywhere", () => {
    const model = normalizeModelPublicPricing(
      row({ public_price: OFFER, public_tiers: TIERS }),
    );
    expect(model).toMatchObject({
      is_tiered: true,
      input_price: 0.138,
      output_price: 0.828,
      public_tiers: TIERS,
    });
    expect(model.original_input_price).toBeUndefined();
    expect(isUsageTiered(model)).toBe(false);
    expect(resolveModelPricing(model).input).toBe(0.138);
    expect(modelCost(model, 1e6, 1e6)).toBeCloseTo(0.966);
    expect(formatPublicModelPricing(model)).toBe(
      "$0.138 input / $0.828 output per 1M tokens (standard tier; other tiers on the model page)",
    );
  });

  it("quotes no number without a public price, on old and new gateways", () => {
    for (const model of [
      normalizeModelPublicPricing(row(), ["tiered"]),
      normalizeModelPublicPricing(row({ is_tiered: true })),
      normalizeModelPublicPricing(row({ public_tiers: TIERS })),
    ]) {
      expect(isUsageTiered(model)).toBe(true);
      expect(model.input_price + model.output_price).toBe(0);
      expect(resolveModelPricing(model).usageTiered).toBe(true);
      expect(modelCost(model, 10, 10)).toBeNull();
      expect(blendedPrice(model)).toBeNull();
      expect(estimateStudioCost(model).kind).toBe("tiered");
      expect(getPublicModelPricing(model).kind).toBe("variable");
    }
  });

  it("leaves other models alone and drops an unreadable tier table", () => {
    expect(normalizeModelPublicPricing(row(), ["other"])).toEqual(row());
    const broken = row({ public_tiers: [TIERS[0], { label: "x" }] });
    expect(normalizeModelPublicPricing(broken).public_tiers).toBeUndefined();
  });

  it("keeps tiers whose label is empty or repeated", () => {
    const tiers = TIERS.map((tier) => ({ ...tier, label: "" }));
    expect(
      normalizeModelPublicPricing(row({ public_tiers: tiers })).public_tiers,
    ).toEqual(tiers);
  });

  it("takes a discount only from the public price comparison", () => {
    const tier = (label: string, standard: boolean, input: number) => ({
      label,
      time_based: true,
      standard,
      rates: { input, output: input * 3 },
    });
    const peak = {
      ...OFFER,
      ratio: 0.92,
      rates: { input: 1.2144, output: 3.6432 },
    };
    const comparison = {
      kind: "provider_official",
      rates: { input: 1.32, output: 3.96 },
      source_url: "https://example.com/pricing",
      source_checked_at: "2026-12-24T00:00:00Z",
    };
    const resolve = (standard: boolean, public_price?: object) =>
      resolveModelPricing(
        normalizeModelPublicPricing(
          row({
            public_price,
            public_tiers: [
              tier("peak", standard, 1.32),
              tier("off_peak", false, 0.66),
            ],
          }),
        ),
      );
    expect(resolve(true, { ...peak, comparison })).toMatchObject({
      input: 1.2144,
      comparisonInput: 1.32,
      discountPct: 8,
    });
    for (const quoted of [resolve(true, peak), resolve(false)]) {
      expect(quoted.discountPct).toBe(0);
      expect(quoted.comparisonInput).toBeNull();
    }
  });

  it("reads tiered models from the billing mode", () => {
    const data = [
      { model_name: "a", billing_mode: "tiered_expr" },
      { model_name: "b" },
    ];
    expect(parsePricingData({ data }).tieredModels).toEqual(["a"]);
  });

  it("sorts a model with no single price last in both directions", () => {
    const models = [
      normalizeModelPublicPricing(row({ model_name: "a" }), ["a"]),
      normalizeModelPublicPricing(row({ model_name: "b", input_price: 1 })),
      normalizeModelPublicPricing(row({ model_name: "c", input_price: 2 })),
    ];
    const order = (key: "priceAsc" | "priceDesc") =>
      sortModels(models, (m) => m, [key], new Map())
        .map((m) => m.model_name)
        .join("");
    expect(order("priceAsc")).toBe("bca");
    expect(order("priceDesc")).toBe("cba");
  });

  it("prices a tiered log row by its matched tier", () => {
    const other = {
      billing_mode: "tiered_expr",
      model_ratio: 5,
      completion_ratio: 6,
      group_ratio: 0.69,
      matched_tier: "standard",
      expr_b64: btoa(
        'len <= 9 ? tier("standard", p * 0.2 + c * 1.2) : tier("long", p * 0.4 + c * 1.8)',
      ),
    };
    const pricing = computeLogPricing(other);
    expect(pricing?.effectiveInput).toBeCloseTo(0.138);
    expect(pricing?.effectiveOutput).toBeCloseTo(0.828);
    expect(computeLogPricing({ ...other, expr_b64: "" })).toBeNull();
  });
});

import { describe, expect, it } from "bun:test";
import {
  getAvailablePublicTiers,
  groupDisplayLabel,
  normalizeModelPublicPricing,
  parsePublicPriceOffer,
  resolveModelPricing,
  type ModelWithPublicPricing,
} from "./pricing";
import type { PricingCatalogModel } from "@/openapi";
import { sortModels } from "./model-sort";

function makeModel(
  overrides: Partial<ModelWithPublicPricing<PricingCatalogModel>> = {},
): ModelWithPublicPricing<PricingCatalogModel> {
  return {
    model_name: "claude-sonnet-4-5",
    vendor: "anthropic",
    vendor_id: 1,
    type: "text",
    chat: true,
    online: true,
    is_free: false,
    is_fixed_price: false,
    fixed_price: 0,
    input_price: 3.0,
    output_price: 15.0,
    original_input_price: null,
    original_output_price: null,
    original_fixed_price: null,
    release_ts: 1700000000000,
    supported_endpoint_types: ["anthropic", "openai"],
    tags: ["Text"],
    ...overrides,
  };
}

describe("public pricing contract adapter", () => {
  it("sorts the model catalog by the displayed tier price and discount", () => {
    const offer = (input: number, standard: number) => ({
      tier: "discount" as const,
      ratio: input / standard,
      unit: "usd_per_million_tokens" as const,
      rates: { input },
      comparison: {
        kind: "wanmo_standard" as const,
        rates: { input: standard },
      },
    });
    const a = makeModel({
      model_name: "a",
      input_price: 1,
      public_offers: [offer(10, 20)],
    });
    const b = makeModel({
      model_name: "b",
      input_price: 5,
      public_offers: [offer(2, 3)],
    });
    const models = [a, b];
    const ranks = new Map();
    expect(
      sortModels(models, (m) => m, ["priceAsc"], ranks, "discount"),
    ).toEqual([b, a]);
    expect(
      sortModels([b, a], (m) => m, ["discountDesc"], ranks, "discount"),
    ).toEqual([a, b]);
  });

  it("strips provider_official comparison when source_url or source_checked_at is missing", () => {
    const parsed = parsePublicPriceOffer({
      tier: "discount",
      ratio: 0.7,
      unit: "usd_per_million_tokens",
      rates: { input: 2.1, output: 10.5 },
      comparison: {
        kind: "provider_official",
        rates: { input: 3.0, output: 15.0 },
        source_url: "http://insecure.example.com",
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.comparison).toBeUndefined();
  });

  it("preserves provider_official comparison when verified https url and timestamp exist", () => {
    const parsed = parsePublicPriceOffer({
      tier: "discount",
      ratio: 0.7,
      unit: "usd_per_million_tokens",
      rates: { input: 2.1, output: 10.5, cache_read: 0.21 },
      training_policy: "no_training",
      comparison: {
        kind: "provider_official",
        rates: { input: 3.0, output: 15.0 },
        source_url: "https://docs.anthropic.com/pricing",
        source_checked_at: "2026-11-28T00:00:00Z",
      },
    });
    expect(parsed?.comparison?.kind).toBe("provider_official");
    expect(parsed?.comparison?.source_url).toBe(
      "https://docs.anthropic.com/pricing",
    );
    expect(parsed?.training_policy).toBe("no_training");
    expect(parsed?.rates.cache_read).toBe(0.21);
  });

  it("drops hidden/internal tiers and ends_at on non-temp tiers", () => {
    const normalized = normalizeModelPublicPricing(
      makeModel({
        public_offers: [
          {
            tier: "internal-vip" as never,
            ratio: 0.2,
            unit: "usd_per_million_tokens",
            rates: { input: 0.6, output: 3.0 },
          },
          {
            tier: "discount",
            ratio: 0.8,
            unit: "usd_per_million_tokens",
            rates: { input: 2.4, output: 12.0 },
            ends_at: "2026-12-31T00:00:00Z",
          },
          {
            tier: "temp",
            ratio: 0.5,
            unit: "usd_per_million_tokens",
            rates: { input: 1.5, output: 7.5 },
            ends_at: "2026-12-31T00:00:00Z",
          },
        ],
      }),
    );

    expect(normalized.public_offers?.map((o) => o.tier)).toEqual([
      "discount",
      "temp",
    ]);
    expect(normalized.public_offers?.[0]?.ends_at).toBeUndefined();
    expect(normalized.public_offers?.[1]?.ends_at).toBe("2026-12-31T00:00:00Z");
  });

  it("never computes 100% OFF discount on :free models", () => {
    const freeModel = makeModel({
      model_name: "deepseek-r1:free",
      is_free: true,
      input_price: 0,
      output_price: 0,
      original_input_price: 2.0,
      original_output_price: 8.0,
    });
    const resolved = resolveModelPricing(freeModel, "all");
    expect(resolved.isFree).toBe(true);
    expect(resolved.discountPct).toBe(0);
    expect(resolved.comparisonKind).toBeNull();
    expect(resolved.trainingPolicy).toBeNull();
    expect(resolved.cacheRead).toBeNull();
  });

  it("falls back to wanmo_standard on legacy models without fabricating official list or zero-train", () => {
    const legacy = makeModel({
      input_price: 1.5,
      output_price: 7.5,
      original_input_price: 3.0,
      original_output_price: 15.0,
    });
    const resolved = resolveModelPricing(legacy, "all");
    expect(resolved.comparisonKind).toBe("wanmo_standard");
    expect(resolved.discountPct).toBe(50);
    expect(resolved.cacheRead).toBeNull();
    expect(resolved.trainingPolicy).toBeNull();
    expect(resolved.hasExplicitOffers).toBe(false);
  });

  it("returns only whitelisted public tiers actually present in catalog offers", () => {
    const m = normalizeModelPublicPricing(
      makeModel({
        public_offers: [
          {
            tier: "default",
            ratio: 1,
            unit: "usd_per_million_tokens",
            rates: { input: 3, output: 15 },
          },
          {
            tier: "relay",
            ratio: 0.9,
            unit: "usd_per_million_tokens",
            rates: { input: 2.7, output: 13.5 },
          },
        ],
      }),
    );
    expect(getAvailablePublicTiers([m])).toEqual(["default", "relay"]);
  });
});

describe("groupDisplayLabel", () => {
  it("strips the trailing model name", () => {
    expect(groupDisplayLabel("openrouter-gpt-5", "gpt-5")).toBe("openrouter");
  });

  it("strips the internal ims-lane prefix and the model suffix", () => {
    expect(
      groupDisplayLabel("ims-lane-0a1b2c3d-openrouter-gpt-5", "gpt-5"),
    ).toBe("openrouter");
  });

  it("strips the ims-lane prefix when no model is given", () => {
    expect(groupDisplayLabel("ims-lane-0a1b2c3d-openrouter", null)).toBe(
      "openrouter",
    );
  });

  it("never falls back to the raw sync id when only the model remains", () => {
    expect(groupDisplayLabel("ims-lane-deadbeef-gpt-5", "gpt-5")).toBe("gpt-5");
  });

  it("leaves names that only resemble the prefix alone", () => {
    expect(groupDisplayLabel("ims-lane-xyz-openrouter", null)).toBe(
      "ims-lane-xyz-openrouter",
    );
    expect(groupDisplayLabel("default", "gpt-5")).toBe("default");
  });
});

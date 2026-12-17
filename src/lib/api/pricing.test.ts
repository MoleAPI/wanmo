import { describe, expect, it } from "bun:test";
import {
  formatClientRestrictionLabels,
  groupDisplayLabel,
  isVerifiedOfficialComparison,
  normalizeGroupClientRestrictions,
  normalizeModelPublicPricing,
  parsePricingData,
  parsePublicPriceOffer,
  pickGroupClientRestrictions,
  pickUsableGroup,
  resolveModelPricing,
  showFreeSurfaces,
  startingRatioValue,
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
  const official = (input: number, list: number) => ({
    kind: "provider_official" as const,
    rates: { input: list },
    source_url: "https://example.com/pricing",
    source_checked_at: "2026-11-28T00:00:00Z",
  });

  it("sorts by the single public price and by verified official discount only", () => {
    const a = makeModel({
      model_name: "a",
      input_price: 1,
      public_offers: [
        {
          tier: "default",
          ratio: 0.5,
          unit: "usd_per_million_tokens",
          rates: { input: 10 },
          comparison: official(10, 20),
        },
      ],
    });
    const b = makeModel({
      model_name: "b",
      input_price: 5,
      public_offers: [
        {
          tier: "default",
          ratio: 0.67,
          unit: "usd_per_million_tokens",
          rates: { input: 2 },
          comparison: official(2, 3),
        },
      ],
    });
    // A legacy row with a big internal original_* gap must not outrank them.
    const c = makeModel({
      model_name: "c",
      input_price: 3,
      original_input_price: 30,
    });
    const ranks = new Map();
    expect(sortModels([a, b], (m) => m, ["priceAsc"], ranks)).toEqual([b, a]);
    expect(sortModels([c, b, a], (m) => m, ["discountDesc"], ranks)).toEqual([
      a,
      b,
      c,
    ]);
  });

  it("never turns the gateway's wanmo_standard self-comparison into a discount", () => {
    const parsed = parsePublicPriceOffer({
      tier: "discount",
      ratio: 0.65,
      unit: "usd_per_million_tokens",
      rates: { input: 1.95, output: 9.75 },
      comparison: { kind: "wanmo_standard", rates: { input: 3, output: 15 } },
    });
    expect(parsed).not.toBeNull();
    expect(parsed?.comparison).toBeUndefined();

    const resolved = resolveModelPricing(
      makeModel({
        public_offers: [
          {
            tier: "discount",
            ratio: 0.65,
            unit: "usd_per_million_tokens",
            rates: { input: 1.95, output: 9.75 },
            comparison: {
              kind: "wanmo_standard" as never,
              rates: { input: 3, output: 15 },
            },
          },
        ],
      }),
    );
    expect(resolved.comparisonKind).toBeNull();
    expect(resolved.comparisonInput).toBeNull();
    expect(resolved.comparisonOutput).toBeNull();
    expect(resolved.discountPct).toBe(0);
  });

  it("shows one public price: public_price, else the cheapest offer", () => {
    const offers = [
      {
        tier: "default" as const,
        ratio: 1,
        unit: "usd_per_million_tokens" as const,
        rates: { input: 3, output: 15 },
      },
      {
        tier: "discount" as const,
        ratio: 0.65,
        unit: "usd_per_million_tokens" as const,
        rates: { input: 1.95, output: 9.75 },
      },
    ];
    expect(
      resolveModelPricing(makeModel({ public_offers: offers })).input,
    ).toBe(1.95);
    expect(
      resolveModelPricing(
        makeModel({ public_offers: offers, public_price: offers[0] }),
      ).input,
    ).toBe(3);
  });

  it("reports a provider_official saving with its verified source", () => {
    const resolved = resolveModelPricing(
      makeModel({
        public_offers: [
          {
            tier: "default",
            ratio: 0.7,
            unit: "usd_per_million_tokens",
            rates: { input: 2.1, output: 10.5 },
            comparison: {
              ...official(2.1, 3),
              rates: { input: 3, output: 15 },
            },
          },
        ],
      }),
    );
    expect(resolved.comparisonKind).toBe("provider_official");
    expect(resolved.comparisonSourceUrl).toBe("https://example.com/pricing");
    expect(resolved.discountPct).toBe(30);
    expect(
      isVerifiedOfficialComparison(
        resolved.comparisonKind,
        resolved.comparisonSourceUrl,
      ),
    ).toBe(true);
  });

  it("only treats a provider_official kind with an https source as verified", () => {
    expect(isVerifiedOfficialComparison(null, null)).toBe(false);
    expect(isVerifiedOfficialComparison("provider_official", null)).toBe(false);
    expect(
      isVerifiedOfficialComparison("provider_official", "http://x.example"),
    ).toBe(false);
    expect(
      isVerifiedOfficialComparison("provider_official", "https://x.example"),
    ).toBe(true);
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
    const resolved = resolveModelPricing(freeModel);
    expect(resolved.isFree).toBe(true);
    expect(resolved.discountPct).toBe(0);
    expect(resolved.comparisonKind).toBeNull();
    expect(resolved.trainingPolicy).toBeNull();
    expect(resolved.cacheRead).toBeNull();
  });

  it("legacy rows bill the catalog price with no comparison, whatever original_* says", () => {
    const legacy = makeModel({
      input_price: 1.5,
      output_price: 7.5,
      original_input_price: 3.0,
      original_output_price: 15.0,
    });
    const resolved = resolveModelPricing(legacy);
    expect(resolved.input).toBe(1.5);
    expect(resolved.output).toBe(7.5);
    expect(resolved.comparisonKind).toBeNull();
    expect(resolved.comparisonInput).toBeNull();
    expect(resolved.discountPct).toBe(0);
    expect(resolved.cacheRead).toBeNull();
    expect(resolved.trainingPolicy).toBeNull();
    expect(resolved.hasExplicitOffers).toBe(false);
  });
});

describe("showFreeSurfaces (empty :free guard)", () => {
  it("hides every :free surface when counts.free is 0 or unknown", () => {
    expect(showFreeSurfaces(0)).toBe(false);
    expect(showFreeSurfaces(undefined)).toBe(false);
    expect(showFreeSurfaces(null)).toBe(false);
    expect(showFreeSurfaces(Number.NaN)).toBe(false);
  });

  it("shows them once the catalog has at least one free model", () => {
    expect(showFreeSurfaces(1)).toBe(true);
    expect(showFreeSurfaces(130)).toBe(true);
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
  it("strips dotted and colon model slugs from v6 sanitized lane names", () => {
    expect(groupDisplayLabel("s01-g1-gpt-5", "gpt-5")).toBe("s01-g1");
    expect(
      groupDisplayLabel("s01-g1-claude-sonnet-4-5", "claude-sonnet-4.5"),
    ).toBe("s01-g1");
    expect(groupDisplayLabel("s02-g1-gpt-5-free", "gpt-5:free")).toBe("s02-g1");
  });

  it("strips flat random short codes and optional 8-hex hash suffixes", () => {
    expect(groupDisplayLabel("k4m9-gpt-5.4", "gpt-5.4")).toBe("k4m9");
    expect(
      groupDisplayLabel("p7x2-gemini-4-hydrogen", "gemini-4-hydrogen"),
    ).toBe("p7x2");
    expect(
      groupDisplayLabel("m3n8-openai-gpt-5-1a2b3c4d", "openai/gpt-5"),
    ).toBe("m3n8");
    expect(
      groupDisplayLabel(
        "s01-g4-gemini-4-hydrogen-b5f21e2a",
        "gemini-4-hydrogen",
      ),
    ).toBe("s01-g4");
    expect(
      groupDisplayLabel("s01-g1-claude-opus-4-8-47a46a22", "claude-opus-4.8"),
    ).toBe("s01-g1");
    expect(
      groupDisplayLabel("s01-g1-claude-opus-4-8-47a46a22", "claude-opus-4-8"),
    ).toBe("s01-g1");
    expect(groupDisplayLabel("r05-gpt-5-1a2b3c4d", "gpt-5")).toBe("r05");
    expect(
      groupDisplayLabel("s02-g1-gpt-5-free-a1b2c3d4", "gpt-5:free"),
    ).toBe("s02-g1");
  });

  it("formats semantic tier labels from usable_group descriptions", () => {
    const usableGroup = {
      "k4m9-gemini-4-hydrogen": "gemini-4-hydrogen via Eco (k4m9)",
      "m3n8-gemini-4-hydrogen": "gemini-4-hydrogen via Balanced (m3n8)",
      "p7x2-gemini-4-hydrogen": "gemini-4-hydrogen via Stable (p7x2)",
      "q8r4-gemini-4-hydrogen": "gemini-4-hydrogen via q8r4",
      "official-v3n8-gemini-4-hydrogen":
        "gemini-4-hydrogen via Official (v3n8)",
    };
    const siblings = Object.keys(usableGroup);

    expect(
      groupDisplayLabel("k4m9-gemini-4-hydrogen", "gemini-4-hydrogen", {
        usableGroup,
        siblingGroups: siblings,
      }),
    ).toBe("Eco · k4m9");
    expect(
      groupDisplayLabel("m3n8-gemini-4-hydrogen", "gemini-4-hydrogen", {
        usableGroup,
        siblingGroups: siblings,
      }),
    ).toBe("Balanced · m3n8");
    expect(
      groupDisplayLabel("p7x2-gemini-4-hydrogen", "gemini-4-hydrogen", {
        usableGroup,
        siblingGroups: siblings,
      }),
    ).toBe("Stable · p7x2");
    expect(
      groupDisplayLabel("q8r4-gemini-4-hydrogen", "gemini-4-hydrogen", {
        usableGroup,
        siblingGroups: siblings,
      }),
    ).toBe("q8r4");
    expect(
      groupDisplayLabel(
        "official-v3n8-gemini-4-hydrogen",
        "gemini-4-hydrogen",
        { usableGroup, siblingGroups: siblings },
      ),
    ).toBe("Official");
  });

  it("disambiguates multiple Official lanes per model and keeps legacy oNN compatibility", () => {
    const usableGroup = {
      "k4m9-gpt-5.4": "gpt-5.4 via Eco (k4m9)",
      "official-v3n8-gpt-5.4": "gpt-5.4 via Official (v3n8)",
      "official-b9q4-gpt-5.4": "gpt-5.4 via Official (b9q4)",
    };
    const multiOfficial = Object.keys(usableGroup);

    expect(
      groupDisplayLabel("official-v3n8-gpt-5.4", "gpt-5.4", {
        usableGroup,
        siblingGroups: multiOfficial,
      }),
    ).toBe("Official · v3n8");
    expect(
      groupDisplayLabel("official-b9q4-gpt-5.4", "gpt-5.4", {
        usableGroup,
        siblingGroups: multiOfficial,
      }),
    ).toBe("Official · b9q4");

    // Fallback without usableGroup: official-<code4> and legacy oNN
    expect(groupDisplayLabel("official-v3n8-gpt-5.4", "gpt-5.4")).toBe(
      "Official",
    );
    expect(groupDisplayLabel("o07-gpt-5-1a2b3c4d", "gpt-5")).toBe("Official");
    expect(
      groupDisplayLabel("o07-gpt-5-1a2b3c4d", "gpt-5", {
        siblingGroups: ["o07-gpt-5-1a2b3c4d", "o08-gpt-5-1a2b3c4d"],
      }),
    ).toBe("Official · o07");
  });
});

describe("parsePricingData & pickUsableGroup", () => {
  it("extracts usable_group entries from /api/pricing payloads and scopes them per model", () => {
    const parsed = parsePricingData({
      success: true,
      usable_group: {
        "k4m9-gpt-5.4": " gpt-5.4 via Eco (k4m9) ",
        "official-v3n8-gpt-5.4": "gpt-5.4 via Official (v3n8)",
        "empty-val": "   ",
        "bad-val": 123,
      },
    });
    expect(parsed.usableGroup).toEqual({
      "k4m9-gpt-5.4": "gpt-5.4 via Eco (k4m9)",
      "official-v3n8-gpt-5.4": "gpt-5.4 via Official (v3n8)",
    });
    expect(pickUsableGroup(parsed.usableGroup, ["k4m9-gpt-5.4", "missing"])).toEqual({
      "k4m9-gpt-5.4": "gpt-5.4 via Eco (k4m9)",
    });
    expect(parsePricingData(null)).toEqual({});
    expect(parsePricingData({ usable_group: [] })).toEqual({});
  });
});

describe("startingRatioValue (v6 per_model_lane lowest-rate cue)", () => {
  it("shows starting ratio for multi-lane or discounted models only", () => {
    expect(startingRatioValue(0.35, 3, false)).toBe("0.35");
    expect(startingRatioValue(0.35, 1, false)).toBe("0.35");
    expect(startingRatioValue(1, 2, false)).toBe("1.00");
    expect(startingRatioValue(1, 1, false)).toBeNull();
    expect(startingRatioValue(0.35, 3, true)).toBeNull();
    expect(startingRatioValue(null, 3, false)).toBeNull();
  });
});

describe("group_client_restrictions parsing, merging, and fallback", () => {
  it("formats official client presets and merges codex_cli + codex_ide into Codex", () => {
    expect(formatClientRestrictionLabels(["claude_code"])).toEqual([
      "Claude Code",
    ]);
    expect(formatClientRestrictionLabels(["codex_cli"])).toEqual(["Codex CLI"]);
    expect(formatClientRestrictionLabels(["codex_ide"])).toEqual(["Codex IDE"]);
    expect(formatClientRestrictionLabels(["codex_cli", "codex_ide"])).toEqual([
      "Codex",
    ]);
    expect(
      formatClientRestrictionLabels(["codex", "codex_cli", "claude_code"]),
    ).toEqual(["Codex", "Claude Code"]);
    expect(
      formatClientRestrictionLabels([" GEMINI_CLI ", "gemini_cli"]),
    ).toEqual(["Gemini CLI"]);
    expect(formatClientRestrictionLabels([])).toEqual([]);
    expect(formatClientRestrictionLabels(undefined)).toEqual([]);
  });

  it("parses group_client_restrictions from /api/pricing and /api/pricing/catalog and scopes per model", () => {
    const parsed = parsePricingData({
      usable_group: {
        "zm2z-claude-sonnet-4-6": "claude-sonnet-4-6 via Eco (zm2z)",
      },
      group_client_restrictions: {
        "zm2z-claude-sonnet-4-6": {
          allowed_clients: ["Claude_Code", "claude_code"],
          require_stream: true,
        },
        "k4m9-gpt-5": {
          allowed_clients: ["codex_cli", "codex_ide"],
          require_stream: false,
        },
        "empty-lane": {
          allowed_clients: [],
          require_stream: true,
        },
        "malformed-lane": null,
      },
    });

    expect(parsed.groupClientRestrictions).toEqual({
      "zm2z-claude-sonnet-4-6": {
        allowed_clients: ["claude_code"],
        require_stream: true,
      },
      "k4m9-gpt-5": {
        allowed_clients: ["codex_cli", "codex_ide"],
      },
    });

    expect(
      pickGroupClientRestrictions(parsed.groupClientRestrictions, [
        "zm2z-claude-sonnet-4-6",
        "missing-lane",
      ]),
    ).toEqual({
      "zm2z-claude-sonnet-4-6": {
        allowed_clients: ["claude_code"],
        require_stream: true,
      },
    });
  });

  it("degrades safely to empty when group_client_restrictions is missing or invalid", () => {
    expect(parsePricingData({})).toEqual({});
    expect(parsePricingData(null)).toEqual({});
    expect(parsePricingData({ group_client_restrictions: [] })).toEqual({});
    expect(normalizeGroupClientRestrictions(undefined)).toEqual({});
    expect(
      normalizeGroupClientRestrictions({
        bad: { allowed_clients: [123, ""] },
      }),
    ).toEqual({});
    expect(pickGroupClientRestrictions(undefined, ["any"])).toEqual({});
  });
});

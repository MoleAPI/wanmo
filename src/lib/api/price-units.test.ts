import { describe, expect, it } from "bun:test";
import { priceSummary } from "@/components/pages/navbar/models/detail/seo/model-seo";
import { PRICE_UNIT_LABEL } from "@/components/pages/navbar/models/browse/multimodal-model-card";
import messages from "../../../public/i18n/en.json";
import zh from "../../../public/i18n/zh-CN.json";
import { createTranslator } from "next-intl";
import type { PricingCatalogModel } from "@/openapi";
import {
  billingMethod,
  compactUnitPrice,
  fmtFixedPrice,
  fmtUnit,
  inputPriceUnit,
  outputPriceUnit,
} from "./model-modality";
import { cardPrice } from "./multimodal-cover";
import { resolveModelPricing } from "./pricing";

// P0-2: no price anywhere renders as a bare, unitless "$0.26".
const BARE = /^\$\d+(\.\d+)?$/;

function model(over: Partial<PricingCatalogModel>): PricingCatalogModel {
  return {
    chat: false,
    fixed_price: 0,
    input_price: 0,
    is_fixed_price: false,
    is_free: false,
    model_name: "x",
    online: true,
    output_price: 0,
    release_ts: 0,
    supported_endpoint_types: [],
    tags: [],
    type: "text",
    vendor: "OpenAI",
    vendor_id: 1,
    metadata: { releaseTs: 0 },
    ...over,
  };
}

const CASES = {
  text: model({ model_name: "gpt-5", input_price: 1.25, output_price: 10 }),
  imageFixed: model({
    model_name: "gpt-image-2",
    type: "image",
    is_fixed_price: true,
    fixed_price: 0.04,
  }),
  imageTokens: model({
    model_name: "gemini-2.5-flash-image",
    type: "image",
    input_price: 0.3,
    output_price: 30,
  }),
  videoFixed: model({
    model_name: "veo-3",
    type: "video",
    is_fixed_price: true,
    fixed_price: 0.26,
  }),
  audioFixed: model({
    model_name: "tts-1",
    type: "audio",
    is_fixed_price: true,
    fixed_price: 0.1,
  }),
  audioTokens: model({
    model_name: "gpt-4o-audio",
    type: "audio",
    input_price: 2.5,
    output_price: 10,
  }),
};

describe("explicit price units (P0-2)", () => {
  it("fmtUnit never returns a bare price", () => {
    expect(fmtUnit(0.26, "perM")).toBe("$0.26/M");
    expect(fmtUnit(0.26, "perM", true)).toBe("$0.26/call");
    expect(fmtUnit(0.04, "perImage", true)).toBe("$0.04/img");
    expect(fmtUnit(0.26, "perSecond", true)).toBe("$0.26/s");
  });

  for (const [name, m] of Object.entries(CASES))
    it(`${name}: every table / list / summary price carries a unit`, () => {
      const r = resolveModelPricing(m);
      const modality = m.type === "text" ? "text" : m.type;
      const fixed = m.is_fixed_price;
      const outputs = [
        fmtUnit(
          fixed ? r.fixed : r.input,
          inputPriceUnit(modality, fixed),
          fixed,
        ),
        fmtUnit(
          fixed ? r.fixed : r.output,
          outputPriceUnit(modality, fixed),
          fixed,
        ),
        priceSummary(m),
      ].filter((s) => s !== "-");
      expect(outputs.length).toBeGreaterThan(0);
      for (const s of outputs) expect(s).not.toMatch(BARE);
    });

  it("fixed prices name their unit by modality", () => {
    expect(fmtFixedPrice(0.04, CASES.imageFixed)).toBe("$0.04/img");
    expect(fmtFixedPrice(0.26, CASES.videoFixed)).toBe("$0.26/s");
    expect(fmtFixedPrice(0.1, CASES.audioFixed)).toBe("$0.10/call");
    expect(priceSummary(CASES.videoFixed)).toBe("$0.26/s");
  });

  it("multimodal cards always quote a non-empty localized unit", () => {
    const en = createTranslator({ locale: "en", messages });
    const zhT = createTranslator({ locale: "zh-CN", messages: zh });
    const expected: [PricingCatalogModel, string, string][] = [
      [CASES.imageFixed, "fixed", "image"],
      [CASES.imageTokens, "tokens", "million"],
      [CASES.videoFixed, "fixed", "second"],
      [CASES.audioFixed, "fixed", "request"],
      [CASES.audioTokens, "tokens", "million"],
      [CASES.text, "tokens", "million"],
    ];
    for (const [m, kind, unit] of expected) {
      const price = cardPrice(m, resolveModelPricing(m));
      expect(price.kind).toBe(kind);
      expect(price.unit).toBe(unit);
      for (const t of [en, zhT]) {
        const label = t(PRICE_UNIT_LABEL[price.unit]);
        expect(label.trim().length).toBeGreaterThan(1);
        expect(label).toMatch(/[/／]/);
      }
    }
    expect(en(PRICE_UNIT_LABEL.image)).toBe("/ image");
    expect(en(PRICE_UNIT_LABEL.second)).toBe("/ second");
    expect(zhT(PRICE_UNIT_LABEL.image)).toBe("／ 张");
  });

  it("a verified official price is the only strikethrough on a card", () => {
    const price = cardPrice(CASES.imageFixed, {
      ...resolveModelPricing(CASES.imageFixed),
      comparisonKind: "provider_official",
      comparisonFixed: 0.05,
      comparisonSourceUrl: "https://openai.com/api/pricing",
    });
    expect(price).toEqual({
      kind: "fixed",
      value: 0.04,
      official: 0.05,
      unit: "image",
    });
    const unverified = cardPrice(CASES.imageFixed, {
      ...resolveModelPricing(CASES.imageFixed),
      comparisonKind: "provider_official",
      comparisonFixed: 0.05,
      comparisonSourceUrl: null,
    });
    expect(unverified.kind === "fixed" && unverified.official).toBeNull();
  });

  it("the model page names how an image call is billed", () => {
    const en = createTranslator({ locale: "en", messages });
    expect(billingMethod(CASES.imageFixed)).toBe("image");
    expect(billingMethod(CASES.imageTokens)).toBe("tokens_image");
    expect(billingMethod(CASES.videoFixed)).toBe("second");
    expect(billingMethod(CASES.audioFixed)).toBe("request");
    expect(billingMethod(CASES.audioTokens)).toBe("tokens_audio");
    expect(billingMethod(CASES.text)).toBe("tokens");
    expect(
      en("MODEL_PAGE.BILLING_METHOD", { method: "tokens_image" }),
    ).toContain("output tokens");
    expect(en("MODEL_PAGE.BILLING_METHOD", { method: "image" })).toBe(
      "Fixed price per generated image",
    );
  });
});

describe("compactUnitPrice (home ModelTicker)", () => {
  it("always carries a unit, never a bare price", () => {
    expect(compactUnitPrice(CASES.text)).toBe("$1.25 / $10 /M");
    expect(compactUnitPrice(CASES.imageFixed)).toBe("$0.04/img");
    expect(compactUnitPrice(CASES.videoFixed)).toBe("$0.26/s");
    expect(compactUnitPrice(CASES.audioFixed)).toBe("$0.10/call");
    for (const m of Object.values(CASES))
      expect(compactUnitPrice(m)).not.toMatch(BARE);
  });

  it("a free model reads $0 with its unit", () => {
    expect(compactUnitPrice(model({ is_free: true }))).toBe("$0/M");
    expect(compactUnitPrice({ ...CASES.imageFixed, is_free: true })).toBe(
      "$0/img",
    );
  });

  it("an unpriced row is a dash, so the ticker drops it", () => {
    expect(compactUnitPrice(model({}))).toBe("-");
    expect(compactUnitPrice(model({ is_fixed_price: true }))).toBe("-");
  });
});

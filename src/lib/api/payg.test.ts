import { describe, expect, it } from "bun:test";
import {
  PAYG_PRESET_AMOUNTS,
  paygMode,
  paygReferenceAmounts,
  paygBonusRate,
  partnerInvoiceEstimate,
  supportsPartnerPayments,
  isPartnerMethod,
} from "./payg";

describe("paygReferenceAmounts", () => {
  it("falls back to $5 / $10 / $20 / $50 / $100 with no configured amounts", () => {
    expect(PAYG_PRESET_AMOUNTS).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts(null)).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts(undefined)).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts([])).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 3000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts([0, -5, Number.NaN])).toEqual([
      ...PAYG_PRESET_AMOUNTS,
    ]);
  });

  it("respects the gateway's amount_options, sorted and de-duplicated", () => {
    expect(paygReferenceAmounts([50, 10, 10, 25])).toEqual([10, 25, 50]);
  });
});

describe("paygMode", () => {
  it("checkout while a rail can charge", () => {
    expect(paygMode({ liveOptions: 3, customField: false })).toBe("checkout");
    expect(paygMode({ liveOptions: 0, customField: true })).toBe("checkout");
  });

  it("reference with zero payment rails, never hidden", () => {
    expect(paygMode({ liveOptions: 0, customField: false })).toBe("reference");
  });
});

describe("partner payment choices and estimates", () => {
  it("requires Chinese for partner payments", () => {
    expect(["zh-CN", "zh-TW", "en", "de"].map(supportsPartnerPayments)).toEqual(
      [true, true, false, false],
    );
    expect(isPartnerMethod("alipay")).toBe(true);
    expect(isPartnerMethod("wechat")).toBe(true);
    expect(isPartnerMethod("card")).toBe(false);
  });
  it("adds the invoice fee only when requested, waiving it at the verified threshold", () => {
    expect(partnerInvoiceEstimate(1000, false, false)).toEqual({
      waived: false,
      serviceFee: 0,
      total: 1000,
    });
    expect(partnerInvoiceEstimate(1000, true, false)).toEqual({
      waived: false,
      serviceFee: 50,
      total: 1050,
    });
    expect(partnerInvoiceEstimate(999, true, true).serviceFee).toBe(49.95);
    expect(partnerInvoiceEstimate(1000, true, true)).toEqual({
      waived: true,
      serviceFee: 0,
      total: 1000,
    });
    expect(partnerInvoiceEstimate(500, true, true, 0.08, 500).waived).toBe(
      true,
    );
    expect(partnerInvoiceEstimate(25, true, false, 0.03).total).toBe(25.75);
  });
  it("uses the highest eligible positive bonus tier and tolerates older gateways", () => {
    const tiers = { "1000": 0.03, "10000": 0.05 };
    expect(
      [5, 999, 1000, 2000, 3000, 5000, 10000].map((a) => paygBonusRate(a, tiers)),
    ).toEqual([0, 0, 0.03, 0.03, 0.03, 0.03, 0.05]);
    expect(paygBonusRate(1000)).toBe(0);
    expect(paygBonusRate(1000, null)).toBe(0);
    expect(
      paygBonusRate(1000, {
        "": 1,
        invalid: 1,
        "0x100": 1,
        "-1": 1,
        "100": -1,
        "200": Infinity,
        "300": NaN,
      }),
    ).toBe(0);
    expect(paygBonusRate(NaN, tiers)).toBe(0);
    expect(paygReferenceAmounts([5, 10, 10000, 10001, 2.5], 10)).toEqual([
      10, 10000,
    ]);
  });
});

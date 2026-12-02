import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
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
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts(null)).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts(undefined)).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000,
    ]);
    expect(paygReferenceAmounts([])).toEqual([
      5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000,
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

describe("/pricing renders pay-as-you-go permanently", () => {
  const source = readFileSync(
    join(import.meta.dir, "../../components/pages/navbar/pricing/pricing.tsx"),
    "utf8",
  );

  it("the block is not gated on enabled payment methods", () => {
    expect(source).not.toContain("showTopUp");
    expect(source).toMatch(/const topUpBlock = \(/);
  });

  it("both the plans and the no-plans layouts include it", () => {
    expect(source.match(/\{topUpBlock\}/g)?.length ?? 0).toBeGreaterThanOrEqual(
      1,
    );
    expect(source).toMatch(/\) : \(\s*topUpBlock\s*\)/);
  });

  // The PAYG card's two branches: checkout while a rail can charge, preview
  // otherwise.
  const start = source.indexOf("{paygLive ? (");
  const split = source.indexOf(") : (", start);
  const live = source.slice(start, split);
  const preview = source.slice(split, source.indexOf("</section>", split));

  it("reference mode is an honest preview: notice, read-only tiers, disabled button", () => {
    expect(preview).toContain('"PRICING.TOPUP.PREVIEW_NOTICE"');
    expect(preview).toContain('"PRICING.TOPUP.OPENING_SOON"');
    expect(preview).toMatch(/disabled\s+aria-disabled="true"/);
    // No fake checkout path while no rail can charge.
    expect(preview).not.toContain("redirectToLogin");
    expect(preview).not.toContain('href="/billing"');
    expect(preview).not.toContain('role="radio"');
    expect(preview).not.toContain("onClick");
    expect(source).not.toContain('"PRICING.TOPUP.SIGN_IN"');
    expect(source).not.toContain('"PRICING.TOPUP.GO_BILLING"');
    for (const key of ["POINT_NEVER_EXPIRE", "POINT_USAGE", "POINT_NO_FEE"])
      expect(source).toContain(`"PRICING.TOPUP.${key}"`);
  });

  it("live mode keeps the real checkout button", () => {
    expect(live).toContain('"BILLING.TOPUP.PAY"');
    expect(live).toContain("onClick={paySelected}");
    expect(live).toContain("disabled={payDisabled}");
    expect(live).toContain('role="radio"');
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
      [5, 999, 1000, 2000, 5000, 10000].map((a) => paygBonusRate(a, tiers)),
    ).toEqual([0, 0, 0.03, 0.03, 0.03, 0.05]);
    expect(paygBonusRate(1000)).toBe(0);
    expect(paygBonusRate(1000, null)).toBe(0);
    expect(
      paygBonusRate(1000, {
        "": 1,
        invalid: 1,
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

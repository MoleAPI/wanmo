import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PAYG_PRESET_AMOUNTS, paygMode, paygReferenceAmounts } from "./payg";

describe("paygReferenceAmounts", () => {
  it("falls back to $5 / $10 / $20 / $50 / $100 with no configured amounts", () => {
    expect(PAYG_PRESET_AMOUNTS).toEqual([5, 10, 20, 50, 100]);
    expect(paygReferenceAmounts(null)).toEqual([5, 10, 20, 50, 100]);
    expect(paygReferenceAmounts(undefined)).toEqual([5, 10, 20, 50, 100]);
    expect(paygReferenceAmounts([])).toEqual([5, 10, 20, 50, 100]);
    expect(paygReferenceAmounts([0, -5, Number.NaN])).toEqual([
      5, 10, 20, 50, 100,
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

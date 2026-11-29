import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PAYG_PRESET_AMOUNTS,
  paygMode,
  paygReferenceAction,
  paygReferenceAmounts,
} from "./payg";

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

describe("paygReferenceAction", () => {
  it("signs in first, then goes to billing", () => {
    expect(paygReferenceAction(false)).toBe("login");
    expect(paygReferenceAction(true)).toBe("billing");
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

  it("reference mode has a working button and the opening-soon notice", () => {
    expect(source).toContain('"PRICING.TOPUP.SIGN_IN"');
    expect(source).toContain('"PRICING.TOPUP.GO_BILLING"');
    expect(source).toContain('href="/billing"');
    expect(source).toContain('"PRICING.TOPUP.SOON"');
    for (const key of ["POINT_NEVER_EXPIRE", "POINT_USAGE", "POINT_NO_FEE"])
      expect(source).toContain(`"PRICING.TOPUP.${key}"`);
  });
});

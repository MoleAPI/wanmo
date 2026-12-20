import { describe, expect, it } from "bun:test";
import type { SubscriptionPlan, SubscriptionPlanDTO } from "@/openapi";
import type { PublicPriceOffer } from "./pricing";
import {
  isAnnualPlan,
  isPlanTierKey,
  pickReferenceOffer,
  PLAN_TIER_ORDER,
  planCreditAnchors,
  planCreditMultiplier,
  planDisplayName,
  planDurationMonths,
  planMonthlyCredit,
  planMonthlyPrice,
  planTokenEquivalence,
  PLAN_TIER_COPY,
  pricingPlans,
  resolvePlanTierKey,
  sharedResetPeriod,
  sortPlansByMonthlyPrice,
} from "./subscription";

const BASE_PLAN: SubscriptionPlan = {
  allow_balance_pay: true,
  allow_wallet_overflow: true,
  created_at: 0,
  creem_product_id: "",
  currency: "USD",
  custom_seconds: 0,
  downgrade_group: "",
  duration_unit: "month",
  duration_value: 1,
  enabled: true,
  free_rate_limit_window_pct: 100,
  id: 1,
  max_purchase_per_user: 0,
  nowpayments_plan_id: "",
  price_amount: 59,
  quota_reset_custom_seconds: 0,
  quota_reset_period: "weekly",
  sort_order: 20,
  stripe_price_id: "",
  subtitle: "",
  title: "Pro",
  total_amount: 11_000_000,
  updated_at: 0,
  upgrade_group: "",
  waffo_pancake_product_id: "",
};

function dto(
  plan: Partial<SubscriptionPlan> & Record<string, unknown> = {},
  extra: Partial<Omit<SubscriptionPlanDTO, "plan">> = {},
): SubscriptionPlanDTO {
  return {
    plan: { ...BASE_PLAN, ...plan },
    estimated_total_usd: 88,
    quota_per_reset_usd: 22,
    ...extra,
  };
}

function offer(partial: Partial<PublicPriceOffer> = {}): PublicPriceOffer {
  return {
    tier: "discount",
    ratio: 0.5,
    unit: "usd_per_million_tokens",
    rates: { input: 3, output: 15 },
    ...partial,
  };
}

describe("plan tier keys", () => {
  it("orders the tiers cheapest first", () => {
    expect(PLAN_TIER_ORDER).toEqual(["starter", "pro", "team"]);
  });

  it("accepts only the three published keys", () => {
    expect(isPlanTierKey("pro")).toBe(true);
    expect(isPlanTierKey("")).toBe(false);
    expect(isPlanTierKey("enterprise")).toBe(false);
    expect(isPlanTierKey(undefined)).toBe(false);
    expect(isPlanTierKey(2)).toBe(false);
  });
});

describe("resolvePlanTierKey", () => {
  it("prefers a valid tier_key on the row over the index", () => {
    expect(resolvePlanTierKey(dto({ tier_key: "team" }), 0)).toBe("team");
  });

  it("falls back to the index when the gateway predates tier_key", () => {
    expect(resolvePlanTierKey(dto(), 0)).toBe("starter");
    expect(resolvePlanTierKey(dto(), 1)).toBe("pro");
    expect(resolvePlanTierKey(dto(), 2)).toBe("team");
  });

  it("falls back to the index for an empty or unknown tier_key", () => {
    expect(resolvePlanTierKey(dto({ tier_key: "" }), 1)).toBe("pro");
    expect(resolvePlanTierKey(dto({ tier_key: "gold" }), 2)).toBe("team");
  });

  it("returns null past the last tier", () => {
    expect(resolvePlanTierKey(dto(), 3)).toBeNull();
    expect(resolvePlanTierKey(dto(), -1)).toBeNull();
  });
});

describe("plan duration and per-month figures", () => {
  it("counts months for monthly and yearly rows", () => {
    expect(planDurationMonths(dto())).toBe(1);
    expect(
      planDurationMonths(dto({ duration_unit: "year", duration_value: 1 })),
    ).toBe(12);
    expect(
      planDurationMonths(dto({ duration_unit: "month", duration_value: 3 })),
    ).toBe(3);
  });

  it("has no month equivalent for day, custom or zero-length rows", () => {
    expect(planDurationMonths(dto({ duration_unit: "day" }))).toBeNull();
    expect(planDurationMonths(dto({ duration_unit: "custom" }))).toBeNull();
    expect(planDurationMonths(dto({ duration_value: 0 }))).toBeNull();
  });

  it("flags annual rows by duration unit", () => {
    expect(isAnnualPlan(dto())).toBe(false);
    expect(isAnnualPlan(dto({ duration_unit: "year" }))).toBe(true);
  });

  it("spreads a yearly price and credit over twelve months", () => {
    const annual = dto(
      { duration_unit: "year", price_amount: 2490 },
      { estimated_total_usd: 3900 },
    );
    expect(planMonthlyPrice(annual)).toBeCloseTo(207.5);
    expect(planMonthlyCredit(annual)).toBeCloseTo(325);
  });

  it("returns null instead of a zero price or credit", () => {
    expect(planMonthlyPrice(dto({ price_amount: 0 }))).toBeNull();
    expect(planMonthlyCredit(dto({}, { estimated_total_usd: 0 }))).toBeNull();
  });
});

describe("planCreditMultiplier", () => {
  it("divides estimated credit by price", () => {
    expect(planCreditMultiplier(dto())).toBeCloseTo(88 / 59);
    expect(
      planCreditMultiplier(
        dto({ price_amount: 19 }, { estimated_total_usd: 24 }),
      ),
    ).toBeCloseTo(1.263, 3);
  });

  it("keeps the same multiplier for an annual row at the same ratio", () => {
    const annual = dto(
      { duration_unit: "year", price_amount: 2490 },
      { estimated_total_usd: 3900 },
    );
    expect(planCreditMultiplier(annual)).toBeCloseTo(1.566, 3);
  });

  it("never invents a ratio for a free or empty plan", () => {
    expect(planCreditMultiplier(dto({ price_amount: 0 }))).toBeNull();
    expect(
      planCreditMultiplier(dto({}, { estimated_total_usd: 0 })),
    ).toBeNull();
    expect(planCreditMultiplier(dto({ price_amount: Number.NaN }))).toBeNull();
  });
});

describe("planTokenEquivalence", () => {
  it("buys credit / input rate million tokens", () => {
    expect(
      planTokenEquivalence(dto({}, { estimated_total_usd: 24 }), offer()),
    ).toBe(8_000_000);
  });

  it("uses one month of credit for a yearly row", () => {
    const annual = dto(
      { duration_unit: "year", price_amount: 2490 },
      { estimated_total_usd: 3900 },
    );
    expect(
      planTokenEquivalence(annual, offer({ rates: { input: 3.25 } })),
    ).toBe(100_000_000);
  });

  it("hides the line without a usable per-token offer", () => {
    expect(planTokenEquivalence(dto(), null)).toBeNull();
    expect(planTokenEquivalence(dto(), undefined)).toBeNull();
    expect(
      planTokenEquivalence(dto(), offer({ unit: "usd_per_call" })),
    ).toBeNull();
    expect(planTokenEquivalence(dto(), offer({ rates: {} }))).toBeNull();
    expect(
      planTokenEquivalence(dto(), offer({ rates: { input: 0 } })),
    ).toBeNull();
    expect(
      planTokenEquivalence(dto({}, { estimated_total_usd: 0 }), offer()),
    ).toBeNull();
  });
});

describe("pricingPlans", () => {
  const monthly = dto({ id: 1, tier_key: "starter" });
  const annual = dto({ id: 2, duration_unit: "year", tier_key: "pro" });
  it("keeps annual-only tiers visible without offering monthly checkout under year", () => {
    const plans = [monthly, annual];
    expect(pricingPlans(plans, "month").entries.map((e) => e.plan)).toEqual([
      monthly,
    ]);
    expect(pricingPlans(plans, "year").entries.map((e) => e.plan)).toEqual([
      annual,
    ]);
  });
  it("shows the only available interval without a switch", () => {
    expect(pricingPlans([annual], "month")).toEqual({
      entries: [{ plan: annual, tier: "pro" }],
      hasAnnual: false,
    });
    expect(pricingPlans([monthly], "year").entries[0]?.plan).toEqual(monthly);
  });
});

describe("sortPlansByMonthlyPrice", () => {
  it("orders by monthly list price and keeps ties stable", () => {
    const team = dto({ id: 3, price_amount: 249 });
    const starter = dto({ id: 1, price_amount: 19 });
    const pro = dto({ id: 2, price_amount: 59 });
    const proTwin = dto({ id: 4, price_amount: 59 });
    expect(
      sortPlansByMonthlyPrice([team, pro, starter, proTwin]).map(
        (p) => p.plan.id,
      ),
    ).toEqual([1, 2, 4, 3]);
  });

  it("compares a yearly row by its per-month price", () => {
    const monthly = dto({ id: 1, price_amount: 249 });
    const annual = dto({ id: 2, duration_unit: "year", price_amount: 2490 });
    expect(
      sortPlansByMonthlyPrice([monthly, annual]).map((p) => p.plan.id),
    ).toEqual([2, 1]);
  });

  it("puts rows without a month equivalent last", () => {
    const daily = dto({ id: 9, duration_unit: "day", price_amount: 1 });
    const pro = dto({ id: 2 });
    expect(sortPlansByMonthlyPrice([daily, pro]).map((p) => p.plan.id)).toEqual(
      [2, 9],
    );
  });
});

describe("pickReferenceOffer", () => {
  const model = (
    name: string,
    extra: Record<string, unknown> = {},
  ): Parameters<typeof pickReferenceOffer>[0][number] => ({
    model_name: name,
    release_ts: 1,
    is_free: false,
    is_fixed_price: false,
    input_price: 3,
    output_price: 15,
    fixed_price: 0,
    original_input_price: null,
    original_output_price: null,
    original_fixed_price: null,
    type: "text",
    ...extra,
  });

  it("returns null when no model publishes a per-token offer", () => {
    expect(pickReferenceOffer([model("a")])).toBeNull();
    expect(pickReferenceOffer([])).toBeNull();
  });

  it("skips free, media and per-call offers", () => {
    const free = model("free", {
      is_free: true,
      public_offers: [offer()],
    });
    const image = model("image", {
      type: "image",
      public_offers: [offer()],
    });
    const perCall = model("call", {
      public_offers: [offer({ unit: "usd_per_call", rates: { fixed: 1 } })],
    });
    expect(pickReferenceOffer([free, image, perCall])).toBeNull();
  });

  it("prefers the newest model", () => {
    const old = model("old", { release_ts: 1, public_offers: [offer()] });
    const fresh = model("fresh", { release_ts: 9, public_offers: [offer()] });
    expect(pickReferenceOffer([old, fresh])?.model.model_name).toBe("fresh");
  });

  it("quotes the single public price: the cheapest offer without public_price", () => {
    const m = model("m", {
      public_offers: [
        offer({ tier: "default", ratio: 1, rates: { input: 6 } }),
        offer({ tier: "discount", ratio: 0.5, rates: { input: 3 } }),
      ],
    });
    expect(pickReferenceOffer([m])?.offer.rates.input).toBe(3);
  });
});

// UnoRouter-aligned rows: weekly reset, no rollover, overflow to wallet.
// $20 -> $10/week, $50 -> $25/week, $100 -> $50/week (2x a month).
const UNO_TIERS = [
  { tier_key: "starter", title: "Starter", price: 20, week: 10 },
  { tier_key: "pro", title: "Pro", price: 50, week: 25 },
  { tier_key: "team", title: "Scale", price: 100, week: 50 },
] as const;
const unoRows = UNO_TIERS.map((row, i) =>
  dto(
    {
      id: i + 1,
      tier_key: row.tier_key,
      title: row.title,
      price_amount: row.price,
      quota_reset_period: "weekly",
      allow_wallet_overflow: true,
    },
    { estimated_total_usd: row.week * 4, quota_per_reset_usd: row.week },
  ),
);

describe("UnoRouter three-tier alignment", () => {
  it("keeps tier_key starter | pro | team", () => {
    expect(unoRows.map((row, i) => resolvePlanTierKey(row, i))).toEqual([
      "starter",
      "pro",
      "team",
    ]);
  });

  it("computes the 2x credit multiplier from the DTO, not a constant", () => {
    for (const row of unoRows) expect(planCreditMultiplier(row)).toBeCloseTo(2);
    expect(unoRows.map((row) => planMonthlyCredit(row))).toEqual([
      40, 100, 200,
    ]);
    expect(unoRows.map((row) => row.quota_per_reset_usd)).toEqual([10, 25, 50]);
  });

  it("follows a later price change without a code change", () => {
    const repriced = dto(
      { tier_key: "pro", price_amount: 60 },
      { estimated_total_usd: 150 },
    );
    expect(planCreditMultiplier(repriced)).toBeCloseTo(2.5);
  });
});

describe("planDisplayName", () => {
  it("third tier shows the gateway title (Scale or Team) as-is", () => {
    expect(planDisplayName(unoRows[2]!, "team", "Scale / Team")).toBe("Scale");
    expect(
      planDisplayName(dto({ title: "Team" }), "team", "Scale / Team"),
    ).toBe("Team");
  });

  it("third tier falls back to the localized name without a title", () => {
    expect(
      planDisplayName(dto({ title: "  " }), "team", "Scale / 团队版"),
    ).toBe("Scale / 团队版");
  });

  it("starter and pro keep their localized names", () => {
    expect(planDisplayName(unoRows[0]!, "starter", "入门版")).toBe("入门版");
    expect(planDisplayName(unoRows[1]!, "pro", "专业版")).toBe("专业版");
  });

  it("a row with no tier shows its own title", () => {
    expect(planDisplayName(dto({ title: "Custom" }), null, null)).toBe(
      "Custom",
    );
  });

  it("the team tier keeps its own outcome copy", () => {
    expect(PLAN_TIER_COPY.team.outcome).toBe("PRICING.PLAN.TEAM.OUTCOME");
  });
});

describe("/pricing subscription track (P0-3)", () => {
  it("anchors read price -> monthly credit from the DTOs, cheapest first", () => {
    expect(planCreditAnchors([...unoRows].reverse())).toEqual([
      { price: 20, credit: 40 },
      { price: 50, credit: 100 },
      { price: 100, credit: 200 },
    ]);
  });

  it("drops yearly rows and rows without a computable credit", () => {
    const yearly = dto({ duration_unit: "year", price_amount: 500 });
    const noCredit = dto({ price_amount: 9 }, { estimated_total_usd: 0 });
    expect(planCreditAnchors([yearly, noCredit, unoRows[0]!])).toEqual([
      { price: 20, credit: 40 },
    ]);
  });

  it("names a refill period only when every plan shares it", () => {
    expect(sharedResetPeriod(unoRows)).toBe("weekly");
    expect(
      sharedResetPeriod([unoRows[0]!, dto({ quota_reset_period: "monthly" })]),
    ).toBeNull();
    expect(sharedResetPeriod([])).toBeNull();
  });
});

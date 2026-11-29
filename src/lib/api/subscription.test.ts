import { describe, expect, it } from "bun:test";
import type { SubscriptionPlan, SubscriptionPlanDTO } from "@/openapi";
import type { PublicPriceOffer } from "./pricing";
import {
  isAnnualPlan,
  isPlanTierKey,
  pickReferenceDiscountOffer,
  PLAN_TIER_ORDER,
  planCreditMultiplier,
  planDurationMonths,
  planMonthlyCredit,
  planMonthlyPrice,
  planTokenEquivalence,
  resolvePlanTierKey,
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

describe("pickReferenceDiscountOffer", () => {
  const model = (
    name: string,
    extra: Record<string, unknown> = {},
  ): Parameters<typeof pickReferenceDiscountOffer>[0][number] => ({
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

  it("returns null when no model has a discount offer", () => {
    expect(pickReferenceDiscountOffer([model("a")])).toBeNull();
    expect(pickReferenceDiscountOffer([])).toBeNull();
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
    expect(pickReferenceDiscountOffer([free, image, perCall])).toBeNull();
  });

  it("prefers the newest model among equal discounts", () => {
    const old = model("old", { release_ts: 1, public_offers: [offer()] });
    const fresh = model("fresh", { release_ts: 9, public_offers: [offer()] });
    expect(pickReferenceDiscountOffer([old, fresh])?.model.model_name).toBe(
      "fresh",
    );
  });

  it("returns the discount offer, not the default lane", () => {
    const m = model("m", {
      public_offers: [
        offer({ tier: "default", ratio: 1, rates: { input: 6 } }),
        offer({ tier: "discount", ratio: 0.5, rates: { input: 3 } }),
      ],
    });
    expect(pickReferenceDiscountOffer([m])?.offer.rates.input).toBe(3);
  });
});

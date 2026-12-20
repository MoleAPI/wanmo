import { t, type Static } from "elysia";
import type { SubscriptionPlanDTO } from "@/openapi";
import { msg, type TranslationKey } from "../config/constants";
import {
  getDefaultPublicOffer,
  resolveModelPricing,
  type ModelWithPublicPricing,
  type PublicPriceOffer,
} from "./pricing";

export const BILLING_PREFERENCE_OPTIONS = [
  { value: "wallet_first", key: msg("BILLING.PREFERENCE.WALLET_FIRST") },
  { value: "wallet_only", key: msg("BILLING.PREFERENCE.WALLET_ONLY") },
  {
    value: "subscription_first",
    key: msg("BILLING.PREFERENCE.SUBSCRIPTION_FIRST"),
  },
  {
    value: "subscription_only",
    key: msg("BILLING.PREFERENCE.SUBSCRIPTION_ONLY"),
  },
] as const;

export const RESET_TRANSLATION_KEYS: Record<string, TranslationKey> = {
  daily: "BILLING.SUBSCRIPTION.PER_DAY",
  weekly: "BILLING.SUBSCRIPTION.PER_WEEK",
  monthly: "BILLING.SUBSCRIPTION.PER_MONTH",
};

export const RESET_PERIOD_LABEL_KEYS: Record<string, TranslationKey> = {
  daily: "BILLING.SUBSCRIPTION.DAILY",
  weekly: "BILLING.SUBSCRIPTION.WEEKLY",
  monthly: "BILLING.SUBSCRIPTION.MONTHLY",
};

export const PERIOD_WORD_KEYS: Record<string, TranslationKey> = {
  daily: "PRICING.CARD.PERIOD_DAY",
  weekly: "PRICING.CARD.PERIOD_WEEK",
  monthly: "PRICING.CARD.PERIOD_MONTH",
};

/**
 * Plan anchor tiers, cheapest first. new-api carries the key on the plan row
 * (`tier_key`); copy and the `#plan-{tier}` anchor are mapped by it.
 */
export const PLAN_TIER_KEYS = t.Union([
  t.Literal("starter"),
  t.Literal("pro"),
  t.Literal("team"),
]);
export type PlanTierKey = Static<typeof PLAN_TIER_KEYS>;

export const PLAN_TIER_ORDER: readonly PlanTierKey[] = PLAN_TIER_KEYS.anyOf.map(
  (schema) => schema.const,
);

export function isPlanTierKey(value: unknown): value is PlanTierKey {
  return PLAN_TIER_ORDER.some((key) => key === value);
}

/**
 * The plan's tier. Reads `plan.tier_key` when the gateway sends a valid one,
 * else falls back to `index`, the plan's position in the cheapest-first list
 * (rows created before `tier_key` shipped). Null when neither resolves.
 */
export function resolvePlanTierKey(
  dto: SubscriptionPlanDTO,
  index: number,
): PlanTierKey | null {
  const raw: unknown = "tier_key" in dto.plan ? dto.plan.tier_key : undefined;
  if (isPlanTierKey(raw)) return raw;
  return PLAN_TIER_ORDER[index] ?? null;
}

/** Plan length in months, or null for a unit that has no month equivalent. */
export function planDurationMonths(dto: SubscriptionPlanDTO): number | null {
  const value = dto.plan.duration_value;
  if (!(value > 0)) return null;
  if (dto.plan.duration_unit === "month") return value;
  if (dto.plan.duration_unit === "year") return value * 12;
  return null;
}

export function isAnnualPlan(dto: SubscriptionPlanDTO): boolean {
  return dto.plan.duration_unit === "year";
}

/** List price per month, so a yearly row compares with a monthly one. */
export function planMonthlyPrice(dto: SubscriptionPlanDTO): number | null {
  const months = planDurationMonths(dto);
  if (!months || !(dto.plan.price_amount > 0)) return null;
  return dto.plan.price_amount / months;
}

/** Plan credit per month, from the gateway's `estimated_total_usd`. */
export function planMonthlyCredit(dto: SubscriptionPlanDTO): number | null {
  const months = planDurationMonths(dto);
  if (!months || !(dto.estimated_total_usd > 0)) return null;
  return dto.estimated_total_usd / months;
}

/**
 * Credit granted per dollar paid (`estimated_total_usd / price_amount`).
 * Null when either side is missing, so a card never shows an invented ratio.
 */
export function planCreditMultiplier(dto: SubscriptionPlanDTO): number | null {
  const price = dto.plan.price_amount;
  const credit = dto.estimated_total_usd;
  if (!(price > 0) || !(credit > 0)) return null;
  return credit / price;
}

/**
 * Input tokens one month of plan credit buys at the offer's live input rate
 * (USD per 1M tokens). Null for a missing, per-call or zero-rate offer.
 */
export function planTokenEquivalence(
  dto: SubscriptionPlanDTO,
  offer: PublicPriceOffer | null | undefined,
): number | null {
  if (!offer || offer.unit !== "usd_per_million_tokens") return null;
  const rate = offer.rates.input;
  const credit = planMonthlyCredit(dto);
  if (!rate || !(rate > 0) || credit === null) return null;
  return (credit / rate) * 1_000_000;
}

/**
 * Cheapest first by monthly list price, stable for ties. The order the anchor
 * row renders in, and the index `resolvePlanTierKey` falls back to.
 */
export function sortPlansByMonthlyPrice(
  plans: readonly SubscriptionPlanDTO[],
): SubscriptionPlanDTO[] {
  return plans
    .map((plan, i) => ({ plan, i, price: planMonthlyPrice(plan) }))
    .sort(
      (a, b) =>
        (a.price ?? Number.POSITIVE_INFINITY) -
          (b.price ?? Number.POSITIVE_INFINITY) || a.i - b.i,
    )
    .map((entry) => entry.plan);
}

export function pricingPlans(
  plans: readonly SubscriptionPlanDTO[],
  billingInterval: "month" | "year",
) {
  // Monthly rows map to tiers by tier_key, else by cheapest-first index.
  // Annual rows need a real tier_key: an index guess could put a yearly Team
  // row on the Starter card.
  const monthlyEntries = sortPlansByMonthlyPrice(
    plans.filter((plan) => !isAnnualPlan(plan)),
  ).map((plan, index) => ({ plan, tier: resolvePlanTierKey(plan, index) }));
  const annualByTier = new Map<PlanTierKey, SubscriptionPlanDTO>();
  for (const plan of plans.filter(isAnnualPlan)) {
    const tier = resolvePlanTierKey(plan, -1);
    if (tier && !annualByTier.has(tier)) annualByTier.set(tier, plan);
  }
  const annualEntries = PLAN_TIER_ORDER.flatMap((tier) => {
    const plan = annualByTier.get(tier);
    return plan ? [{ plan, tier }] : [];
  });
  const showAnnual =
    !monthlyEntries.length ||
    (annualEntries.length > 0 && billingInterval === "year");
  return {
    entries: showAnnual ? annualEntries : monthlyEntries,
    hasAnnual: monthlyEntries.length > 0 && annualEntries.length > 0,
  };
}

type ReferenceModel = ModelWithPublicPricing<
  Parameters<typeof resolveModelPricing>[0] & {
    model_name: string;
    release_ts: number;
  }
>;

/**
 * The model the plan cards quote token equivalence against: the newest paid
 * text model whose single public price is per token. That price is the
 * gateway's `public_price`, else its cheapest offer, exactly what it bills.
 */
export function pickReferenceOffer<T extends ReferenceModel>(
  models: readonly T[],
): { model: T; offer: PublicPriceOffer } | null {
  let best: { model: T; offer: PublicPriceOffer } | null = null;
  for (const model of models) {
    if (model.is_free || model.type !== "text") continue;
    const offer = getDefaultPublicOffer(model);
    if (
      !offer ||
      offer.unit !== "usd_per_million_tokens" ||
      !((offer.rates.input ?? 0) > 0)
    )
      continue;
    if (!best || model.release_ts > best.model.release_ts)
      best = { model, offer };
  }
  return best;
}

type PlanTierCopy = {
  name: TranslationKey;
  outcome: TranslationKey;
  /**
   * At most four outcome lines. `mult` lines take the computed multiplier and
   * hide without one; `overflow` lines hide on a row that disallows overflow.
   */
  lines: readonly { key: TranslationKey; mult?: true; overflow?: true }[];
};

export const PLAN_TIER_COPY: Record<PlanTierKey, PlanTierCopy> = {
  starter: {
    name: msg("PRICING.PLAN.STARTER.NAME"),
    outcome: msg("PRICING.PLAN.STARTER.OUTCOME"),
    lines: [
      { key: msg("PRICING.PLAN.STARTER.L1") },
      { key: msg("PRICING.PLAN.STARTER.L2") },
      { key: msg("PRICING.PLAN.STARTER.L3"), overflow: true },
      { key: msg("PRICING.PLAN.STARTER.L4") },
    ],
  },
  pro: {
    name: msg("PRICING.PLAN.PRO.NAME"),
    outcome: msg("PRICING.PLAN.PRO.OUTCOME"),
    lines: [
      { key: msg("PRICING.PLAN.PRO.L1"), mult: true },
      { key: msg("PRICING.PLAN.PRO.L2") },
      { key: msg("PRICING.PLAN.PRO.L3") },
      { key: msg("PRICING.PLAN.PRO.L4"), overflow: true },
    ],
  },
  team: {
    name: msg("PRICING.PLAN.TEAM.NAME"),
    outcome: msg("PRICING.PLAN.TEAM.OUTCOME"),
    lines: [
      { key: msg("PRICING.PLAN.TEAM.L1") },
      { key: msg("PRICING.PLAN.TEAM.L2") },
      { key: msg("PRICING.PLAN.TEAM.L3") },
      { key: msg("PRICING.PLAN.TEAM.L4") },
    ],
  },
};

/** The tier the anchor row highlights. */
export const POPULAR_PLAN_TIER: PlanTierKey = "pro";

/** One decimal, trailing zero dropped: 1.49 -> "1.5", 2 -> "2". */
export function formatMultiplier(mult: number): string {
  return String(Math.round(mult * 10) / 10);
}

/**
 * Card heading. Starter and Pro use their localized tier name. The third tier
 * shows the gateway's own title when it sets one ("Scale", "Team"), since that
 * row is renamed per channel; its outcome copy still comes from `team`. A row
 * with no tier always shows its title.
 */
export function planDisplayName(
  dto: SubscriptionPlanDTO,
  tier: PlanTierKey | null,
  localizedName: string | null,
): string {
  const title = dto.plan.title.trim();
  if (!tier || localizedName === null) return title || (localizedName ?? "");
  if (tier === "team" && title) return title;
  return localizedName;
}

/**
 * "$20 → $40" anchors for the /pricing subscription track: each monthly plan's
 * list price and the credit it grants a month, cheapest first. Plans with no
 * computable credit are left out rather than guessed.
 */
export function planCreditAnchors(
  plans: readonly SubscriptionPlanDTO[],
): { price: number; credit: number }[] {
  return sortPlansByMonthlyPrice(plans.filter((p) => !isAnnualPlan(p)))
    .map((plan) => ({
      price: plan.plan.price_amount,
      credit: planMonthlyCredit(plan),
    }))
    .filter(
      (a): a is { price: number; credit: number } =>
        a.price > 0 && a.credit !== null && a.credit > 0,
    );
}

/** The refill period every plan shares ("weekly"), else null. */
export function sharedResetPeriod(
  plans: readonly SubscriptionPlanDTO[],
): "daily" | "weekly" | "monthly" | null {
  const periods = new Set(plans.map((p) => p.plan.quota_reset_period));
  if (periods.size !== 1) return null;
  const [only] = periods;
  return only === "daily" || only === "weekly" || only === "monthly"
    ? only
    : null;
}

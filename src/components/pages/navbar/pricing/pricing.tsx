"use client";

import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { PricingCard } from "@/components/elements/content/pricing-card";
import { Icon } from "@/components/ui/icon";
import { env } from "@/lib/config/env";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useSubscriptionPlansQuery } from "@/hooks/billing/subscription-hook";
import {
  usePricingBrowseQuery,
  usePricingCountsQuery,
} from "@/hooks/models/pricing-hook";
import { showFreeSurfaces } from "@/lib/api/pricing";
import {
  paygMode,
  paygReferenceAction,
  paygReferenceAmounts,
} from "@/lib/api/payg";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { Link, useRouter } from "@/i18n/navigation";
import { useLoginRedirect } from "@/hooks/auth/use-login-redirect";
import {
  formatMultiplier,
  isAnnualPlan,
  PERIOD_WORD_KEYS,
  pickReferenceOffer,
  planDisplayName,
  PLAN_TIER_COPY,
  POPULAR_PLAN_TIER,
  planCreditMultiplier,
  planMonthlyCredit,
  planTokenEquivalence,
  resolvePlanTierKey,
  sortPlansByMonthlyPrice,
  type PlanTierKey,
} from "@/lib/api/subscription";
import { creditPackTier, trackEvent } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { formatLongDate } from "@/lib/utils/format/date";
import { formatPrice, formatTokenCount } from "@/lib/utils/format/number";
import { useMemo, useState } from "react";
import type { SubscriptionPlanDTO } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";
import { BillingFlow } from "./billing-flow";

type TopUpOption = {
  key: string;
  amount: number;
  handler: () => void;
};

type PlanEntry = { plan: SubscriptionPlanDTO; tier: PlanTierKey | null };

const CUSTOM_MIN = 1;
const CUSTOM_MAX = 100000;

function formatUsd(amount: number): string {
  return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

export function Pricing() {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const loginRedirect = useLoginRedirect();
  const redirectToLogin = () => {
    trackEvent("cta_register_click", { location: "pricing" });
    loginRedirect("/pricing");
  };
  const authQuery = useAuthQuery();
  const plansQuery = useSubscriptionPlansQuery();
  const billing = useBillingActions();
  const plans = useMemo(() => plansQuery.data ?? [], [plansQuery.data]);
  const browse = usePricingBrowseQuery();
  // Free-model perks only render while the catalog actually has :free models.
  const hasFreeModels = showFreeSurfaces(usePricingCountsQuery().data?.free);
  const [billingInterval, setBillingInterval] = useState<"month" | "year">(
    "month",
  );
  const hydrated = useHydrated();
  const isLoggedIn = hydrated && !!authQuery.data;
  const topUpInfo = billing.topUpInfo;
  const [customAmount, setCustomAmount] = useState("");
  const [referenceAmount, setReferenceAmount] = useState<number | null>(null);
  const authed = (pay: () => void) => (isLoggedIn ? pay : redirectToLogin);

  // Creem still requires a product_id even for a custom amount.
  const customTopUpProductId =
    billing.paymentMethod === "card" && billing.enableCreem
      ? ((topUpInfo?.creemProducts ?? [])
          .filter((p) => p.price > 0)
          .sort((a, b) => a.price - b.price)[0]?.productId ?? "")
      : "";

  const cryptoCustomEnabled =
    billing.paymentMethod === "crypto" && billing.enableNowPayments;
  const customMin = cryptoCustomEnabled ? billing.nowPaymentsMin : CUSTOM_MIN;
  const showCustomField = !!customTopUpProductId || cryptoCustomEnabled;

  const payCustom = authed(() =>
    cryptoCustomEnabled
      ? billing.payNowPayments(Number(customAmount))
      : billing.payCreem(customTopUpProductId, Number(customAmount), true),
  );

  const parsedCustom = Number(customAmount);
  const customValid =
    customAmount.trim() !== "" &&
    Number.isFinite(parsedCustom) &&
    (!cryptoCustomEnabled || Number.isSafeInteger(parsedCustom)) &&
    parsedCustom >= customMin &&
    parsedCustom <= CUSTOM_MAX;

  const handleSubscribe = (entry: PlanEntry) => {
    const run = authed(() =>
      billing.subscribe(entry.plan, {
        tier: entry.tier ?? undefined,
        onUnauthorized: () => router.push("/billing"),
      }),
    );
    return () => {
      if (entry.tier)
        trackEvent("pricing_tier_click", {
          mode: "subscription",
          tier: entry.tier,
        });
      run();
    };
  };

  const handleTopUpClick = (option: TopUpOption) => {
    const tier = creditPackTier(option.amount);
    if (tier) trackEvent("pricing_tier_click", { mode: "credit_pack", tier });
    option.handler();
  };

  function buildTopUpOptions(): TopUpOption[] {
    if (!topUpInfo) return [];

    if (billing.paymentMethod === "crypto" && billing.enableNowPayments) {
      return (topUpInfo.amount_options ?? [])
        .filter((amount) => amount >= billing.nowPaymentsMin)
        .map((amount) => ({
          key: `nowpayments-${amount}`,
          amount,
          handler: authed(() => billing.payNowPayments(amount)),
        }));
    }

    if (billing.paymentMethod === "paypal" && billing.enablePayPal) {
      return billing.payPalAmounts.map((amount) => ({
        key: `paypal-${amount}`,
        amount,
        handler: authed(() => billing.payPayPal(amount)),
      }));
    }

    if (billing.paymentMethod === "digistore" && billing.enableDigistore) {
      return billing.digistoreAmounts.map((amount) => ({
        key: `digistore-${amount}`,
        amount,
        handler: authed(() => billing.payDigistore(amount)),
      }));
    }

    if (billing.enableCreem && topUpInfo.creemProducts.length > 0) {
      return topUpInfo.creemProducts.map((product) => ({
        key: product.productId,
        amount: product.price,
        handler: authed(() =>
          billing.payCreem(product.productId, product.price),
        ),
      }));
    }

    if (billing.enableStripe && (topUpInfo.amount_options ?? []).length > 0) {
      return (topUpInfo.amount_options ?? [])
        .filter((amount) => amount >= billing.stripeMin)
        .map((amount) => ({
          key: `stripe-${amount}`,
          amount,
          handler: authed(() => billing.payStripe(amount)),
        }));
    }

    return [];
  }

  // Monthly rows map to tiers by tier_key, else by cheapest-first index.
  // Annual rows need a real tier_key: an index guess could put a yearly Team
  // row on the Starter card.
  const monthlyEntries: PlanEntry[] = sortPlansByMonthlyPrice(
    plans.filter((plan) => !isAnnualPlan(plan)),
  ).map((plan, index) => ({ plan, tier: resolvePlanTierKey(plan, index) }));
  const annualByTier = new Map<PlanTierKey, SubscriptionPlanDTO>();
  for (const plan of plans.filter(isAnnualPlan)) {
    const tier = resolvePlanTierKey(plan, -1);
    if (tier && !annualByTier.has(tier)) annualByTier.set(tier, plan);
  }
  // The toggle only exists when yearly rows exist, and never claims savings.
  const hasAnnual = annualByTier.size > 0;
  const showAnnual = hasAnnual && billingInterval === "year";
  const entries: PlanEntry[] = monthlyEntries.map((entry) => {
    const annual =
      showAnnual && entry.tier ? annualByTier.get(entry.tier) : undefined;
    return annual ? { plan: annual, tier: entry.tier } : entry;
  });
  const hasPlans = entries.length > 0;

  const reference = useMemo(
    () => pickReferenceOffer(browse.data?.models ?? []),
    [browse.data?.models],
  );

  function cardProps(entry: PlanEntry) {
    const { plan, tier } = entry;
    const copy = tier ? PLAN_TIER_COPY[tier] : null;
    const name = planDisplayName(plan, tier, copy ? t(copy.name) : null);
    const overflowAllowed = plan.plan.allow_wallet_overflow !== false;
    const mult = planCreditMultiplier(plan);
    const lines = (copy?.lines ?? []).flatMap((line) => {
      if (line.overflow && !overflowAllowed) return [];
      if (line.mult) {
        return mult === null
          ? []
          : [t(line.key, { mult: formatMultiplier(mult) })];
      }
      return [t(line.key)];
    });

    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    const period = periodKey ? t(periodKey) : null;
    const monthlyCredit = planMonthlyCredit(plan);
    const refills =
      monthlyCredit !== null && plan.quota_per_reset_usd > 0
        ? Math.round(monthlyCredit / plan.quota_per_reset_usd)
        : null;

    const tokens = planTokenEquivalence(plan, reference?.offer);
    const rate = reference?.offer.rates.input;
    const rateDate = reference?.offer.price_updated_at;

    const pct = plan.plan.free_rate_limit_window_pct;

    return {
      anchorId: tier ? `plan-${tier}` : undefined,
      name,
      price: plan.plan.price_amount,
      perLabel: t(
        isAnnualPlan(plan) ? "PRICING.CARD.PER_YEAR" : "PRICING.CARD.PER_MONTH",
      ),
      credit:
        monthlyCredit !== null
          ? {
              label: t("PRICING.CARD.CREDIT_LINE", {
                credit: formatUsd(monthlyCredit),
              }),
              tooltip:
                period && refills
                  ? t("PRICING.CARD.CREDIT_TOOLTIP", {
                      amount: formatUsd(plan.quota_per_reset_usd),
                      period,
                      count: refills,
                    })
                  : undefined,
            }
          : undefined,
      equivalence:
        tokens !== null && reference && rate && monthlyCredit !== null
          ? {
              label: t("PRICING.CARD.EQUIV", {
                tokens: formatTokenCount(tokens, locale),
                model: reference.model.model_name,
              }),
              tooltip:
                t("PRICING.CARD.EQUIV_TOOLTIP", {
                  credit: formatUsd(monthlyCredit),
                  rate: formatPrice(rate),
                }) + (rateDate ? ` (${formatLongDate(rateDate)})` : ""),
            }
          : undefined,
      outcome: copy ? t(copy.outcome) : plan.plan.subtitle || undefined,
      lines,
      foot: period
        ? {
            refill: t("PRICING.CARD.FOOT_REFILL", { period }),
            rollover: t("PRICING.CARD.FOOT_ROLLOVER"),
            overflow: overflowAllowed
              ? t("PRICING.CARD.FOOT_OVERFLOW")
              : undefined,
          }
        : undefined,
      perk:
        pct > 0 && hasFreeModels
          ? {
              label:
                pct >= 100
                  ? t("PRICING.FEATURE.NO_FREE_WAIT")
                  : t("PRICING.FEATURE.FREE_WAIT", { percent: String(pct) }),
              tooltip: t("PRICING.FEATURE.FREE_WAIT_NOTE"),
            }
          : undefined,
      popular: tier === POPULAR_PLAN_TIER,
      cta: t("PRICING.PLAN.CTA", { name }),
      talk:
        tier === "team" && env.supportEmail
          ? {
              href: `mailto:${env.supportEmail}`,
              label: t("PRICING.PLAN.TEAM.TALK"),
            }
          : undefined,
    };
  }

  const topUpOptions = buildTopUpOptions();
  // Pay-as-you-go always renders. With no rail able to charge, the presets
  // become reference tiers and the button routes to sign-in or /billing.
  const paygLive =
    paygMode({
      liveOptions: topUpOptions.length,
      customField: showCustomField,
    }) === "checkout";
  const referenceAmounts = paygReferenceAmounts(topUpInfo?.amount_options);
  const referenceAction = paygReferenceAction(isLoggedIn);
  const paygPoints = [
    t("PRICING.TOPUP.POINT_NEVER_EXPIRE"),
    t("PRICING.TOPUP.POINT_USAGE"),
    t("PRICING.TOPUP.POINT_NO_FEE"),
  ];

  const planRow = hasPlans && (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {entries.map((entry) => (
          <PricingCard
            key={entry.plan.plan.id}
            {...cardProps(entry)}
            onSubscribe={handleSubscribe(entry)}
            disabled={billing.isSubMutating}
          />
        ))}
      </div>
      <div className="mt-6">
        <BillingFlow />
      </div>
    </>
  );

  const topUpBlock = (
    <div
      id="payg"
      className="matrix-hud-card mx-auto mb-12 max-w-2xl scroll-mt-24 p-6 sm:p-8"
    >
      <div className="mb-5 text-center">
        <p className="font-mono text-[10px] tracking-[0.2em] text-(--mx-ink) uppercase">
          {t("PRICING.TOPUP.STEP")}
        </p>
        <h2 className="text-foreground font-display mt-2 text-lg font-bold tracking-tight">
          {t("PRICING.TOPUP.LABEL")}
        </h2>
        <p className="mt-2 font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
          {t("PRICING.TOPUP.DESC")}
        </p>
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1.5 font-mono text-[11px] text-(--wm-text-secondary)">
          {paygPoints.map((point) => (
            <li key={point} className="inline-flex items-center gap-1.5">
              <Icon name="check" className="h-3 w-3 text-(--mx-accent)" />
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div className="mb-6 flex justify-center empty:hidden">
        <PaymentMethodToggle centered />
      </div>
      {!paygLive && (
        <div className="mx-auto max-w-xl">
          <div
            role="radiogroup"
            aria-label={t("PRICING.TOPUP.LABEL")}
            className="flex flex-wrap justify-center gap-2"
          >
            {referenceAmounts.map((amount) => {
              const selected = referenceAmount === amount;
              return (
                <button
                  key={amount}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setReferenceAmount(amount)}
                  className={cn(
                    "flex min-w-20 cursor-pointer items-center justify-center rounded-[2px] border px-4 py-2.5 font-mono text-sm font-bold tabular-nums transition-colors",
                    selected
                      ? "border-(--mx-accent) bg-(--mx-soft) text-(--mx-accent)"
                      : "border-border bg-card text-foreground hover:border-(--mx-line-strong)",
                  )}
                >
                  {formatUsd(amount)}
                </button>
              );
            })}
          </div>
          <p
            role="status"
            className="text-muted-foreground mt-4 text-center font-mono text-[11px]"
          >
            {t("PRICING.TOPUP.SOON")}
          </p>
          <div className="mt-3 flex justify-center">
            {referenceAction === "login" ? (
              <button
                type="button"
                onClick={redirectToLogin}
                className="matrix-cta flex cursor-pointer items-center justify-center gap-2 rounded-[2px] px-5 py-2.5 font-mono text-sm font-bold"
              >
                {t("PRICING.TOPUP.SIGN_IN")}
                <Icon name="arrow-right" className="h-3.5 w-3.5" />
              </button>
            ) : (
              <Link
                href="/billing"
                className="matrix-cta flex items-center justify-center gap-2 rounded-[2px] px-5 py-2.5 font-mono text-sm font-bold"
              >
                {t("PRICING.TOPUP.GO_BILLING")}
                <Icon name="arrow-right" className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}
      <div className="mx-auto flex max-w-xl flex-wrap justify-center gap-2">
        {topUpOptions.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => handleTopUpClick(option)}
            disabled={billing.isTopUpMutating}
            className="matrix-cta-ghost flex min-w-20 cursor-pointer items-center justify-center rounded-[2px] px-4 py-2.5 font-mono text-sm font-bold tabular-nums disabled:opacity-50"
          >
            ${option.amount}
          </button>
        ))}
      </div>
      {billing.paymentMethod === "digistore" && billing.enableDigistore && (
        <p className="text-muted-foreground mt-3 text-center font-mono text-[10px]">
          {t("BILLING.TOPUP.DIGISTORE_VAT")}
        </p>
      )}
      {showCustomField && (
        <div className="mx-auto mt-3 flex max-w-xl items-center justify-center gap-2">
          <div className="border-border bg-background flex items-center rounded-[2px] border px-3 py-2 transition-colors focus-within:border-(--mx-accent)">
            <span className="text-muted-foreground font-mono text-sm">$</span>
            <input
              type="number"
              inputMode="decimal"
              min={customMin}
              max={CUSTOM_MAX}
              step={cryptoCustomEnabled ? "1" : "0.01"}
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder={String(customMin)}
              className="text-foreground w-24 bg-transparent pl-1 font-mono text-sm font-bold tabular-nums outline-none"
            />
          </div>
          <button
            type="button"
            disabled={!customValid || billing.isTopUpMutating}
            onClick={payCustom}
            className="matrix-cta flex cursor-pointer items-center justify-center rounded-[2px] px-5 py-2.5 font-mono text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("BILLING.TOPUP.PAY")}
          </button>
        </div>
      )}
      <p className="text-muted-foreground mt-4 text-center font-mono text-[11px]">
        {t("PRICING.TOPUP.FOOTNOTE")}{" "}
        <Link href="/refund" className="matrix-link">
          {t("FOOTER.REFUND")}
        </Link>
      </p>
      {env.discordUrl && (
        <a
          href={env.discordUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-muted-foreground hover:text-foreground mt-3 inline-flex w-full items-center justify-center gap-1.5 text-xs transition-colors"
        >
          <Icon name="brand-discord" className="h-3.5 w-3.5" />
          {t("PRICING.DISCORD")}
        </a>
      )}
    </div>
  );

  return (
    <section className="relative z-10 pt-4 pb-12">
      <TopUpQuoteDialog billing={billing} />
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="matrix-kicker font-mono text-[11px] font-medium tracking-[0.18em] uppercase">
              {t("HOME.PRICING.LABEL")}
            </span>
            <h1 className="font-display text-foreground text-3xl leading-[1.1] font-bold tracking-tight sm:text-4xl">
              {t(hasPlans ? "PRICING.TITLE" : "PRICING.TITLE_PAYG")}
            </h1>
            <p className="font-sans text-sm text-(--wm-text-secondary) sm:text-base">
              {t(hasPlans ? "PRICING.SUBTITLE" : "PRICING.SUBTITLE_PAYG")}
            </p>
          </div>
          {hasAnnual && (
            <div
              role="radiogroup"
              aria-label={t("PRICING.INTERVAL.LABEL")}
              className="border-border bg-card inline-flex shrink-0 rounded-[2px] border p-0.5 font-mono text-xs"
            >
              {(["month", "year"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={billingInterval === value}
                  onClick={() => setBillingInterval(value)}
                  className={cn(
                    "cursor-pointer rounded-[2px] px-3 py-1.5 transition-colors",
                    billingInterval === value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(
                    value === "month"
                      ? "PRICING.INTERVAL.MONTHLY"
                      : "PRICING.INTERVAL.ANNUAL",
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Empty-state rule: with no published plans, credit packs lead and
            no empty anchor row renders. */}
        {hasPlans ? (
          <>
            {planRow}
            {topUpBlock}
          </>
        ) : (
          topUpBlock
        )}
      </div>
    </section>
  );
}

"use client";

import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { PricingCard } from "@/components/elements/content/pricing-card";
import { Icon } from "@/components/ui/icon";
import {
  ALTERNATIVE_COMPETITOR_NAMES,
  ALTERNATIVE_SLUGS,
} from "@/lib/alternatives/types";
import { env } from "@/lib/config/env";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useSubscriptionPlansQuery } from "@/hooks/billing/subscription-hook";
import {
  usePricingBrowseQuery,
  usePricingCountsQuery,
} from "@/hooks/models/pricing-hook";
import { showFreeSurfaces } from "@/lib/api/pricing";
import { paygMode, paygReferenceAmounts } from "@/lib/api/payg";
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
  planCreditAnchors,
  planCreditMultiplier,
  planMonthlyCredit,
  planTokenEquivalence,
  resolvePlanTierKey,
  sharedResetPeriod,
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
  const [selectedTopUp, setSelectedTopUp] = useState<string | null>(null);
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
    // The multiplier lives in the credit sentence, never as a separate badge
    // or bullet (Charter §5.4).
    const lines = (copy?.lines ?? []).flatMap((line) => {
      if (line.overflow && !overflowAllowed) return [];
      if (line.mult) return [];
      return [t(line.key)];
    });

    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    const period = periodKey ? t(periodKey) : null;
    const monthlyCredit = planMonthlyCredit(plan);
    const refill = plan.quota_per_reset_usd;
    const refills =
      monthlyCredit !== null && refill > 0
        ? Math.round(monthlyCredit / refill)
        : null;

    const tokens = planTokenEquivalence(plan, reference?.offer);
    const rate = reference?.offer.rates.input;
    const rateDate = reference?.offer.price_updated_at;
    const tooltip = [
      period && refills && refills > 1
        ? t("PRICING.CARD.CREDIT_TOOLTIP", {
            amount: formatUsd(refill),
            period,
            count: refills,
          })
        : null,
      tokens !== null && reference && rate && monthlyCredit !== null
        ? t("PRICING.CARD.EQUIV", {
            tokens: formatTokenCount(tokens, locale),
            model: reference.model.model_name,
          }) +
          ". " +
          t("PRICING.CARD.EQUIV_TOOLTIP", {
            credit: formatUsd(monthlyCredit),
            rate: formatPrice(rate),
          }) +
          (rateDate ? ` (${formatLongDate(rateDate)})` : "")
        : null,
    ]
      .filter((part) => part !== null)
      .join(" ");

    const pct = plan.plan.free_rate_limit_window_pct;
    const multLabel = mult !== null ? formatMultiplier(mult) : "";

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
              label:
                period && refills && refills > 1
                  ? t("PRICING.CARD.CREDIT_SENTENCE", {
                      refill: formatUsd(refill),
                      period,
                      credit: formatUsd(monthlyCredit),
                      mult: multLabel || "none",
                    })
                  : t("PRICING.CARD.CREDIT_LINE", {
                      credit: formatUsd(monthlyCredit),
                      mult: multLabel || "none",
                    }),
              tooltip: tooltip || undefined,
            }
          : undefined,
      rules: [
        t("PRICING.CARD.RULE_NO_ROLLOVER"),
        overflowAllowed ? t("PRICING.CARD.RULE_OVERFLOW") : null,
        t("PRICING.CARD.RULE_FAILED_FREE"),
      ].filter((rule) => rule !== null),
      lines,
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
  // are a read-only preview and the button is honestly disabled: no sign-in
  // or billing link that ends at a page with nothing to pay with.
  const paygLive =
    paygMode({
      liveOptions: topUpOptions.length,
      customField: showCustomField,
    }) === "checkout";
  const referenceAmounts = paygReferenceAmounts(topUpInfo?.amount_options);
  const paygPoints = [
    t("PRICING.TOPUP.POINT_NEVER_EXPIRE"),
    t("PRICING.TOPUP.POINT_USAGE"),
    t("PRICING.TOPUP.POINT_NO_FEE"),
  ];
  const selectedOption =
    topUpOptions.find((o) => o.key === selectedTopUp) ?? topUpOptions[0];
  const useCustom = showCustomField && customAmount.trim() !== "";
  const payDisabled =
    billing.isTopUpMutating || (useCustom ? !customValid : !selectedOption);
  const paySelected = () => {
    if (useCustom) payCustom();
    else if (selectedOption) handleTopUpClick(selectedOption);
  };

  // Dual track, above the fold (Charter §5.4, critic P0-3): pay-as-you-go and
  // subscriptions side by side before any card. Anchors come from the DTOs.
  const anchors = planCreditAnchors(plans);
  const period = sharedResetPeriod(plans);
  const tracks = (
    <nav
      aria-label={t("PRICING.TRACKS.LABEL")}
      className={cn(
        "mb-16 grid gap-4",
        hasPlans && anchors.length > 0 && "md:grid-cols-2",
      )}
    >
      <a
        href="#payg"
        className="border-border bg-card group flex flex-col gap-2 rounded-lg border p-6 transition-colors hover:border-(--mx-line-strong)"
      >
        <span className="text-foreground text-2xl font-semibold">
          {t("PRICING.TRACKS.PAYG_TITLE")}
        </span>
        <span className="text-base text-(--wm-text-secondary)">
          {t("PRICING.TRACKS.PAYG_RULE")}
        </span>
        <span className="matrix-link mt-2 inline-flex items-center gap-1 text-sm font-medium">
          {t(
            paygLive
              ? "PRICING.TRACKS.PAYG_CTA"
              : "PRICING.TRACKS.PAYG_PREVIEW_CTA",
          )}
          <Icon
            name="arrow-right"
            className="size-4 transition-transform group-hover:translate-x-0.5"
          />
        </span>
      </a>
      {hasPlans && anchors.length > 0 && (
        <a
          href="#plans"
          className="border-border bg-card group flex flex-col gap-2 rounded-lg border p-6 transition-colors hover:border-(--mx-line-strong)"
        >
          <span className="text-foreground text-2xl font-semibold">
            {t("PRICING.TRACKS.SUB_TITLE")}
          </span>
          <span className="text-foreground font-mono text-base tabular-nums">
            {t("PRICING.TRACKS.SUB_ANCHORS", {
              list: anchors
                .map((a) => `${formatUsd(a.price)} → ${formatUsd(a.credit)}`)
                .join(" / "),
            })}
          </span>
          <span className="text-base text-(--wm-text-secondary)">
            {t("PRICING.TRACKS.SUB_RULE", { period: period ?? "other" })}
          </span>
          <span className="matrix-link mt-2 inline-flex items-center gap-1 text-sm font-medium">
            {t("PRICING.TRACKS.SUB_CTA")}
            <Icon
              name="arrow-right"
              className="size-4 transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </a>
      )}
    </nav>
  );

  const planRow = hasPlans && (
    <section id="plans" className="mb-16 scroll-mt-24">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h2 className="text-foreground text-2xl font-semibold sm:text-3xl">
          {t("PRICING.TRACKS.SUB_TITLE")}
        </h2>
        {hasAnnual && (
          <div
            role="radiogroup"
            aria-label={t("PRICING.INTERVAL.LABEL")}
            className="border-border bg-card inline-flex shrink-0 rounded-md border p-0.5 text-sm"
          >
            {(["month", "year"] as const).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={billingInterval === value}
                onClick={() => setBillingInterval(value)}
                className={cn(
                  "h-9 cursor-pointer rounded-md px-3 transition-colors",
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
      <div className="grid gap-6 md:grid-cols-3">
        {entries.map((entry) => (
          <PricingCard
            key={entry.plan.plan.id}
            {...cardProps(entry)}
            onSubscribe={handleSubscribe(entry)}
            disabled={billing.isSubMutating}
          />
        ))}
      </div>
      <div className="mt-8">
        <BillingFlow />
      </div>
    </section>
  );

  const amountButton = (selected: boolean) =>
    cn(
      "flex h-11 min-w-16 cursor-pointer items-center justify-center rounded-md border px-4 font-mono text-base font-semibold tabular-nums transition-colors",
      selected
        ? "border-(--mx-accent) bg-(--mx-soft) text-foreground"
        : "border-border bg-card text-foreground hover:border-(--mx-line-strong)",
    );

  // One full-width card (Charter §5.4). Same layout whether or not a payment
  // rail is live; the reference state only swaps the button and adds one line.
  const topUpBlock = (
    <section
      id="payg"
      className="border-border bg-card mb-12 grid scroll-mt-24 gap-8 rounded-lg border p-6 sm:p-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center"
    >
      <div>
        <h2 className="text-foreground text-2xl font-semibold">
          {t("PRICING.TRACKS.PAYG_TITLE")}
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-(--wm-text-secondary)">
          {paygPoints.map((point) => (
            <li key={point} className="flex items-center gap-2">
              <Icon name="check" className="size-4 text-(--mx-accent)" />
              {point}
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-4">
        <div className="empty:hidden">
          <PaymentMethodToggle />
        </div>
        {paygLive ? (
          <>
            {topUpOptions.length > 0 && (
              <div
                role="radiogroup"
                aria-label={t("PRICING.TOPUP.LABEL")}
                className="flex flex-wrap gap-2"
              >
                {topUpOptions.map((option) => {
                  const selected =
                    !useCustom && selectedOption?.key === option.key;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => {
                        setSelectedTopUp(option.key);
                        setCustomAmount("");
                      }}
                      className={amountButton(selected)}
                    >
                      {formatUsd(option.amount)}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {showCustomField && (
                <label className="border-border bg-background flex h-11 items-center rounded-md border px-3 transition-colors focus-within:border-(--mx-accent)">
                  <span className="text-muted-foreground font-mono text-base">
                    $
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    aria-label={t("BILLING.TOPUP.CUSTOM_AMOUNT")}
                    min={customMin}
                    max={CUSTOM_MAX}
                    step={cryptoCustomEnabled ? "1" : "0.01"}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={String(customMin)}
                    className="text-foreground w-24 bg-transparent pl-1 font-mono text-base tabular-nums outline-none"
                  />
                </label>
              )}
              <button
                type="button"
                disabled={payDisabled}
                onClick={paySelected}
                className="matrix-cta flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md px-6 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("BILLING.TOPUP.PAY")}
                <Icon name="arrow-right" className="size-4" />
              </button>
            </div>
            {billing.paymentMethod === "digistore" &&
              billing.enableDigistore && (
                <p className="text-muted-foreground text-sm">
                  {t("BILLING.TOPUP.DIGISTORE_VAT")}
                </p>
              )}
          </>
        ) : (
          <>
            <p role="status" className="text-foreground text-sm font-medium">
              {t("PRICING.TOPUP.PREVIEW_NOTICE")}
            </p>
            <ul
              aria-label={t("PRICING.TOPUP.LABEL")}
              className="flex flex-wrap gap-2"
            >
              {referenceAmounts.map((amount) => (
                <li
                  key={amount}
                  className="border-border text-muted-foreground flex h-11 min-w-16 items-center justify-center rounded-md border border-dashed px-4 font-mono text-base font-semibold tabular-nums"
                >
                  {formatUsd(amount)}
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="border-border bg-muted text-muted-foreground flex h-11 cursor-not-allowed items-center justify-center gap-2 rounded-md border px-6 text-base font-semibold"
            >
              <Icon name="clock" className="size-4" />
              {t("PRICING.TOPUP.OPENING_SOON")}
            </button>
          </>
        )}
      </div>
    </section>
  );

  return (
    // The (navbar) layout adds no top padding (ContentBoundary's className
    // only styles its error fallback) under the fixed h-14 navbar, so this
    // page clears it itself: pt-8 hid the H1 at 1280x800 and 375x844.
    <section className="relative z-10 pt-24 pb-16 sm:pt-28">
      <TopUpQuoteDialog billing={billing} />
      <div className="mx-auto max-w-[1200px] px-5 lg:px-10">
        <header className="mb-10 max-w-3xl">
          <h1 className="text-foreground text-4xl font-semibold tracking-tight">
            {t(hasPlans ? "PRICING.TITLE" : "PRICING.TITLE_PAYG")}
          </h1>
          <p className="mt-3 text-lg text-(--wm-text-secondary)">
            {t(hasPlans ? "PRICING.SUBTITLE" : "PRICING.SUBTITLE_PAYG")}
          </p>
        </header>

        {tracks}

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

        <p className="text-muted-foreground text-sm">
          {t("PRICING.TOPUP.FOOTNOTE")}{" "}
          <Link href="/refund" className="matrix-link">
            {t("FOOTER.REFUND")}
          </Link>
        </p>
        {/* Comparison pages link here for current rates; this is the way
            back. Provider names are brand names, so they are not translated. */}
        <p className="text-muted-foreground mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span>{t("PRICING.COMPARE_PROVIDERS")}</span>
          {ALTERNATIVE_SLUGS.map((slug) => (
            <Link
              key={slug}
              href={{ pathname: "/alternatives/[slug]", params: { slug } }}
              className="matrix-link"
            >
              {ALTERNATIVE_COMPETITOR_NAMES[slug]}
            </Link>
          ))}
        </p>
      </div>
    </section>
  );
}

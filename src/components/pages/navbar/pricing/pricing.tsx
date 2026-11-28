"use client";

import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { PageHeader } from "@/components/elements/content/page-header";
import {
  PricingCard,
  type PricingFeature,
} from "@/components/elements/content/pricing-card";
import { Icon } from "@/components/ui/icon";
import { env } from "@/lib/config/env";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useSubscriptionPlansQuery } from "@/hooks/billing/subscription-hook";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { Link, useRouter } from "@/i18n/navigation";
import { useLoginRedirect } from "@/hooks/auth/use-login-redirect";
import { PERIOD_WORD_KEYS } from "@/lib/api/subscription";
import { type TranslationKey } from "@/lib/config/constants";
import { useState } from "react";
import type { SubscriptionPlanDTO } from "@/openapi";
import { useTranslations } from "next-intl";
import { TierOverviewGrid } from "./tier-overview-grid";

type TopUpOption = {
  key: string;
  amount: number;
  handler: () => void;
};

// Must match the rate-limit discount the subscription writes, or the card promises a speed
// the gateway does not give.
const FREE_RATE_LIMIT_PCT_BY_TIER = [50, 75, 100];
const TIER_KEYS = [
  "PRICING.TIER.1",
  "PRICING.TIER.2",
  "PRICING.TIER.3",
] as const satisfies TranslationKey[];

const CUSTOM_MIN = 1;
const CUSTOM_MAX = 100000;

export function Pricing() {
  const t = useTranslations();
  const router = useRouter();
  const loginRedirect = useLoginRedirect();
  const redirectToLogin = () => loginRedirect("/pricing");
  const authQuery = useAuthQuery();
  const plansQuery = useSubscriptionPlansQuery();
  const billing = useBillingActions();
  const plans = plansQuery.data ?? [];
  const hydrated = useHydrated();
  const isLoggedIn = hydrated && !!authQuery.data;
  const topUpInfo = billing.topUpInfo;
  const [customAmount, setCustomAmount] = useState("");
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

  const handleSubscribe = (plan: SubscriptionPlanDTO) =>
    authed(() =>
      billing.subscribe(plan, {
        onUnauthorized: () => router.push("/billing"),
      }),
    );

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

  function buildFeatures(index: number): PricingFeature[] {
    const pct = FREE_RATE_LIMIT_PCT_BY_TIER[index];
    return [
      { label: t("PRICING.FEATURE.CREDIT") },
      {
        label:
          pct === 100
            ? t("PRICING.FEATURE.NO_FREE_WAIT")
            : t("PRICING.FEATURE.FREE_WAIT", { percent: String(pct) }),
        note: t("PRICING.FEATURE.FREE_WAIT_NOTE"),
      },
    ];
  }

  function deliveryLabelFor(plan: SubscriptionPlanDTO): string | undefined {
    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    if (plan.quota_per_reset_usd <= 0 || !periodKey) return undefined;
    return t("PRICING.CARD.DELIVERED", {
      amount: `$${plan.quota_per_reset_usd}`,
      period: t(periodKey),
    });
  }

  function resetNoteFor(plan: SubscriptionPlanDTO): string | undefined {
    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    if (plan.quota_per_reset_usd <= 0 || !periodKey) return undefined;
    return t("PRICING.CARD.RESET_NOTE", { period: t(periodKey) });
  }

  const topUpOptions = buildTopUpOptions();

  return (
    <section className="relative z-10 pt-24 pb-16">
      <TopUpQuoteDialog billing={billing} />
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <PageHeader
          badge={t("HOME.PRICING.LABEL")}
          badgeIcon="zap"
          title={t("PRICING.TITLE")}
          subtitle={t("PRICING.SUBTITLE")}
          className="mb-12"
        />

        {/* Zero-commitment :free tier callout */}
        <div className="matrix-hud-card mb-12 flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-[2px] bg-(--wm-free-bg) px-1.5 py-0.5 font-mono text-[10px] font-semibold text-(--wm-free-text) uppercase">
                :free
              </span>
              <h2 className="font-display text-base font-bold text-foreground">
                {t("PRICING.FREE_BANNER.TITLE")}
              </h2>
            </div>
            <p className="max-w-2xl font-sans text-xs leading-relaxed text-(--wm-text-secondary) sm:text-sm">
              {t("PRICING.FREE_BANNER.DESC")}
            </p>
          </div>
          <Link
            href="/models"
            className="matrix-cta-ghost inline-flex h-10 shrink-0 items-center gap-2 px-5 font-mono text-xs font-bold tracking-wider uppercase"
          >
            <Icon name="gift" className="matrix-ink h-3.5 w-3.5" />
            <span>{t("PRICING.FREE_BANNER.CTA")}</span>
          </Link>
        </div>

        {/* Four-Tier Transparent Comparison Grid */}
        <TierOverviewGrid />

        {(topUpOptions.length > 0 ||
          showCustomField ||
          billing.availableMethods.length > 1) && (
          <div className="matrix-hud-card mx-auto mb-12 max-w-2xl p-6 sm:p-8">
            <div className="mb-5 text-center">
              <p className="font-mono text-[10px] tracking-[0.2em] text-(--mx-ink) uppercase">
                {t("PRICING.TOPUP.STEP")}
              </p>
              <h2 className="text-foreground font-display mt-2 text-lg font-bold tracking-tight">
                {t("PRICING.TOPUP.LABEL")}
              </h2>
              <p className="text-(--wm-text-secondary) mt-2 font-sans text-xs leading-relaxed sm:text-sm">
                {t("PRICING.TOPUP.DESC")}
              </p>
            </div>
            <div className="mb-6 flex justify-center">
              <PaymentMethodToggle centered />
            </div>
            <div className="mx-auto flex max-w-xl flex-wrap justify-center gap-2">
              {topUpOptions.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={option.handler}
                  disabled={billing.isTopUpMutating}
                  className="matrix-cta-ghost flex min-w-20 cursor-pointer items-center justify-center rounded-[2px] px-4 py-2.5 font-mono text-sm font-bold tabular-nums disabled:opacity-50"
                >
                  ${option.amount}
                </button>
              ))}
            </div>
            {billing.paymentMethod === "digistore" &&
              billing.enableDigistore && (
                <p className="text-muted-foreground mt-3 text-center font-mono text-[10px]">
                  {t("BILLING.TOPUP.DIGISTORE_VAT")}
                </p>
              )}
            {showCustomField && (
              <div className="mx-auto mt-3 flex max-w-xl items-center justify-center gap-2">
                <div className="border-border focus-within:border-(--mx-accent) bg-background flex items-center rounded-[2px] border px-3 py-2 transition-colors">
                  <span className="text-muted-foreground font-mono text-sm">
                    $
                  </span>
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
        )}

        {topUpOptions.length > 0 && plans.length > 0 && (
          <div className="border-border/50 mx-auto mb-12 max-w-2xl border-t pt-10 text-center">
            <h2 className="text-foreground font-mono text-sm font-bold tracking-wide">
              {t("PRICING.BRIDGE.TITLE")}
            </h2>
            <p className="text-(--wm-text-secondary) mx-auto mt-2 max-w-md font-sans text-xs leading-relaxed sm:text-sm">
              {t("PRICING.BRIDGE.DESC")}
            </p>
            <Icon
              name="chevron-down"
              className="matrix-ink mx-auto mt-4 h-5 w-5"
            />
          </div>
        )}

        {plans.length > 0 && (
          <p className="mb-6 text-center font-mono text-[10px] tracking-[0.2em] text-(--mx-ink) uppercase">
            {t("PRICING.PLANS.STEP")}
          </p>
        )}

        {plans.length > 0 && (
          <div className="grid gap-6 md:grid-cols-3">
            {plans.map((plan, i) => {
              const tierKey = TIER_KEYS[i];
              const name = tierKey ? t(tierKey) : plan.plan.title;

              return (
                <PricingCard
                  key={plan.plan.id}
                  name={name}
                  price={plan.plan.price_amount}
                  value={plan.estimated_total_usd}
                  deliveryLabel={deliveryLabelFor(plan)}
                  resetNote={resetNoteFor(plan)}
                  popular={i === 1}
                  features={buildFeatures(i)}
                  cta={t("PRICING.CTA")}
                  onSubscribe={handleSubscribe(plan)}
                  disabled={billing.isSubMutating}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

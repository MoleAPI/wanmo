"use client";

import { EmbeddedCard } from "@/components/elements/billing/guest-payment";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Waitlist } from "@/components/pages/auth/waitlist";

import { Icon } from "@/components/ui/icon";
import { FirstUseGuide } from "@/components/elements/onboarding/first-use-guide";

import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { TopUpAmountPicker } from "@/components/elements/billing/topup-amount-picker";
import { LantuPaymentDialog } from "@/components/pages/sidebar/billing/lantu-payment-dialog";
import { TopUpQuoteDialog } from "@/components/elements/billing/topup-quote-dialog";
import { PricingCard } from "@/components/elements/content/pricing-card";
import { env } from "@/lib/config/env";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useSubscriptionPlansQuery } from "@/hooks/billing/subscription-hook";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { Link, useRouter } from "@/i18n/navigation";
import { useLoginRedirect } from "@/hooks/auth/use-login-redirect";
import {
  formatMultiplier,
  planCreditMultiplier,
  isAnnualPlan,
  PERIOD_WORD_KEYS,
  planDisplayName,
  PLAN_TIER_COPY,
  POPULAR_PLAN_TIER,
  planMonthlyCredit,
  pricingPlans,
  type PlanTierKey,
} from "@/lib/api/subscription";
import { trackEvent, onVisible } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useSearchParams } from "next/navigation";
import { GuestReturn } from "./guest-return";
import { useCallback, useMemo, useState } from "react";
import type { SubscriptionPlanDTO } from "@/openapi";
import { useLocale, useTranslations } from "next-intl";
import { BillingFlow } from "./billing-flow";

type PlanEntry = { plan: SubscriptionPlanDTO; tier: PlanTierKey | null };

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
  const [billingInterval, setBillingInterval] = useState<"month" | "year">(
    "month",
  );
  const hydrated = useHydrated();
  const isLoggedIn = hydrated && !!authQuery.data;
  const authed = (pay: () => void) => (isLoggedIn ? pay : redirectToLogin);

  const [subscriptionCheckout, setSubscriptionCheckout] = useState<{
    key: string;
    secret: string;
    entry: PlanEntry;
  }>();
  const handleSubscribe = (entry: PlanEntry, hosted = false) => {
    const run = authed(() =>
      billing.subscribe(entry.plan, {
        onEmbedded: hosted
          ? undefined
          : (key, secret) => setSubscriptionCheckout({ key, secret, entry }),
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

  const { entries, hasAnnual } = pricingPlans(plans, billingInterval);
  const hasPlans = entries.length > 0;

  function cardProps(entry: PlanEntry) {
    const { plan, tier } = entry;
    const copy = tier ? PLAN_TIER_COPY[tier] : null;
    const name = planDisplayName(plan, tier, copy ? t(copy.name) : null);
    const mult = planCreditMultiplier(plan);
    const lines = [t("PRICING.CARD.ALL_MODELS"), t("PRICING.PLAN.TEAM.L2")];

    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    const period = periodKey ? t(periodKey) : null;
    const monthlyCredit = planMonthlyCredit(plan);
    const refill = plan.quota_per_reset_usd;
    const refills =
      monthlyCredit !== null && refill > 0
        ? Math.round(monthlyCredit / refill)
        : null;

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
              amount: formatUsd(monthlyCredit),
              summary:
                mult !== null && mult > 1
                  ? t("PRICING.CARD.MULTIPLIER", {
                      paid: formatUsd(plan.plan.price_amount),
                      credit: formatUsd(plan.estimated_total_usd),
                      mult: formatMultiplier(mult),
                    })
                  : undefined,
              label: t("PRICING.CARD.CREDIT_MONTH"),
              refill: period
                ? t("PRICING.CARD.REFILL", {
                    amount: formatUsd(refill),
                    period,
                  })
                : undefined,
              tooltip:
                period && refills
                  ? t("PRICING.CARD.CREDIT_TOOLTIP", {
                      amount: formatUsd(refill),
                      period,
                      count: refills,
                    })
                  : undefined,
            }
          : undefined,
      rules: [t("PRICING.CARD.RULE_NO_ROLLOVER")],
      lines,
      perk:
        pct > 0
          ? {
              label:
                pct >= 100
                  ? t("PRICING.FEATURE.NO_FREE_WAIT")
                  : t("PRICING.FEATURE.FREE_WAIT", { percent: String(pct) }),
              tooltip: t("PRICING.FEATURE.FREE_WAIT_NOTE"),
            }
          : undefined,
      popular: tier === POPULAR_PLAN_TIER,
      cta: t("PRICING.PLAN.CTA", {
        name:
          locale.startsWith("zh") && /^[A-Za-z]/.test(name) ? ` ${name}` : name,
      }),
      talk:
        tier === "team" && env.supportEmail
          ? {
              href: `mailto:${env.supportEmail}`,
              label: t("PRICING.PLAN.TEAM.TALK"),
            }
          : undefined,
    };
  }

  const planRow = hasPlans && (
    <section
      data-tour="pricing-subscriptions"
      id="plans"
      aria-labelledby="subscription-plans-heading"
      className="mb-16 scroll-mt-24"
    >
      <header className="mb-6 text-center">
        <h2
          id="subscription-plans-heading"
          className="text-foreground text-center text-2xl font-semibold"
        >
          {t("PRICING.TRACKS.SUB_TITLE")}
        </h2>
        <p className="text-muted-foreground mt-2 text-sm">
          {t("PRICING.TRACKS.SUB_INTRO")}
        </p>
      </header>
      {hasAnnual && (
        <div className="mb-6 flex justify-center">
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
                disabled={!hydrated}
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
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-3">
        {entries.map((entry) => (
          <PricingCard
            key={entry.plan.plan.id}
            {...cardProps(entry)}
            onSubscribe={handleSubscribe(entry)}
            disabled={!hydrated || billing.isSubMutating}
          />
        ))}
      </div>
      <div className="mt-8">
        {subscriptionCheckout && (
          <Dialog
            open
            onOpenChange={(open) => {
              if (!open) setSubscriptionCheckout(undefined);
            }}
          >
            <DialogContent className="max-h-[95dvh] overflow-y-auto overscroll-contain max-sm:max-w-full max-sm:px-4 sm:max-w-lg">
              <DialogTitle className="pe-9">
                {cardProps(subscriptionCheckout.entry).name} · Stripe
              </DialogTitle>
              <EmbeddedCard
                publishableKey={subscriptionCheckout.key}
                secret={subscriptionCheckout.secret}
                cancel={() => {
                  setSubscriptionCheckout(undefined);
                  handleSubscribe(subscriptionCheckout.entry, true)();
                }}
              />
            </DialogContent>
          </Dialog>
        )}
        <BillingFlow />
      </div>
    </section>
  );

  const params = useSearchParams();
  const checkout = params.get("guest") ?? params.get("cancel_guest");
  const [draft, setDraft] = useState<{ email: string; amount: number }>();
  const { setPaymentMethod, topUpInfo } = billing;
  const restore = useCallback(
    (draft: { email: string; amount: number }) => {
      setPaymentMethod("card");
      setDraft(draft);
      const url = new URL(window.location.href);
      url.searchParams.delete("cancel_guest");
      window.history.replaceState(null, "", url);
    },
    [setPaymentMethod],
  );
  if (checkout && !authQuery.data && !draft)
    return (
      <GuestReturn
        key={checkout}
        checkout={checkout}
        cancel={!params.has("guest")}
        onCancel={restore}
      />
    );
  const guest =
    hydrated &&
    !isLoggedIn &&
    !!topUpInfo &&
    "guest_topup" in topUpInfo &&
    topUpInfo.guest_topup === true;
  const ready = hydrated && !billing.topUpPending;
  const canPay = ready && billing.availableMethods.length > 0;
  const topUpBlock = (
    <section
      id="payg"
      data-tour="pricing-payg"
      className="border-border bg-card mx-auto mb-4 max-w-4xl scroll-mt-24 space-y-3 border p-4 sm:mb-6 sm:p-6"
    >
      <h2 className="text-foreground text-center text-2xl font-semibold">
        {t("PRICING.TRACKS.PAYG_TITLE")}
      </h2>
      {!ready ? (
        <p
          role="status"
          className="text-muted-foreground grid min-h-72 place-items-center text-sm sm:min-h-56"
        >
          {t("STUDIO.COMMON.PRICE_LOADING")}
        </p>
      ) : canPay ? (
        <>
          <div data-tour="pricing-payment-methods">
            <PaymentMethodToggle />
          </div>
          <TopUpAmountPicker
            key={guest && draft ? "restored" : "default"}
            guest={guest}
            restored={guest ? draft : undefined}
            billing={billing}
            onPay={(pay) => authed(pay)()}
          />
        </>
      ) : !topUpInfo ? (
        <p role="alert">{t("ERRORS.REQUEST_FAILED")}</p>
      ) : (
        <div className="space-y-3 text-center">
          <p ref={onVisible("paywall_view", { surface: "waitlist" })}>
            {t("AUTH.WAITLIST.PAYMENTS")}
          </p>
          <Waitlist source="pricing" />
        </div>
      )}
    </section>
  );

  return (
    // The (navbar) layout adds no top padding (ContentBoundary's className
    // only styles its error fallback) under the fixed h-14 navbar, so this
    // page clears it itself: pt-8 hid the H1 at 1280x800 and 375x844.
    <section className="relative z-10 pt-24 pb-16 sm:pt-28">
      <TopUpQuoteDialog billing={billing} />
      {billing.lantuCheckout && (
        <LantuPaymentDialog
          tradeNo={billing.lantuCheckout.trade_no}
          checkout={billing.lantuCheckout}
          onClose={billing.closeLantuCheckout}
        />
      )}
      <div className="pricing-scope mx-auto max-w-[1200px] px-5 lg:px-10">
        <header className="mx-auto mb-5 max-w-2xl text-center">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl">
            {t(hasPlans ? "PRICING.TITLE" : "PRICING.TITLE_PAYG")}
          </h1>
          <p className="mt-2 text-base text-(--wm-text-secondary)">
            {t(hasPlans ? "PRICING.SUBTITLE" : "PRICING.SUBTITLE_PAYG")}
          </p>
        </header>

        {canPay && !guest && <FirstUseGuide surfaceId="pricing" />}
        {topUpBlock}
        {hasPlans && (
          <div className="mb-6 flex justify-center">
            <a
              href="#plans"
              aria-label={t("PRICING.TRACKS.SUB_CTA")}
              className="pricing-plan-jump inline-flex size-11 items-center justify-center text-(--mx-ink) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--mx-ink)"
            >
              <Icon name="chevron-down" className="size-5" aria-hidden />
            </a>
          </div>
        )}
        {planRow}

        <p className="text-muted-foreground text-center text-sm">
          {t("PRICING.TOPUP.FOOTNOTE")}{" "}
          <Link href="/refund" className="matrix-link">
            {t("FOOTER.REFUND")}
          </Link>
        </p>
      </div>
    </section>
  );
}
